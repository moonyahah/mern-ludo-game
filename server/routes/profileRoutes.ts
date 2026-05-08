import { Router } from "express";
import { updateProfile } from "../controllers/profileController";
import { requireAuth } from "../middleware/requireAuth";

export const profileRouter = Router();

profileRouter.patch("/", requireAuth, updateProfile);

