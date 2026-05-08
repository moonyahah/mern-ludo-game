import "./Dice.css";

/**
 * Dice UI component
 *
 * Purpose:
 * - Renders a dice "image" (SVG) with pips for values 1..6.
 * - Shows a "?" when value is null (i.e. before the server sends a roll).
 * - Adds a simple roll animation via a CSS class.
 *
 * Note:
 * The server is the ONLY place where dice is actually rolled.
 * The click here only triggers the socket event; the displayed face updates when `game:state`
 * comes back from the server with `currentRoll`.
 */

function pipPositions(n: number) {
  // 3x3 grid positions, in percent.
  const C = 50;
  const L = 23;
  const R = 77;
  const T = 23;
  const B = 77;
  const M = 50;

  switch (n) {
    case 1:
      return [{ x: C, y: C }];
    case 2:
      return [
        { x: L, y: T },
        { x: R, y: B },
      ];
    case 3:
      return [
        { x: L, y: T },
        { x: C, y: C },
        { x: R, y: B },
      ];
    case 4:
      return [
        { x: L, y: T },
        { x: R, y: T },
        { x: L, y: B },
        { x: R, y: B },
      ];
    case 5:
      return [
        { x: L, y: T },
        { x: R, y: T },
        { x: C, y: C },
        { x: L, y: B },
        { x: R, y: B },
      ];
    case 6:
      return [
        { x: L, y: T },
        { x: L, y: M },
        { x: L, y: B },
        { x: R, y: T },
        { x: R, y: M },
        { x: R, y: B },
      ];
    default:
      return [];
  }
}

export default function Dice(props: { value: number | null; rolling: boolean; onClick?: () => void; disabled?: boolean }) {
  const v = props.value ?? 0;
  const pips = pipPositions(v);
  return (
    <button
      type="button"
      className={`diceImg ${props.rolling ? "diceImg-rolling" : ""}`}
      onClick={props.disabled ? undefined : props.onClick}
      disabled={props.disabled}
      aria-label="Roll dice"
      title={props.disabled ? undefined : "Roll"}
    >
      <svg viewBox="0 0 100 100" width="86" height="86" aria-hidden focusable="false">
        <defs>
          <linearGradient id="diceBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="84" height="84" rx="18" fill="url(#diceBg)" stroke="rgba(15, 23, 42, 0.35)" strokeWidth="3" />
        {pips.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="6.5" fill="rgba(2, 6, 23, 0.9)" />
        ))}
      </svg>
      {props.value == null ? <div className="diceImgOverlay">?</div> : null}
    </button>
  );
}
