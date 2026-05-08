import { Router } from "express";
import { history, leaderboard } from "../controllers/statsController";
import { requireAuth } from "../middleware/requireAuth";

export const statsRouter = Router();

statsRouter.get("/leaderboard", requireAuth, leaderboard);
statsRouter.get("/history", requireAuth, history);
