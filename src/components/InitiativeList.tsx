"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { initiatives } from "@/content/site";
import { Slot } from "./Slot";
import type { SlotConfig } from "@/three/stage";

export function InitiativeList() {
  const [active, setActive] = useState(0);
  const config = useMemo<SlotConfig>(
    () => ({
      form: initiatives[active].form,
      tone: "light",
      ridge: { scale: 0.33, x: -0.56, y: 0.36, z: 0.9, tilt: 0.3, spin: 0.5 },
      sentinel: { scale: 0.82, x: 0.2, y: -0.03, turn: -0.22, pose: "hold" },
    }),
    [active],
  );
  return (
    <div className="grid items-center gap-x-10 lg:grid-cols-[1.25fr_1fr]">
      <ul className="order-2 border-t border-black/15 lg:order-1">
        {initiatives.map((item, i) => (
          <li key={item.id} className="border-b border-black/15">
            <Link
              href={`/initiatives#${item.id}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              data-active={active === i}
              className="row grid items-baseline gap-x-8 gap-y-1 py-5 xl:grid-cols-[1.2fr_1fr]"
            >
              <span className="text-[clamp(1.25rem,1.7vw,1.7rem)] font-medium">{item.title}</span>
              <span className="muted">{item.short}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Slot config={config} className="order-1 h-[50svh] lg:order-2 lg:h-[82vh]" />
    </div>
  );
}
