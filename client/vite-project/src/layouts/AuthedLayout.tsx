import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar.tsx";
import "./AuthedLayout.css";

export default function AuthedLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

