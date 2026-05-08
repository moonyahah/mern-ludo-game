import { useState, type FormEvent } from "react";
import { useAuth } from "../state/auth/AuthContext.tsx";
import { apiFetch } from "../api.ts";
import "./pageBasics.css";

export default function UpdateProfile() {
  const { user, refresh } = useAuth();
  const [username, setUsername] = useState(user?.username ?? "");
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    void (async () => {
      const { res, data } = await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          username: username.trim() || undefined,
          dob: dob || undefined,
          password: password || undefined,
        }),
      });
      setSaving(false);
      if (!res.ok) {
        setError((data as any)?.error ?? "Update failed");
        return;
      }
      setPassword("");
      await refresh();
    })();
  }

  return (
    <div className="page">
      <h1 className="page-title">Update Profile</h1>
      <p className="page-subtitle">Edit username, date of birth, and password.</p>

      <form className="panel form" onSubmit={onSubmit}>
        {error ? <div className="auth-error">{error}</div> : null}
        <label className="field">
          Username
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          Date of birth
          <input className="input" value={dob} onChange={(e) => setDob(e.target.value)} type="date" />
        </label>
        <label className="field">
          Password
          <input
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            autoComplete="new-password"
          />
        </label>
        <div className="row">
          <button className="btn btn-primary" type="submit">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
