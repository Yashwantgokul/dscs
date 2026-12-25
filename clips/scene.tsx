/**
 * The robot clips on the site, drawn frame by frame. `build.mjs` runs this in Chrome.
 * Each shot is a function of time: `typing`, `visor`, `together`, `bump`, `crew` and `cheer`.
 * What the robot types is `TEXT`; poses, cameras and lights are inside each shot.
 */
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { useKit, ArmRig, emblemTexture, headShape, VISOR } from "@/three/Sentinel";
import { HoodieBody, useHoodie } from "@/three/Hoodie";
import { reach, shapeHood } from "@/three/hood";
import { panel } from "@/three/surfaces";
import { fingerprint, resample } from "@/lib/mark";

export const FPS = 30, SHOT = 3, LENGTH = 12;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const drift = (t: number, s: number) => Math.sin(t * 1.1 + s) * 0.5 + Math.sin(t * 0.63 + s * 2.3) * 0.5;

/* ---------- Robots ---------- */
type Bot = ReturnType<typeof rig>;
const bots: Bot[] = [];
function rig(o: any) { return o; }

function Robot({ index }: { index: number }) {
  const kit = useKit();
  const print = useMemo(() => emblemTexture("#ffffff"), []);
  const wear = useHoodie(print);
  const code = useMemo(() => new THREE.MeshBasicMaterial({ map: codeTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const glass = useMemo(() => {
    const g = panel(headShape, { ...VISOR, ru: VISOR.ru * 0.95, rv: VISOR.rv * 0.94 }, 0.0165); g.computeBoundingBox();
    // The code runs in straight lines, whatever the curve of the glass.
    const { min, max } = g.boundingBox!, p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
    return g;
  }, []);
  const r = { root: useRef<any>(null), torso: useRef<any>(null), neck: useRef<any>(null), sL: useRef<any>(null), eL: useRef<any>(null), sR: useRef<any>(null), eR: useRef<any>(null), collar: useRef<any>(null), codeMesh: useRef<any>(null) };
  bots[index] = rig({ ...r, kit, wear, code });
  return (
    <group ref={r.root}>
      <group ref={r.torso}>
        <HoodieBody kit={wear} collar={r.collar} />
        <mesh geometry={kit.hip} material={kit.ceramic} position={[0, -0.76, 0]} castShadow />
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
            <mesh ref={r.codeMesh} geometry={glass} material={code} renderOrder={3} visible={false} />
            {[-1, 1].map((s) => <group key={s} position={[s * 0.445, 0, -0.02]} rotation={[0, 0, Math.PI / 2]}>
              <mesh geometry={kit.disc} material={kit.silver} scale={[0.115, 0.05, 0.115]} /><mesh geometry={kit.disc} material={kit.ceramic} scale={[0.088, 0.075, 0.088]} /></group>)}
          </group>
        </group>
      </group>
    </group>
  );
}

const SHOULDER = { L: V(-0.6, 0.3, 0), R: V(0.6, 0.3, 0) };
function arm(b: Bot, side: "L" | "R", target: THREE.Vector3) {
  const s = b["s" + side].current, e = b["e" + side].current;
  s.quaternion.identity(); e.quaternion.identity();
  reach(s, e, SHOULDER[side], target, side === "L" ? -1 : 1, 1);
  hand(b, side).h.position.set(0, -0.62, 0);
}
/** The hand of an arm: its group, and each finger as [knuckle, joint]. */
function hand(b: Bot, side: "L" | "R") {
  const e = b["e" + side].current as THREE.Group;
  const h = (e.userData.hand ??= e.children.find((c) => c.type === "Group" && Math.abs(c.position.y + 0.62) < 1e-3)) as THREE.Group;
  const joints = (f: THREE.Object3D) => [f, f.children.find((c) => c.type === "Group")!] as const;
  const g = h.children.filter((c) => c.type === "Group");
  return { h, fingers: g.slice(0, 4).map(joints), thumb: joints(g[4].children[0]), thumbRoot: g[4] };
}
function curl(f: readonly [THREE.Object3D, THREE.Object3D], a: number, b: number) { f[0].rotation.x = -a; f[1].rotation.x = -b; }
function face(b: Bot, o: { open?: number; smile?: number; x?: number; y?: number; power?: number }) {
  const u = b.kit.face.uniforms; u.uPower.value = o.power ?? 1; u.uOpen.value = o.open ?? 1; u.uSmile.value = o.smile ?? 0; u.uLook.value.set(o.x ?? 0, o.y ?? 0);
}
const hoods: number[] = [];
function hood(b: Bot, i: number, up: number) {
  b.neck.current.updateMatrix();
  const m = b.neck.current.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.66, 0));
  shapeHood(b.wear.hood, up, m); if (b.collar.current?.morphTargetInfluences) b.collar.current.morphTargetInfluences[0] = up; hoods[i] = up;
}
const blink = (t: number, at: number) => (t > at && t < at + 0.2 ? Math.abs((t - at) / 0.1 - 1) : 1);

/* ---------- Props ---------- */
const CODE = `app.get("/orders", async (req, res) => {
  const id = req.query.id;
  const sql = "SELECT * FROM orders"
    + " WHERE user = '" + id + "'";
  const rows = await db.query(sql);
  res.json(rows);
});

function login(name, password) {
  const user = users.find(name);
  if (!user) return deny();
  if (hash(password) != user.hash) {
    log("failed", name, password);
    return deny();
  }
  const token = sign({ id: user.id });
  return allow(token);
}

export function check(token) {
  const claims = verify(token, KEY);
  if (claims.exp < now()) return null;
  return claims;
}
`.split("\n");
function codeTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 1024;
  const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024);
  g.font = "600 34px Consolas, monospace"; g.textBaseline = "top";
  CODE.forEach((l, i) => {
    const y = i * 42.6;
    if (i === 3) { g.fillStyle = "#c4c4c4"; g.fillRect(40, y - 3, 760, 41); g.fillStyle = "#000"; } else g.fillStyle = i % 5 === 1 ? "#fff" : "#a8a8a8";
    g.fillText(l, 50, y);
  });
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function markTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d")!;
  g.translate(512, 512); g.scale(370, -370); g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 0.045;
  for (const r of fingerprint()) { const p = resample(r.points, 110); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); if (r.pad) { g.beginPath(); g.arc(p[109][0], p[109][1], 0.046, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A 60% keyboard, in key widths. */
const PITCH = 0.062;
type Key = { x: number; z: number; w: number; label: string };
const KEYS: Key[] = ([
  [..."`1234567890-=", ["delete", 2]],
  [["tab", 1.5], ..."QWERTYUIOP[]", ["\\", 1.5]],
  [["caps", 1.75], ..."ASDFGHJKL;'", ["return", 2.25]],
  [["shift", 2.25], ..."ZXCVBNM,./", ["shift", 2.75]],
  [["ctrl", 1.25], ["fn", 1.25], ["alt", 1.25], [" ", 6.25], ["alt", 1.25], ["fn", 1.25], ["menu", 1.25], ["ctrl", 1.25]],
] as (string | [string, number])[][]).flatMap((row, r) => { let at = -7.5; return row.map((k) => { const [label, w] = typeof k === "string" ? [k, 1] : k; at += w; return { x: (at - w / 2) * PITCH, z: (r - 2) * PITCH, w: w * PITCH, label }; }); });
const BOARD = V(-0.75 * PITCH, 0, 0.98), TOP = 0.066, TRAVEL = 0.017;
const DESK = -0.42;
let caplets: THREE.Group[], keyboard: THREE.Group, laptop: THREE.Group, lid: THREE.Mesh, desk: THREE.Mesh, burst: THREE.Mesh;
let lights: Record<string, THREE.Light>; const pools: THREE.SpotLight[] = [];
function build(scene: THREE.Scene) {
  const dark = new THREE.MeshPhysicalMaterial({ color: "#1b1b1b", roughness: 0.42, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const metal = new THREE.MeshStandardMaterial({ color: "#6d6d6d", roughness: 0.32, metalness: 0.95 });
  desk = new THREE.Mesh(new THREE.BoxGeometry(30, 0.06, 12), new THREE.MeshPhysicalMaterial({ color: "#0b0b0b", roughness: 0.36, metalness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
  desk.position.set(0, DESK - 0.03, 6.46); desk.receiveShadow = true;

  keyboard = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(15 * PITCH + 0.05, 0.034, 5 * PITCH + 0.05, 6, 0.014), metal); base.position.y = 0.017; base.castShadow = base.receiveShadow = true;
  const well = new THREE.Mesh(new THREE.PlaneGeometry(15 * PITCH + 0.012, 5 * PITCH + 0.012), new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.8 })); well.rotation.x = -Math.PI / 2; well.position.y = 0.0345; well.receiveShadow = true;
  const caps = new Map<number, THREE.BufferGeometry>(), G = 0.007;
  const cap = (w: number) => { if (!caps.has(w)) { const g = new RoundedBoxGeometry(w - G, 0.03, PITCH - G, 5, 0.008); const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setX(i, q.getX(i) - Math.sign(q.getX(i)) * 0.004); q.setZ(i, q.getZ(i) * 0.9); } g.computeVertexNormals(); caps.set(w, g); } return caps.get(w)!; };
  caplets = KEYS.map((k) => {
    const g = new THREE.Group(); g.position.set(k.x, TOP - 0.015, k.z);
    const m = new THREE.Mesh(cap(k.w), dark); m.castShadow = m.receiveShadow = true; g.add(m);
    if (k.label !== " ") {
      const c = document.createElement("canvas"); c.width = Math.round((k.w / PITCH) * 160); c.height = 160; const q = c.getContext("2d")!; q.fillStyle = "#fff"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = k.label.length > 1 ? "500 40px Arial" : "600 66px Arial"; q.fillText(k.label, c.width / 2, 84);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
      const l = new THREE.Mesh(new THREE.PlaneGeometry(k.w, PITCH), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); l.rotation.x = -Math.PI / 2; l.position.y = 0.0153; g.add(l);
    }
    keyboard.add(g); return g;
  });
  keyboard.add(base, well); keyboard.rotation.y = Math.PI; // faces whoever is typing

  laptop = new THREE.Group();
  const bottom = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.045, 0.95, 5, 0.02), metal); bottom.position.set(0, 0.022, -0.4); bottom.castShadow = true;
  lid = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.95, 0.03, 5, 0.014), new THREE.MeshStandardMaterial({ color: "#3a3a3a", roughness: 0.36, metalness: 0.9 })); lid.castShadow = true;
  const hinge = new THREE.Group(); hinge.position.set(0, 0.04, 0.08); hinge.rotation.x = 0.24; lid.position.y = 0.475;
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: markTexture(), transparent: true, depthWrite: false })); mark.position.set(0, 0.49, 0.0165);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.88), new THREE.MeshBasicMaterial({ color: "#fff" })); screen.rotation.y = Math.PI; screen.position.set(0, 0.475, -0.0165);
  hinge.add(lid, mark, screen); laptop.add(bottom, hinge);

  burst = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: 0 } },
    vertexShader: `varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 v; uniform float uP; void main(){ float r = length(v), a = atan(v.y, v.x); float p = 1.0 - pow(1.0 - uP, 3.0); float s = 0.0;
      for (int i = 0; i < 7; i++) { float f = float(i); float R = p * (0.16 + 0.075 * f); float gap = step(0.18, fract(a / 6.2832 * (2.0 + mod(f, 3.0)) + f * 0.37)); s += gap * exp(-pow((r - R) * 210.0, 2.0)) * (1.0 - f * 0.09); }
      s *= smoothstep(0.02, 0.3, uP); s += 0.35 * exp(-r * 14.0) * exp(-uP * 9.0); gl_FragColor = vec4(vec3(s * pow(1.0 - uP, 1.3) * 1.1), 1.0); }` }));
  burst.renderOrder = 9;

  const spot = (i: number, s = true) => { const l = new THREE.SpotLight("#fff", i, 0, 0.9, 0.8, 1.6); l.castShadow = s; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.2; l.shadow.camera.far = 12; scene.add(l, l.target); return l; };
  lights = { key: spot(10), rimL: spot(10, false), rimR: spot(10, false), fill: new THREE.PointLight("#fff", 0, 0, 1.6) };
  if (FILM === "crew") for (let i = 0; i < 5; i++) { const l = spot(0, false); l.angle = 0.2; l.penumbra = 1; pools.push(l); }
  scene.add(lights.fill, desk, keyboard, laptop, burst);
}
const lamp = V(0, 0, 0);
function light(name: string, at: THREE.Vector3, to: THREE.Vector3, power: number) { const l = lights[name] as THREE.SpotLight; l.position.copy(at).add(lamp); l.intensity = power; if (l.target) { l.target.position.copy(to); l.target.updateMatrixWorld(); } }

