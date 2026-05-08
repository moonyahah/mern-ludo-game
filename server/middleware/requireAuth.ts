import type { NextFunction, Request, Response } from "express";
import { User } from "../models/User";
import { AUTH_COOKIE_NAME, getCookie } from "../utils/cookies";
import type { UserDocument } from "../models/User";

export type AuthedRequest = Request & { user: UserDocument };

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = getCookie(req, AUTH_COOKIE_NAME);
    if (!token) return res.status(401).json({ error: "Not authenticated" });
    const user = await User.findOne({ auth_token: token }).exec();
    if (!user) return res.status(401).json({ error: "Invalid session" });
    (req as AuthedRequest).user = user;
    next();
  } catch (err) {
    next(err);
  }
}
