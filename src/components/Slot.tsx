"use client";

import { useEffect, useRef } from "react";
import { Mark } from "./Mark";
import { stage, type SlotConfig, type SlotEntry } from "@/three/stage";

/**
 * A place in the layout where 3D should appear. Must sit inside an element
 * marked data-zone: the scene is active while that zone crosses mid-screen.
 */
export function Slot({ config, className = "" }: { config: SlotConfig; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const entry = useRef<SlotEntry | null>(null);

  useEffect(() => {
    const el = ref.current!;
    const slot: SlotEntry = {
      el,
      zone: el.closest<HTMLElement>("[data-zone]") ?? el,
      config,
      weight: 0,
      removed: false,
      at: [0, 0, 1],
      progress: 0.5,
    };
    entry.current = slot;
    stage.slots.add(slot);
    return () => {
      // Left in the set to fade out, so page changes blend instead of cutting.
      slot.removed = true;
    };
    // The slot is registered once; config changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (entry.current) entry.current.config = config;
  }, [config]);

  return (
    <div ref={ref} className={className} aria-hidden>
      <Mark variant="full" className="webgl-fallback mx-auto h-full opacity-80" />
    </div>
  );
}