/** The dark room each shot reflects. */
function room(gl: THREE.WebGLRenderer, panels: [number, number, number, number, number, number][]) {
  const s = new THREE.Scene(); s.background = new THREE.Color("#060606");
  for (const [x, y, z, w, h, p] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const g = new THREE.PMREMGenerator(gl); const t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}
let rooms: THREE.Texture[];

/* ---------- Shots ---------- */
type Lens = { from: THREE.Vector3; at: THREE.Vector3; fov: number; blur: number; exposure: number; shift?: [number, number]; ambient?: number };
/* Touch typing. Every key belongs to one finger, which travels to it, pushes it down and goes home. */
const TEXT = "check their work. then verify it";
/** Which finger types what: 0 is the index finger, 3 the little finger. The robot's left hand is on the +x side, rig "R". */
const LEFT = ["rfvtgb", "edc", "wsx", "qaz"], RIGHT = ["yhnujm", "ik,", "ol.", "p;/'"];
const HOME = { R: ["F", "D", "S", "A"], L: ["J", "K", "L", ";"] } as const;
const keyIndex = (label: string) => KEYS.findIndex((k) => k.label === label.toUpperCase());
/** The middle of a key's top, in the room. */
const keyAt = (i: number) => V(BOARD.x - KEYS[i].x, DESK + TOP, BOARD.z - KEYS[i].z);
const SPACE = KEYS.findIndex((k) => k.label === " ");
type Stroke = { t: number; key: number; side: "L" | "R"; finger: number };
const strokes: Stroke[] = []; {
  let t = -0.22, before = "";
  for (const [n, c] of [...TEXT].entries()) {
    const l = LEFT.findIndex((f) => f.includes(c)), side = c === " " ? "L" : l >= 0 ? "R" : "L", finger = c === " " ? 4 : l >= 0 ? l : RIGHT.findIndex((f) => f.includes(c));
    const who = side + finger; t += (who === before ? 0.19 : 0.118) + 0.035 * hash(n * 3.7) + (c === " " ? 0.02 : 0) + (before === "L2" && c === " " ? 0.05 : 0); before = who;
    strokes.push({ t, key: c === " " ? SPACE : keyIndex(c), side, finger });
  }
}
type Frame = [number, THREE.Vector3];
const REST = 0.003;
const at = (p: THREE.Vector3, up: number) => p.clone().setY(p.y + up);
/** Where a finger's tip is at rest. Thumbs wait over the space bar. */
const homeOf = (side: "L" | "R", f: number) => { if (f < 4) return keyAt(keyIndex(HOME[side][f])); const p = keyAt(SPACE); p.z -= 0.016; p.x = BOARD.x + 0.75 * PITCH + (side === "R" ? 1 : -1) * 0.85 * PITCH; return p; };
const paths = new Map<string, Frame[]>();
for (const side of ["L", "R"] as const) for (let f = 0; f < 5; f++) {
  const home = homeOf(side, f), mine = strokes.filter((s) => s.side === side && s.finger === f), out: Frame[] = [[-9, at(home, REST)]];
  mine.forEach((s, i) => {
    const key = f === 4 ? home : keyAt(s.key), next = mine[i + 1]?.t ?? 99, far = key.distanceTo(home), lead = 0.1 + far * 0.5;
    if (out[out.length - 1][0] < s.t - lead - 0.02) out.push([s.t - lead, at(home, REST)]);
    out.push([s.t - 0.04, at(key, 0.02 + far * 0.08)], [s.t, at(key, -TRAVEL)], [s.t + 0.035, at(key, -TRAVEL)], [s.t + 0.085, at(key, 0.012)]);
    if (next - s.t > 0.36) out.push([s.t + 0.2 + far * 0.4, at(home, REST)]);
  });
  paths.set(side + f, out);
}
function tip(side: "L" | "R", f: number, t: number) {
  const p = paths.get(side + f)!; let i = 0; while (i < p.length - 1 && p[i + 1][0] <= t) i++;
  return i === p.length - 1 ? p[i][1].clone() : p[i][1].clone().lerp(p[i + 1][1], span(t, p[i][0], p[i + 1][0]));
}
const DOWN = V(0, -1, 0);
/** An arm that ends at the wrist, with the hand turned freely on it. Both given in the room. */
function wristArm(b: Bot, side: "L" | "R", palm: THREE.Vector3, turn: THREE.Quaternion, size: number, pole: THREE.Vector3) {
  const s = b["s" + side].current, e = b["e" + side].current, torso = b.torso.current; torso.updateWorldMatrix(true, false);
  const inv = torso.matrixWorld.clone().invert(), spin = new THREE.Quaternion().setFromRotationMatrix(inv).multiply(turn);
  const back = V(0, 0.078 * size, 0).applyQuaternion(spin), to = palm.clone().applyMatrix4(inv).add(back).sub(SHOULDER[side]);
  const U = 0.56, L = 0.525, d = Math.min(U + L - 0.005, to.length()); to.normalize();
  const out = pole.clone().addScaledVector(to, -pole.dot(to)).normalize(), c = (U * U + d * d - L * L) / (2 * U * d);
  const elbow = to.clone().multiplyScalar(U * c).addScaledVector(out, U * Math.sqrt(1 - c * c)), lower = to.clone().multiplyScalar(d).sub(elbow).normalize();
  const qa = new THREE.Quaternion().setFromUnitVectors(DOWN, elbow.clone().normalize()), qb = new THREE.Quaternion().setFromUnitVectors(DOWN, lower.applyQuaternion(qa.clone().invert()));
  s.quaternion.copy(qa); e.quaternion.copy(qb);
  const h = hand(b, side).h; h.quaternion.copy(qa.multiply(qb).invert().multiply(spin)); h.position.set(0, -L, 0).add(V(0, -0.078 * size, 0).applyQuaternion(h.quaternion)); h.updateWorldMatrix(true, false);
}
/** Bends one finger so that its tip is at a point in the room. */
function point(f: readonly [THREE.Object3D, THREE.Object3D], target: THREE.Vector3) {
  const k = f[0].scale.x, a = 0.072 * k, b = 0.0645 * k, v = f[0].parent!.worldToLocal(target.clone()).sub(f[0].position);
  const r = Math.hypot(v.x, v.y), d = Math.min(a + b - 1e-4, Math.max(0.03, Math.hypot(r, v.z)));
  const first = Math.atan2(v.z, r) - Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d))), second = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  f[0].rotation.set(-first, 0, Math.atan2(v.x, -v.y), "ZXY"); f[1].rotation.set(-second, 0, 0);
  f[0].updateWorldMatrix(true, true);
  miss.push(f[1].localToWorld(V(0, -0.0645, 0)).distanceTo(target));
}
/** How far each fingertip is from where it should be. Checked in tests. */
let miss: number[] = [];
const m4 = new THREE.Matrix4();

