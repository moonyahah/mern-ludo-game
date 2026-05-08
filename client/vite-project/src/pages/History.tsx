import { useEffect, useState } from "react";
import { apiFetch } from "../api.ts";
import { useAuth } from "../state/auth/AuthContext.tsx";
import "./pageBasics.css";

export default function History() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { res, data } = await apiFetch("/api/stats/history", { method: "GET" });
      if (!res.ok) {
        setError((data as any)?.error ?? "Failed to load history");
        return;
      }
      setItems((data as any).history ?? []);
    })();
  }, []);

  return (
    <div className="page">
      <h1 className="page-title">Match History</h1>
      <p className="page-subtitle">Your recent games.</p>

      <div className="panel">
        <div className="panel-title">Your games</div>
        {error ? <div className="auth-error">{error}</div> : null}
        <ul className="list">
          {items.map((g) => {
            const players = (g.players ?? []).sort((a: any, b: any) => a.rank - b.rank);
            const names = players.map((p: any) => p.username).join(", ");
            const earned = players.find((p: any) => p.username === user?.username)?.coins_earned ?? 0;
            return (
              <li key={g.id} className="list-row">
                Game {g.id} — {g.total_players} players: {names} — {earned} coins earned
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
