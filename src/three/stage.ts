import type { FormName } from "./forms";

/**
 * Shared state between the page (DOM) and the one persistent canvas.
 *
 * Pages place empty <Slot> elements in their layout. The canvas reads where
 * those elements are on screen every frame and puts the 3D there, so layout
 * stays in CSS and the 3D follows it at every screen size.
 */
export type Pose = "idle" | "present" | "think" | "scan" | "hold" | "celebrate" | "wave";
export type Tone = "light" | "dark";

export type SlotConfig = {
  form: FormName;
  tone: Tone;
  /** Ridge placement within the slot. Rotation in radians, scale relative to slot. */
  ridge?: {
    scale?: number; x?: number; y?: number; z?: number; tilt?: number; turn?: number;
    /** Turning on the spot, like a globe. Sweeps through anything standing at its centre. */
    spin?: number;
    /** Turning a little to each side and back, for shapes that only read from the front. */
    sway?: number;
    /** Turning like a wheel. Use this one behind Byte, so ridges never pass through it. */
    roll?: number;
  };
  /** How far the ridges turn while the zone scrolls past. */
  scrollTurn?: number;
  /** Omit to keep Byte out of this scene. */
  byte?: { scale?: number; x?: number; y?: number; turn?: number; pose?: Pose };
  /**
   * The logo is worn on Byte's hoodie here. "release" lets its lines out as the
   * visitor scrolls away; "return" gathers them back in as the scene arrives.
   */
  worn?: "release" | "return";
  /** Screen heights the section stays put while that happens. Give its Band the same `hold`. */
  hold?: number;
  /** Light travelling along the ridges, 0 to 1. */
  flow?: number;
  /** This scene is framed by the opening film and outranks the page beneath it. */
  opening?: boolean;
  /** Draw the member constellation (team page). */
  constellation?: boolean;
  /** Show the application layers of the "Find the flaw" model. */
  plates?: boolean;
};

export type SlotEntry = {
  el: HTMLElement;
  zone: HTMLElement;
  config: SlotConfig;
  weight: number;
  removed: boolean;
  /** Last known placement in world units: x, y, half-size. */
  at: [number, number, number];
  progress: number;
  /** Top of the zone, in screen heights from the top of the window. */
  top: number;
};

export const stage = {
  slots: new Set<SlotEntry>(),
  pointer: { x: 0, y: 0, seen: false, last: 0 },
  /** Plate index highlighted in the "Find the flaw" model, or -1. */
  plate: -1,
  reaction: { pose: null as Pose | null, until: 0 },
  /** Nothing is drawn until this is set; the opening uses it to hold the first frame. */
  revealed: false,
  ready: false,
  /** The canvas has taken over from the still images. */
  live: false,
  reduced: false,
};

/** Ask Byte to act for a moment, whatever scene it is in. */
export function react(pose: Pose, ms = 2600) {
  stage.reaction = { pose, until: performance.now() + ms };
}

export const damp = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));