function typing(t: number): Lens {
  const b = bots[0]; miss = [];
  b.root.current.position.set(0, 0, TUNE.z); b.root.current.rotation.set(0, 0, 0);
  b.torso.current.rotation.set(TUNE.lean, 0.012 * drift(t, 2), 0);
  b.neck.current.rotation.set(0.36, 0.06 * drift(t, 1), 0);
  keyboard.position.set(BOARD.x, DESK, BOARD.z); b.wear.print.color.setScalar(0.5);
  const size = TUNE.size;
  for (const [side, s] of [["L", -1], ["R", 1]] as const) {
    const tips = [0, 1, 2, 3, 4].map((f) => tip(side, f, t)), homes = [0, 1, 2, 3].map((f) => homeOf(side, f));
    // The palm follows its fingers a little, and gives with each stroke.
    const go = V(0, 0, 0); homes.forEach((p, i) => go.add(tips[i].clone().sub(p).multiplyScalar(0.25)));
    // Fingers with nothing to do drift along with the hand.
    [...homes, homeOf(side, 4)].forEach((p, i) => { const idle = 1 - clamp(tips[i].distanceTo(at(p, REST)) / 0.015); tips[i].add(V(go.x * 1.6, Math.hypot(go.x, go.z) * 0.5, go.z * 1.6).multiplyScalar(idle)); });
    const mid = V(0, 0, 0); homes.forEach((p) => mid.addScaledVector(p, 0.25));
    const palm = mid.add(V(go.x * 1.6 + s * TUNE.out, TUNE.up + go.y * 0.5 + 0.004 * drift(t * 2, s), go.z * 1.6 - TUNE.back));
    const yaw = -s * (TUNE.yaw + go.x * s * 0.6), fwd = V(Math.sin(yaw) * Math.cos(TUNE.pitch), -Math.sin(TUNE.pitch), Math.cos(yaw) * Math.cos(TUNE.pitch));
    const X = V(0, 1, 0).cross(fwd).normalize(), Y = fwd.clone().negate(), Z = X.clone().cross(Y);
    const turn = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, Z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -s * TUNE.roll));
    const { h, fingers, thumb } = hand(b, side); h.scale.set(size, size, -size);
    // If a key is further than a finger can stretch, the whole hand goes along.
    for (let n = 0; n < 12; n++) {
      wristArm(b, side, palm, turn, size, V(s * TUNE.px, TUNE.py, TUNE.pz));
      const pull = V(0, 0, 0);
      [0, 1, 2, 3].forEach((f) => { const k = fingers[side === "R" ? f : 3 - f][0], at = h.localToWorld(k.position.clone()), way = tips[f].clone().sub(at), over = way.length() - 0.1365 * k.scale.x * size * 0.965; if (over > 0) { const flat = way.length() / Math.hypot(way.x, way.z); pull.add(way.setY(0).normalize().multiplyScalar(over * Math.min(flat, 3))); } });
      if (pull.length() < 1e-5) break; palm.add(pull);
    }
    // Fingers are stored left to right. The index finger is the one next to the thumb.
    for (let f = 0; f < 4; f++) point(fingers[side === "R" ? f : 3 - f], tips[f]);
    point(thumb, tips[4]);
  }
  (window as any).miss = miss;
  face(b, { y: -0.12, x: 0.05 * drift(t, 3) }); hood(b, 0, 1);
  // A key is as low as the fingertip pushing it.
  caplets.forEach((g, i) => { g.position.y = TOP - 0.015; }); for (const s of strokes) if (t > s.t - 0.045 && t < s.t + 0.09) caplets[s.key].position.y = TOP - 0.015 - Math.max(0, DESK + TOP - tip(s.side, s.finger, t).y);
  const f = 1 + 0.03 * Math.sin(t * 9) * Math.sin(t * 3.1);
  const g = TUNE.lamp; light("key", V(g[1], g[2], g[3]), V(0, -0.3, 0.8), g[0] * f); light("rimL", V(-3, 1.8, -0.6), V(0, -0.2, 0.8), g[4]); light("rimR", V(2.8, 1.6, -0.4), V(0, -0.2, 0.8), g[5]); light("fill", V(0, 0.6, 2), V(0, 0, 0), g[6]);
  const p = t / 3, L = TUNE.cam;
  return { from: V(mix(L[0], L[1], p), mix(L[2], L[3], p), L[4]), at: V(L[5], L[6], L[7]), fov: L[8], blur: TUNE.blur, exposure: 1, shift: TUNE.shift, ambient: g[7] };
}
function visor(t: number): Lens {
  const b = bots[0];
  b.root.current.position.set(0, 0, 0); b.root.current.rotation.set(0, 0, 0); b.torso.current.rotation.set(0.04, 0, 0);
  const jolt = span(t, 1.5, 1.6) * (1 - span(t, 1.7, 2.2));
  b.neck.current.rotation.set(0.06 + 0.06 * jolt, 0.16 + 0.05 * drift(t, 0), 0.02 - 0.05 * span(t, 1.6, 2.4));
  arm(b, "L", V(-0.5, -0.6, 0.5)); arm(b, "R", V(0.5, -0.6, 0.5));
  const bad = t > 1.45 && t < 2.15 ? (hash(Math.floor(t * 22)) > 0.45 ? 1 : 0) : 0;
  face(b, { x: 0.13 * Math.sin(t * 2.6), y: -0.05, open: Math.min(blink(t, 0.7), mix(1, 0.55, span(t, 1.6, 2))), power: 0.5 }); hood(b, 0, 1);
  b.codeMesh.current.visible = true; const m = b.code.map!;
  // Mirrored, as a reflection is. It stops on the line that is broken.
  const roll = 0.62 * (1 - span(t, -1.2, 1.5)) - 0.0;
  m.repeat.set(-0.9, 0.46); m.offset.set(0.88 + bad * 0.03 * (hash(Math.floor(t * 30)) - 0.5), 0.538 - roll); b.code.color.setScalar(0.62 + bad * 0.7);
  light("key", V(-0.7, 1.1, 2.6), V(0, 1.05, 0), 9 * (1 + bad * 0.7 - 0.1 * Math.abs(Math.sin(t * 7)))); light("rimL", V(-2.6, 2.2, -1.6), V(0, 1, 0), 46); light("rimR", V(2.6, 1.6, -1.4), V(0, 1, 0), 40); light("fill", V(0, 0.4, 2), V(0, 0, 0), 0.3);
  const p = t / 3;
  return { from: V(mix(0.95, 0.7, p), 1.12, mix(2.7, 2.35, p)), at: V(0.0, 1.05, 0.25), fov: 26, blur: 0.022, exposure: 1.05 };
}
function together(t: number): Lens {
  const [a, b] = bots; const won = span(t, 1.75, 2.1);
  a.root.current.position.set(-0.74, 0.02, -0.12); a.root.current.rotation.set(0, 0.3, 0); a.torso.current.rotation.set(0.2, 0, -0.03);
  b.root.current.position.set(0.74, 0.06, -0.12); b.root.current.rotation.set(0, -0.34, 0); b.torso.current.rotation.set(0.24, 0, 0.04);
  a.neck.current.rotation.set(0.2 - 0.16 * won + 0.03 * drift(t, 1), mix(0.05, 0.42, won), 0.04); b.neck.current.rotation.set(0.24 - 0.16 * won + 0.05 * Math.sin(t * 5) * won, mix(-0.05, -0.36, won), -0.05);
  laptop.position.set(0, DESK, 1.12);
  const tap = 0.022 * Math.sin(t * 8) * span(t, 0.9, 1.1) * (1 - won), up = span(t, 0.1, 0.85), size = 1.25;
  const hold = (q: Bot, side: "L" | "R", palm: THREE.Vector3, fwd: THREE.Vector3, bend: (f: number) => [number, number]) => {
    const s = side === "L" ? -1 : 1, X = V(0, 1, 0).cross(fwd.normalize()).normalize(), Y = fwd.clone().negate(), { h, fingers, thumb } = hand(q, side); h.scale.set(size, size, -size);
    q.root.current.updateWorldMatrix(true, true); wristArm(q, side, palm, new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, X.clone().cross(Y))), size, V(s, -0.6, -0.2));
    fingers.forEach((f, i) => { f[0].rotation.set(0, 0, f[0].rotation.z, "ZXY"); curl(f, ...bend(side === "R" ? i : 3 - i)); }); curl(thumb, 0.3, 0.4);
  };
  const type = (i: number) => (f: number): [number, number] => { const d = Math.max(0, Math.sin(t * 13 + f * 2.1 + i * 1.3)) * (1 - won); return [0.45 + 0.25 * d, 0.7 + 0.1 * d]; };
  hold(a, "L", V(-0.6, DESK + 0.17, 0.78), V(0.25, -0.1, 1), type(0)); hold(a, "R", V(-0.22, DESK + 0.17, 0.8), V(-0.1, -0.1, 1), type(1)); hold(b, "L", V(0.44, DESK + 0.15, 0.78), V(0.1, -0.1, 1), () => [0.35, 0.5]);
  const palm = V(mix(0.98, 0.6, up), mix(-0.1, 0.68, up) + tap, mix(0.8, 1.12, up)), aim = V(0.02, 0.42, 1.34).sub(palm).normalize();
  hold(b, "R", palm, aim, (f) => (f === 0 ? [0.02, 0.06] : [1.35, 1.55]));
  face(a, { x: 0.1 * (1 - won), y: -0.13 * (1 - won), smile: won, open: blink(t, 0.9) }); face(b, { x: -0.1 * (1 - won), y: -0.13 * (1 - won), smile: won, open: blink(t, 1.3) });
  hood(a, 0, 1); hood(b, 1, 0);
  const g = 1 + 0.9 * span(t, 1.65, 1.8) * (1 - 0.6 * span(t, 1.9, 2.8));
  light("key", V(0, 0.12, 1.12), V(0, 0.8, 0), 3 * g); light("rimL", V(-3.4, 2.6, -2), V(-0.7, 0.6, 0), 34); light("rimR", V(3.4, 2.6, -2), V(0.7, 0.6, 0), 30); light("fill", V(0.4, 1.2, 4.4), V(0, 0, 0), 1.4);
  const p = t / 3;
  return { from: V(mix(-0.5, 0.35, p), mix(0.72, 0.8, p), mix(5.7, 5.1, p)), at: V(0, 0.4, 0.3), fov: 30, blur: 0.03, exposure: 1.05, shift: [0.13, 0.02] };
}
const HIT = 1.05;
function bump(t: number): Lens {
  const [a, b] = bots; const go = span(t, 0.1, HIT) ** 1.6; const after = clamp((t - HIT) / 1.2); const kick = t > HIT ? Math.exp(-(t - HIT) * 6) * Math.sin((t - HIT) * 22) : 0;
  const joy = span(t, 0.7, 1.15);
  a.root.current.position.set(-TUNE.apart, 0, 0); a.root.current.rotation.set(0, 0.95, 0); b.root.current.position.set(TUNE.apart, 0, 0); b.root.current.rotation.set(0, -0.95, 0);
  a.torso.current.rotation.set(0.05 + 0.08 * go, 0, 0); b.torso.current.rotation.set(0.05 + 0.08 * go, 0, 0);
  a.neck.current.rotation.set(0.05, 0.12, 0.06 * joy); b.neck.current.rotation.set(0.05, -0.12, -0.06 * joy);
  for (const [q, near, far, s] of [[a, "L", "R", -1], [b, "R", "L", 1]] as const) {
    q.root.current.updateWorldMatrix(true, true);
    // Knuckles meet in the middle: a closed fist, thumb folded over the fingers.
    const size = TUNE.fist, n = hand(q, near), rs = near === "L" ? -1 : 1, fwd = V(-s, 0.05 * (1 - go), mix(0.5, 0, go)).normalize();
    const X = V(0, 1, 0).cross(fwd).normalize(), Y = fwd.clone().negate(), turn = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, X.clone().cross(Y))).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rs * TUNE.fistRoll));
    n.h.scale.set(size, size, -size);
    wristArm(q, near, V(s * (mix(0.66, 0.1 * size + TUNE.gap, go) + 0.035 * Math.abs(kick)), mix(-0.12, 0.24, go) + 0.008 * kick, 0.72), turn, size, V(rs, TUNE.fistPole, 0.1));
    n.fingers.forEach((f) => { f[0].rotation.set(0, 0, f[0].rotation.z * 0.5, "ZXY"); curl(f, 1.62, TUNE.tuck); });
    const th = TUNE.thumb; point(n.thumb, n.h.localToWorld(V(-rs * th[0], th[1], th[2]))); 
    arm(q, far, V(far === "L" ? -0.66 : 0.66, -0.86, 0.02));
    hand(q, far).h.scale.set(1.25, 1.25, 1.25);
  }
  face(a, { x: 0.1, smile: joy }); face(b, { x: -0.1, smile: joy }); hood(a, 0, 1); hood(b, 1, 0);
  burst.visible = t > HIT && after < 1; burst.position.set(0, 0.24, 0.8); (burst.material as any).uniforms.uP.value = after;
  const flash = t > HIT ? Math.exp(-(t - HIT) * 4) : 0;
  light("key", V(0, 2.6, 3), V(0, 0.2, 0.6), 9); light("rimL", V(-3.2, 2.4, -2.4), V(0, 0.4, 0.4), 32); light("rimR", V(3.2, 2.4, -2.4), V(0, 0.4, 0.4), 32); light("fill", V(0, 0.3, 1.9), V(0, 0, 0), 0.2 + 1.6 * flash);
  const p = t / 3;
  return { from: V(mix(-0.25, 0.12, p), mix(0.42, 0.36, p), mix(4.5, 4.0, span(p, 0, 1))), at: V(0, mix(0.34, 0.4, p), 0.8), fov: 36, blur: 0.034, exposure: 1.1, shift: [0.05, 0.03] };
}
/** One robot in the dark. Lights come up on the others, who were there all along. */
const CREW = [[0, 0, 0], [-1.78, -0.02, -0.6], [1.78, 0.03, -0.6], [-3.5, 0.04, -1.4], [3.5, -0.03, -1.4]];
const FOUND = [0, 1.7, 2.5, 3.3, 3.9];
function rest(b: Bot, side: "L" | "R", sway: number) { arm(b, side, V((side === "L" ? -1 : 1) * (0.7 + sway), -0.86, 0.12)); hand(b, side).h.scale.set(1.25, 1.25, 1.25); }
function crew(t: number): Lens {
  const wave = (i: number) => span(t, 4.6 + i * 0.22, 5.2 + i * 0.22) * (1 - span(t, 7.6, 8.2));
  bots.forEach((b, i) => {
    const [x, y, z] = CREW[i], on = i ? span(t, FOUND[i], FOUND[i] + 0.5) : 1, s = Math.sign(x), w = i === 0 ? span(t, 5.4, 6) * (1 - span(t, 7.8, 8.4)) : wave(i);
    b.root.current.position.set(x, y + 0.025 * drift(t, i * 1.7), z); b.root.current.rotation.set(0, -s * 0.34, 0); b.torso.current.rotation.set(0.02, 0, 0.02 * drift(t, i));
    // The first looks for company: one side, the other, then finds them.
    const look = i ? -s * 0.3 * (1 - span(t, 4.4, 5)) : -0.6 * span(t, 0.5, 1) * (1 - span(t, 1.2, 1.7)) - 0.62 * span(t, 1.8, 2.1) * (1 - span(t, 2.4, 2.7)) + 0.62 * span(t, 2.6, 2.9) * (1 - span(t, 3.9, 4.4));
    b.neck.current.rotation.set(i ? 0.02 : 0.2 * (1 - span(t, 1.4, 1.9)), look, 0.05 * w * (i % 2 ? 1 : -1));
    rest(b, "L", 0.02 * drift(t, i)); rest(b, "R", 0.02 * drift(t, i + 3));
    if (w > 0) { const side = i % 2 ? "L" : "R", q = side === "L" ? -1 : 1, sw = Math.sin(t * 8.5 + i) * 0.13; const to = V(q * (0.8 + sw), 1.28, 0.3); arm(b, side, V(q * 0.7, -0.86, 0.12).lerp(to, w)); const h = hand(b, side); h.fingers.forEach((f) => curl(f, 0.06, 0.08)); }
    face(b, { smile: i ? span(t, 4.4, 4.8) : span(t, 4.2, 4.6), open: blink(t, 1.45 + i * 0.7), power: i ? on : 1, x: look * 0.12 });
    hood(b, i, i === 0 ? 1 - span(t, 4.0, 5.0) : i === 3 ? 1 : 0);
    b.wear.print.color.setScalar(0.75 * (i ? on : 1));
    const l = pools[i]; l.position.set(x * 1.05, 4.6, z + 1.5).add(V(lamp.x, 0, lamp.y)); l.target.position.set(x, 0, z); l.target.updateMatrixWorld(); l.intensity = mix(46, 24, span(t, 3.6, 5)) * (i ? on * (1 + 0.5 * Math.exp(-Math.max(0, t - FOUND[i] - 0.25) * 4)) : 1);
  });
  const all = span(t, 1.7, 4.4);
  light("key", V(0, 1.4, 6), V(0, 0.3, 0), 0.1 + 9 * all); light("rimL", V(-6, 3, -4), V(0, 0.4, -0.6), 95 * all); light("rimR", V(6, 3, -4), V(0, 0.4, -0.6), 95 * all); (lights.fill as THREE.PointLight).distance = 2.3; light("fill", V(0, 0.15, 1.5), V(0, 0, 0), 0.7);
  const p = span(t, 0.4, 5.2);
  return { from: V(mix(0.3, -0.1, t / 9), mix(0.62, 0.55, p), mix(6.2, 12, p)), at: V(0, mix(0.38, 0.1, p), -0.4), fov: 30, blur: 0.03, exposure: 1.05, shift: [mix(0.04, 0.105, p), mix(0.03, 0.09, p)], ambient: mix(0.008, 0.45, all) };
}
/** Three of them, arms up. */
function cheer(t: number): Lens {
  const go = span(t, 0.35, 0.85);
  [0, 1, 2].forEach((i) => {
    const b = bots[i], s = [0, -1, 1][i], hop = go * Math.abs(Math.sin((t - 0.35) * 5.2 + i * 0.35)) * 0.2 * (1 - 0.6 * span(t, 1.8, 2.9));
    b.root.current.position.set(s * 1.9, hop + (i ? -0.04 : 0.1), i ? -0.35 : 0); b.root.current.rotation.set(0, -s * 0.3, 0); b.torso.current.rotation.set(-0.05 * go, 0, 0);
    b.neck.current.rotation.set(-0.16 * go, 0.1 * drift(t * 2, i), 0.06 * Math.sin(t * 5 + i) * go);
    for (const [side, q] of [["L", -1], ["R", 1]] as const) { arm(b, side, V(q * 0.7, -0.86, 0.12).lerp(V(q * (0.78 + 0.05 * Math.sin(t * 9 + i)), 1.32, 0.3), go)); const n = hand(b, side); n.h.scale.set(1.25, 1.25, 1.25); n.fingers.forEach((f) => curl(f, mix(0.3, 1.5, go), mix(0.3, 1.7, go))); curl(n.thumb, mix(0.3, 1.1, go), mix(0.3, 1.2, go)); }
    face(b, { smile: span(t, 0.2, 0.5), power: 1 }); hood(b, i, i === 1 ? 1 : 0); b.wear.print.color.setScalar(0.7);
  });
  light("key", V(0, 3.4, 5), V(0, 0.4, 0), 24); light("rimL", V(-4.5, 3, -3), V(0, 0.5, 0), 60); light("rimR", V(4.5, 3, -3), V(0, 0.5, 0), 60); light("fill", V(0, 0, 4), V(0, 0, 0), 0.6);
  const p = t / 3;
  return { from: V(mix(-0.4, 0.3, p), 0.1, mix(8.4, 7.8, p)), at: V(0, 0.42, 0), fov: 32, blur: 0.03, exposure: 1.05, shift: [0.04, 0], ambient: 0.8 };
}
const FILM = new URLSearchParams(location.search).get("film") ?? "practised";
const REELS: Record<string, { shots: ((t: number) => Lens)[]; length: number; room: number }> = { practised: { shots: [typing, visor, together, bump], length: 3, room: 0 }, crew: { shots: [crew], length: 9, room: 3 }, cheer: { shots: [cheer], length: 3, room: 3 } };
const TUNE: any = { tuck: 2.0, fist: 1.4, fistRoll: -0.7, fistPole: -0.5, thumb: [-0.005, -0.085, 0.07], z: 0, lean: 0.1, size: 1.25, out: 0.012, up: 0.105, back: 0.185, yaw: 0.16, pitch: 0.02, roll: 0.1, px: 1, py: -0.75, pz: -0.25, lamp: [3, 1.3, 0.75, 2.0, 9, 7, 0.1, 0.55], cam: [-0.72, -0.5, 0.27, 0.33, 2.0, -0.02, -0.265, 0.9, 32], blur: 0.014, shift: [0, 0], gap: -0.026, apart: 0.806, finger: 0 };
Object.assign(TUNE, JSON.parse(new URLSearchParams(location.search).get("tune") ?? "{}")); (window as any).TUNE = TUNE;

