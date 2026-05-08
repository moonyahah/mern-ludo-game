import mongoose from "mongoose";

export type GamePlayer = {
  user_id: mongoose.Types.ObjectId;
  username: string;
  color: "red" | "blue" | "green" | "yellow";
  rank: number;
  coins_earned: number;
};

export type GameDocument = mongoose.Document & {
  total_players: number;
  players: GamePlayer[];
  status: "waiting" | "playing" | "finished";
  started_at?: Date | null;
  finished_at?: Date | null;
};

const gameSchema = new mongoose.Schema<GameDocument>(
  {
    total_players: { type: Number, required: true },
    players: [
      {
        user_id: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "User" },
        username: { type: String, required: true },
        color: { type: String, required: true, enum: ["red", "blue", "green", "yellow"] },
        rank: { type: Number, required: true },
        coins_earned: { type: Number, required: true },
      },
    ],
    status: { type: String, enum: ["waiting", "playing", "finished"], default: "waiting" },
    started_at: { type: Date, default: null },
    finished_at: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Game = mongoose.model<GameDocument>("Game", gameSchema);

