export type PlayerColor = "red" | "blue" | "green" | "yellow";

/**
 * Types shared between:
 * - the game engine (`server/game/engine.ts`)
 * - the socket layer (`server/socket/index.ts`) which sends `game:state` to clients
 *
 * These are intentionally plain JSON-serializable types because Socket.IO messages must be
 * serializable and because we clone state by JSON in the engine.
 */

export type Token = {
  id: string;
  // Distance-from-start model:
  // -1 = in home (not on board)
  // 0..51 = main loop (52 squares)
  // 52..56 = home stretch (5 squares)
  // 57 = finished (center)
  steps: number;
};

export type GamePlayer = {
  userId: string;
  username: string;
  color: PlayerColor;
  tokens: Token[];
  connected: boolean;
  left: boolean;
  stats: {
    captures: number;
    turnsTaken: number;
    sixes: number;
    finished: number;
  };
};

export type GameStatus = "waiting" | "playing" | "finished";

export type GameState = {
  id: string;
  status: GameStatus;
  createdAt: number;
  players: GamePlayer[];
  activeColor: PlayerColor;
  currentRoll: number | null;
  rollHistory: number[];
  // Number of consecutive 6s rolled by the current active player during their current turn chain.
  // Resets when the turn passes to the next player.
  sixStreak: number;
  turnStartedAt: number;
  turnDeadlineAt: number;
  winnerColors: PlayerColor[];
  validMovesByColor?: Partial<Record<PlayerColor, string[]>>;
};

export type MoveResult =
  | { ok: true; state: GameState; events: Array<{ type: "system"; text: string }> }
  | { ok: false; error: string };
