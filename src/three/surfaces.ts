import * as THREE from "three";

/** A surface over (u, v), both 0..1, with u running around the body and v up it. */
export type Surface = (u: number, v: number, out: THREE.Vector3) => THREE.Vector3;

const TAU = Math.PI * 2;
/** u value that faces the camera. */
export const FRONT = 0.25;

/** Rounded box whose corners are controlled by one exponent (2 = ellipsoid). */
export function superellipsoid(a: number, b: number, c: number, n: number, chin = 0): Surface {
  return (u, v, out) => {
    const yaw = u * TAU;
    const pitch = (v - 0.5) * Math.PI;
    const x = Math.cos(pitch) * Math.cos(yaw);
    const y = Math.sin(pitch);
    const z = Math.cos(pitch) * Math.sin(yaw);
    const r = (Math.abs(x / a) ** n + Math.abs(y / b) ** n + Math.abs(z / c) ** n) ** (-1 / n);
    const taper = 1 + chin * ((y * r) / b);
    return out.set(x * r * taper, y * r, z * r * taper);
  };
}

/** Smooth noise that wraps in x every `wrap` cells, so it closes around a body. */
export function noise(x: number, y: number, wrap: number, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const at = (i: number, j: number) => {
    const n = Math.sin((((i % wrap) + wrap) % wrap) * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ease = (t: number) => t * t * (3 - 2 * t);
  const fx = ease(x - xi);
  const fy = ease(y - yi);
  const low = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
  const high = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
  return (low + (high - low) * fy) * 2 - 1;
}

const STEPS = 2048;

/**
 * Sweep a squarish cross-section up a profile.
 * Profile points are [radius, height, depth ratio, forward offset].
 * `relief` pushes the surface in or out, for cloth folds.
 */
export function loft(profile: [number, number, number, number][], n = 2.4, relief?: (u: number, v: number) => number): Surface {
  const shape = new THREE.CatmullRomCurve3(profile.map(([r, y, d]) => new THREE.Vector3(r, y, d)), false, "centripetal");
  const shift = new THREE.CatmullRomCurve3(profile.map(([r, y, , o]) => new THREE.Vector3(r, y, o)), false, "centripetal");
  // Splines are slow to evaluate and every vertex needs several samples, so tabulate.
  const table = new Float32Array((STEPS + 1) * 4);
  const p = new THREE.Vector3();
  for (let i = 0; i <= STEPS; i++) {
    shape.getPoint(i / STEPS, p);
    table.set([p.x, p.y, p.z, shift.getPoint(i / STEPS).z], i * 4);
  }
  return (u, v, out) => {
    const t = Math.min(1, Math.max(0, v)) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(t));
    const f = t - i;
    const read = (k: number) => table[i * 4 + k] * (1 - f) + table[i * 4 + 4 + k] * f;
    const c = Math.cos(u * TAU);
    const s = Math.sin(u * TAU);
    const k = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
    const r = Math.max(0, read(0) + (relief ? relief(u, v) : 0));
    return out.set(c * k * r, read(1), s * k * r * read(2) + read(3));
  };
}

const e = 1e-3;
const du = new THREE.Vector3();
const dv = new THREE.Vector3();
const tmp = new THREE.Vector3();

export function normalAt(surface: Surface, u: number, v: number, out: THREE.Vector3) {
  const v0 = Math.max(e * 2, Math.min(1 - e * 2, v));
  surface(u + e, v0, du).sub(surface(u - e, v0, tmp));
  surface(u, v0 + e, dv).sub(surface(u, v0 - e, tmp));
  return out.crossVectors(dv, du).normalize();
}

function grid(nu: number, nv: number, at: (s: number, t: number, p: THREE.Vector3, n: THREE.Vector3) => void) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      at(i / nu, j / nv, p, n);
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push(i / nu, j / nv);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export const skin = (surface: Surface, nu = 72, nv = 56) =>
  grid(nu, nv, (s, t, p, n) => {
    surface(s, t, p);
    normalAt(surface, s, t, n);
  });

export type Patch = {
  v: number;
  ru: number;
  rv: number;
  corner: number;
  /** Narrow the top by this fraction. */
  taper?: number;
};

/** Map a square grid cell to a rounded-rectangle patch on the surface. */
export function patchUV({ v, ru, rv, corner, taper = 0 }: Patch, a: number, b: number): [number, number, number] {
  // a, b in -1..1; the longer of the two is the ring we are on.
  const ring = Math.max(Math.abs(a), Math.abs(b));
  if (ring < 1e-6) return [FRONT, v, 0];
  const l = (Math.abs(a / ring) ** corner + Math.abs(b / ring) ** corner) ** (-1 / corner);
  return [FRONT + a * l * ru * (1 - taper * (b * l * 0.5 + 0.5)), v + b * l * rv, ring];
}

/** A panel that follows the surface and tucks under it at the rim. */
export function panel(surface: Surface, patch: Patch, lift: number, tuck = 0) {
  const p0 = new THREE.Vector3();
  const n0 = new THREE.Vector3();
  const g = grid(40, 32, (s, t, p, n) => {
    const [u, v, ring] = patchUV(patch, s * 2 - 1, t * 2 - 1);
    surface(u, v, p0);
    normalAt(surface, u, v, n0);
    p.copy(p0).addScaledVector(n0, lift - tuck * ring ** 12);
    n.copy(n0);
  });
  // u runs right to left as seen from the front, so mirror the texture back.
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  return g;
}

/** The outline of a panel, as a tube. */
export function rim(surface: Surface, patch: Patch, radius: number, lift = 0) {
  const points: THREE.Vector3[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const m = Math.max(Math.abs(c), Math.abs(s));
    const [u, v] = patchUV(patch, c / m, s / m);
    const p = surface(u, v, new THREE.Vector3());
    points.push(p.addScaledVector(normalAt(surface, u, v, n), lift));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 160, radius, 10, true);
}
