"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { pillars } from "@/content/site";
import { Slot } from "./Slot";
import type { SlotConfig } from "@/three/stage";

const view: Record<string, Partial<NonNullable<SlotConfig["ridge"]>>> = {
  strata: { tilt: 0.5, turn: 0.6, spin: 0.16 },
  helix: { tilt: 0.12, spin: 0.35 },
  shield: { tilt: 0.05, turn: -0.35 },
  years: { tilt: 0.3, turn: -0.3 },
  mobius: { tilt: 0.35, turn: 0.4, spin: 0.2 },
  summit: { tilt: 0.42, turn: -0.25 },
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
  );
}
