import "./LudoBoard.css";
import boardUrl from "../assets/ludo-board.svg";
import { HOME_POSITIONS, MAIN_TRACK, SAFE_INDICES, coordForToken, type PlayerColor } from "../game/boardCoords.ts";

/**
 * =========================================
 * LudoBoard (Visual Board + Token Overlay)
 * =========================================
 *
 * This component is purely UI:
 * - Renders the board background image (SVG).
 * - Places tokens at coordinates computed from `steps` via `coordForToken()`.
 * - Allows clicks on tokens ONLY if the server says the token is a valid move.
 *
 * Stacking:
 * - If multiple tokens occupy the same square, we offset them slightly so both are visible.
 * - Special case: center square (finished) only shows one token to avoid clutter.
 *
 * Debug overlay:
 * - If URL has `?debug=1`, we render the main-track indices on top of the board to help
 *   verify safe squares and start indices visually.
 */

type TokenView = {
  id: string;
  color: PlayerColor;
  steps: number;
  clickable: boolean;
  label: string;
};

function tokenIndexFromId(id: string): number {
  const parts = id.split("-");
  const n = Number(parts[1]);
  return Number.isFinite(n) ? n : 0;
}

export default function LudoBoard(props: {
  tokens: TokenView[];
  onTokenClick: (tokenId: string) => void;
}) {
  const debug = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");

  const tokensWithPos = props.tokens.map((t) => {
    let pos = coordForToken(t.color, t.steps);
    if (!pos && t.steps < 0) {
      const idx = tokenIndexFromId(t.id);
      pos = HOME_POSITIONS[t.color][idx] ?? null;
    }
    return { ...t, pos };
  });

  // Stack tokens that share the same square so they don't perfectly overlap.
  const stackKeyToIds = new Map<string, string[]>();
  for (const t of tokensWithPos) {
    if (!t.pos) continue;
    const key = `${t.pos.r},${t.pos.c}`;
    const arr = stackKeyToIds.get(key) ?? [];
    arr.push(t.id);
    stackKeyToIds.set(key, arr);
  }
  for (const arr of stackKeyToIds.values()) arr.sort();

  // Center (finish) can get crowded; show only a single token if any are finished.
  const centerKey = "7,7";
  const centerStack = stackKeyToIds.get(centerKey) ?? [];
  const showCenterTokenId = centerStack[0] ?? null;

  return (
    <div className="boardWrap">
      <div className="boardGrid" role="img" aria-label="Ludo board">
        <img className="boardImg" src={boardUrl} alt="" />

        {debug
          ? MAIN_TRACK.map((p, idx) => (
              <div
                key={`idx-${idx}`}
                className={`trackIndex ${SAFE_INDICES.has(idx) ? "trackIndex-safe" : ""}`}
                style={{
                  left: `${((p.c + 0.5) / 15) * 100}%`,
                  top: `${((p.r + 0.5) / 15) * 100}%`,
                }}
                title={`track ${idx}`}
              >
                {idx}
              </div>
            ))
          : null}

        {/* tokens */}
        {tokensWithPos.map((t) => {
          if (!t.pos) return null;
          const key = `${t.pos.r},${t.pos.c}`;
          if (key === centerKey && showCenterTokenId && showCenterTokenId !== t.id) return null;
          const stack = stackKeyToIds.get(key) ?? [];
          const stackIndex = Math.max(0, stack.indexOf(t.id));
          // Small 2x2-ish spread; keeps the stack readable without leaving the square.
          const offsets = [
            { x: 0, y: 0 },
            { x: 8, y: -6 },
            { x: -8, y: 6 },
            { x: 8, y: 6 },
          ];
          const o = offsets[stackIndex % offsets.length] ?? offsets[0]!;
          return (
            <button
              key={t.id}
              className={`token token-${t.color} ${t.clickable ? "token-clickable" : ""}`}
              style={{
                left: `${((t.pos.c + 0.5) / 15) * 100}%`,
                top: `${((t.pos.r + 0.5) / 15) * 100}%`,
                ["--stack-x" as any]: `${o.x}px`,
                ["--stack-y" as any]: `${o.y}px`,
              }}
              type="button"
              disabled={!t.clickable}
              onClick={t.clickable ? () => props.onTokenClick(t.id) : undefined}
              title={t.id}
            >
              <span className="pawn" aria-hidden />
            </button>
          );
        })}
      </div>
      <div className="boardHint">
        Safe squares are highlighted. You must roll a <span className="mono">6</span> to bring a token out of home.
      </div>
    </div>
  );
}
