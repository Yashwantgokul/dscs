import type { CSSProperties } from "react";
import { CORE_Y, MARK_VIEWBOX, PAD, STROKE, fingerprint, toPath } from "@/lib/mark";

/** How far down the lines carry on, in the logo's own units, before the print is whole. */
const DEPTH = 4;

const ridges = fingerprint();
/** Seconds at which each line lights up: scattered, but the same every time. */
const lines = ridges.map(({ points, pad }, i) => {
  const rank = ((i * 11) % ridges.length) / (ridges.length - 1);
  const [x, y] = points[points.length - 1];
  const at = 0.45 + 1.15 * rank ** 0.8;
  const rising = points[0][1] <= y;
  // Where it reaches the bottom of the logo. An arch does so twice.
  const feet = [points[0], points[points.length - 1]].filter((p) => p[1] < CORE_Y - 0.3);
  return {
    // Drawn upwards, the way the signal arrives.
    d: toPath(rising ? points : [...points].reverse(), 90),
    at: at.toFixed(2),
    feet: feet.map((p) => ({ x: p[0].toFixed(3), y: (-p[1]).toFixed(3) })),
    // A pad at the far end lights up once the signal gets there.
    lit: (rising ? at + 0.3 : at).toFixed(2),
    // The pulse leaves the core and reaches each ring in turn.
    out: Math.min(...points.map(([px, py]) => Math.hypot(px, py - CORE_Y))).toFixed(2),
    pad: pad ? { x: x.toFixed(3), y: (-y).toFixed(3) } : null,
  };
});
const wires = lines.flatMap(({ feet, at }) => feet.map((foot) => ({ ...foot, at })));

const vars = (values: Record<string, string>) => values as CSSProperties;

/**
 * The logo, able to draw itself: signals run up from below, through the
 * fingerprint and out at the top. All motion is in globals.css under "The footer signs off"; without it
 * this is simply the finished logo.
 */
export function Signature({ className }: { className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} className={`sign-mark ${className ?? ""}`} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id="sign-tail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="sign-wires">
        {wires.map(({ x, y, at }, i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d={`M0 0V${DEPTH}`} stroke="#fff" strokeOpacity={0.36} strokeWidth={0.018} />
            <rect className="sign-signal" x={-0.03} width={0.06} height={1.1} fill="url(#sign-tail)" style={vars({ "--at": `${at}s` })} />
          </g>
        ))}
      </g>
      {lines.map(({ d, at, lit, out, pad }) => (
        <g key={d} style={vars({ "--at": `${at}s`, "--out": out })}>
          <path className="sign-line" d={d} pathLength={1} stroke="currentColor" strokeWidth={STROKE.toFixed(4)} />
          {pad && <circle className="sign-pad" cx={pad.x} cy={pad.y} r={(STROKE * PAD).toFixed(3)} fill="currentColor" style={vars({ "--at": `${lit}s` })} />}
        </g>
      ))}
    </svg>
  );
}
