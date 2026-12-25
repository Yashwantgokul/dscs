import { LETTERS, MARK_VIEWBOX, PAD, SMALL_STROKE, STROKE, fingerprint, toPath, wordBox } from "@/lib/mark";

const variants = {
  small: { ridges: fingerprint({ small: true }), stroke: SMALL_STROKE, samples: 48 },
  full: { ridges: fingerprint(), stroke: STROKE, samples: 90 },
};

export function Mark({ variant = "small", className }: { variant?: keyof typeof variants; className?: string }) {
  const { ridges, stroke, samples } = variants[variant];
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={stroke.toFixed(4)} strokeLinecap="round" strokeLinejoin="round">
      {ridges.map((ridge, i) => (
        <path key={i} d={toPath(ridge.points, samples)} />
      ))}
      {ridges
        .filter((ridge) => ridge.pad)
        .map((ridge, i) => {
          const [x, y] = ridge.points[ridge.points.length - 1];
          return <circle key={i} cx={x.toFixed(3)} cy={(-y).toFixed(3)} r={(stroke * PAD).toFixed(3)} fill="currentColor" stroke="none" />;
        })}
    </svg>
  );
}

/** The logo's own DSCS, to go beside the mark. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox={wordBox(58, 6.4)} className={className} role="img" aria-label="DSCS" fill="none" stroke="currentColor" strokeWidth={6.4}>
      {LETTERS.map((d, i) => (
        <path key={i} d={d} transform={`translate(${58 * i} 0)`} />
      ))}
    </svg>
  );
}
