import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth/AuthContext.tsx";
import "./authPages.css";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError("Please enter username and password.");
      return;
    }

    void (async () => {
      setSubmitting(true);
      const res = await login({ username: username.trim(), password });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const dest = location.state?.from ?? "/home";
      navigate(dest, { replace: true });
    })();
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Login</h1>
        <p className="auth-subtitle">Enter your username and password.</p>

        <form onSubmit={onSubmit} className="auth-form">
          <label className="auth-label">
            Username
            <input
              className="auth-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label className="auth-label">
            Password
            <input
              className="auth-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
            />
          </label>

          {error ? <div className="auth-error">{error}</div> : null}

          <button className="auth-primary" type="submit" disabled={submitting}>
            {submitting ? "Logging in…" : "Login"}
          </button>
        </form>

        <div className="auth-footer">
          <Link className="auth-link" to="/">
            Back to landing
          </Link>
          <span className="auth-muted">•</span>
          <Link className="auth-link" to="/signup">
            Need an account? Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
