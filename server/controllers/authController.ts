import type { Request, Response } from "express";
import crypto from "crypto";
import { User } from "../models/User";
import { AUTH_COOKIE_NAME } from "../utils/cookies";

function setAuthCookie(res: Response, token: string) {
  const maxAgeMs = 1000 * 60 * 60 * 24 * 7; // 7 days
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: maxAgeMs,
    path: "/",
  });
}

export async function signup(req: Request, res: Response) {
  const { username, password, dob } = req.body as {
    username?: string;
    password?: string;
    dob?: string;
  };

  if (!username || !password || !dob) {
    return res.status(400).json({ error: "username, password, dob are required" });
  }

  const existing = await User.findOne({ username }).exec();
  if (existing) return res.status(409).json({ error: "Username already taken" });

  const user = await User.create({
    username,
    password,
    dob: new Date(dob),
    coins: 100,
    total_played: 0,
  });

  const token = crypto.randomUUID();
  user.auth_token = token;
  await user.save();
  setAuthCookie(res, token);

  return res.json({
    user: { id: user._id.toString(), username: user.username, coins: user.coins, total_played: user.total_played },
  });
}

export async function login(req: Request, res: Response) {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }

  const user = await User.findOne({ username }).exec();
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  if (user.password !== password) return res.status(401).json({ error: "Invalid credentials" });

  const token = crypto.randomUUID();
  user.auth_token = token;
  await user.save();
  setAuthCookie(res, token);

  return res.json({
    user: { id: user._id.toString(), username: user.username, coins: user.coins, total_played: user.total_played },
  });
}

export async function me(req: Request, res: Response) {
  const user = (req as any).user;
  return res.json({ user: { id: user._id.toString(), username: user.username, coins: user.coins, total_played: user.total_played } });
}

export async function logout(req: Request, res: Response) {
  const user = (req as any).user;
  user.auth_token = null;
  await user.save();
  res.clearCookie(AUTH_COOKIE_NAME, { path: "/" });
  return res.json({ ok: true });
}
