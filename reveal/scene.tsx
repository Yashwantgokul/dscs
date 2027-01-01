// @ts-nocheck: a film, bundled by build.mjs. It is no part of the website.
/**
 * The reveal film: Ropa, seen from behind, says what DSCS is, shows his name, turns round and reaches out.
 * `build.mjs` runs this in Chrome and asks for one frame at a time. Everything is a function of time.
 * When things happen is in `beats.json`; cameras, lights and poses are in `SHOTS`; the words are in `captions`.
 */
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { useKit, ArmRig, emblemTexture } from "@/three/Byte";
import { HoodieBody, useHoodie } from "@/three/Hoodie";
import { LETTERS } from "@/lib/mark";
import B from "./beats.json";

const W = 1080, H = 1920, FPS = 30;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const out3 = (t: number, a: number, b: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const GREEN = new THREE.Color("#5dff78"), MINT = "#9dffab";

/** ROPA in the manner of the logo's own DSCS: letters 44 wide and 36 high. */
const ROPA = [
  "M0 36V0H34Q44 0 44 10V11Q44 21 34 21H0M24 21L42 36",
  "M16 0H28Q44 0 44 16V20Q44 36 28 36H16Q0 36 0 20V16Q0 0 16 0Z",
  "M0 36V0H34Q44 0 44 10V12Q44 22 34 22H0",
  "M0 36V16Q0 0 16 0H28Q44 0 44 16V36M0 22H44",
];
/** Draws four letters, each `p` of the way along its line. */
function letters(g: CanvasRenderingContext2D, set: string[], width: number, line: number, gap: number, p: (i: number) => number) {
  const k = width / (gap * 3 + 44 + line);
  g.save(); g.scale(k, k); g.translate(-(gap * 3 + 44) / 2, -18); g.lineWidth = line; g.lineJoin = "miter";
  set.forEach((d, i) => { const q = clamp(p(i)); if (q > 0) { g.setLineDash(q < 1 ? [230 * q, 999] : []); g.stroke(new Path2D(d)); } g.translate(gap, 0); });
  g.restore();
}

/* ---------- Ropa ---------- */
let bot: any;
const rim = { value: 1 };
/** A green edge wherever a surface turns away from the camera. */
function edge(m: THREE.Material, power: number, sharp = 3) {
  m.onBeforeCompile = (q: any) => {
    q.uniforms.uRim = rim; q.fragmentShader = `uniform float uRim;\n${q.fragmentShader}`.replace("#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>\n{ float f = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), ${sharp.toFixed(1)}); totalEmissiveRadiance += vec3(0.30, 0.95, 0.38) * f * uRim * ${power.toFixed(3)}; }`);
  };
  m.customProgramCacheKey = () => `edge${power}${sharp}`; m.needsUpdate = true;
}
function Ropa() {
  const kit = useKit(), print = useMemo(() => emblemTexture("#ffffff"), []), wear = useHoodie(print);
  const r: any = {}; for (const k of ["root", "torso", "neck", "sL", "eL", "sR", "eR", "collar"]) r[k] = useRef<any>(null);
  useMemo(() => {
    kit.ceramic.color.set("#343735"); kit.ceramic.roughness = 0.42; kit.ceramic.clearcoat = 0.5; edge(kit.ceramic, 0.3, 4.5);
    for (const m of [wear.fabric, wear.rib, wear.cuffRib]) { m.color.set("#0b0c0b"); m.sheen = 0.08; edge(m, 0.3, 5); }
    wear.lace.color.set("#3a3f3b"); wear.nameInk.visible = false;
  }, []);
  bot = { ...r, kit, wear };
  return (
    <group ref={r.root}>
      <group ref={r.torso}>
        <HoodieBody kit={wear} collar={r.collar} />
        <ArmRig kit={kit} wear={wear} side={-1} shoulder={r.sL} elbow={r.eL} />
        <ArmRig kit={kit} wear={wear} side={1} shoulder={r.sR} elbow={r.eR} />
        <mesh geometry={kit.disc} material={kit.joint} position={[0, 0.58, 0]} scale={[0.112, 0.2, 0.112]} />
        {[0.555, 0.6, 0.645].map((y) => <mesh key={y} geometry={kit.ring} material={kit.silver} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.122, 0.122, 0.11]} />)}
        <group ref={r.neck} position={[0, 0.66, 0]}>
          <group position={[0, 0.4, 0.02]}>
            <mesh geometry={kit.head} material={kit.ceramic} castShadow receiveShadow />
            <mesh geometry={kit.visor} material={kit.glass} />
            <mesh geometry={kit.visorRim} material={kit.silver} />
            <mesh geometry={kit.facePanel} material={kit.face} renderOrder={2} />
          </group>
        </group>
      </group>
    </group>
  );
}

