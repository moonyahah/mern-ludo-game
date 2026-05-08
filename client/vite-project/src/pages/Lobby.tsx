import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../state/socket/SocketContext.tsx";
import "./pageBasics.css";

type LobbyPlayer = {
  username: string;
  color: string;
};

export default function Lobby() {
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const canStart = players.length >= 2;
  const roomLabel = useMemo(() => "Lobby", []);

  useEffect(() => {
    if (!socket) return;
    setError(null);

    const onLobbyState = (state: { players: LobbyPlayer[] }) => setPlayers(state.players ?? []);
    const onGameStart = (payload: { gameId: string }) => navigate(`/newgame/${payload.gameId}`);
    const onErr = (p: { error: string }) => setError(p.error);

    socket.on("lobby:state", onLobbyState);
    socket.on("game:start", onGameStart);
    socket.on("error:message", onErr);

    socket.emit("room:join", {}, (res) => {
      if (!res.ok) setError(res.error ?? "Failed to join lobby");
    });

    return () => {
      socket.emit("room:leave", { scope: "lobby" });
      socket.off("lobby:state", onLobbyState);
      socket.off("game:start", onGameStart);
      socket.off("error:message", onErr);
    };
  }, [socket, navigate]);

  function startGame() {
    if (!socket) return;
    if (!canStart) return;
    setStarting(true);
    socket.emit("game:start", {}, (res) => {
      setStarting(false);
      if (!res.ok) setError(res.error ?? "Failed to start game");
    });
  }

  return (
    <div className="page">
      <h1 className="page-title">Waiting Lobby</h1>
      <p className="page-subtitle">
        Room: <span className="mono">{roomLabel}</span>. Game can start with 2–4 players.
        {!connected ? <span> (connecting…)</span> : null}
      </p>

      {error ? <div className="auth-error">{error}</div> : null}

      <div className="panel">
        <div className="panel-title">Players</div>
        <ul className="list">
          {players.map((p) => (
            <li key={`${p.username}-${p.color}`} className="list-row">
              <span className="mono">{p.color}</span> — {p.username}
            </li>
          ))}
        </ul>

        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary" type="button" onClick={startGame} disabled={!canStart || starting}>
            {starting ? "Starting…" : "Start Game"}
          </button>
        </div>

        {!canStart ? <p className="hint">Start Game is disabled until at least two players have joined.</p> : null}
      </div>
    </div>
  );
}
