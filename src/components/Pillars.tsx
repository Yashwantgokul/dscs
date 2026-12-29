"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pillars } from "@/content/site";
import { Film, FilmToggle } from "./Film";
import { Slot } from "./Slot";
import { Band, Heading } from "./ui";
import type { SlotConfig } from "@/three/stage";

const view: Record<string, Partial<NonNullable<SlotConfig["ridge"]>>> = {
  padlock: { tilt: 0.12, turn: -0.4, sway: 0.22 },
  keys: { tilt: 0.12, turn: 0.35, sway: 0.25 },
  shield: { tilt: 0.05, turn: -0.35, sway: 0.15 },
  code: { tilt: 0.2, turn: -0.4, sway: 0.18 },
  chain: { tilt: 0.2, turn: 0.35, sway: 0.25 },
  growth: { tilt: 0.2, turn: -0.4, sway: 0.18 },
};

const configFor = (index: number): SlotConfig => ({
  form: pillars[index].form,
  tone: "dark",
  flow: 0.35,
  scrollTurn: 0.5,
  ridge: { scale: 0.92, ...view[pillars[index].form] },
});

export function Pillars() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const config = useMemo(() => configFor(active), [active]);
  const configs = useMemo(() => pillars.map((_, i) => configFor(i)), []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(items.current.indexOf(entry.target as HTMLLIElement));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    items.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <Band
      tone="dark"
      className="py-24 lg:pt-32 lg:pb-0"
      backdrop={
        <div className="pillar-films hidden lg:block">
          {pillars.map((pillar, i) => (
            <div key={pillar.title} className="pillar-film" data-on={active === i}>
              <Film src={`/film/${pillar.film}.mp4`} active={active === i} wide />
            </div>
          ))}
          <span className="film-shade" />
        </div>
      }
    >
      <Heading>Six pillars hold the society up.</Heading>
      <FilmToggle wide className="mt-6 text-sm" />
      <div className="grid gap-x-10 lg:grid-cols-[1fr_1.1fr]">
        <ol className="lg:pt-[12vh] lg:pb-[24vh]">
          {pillars.map((pillar, i) => (
            <li
              key={pillar.title}
              ref={(el) => { items.current[i] = el; }}
              data-zone
              data-active={active === i}
              className="pillar flex flex-col justify-center py-10 lg:min-h-[64vh] lg:py-0"
            >
              <Slot config={configs[i]} className="h-[46svh] lg:hidden" />
              <h3 className="display text-[clamp(1.9rem,3.6vw,3.75rem)]">{pillar.title}</h3>
              <p className="lead mt-5">{pillar.text}</p>
            </li>
          ))}
        </ol>
        <div className="hidden lg:block">
          <Slot config={config} className="sticky top-[12vh] h-[76vh]" />
        </div>
      </div>
    </Band>
  );
}
