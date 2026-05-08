import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth/AuthContext.tsx";
import "./authPages.css";

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !dob || !password || !confirmPassword) {
      setError("Please fill out all fields.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    void (async () => {
      setSubmitting(true);
      const res = await signup({ username: username.trim(), password, dob });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      navigate("/home", { replace: true });
    })();
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Sign Up</h1>
        <p className="auth-subtitle">Create an account (starts with 100 coins).</p>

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
            Date of birth
            <input
              className="auth-input"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              type="date"
            />
          </label>
          <label className="auth-label">
            Password
            <input
              className="auth-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="new-password"
            />
          </label>
          <label className="auth-label">
            Confirm password
            <input
              className="auth-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              type="password"
              autoComplete="new-password"
            />
          </label>

          {error ? <div className="auth-error">{error}</div> : null}

          <button className="auth-primary" type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create account"}
          </button>
        </form>

        <div className="auth-footer">
          <Link className="auth-link" to="/">
            Back to landing
          </Link>
          <span className="auth-muted">•</span>
          <Link className="auth-link" to="/login">
            Already have an account? Login
          </Link>
        </div>
      </div>
    </div>
  );
}
