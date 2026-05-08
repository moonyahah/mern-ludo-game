import type { Server } from "socket.io";
import { authenticateSocket } from "./authenticateSocket";
import { createLobby, joinLobby, leaveLobby } from "./lobby";
import type { SocketClientToServerEvents, SocketServerToClientEvents } from "./types";
import { createGame, listValidMoves, makeGameId, moveToken, rollDice } from "../game/engine";
import type { GameState } from "../game/types";
import { autoPlayRandomMove } from "../game/engine";
import { Game } from "../models/Game";
import { User } from "../models/User";

/**
 * =========================================
 * Socket.IO Real-Time Layer
 * =========================================
 *
 * This module wires Socket.IO events to our backend logic.
 *
 * High-level flow:
 * - Users authenticate via cookie (see `authenticateSocket`).
 * - Users join the lobby room ("lobby") to create/start games.
 * - When a game starts, players are moved into a game room (room id = gameId).
 * - All gameplay is done via socket events (roll/move/chat), and the server broadcasts
 *   the authoritative `game:state` to all players in that room.
 *
 * Key idea: server holds the canonical state in memory.
 * - `games` Map holds current game states (by gameId).
 * - `timers` Map holds the current turn timeout per game.
 *
 * Persistence:
 * - When a game finishes, we write a Game record and update Users’ coins in MongoDB.
 */

