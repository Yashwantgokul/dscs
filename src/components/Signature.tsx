import type { CSSProperties } from "react";
import { MARK_VIEWBOX, fingerprint, toPath } from "@/lib/mark";

const STROKE = 0.042;
/** How far down the circuit lines carry on, in the logo's own units, before the print is whole. */
const DEPTH = 4;
/** The middle of the print, once drawn with y pointing down. */
const CORE = -0.3;

const ridges = fingerprint();
/** Seconds at which each line lights up: scattered, but the same every time. */
const lines = ridges.map(({ points, pad }, i) => {
  const rank = ((i * 11) % ridges.length) / (ridges.length - 1);
  const [x, y] = points[points.length - 1];
  return {
    // Drawn from the pad upwards, the way the signal arrives.
    d: toPath([...points].reverse(), 48),
    at: (0.45 + 1.15 * rank ** 0.8).toFixed(2),
    // The pulse leaves the core and reaches each ring in turn.
    out: Math.min(...points.map(([px, py]) => Math.hypot(px, -py - CORE))).toFixed(2),
    pad: pad ? { x: x.toFixed(3), y: (-y).toFixed(3) } : null,
  };
});
const wires = lines.flatMap(({ pad, at }) => (pad ? [{ ...pad, at }] : []));

const vars = (values: Record<string, string>) => values as CSSProperties;

/**
 * The logo, able to draw itself: signals run up the circuit lines and curl into the
 * fingerprint. All motion is in globals.css under "The footer signs off"; without it
 * this is simply the finished logo.
 */
export function Signature({ className }: { className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} className={`sign-mark ${className ?? ""}`} aria-hidden fill="none" strokeLinecap="round">
      <defs>
        <linearGradient id="sign-tail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="sign-wires">
        {wires.map(({ x, y, at }) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d={`M0 0V${DEPTH}`} stroke="#fff" strokeOpacity={0.36} strokeWidth={0.013} />
            <rect className="sign-signal" x={-0.02} width={0.04} height={1.1} fill="url(#sign-tail)" style={vars({ "--at": `${at}s` })} />
          </g>
        ))}
      </g>
      {lines.map(({ d, at, out, pad }) => (
        <g key={d} style={vars({ "--at": `${at}s`, "--out": out })}>
          <path className="sign-line" d={d} pathLength={1} stroke="currentColor" strokeWidth={STROKE} />
          {pad && <circle className="sign-pad" cx={pad.x} cy={pad.y} r={(STROKE * 1.05).toFixed(3)} fill="currentColor" />}
        </g>
      ))}
    </svg>
  );
}
