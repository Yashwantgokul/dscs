"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";
import { stage, type SlotConfig, type SlotEntry } from "@/three/stage";

/**
 * A place in the layout where 3D should appear. Must sit inside an element
 * marked data-zone: the scene is active while that zone crosses mid-screen.
 *
 * `poster` names a still of the same scene in public/stills, shown from first
 * paint until the canvas is live. Give one to any slot visible on page load, and
 * run `npm run stills` after changing how such a scene looks.
 */
export function Slot({ config, className = "", poster }: { config: SlotConfig; className?: string; poster?: string }) {
  const [still] = useState(poster && !stage.live ? poster : null);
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
      top: 0,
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
    <div ref={ref} className={`${className} ${poster ? "slot-still" : ""} ${config.byte ? "touch-pan-y" : ""}`} data-poster={poster} data-byte={config.byte ? "" : undefined} aria-hidden>
      {still ? (
        <picture>
          <source media="(min-width: 64rem)" srcSet={`/stills/${still}.webp`} />
          <img src={`/stills/${still}-tall.webp`} alt="" fetchPriority="high" decoding="sync" className="still" />
        </picture>
      ) : (
        <Mark variant="full" className="webgl-fallback mx-auto h-full opacity-80" />
      )}
    </div>
  );
}
