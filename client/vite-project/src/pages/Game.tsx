import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../state/auth/AuthContext.tsx";
import { useSocket } from "../state/socket/SocketContext.tsx";
import LudoBoard from "../components/LudoBoard.tsx";
import Dice from "../components/Dice.tsx";
import "./pageBasics.css";
import "./gamePage.css";

/**
 * =========================================
 * Game Page (/newgame/:gameId)
 * =========================================
 *
 * This page is the live gameplay UI. The server is authoritative.
 *
 * Data flow:
 * - On mount, client emits `game:join { gameId }`.
 * - Server broadcasts `game:state` whenever anything changes.
 * - Client stores that state in React and renders:
 *   - timer / active player
 *   - dice and roll history
 *   - token positions (via <LudoBoard />)
 *   - live chat
 *
 * Important UX detail:
 * - `validMovesByColor` is computed on the server and included in `game:state`.
 *   We use it to enable only the tokens that are likely valid; the server still validates moves.
 *
 * Timer rendering:
 * - Server provides `turnDeadlineAt` (epoch ms).
 * - We use a small interval (250ms) to update the displayed countdown live.
 */

type GamePlayer = {
  userId: string;
  username: string;
  color: string;
  connected: boolean;
  tokens: Array<{ id: string; steps: number }>;
  stats: { captures: number; turnsTaken: number; sixes: number; finished: number };
};

type GameState = {
  id: string;
  status: "waiting" | "playing" | "finished";
  players: GamePlayer[];
  activeColor: string;
  currentRoll: number | null;
  rollHistory: number[];
  turnDeadlineAt: number;
  winnerColors: string[];
  validMovesByColor?: Record<string, string[]>;
};

type ChatMsg = { from: string; text: string; ts: number; system?: boolean };

