export type Coord = { r: number; c: number };
export type PlayerColor = "red" | "blue" | "green" | "yellow";

/**
 * =========================================
 * Board Coordinate System (Client Rendering)
 * =========================================
 *
 * The server stores token positions as an abstract number: `steps`.
 * This file converts those steps into concrete (row, col) coordinates on our 15x15 board grid.
 *
 * IMPORTANT: This mapping must match the server’s logic in:
 * - `server/game/engine.ts` (trackIndex + step model)
 *
 * We render a static board background (SVG), then place tokens on top using these coords.
 *
 * Token step model (must match server):
 * -1      : token in home (not spawned)
 * 0..51   : outer loop (52 squares)
 * 52..56  : home stretch (5 colored squares leading to center)
 * 57      : center (finished)
 */

// Main track coordinates (52 squares) aligned with the reference board / provided ludo-game constants.
export const MAIN_TRACK: Coord[] = [
  { r: 6, c: 13 },
  { r: 6, c: 12 },
  { r: 6, c: 11 },
  { r: 6, c: 10 },
  { r: 6, c: 9 },
  { r: 5, c: 8 },
  { r: 4, c: 8 },
  { r: 3, c: 8 },
  { r: 2, c: 8 },
  { r: 1, c: 8 },
  { r: 0, c: 8 },
  { r: 0, c: 7 },
  { r: 0, c: 6 },
  { r: 1, c: 6 },
  { r: 2, c: 6 },
  { r: 3, c: 6 },
  { r: 4, c: 6 },
  { r: 5, c: 6 },
  { r: 6, c: 5 },
  { r: 6, c: 4 },
  { r: 6, c: 3 },
  { r: 6, c: 2 },
  { r: 6, c: 1 },
  { r: 6, c: 0 },
  { r: 7, c: 0 },
  { r: 8, c: 0 },
  { r: 8, c: 1 },
  { r: 8, c: 2 },
  { r: 8, c: 3 },
  { r: 8, c: 4 },
  { r: 8, c: 5 },
  { r: 9, c: 6 },
  { r: 10, c: 6 },
  { r: 11, c: 6 },
  { r: 12, c: 6 },
  { r: 13, c: 6 },
  { r: 14, c: 6 },
  { r: 14, c: 7 },
  { r: 14, c: 8 },
  { r: 13, c: 8 },
  { r: 12, c: 8 },
  { r: 11, c: 8 },
  { r: 10, c: 8 },
  { r: 9, c: 8 },
  { r: 8, c: 9 },
  { r: 8, c: 10 },
  { r: 8, c: 11 },
  { r: 8, c: 12 },
  { r: 8, c: 13 },
  { r: 8, c: 14 },
  { r: 7, c: 14 },
  { r: 6, c: 14 },
];

// Start indices for each color on MAIN_TRACK (matches provided constants + reference board).
export const COLOR_START_INDEX: Record<PlayerColor, number> = {
  blue: 35,
  red: 22,
  green: 9,
  yellow: 48,
};

// Safe/stop squares (confirmed via debug overlay indices)
export const SAFE_INDICES = new Set<number>([35, 27, 22, 14, 9, 1, 48, 40]);

export const HOME_STRETCH: Record<PlayerColor, Coord[]> = {
  // These are the 5 colored squares leading into the center for each side.
  // Mapped to match the user's reference:
  // blue line is to the right of blue start, red line is below red start,
  // green line is to the left of green start, yellow line is above yellow start.
  blue: [
    { r: 13, c: 7 },
    { r: 12, c: 7 },
    { r: 11, c: 7 },
    { r: 10, c: 7 },
    { r: 9, c: 7 },
  ],
  red: [
    { r: 7, c: 1 },
    { r: 7, c: 2 },
    { r: 7, c: 3 },
    { r: 7, c: 4 },
    { r: 7, c: 5 },
  ],
  green: [
    { r: 1, c: 7 },
    { r: 2, c: 7 },
    { r: 3, c: 7 },
    { r: 4, c: 7 },
    { r: 5, c: 7 },
  ],
  yellow: [
    { r: 7, c: 13 },
    { r: 7, c: 12 },
    { r: 7, c: 11 },
    { r: 7, c: 10 },
    { r: 7, c: 9 },
  ],
};

export const CENTER: Coord = { r: 7, c: 7 };

export const HOME_POSITIONS: Record<PlayerColor, Coord[]> = {
  red: [
    { r: 2, c: 2 },
    { r: 2, c: 4 },
    { r: 4, c: 2 },
    { r: 4, c: 4 },
  ],
  green: [
    { r: 2, c: 10 },
    { r: 2, c: 12 },
    { r: 4, c: 10 },
    { r: 4, c: 12 },
  ],
  blue: [
    { r: 10, c: 2 },
    { r: 10, c: 4 },
    { r: 12, c: 2 },
    { r: 12, c: 4 },
  ],
  yellow: [
    { r: 10, c: 10 },
    { r: 10, c: 12 },
    { r: 12, c: 10 },
    { r: 12, c: 12 },
  ],
};

export function coordForToken(color: PlayerColor, steps: number): Coord | null {
  if (steps < 0) return null;
  if (steps <= 51) {
    // Move in the opposite direction around the board:
    // step 0 is the start square, then step 1 goes to the previous index on MAIN_TRACK.
    const idx = (COLOR_START_INDEX[color] - steps + 52) % 52;
    return MAIN_TRACK[idx] ?? null;
  }
  if (steps >= 52 && steps <= 56) {
    return HOME_STRETCH[color][steps - 52] ?? null;
  }
  if (steps === 57) return CENTER;
  return null;
}
