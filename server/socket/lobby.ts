import type { Server } from "socket.io";
import type { LobbyPlayer, LobbyState, PlayerColor, SocketServerToClientEvents } from "./types";

const COLORS: PlayerColor[] = ["red", "blue", "green", "yellow"];

function pickNextColor(players: LobbyPlayer[]): PlayerColor {
  const used = new Set(players.map((p) => p.color));
  for (const c of COLORS) if (!used.has(c)) return c;
  return COLORS[players.length % COLORS.length];
}

export function createLobby(): LobbyState {
  return { players: [], createdAt: Date.now() };
}

export function emitLobbyState(io: Server<any, SocketServerToClientEvents>, lobby: LobbyState) {
  io.to("lobby").emit("lobby:state", {
    players: lobby.players.map((p) => ({ username: p.username, color: p.color })),
  });
}

export function joinLobby(args: {
  io: Server<any, SocketServerToClientEvents>;
  lobby: LobbyState;
  socketId: string;
  userId: string;
  username: string;
}): { ok: true } | { ok: false; error: string; color?: PlayerColor } {
  const { lobby, socketId, userId, username } = args;

  // Idempotent re-join: if the same user is already in the lobby (stale socket, refresh, etc),
  // update their socketId/username and treat as success.
  const existing = lobby.players.find((p) => p.userId === userId);
  if (existing) {
    existing.socketId = socketId;
    existing.username = username;
    emitLobbyState(args.io, lobby);
    return { ok: true };
  }
  if (lobby.players.length >= 4) {
    return { ok: false, error: "Lobby is full (max 4 players)." };
  }

  const color = pickNextColor(lobby.players);
  lobby.players.push({ socketId, userId, username, color });
  emitLobbyState(args.io, lobby);
  return { ok: true };
}

export function leaveLobby(args: {
  io: Server<any, SocketServerToClientEvents>;
  lobby: LobbyState;
  userId: string;
}): { ok: true } | { ok: false; error: string } {
  const before = args.lobby.players.length;
  args.lobby.players = args.lobby.players.filter((p) => p.userId !== args.userId);
  if (args.lobby.players.length === before) return { ok: false, error: "You are not in the lobby." };
  emitLobbyState(args.io, args.lobby);
  return { ok: true };
}
