import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing.tsx";
import Login from "./pages/Login.tsx";
import Signup from "./pages/Signup.tsx";
import Home from "./pages/Home.tsx";
import Lobby from "./pages/Lobby.tsx";
import Game from "./pages/Game.tsx";
import Leaderboard from "./pages/Leaderboard.tsx";
import History from "./pages/History.tsx";
import UpdateProfile from "./pages/UpdateProfile.tsx";
import AuthedLayout from "./layouts/AuthedLayout.tsx";
import RequireAuth from "./state/auth/RequireAuth.tsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<RequireAuth />}>
        <Route element={<AuthedLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/newgame/lobby" element={<Lobby />} />
          <Route path="/newgame/:gameId" element={<Game />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/history" element={<History />} />
          <Route path="/update-profile" element={<UpdateProfile />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App
