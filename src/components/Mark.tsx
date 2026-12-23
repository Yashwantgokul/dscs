import { MARK_VIEWBOX, fingerprint, toPath } from "@/lib/mark";

const variants = {
  small: { ridges: fingerprint({ rings: 4, inner: 0.16, spacing: 0.215, breaks: false }), stroke: 0.095, samples: 28 },
  full: { ridges: fingerprint(), stroke: 0.042, samples: 48 },
};

export function Mark({ variant = "small", className }: { variant?: keyof typeof variants; className?: string }) {
  const { ridges, stroke, samples } = variants[variant];
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round">
      {ridges.map((ridge, i) => (
        <path key={i} d={toPath(ridge.points, samples)} />
      ))}
      {ridges
        .filter((ridge) => ridge.pad)
        .map((ridge, i) => {
          const [x, y] = ridge.points[ridge.points.length - 1];
          return <circle key={i} cx={x.toFixed(3)} cy={(-y).toFixed(3)} r={(stroke * 1.05).toFixed(3)} fill="currentColor" stroke="none" />;
        })}
    </svg>
  );
}
