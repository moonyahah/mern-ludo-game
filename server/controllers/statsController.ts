import type { Request, Response } from "express";
import { Game } from "../models/Game";
import { User } from "../models/User";

export async function leaderboard(req: Request, res: Response) {
  const users = await User.find({}, { username: 1, coins: 1, total_played: 1 })
    .sort({ coins: -1, total_played: 1, username: 1 })
    .limit(100)
    .exec();

  return res.json({
    leaderboard: users.map((u, idx) => ({
      rank: idx + 1,
      username: u.username,
      total_played: u.total_played,
      coins: u.coins,
    })),
  });
}

export async function history(req: Request, res: Response) {
  const user = (req as any).user;

  const games = await Game.find({ "players.user_id": user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .exec();

  return res.json({
    history: games.map((g) => ({
      id: g._id.toString(),
      total_players: g.total_players,
      status: g.status,
      players: g.players
        .slice()
        .sort((a, b) => a.rank - b.rank)
        .map((p) => ({
          username: p.username,
          rank: p.rank,
          coins_earned: p.coins_earned,
          color: p.color,
        })),
    })),
  });
}
