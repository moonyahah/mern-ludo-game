import crypto from "crypto";
import type { GamePlayer, GameState, MoveResult, PlayerColor, Token } from "./types";

/**
 * =========================================
 * Server-Authoritative Ludo Game Engine
 * =========================================
 *
 * This file is the "single source of truth" for game rules.
 * The client renders whatever the server sends, and the server:
 * - rolls dice
 * - decides which moves are valid
 * - applies moves
 * - applies captures
 * - advances turns / timers
 * - determines finishing order (ranks)
 *
 * Why this matters:
 * - Prevents cheating (clients cannot invent rolls/moves).
 * - Keeps all players perfectly in sync (everyone sees the same state).
 *
 * --------------------
 * Token position model
 * --------------------
 *
 * Each token is stored as an integer `steps` which means "progress for THIS token"
 * relative to its color's own start square.
 *
 * steps = -1     : token is in home (not spawned yet)
 * steps = 0..51  : outer loop (52 squares total)
 * steps = 52..56 : home stretch (5 squares leading to center)
 * steps = 57     : token finished (center)
 *
 * The mapping from (color, steps) -> absolute board square index is done by `trackIndex()`.
 * IMPORTANT: `trackIndex()` only applies to the outer loop (steps 0..51).
 *
 * --------------------
 * Home entry rules
 * --------------------
 *
 * We implement the project’s "forced entry" rule described by you:
 * - Define an "entry point" on the outer loop (OUTER_ENTRY_STEPS = 51, i.e., the last outer square).
 * - If a die roll reaches OR passes entry, the token MUST enter home stretch on that same move.
 * - Any "overshoot" beyond entry continues inside home stretch.
 * - Once inside home stretch, exact rolls are required to finish; overshoot is invalid.
 *
 * This behavior is centralized in `nextStepsFromRoll()` so validation and mutation match perfectly.
 *
 * --------------------
 * Turn / extra-turn rules
 * --------------------
 * - Rolling a 6 grants an extra turn.
 * - Capturing a token grants an extra turn.
 * - Finishing a token grants an extra turn.
 * - Rolling three consecutive 6s forfeits your turn (3rd 6 = no move, turn passes).
 *
 * --------------------
 * Capture rules
 * --------------------
 * - Safe squares (SAFE_TRACK_INDICES) cannot be captured.
 * - If an opponent has 2+ tokens stacked on a non-safe square, they are NOT capturable
 *   by a single landing token (acts like a "block").
 */

function getTurnSeconds() {
  const raw = process.env.TURN_SECONDS;
  const n = raw ? Number(raw) : NaN;
  if (Number.isFinite(n) && n > 0) return n;
  return 20;
}

const COLOR_ORDER: PlayerColor[] = ["red", "blue", "green", "yellow"];
const COLOR_START_INDEX: Record<PlayerColor, number> = {
  // Aligned to the board layout used by the frontend.
  blue: 35,
  red: 22,
  green: 9,
  yellow: 48,
};

// Standard-ish Ludo safe squares: 8 "star" squares (includes the 4 start squares).
// Safe/stop squares (confirmed via debug overlay indices)
const SAFE_TRACK_INDICES = new Set<number>([35, 27, 22, 14, 9, 1, 48, 40]);

function now() {
  return Date.now();
}

// Home-entry rule (per your spec):
// - Define the "entry square" as the last outer-track square before home stretch.
// - If a move reaches or passes that entry square, the token MUST enter home stretch immediately.
// - Any overshoot beyond entry continues inside home stretch.
// - Once inside home stretch, exact roll is required to finish; overshoot is invalid.
const OUTER_ENTRY_STEPS = 51;

function nextStepsFromRoll(prevSteps: number, roll: number): number {
  if (prevSteps < 0) return prevSteps;
  // Already inside home stretch (or finished): standard strict movement.
  if (prevSteps >= 52) return prevSteps + roll;

  // On outer track: forced entry when reaching/passing entry square.
  const stepsToEntry = Math.max(0, OUTER_ENTRY_STEPS - prevSteps);
  if (roll < stepsToEntry) return prevSteps + roll;

  const remaining = roll - stepsToEntry;
  return 52 + remaining;
}

function makeTokens(color: PlayerColor): Token[] {
  return [0, 1, 2, 3].map((n) => ({ id: `${color}-${n}`, steps: -1 }));
}

function presentColors(players: Array<Pick<GamePlayer, "color">>): PlayerColor[] {
  const present = new Set(players.map((p) => p.color));
  return COLOR_ORDER.filter((c) => present.has(c));
}

