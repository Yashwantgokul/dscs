import type { Object3D } from "three";
import { formPositions, type FormName } from "./forms";
import type { Pose } from "./stage";

/** Blended scene state, written once per frame by the Director, read by everything else. */
export const live = {
  dark: 0,
  anything: true,
  look: { x: 0, y: 0 },
  ridge: { form: "fingerprint" as FormName, x: 0, y: 0, z: 0, scale: 1, tilt: 0, turn: 0, spin: 0, roll: 0, flow: 0 },
  /** Where every ridge runs right now, mid-morph included. See forms.ts for the layout. */
  lines: Float32Array.from(formPositions("fingerprint")),
  /** 0: the logo is on Sentinel's hoodie. 1: its lines are out in the scene. */
  out: 1,
  /** The hoodie's print. `admire` makes Sentinel look down at it. */
  print: { ink: 1, flash: 0, seen: 1, admire: 0 },
  torso: null as Object3D | null,
  plates: { weight: 0, x: 0, y: 0, scale: 1 },
  sentinel: { x: 20, y: 0, scale: 1, turn: 0, pose: "idle" as Pose, present: false },
};