function stageOther(time: number): Lens & { n: number; dip: number } {
  const reel = REELS[FILM], t = Math.min(time, reel.length - 1e-4);
  bots.forEach((b, i) => { b.root.current.visible = FILM === "crew" || i < 3; b.codeMesh.current.visible = false; }); keyboard.visible = laptop.visible = burst.visible = desk.visible = false; pools.forEach((l) => (l.intensity = 0));
  const lens = reel.shots[0](t);
  return { ...lens, n: reel.room, dip: Math.min(span(t, -0.02, 0.35), 1 - span(t, reel.length - 0.4, reel.length - 0.03)) };
}
function stageShot(time: number): Lens & { n: number; dip: number } {
  if (FILM !== "practised") return stageOther(time);
  const n = Math.min(3, Math.floor(time / SHOT)), t = time - n * SHOT;
  bots[0].wear.print.color.setScalar(0.7); bots[1].wear.print.color.setScalar(0.7); bots[1].root.current.visible = n >= 2; keyboard.visible = n === 0; laptop.visible = n === 2; desk.visible = n !== 1 && n !== 3; burst.visible = false; bots[0].codeMesh.current.visible = false;
  const lens = REELS.practised.shots[n](t);
  return { ...lens, n, dip: Math.min(clamp((t + 0.02) / 0.2), clamp((SHOT - t) / 0.16)) };
}

