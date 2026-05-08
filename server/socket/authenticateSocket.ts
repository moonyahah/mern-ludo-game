import type { Socket } from "socket.io";
import { User } from "../models/User";
import { AUTH_COOKIE_NAME, getCookieFromHeader } from "../utils/cookies";

export type AuthedSocketData = {
  userId: string;
  username: string;
};

export async function authenticateSocket(socket: Socket): Promise<AuthedSocketData | null> {
  const cookieHeader = socket.handshake.headers.cookie;
  const token = getCookieFromHeader(cookieHeader, AUTH_COOKIE_NAME);
  if (!token) return null;

  const user = await User.findOne({ auth_token: token }).exec();
  if (!user) return null;

  return { userId: user._id.toString(), username: user.username };
}

