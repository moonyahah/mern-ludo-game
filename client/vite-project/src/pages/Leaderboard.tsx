import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api.ts";
import "./pageBasics.css";

export default function Leaderboard() {
  const [rows, setRows] = useState<Array<{ rank: number; username: string; total_played: number; coins: number }>>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { res, data } = await apiFetch("/api/stats/leaderboard", { method: "GET" });
      if (!res.ok) {
        setError((data as any)?.error ?? "Failed to load leaderboard");
        return;
      }
      setRows((data as any).leaderboard ?? []);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.username.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <div className="page">
      <h1 className="page-title">Leaderboard</h1>
      <p className="page-subtitle">Sorted by coins (desc), tiebreaker is fewer games.</p>

      <div className="panel">
        <div className="panel-title">Top Players</div>
        <div className="row" style={{ marginBottom: 10 }}>
          <input className="input" placeholder="Search username…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {error ? <div className="auth-error">{error}</div> : null}
        <div className="table">
          <div className="table-row table-head">
            <div>#</div>
            <div>Username</div>
            <div>Games</div>
            <div>Coins</div>
          </div>
          {filtered.map((r) => (
            <div key={r.rank + r.username} className="table-row">
              <div>{r.rank}</div>
              <div>{r.username}</div>
              <div>{r.total_played}</div>
              <div>{r.coins}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