export function registerSocketHandlers(io: Server<SocketClientToServerEvents, SocketServerToClientEvents>) {
  const lobby = createLobby();
  const games = new Map<string, GameState>();
  const timers = new Map<string, NodeJS.Timeout>();
  const persisted = new Set<string>();

  function broadcastSystem(gameId: string, text: string) {
    io.to(gameId).emit("chat:message", { from: "System", text, ts: Date.now(), system: true });
  }

  function setGameState(gameId: string, state: GameState) {
    // Decorate state with "validMovesByColor" so the client can gray out invalid tokens.
    // The server still validates everything; this is only for UX.
    const decorated: GameState = {
      ...state,
      validMovesByColor: state.currentRoll
        ? Object.fromEntries(state.players.map((p) => [p.color, listValidMoves(state, p.color)]))
        : {},
    };
    games.set(gameId, decorated);
    io.to(gameId).emit("game:state", decorated);
    scheduleTurnTimer(gameId, decorated);
    if (decorated.status === "finished") void persistFinishedGame(gameId, decorated);
  }

  async function persistFinishedGame(gameId: string, state: GameState) {
    if (persisted.has(gameId)) return;
    persisted.add(gameId);

    const n = state.players.length;
    const payouts =
      n === 4 ? [100, 50, 25, 0] : n === 3 ? [50, 25, 0] : n === 2 ? [25, 0] : [0];

    const rankByColor = new Map<string, number>();
    state.winnerColors.forEach((c, i) => rankByColor.set(c, i + 1));

    const playersDoc = state.players.map((p) => {
      const rank = rankByColor.get(p.color) ?? state.players.length;
      const coins = payouts[rank - 1] ?? 0;
      return {
        user_id: p.userId,
        username: p.username,
        color: p.color,
        rank,
        coins_earned: coins,
      };
    });

    // Persist game record
    await Game.create({
      total_players: n,
      players: playersDoc.map((p) => ({
        user_id: p.user_id,
        username: p.username,
        color: p.color,
        rank: p.rank,
        coins_earned: p.coins_earned,
      })),
      status: "finished",
      started_at: new Date(state.createdAt),
      finished_at: new Date(),
    });

    // Update users
    for (const p of playersDoc) {
      await User.updateOne(
        { _id: p.user_id },
        { $inc: { coins: p.coins_earned, total_played: 1 } },
      ).exec();
    }

    broadcastSystem(gameId, "Game finished. Results saved.");
  }

  function scheduleTurnTimer(gameId: string, state: GameState) {
    const existing = timers.get(gameId);
    if (existing) clearTimeout(existing);
    if (state.status !== "playing") return;

    const active = state.players.find((p) => p.color === state.activeColor);
    const isActiveDisconnected = active ? !active.connected : false;
    const debugFast = process.env.DEBUG_FAST_AI === "1";
    const baseDelay = isActiveDisconnected ? (debugFast ? 150 : 500) : Math.max(0, state.turnDeadlineAt - Date.now());
    const t = setTimeout(() => {
      const current = games.get(gameId);
      if (!current || current.status !== "playing") return;
      const { state: next, events } = autoPlayRandomMove(current);
      setGameState(gameId, next);
      for (const ev of events) broadcastSystem(gameId, ev.text);
    }, baseDelay + 50);
    timers.set(gameId, t);
  }

  function findGameIdForUser(userId: string): string | null {
    for (const [gid, g] of games.entries()) {
      if (g.players.some((p) => p.userId === userId && !p.left) && g.status === "playing") return gid;
    }
    return null;
  }

  async function resolveAndJoinGameRoom(socket: any, userId: string, payload: any): Promise<string | null> {
    const explicit = typeof payload?.gameId === "string" ? payload.gameId : null;
    const rooms = Array.from(socket.rooms) as string[];
    const roomFromSocket = rooms.find((r) => r !== socket.id && r !== "lobby") ?? null;
    const gid = explicit ?? roomFromSocket ?? findGameIdForUser(userId);
    if (!gid) return null;
    const game = games.get(gid);
    if (!game) return null;
    const isPlayer = game.players.some((p) => p.userId === userId);
    if (!isPlayer) return null;
    await socket.join(gid);
    return gid;
  }

  io.on("connection", async (socket) => {
    const authed = await authenticateSocket(socket);
    if (!authed) {
      socket.emit("error:message", { error: "Not authenticated. Please login first." });
      socket.disconnect(true);
      return;
    }

    // Reconnect support: if you were in an active game, rejoin that room.
    const existingGameId = findGameIdForUser(authed.userId);
    if (existingGameId) {
      await socket.join(existingGameId);
      const g = games.get(existingGameId);
      if (g) {
        const next = JSON.parse(JSON.stringify(g)) as GameState;
        const p = next.players.find((pp) => pp.userId === authed.userId);
        if (p && !p.left) p.connected = true;
        setGameState(existingGameId, next);
        broadcastSystem(existingGameId, `${authed.username} reconnected.`);
      }
    }

    socket.on("room:join", async (_payload, ack) => {
      await socket.join("lobby");
      const res = joinLobby({
        io,
        lobby,
        socketId: socket.id,
        userId: authed.userId,
        username: authed.username,
      });
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      ack?.({ ok: true });
    });

    socket.on("game:join", async (payload: any, ack) => {
      const gid = typeof payload?.gameId === "string" ? payload.gameId : null;
      if (!gid) return ack?.({ ok: false, error: "gameId is required." });
      const game = games.get(gid);
      if (!game) return ack?.({ ok: false, error: "Game not found (maybe server restarted)." });

      const player = game.players.find((p) => p.userId === authed.userId);
      if (!player) return ack?.({ ok: false, error: "You are not a player in this game." });

      await socket.leave("lobby");
      await socket.join(gid);

      const next = JSON.parse(JSON.stringify(game)) as GameState;
      const p = next.players.find((pp) => pp.userId === authed.userId);
      if (p) p.connected = true;
      setGameState(gid, next);

      ack?.({ ok: true });
    });

    socket.on("room:leave", async (_payload, ack) => {
      const scope = typeof (_payload as any)?.scope === "string" ? (_payload as any).scope : null;
      if (scope === "game") {
        const gameRoomId = await resolveAndJoinGameRoom(socket, authed.userId, _payload);
        if (!gameRoomId) return ack?.({ ok: false, error: "Not in the game room." });
        await socket.leave(gameRoomId);
        const g = games.get(gameRoomId);
        if (g) {
          const next = JSON.parse(JSON.stringify(g)) as GameState;
          const p = next.players.find((pp) => pp.userId === authed.userId);
          if (p) {
            p.connected = false;
            p.left = true;
          }
          setGameState(gameRoomId, next);
          broadcastSystem(gameRoomId, `${authed.username} left the game.`);

          // If fewer than 2 players remain (not left), finish and clean up timer.
          const remaining = next.players.filter((pp) => !pp.left);
          if (remaining.length < 2) {
            // Auto-assign last rank (if exactly one player remains who hasn't finished).
            const unfinished = remaining.filter((pp) => !pp.tokens.every((t) => t.steps === 57));
            const winnerColors = [...next.winnerColors];
            if (unfinished.length === 1 && !winnerColors.includes(unfinished[0]!.color)) {
              winnerColors.push(unfinished[0]!.color);
            }
            const finished = { ...next, status: "finished" as const, currentRoll: null, sixStreak: 0, winnerColors };
            setGameState(gameRoomId, finished);
            const t = timers.get(gameRoomId);
            if (t) clearTimeout(t);
            timers.delete(gameRoomId);
          }
        }
        ack?.({ ok: true });
        return;
      }

      // Default: leave lobby only
      await socket.leave("lobby");
      const res = leaveLobby({ io, lobby, userId: authed.userId });
      ack?.(res.ok ? { ok: true } : { ok: false, error: res.error });
    });

    socket.on("game:start", async (_payload, ack) => {
      const inLobby = lobby.players.find((p) => p.userId === authed.userId);
      if (!inLobby) {
        ack?.({ ok: false, error: "Join the lobby first." });
        return;
      }
      if (lobby.players.length < 2) {
        ack?.({ ok: false, error: "Need at least 2 players to start." });
        return;
      }

      const gameId = makeGameId();
      const players = lobby.players.map((p) => ({
        userId: p.userId,
        username: p.username,
        color: p.color,
      }));
      const game = createGame({ id: gameId, players });
      games.set(gameId, game);

      // Move everyone from lobby -> game room.
      for (const p of lobby.players) {
        const s = io.sockets.sockets.get(p.socketId);
        if (!s) continue;
        await s.leave("lobby");
        await s.join(gameId);
      }
      lobby.players = [];

      // Notify clients to navigate, then send initial state.
      io.to(gameId).emit("game:start", { gameId });
      setGameState(gameId, game);
      ack?.({ ok: true, gameId });
    });

    socket.on("game:roll", async (payload: any, ack) => {
      const resolved = await resolveAndJoinGameRoom(socket, authed.userId, payload);
      if (!resolved) return ack?.({ ok: false, error: "Not in the game room." });
      const gameId = resolved;
      const game = games.get(gameId);
      if (!game) return ack?.({ ok: false, error: "Game not found." });

      const player = game.players.find((p) => p.userId === authed.userId);
      if (!player) return ack?.({ ok: false, error: "Player not in game." });

      const res = rollDice(game, player.color);
      if (!res.ok) return ack?.({ ok: false, error: res.error });
      setGameState(gameId, res.state);
      for (const ev of res.events) broadcastSystem(gameId, ev.text);
      ack?.({ ok: true });
    });

    socket.on("game:move", async (payload: any, ack) => {
      const resolved = await resolveAndJoinGameRoom(socket, authed.userId, payload);
      if (!resolved) return ack?.({ ok: false, error: "Not in the game room." });
      const gameId = resolved;
      const game = games.get(gameId);
      if (!game) return ack?.({ ok: false, error: "Game not found." });
      const player = game.players.find((p) => p.userId === authed.userId);
      if (!player) return ack?.({ ok: false, error: "Player not in game." });

      const tokenId = typeof payload?.tokenId === "string" ? payload.tokenId : null;
      if (!tokenId) return ack?.({ ok: false, error: "tokenId is required." });

      const res = moveToken(game, player.color, tokenId);
      if (!res.ok) return ack?.({ ok: false, error: res.error });
      setGameState(gameId, res.state);
      for (const ev of res.events) broadcastSystem(gameId, ev.text);
      ack?.({ ok: true });
    });

    socket.on("chat:send", (payload, ack) => {
      void (async () => {
        const resolved = await resolveAndJoinGameRoom(socket, authed.userId, payload);
        if (!resolved) return ack?.({ ok: false, error: "Not in the game room." });
        const gameId = resolved;
        const text = typeof payload?.text === "string" ? payload.text.trim() : "";
        if (!text) return ack?.({ ok: false, error: "Message is empty." });
        io.to(gameId).emit("chat:message", { from: authed.username, text, ts: Date.now() });
        ack?.({ ok: true });
      })();
    });

    socket.on("disconnect", async () => {
      leaveLobby({ io, lobby, userId: authed.userId });
      const gameId = findGameIdForUser(authed.userId);
      if (!gameId) return;
      const g = games.get(gameId);
      if (!g) return;
      const next = JSON.parse(JSON.stringify(g)) as GameState;
      const p = next.players.find((pp) => pp.userId === authed.userId);
      if (p) p.connected = false;
      setGameState(gameId, next);
      broadcastSystem(gameId, `${authed.username} disconnected (AI will play).`);
    });
  });
}
