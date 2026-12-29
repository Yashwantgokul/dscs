/**
 * The hacker: a hood, two slanted eyes and a crooked grin, and nobody in particular
 * inside. Drawn twice: from the ridges on the 404 page (the "hacker" form), and as
 * light in Byte's visor for a moment, now and then and whenever someone clicks on it.
 */
type V3 = [number, number, number];
type V2 = [number, number];

const TAU = Math.PI * 2;
/** How many lines draw each part, in this order. The hood gets the rest. */
const EYES = 4;
const GRIN = 2;
const STRINGS = 2;
const SHOULDERS = 7;
export const HACKER_EYE = { y: 0.12, lines: EYES };

/** Right halves, from the bottom to the middle of the top. The hood closes under the chin. */
const OPENING: V2[] = [[0, -0.62], [0.3, -0.5], [0.5, -0.12], [0.52, 0.28], [0.34, 0.62], [0, 0.78]];
const OUTLINE: V2[] = [[0, -0.76], [0.5, -0.66], [0.8, -0.2], [0.82, 0.4], [0.55, 0.98], [0, 1.25]];
const SHOULDER: V2[] = [[1.25, -1.28], [1.17, -1.0], [0.92, -0.8], [0.52, -0.76], [0, -0.87]];
const CHEST: V2[] = [[0.82, -1.28], [0.76, -1.23], [0.6, -1.18], [0.32, -1.17], [0, -1.24]];

/** A smooth line through all the points, t from 0 to 1. Where it meets the middle it runs on into its mirror image. */
function through(points: V2[], t: number): V2 {
  const at = t * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at));
  const f = at - i;
  const last = points.length - 1;
  const beyond = (end: V2, next: V2): V2 => (end[0] === 0 ? [-next[0], next[1]] : end);
  const a = i > 0 ? points[i - 1] : beyond(points[0], points[1]);
  const b = points[i];
  const c = points[i + 1];
  const d = i + 2 <= last ? points[i + 2] : beyond(points[last], points[last - 1]);
  const mix = (n: 0 | 1) =>
    0.5 * (2 * b[n] + (c[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f * f + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f ** 3);
  return [mix(0), mix(1)];
}

/** Corners of the eye on the right: low and sharp at the nose, high at the temple. */
const EYE: V2[] = [[-0.17, -0.055], [0.17, 0.1], [0.13, -0.045], [0.02, -0.095]];

function eye(i: number, s: number): V3 {
  const side = i % 2 ? 1 : -1;
  // Wound inwards, two lines to an eye, so that it fills up.
  const turns = 3.5;
  const round = (s * turns + (i >> 1) * 0.5) % 1;
  const size = 1 - 0.94 * s;
  const at = round * EYE.length;
  const n = Math.floor(at) % EYE.length;
  const [ax, ay] = EYE[n];
  const [bx, by] = EYE[(n + 1) % EYE.length];
  const f = at - Math.floor(at);
  return [side * (0.25 + (ax + (bx - ax) * f) * size), HACKER_EYE.y + (ay + (by - ay) * f) * size, 0.24];
}

function grin(i: number, s: number): V3 {
  const half = 0.31;
  const u = s * 2 - 1;
  const lift = 0.15 * u * u + 0.03 * u;
  // The upper line is the lip. The lower one zigzags up to it, as teeth.
  const teeth = i ? 0.11 * (1 - u * u) * (1 - Math.abs(((s * 7) % 1) * 2 - 1)) : 0;
  return [half * u, -0.3 + lift - teeth, 0.24 - 0.08 * u * u];
}

/** One of the cords of the hoodie, hanging from under the chin. */
function string(i: number, s: number): V3 {
  const side = i ? 1 : -1;
  return [side * (0.13 + 0.07 * Math.sin(s * 2.2)) + 0.015 * i * s, -0.68 - (0.44 + 0.07 * i) * s, 0.5 - 0.1 * s];
}

/** A line that runs up one side and down the other, `k` of the way from one shape to another. */
function across(from: V2[], to: V2[], k: number, s: number): V2 {
  const t = 1 - Math.abs(s * 2 - 1);
  const [ax, ay] = through(from, t);
  const [bx, by] = through(to, t);
  return [(s < 0.5 ? -1 : 1) * (ax + (bx - ax) * k), ay + (by - ay) * k];
}

export function hackerLine(i: number, s: number, count: number): V3 {
  if (i < EYES) return eye(i, s);
  i -= EYES;
  if (i < GRIN) return grin(i, s);
  i -= GRIN;
  if (i < STRINGS) return string(i, s);
  i -= STRINGS;
  if (i < SHOULDERS) {
    const k = i / (SHOULDERS - 1);
    const [x, y] = across(SHOULDER, CHEST, k, s);
    return [x, y, 0.12 + 0.2 * k - 0.3 * x * x];
  }
  i -= SHOULDERS;
  const hood = count - EYES - GRIN - STRINGS - SHOULDERS;
  const k = i / (hood - 1);
  const [x, y] = across(OPENING, OUTLINE, k, s);
  // Rolled at the rim, then falling back over the head.
  return [x, y, 0.36 + 0.1 * Math.sin(k * 4) - 0.42 * k * k];
}

/* ---------- In the visor ---------- */

/** Seconds: how long the face takes to break through, and how long it stays in all. */
const BREAK = 0.32;
const SHOWN = 1.7;
/** Seconds before it first shows by itself, and from one time to the next: at least, and at most. */
const AGAIN = { first: 5, least: 6, most: 9 };
let since = -1;
let wait = AGAIN.first;

export const hacked = {
  start() {
    if (since >= 0) return;
    since = 0;
    wait = AGAIN.least + Math.random() * (AGAIN.most - AGAIN.least);
  },
  /** Count down to the next time it shows by itself. When that comes, it waits until Byte is `free`. */
  idle(dt: number, free: boolean) {
    wait -= dt;
    if (wait <= 0 && free) hacked.start();
  },
  /** How much of the visor the face has taken over, and how badly the picture tears. */
  advance(dt: number, still: boolean) {
    if (since < 0) return { face: 0, tear: 0 };
    since += dt;
    if (since >= SHOWN) {
      since = -1;
      return { face: 0, tear: 0 };
    }
    // Reduced motion: the face simply appears, and goes.
    if (still) return { face: 1, tear: 0 };
    const face = Math.min(1, since / BREAK, (SHOWN - since) / BREAK);
    return { face, tear: Math.max(0.06, 1 - face) };
  },
};