/* ---------- Camera: many samples per frame give soft focus, motion blur and clean edges ---------- */
function cinema(gl: THREE.WebGLRenderer, scene: THREE.Scene, W: number, H: number) {
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 40);
  const opt = { type: THREE.FloatType, magFilter: THREE.LinearFilter } as const;
  const one = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const sum = new THREE.WebGLRenderTarget(W, H, { ...opt, minFilter: THREE.LinearFilter, depthBuffer: false });
  const glow = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); const flat = new THREE.Scene(); flat.add(quad); const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const vs = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const add = new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 } }, vertexShader: vs, fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(12.0)) * k, 1.0); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture } }, vertexShader: vs, fragmentShader: `varying vec2 v; uniform sampler2D t; void main(){ vec3 c = texture2D(t, v).rgb; gl_FragColor = vec4(max(c - 0.7, 0.0), 1.0); }`, depthTest: false });
  const grade = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, g: { value: glow.texture }, e: { value: 1 }, dip: { value: 1 }, seed: { value: 0 } }, vertexShader: vs, depthTest: false, toneMapped: false,
    fragmentShader: `varying vec2 v; uniform sampler2D t, g; uniform float e, dip, seed;
      float r(vec2 p){ p = fract(p * vec2(0.1031, 0.1030) + seed); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      void main(){ vec3 c = texture2D(t, v).rgb; vec3 b = vec3(0.0); for (float l = 2.0; l < 7.0; l++) { vec2 o = exp2(l) / vec2(textureSize(g, 0)); for (float x = -2.0; x < 2.5; x++) for (float z = -2.0; z < 2.5; z++) b += textureLod(g, v + o * vec2(x, z) * 0.7, l).rgb * (3.0 - abs(x)) * (3.0 - abs(z)) / 81.0; } c += b * 0.1;
        float y = dot(c, vec3(0.2126, 0.7152, 0.0722)) * e * dip; y = (y * (2.51 * y + 0.03)) / (y * (2.43 * y + 0.59) + 0.14); y = pow(clamp(y, 0.0, 1.0), 1.0 / 2.2);
        vec2 q = v - 0.5; y *= 1.0 - 0.55 * dot(q, q) * 1.6; y += (r(gl_FragCoord.xy) - 0.5) * 0.022; gl_FragColor = vec4(vec3(y), 1.0); }` });
  const blit = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => { quad.material = m; gl.setRenderTarget(to); gl.render(flat, ortho); };
  const right = V(0, 0, 0), up = V(0, 0, 0), dir = V(0, 0, 0);
  gl.autoClear = false;
  return (time: number, samples: number) => {
    gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear();
    const cut = FILM === "practised" ? SHOT : REELS[FILM].length, inShot = Math.floor(time / cut); let last: any;
    for (let i = 0; i < samples; i++) {
      // Shutter open for half the frame, and never across a cut.
      const tt = Math.min(time + (i / samples) * 0.5 / FPS, (inShot + 1) * cut - 1e-4);
      const la = i * 2.39996 + 1, lr = Math.sqrt((i + 0.5) / samples) * 0.42; lamp.set(Math.cos(la) * lr, Math.sin(la) * lr, 0);
      const l = last = stageShot(tt); scene.environment = rooms[l.n]; scene.environmentIntensity = l.ambient ?? 1;
      camera.fov = l.fov; camera.position.copy(l.from); camera.up.set(0, 1, 0); camera.lookAt(l.at); camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / samples) * l.blur;
      camera.position.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); camera.lookAt(l.at);
      const [sx, sy] = l.shift ?? [0, 0]; camera.setViewOffset(W, H, ((i * 0.7548) % 1) - 0.5 + sx * W, ((i * 0.5698) % 1) - 0.5 + sy * H, W, H); camera.updateProjectionMatrix();
      gl.setRenderTarget(one); gl.setClearColor(0x020202, 1); gl.clear(); gl.render(scene, camera);
      add.uniforms.k.value = 1 / samples; blit(add, sum);
    }
    blit(bright, glow); grade.uniforms.e.value = last.exposure * 1.05; grade.uniforms.dip.value = last.dip; grade.uniforms.seed.value = (time * 7.13) % 1; blit(grade, null);
  };
}