function activeColors(state: GameState): PlayerColor[] {
  const present = new Set(
    state.players
      .filter((p) => !p.left)
      .filter((p) => !p.tokens.every((t) => t.steps === 57))
      .map((p) => p.color),
  );
  return COLOR_ORDER.filter((c) => present.has(c));
}

function nextActiveColor(state: GameState): PlayerColor {
  const colors = activeColors(state);
  const idx = colors.indexOf(state.activeColor);
  return colors[(idx + 1) % colors.length] ?? colors[0]!;
}

function maybeFinishGame(next: GameState): Array<{ type: "system"; text: string }> {
  // Game ends when only 1 player remains who hasn't finished (and hasn't left).
  const contenders = next.players.filter((p) => !p.left);
  const finishedColors = new Set(next.winnerColors);
  const unfinished = contenders.filter((p) => !p.tokens.every((t) => t.steps === 57));

  if (unfinished.length <= 1) {
    // Assign the last remaining player's rank automatically (if any).
    const last = unfinished[0];
    if (last && !finishedColors.has(last.color)) {
      next.winnerColors.push(last.color);
    }
    next.status = "finished";
    next.currentRoll = null;
    next.sixStreak = 0;
    return [{ type: "system", text: "Game finished." }];
  }

  return [];
}

export function createGame(args: {
  id: string;
  players: Array<{ userId: string; username: string; color: PlayerColor }>;
}): GameState {
  const players: GamePlayer[] = args.players.map((p) => ({
    userId: p.userId,
    username: p.username,
    color: p.color,
    tokens: makeTokens(p.color),
    connected: true,
    left: false,
    stats: { captures: 0, turnsTaken: 0, sixes: 0, finished: 0 },
  }));

  const colors = presentColors(players);
  const first = colors[0] ?? "red";
  const t = now();
  const turnSeconds = getTurnSeconds();
  return {
    id: args.id,
    status: "playing",
    createdAt: t,
    players,
    activeColor: first,
    currentRoll: null,
    rollHistory: [],
    sixStreak: 0,
    turnStartedAt: t,
    turnDeadlineAt: t + turnSeconds * 1000,
    winnerColors: [],
  };
}

export function getPlayer(state: GameState, color: PlayerColor) {
  return state.players.find((p) => p.color === color) ?? null;
}

export function getPlayerByUserId(state: GameState, userId: string) {
  return state.players.find((p) => p.userId === userId) ?? null;
}

export function trackIndex(color: PlayerColor, steps: number): number | null {
  if (steps < 0 || steps > 51) return null;
  // Opposite direction: step 1 moves to previous index on the global track.
  return (COLOR_START_INDEX[color] - steps + 52) % 52;
}