const SHOULDER = { L: V(-0.6, 0.3, 0), R: V(0.6, 0.3, 0) }, DOWN = V(0, -1, 0), m4 = new THREE.Matrix4();
/* A machine's hand. Fingers run along -y, the back of the hand is +z, and the thumb is on the side `t`. Index finger first. */
type Hand = { h: THREE.Group; fingers: THREE.Group[][]; thumb: THREE.Group[]; t: 1 | -1 };
const hands = {} as Record<"L" | "R", Hand>;
function makeHand(side: "L" | "R"): Hand {
  const t = side === "L" ? 1 : -1, h = new THREE.Group(), elbow = bot["e" + side].current as THREE.Group;
  const metal = (color: string, glow: number, o = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o }); edge(m, glow, 4); return m; };
  const shell = metal("#151817", 0.42), plate = metal("#232826", 0.5), pale = metal("#a7b0a9", 0.3, { metalness: 0, roughness: 0.45 }), steel = new THREE.MeshStandardMaterial({ color: "#8b938d", metalness: 1, roughness: 0.28 });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; to.add(o); return o; };
  const slab = (points: [number, number][], thick: number, bevel: number) => { const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * t, y))); const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }); g.translate(0, 0, -thick / 2); return g; };
  // The palm widens from the wrist to the knuckles, and an armour plate lies over the back of it.
  mesh(slab([[0.03, 0.068], [-0.03, 0.068], [-0.058, 0.01], [-0.06, -0.038], [-0.02, -0.052], [0.03, -0.052], [0.06, -0.044], [0.062, 0.0]], 0.022, 0.009), shell, h);
  mesh(slab([[0.022, 0.056], [-0.02, 0.056], [-0.046, 0.006], [-0.046, -0.022], [0.046, -0.026], [0.05, 0.0]], 0.006, 0.004), plate, h, 0, 0, 0.022);
  mesh(slab([[0.012, 0.04], [-0.01, 0.04], [-0.022, 0.006], [0.0, -0.01], [0.024, 0.004]], 0.004, 0.003), shell, h, 0, 0, 0.031);
  const pin = new THREE.CylinderGeometry(1, 1, 1, 24); pin.rotateZ(Math.PI / 2);
  const chain = (root: THREE.Object3D, lengths: number[], width: number) => {
    const out: THREE.Group[] = []; let to = root;
    lengths.forEach((l, i) => {
      const g = new THREE.Group(); if (i) g.position.y = -lengths[i - 1]; to.add(g); out.push(g); to = g; const w = width * (1 - 0.09 * i), last = i === lengths.length - 1;
      mesh(pin, i ? steel : shell, g).scale.set(w * (i ? 1.06 : 1.02), w * 0.44, w * 0.44);
      mesh(new RoundedBoxGeometry(w, l - w * (last ? 0.1 : 0.36), w * 0.92, 4, w * (last ? 0.4 : 0.24)), last ? pale : shell, g, 0, -l / 2 - w * (last ? 0.12 : 0.02), 0);
      if (!last) mesh(new RoundedBoxGeometry(w * 0.72, l * 0.5, w * 0.16, 2, w * 0.06), plate, g, 0, -l * 0.5, w * 0.48);
    });
    return out;
  };
  const fingers = [[1.5, -0.056, 0.95], [0.5, -0.063, 1.06], [-0.5, -0.06, 0.99], [-1.5, -0.049, 0.8]].map(([x, y, k]) => { const root = new THREE.Group(); root.position.set(x * 0.0345 * t, y, 0); h.add(root); return chain(root, [0.062 * k, 0.041 * k, 0.034 * k], 0.0325 * (0.86 + 0.14 * k)); });
  const base = new THREE.Group(); base.position.set(0.046 * t, 0.03, -0.006); h.add(base); const thumb = chain(base, [0.052, 0.042, 0.036], 0.036);
  // Wrist and forearm: hard black armour instead of a puffed sleeve.
  const cuff = (r1: number, r2: number, l: number, y: number, m: THREE.Material, to: THREE.Object3D) => { const g = new THREE.CylinderGeometry(r1, r2, l, 9).toNonIndexed(); g.computeVertexNormals(); return mesh(g, m, to, 0, y, 0); };
  for (const y of [0.084, 0.1, 0.116]) { const o = mesh(new THREE.TorusGeometry(0.031, 0.0065, 10, 40), steel, h, 0, y, 0); o.rotation.x = Math.PI / 2; }
  elbow.children.forEach((c) => (c.visible = false));
  cuff(0.118, 0.082, 0.34, -0.27, shell, elbow); cuff(0.132, 0.122, 0.07, -0.1, plate, elbow); cuff(0.096, 0.09, 0.05, -0.43, plate, elbow); mesh(new THREE.SphereGeometry(0.105, 24, 18), shell, elbow);
  for (const a of [0.5, 2.6, 4.7]) { const o = cuff(0.03, 0.022, 0.2, 0, plate, elbow); o.scale.z = 0.5; o.position.set(Math.sin(a) * 0.1, -0.27, Math.cos(a) * 0.1); o.rotation.y = a; }
  const arm = bot["s" + side].current as THREE.Group; arm.children.forEach((c) => { if (c !== elbow) c.visible = false; });
  mesh(new THREE.SphereGeometry(0.17, 28, 20), shell, arm); cuff(0.15, 0.112, 0.4, -0.3, shell, arm);
  for (const [y, a] of [[-0.14, 0.176], [-0.25, 0.158], [-0.36, 0.142], [-0.46, 0.13]]) cuff(a, a - 0.016, 0.075, y, plate, arm);
  elbow.add(h); return { h, fingers, thumb, t };
}
function grip(k: Hand, bend: (f: number) => [number, number, number], thumb: [number, number, number]) {
  k.fingers.forEach(([a, b, c], f) => { const [x, y, z] = bend(f); a.rotation.set(x, 0, z * k.t, "ZXY"); b.rotation.x = y; c.rotation.x = y * 0.72; });
  const [out, x, y] = thumb; k.thumb[0].rotation.set(x, -0.5 * k.t, out * k.t, "ZXY"); k.thumb[1].rotation.x = y; k.thumb[2].rotation.x = y * 0.8;
}
function hang(side: "L" | "R", bend = 0.32) {
  const s = side === "L" ? -1 : 1, k = hands[side];
  bot["s" + side].current.rotation.set(-0.06, 0, s * 0.13); bot["e" + side].current.rotation.set(-bend, 0, 0);
  k.h.position.set(0, -0.66, 0); k.h.rotation.set(0, s * 1.2, 0); k.h.scale.setScalar(1.6); grip(k, (f) => [0.25, 0.4 + 0.05 * f, 0], [0.5, 0.2, 0.3]);
}
/** Puts the palm at a point in Ropa's own space, with the fingers pointing along `fwd` and the back of the hand towards `top`. */
function reachTo(side: "L" | "R", palm: THREE.Vector3, fwd: THREE.Vector3, top: THREE.Vector3, size: number, pole: THREE.Vector3, bend: (f: number) => [number, number, number], thumb: [number, number, number]) {
  const s = bot["s" + side].current, e = bot["e" + side].current; fwd.normalize();
  const X = top.clone().cross(fwd).normalize(), Y = fwd.clone().negate();
  const turn = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, X.clone().cross(Y)));
  const to = palm.clone().add(V(0, 0.078 * size, 0).applyQuaternion(turn)).sub(SHOULDER[side]);
  const U = 0.56, L = 0.525, d = Math.min(U + L - 0.005, to.length()); to.normalize();
  const out = pole.clone().addScaledVector(to, -pole.dot(to)).normalize(), c = (U * U + d * d - L * L) / (2 * U * d);
  const elbow = to.clone().multiplyScalar(U * c).addScaledVector(out, U * Math.sqrt(1 - c * c)), lower = to.clone().multiplyScalar(d).sub(elbow).normalize();
  const qa = new THREE.Quaternion().setFromUnitVectors(DOWN, elbow.clone().normalize()), qb = new THREE.Quaternion().setFromUnitVectors(DOWN, lower.applyQuaternion(qa.clone().invert()));
  s.quaternion.copy(qa); e.quaternion.copy(qb);
  const k = hands[side], h = k.h; h.scale.setScalar(size);
  h.quaternion.copy(qa.clone().multiply(qb).invert().multiply(turn)); h.position.set(0, -L, 0).add(V(0, -0.078 * size, 0).applyQuaternion(h.quaternion));
  grip(k, bend, thumb);
}
function face(o: { grin?: number; tear?: number; power?: number; x?: number; y?: number; t?: number }) {
  const u = bot.kit.face.uniforms; u.uPower.value = (o.power ?? 1) * 0.72; u.uHacked.value = o.grin ?? 1; u.uTear.value = o.tear ?? 0; u.uTime.value = o.t ?? 0; u.uOpen.value = 1; u.uSmile.value = 0; u.uLook.value.set(o.x ?? 0, o.y ?? 0);
}

