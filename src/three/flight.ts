import * as THREE from "three";
import { bend } from "./forms";
import { live } from "./live";
import { opening, span } from "./opening";

/**
 * The film's camera. The real camera never moves, because the whole page is laid
 * out through it; instead everything in the film is placed by the inverse of an
 * imaginary one flying over the print. Positions are in the print's own units:
 * x and y across it, z above it.
 */
type Key = {
  t: number; x: number; y: number; z: number;
  /** Degrees. 0 looks straight down at the print, 90 along it. */
  pitch: number;
  roll: number;
  fov: number;
  /** Size of the world around the camera. Keeps close-ups clear of the near plane. */
  size: number;
};

const FOV = 24;
const RAD = Math.PI / 180;

function keys(aspect: number): Key[] {
  const s = live.ridge.scale;
  const far = Math.max(7.6, 2.3 / (2 * Math.tan((FOV / 2) * RAD) * aspect));
  // The last frame is exactly where the page would place the mark by itself.
  const rest = { x: -live.ridge.x / s, y: -live.ridge.y / s, z: (12 - live.ridge.z) / s, pitch: 0, roll: 0, fov: FOV, size: s };
  return [
    { t: 0, x: 0, y: 0, z: far, pitch: 0, roll: 0, fov: FOV, size: s },
    { t: 2.1, x: 0, y: 0, z: far * 0.93, pitch: 0, roll: 0, fov: FOV, size: s },
    { t: 3.15, x: 0.4, y: -0.95, z: 0.62, pitch: 48, roll: -10, fov: 44, size: 8 },
    { t: 3.9, x: 0.54, y: -0.75, z: 0.105, pitch: 74, roll: 5, fov: 62, size: 45 },
    { t: 4.9, x: 0.54, y: 0.05, z: 0.092, pitch: 78, roll: 0, fov: 70, size: 45 },
    { t: 5.7, x: 0.25, y: -1.25, z: 1.9, pitch: 34, roll: 0, fov: 46, size: 5 },
    { t: 7.0, ...rest },
    { t: 9, ...rest },
  ];
}

/** Monotone cubic through the keys: smooth, and never overshoots into the ground. */
function along(k: Key[], t: number, read: (key: Key) => number) {
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1].t) i++;
  const slope = (j: number) => (read(k[j + 1]) - read(k[j])) / (k[j + 1].t - k[j].t);
  const tangent = (j: number) => {
    if (j === 0 || j === k.length - 1) return 0;
    const a = slope(j - 1);
    const b = slope(j);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = k[i + 1].t - k[i].t;
  const u = span(t, k[i].t, k[i + 1].t);
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * read(k[i]) +
    (u3 - 2 * u2 + u) * h * tangent(i) +
    (3 * u2 - 2 * u3) * read(k[i + 1]) +
    (u3 - u2) * h * tangent(i + 1)
  );
}

export const flight = {
  /** Places anything drawn in print units. */
  matrix: new THREE.Matrix4(),
  eye: new THREE.Vector3(),
};

const turn = new THREE.Matrix4();
const euler = new THREE.Euler();
const step = new THREE.Matrix4();

export function fly(aspect: number) {
  const { t } = opening;
  const k = keys(aspect);
  const at = (read: (key: Key) => number) => along(k, t, read);
  const log = (read: (key: Key) => number) => Math.exp(at((key) => Math.log(read(key))));

  const y = at((key) => key.y);
  // Low down, follow the lines as they step sideways.
  const low = span(t, 3.9, 4.7) * (1 - span(t, 5, 5.6));
  flight.eye.set(at((key) => key.x) + low * bend(y + 0.06), y, log((key) => key.z));

  const size = log((key) => key.size);
  const lens = Math.tan((FOV / 2) * RAD) / Math.tan((at((key) => key.fov) / 2) * RAD);
  turn.makeRotationFromEuler(euler.set(at((key) => key.pitch) * RAD, 0, at((key) => key.roll) * RAD, "XYZ")).transpose();

  const { matrix, eye } = flight;
  matrix.makeTranslation(0, 0, 12);
  // Squeezing the view sideways is the same as fitting a wider lens.
  matrix.multiply(step.makeScale(size * lens, size * lens, size));
  matrix.multiply(turn);
  matrix.multiply(step.makeTranslation(-eye.x, -eye.y, -eye.z));
  // Pick up the page's response to the cursor before handing over to it.
  const settle = span(t, 6, 7);
  matrix.multiply(step.makeRotationFromEuler(euler.set(-live.look.y * 0.06 * settle, live.look.x * 0.12 * settle, 0, "XYZ")));
}