function cloneState(state: GameState): GameState {
  // We use JSON cloning because our state object is plain data (no methods, Dates, Maps, etc).
  // This keeps engine functions “pure” from the caller’s perspective (they return a new state).
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function rollDice(state: GameState, color: PlayerColor): MoveResult {
  if (state.status !== "playing") return { ok: false, error: "Game is not active." };
  if (state.activeColor !== color) return { ok: false, error: "Not your turn." };
  if (state.currentRoll !== null) return { ok: false, error: "You already rolled." };

  const next = cloneState(state);
  const player = getPlayer(next, color);
  if (!player) return { ok: false, error: "Player not found." };

  const roll = 1 + Math.floor(Math.random() * 6);
  next.currentRoll = roll;
  next.rollHistory = [roll, ...next.rollHistory].slice(0, 5);
  player.stats.turnsTaken += 1;
  if (roll === 6) player.stats.sixes += 1;

  const events: Array<{ type: "system"; text: string }> = [{ type: "system", text: `${player.username} rolled a ${roll}.` }];

  // 3 consecutive 6s => turn is forfeited (no move on the 3rd 6).
  next.sixStreak = roll === 6 ? (next.sixStreak ?? 0) + 1 : 0;
  if (next.sixStreak >= 3) {
    next.currentRoll = null;
    next.sixStreak = 0;

    const remaining = activeColors(next);
    if (remaining.length === 0) {
      next.status = "finished";
    } else {
      next.activeColor = remaining.includes(next.activeColor) ? nextActiveColor(next) : remaining[0]!;
    }
    const t = now();
    next.turnStartedAt = t;
    next.turnDeadlineAt = t + getTurnSeconds() * 1000;
    events.push({ type: "system", text: `Rolled three consecutive 6s; turn forfeited.` });
    return { ok: true, state: next, events };
  }

  // If there are no valid moves after rolling, immediately pass the turn.
  const valid = listValidMoves(next, color);
  if (valid.length === 0) {
    next.currentRoll = null;
    next.sixStreak = 0;
    const remaining = activeColors(next);
    if (remaining.length === 0) {
      next.status = "finished";
    } else {
      next.activeColor = remaining.includes(next.activeColor) ? nextActiveColor(next) : remaining[0]!;
    }
    const t = now();
    next.turnStartedAt = t;
    next.turnDeadlineAt = t + getTurnSeconds() * 1000;
    events.push({ type: "system", text: `No valid moves for ${color}; turn passed.` });
  }

  events.push(...maybeFinishGame(next));
  return { ok: true, state: next, events };
}

export function listValidMoves(state: GameState, color: PlayerColor): string[] {
  const player = getPlayer(state, color);
  if (!player) return [];
  const roll = state.currentRoll;
  if (!roll) return [];

  const moves: string[] = [];
  for (const token of player.tokens) {
    if (token.steps === 57) continue;
    if (token.steps === -1) {
      if (roll === 6) moves.push(token.id);
      continue;
    }
    const nextSteps = nextStepsFromRoll(token.steps, roll);
    // Exact finish: finished is 57; cannot overshoot.
    if (nextSteps <= 57) moves.push(token.id);
  }
  return moves;
}

function applyCapture(
  next: GameState,
  mover: GamePlayer,
  landedTrackIndex: number,
): { events: Array<{ type: "system"; text: string }>; captured: boolean } {
  const events: Array<{ type: "system"; text: string }> = [];
  const isSafe = SAFE_TRACK_INDICES.has(landedTrackIndex);
  let captured = false;
  let prevented = false;

  // If an opponent has 2+ tokens stacked on a non-safe square, it acts as a "block":
  // a single token landing there cannot capture them (it may stack on it or pass over).
  const stackedByColor = new Map<PlayerColor, Token[]>();
  for (const opponent of next.players) {
    if (opponent.color === mover.color) continue;
    for (const tok of opponent.tokens) {
      const idx = trackIndex(opponent.color, tok.steps);
      if (idx === null) continue;
      if (idx !== landedTrackIndex) continue;
      const arr = stackedByColor.get(opponent.color) ?? [];
      arr.push(tok);
      stackedByColor.set(opponent.color, arr);
    }
  }

  // Safe squares: never capture regardless of stack size.
  if (isSafe) {
    if (stackedByColor.size > 0) {
      prevented = true;
    }
    if (prevented) {
      events.push({ type: "system", text: `Capture prevented: safe square.` });
    }
    return { events, captured: false };
  }

  // Apply captures only against opponent colors with exactly 1 token on the square.
  for (const [color, toks] of stackedByColor.entries()) {
    if (toks.length >= 2) {
      prevented = true;
      continue;
    }
    const tok = toks[0];
    if (!tok) continue;
    tok.steps = -1;
    mover.stats.captures += 1;
    captured = true;

    const opponentName = next.players.find((p) => p.color === color)?.username ?? color;
    events.push({ type: "system", text: `${mover.username} captured ${opponentName}'s token.` });
  }

  if (prevented && !captured) {
    events.push({ type: "system", text: `Capture prevented: stacked tokens.` });
  }

  return { events, captured };
}

export function moveToken(state: GameState, color: PlayerColor, tokenId: string): MoveResult {
  if (state.status !== "playing") return { ok: false, error: "Game is not active." };
  if (state.activeColor !== color) return { ok: false, error: "Not your turn." };
  const roll = state.currentRoll;
  if (!roll) return { ok: false, error: "Roll first." };

  const next = cloneState(state);
  const player = getPlayer(next, color);
  if (!player) return { ok: false, error: "Player not found." };
  const token = player.tokens.find((t) => t.id === tokenId);
  if (!token) return { ok: false, error: "Token not found." };

  const valid = listValidMoves(next, color);
  if (!valid.includes(tokenId)) return { ok: false, error: "Invalid move." };

  const events: Array<{ type: "system"; text: string }> = [];
  let finishedToken = false;
  let capturedToken = false;
  if (token.steps === -1) {
    token.steps = 0;
    events.push({ type: "system", text: `${player.username} brought a token onto the board.` });
  } else {
    const prevSteps = token.steps;
    token.steps = nextStepsFromRoll(token.steps, roll);
    if (prevSteps <= 51 && token.steps >= 52 && token.steps <= 56) {
      events.push({ type: "system", text: `${player.username}'s token entered the home stretch.` });
    }
    if (token.steps === 57) {
      player.stats.finished += 1;
      finishedToken = true;
      events.push({ type: "system", text: `${player.username} finished a token!` });
    }
  }

  const landedIdx = trackIndex(player.color, token.steps);
  if (landedIdx !== null) {
    const cap = applyCapture(next, player, landedIdx);
    events.push(...cap.events);
    capturedToken = cap.captured;
  }

  // Check "player finished" (record standings order)
  if (player.tokens.every((t) => t.steps === 57) && !next.winnerColors.includes(player.color)) {
    next.winnerColors.push(player.color);
    const rank = next.winnerColors.length;
    events.push({ type: "system", text: `${player.username} finished all tokens (rank ${rank}).` });
  }

  // If only one unfinished player remains, end the game and assign last rank.
  events.push(...maybeFinishGame(next));
  if (next.status === "finished") {
    return { ok: true, state: next, events };
  }

  // Turn advancement rules: 6 grants extra turn; otherwise next player.
  // NOTE: extra-turn can also be granted by capture or finishing a token (see keepTurn logic below).
  next.currentRoll = null;
  const t = now();
  next.turnStartedAt = t;
  next.turnDeadlineAt = t + getTurnSeconds() * 1000;

  if (next.status === "playing") {
    const remaining = activeColors(next);
    if (remaining.length === 0) {
      next.status = "finished";
    } else {
      // Extra turn triggers:
      // - rolled 6
      // - captured a token
      // - finished a token
      const keepTurn = roll === 6 || capturedToken || finishedToken;

      if (!keepTurn) {
        next.activeColor = remaining.includes(next.activeColor) ? nextActiveColor(next) : remaining[0]!;
        next.sixStreak = 0;
      }
      // If we keep the turn for a reason other than rolling a 6, the 6-streak must reset.
      if (keepTurn && roll !== 6) {
        next.sixStreak = 0;
      }
      // Extra turn on 6, but if the player has finished, pass immediately.
      if (!remaining.includes(next.activeColor)) {
        next.activeColor = remaining[0]!;
        next.sixStreak = 0;
      }
    }
  }

  return { ok: true, state: next, events };
}

export function autoPlayRandomMove(state: GameState): { state: GameState; events: Array<{ type: "system"; text: string }> } {
  const color = state.activeColor;
  let next = state;
  const allEvents: Array<{ type: "system"; text: string }> = [];

  // Faster debug: if the active player is disconnected (AI), play quickly.
  if (next.currentRoll === null) {
    const rolled = rollDice(next, color);
    if (rolled.ok) {
      next = rolled.state;
      allEvents.push(...rolled.events);
    }
  }

  const valid = listValidMoves(next, color);
  if (valid.length === 0) {
    // no moves -> pass turn
    const passed = cloneState(next);
    passed.currentRoll = null;
    const remaining = activeColors(passed);
    if (remaining.length === 0) {
      passed.status = "finished";
    } else {
      passed.activeColor = remaining.includes(passed.activeColor) ? nextActiveColor(passed) : remaining[0]!;
    }
    const t = now();
    passed.turnStartedAt = t;
    passed.turnDeadlineAt = t + getTurnSeconds() * 1000;
    allEvents.push({ type: "system", text: `No valid moves for ${color}; turn passed.` });
    return { state: passed, events: allEvents };
  }

  const pick = valid[Math.floor(Math.random() * valid.length)]!;
  const moved = moveToken(next, color, pick);
  if (moved.ok) {
    allEvents.push(...moved.events);
    return { state: moved.state, events: allEvents };
  }

  // fallback: pass
  const passed = cloneState(next);
  passed.currentRoll = null;
  const remaining = activeColors(passed);
  if (remaining.length === 0) {
    passed.status = "finished";
  } else {
    passed.activeColor = remaining.includes(passed.activeColor) ? nextActiveColor(passed) : remaining[0]!;
  }
  const t = now();
  passed.turnStartedAt = t;
  passed.turnDeadlineAt = t + getTurnSeconds() * 1000;
  allEvents.push({ type: "system", text: `Auto-play failed; turn passed.` });
  return { state: passed, events: allEvents };
}

export function makeGameId() {
  return crypto.randomUUID();
}