/* ---------- The cloak: big flat folds, like cut paper ---------- */
const CU = 46, CV = 24;
const grid = new Float32Array((CU + 1) * (CV + 1) * 3);
const KNOT = [0, 0.07, 0.16, 0.3, 0.6, 1], RX = [0.25, 0.6, 0.86, 0.93, 1.1, 1.5], RZ = [0.25, 0.37, 0.47, 0.54, 0.74, 1.1], YY = [0.66, 0.53, 0.33, -0.08, -1.1, -2.6];
const knot = (v: number, a: number[]) => { let i = 0; while (i < KNOT.length - 2 && v > KNOT[i + 1]) i++; return mix(a[i], a[i + 1], (v - KNOT[i]) / (KNOT[i + 1] - KNOT[i])); };
const tri = (x: number) => Math.abs((((x % 2) + 2) % 2) - 1) * 2 - 1;
type Wind = { t: number; blow: number; flare: number; lag: (v: number) => number; lo: number; hi: number };
function cloakAt(u: number, v: number, w: Wind, o: THREE.Vector3) {
  const a = mix(w.lo, w.hi, u);
  // The upper back hangs smooth, because his name is written on it.
  const smooth = Math.exp(-((a / 0.95) ** 4)) * Math.exp(-(((v - 0.25) / 0.17) ** 4));
  const fold = (0.5 * tri(a * 2.6 + 0.4 + v * 0.7) + 0.3 * tri(a * 4.3 + 1.7 - v) + 0.2 * Math.sin(w.t * 2.3 + a * 3 - v * 6)) * (0.02 + 0.2 * v ** 1.1) * (1 - 0.93 * smooth);
  const k = 1 + w.flare * v ** 1.4, rx = (knot(v, RX) + fold) * k, rz = (knot(v, RZ) + fold) * k;
  let x = rx * Math.sin(a), z = -rz * Math.cos(a), y = knot(v, YY) + w.flare * 0.9 * v * v + 0.05 * Math.sin(w.t * 1.9 + a * 2) * v;
  const b = w.blow * (Math.max(0, v - 0.34) / 0.66) ** 1.35 * (1 + 0.22 * Math.sin(w.t * 2.6 - v * 4 + a) + 0.1 * Math.sin(w.t * 5.1 - v * 7 + a * 2));
  x += b; y += Math.abs(b) * 0.34 * v; z -= 0.25 * Math.abs(b);
  const l = w.lag(v), c = Math.cos(l), s = Math.sin(l);
  return o.set(x * c + z * s, y, z * c - x * s);
}
/** A flat-shaded sheet of `cols` by `rows` cells. */
function sheet(cols: number, rows: number) {
  const g = new THREE.BufferGeometry(), index: number[] = [];
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * (cols + 1) + i, n = k + cols + 1; if ((i + j) % 2) index.push(k, k + 1, n, k + 1, n + 1, n); else index.push(k, k + 1, n + 1, k, n + 1, n); }
  g.setIndex(index); return g;
}
const cloth = new THREE.MeshPhysicalMaterial({ color: "#090a09", roughness: 0.72, sheen: 0.06, sheenRoughness: 0.5, sheenColor: new THREE.Color("#5c7a60"), specularIntensity: 0.5, side: THREE.DoubleSide, flatShading: true, envMapIntensity: 0.35 });
edge(cloth, 0.34, 6);
const cloakMesh = new THREE.Mesh(sheet(CU, CV), cloth), HC = 14, HR = 10, hoodMesh = new THREE.Mesh(sheet(HC, HR), cloth);
/** The name on the cloak, laid on its folds. It is written stroke by stroke. */
const NU = 40, NV = 12, NAME = { half: 0.56, from: 0.175, to: 0.335 };
const nameCanvas = Object.assign(document.createElement("canvas"), { width: 2048, height: 768 }), nameMap = new THREE.CanvasTexture(nameCanvas);
nameMap.colorSpace = THREE.SRGBColorSpace; nameMap.anisotropy = 16;
const nameMesh = new THREE.Mesh(sheet(NU, NV), new THREE.MeshBasicMaterial({ map: nameMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
nameMesh.geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(Array.from({ length: (NU + 1) * (NV + 1) }, (_, k) => [(k % (NU + 1)) / NU, 1 - Math.floor(k / (NU + 1)) / NV]).flat()), 2));
nameMesh.renderOrder = 5;
function writeName(p: number, heat: number) {
  const g = nameCanvas.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, 2048, 768); g.save(); g.translate(1024, 384);
  const v = Math.round(mix(205, 255, heat)); g.strokeStyle = `rgb(${v},255,${v})`; g.shadowColor = "#3dff62"; g.shadowBlur = 40 + 60 * heat;
  letters(g, ROPA, 1780, 7.4, 60, (i) => p * 1.9 - i * 0.3); g.restore(); nameMap.needsUpdate = true;
}
const P = V(0, 0, 0), N = V(0, 0, 0);
function drape(w: Wind) {
  const c = cloakMesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let j = 0, k = 0; j <= CV; j++) for (let i = 0; i <= CU; i++, k++) { const v = (j / CV) ** 1.35; cloakAt(i / CU, v, w, P); c.setXYZ(k, P.x, P.y, P.z); }
  c.needsUpdate = true;
  const n = nameMesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
    // From behind, his right is on the right. The corner of a fold never cuts into the letters.
    const nv = mix(NAME.from, NAME.to, j / NV); cloakAt((-w.lo - Math.asin((mix(-NAME.half, NAME.half, i / NU)) / knot(nv, RX))) / (w.hi - w.lo), nv, w, P); N.set(P.x * 0.5, 0.05, P.z).normalize(); P.addScaledVector(N, 0.035); n.setXYZ(k, P.x, P.y, P.z);
  }
  n.needsUpdate = true;
  // The hood: arches from the back of the neck over the head, each [ridge y, ridge z, foot y, foot z, half width].
  const h = hoodMesh.geometry.attributes.position as THREE.BufferAttribute; bot.neck.current.updateMatrix();
  const neck = bot.neck.current.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.66, 0));
  for (let j = 0, k = 0; j <= HR; j++) for (let i = 0; i <= HC; i++, k++) {
    const [ry, rz, fy, fz, wide] = ARCH[j], s = (i / HC) * 2 - 1, q = Math.abs(s), high = 1 - (0.4 * q + 0.6 * q ** 2.5), cut = (n: number) => (hash(i * 7.3 + Math.min(j, 8) * 3.1 + n) - 0.5) * 0.07 * (q < 0.05 ? 0.3 : 1);
    P.set(Math.sign(s) * wide * Math.sin(q * 1.95) + cut(0), mix(fy, ry, high) + cut(0.4) * 0.7, mix(fz, rz, high ** 0.8) + cut(0.7) * 0.6);
    P.x += 0.012 * Math.sin(w.t * 2.1 + j) * high; N.copy(P).applyMatrix4(neck); P.lerp(N, span(P.y, 0.62, 1.0)); h.setXYZ(k, P.x, P.y, P.z);
  }
  h.needsUpdate = true;
}
const ARCH = [[0.34, -0.62, 0.4, -0.36, 0.66], [0.62, -0.66, 0.46, -0.3, 0.63], [0.92, -0.7, 0.48, -0.22, 0.6], [1.24, -0.68, 0.49, -0.12, 0.6], [1.54, -0.52, 0.49, -0.02, 0.61], [1.76, -0.24, 0.48, 0.09, 0.62], [1.8, 0.1, 0.46, 0.2, 0.62], [1.66, 0.42, 0.42, 0.32, 0.61], [1.42, 0.66, 0.36, 0.46, 0.58], [1.38, 0.62, 0.38, 0.43, 0.545], [1.4, 0.48, 0.42, 0.36, 0.52]];

