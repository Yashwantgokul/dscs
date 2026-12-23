import { MARK_VIEWBOX, fingerprint, toPath } from "@/lib/mark";

/** A fingerprint of someone's own: same family as the logo, never the same twice. */
export function Print({ seed, className }: { seed: number; className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={0.05} strokeLinecap="round">
      <path
        d={fingerprint({ rings: 8, inner: 0.09, spacing: 0.1, seed })
          .map((ridge) => toPath(ridge.points, 26))
          .join("")}
      />
    </svg>
  );
}
