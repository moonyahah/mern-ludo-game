import type { GameState } from "../game/types";

export type PlayerColor = "red" | "blue" | "green" | "yellow";

export type LobbyPlayer = {
  socketId: string;
  userId: string;
  username: string;
  color: PlayerColor;
};

export type LobbyState = {
  players: LobbyPlayer[];
  createdAt: number;
};

export type SocketServerToClientEvents = {
  "lobby:state": (state: { players: Array<Pick<LobbyPlayer, "username" | "color">> }) => void;
  "game:start": (payload: { gameId: string }) => void;
  "game:state": (state: GameState) => void;
  "chat:message": (msg: { from: string; text: string; ts: number; system?: boolean }) => void;
  "error:message": (payload: { error: string }) => void;
};

export type SocketClientToServerEvents = {
  "room:join": (payload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "room:leave": (payload: { scope: "lobby" } | { scope: "game"; gameId: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:join": (payload: { gameId: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:start": (payload: unknown, ack?: (res: { ok: boolean; error?: string; gameId?: string }) => void) => void;
  "chat:send": (payload: { text: string; gameId?: string }, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:roll": (payload: { gameId?: string } | unknown, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  "game:move": (payload: { tokenId: string; gameId?: string } | unknown, ack?: (res: { ok: boolean; error?: string }) => void) => void;
};