const W = +(new URLSearchParams(location.search).get("w") ?? 1920), H = Math.round((W * 9) / 16);
document.body.style.cssText = "margin:0;background:#000";
const el = document.createElement("div"); el.style.cssText = `width:${W}px;height:${H}px`; document.body.append(el);
flushSync(() => createRoot(el).render(
  <Canvas frameloop="never" dpr={1} shadows={{ type: THREE.PCFShadowMap }} gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }} onCreated={({ gl, scene }) => {
    build(scene); for (const b of bots) { b.kit.glass.onBeforeCompile = (q: any) => { q.fragmentShader = q.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect = vec3(0.0);\n#endif"); }; b.kit.glass.needsUpdate = true; } for (const b of bots) b.root.current.traverse((o: any) => { if (o.userData.under) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
    rooms = [ room(gl, [[0, 1.2, 4, 3.4, 2, 3.2], [-5, 3, -2, 2, 5, 2.4], [5, 2, -3, 1.4, 5, 1.4]]), room(gl, [[-1.6, 0.4, 4, 1.6, 1, 0.8], [-5, 2, -2.5, 1.6, 6, 5], [5, 2, -2.5, 1.4, 6, 4]]), room(gl, [[0, -1.4, 3, 3, 1.4, 2.6], [-5, 3, -3, 2, 5, 4], [5, 3, -3, 2, 5, 4]]), room(gl, [[0, 5, 2, 5, 2, 3.4], [-5, 2, -3, 2, 6, 4], [5, 2, -3, 2, 6, 4], [0, 1, 6, 6, 1, 0.5]]) ];
    const shoot = cinema(gl, scene, W, H); (window as any).pose = stageShot;
    Object.assign(window, { frame: async (t: number, n: number) => { shoot(t, n); const blob: Blob = await new Promise((r) => gl.domElement.toBlob((x) => r(x!), "image/jpeg", 0.96)); await fetch("/frame", { method: "POST", body: blob }); }, ready: true });
  }}>{Array.from({ length: { crew: 5, cheer: 3 }[FILM] ?? 2 }, (_, i) => <Robot key={i} index={i} />)}</Canvas>));
