import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Slot } from "./Slot";
import type { SlotConfig, Tone } from "@/three/stage";

/**
 * A full-width band. Its background sits under the 3D canvas and its content
 * above it, so Byte can stand still while the world behind changes colour.
 */
export function Band({
  tone = "light",
  children,
  className = "",
  id,
  zone = true,
  hold = 0,
  backdrop,
}: {
  tone?: Tone | "studio";
  children: ReactNode;
  className?: string;
  id?: string;
  zone?: boolean;
  /** Extra screen heights this section stays in place for, while its 3D follows the scroll. */
  hold?: number;
  /** Fills the section behind the 3D, over its plain colour. */
  backdrop?: ReactNode;
}) {
  return (
    <section id={id} data-zone={zone ? "" : undefined} style={hold ? ({ "--hold": hold } as CSSProperties) : undefined} className={`relative overflow-x-clip ${hold ? "hold" : ""} ${tone === "dark" ? "on-dark" : "on-light"}`}>
      <div aria-hidden className={`absolute inset-0 z-0 overflow-clip ${tone === "dark" ? "bg-obsidian" : tone === "studio" ? "studio" : "bg-white"}`}>
        {backdrop}
      </div>
      <div className={`relative z-[2] mx-auto max-w-[1680px] px-[var(--gutter)] ${className}`}>{children}</div>
    </section>
  );
}

export function Button({ href, children, quiet = false }: { href: string; children: ReactNode; quiet?: boolean }) {
  return (
    <Link href={href} className={quiet ? "link" : "button"}>
      {children}
    </Link>
  );
}

const heroGrid = "grid min-h-[88svh] items-center gap-x-10 pt-24 pb-16 lg:grid-cols-[1.15fr_1fr]";
const heroSlot = "order-1 h-[44svh] lg:order-2 lg:h-[76svh]";

/**
 * Opening of every inner page: a statement on the left, its form on the right.
 * `behind` stands behind the 3D and fills the same place. `tone` is for a background unlike the one the 3D is lit for.
 */
export function PageHero({
  title,
  lead,
  config,
  tone = config.tone,
  poster,
  behind,
  children,
}: {
  title: string;
  lead: string;
  config: SlotConfig;
  tone?: Tone;
  poster?: string;
  behind?: ReactNode;
  children?: ReactNode;
}) {
  // Laid out on the same grid as the 3D's slot, so the two stay together at every size.
  const backdrop = behind && (
    <div className={`mx-auto h-full max-w-[1680px] px-[var(--gutter)] max-lg:content-start ${heroGrid}`}>
      <div className={`${heroSlot} lg:col-start-2`}>{behind}</div>
    </div>
  );
  return (
    <Band tone={tone === "dark" ? "dark" : "studio"} backdrop={backdrop} className={`${heroGrid} ${behind ? "gap-y-10 max-lg:content-start" : ""}`}>
      <div className="order-2 min-w-0 lg:order-1">
        <h1 className="display text-[length:var(--text-display)]">{title}</h1>
        <p className="lead mt-8">{lead}</p>
        {children && <div className="mt-10">{children}</div>}
      </div>
      <Slot config={config} poster={poster} className={heroSlot} />
    </Band>
  );
}

/** Plain statement for lists that have no entries yet. */
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-[60ch] border-l-2 border-current py-1 pl-6">
      <p className="text-xl font-medium">{title}</p>
      <div className="muted mt-2">{children}</div>
    </div>
  );
}

export function Heading({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`display text-[length:var(--text-title)] ${className}`}>{children}</h2>;
}
