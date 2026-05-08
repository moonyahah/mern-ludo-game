import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth/AuthContext.tsx";
import "./Navbar.css";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function onLogout() {
    logout();
    navigate("/", { replace: true });
  }

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link className="nav-brand" to="/home">
          <span className="nav-brand-icon" aria-hidden>
            L
          </span>
          <span className="nav-brand-text">LUDO</span>
        </Link>

        <nav className="nav-links" aria-label="Primary">
          <NavLink className="nav-link" to="/home" end>
            Home
          </NavLink>
          <NavLink className="nav-link" to="/newgame/lobby">
            Play
          </NavLink>
          <NavLink className="nav-link" to="/leaderboard">
            Leaderboard
          </NavLink>
          <NavLink className="nav-link" to="/history">
            History
          </NavLink>
        </nav>

        <div className="nav-user">
          <div className="nav-user-meta">
          <div className="nav-user-row">
              <span className="nav-username">{user?.username ?? "Player"}</span>
              <span className="nav-sep">•</span>
              <span className="nav-coins">{user?.coins ?? 0} coins</span>
          </div>
            <div className="nav-user-actions">
              <Link className="nav-action" to="/update-profile">
                Update Profile
              </Link>
              <button className="nav-action nav-action-button" onClick={onLogout}>
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
