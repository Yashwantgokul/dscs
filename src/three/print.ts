import * as THREE from "three";
import { EYE_Y, FORM_RADIUS, RIDGES, SAMPLES, formPositions, orbitAngle } from "./forms";
import { inOut, span } from "./opening";

/**
 * The logo on Sentinel's hoodie, and its way off it. The print and the 3D lines
 * are the same drawing, so a line can lie exactly on its printed self, rise out
 * of the cloth, and go on to become the next shape.
 */
const COUNT = RIDGES * SAMPLES;
const TAU = Math.PI * 2;
/** How much of the printed square the mark fills. Shared with the texture in Sentinel.tsx. */
export const INK = 0.711;

/** Every point of the mark on the chest, in the torso's space. Filled by Hoodie.tsx. */
export const chest = { at: new Float32Array(COUNT * 3), scale: 0.23 };

/** Lines in transit, in world space. */
export const transit = { at: new Float32Array(COUNT * 3), width: new Float32Array(COUNT) };

const ease = (x: number) => x * x * (3 - 2 * x);
const p = new THREE.Vector3();
const near = new THREE.Vector3();
const flat = new THREE.Vector3();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
/** How far in front of the page the lines travel: clear of Sentinel's hands. */
const FRONT = 1.7;
/** The hoop the lines open into: wide enough to pass around Sentinel, never through. */
const HOOP = 1.28;

/** The mark in polar form around the middle of its rings: radius, then angle without jumps. */
let polar: Float32Array | null = null;
function polarMark() {
  if (polar) return polar;
  const mark = formPositions("fingerprint");
  polar = new Float32Array(COUNT * 2);
  for (let i = 0; i < RIDGES; i++) {
    for (let j = 0; j < SAMPLES; j++) {
      const c = i * SAMPLES + j;
      const x = mark[c * 3];
      const y = mark[c * 3 + 1] - EYE_Y;
      const last = j ? polar[c * 2 - 1] : orbitAngle(i, 0.25);
      const angle = Math.atan2(y, x);
      polar[c * 2] = Math.hypot(x, y);
      polar[c * 2 + 1] = angle + TAU * Math.round((last - angle) / TAU);
    }
  }
  return polar;
}

/**
 * Place every line on its way between the hoodie and `lines` (which `home` puts in
 * the world, turned by `wheel`). `out` runs from 0, printed, to 1, wherever the
 * scene wants them.
 */
export function leave(out: number, torso: THREE.Matrix4, size: number, lines: Float32Array, home: THREE.Matrix4, homeScale: number, radius: number, wheel: number) {
  const mark = polarMark();
  const thin = FORM_RADIUS.fingerprint * chest.scale * size;
  // Lines grow out of the ink instead of appearing on it.
  const swell = ease(span(out, 0, 0.07));
  const spun = wheel - TAU * Math.round(wheel / TAU);
  from.set(0, 0.2, 1.1).applyMatrix4(torso);
  to.set(0, 0, 0).applyMatrix4(home);
  // Moving the hoop nearer must not move it across the screen.
  const pull = (12 - FRONT) / (12 - to.z);
  to.set(to.x * pull, to.y * pull, FRONT);
  for (let c = 0; c < COUNT; c++) {
    const a = c * 3;
    const i = Math.floor(c / SAMPLES);
    const s = (c % SAMPLES) / (SAMPLES - 1);
    // Peels from the top down, like a sticker.
    const wait = 0.12 * span(mark[c * 2] * Math.sin(mark[c * 2 + 1]), 1.22, -1.22);
    const t = span(out, wait, wait + 0.88);
    // In front of the chest: first the mark itself, larger; then its arcs sweep round into a hoop.
    const open = ease(span(t, 0.22, 0.68));
    const r = mark[c * 2] * 0.4 * size * (1 - open) + (HOOP + 0.007 * i) * homeScale * pull * open;
    const angle = mark[c * 2 + 1] * (1 - open) + (orbitAngle(i, s) + spun) * open;
    flat.lerpVectors(from, to, open);
    flat.x += r * Math.cos(angle);
    flat.y += r * Math.sin(angle);
    near.set(chest.at[a], chest.at[a + 1], chest.at[a + 2]).applyMatrix4(torso).lerp(flat, ease(span(t, 0, 0.36)));
    // Back past Sentinel first, and only then in to the scene's own shape.
    p.set(lines[a], lines[a + 1], lines[a + 2]).applyMatrix4(home);
    const inward = ease(span(t, 0.78, 1));
    near.x += (p.x - near.x) * inward;
    near.y += (p.y - near.y) * inward;
    near.z += (p.z - near.z) * ease(span(t, 0.62, 0.88));
    near.toArray(transit.at, a);
    transit.width[c] = swell * (thin + (radius * homeScale - thin) * ease(span(t, 0.05, 0.7)));
  }
}

/** The end of the opening film: the finished mark shrinks onto the hoodie. `on` runs from 0 to 1. */
export function land(on: number, torso: THREE.Matrix4, size: number, lines: Float32Array, home: THREE.Matrix4, homeScale: number, radius: number) {
  const thin = FORM_RADIUS.fingerprint * chest.scale * size;
  const t = inOut(on);
  const sink = 1 - ease(span(on, 0.93, 1));
  for (let c = 0; c < COUNT; c++) {
    const a = c * 3;
    near.set(chest.at[a], chest.at[a + 1], chest.at[a + 2]).applyMatrix4(torso);
    p.set(lines[a], lines[a + 1], lines[a + 2]).applyMatrix4(home).lerp(near, t);
    // Stay in front of Sentinel, who is walking in underneath.
    p.z += Math.sin(Math.PI * t) * 1.5;
    p.toArray(transit.at, a);
    transit.width[c] = sink * (radius * homeScale + (thin - radius * homeScale) * t);
  }
}

/**
 * How the ink looks: `ink` is its brightness, `flash` the light in it as the lines
 * come and go, and `seen` hides it until the opening film has delivered it.
 */
export function inkFor(out: number, landing: number) {
  if (landing >= 0) {
    const arrived = ease(span(landing, 1.35, 1.5));
    return { ink: 1, seen: arrived, flash: ease(span(landing, 1.3, 1.55)) * (1 - ease(span(landing, 1.6, 2.5))) };
  }
  const lit = span(out, 0, 0.32);
  return { ink: 1 - ease(span(out, 0.06, 0.34)), seen: 1, flash: Math.sin(Math.PI * lit) };
}
