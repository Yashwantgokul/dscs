"use client";

import { useEffect, useState } from "react";
import { turn } from "@/three/turn";

/** Says that the robot can be dragged round. Pressing it does so too, for anyone who cannot drag. */
export function MeetByte() {
  // Scrolling sends the logo's rings through here, so the words make way.
  const [away, setAway] = useState(false);
  useEffect(() => {
    const look = () => setAway(window.scrollY > 12);
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  return (
    <button type="button" className="meet-byte" data-away={away} onClick={turn.flip}>
      <svg viewBox="0 0 120 26" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 6C8 30 112 30 112 6M4 10.5 8 5l5 4M107 9l5-4 4 5.5" />
        <circle r={2.8} fill="currentColor" stroke="none" />
      </svg>
      <span>Drag to turn Byte</span>
    </button>
  );
}
