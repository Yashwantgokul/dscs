"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FocusEvent } from "react";
import { invitations, partners, type Partner } from "@/content/site";

function Name({ partner, copy }: { partner: Item; copy: boolean }) {
  const face = partner.logo ? (
    // Any shape of logo fits, so its size is not known in advance.
    <img src={partner.logo} alt={partner.name} className="partner-logo" draggable={false} />
  ) : (
    partner.name
  );
  return partner.href ? (
    <a href={partner.href} target="_blank" rel="noopener" tabIndex={copy ? -1 : undefined} className="partner-link">
      {face}
    </a>
  ) : (
    face
  );
}

/** Wind the strip to whichever link the keyboard has reached; it may have glided off screen. */
function reveal(e: FocusEvent<HTMLElement>) {
  const strip = e.currentTarget;
  const track = strip.firstElementChild as HTMLElement;
  const glide = track.getAnimations()[0];
  if (!glide || !e.target.matches(":focus-visible")) return;
  const item = e.target.closest("li")!;
  const travel = Math.max(0, item.offsetLeft - track.offsetLeft + e.target.offsetWidth / 2 - strip.clientWidth / 2);
  glide.currentTime = (travel / (track.offsetWidth / 2)) * Number(glide.effect!.getComputedTiming().duration);
  strip.scrollLeft = 0;
}

type Item = Pick<Partner, "name" | "logo" | "href">;
type Row = { title: string; items: Item[] };

/** Sponsors first, then community partners, each in its own row. A kind with nobody in it is left out. */
const rows: Row[] = [
  { title: "Sponsors", items: partners.filter((p) => p.kind === "sponsor") },
  { title: "Community partners", items: partners.filter((p) => p.kind === "community") },
].filter((row) => row.items.length > 0);

function Strip({ items, paused }: { items: Item[]; paused: boolean }) {
  // Two identical halves, each wider than any screen, make the loop seamless.
  const repeats = Math.ceil(12 / items.length);
  const row = Array.from({ length: repeats * 2 }, (_, copy) => items.map((item) => ({ item, copy }))).flat();

  // Focusing a link can scroll the strip sideways; put it back afterwards.
  return (
    <div className="marquee mt-8" data-paused={paused} onFocus={reveal} onBlur={(e) => { e.currentTarget.scrollLeft = 0; }}>
      <ul className="marquee-track" style={{ animationDuration: `${(row.length / 2) * 5}s` }}>
        {row.map(({ item, copy }, i) => (
          <li key={i} aria-hidden={copy > 0 || undefined} data-copy={copy > 0 || undefined}>
            <Name partner={item} copy={copy > 0} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Community partners and sponsors, gliding past above the footer, or under the hero on the home page.
 * Until there are any, it carries an invitation instead.
 */
export function Partners({ hero = false }: { hero?: boolean }) {
  const path = usePathname();
  const [paused, setPaused] = useState(false);
  const real = rows.length > 0;
  // The home page has its own, higher up.
  if (path === "/" && !hero) return null;
  if (!real && path === "/contact") return null;

  const shown = real ? rows : [{ title: "Work with DSCS", items: invitations.map((name) => ({ name })) }];

  return (
    <section aria-label="Partners and sponsors" className="on-light relative z-[3] overflow-x-clip bg-white pt-16 pb-20">
      {shown.map(({ title, items }, i) => (
        <div key={title} className={i > 0 ? "mt-14" : undefined}>
          <div className="mx-auto flex max-w-[1680px] flex-wrap items-baseline justify-between gap-x-10 gap-y-3 px-[var(--gutter)]">
            <h2 className="text-xl font-semibold">{title}</h2>
            {/* One set of controls, for every row. */}
            {i === 0 && (
              <div className="flex gap-8">
                <button type="button" className="link marquee-toggle" onClick={() => setPaused(!paused)}>
                  {paused ? "Play" : "Pause"}
                </button>
                {path !== "/contact" && (
                  <Link href="/contact" className="link">
                    Become a partner
                  </Link>
                )}
              </div>
            )}
          </div>
          <Strip items={items} paused={paused} />
        </div>
      ))}
    </section>
  );
}
