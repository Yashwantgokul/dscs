import { MARK_VIEWBOX, fingerprint, toPath } from "@/lib/mark";

/** A fingerprint of someone's own: same family as the logo, never the same twice. */
export function Print({ seed, className }: { seed: number; className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={0.056} strokeLinecap="round" strokeLinejoin="round">
      <path
        d={fingerprint({ seed })
          .map((ridge) => toPath(ridge.points, 40))
          .join("")}
      />
    </svg>
  );
}
