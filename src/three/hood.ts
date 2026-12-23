import * as THREE from "three";
import { noise } from "./surfaces";

/**
 * The hood, as one sheet of cloth that folds the way a pram cover does: a fan of
 * arches hinged at the neck. `up` runs from 0 (folded on the back) to 1 (worn).
 */
const NECK_Y = 0.6;
const RAD = Math.PI / 180;
/** Arches start inside the collar, wrap the head and come back: an omega. */
const HALF = 148 * RAD;

const COLS = 60;
const ROWS = 38;
/** The last rows curl over to make the hem around the face. */
const HEM = 7;

/* How far the cloth sits from the hinge, and how wide it is, by lean angle. */
const LEAN = [-125, -90, -60, -30, 0, 22, 45];
const REACH = [0.34, 0.45, 0.66, 0.87, 0.925, 0.89, 0.81];
const WIDTH = [0.36, 0.45, 0.54, 0.58, 0.575, 0.55, 0.52];

function along(values: number[], lean: number) {
  let i = 0;
  while (i < LEAN.length - 2 && lean > LEAN[i + 1]) i++;
  const slope = (k: number) => {
    const a = Math.max(0, k - 1);
    const b = Math.min(LEAN.length - 1, k + 1);
    return (values[b] - values[a]) / (LEAN[b] - LEAN[a]);
  };
  const d = LEAN[i + 1] - LEAN[i];
  const t = Math.min(1, Math.max(0, (lean - LEAN[i]) / d));
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * values[i] +
    (t3 - 2 * t2 + t) * d * slope(i) +
    (3 * t2 - 2 * t3) * values[i + 1] +
    (t3 - t2) * d * slope(i + 1)
  );
}

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const turned = new THREE.Vector3();

/** s: across, ear to ear. t: from the neck seam (0) to the edge around the face (1). */
function sheet(up: number, s: number, t: number, neck: THREE.Matrix4, out: THREE.Vector3) {
  const lean = mix(-125, mix(-100, 35, up), t);
  const open = ease(0, 0.38, up);
  const slack = 1 - up;
  const crumple = slack * 0.034 * Math.sin(t * 19 + 2.2 * noise(s * 5, t * 2, 97, 5)) + 0.02 * noise(s * 6, t * 4, 97, 11);
  const reach = mix(0.41 + 0.09 * Math.sin(Math.PI * t), along(REACH, lean), open) + crumple;
  const width = mix(0.41, along(WIDTH, lean), open) + crumple * 0.5;
  const a = mix(-HALF, HALF, s);
  const height = reach * (0.47 + 0.53 * Math.cos(a));
  const low = (1 - height / Math.max(0.01, reach)) ** 2;
  // The front edge runs down and forward to meet at the throat.
  const throat = open * low * t ** 3;
  out.set(
    width * Math.sin(a) * (1 - 0.3 * throat),
    NECK_Y + height * Math.cos(lean * RAD) - 0.03 * throat,
    -0.02 + height * Math.sin(lean * RAD) + 0.13 * throat,
  );
  // Worn, it turns with the head; at the neck it stays with the body.
  turned.copy(out).applyMatrix4(neck);
  return out.lerp(turned, ease(0.64, 0.98, out.y));
}

const edge = new THREE.Vector3();
const inner = new THREE.Vector3();
const forward = new THREE.Vector3();
const outward = new THREE.Vector3();
const centre = new THREE.Vector3();

export function hoodGeometry() {
  const g = new THREE.BufferGeometry();
  const count = (COLS + 1) * (ROWS + 1);
  const uv = new Float32Array(count * 2);
  const index: number[] = [];
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= COLS; i++) {
      const k = j * (COLS + 1) + i;
      uv[k * 2] = i / COLS;
      uv[k * 2 + 1] = j / ROWS;
      if (i < COLS && j < ROWS) index.push(k, k + 1, k + COLS + 1, k + 1, k + COLS + 2, k + COLS + 1);
    }
  }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  shapeHood(g, 0, new THREE.Matrix4());
  return g;
}

/** Re-cut the hood for how far up it is and how the head is turned. */
export function shapeHood(g: THREE.BufferGeometry, up: number, neck: THREE.Matrix4) {
  const position = g.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const flat = ROWS - HEM;
  for (let i = 0; i <= COLS; i++) {
    const s = i / COLS;
    for (let j = 0; j <= flat; j++) {
      sheet(up, s, j / flat, neck, p);
      position.setXYZ(j * (COLS + 1) + i, p.x, p.y, p.z);
    }
    sheet(up, s, 1, neck, edge);
    sheet(up, s, 0.95, neck, inner);
    sheet(up, 0.5, 1, neck, centre).lerp(p.set(0, NECK_Y, 0), 0.53);
    forward.copy(edge).sub(inner).normalize();
    outward.copy(edge).sub(centre);
    outward.addScaledVector(forward, -outward.dot(forward)).normalize();
    for (let j = 1; j <= HEM; j++) {
      const q = (j / HEM) * Math.PI * 1.35;
      const r = 0.03;
      p.copy(edge)
        .addScaledVector(outward, r * (Math.cos(q) - 1))
        .addScaledVector(forward, r * Math.sin(q));
      position.setXYZ((flat + j) * (COLS + 1) + i, p.x, p.y, p.z);
    }
  }
  position.needsUpdate = true;
  g.computeVertexNormals();
}

/** Where a hand holds the edge of the hood. */
export function hoodGrip(up: number, side: 1 | -1, neck: THREE.Matrix4, out: THREE.Vector3) {
  sheet(up, 0.5 + side * 0.2, 0.97, neck, out);
  out.x += side * 0.05;
  out.y += 0.02;
  return out;
}

/* ---------- Reaching ---------- */

const UPPER = 0.56;
const LOWER = 0.72;
const DOWN = new THREE.Vector3(0, -1, 0);
const toHand = new THREE.Vector3();
const pole = new THREE.Vector3();
const elbowAt = new THREE.Vector3();
const lowerDir = new THREE.Vector3();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

/** Bend an arm so its hand lands on `target`, blended over the current pose by `weight`. */
export function reach(shoulder: THREE.Object3D, elbow: THREE.Object3D, from: THREE.Vector3, target: THREE.Vector3, side: 1 | -1, weight: number) {
  toHand.copy(target).sub(from);
  const d = Math.min(UPPER + LOWER - 0.01, Math.max(LOWER - UPPER + 0.06, toHand.length()));
  toHand.normalize();
  // Elbows point out to the sides and slightly forward, clear of the body.
  pole.set(side, 0.05, 0.3);
  pole.addScaledVector(toHand, -pole.dot(toHand)).normalize();
  const cos = (UPPER ** 2 + d ** 2 - LOWER ** 2) / (2 * UPPER * d);
  const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  elbowAt.copy(toHand).multiplyScalar(UPPER * cos).addScaledVector(pole, UPPER * sin);
  lowerDir.copy(toHand).multiplyScalar(d).sub(elbowAt).normalize();
  qa.setFromUnitVectors(DOWN, elbowAt.normalize());
  qb.setFromUnitVectors(DOWN, lowerDir.applyQuaternion(qa.clone().invert()));
  shoulder.quaternion.slerp(qa, weight);
  elbow.quaternion.slerp(qb, weight);
}
