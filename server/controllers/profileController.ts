import type { Request, Response } from "express";
import { User } from "../models/User";
export async function updateProfile(req: Request, res: Response) {
  const user = (req as any).user;

  const { username, password, dob } = req.body as {
    username?: string;
    password?: string;
    dob?: string;
  };

  if (username && username !== user.username) {
    const taken = await User.findOne({ username }).exec();
    if (taken) return res.status(409).json({ error: "Username already taken" });
    user.username = username;
  }

  if (typeof password === "string" && password.length > 0) {
    user.password = password;
  }

  if (typeof dob === "string" && dob.length > 0) {
    user.dob = new Date(dob);
  }

  await user.save();

  return res.json({
    user: {
      id: user._id.toString(),
      username: user.username,
      coins: user.coins,
      total_played: user.total_played,
    },
  });
}
