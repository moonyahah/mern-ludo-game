import mongoose from "mongoose";

export type UserDocument = mongoose.Document & {
  username: string;
  password: string;
  dob: Date;
  coins: number;
  total_played: number;
  auth_token?: string | null;
};

const userSchema = new mongoose.Schema<UserDocument>(
  {
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    dob: { type: Date, required: true },
    coins: { type: Number, default: 100 },
    total_played: { type: Number, default: 0 },
    auth_token: { type: String, default: null },
  },
  { timestamps: true },
);

export const User = mongoose.model<UserDocument>("User", userSchema);

