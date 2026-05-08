import { Link } from "react-router-dom";
import "./pageBasics.css";

export default function Home() {
  return (
    <div className="page">
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">
        Pick what you want to do next: play a game, view the leaderboard, or review your match
        history.
      </p>

      <div className="card-grid">
        <Link className="card" to="/newgame/lobby">
          <div className="card-title">Play</div>
          <div className="card-body">Join the lobby and start a 2–4 player game.</div>
        </Link>
        <Link className="card" to="/leaderboard">
          <div className="card-title">Leaderboard</div>
          <div className="card-body">See global rankings sorted by coins.</div>
        </Link>
        <Link className="card" to="/history">
          <div className="card-title">History</div>
          <div className="card-body">Your past matches and coins earned.</div>
        </Link>
        <Link className="card" to="/update-profile">
          <div className="card-title">Update Profile</div>
          <div className="card-body">Edit username, date of birth, and password.</div>
        </Link>
      </div>
    </div>
  );
}