/* ---------- The world ---------- */
let L: Record<string, THREE.SpotLight | THREE.PointLight>, haze: THREE.Mesh, net: THREE.Group, rain: THREE.LineSegments, sign: THREE.Mesh, dots: THREE.Points, links: THREE.LineSegments, pulse: THREE.ShaderMaterial;
const NODES = Array.from({ length: 420 }, (_, i) => V((hash(i) - 0.5) * 17, (hash(i + 0.37) - 0.42) * 19, -2.6 - 9 * hash(i + 0.71)));
const PAIRS: [number, number][] = []; NODES.forEach((a, i) => { NODES.map((b, j) => [a.distanceTo(b), j]).filter(([, j]) => j > i).sort((x, y) => x[0] - y[0]).slice(0, 2).forEach(([d, j]) => d < 2.6 && PAIRS.push([i, j])); });
function build(scene: THREE.Scene, vit: HTMLImageElement) {
  const spot = () => { const l = new THREE.SpotLight("#fff", 0, 0, 0.9, 0.9, 1.6); scene.add(l, l.target); return l; };
  L = { key: spot(), left: spot(), right: spot(), top: spot() }; L.left.color.copy(GREEN); L.right.color.copy(GREEN); L.top.color.set("#b9ffc4");
  haze = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, p: { value: 1 }, c: { value: new THREE.Vector2() }, s: { value: 1 } },
    vertexShader: `varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 v; uniform float t, p, s; uniform vec2 c;
      float h(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
      float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 q = v * vec2(5.0, 5.0); float f = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { f += a * n(q + vec2(t * 0.35, -t * 0.12)); q = q * 2.03 + 7.1; a *= 0.5; }
        float r = length((v - c) * vec2(1.25, 1.0)) / s; float g = exp(-r * r * 5.5) * (0.35 + 1.5 * f * f) * p; gl_FragColor = vec4(vec3(0.013, 0.072, 0.022) * g, 1.0); }` }));
  haze.scale.set(16, 16, 1);
  net = new THREE.Group(); const at = new Float32Array(NODES.flatMap((n) => n.toArray())), size = new Float32Array(NODES.map((_, i) => 0.5 + 1.6 * hash(i + 0.9) ** 3));
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(at, 3)); dg.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const uniforms = { t: { value: 0 }, p: { value: 1 }, hurt: { value: 0 } };
  dots = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; varying float b; uniform float t; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); b = 0.55 + 0.45 * sin(t * 2.0 + position.x * 5.0 + position.y * 3.0); gl_PointSize = min(60.0, size * 150.0 / -m.z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying float b; uniform float p; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.4, 1.0, 0.5) * (smoothstep(0.35, 0.2, r) + 0.25 * exp(-r * 4.0) * (1.0 - r)) * b * p * 0.9, 1.0); }` }));
  const lg = new THREE.BufferGeometry(), lp: number[] = [], lk: number[] = []; PAIRS.forEach(([a, b], i) => { lp.push(...NODES[a].toArray(), ...NODES[b].toArray()); lk.push(0, hash(i), 1, hash(i)); });
  lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(lp), 3)); lg.setAttribute("k", new THREE.BufferAttribute(new Float32Array(lk), 2));
  pulse = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 k; varying vec2 q; void main(){ q = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // A light runs along each line. `hurt` breaks some of them: they flare up and then are gone.
    fragmentShader: `varying vec2 q; uniform float t, p, hurt; void main(){ float run = fract(t * 0.55 + q.y * 7.0); float l = 0.16 + 1.3 * exp(-pow((q.x - run) * 9.0, 2.0)); float weak = step(q.y, 0.45); float broken = smoothstep(q.y, q.y + 0.25, hurt) * weak; l *= 1.0 - broken * step(0.12, abs(q.x - 0.5) * 0.0 + 1.0); l += weak * 2.6 * exp(-pow((hurt - q.y - 0.05) * 14.0, 2.0)); gl_FragColor = vec4(mix(vec3(0.25, 1.0, 0.38), vec3(1.0), 0.25 * weak * step(0.01, hurt)) * l * p * 0.55, 1.0); }` });
  links = new THREE.LineSegments(lg, pulse); net.add(dots, links);
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(900 * 6), 3).setUsage(THREE.DynamicDrawUsage));
  rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#8dffa0", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); rain.frustumCulled = false;
  const vt = new THREE.Texture(vit); vt.colorSpace = THREE.SRGBColorSpace; vt.anisotropy = 16; vt.generateMipmaps = true; vt.needsUpdate = true;
  sign = new THREE.Mesh(new THREE.PlaneGeometry(1, vit.height / vit.width), new THREE.MeshBasicMaterial({ map: vt, transparent: true, depthWrite: false })); sign.renderOrder = -1;
  for (const m of [cloakMesh, hoodMesh, nameMesh]) { m.frustumCulled = false; bot.torso.current.add(m); }
  scene.add(haze, net, rain, sign);
}
function fall(t: number, k: number) {
  rain.visible = k > 0; if (!k) return; (rain.material as THREE.LineBasicMaterial).opacity = 0.16 * k;
  const a = rain.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < 900; i++) { const y = 5 - ((hash(i + 0.2) * 9 + t * (8 + 4 * hash(i + 0.5))) % 9), x = (hash(i) - 0.5) * 9 - y * 0.06, z = -4 + 6.4 * hash(i + 0.8); a.setXYZ(i * 2, x, y, z); a.setXYZ(i * 2 + 1, x - 0.02, y + 0.26, z); }
  a.needsUpdate = true;
}
function light(name: string, at: THREE.Vector3, to: THREE.Vector3, power: number) { const l = L[name] as THREE.SpotLight; l.position.copy(at); l.intensity = power; l.target.position.copy(to); l.target.updateMatrixWorld(); }

/* ---------- Shots ---------- */
type Lens = { from: THREE.Vector3; at: THREE.Vector3; fov: number; roll?: number; blur?: number; focus?: THREE.Vector3; shift?: number; dim?: number };
const still = () => 0;
/** Where he stands at the start of every shot: back to us, arms down, cloak moving a little. */
function stand(t: number, o: Partial<Wind> & { turn?: number; head?: [number, number, number] } = {}) {
  const b = bot; b.root.current.position.set(0, 0.02 * Math.sin(t * 1.6), 0); b.root.current.rotation.set(0, o.turn ?? Math.PI, 0); b.torso.current.rotation.set(0, 0, 0);
  b.neck.current.rotation.set(...(o.head ?? [0, 0, 0])); hang("L"); hang("R"); face({ power: 0 });
  drape({ t, blow: 0.35, flare: 0, lag: still, lo: -2.4, hi: 2.4, ...o });
  nameMesh.visible = false; sign.visible = false; bot.sR.current.visible = true; net.visible = true; rim.value = 1; fall(t, 0.6);
  pulse.uniforms.t.value = t; pulse.uniforms.p.value = 1; pulse.uniforms.hurt.value = 0;
  (haze.material as any).uniforms.t.value = t; glow(1, 0, 0.1, 1); haze.position.set(0, 0.4, -3);
}
function glow(p: number, x: number, y: number, s: number) { const u = (haze.material as any).uniforms; u.p.value = p; u.c.value.set(x, y); u.s.value = s; }
function back(power = 1, key = 2) {
  light("left", V(-3.6, 2.6, -2.6), V(0, 0.5, 0), 34 * power); light("right", V(3.6, 2.2, -2.6), V(0, 0.4, 0), 28 * power); light("top", V(0.4, 4.6, -1.6), V(0, 0.6, 0), 9 * power); light("key", V(-1.6, 2.6, 4), V(0, 0.4, 0), key);
}
const SHOTS: [keyof typeof B.shots, (t: number, p: number) => Lens][] = [
  // Close on the hood, with the network out of focus beyond it.
  ["world", (t, p) => { stand(t, { head: [0.1, 0.35 - 0.3 * p, 0] }); back(1, 1.2); glow(1.1, 0.02, 0.12, 0.7); return { from: V(mix(0.9, 0.35, p), 1.0, 3.3), at: V(0.02, 1.02, 0), fov: 33, blur: 0.018 }; }],
  // Past his shoulder into the network. Some of its links break.
  ["weak", (t, p) => { stand(t, { head: [-0.08, 0.5 - 0.35 * p, 0], blow: 0.5 }); back(1, 1); pulse.uniforms.hurt.value = clamp((t - B.hurt) / 1.1) * 0.9; glow(0.9, -0.1, 0.15, 0.9); return { from: V(mix(1.7, 1.3, p), mix(1.5, 1.35, p), 3.9), at: V(-0.25, 1.02, 0), fov: 42, blur: 0.012, focus: V(0, 1, 0.2) }; }],
  ["worth", (t, p) => { stand(t, { head: [0.05, -0.55 + 0.25 * p, 0], blow: -0.6 }); back(1.1, 1); glow(1.15, 0.05, 0.1, 1); return { from: V(mix(-2.1, -1.7, p), 0.45, mix(4.3, 3.9, p)), at: V(0.1, 0.72, 0), fov: 40, blur: 0.012 }; }],
  // From the ground: small under the sign of VIT Chennai.
  ["vit", (t, p) => {
    stand(t, { head: [-0.28, 0, 0], blow: 0.75 }); back(1.1, 1); net.visible = false; fall(t, 1); const on = out3(t, B.shots.vit, B.shots.vit + 0.5);
    sign.visible = true; sign.position.set(0, 3.3, -2.2); sign.scale.setScalar(3.9); const c = 1.25 * on; (sign.material as THREE.MeshBasicMaterial).color.setRGB(c, c, c); haze.position.set(0, 1.4, -3); glow(1.7 * on, 0, 0.1, 1.05);
    return { from: V(mix(0.25, 0, p), -0.55, mix(8.6, 7.7, p)), at: V(0, 0.95, 0), fov: 42, blur: 0.011 };
  }],
  // His hand goes up to the lights, and closes on them.
  ["curiosity", (t, p) => {
    stand(t, { head: [-0.2, -0.5, 0], blow: 0.4 }); const u = out3(t, B.shots.curiosity - 0.2, B.shots.curiosity + 0.8), c = span(t, B.shots.prepared - 0.28, B.shots.prepared - 0.06), live = 0.05 * Math.sin(t * 3);
    reachTo("R", V(0.93, mix(0.9, 1.36, u), 0.42), V(mix(-0.05, 0.03, c), 1, mix(0.28, 0.02, c)), V(0.22, 0.3, -1), 2.05, V(1, -0.3, -0.5),
      (f) => [mix([0.08, 0.02, 0.12, 0.26][f] + live * (f - 1.5), 0.92, c), mix([0.2, 0.26, 0.36, 0.44][f] + live, 1.75, c), mix([0.16, 0.04, -0.07, -0.2][f], 0, c)], [mix(0.6, 0.3, c), mix(0.2, 0.9, c), mix(0.25, 0.9, c)]);
    drape({ t, blow: 0.4, flare: 0, lag: still, lo: -2.4, hi: 1.75 }); back(1.2, 2); glow(1.3, -0.1, 0.15, 0.8);
    return { from: V(mix(-1.5, -1.25, p), 1.2, mix(3.5, 3.1, p)), at: V(-0.72, 1.3, 0), fov: 36, blur: 0.014, focus: V(-0.86, 1.25, -0.3) };
  }],
  ["prepared", (t, p) => { stand(t, { head: [0.12, 0.3, 0], blow: 1.25 }); back(1.25, 1); fall(t, 1); glow(1.5, 0, 0.12, 1.1); return { from: V(mix(1.5, 1.1, p), -1.15, 4.7), at: V(0.15, 0.5, 0), fov: 46, roll: 0.09, blur: 0.011 }; }],
  // Straight on, and the lights go out.
  ["tonight", (t, p) => { stand(t, { blow: 0.3 }); const off = 1 - span(t, B.dark - 0.75, B.dark - 0.03); rim.value = off; back(off, off); pulse.uniforms.p.value = off; glow(1.1 * off, 0, 0.12, 1); return { from: V(0, 0.72, mix(5.4, 4.6, p)), at: V(0, 0.55, 0), fov: 40, blur: 0.011, dim: off }; }],
  ["name", (t, p) => {
    const s = t - B.name, hit = s > 0 ? Math.exp(-s * 5) : 0, on = span(s, 0, 0.1); stand(t, { blow: 0.3 + 0.5 * hit, flare: 0.1 * hit }); nameMesh.visible = s > 0; writeName(out3(s, -0.1, 0.62), hit);
    rim.value = on; back(on * (1 + 0.8 * hit), on * 2); pulse.uniforms.p.value = on * 0.35; fall(t, on); glow(on * (1.1 + 1.6 * hit), 0, 0.1, 1); const j = 0.035 * hit;
    return { from: V(j * Math.sin(t * 90), 0.5 + j * Math.cos(t * 77), 4.35 - 0.45 * p), at: V(0, 0.56, 0), fov: 38, blur: 0.014, focus: V(0, 0.3, 0.5), dim: on };
  }],
  // The turn. The cloak follows half a beat late.
  ["turn", (t) => {
    const a = B.shots.turn, z = a + 0.86, at = (x: number) => Math.PI * (1 + span(x, a + 0.02, z)), th = at(t), speed = (at(t + 0.02) - at(t - 0.02)) / 0.04;
    stand(t, { turn: th, head: [0.14, 0.4 * Math.sin(Math.PI * span(t, a - 0.05, z - 0.1)), 0], blow: 0.3, flare: 0.1 * speed * 0.9, lag: (v) => at(t - 0.26 * v) - th }); nameMesh.visible = true; writeName(1, 0);
    back(1.25, 0.5); pulse.uniforms.p.value = 0.35; fall(t, 1); glow(1.3, 0, 0.12, 1); return { from: V(0, 0.5, mix(3.9, 3.0, span(t, a, z + 0.1))), at: V(0, mix(0.56, 0.95, span(t, a, z)), 0), fov: 38, blur: 0.014, dim: 1 - 0.8 * span(t, z - 0.2, z + 0.05) };
  }],
  // His face, exactly where the photo's was.
  ["grin", (t) => {
    const s = t - B.shots.grin; stand(t, { turn: 0, head: [0.06, 0, 0], blow: 0.3 }); net.visible = false; face({ grin: 1, tear: 0.55 * (1 - span(s, 0.35, 0.75)), power: 1, t, y: 0.02 });
    back(1.1, 5); light("key", V(-1.2, 2.4, 3.4), V(0, 1, 0), 7); haze.position.set(0, 1, -2.4); glow(1.5, 0, 0.06, 0.6); return { from: V(0, 0.88, 3.25 - 0.16 * s), at: V(0, 0.95, 0), fov: 36, blur: 0.012, focus: V(0, 1.05, 0.4) };
  }],
  // Reaching for whoever is watching.
  ["final", (t) => {
    const s = t - B.shots.final, hit = Math.exp(-s * 5), r = out3(s, -0.25, 0.55), later = clamp(s / 3.6);
    // His other arm stays under the cloak.
    stand(t, { turn: 0.1, blow: -1.5 }); bot.sR.current.visible = false; net.visible = false; bot.torso.current.rotation.set(0.2, 0.22, 0.05); bot.neck.current.rotation.set(0.2, -0.22, 0.12 + 0.015 * Math.sin(t * 1.7));
    const live = 0.06 * Math.sin(t * 2.4);
    reachTo("L", V(mix(-0.5, -0.62, r), mix(-0.3, 0.16, r), mix(0.5, 1.06, r)), V(-0.12, -0.3, 1), V(-0.15, 1, 0.3), 2.5, V(-1, -0.5, 0), (f) => [[-0.02, 0.3, 0.3], [0.06, 0.36, 0.09], [0.05, 0.38, -0.1], [0.0, 0.34, -0.32]][f].map((x, i) => x + (i < 2 ? live * (f % 2 ? 1 : -0.7) : 0)) as [number, number, number], [1.05, -0.05, 0.25]);
    drape({ t, blow: -1.5 - 0.5 * hit, flare: 0.25 + 0.12 * hit, lag: still, lo: -1.7, hi: 2.75 }); face({ grin: 1, tear: 0.35 * hit, t, y: -0.02 }); rim.value = 1.15;
    back(1.25 * (1 + hit), 0); light("key", V(-1.4, 2.2, 4), V(-0.1, 0.5, 0.3), 9); fall(t, 1); haze.position.set(0, 0.9, -2.6); glow(1.9 + 1.5 * hit, 0, 0.05, 0.95); const j = 0.03 * hit;
    return { from: V(-0.25 + j * Math.sin(t * 90), -0.72 + j * Math.cos(t * 77), mix(2.95, 2.75, later)), at: V(-0.06, 0.2, 0), fov: 66, roll: -0.07, blur: 0.012, focus: V(0, 0.7, 0.5), dim: 1 - span(t, B.end - 0.28, B.end - 0.02) };
  }],
];
const starts = SHOTS.map(([n]) => B.shots[n]);
const shotAt = (t: number) => { let i = starts.length - 1; while (i > 0 && t < starts[i]) i--; return i; };

/* ---------- Words, and the photo ---------- */
const over = Object.assign(document.createElement("canvas"), { width: W, height: H }), g2 = over.getContext("2d")!;
const type = (size: number, weight = 700, wide = "expanded") => { g2.font = `${weight} ${size}px Hubot`; (g2 as any).fontStretch = wide; };
/** One line that rises out of nothing and leaves the same way. */
function line(text: string, y: number, size: number, t: number, a: number, z: number, o: { colour?: string; weight?: number; space?: number; fit?: number; glow?: number } = {}) {
  const i = out3(t, a, a + 0.32), e = span(t, z - 0.14, z); if (t < a || t >= z) return;
  (g2 as any).letterSpacing = `${o.space ?? 0}px`; type(size, o.weight ?? 800);
  if (!o.fit && g2.measureText(text).width > 880) o = { ...o, fit: 880 };
  if (o.fit) { const k = o.fit / g2.measureText(text).width; (g2 as any).letterSpacing = `${(o.space ?? 0) * k}px`; size = Math.min(size * k, 190); type(size, o.weight ?? 800); }
  g2.save(); g2.beginPath(); g2.rect(0, y - size * 0.95, W, size * 1.22); g2.clip(); g2.globalAlpha = i * (1 - e); g2.textAlign = "center"; g2.fillStyle = o.colour ?? "#fff"; g2.shadowColor = "rgba(0,0,0,0.9)"; g2.shadowBlur = 26;
  g2.fillText(text, W / 2 + (o.space ?? 0) / 2, y + (1 - i) * size * 0.9 - e * size * 0.25); g2.restore();
}
const small = { colour: MINT, weight: 600, space: 5 };
function captions(t: number) {
  const c = B.captions; for (const [a, z, top, big] of c as [number, number, string, string][]) { line(top, 1262, 40, t, a, z, small); line(big, 1392, 120, t, a + 0.16, z, { fit: 860 }); }
}
let photo: HTMLCanvasElement;
/** Black and white with a green cast, and cropped. Nothing about the face itself is changed. */
function develop(img: HTMLImageElement) {
  photo = Object.assign(document.createElement("canvas"), { width: W, height: H }); const g = photo.getContext("2d")!, k = B.photo.scale;
  g.filter = "grayscale(1) contrast(1.32) brightness(0.86)"; g.drawImage(img, W / 2 - B.photo.x * k, B.photo.toY - B.photo.y * k, img.width * k, img.height * k); g.filter = "none";
  g.globalCompositeOperation = "multiply"; g.fillStyle = "#c4ffd0"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
  const v = g.createRadialGradient(W / 2, B.photo.toY + 60, 330, W / 2, B.photo.toY + 60, 1050); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,4,1,0.97)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function face2(t: number) {
  const a = B.flash, z = B.shots.grin; if (t < a || t > z + 0.2 || !(window as any).PHOTO) return;
  const s = 1 + 0.05 * (t - a) / (z - a), ROWS = 48, gone = clamp((t - z + 0.06) / 0.24);
  // Row by row it gives way to Ropa.
  for (let i = 0; i < ROWS; i++) { if (hash(i * 3.3) < gone) continue; const h = H / ROWS; g2.save(); g2.beginPath(); g2.rect(0, i * h, W, h + 0.6); g2.clip(); g2.translate(W / 2, B.photo.toY); g2.scale(s, s); g2.drawImage(photo, -W / 2, -B.photo.toY); g2.restore(); }
  const f = 0.75 * Math.exp(-(t - a) * 16); if (f > 0.01) { g2.fillStyle = `rgba(215,255,222,${f})`; g2.fillRect(0, 0, W, H); }
}
function ending(t: number) {
  const s = B.shots.final, d = B.dscs; if (t < s) return; const fade = 1 - span(t, B.end - 0.25, B.end - 0.02);
  const shade = g2.createLinearGradient(0, 1020, 0, 1500); shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,0.82)"); g2.fillStyle = shade; g2.fillRect(0, 1020, W, 900);
  line("DEPARTMENT SOCIETY OF", 1252, 46, t, s + 0.12, d, { ...small, fit: 860, space: 3 }); line("CYBER SECURITY", 1380, 120, t, s + 0.62, d, { fit: 880 });
  if (t < d) return;
  const h = Math.exp(-(t - d) * 6);
  g2.save(); g2.globalAlpha = fade; g2.translate(W / 2, 1275); g2.scale(1 + 0.1 * h, 1 + 0.1 * h); g2.strokeStyle = "#fff"; g2.shadowColor = `rgba(93,255,120,${0.55 + 0.45 * h})`; g2.shadowBlur = 34 + 60 * h;
  letters(g2, LETTERS, 800, 7.4, 58, (i) => (t - d + 0.06) * 5 - i * 0.28); g2.restore();
  g2.save(); g2.globalAlpha = fade; line("DEPARTMENT SOCIETY OF CYBER SECURITY", 1422, 30, t, d + 0.14, B.end + 1, { ...small, colour: "#fff", fit: 800, space: 2 }); g2.restore();
  ["DEFEND", "DETECT", "SECURE"].forEach((w, i) => { const a = B.motto + i * B.mottoStep, k = out3(t, a, a + 0.18); if (t < a) return; g2.save(); g2.globalAlpha = k * fade; type(38, 800); (g2 as any).letterSpacing = "4px"; g2.textAlign = "center"; g2.fillStyle = MINT; g2.fillText(w, W / 2 + (i - 1) * 275, 1494 + (1 - k) * 14); g2.restore(); });
}

/* ---------- Camera: many samples a frame give soft focus, motion blur and clean edges ---------- */
function cinema(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60), half = { type: THREE.HalfFloatType } as const;
  const one = new THREE.WebGLRenderTarget(W, H, half), sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const bloom = new THREE.WebGLRenderTarget(W, H, { ...half, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const vertexShader = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, words = new THREE.CanvasTexture(over); words.generateMipmaps = false; words.minFilter = THREE.LinearFilter; words.premultiplyAlpha = true;
  const add = new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 } }, vertexShader, fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(10.0)) * k, 1.0); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture } }, vertexShader, fragmentShader: `varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(max(texture2D(t, v).rgb - 0.5, 0.0), 1.0); }`, depthTest: false });
  const grade = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, g: { value: bloom.texture }, o: { value: words }, dim: { value: 1 }, seed: { value: 0 } }, vertexShader, depthTest: false, toneMapped: false,
    fragmentShader: `varying vec2 v; uniform sampler2D t, g, o; uniform float dim, seed;
      float r(vec2 p){ p = fract(p * vec2(0.1031, 0.1030) + seed); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      void main(){ vec3 c = texture2D(t, v).rgb, b = vec3(0.0); for (float l = 2.0; l < 8.0; l++) { vec2 q = exp2(l) / vec2(textureSize(g, 0)); for (float x = -2.0; x < 2.5; x++) for (float z = -2.0; z < 2.5; z++) b += textureLod(g, v + q * vec2(x, z) * 0.7, l).rgb * (3.0 - abs(x)) * (3.0 - abs(z)) / 81.0; }
        c = (c + b * vec3(0.05, 0.085, 0.055)) * dim; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        vec2 q = (v - 0.5) * vec2(0.8, 1.0); c *= 1.0 - 0.95 * dot(q, q) * 1.5; vec4 w = texture2D(o, v); c = c * (1.0 - w.a) + w.rgb; c += (r(gl_FragCoord.xy) - 0.5) * 0.028; gl_FragColor = vec4(c, 1.0); }` });
  const blit = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => { quad.material = m; gl.setRenderTarget(to); gl.render(flat, ortho); }, right = V(0, 0, 0), up = V(0, 0, 0), dir = V(0, 0, 0), eye = V(0, 0, 0);
  gl.autoClear = false;
  return (time: number, samples: number) => {
    gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear(); const n = shotAt(time + 1e-4), end = (starts[n + 1] ?? B.end) - 1e-4; let last!: Lens;
    const covered = (window as any).PHOTO && time >= B.flash && time < B.shots.grin - 0.07;
    for (let i = 0; i < (covered ? 1 : samples); i++) {
      const t = Math.min(time + (i / samples) * 0.5 / FPS, end), l = (last = SHOTS[n][1](t, clamp((t - starts[n]) / (end - starts[n]))));
      camera.fov = l.fov; camera.position.copy(l.from); camera.up.set(Math.sin(l.roll ?? 0), Math.cos(l.roll ?? 0), 0); camera.lookAt(l.at); camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); camera.getWorldDirection(dir); eye.copy(camera.position);
      // The lens moves about a little, and the view is skewed so that whatever is in focus stays put.
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / samples) * (l.blur ?? 0), dx = Math.cos(a) * r, dy = Math.sin(a) * r, far = (l.focus ?? l.at).clone().sub(eye).dot(dir), px = H / (2 * Math.tan((l.fov * Math.PI) / 360) * far);
      camera.position.addScaledVector(right, dx).addScaledVector(up, dy); camera.setViewOffset(W, H, ((i * 0.7548) % 1) - 0.5 - dx * px, ((i * 0.5698) % 1) - 0.5 + dy * px, W, H); camera.updateProjectionMatrix();
      gl.setRenderTarget(one); gl.setClearColor(0x000100, 1); gl.clear(); gl.render(scene, camera); add.uniforms.k.value = 1 / (covered ? 1 : samples); blit(add, sum);
    }
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = 1; g2.clearRect(0, 0, W, H); captions(time); face2(time); ending(time); words.needsUpdate = true;
    blit(bright, bloom); grade.uniforms.dim.value = last.dim ?? 1; grade.uniforms.seed.value = (time * 7.13) % 1; blit(grade, null);
  };
}
/** The dark room he reflects. */
function room(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color("#030503");
  for (const [x, y, z, w, h, r, g, b] of [[-5, 2.5, -2.5, 1.6, 6, 1.2, 4.6, 1.6], [5, 2.5, -2.5, 1.4, 6, 1, 4, 1.4], [0, 6, 1, 4, 2, 0.9, 1.5, 1], [-3.5, 1.5, 4, 1, 3.4, 0.5, 0.75, 0.55]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`could not load ${src}`)); i.src = src; });
(async () => {
  const [vit, man] = await Promise.all([load("/vit.png"), load("/photo.jpg")]); await document.fonts.add(await new FontFace("Hubot", "url(/hubot.woff2)", { weight: "200 900", stretch: "75% 125%" }).load()); develop(man);
  const el = document.getElementById("r")!;
  flushSync(() => createRoot(el).render(
    <Canvas frameloop="never" dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }} onCreated={({ gl, scene }) => {
      build(scene, vit); bot.root.current.traverse((o: any) => { if (o.userData.under || o.geometry === bot.wear.hood || o.geometry === bot.wear.name) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
      for (const k of ["L", "R"] as const) hands[k] = makeHand(k);
      scene.environment = room(gl); const shoot = cinema(gl, scene);
      Object.assign(window, { frame: async (t: number, n: number) => { shoot(t, n); const blob: Blob = await new Promise((r) => gl.domElement.toBlob((x) => r(x!), "image/jpeg", 0.95)); await fetch("/frame", { method: "POST", body: blob }); }, ready: true });
    }}><Ropa /></Canvas>));
})();