export default function Game() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const [state, setState] = useState<GameState | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [rolling, setRolling] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const me = useMemo(() => {
    if (!user || !state) return null;
    return state.players.find((p) => p.userId === user.id) ?? null;
  }, [user, state]);

  const myValidMoves = useMemo(() => {
    if (!state || !me) return [];
    return state.validMovesByColor?.[me.color] ?? [];
  }, [state, me]);

  useEffect(() => {
    if (!socket) return;
    setError(null);

    const onState = (s: GameState) => setState(s);
    const onChat = (m: ChatMsg) => setChat((prev) => [...prev, m].slice(-200));
    const onErr = (p: { error: string }) => setError(p.error);

    socket.on("game:state", onState);
    socket.on("chat:message", onChat);
    socket.on("error:message", onErr);

    if (gameId) {
      socket.emit("game:join", { gameId }, (res) => {
        if (!res.ok) setError(res.error ?? "Failed to join game");
      });
    }

    return () => {
      socket.off("game:state", onState);
      socket.off("chat:message", onChat);
      socket.off("error:message", onErr);
    };
  }, [socket, gameId]);

  function roll() {
    if (!socket) return;
    setRolling(true);
    socket.emit("game:roll", { gameId }, (res) => {
      setTimeout(() => setRolling(false), 650);
      if (!res.ok) setError(res.error ?? "Roll failed");
    });
  }

  function move(tokenId: string) {
    if (!socket) return;
    socket.emit("game:move", { tokenId, gameId }, (res) => {
      if (!res.ok) setError(res.error ?? "Move failed");
    });
  }

  function onSend(e: FormEvent) {
    e.preventDefault();
    if (!socket) return;
    const text = msg.trim();
    if (!text) return;
    setMsg("");
    socket.emit("chat:send", { text, gameId }, (res) => {
      if (!res.ok) setError(res.error ?? "Send failed");
    });
  }

  useEffect(() => {
    const el = document.querySelector(".chat-box");
    if (!el) return;
    (el as HTMLElement).scrollTop = (el as HTMLElement).scrollHeight;
  }, [chat.length]);

  useEffect(() => {
    if (!state?.turnDeadlineAt) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [state?.turnDeadlineAt]);

  const secondsLeft =
    state?.turnDeadlineAt != null ? Math.max(0, Math.ceil((state.turnDeadlineAt - nowTick) / 1000)) : null;

  const tokensForBoard = useMemo(() => {
    if (!state) return [];
    const all: Array<{ id: string; color: any; steps: number; clickable: boolean; label: string }> = [];
    for (const p of state.players) {
      for (const t of p.tokens) {
        all.push({
          id: t.id,
          color: p.color,
          steps: t.steps,
          clickable: p.userId === user?.id && myValidMoves.includes(t.id),
          label: t.id.split("-").slice(1).join(""),
        });
      }
    }
    return all;
  }, [state, user?.id, myValidMoves]);

  const standings = useMemo(() => {
    if (!state) return [];
    const byColor = new Map(state.players.map((p) => [p.color, p.username]));
    const ordered = [...(state.winnerColors ?? [])];
    for (const p of state.players) if (!ordered.includes(p.color)) ordered.push(p.color);
    return ordered.map((c, idx) => ({ rank: idx + 1, color: c, username: byColor.get(c) ?? c }));
  }, [state]);

  return (
    <div className="game">
      <div className="game-topbar">
        <div className="game-timer">Turn timer: {secondsLeft ?? 20}s</div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            if (gameId) socket?.emit("room:leave", { scope: "game", gameId });
            navigate("/newgame/lobby");
          }}
        >
          Leave Game
        </button>
      </div>

      {error ? <div className="auth-error">{error}</div> : null}
      {!connected ? <p className="hint">Connecting…</p> : null}
      {state && me ? (
        <p className="hint">
          You are <span className="mono">{me.color}</span>. Active turn:{" "}
          <span className="mono">{state.activeColor}</span>.
        </p>
      ) : null}

      <div className="game-grid">
        <aside className="game-panel">
          <div className="panel-title">Dice</div>
          <Dice
            value={state?.currentRoll ?? null}
            rolling={rolling}
            onClick={roll}
            disabled={
              !state ||
              !me ||
              state.currentRoll != null ||
              state.activeColor !== me.color ||
              state.status !== "playing"
            }
          />
          <div className="hint" style={{ marginTop: 10 }}>
            Active: <span className="mono">{state?.activeColor ?? "?"}</span>
          </div>
          <div className="hint">
            Recent: <span className="mono">{(state?.rollHistory ?? []).join(", ") || "-"}</span>
          </div>

          <div className="panel-title" style={{ marginTop: 14 }}>
            Players
          </div>
          <ul className="list">
            {(state?.players ?? []).map((p) => (
              <li key={p.userId} className="list-row">
                <span className="mono">{p.color}</span> — {p.username}
                {!p.connected ? <span className="mono"> (AI)</span> : null}
                {state?.activeColor === p.color ? <span className="mono"> (TURN)</span> : null}
                <div className="hint" style={{ marginTop: 6 }}>
                  finished: <span className="mono">{p.stats?.finished ?? 0}</span> • captures:{" "}
                  <span className="mono">{p.stats?.captures ?? 0}</span> • turns:{" "}
                  <span className="mono">{p.stats?.turnsTaken ?? 0}</span> • 6s:{" "}
                  <span className="mono">{p.stats?.sixes ?? 0}</span>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <section className="game-board">
          <LudoBoard
            tokens={tokensForBoard}
            onTokenClick={(tokenId) => {
              move(tokenId);
            }}
          />
          <p className="hint" style={{ textAlign: "center" }}>
            Click a highlighted token to move. (Server validates moves; UI only enables likely-valid clicks.)
          </p>
        </section>

        <aside className="game-panel">
          <div className="panel-title">Live Chat</div>
          <div className="chat-box">
            {chat.map((m) => (
              <div key={`${m.ts}-${m.from}-${m.text}`} className={`chat-line ${m.system ? "chat-system" : ""}`}>
                {m.system ? `System: ${m.text}` : `${m.from}: ${m.text}`}
              </div>
            ))}
          </div>
          <form className="row" style={{ marginTop: 10 }} onSubmit={onSend}>
            <input className="input" placeholder="Type a message..." value={msg} onChange={(e) => setMsg(e.target.value)} />
            <button className="btn btn-primary" type="submit">
              Send
            </button>
          </form>
        </aside>
      </div>

      {state?.status === "finished" ? (
        <div className="overlay">
          <div className="overlay-card">
            <h2 className="overlay-title">Game Over</h2>
            <div className="overlay-subtitle">Final standings</div>
            <div className="panel" style={{ marginTop: 12 }}>
              <ul className="list">
                {standings.map((s) => (
                  <li key={s.color} className="list-row">
                    #{s.rank} — <span className="mono">{s.color}</span> — {s.username}
                  </li>
                ))}
              </ul>
            </div>
            <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
              <button className="btn btn-primary" type="button" onClick={() => navigate("/newgame/lobby")}>
                Play Again
              </button>
              <button className="btn" type="button" onClick={() => navigate("/home")}>
                Main Menu
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
