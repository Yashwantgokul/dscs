"use client";

import { turn } from "@/three/turn";

/** Says that the robot can be dragged round. Pressing it does so too, for anyone who cannot drag. */
export function MeetByte({ className = "" }: { className?: string }) {
  return (
    <button type="button" className={`meet-byte ${className}`} onClick={turn.flip}>
      <svg viewBox="0 0 68 22" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 6C6 20 62 20 62 6M2 10.5 6 5l5 4.5M57 9.5 62 5l4 5.5" />
        <circle r={3.6} fill="currentColor" stroke="none" />
      </svg>
      <span>Drag to turn Byte</span>
    </button>
  );
}
