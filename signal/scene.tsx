// @ts-nocheck: a film, bundled by build.mjs. It is no part of the website.
/**
 * The signal film: a storm, a city that goes dark, the DSCS fingerprint on the clouds, and who answers it.
 * `build.mjs` runs this in Chrome and asks for one frame at a time. Everything is a function of time.
 * When things happen is in `beats.json`, which the sound uses too; cameras and poses are in `SHOTS`.
 * The last step of `cinema` turns every pixel grey, so the film is black and white whatever the lights are.
 */
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useKit, emblemTexture } from "@/three/Byte";
import { HoodieBody, useHoodie } from "@/three/Hoodie";
import { LETTERS, PAD, STROKE, fingerprint, resample } from "@/lib/mark";
import { INK } from "@/three/print";
import B from "./beats.json";

const W = 1080, H = 1920, FPS = 30;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const out3 = (t: number, a: number, b: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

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

/* ---------- Who looks out of the visor, for half a second ---------- */
/** The photo is a still: cropped, in black and white, and shown as an old screen would. The face itself is not changed. */
const someone = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { pane: { value: new THREE.Vector3() }, photo: { value: null as THREE.Texture | null }, line: { value: 0 }, wide: { value: 0 }, snow: { value: 0 }, eyes: { value: 0 }, full: { value: 0 }, gone: { value: 0 }, t: { value: 0 } },
  // The picture is placed by where the glass really is, seen from the front, so the face keeps its proportions.
  vertexShader: `varying vec2 v, flat_; uniform vec3 pane; void main(){ v = uv; flat_ = (position.xy - vec2(0.0, pane.x)) / pane.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 v, flat_; uniform sampler2D photo; uniform float line, wide, snow, eyes, full, gone, t;
    float chance(vec2 n){ return fract(sin(dot(n, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 p = flat_, e = abs(v * 2.0 - 1.0); float row = floor(v.y * 24.0), tick = floor(t * 24.0);
      // Strips: each slides away sideways, and then it is not there any more.
      float slip = (chance(vec2(row, 3.0)) - 0.5) * gone * 1.5, there = step(gone, 0.15 + 0.85 * chance(vec2(row, 9.0)));
      vec2 q = vec2(p.x - slip, p.y) / 0.97; float pic = texture2D(photo, q * 0.5 + 0.5).r * step(abs(q.x), 1.0) * smoothstep(1.0, 0.6, length(q * vec2(1.08, 0.72)));
      float band = exp(-pow((p.y - 0.07) / 0.15, 2.0)), grain = chance(floor(v * vec2(190.0, 120.0)) + tick * 1.7), roll = 0.5 + 0.5 * sin(v.y * 9.0 - t * 31.0);
      float l = pic * (full * 2.1 + eyes * band * 1.5 * (0.55 + 0.45 * chance(vec2(tick, 4.0)))) * there;
      l += snow * (0.05 + 0.5 * grain * grain * grain * (0.35 + 0.65 * roll)); l *= 0.8 + 0.2 * sin(v.y * 700.0);
      l += line * (exp(-pow(p.y * 70.0, 2.0)) * 3.0 + 0.25 * exp(-abs(p.y) * 14.0)) * smoothstep(wide, wide - 0.15, abs(v.x * 2.0 - 1.0) * 1.32) * (0.55 + 0.45 * step(0.35, chance(vec2(tick, 1.0))));
      gl_FragColor = vec4(vec3(l * (1.0 - smoothstep(0.82, 0.97, max(e.x, e.y)))), 1.0);
    }` });
function develop(img: HTMLImageElement) {
  const c = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 }), g = c.getContext("2d")!; g.filter = "grayscale(1) contrast(1.25) brightness(0.95)";
  g.drawImage(img, 1150 - 900, 1170 - 900, 1800, 1800, 0, 0, 1024, 1024); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; someone.uniforms.photo.value = t;
}

/* ---------- The logo on his chest, lit line by line ---------- */
const chest = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 }), chestMap = new THREE.CanvasTexture(chest), ridges = fingerprint().map((k) => ({ pad: k.pad, points: resample(k.points, 160) }));
chestMap.colorSpace = THREE.SRGBColorSpace; chestMap.anisotropy = 8;
const chestInk = new THREE.MeshBasicMaterial({ map: chestMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }), ember = new THREE.PointLight("#fff", 0, 5, 1.4);
let inked = -1;
/** The same drawing as the print on the hoodie, `p` of the way along. */
function drawChest(p: number) {
  if (p === inked) return; inked = p; const g = chest.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); g.scale(512 * INK, -512 * INK); g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = STROKE;
  ridges.forEach(({ points, pad }, i) => { const q = clamp(p * 1.5 - (0.5 * i) / (ridges.length - 1)), n = Math.round(q * 159); if (n < 1) return; g.beginPath(); for (let k = 0; k <= n; k++) g.lineTo(points[k][0], points[k][1]); g.stroke(); if (pad && q === 1) { g.beginPath(); g.arc(points[159][0], points[159][1], STROKE * PAD, 0, 7); g.fill(); } });
  chestMap.needsUpdate = true;
}

/* ---------- Ropa ---------- */
let bot: any;
const rim = { value: 1 };
/** A silver edge wherever a surface turns away from the camera. */
function edge(m: THREE.Material, power: number, sharp = 3) {
  m.onBeforeCompile = (q: any) => {
    q.uniforms.uRim = rim; q.fragmentShader = `uniform float uRim;\n${q.fragmentShader}`.replace("#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>\n{ float f = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), ${sharp.toFixed(1)}); totalEmissiveRadiance += vec3(0.85) * f * uRim * ${power.toFixed(3)}; }`);
  };
  m.customProgramCacheKey = () => `edge${power}${sharp}`; m.needsUpdate = true;
}
function Ropa() {
  const kit = useKit(), print = useMemo(() => emblemTexture("#ffffff"), []), wear = useHoodie(print);
  const r: any = {}; for (const k of ["root", "torso", "neck", "collar"]) r[k] = useRef<any>(null);
  useMemo(() => {
    kit.ceramic.color.set("#343735"); kit.ceramic.roughness = 0.42; kit.ceramic.clearcoat = 0.5; edge(kit.ceramic, 0.3, 4.5);
    for (const m of [wear.fabric, wear.rib, wear.cuffRib]) { m.color.set("#0b0c0b"); m.sheen = 0.08; edge(m, 0.17, 5); }
    wear.lace.color.set("#3a3f3b"); wear.nameInk.visible = false;
  }, []);
  bot = { ...r, kit, wear };
  return (
    <group ref={r.root}>
      <group ref={r.torso}>
        <HoodieBody kit={wear} collar={r.collar} />
        <mesh geometry={kit.disc} material={kit.joint} position={[0, 0.58, 0]} scale={[0.112, 0.2, 0.112]} />
        {[0.555, 0.6, 0.645].map((y) => <mesh key={y} geometry={kit.ring} material={kit.silver} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.122, 0.122, 0.11]} />)}
        <group ref={r.neck} position={[0, 0.66, 0]}>
          <group position={[0, 0.4, 0.02]}>
            <mesh geometry={kit.head} material={kit.ceramic} castShadow receiveShadow />
            <mesh geometry={kit.visor} material={kit.glass} />
            <mesh geometry={kit.visorRim} material={kit.silver} />
            <mesh geometry={kit.facePanel} material={kit.face} renderOrder={2} />
            <mesh geometry={kit.facePanel} material={someone} renderOrder={3} scale={1.002} />
          </group>
        </group>
      </group>
    </group>
  );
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
const cloth = new THREE.MeshPhysicalMaterial({ color: "#090a09", roughness: 0.72, sheen: 0.06, sheenRoughness: 0.5, sheenColor: new THREE.Color("#777777"), specularIntensity: 0.5, side: THREE.DoubleSide, flatShading: true, envMapIntensity: 0.35 });
edge(cloth, 0.34, 6);
const cloakMesh = new THREE.Mesh(sheet(CU, CV), cloth), HC = 14, HR = 10, hoodMesh = new THREE.Mesh(sheet(HC, HR), cloth);
const P = V(0, 0, 0), N = V(0, 0, 0);
function drape(w: Wind) {
  const c = cloakMesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let j = 0, k = 0; j <= CV; j++) for (let i = 0; i <= CU; i++, k++) { const v = (j / CV) ** 1.35; cloakAt(i / CU, v, w, P); c.setXYZ(k, P.x, P.y, P.z); }
  c.needsUpdate = true;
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

/* ---------- The storm ---------- */
/** How bright the lightning is now, and which strike it is. Only the first and the one on his face flicker. */
function strike(t: number) {
  let k = 0, n = 0; B.strikes.forEach(([at, p, , fade = 6.5], i) => { const s = t - at; if (s < 0) return; n = i; k += p * Math.exp(-s * fade); if ((i === 0 || i === 4) && s > 0.14) k += p * 0.4 * Math.exp(-(s - 0.14) * 8); });
  return { k: k > 0.004 ? k : 0, n };
}
const SIGNAL = { x: 0, y: 28, r: 11, z: -47 }, plain = `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const clouds = new THREE.WebGLRenderTarget(640, 1024, { depthBuffer: false });
const cloudMat = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: 0 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `varying vec2 v; uniform float t;
    float h(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
    float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 q){ float f = 0.0, a = 0.5; for (int i = 0; i < 7; i++) { f += a * n(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 3.1; a *= 0.5; } return f; }
    void main(){ vec2 q = v * vec2(5.0, 11.0); vec2 w = vec2(fbm(q + t * 0.05), fbm(q + 7.3 - t * 0.04)); float a = fbm(q + 1.3 * w + vec2(t * 0.11, 0.0)), b = fbm(q + 1.3 * w + vec2(t * 0.11, 0.0) + vec2(0.05, -0.16));
      // Thick where it is bright, and lit from above, so that the clouds have bellies.
      gl_FragColor = vec4(smoothstep(0.25, 0.78, a), clamp(0.5 + (a - b) * 3.2, 0.0, 1.0), 0.0, 1.0); }` });
const sheetOf = (w: number, h: number) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), t = new THREE.CanvasTexture(c); t.anisotropy = 8; return { c, g: c.getContext("2d")!, t }; };
const sig = sheetOf(1024, 1024), fork = sheetOf(512, 1024);
const skyMat = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { cloud: { value: clouds.texture }, sig: { value: sig.t }, fork: { value: fork.t }, flash: { value: 0 }, at: { value: 0 }, lit: { value: 0 }, town: { value: 1 }, base: { value: 1 } },
  vertexShader: `varying vec2 v, w; void main(){ v = uv; vec4 m = modelMatrix * vec4(position, 1.0); w = m.xy; gl_Position = projectionMatrix * viewMatrix * m; }`,
  fragmentShader: `varying vec2 v, w; uniform sampler2D cloud, sig, fork; uniform float flash, at, lit, town, base;
    void main(){ vec2 d = texture2D(cloud, v).rg; float thick = d.x * d.x, form = mix(0.35, 1.25, d.y);
      float c = base * (0.012 + 0.085 * thick * form) + town * 0.05 * exp(-max(w.y + 4.0, 0.0) / 7.0) * (0.4 + d.x);
      vec2 s = (w - vec2(at, 20.0)) / vec2(15.0, 24.0); c += flash * (0.03 + 0.8 * thick * form) * (0.16 + exp(-dot(s, s)));
      vec2 f = (w - vec2(at, 20.0)) / vec2(22.0, 50.0) + 0.5; if (f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0) c += texture2D(fork, f).r * flash * flash * 3.5;
      vec2 q = (w - vec2(${SIGNAL.x.toFixed(1)}, ${SIGNAL.y.toFixed(1)})) / ${SIGNAL.r.toFixed(1)}; q += (d - 0.5) * 0.03; float r = length(q), disc = smoothstep(1.06, 0.93, r);
      c += lit * (disc * (0.05 + 0.2 * thick * form) + 0.16 * exp(-max(r - 0.95, 0.0) * 3.2) * (0.15 + thick * form)); if (r < 1.1) c += lit * texture2D(sig, q * 0.5 + 0.5).r * (0.75 + 1.1 * d.x * form);
      gl_FragColor = vec4(vec3(c), 1.0); }` });
/** Lightning: a line that breaks at its middle, and its halves again, with a few branches. */
function drawFork(n: number) {
  const g = fork.g; g.fillStyle = "#000"; g.fillRect(0, 0, 512, 1024); let k = n * 97 + 5; const rnd = () => hash(k++) - 0.5; g.strokeStyle = "#fff"; g.lineCap = "round"; g.shadowColor = "#fff";
  const go = (x: number, y: number, X: number, Y: number, w: number, deep: number) => {
    let p = [[x, y], [X, Y]]; for (let i = 0; i < 6; i++) p = p.flatMap((a, j) => { const b = p[j + 1]; if (!b) return [a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a, [(a[0] + b[0]) / 2 + rnd() * l * 0.42, (a[1] + b[1]) / 2 + rnd() * l * 0.16]]; });
    for (const [blur, a] of [[26, 0.35], [7, 1]]) { g.globalAlpha = a; g.shadowBlur = blur; for (let i = 1; i < p.length; i++) { g.lineWidth = w * (1 - 0.6 * i / p.length); g.beginPath(); g.moveTo(p[i - 1][0], p[i - 1][1]); g.lineTo(p[i][0], p[i][1]); g.stroke(); } }
    if (deep) for (let i = 0; i < 4; i++) { const q = p[8 + Math.floor((rnd() + 0.5) * 44)], s = Math.sign(rnd()); go(q[0], q[1], Math.min(480, Math.max(30, q[0] + s * (50 + 140 * (rnd() + 0.5)))), q[1] + 110 + 170 * (rnd() + 0.5), w * 0.42, deep - 1); }
  };
  go(256 + rnd() * 90, 0, 256 + rnd() * 160, 1000, 5, 1); g.globalAlpha = 1; g.shadowBlur = 0; fork.t.needsUpdate = true;
}
const CELLS = 30, GLYPHS = "01<>{}#/$%&X7F9AEC=+*01"; let print: HTMLCanvasElement, drawn = "";
/** Code on the clouds. Square by square it turns out to be the fingerprint. */
function drawSignal(t: number) {
  const shown = clamp((t - B.code) / 0.7), done = clamp((t - B.decode[0]) / (B.decode[1] - B.decode[0])) * 1.02, key = shown <= 0 ? "none" : done >= 1 ? "print" : `${Math.floor(t * 30)}`; if (key === drawn) return; drawn = key;
  const g = sig.g, s = 1024 / CELLS; g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024);
  if (done > 0) g.drawImage(print, 45, 45, 934, 934);
  if (shown > 0 && done < 1) for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const n = j * CELLS + i, far = Math.hypot(i + 0.5 - CELLS / 2, j + 0.5 - CELLS / 2) / (CELLS / 2); if (0.65 * far + 0.35 * hash(n) < done) continue;
    g.fillStyle = "#000"; g.fillRect(i * s, j * s, s + 1, s + 1); if (far > 0.94 || hash(n + 0.3) > shown) continue;
    const beat = Math.floor(t * (5 + 9 * hash(n + 0.7))), v = 0.2 + 0.8 * hash(n + beat * 1.3) ** 2; g.fillStyle = `rgba(255,255,255,${v})`; g.font = `700 ${s * 0.86}px Consolas, monospace`; g.textAlign = "center"; g.fillText(GLYPHS[Math.floor(hash(n * 1.7 + beat) * GLYPHS.length)], (i + 0.5) * s, (j + 0.8) * s);
  }
  sig.t.needsUpdate = true;
}
let forked = -1, stage: THREE.Scene;
const flatScene = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), flatQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat); flatQuad.frustumCulled = false; flatScene.add(flatQuad);
/** Once a frame: the clouds, the signal and the lightning. In the silence the clouds stand still too. */
function sky(gl: THREE.WebGLRenderer, time: number) {
  const { n } = strike(time); if (n !== forked) drawFork((forked = n)); drawSignal(time); drawChest(clamp((time - B.print[0]) / (B.print[1] - B.print[0]))); cloudMat.uniforms.t.value = hold(time) * 1.6 + 20; gl.setRenderTarget(clouds); gl.render(flatScene, flatCam);
}
/** Time as the storm knows it: it stops when everything stops, and goes on with the lightning on his face. */
const hold = (t: number) => (t < B.shots.still ? t : t < B.face ? B.shots.still + 0.02 * (t - B.shots.still) : t - (B.face - B.shots.still) * 0.98);

/* ---------- The city and the roof ---------- */
let L: Record<string, THREE.SpotLight>, rain: THREE.LineSegments, sign: THREE.Mesh, beam: THREE.Mesh, town: THREE.InstancedMesh;
const townMat = new THREE.ShaderMaterial({ uniforms: { out: { value: -1 }, gleam: { value: 1 }, flash: { value: 0 }, t: { value: 0 } },
  vertexShader: `attribute vec2 who; varying vec3 w, n; varying vec2 k; varying float top; void main(){ vec4 m = instanceMatrix * vec4(position, 1.0); w = m.xyz; n = normal; k = who; top = (0.5 - position.y) * length(instanceMatrix[1].xyz); gl_Position = projectionMatrix * viewMatrix * m; }`,
  fragmentShader: `varying vec3 w, n; varying vec2 k; varying float top; uniform float out_, flash, gleam, t; float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec2 f = abs(n.z) > 0.5 ? w.xy : w.zy; f /= vec2(0.42, 0.62) * (0.8 + 0.6 * k.y); vec2 c = floor(f), q = fract(f); float far = clamp(-w.z / 46.0, 0.0, 1.0), on = step(out_, k.x);
      float pane = step(0.2, q.x) * step(q.x, 0.8) * step(0.22, q.y) * step(q.y, 0.74) * step(abs(n.y), 0.5) * step(0.35, top), some = step(0.52, h(c + k.y * 91.0)), v = 0.15 + 0.85 * h(c * 1.7 + k.y * 13.0);
      float l = gleam * (0.004 + 0.012 * far); l += pane * some * v * v * on * mix(1.25, 0.6, far); l += on * 0.014 * (0.3 + far); l += flash * (0.02 + 0.06 * far + 0.35 * step(0.5, n.y) + 0.25 * smoothstep(0.1, 0.0, top)); gl_FragColor = vec4(vec3(l), 1.0); }`.replaceAll("out_", "gone") });
townMat.uniforms.gone = townMat.uniforms.out;
function build(scene: THREE.Scene, vit: HTMLImageElement) {
  const spot = () => { const l = new THREE.SpotLight("#fff", 0, 0, 0.9, 0.9, 1.6); scene.add(l, l.target); return l; }; L = { key: spot(), left: spot(), right: spot(), top: spot() };
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(64, 96), skyMat); dome.position.set(0, 30, -48); dome.renderOrder = -10; scene.add(dome);
  // Blocks, in six groups from far to near: that is the order in which they lose their light.
  const box = new THREE.BoxGeometry(1, 1, 1), who: number[] = [], list: THREE.Matrix4[] = [];
  for (let j = 0; j < 13; j++) for (let i = 0; i < 19; i++) { const n = j * 31 + i, z = -7 - j * 3 - hash(n) * 1.2, x = (i - 9) * 2.9 + (hash(n + 0.2) - 0.5) * 1.1, tall = -10 + 0.55 * j + 6.5 * hash(n + 0.4) ** 2 + (hash(n + 0.9) > 0.93 ? 3.2 : 0), w = 1.5 + 0.9 * hash(n + 0.6);
    list.push(new THREE.Matrix4().compose(V(x, tall - 15, z), new THREE.Quaternion(), V(w, 30, 1.6 + 0.8 * hash(n + 0.8)))); who.push((Math.min(5, Math.floor((1 - j / 13) * 5 + hash(n + 0.1) * 1.4)) + 0.5) / 6, hash(n + 0.5)); }
  box.setAttribute("who", new THREE.InstancedBufferAttribute(new Float32Array(who), 2)); town = new THREE.InstancedMesh(box, townMat, list.length); list.forEach((m, i) => town.setMatrixAt(i, m)); town.frustumCulled = false; scene.add(town);
  const wet = new THREE.MeshPhysicalMaterial({ color: "#070707", roughness: 0.75, specularIntensity: 0.25, envMapIntensity: 0.1 }), put = (g: THREE.BufferGeometry, x: number, y: number, z: number, m: THREE.Material = wet) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
  put(new THREE.BoxGeometry(13, 8, 20), 0, -6.35, 7.8); put(new THREE.BoxGeometry(13.2, 0.5, 0.35), 0, -2.15, -2.2); put(new THREE.BoxGeometry(1.5, 1.3, 1.2), -3.9, -1.7, -0.9); put(new THREE.BoxGeometry(1.7, 0.1, 1.4), -3.9, -1.02, -0.9);
  put(new THREE.CylinderGeometry(0.03, 0.05, 6, 8), 3.6, 0.6, -1.5); for (const [y, w] of [[2.9, 1.1], [2.5, 1.5], [2.05, 0.8]]) put(new THREE.BoxGeometry(w, 0.035, 0.035), 3.6, y, -1.5); put(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), 2.6, -1.95, -1.2);
  // Only the letters: the picture's own background is not quite clear, and would show as a box against the clouds.
  const vt = sheetOf(vit.width, vit.height); vt.g.drawImage(vit, 0, 0); const d = vt.g.getImageData(0, 0, vit.width, vit.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = clamp((d.data[i + 3] - 16) / 239) * 255; } vt.g.putImageData(d, 0, 0); vt.t.colorSpace = THREE.SRGBColorSpace;
  sign = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3 * vit.height / vit.width), new THREE.MeshBasicMaterial({ map: vt.t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sign.position.set(0, 3.42, -3.85); scene.add(sign, ember); stage = scene;
  // The beam: narrow in the streets, as wide as the signal at the clouds.
  const bg = new THREE.PlaneGeometry(1, 1, 8, 40), a = bg.attributes.position, from = V(9, -14, -30), to = V(SIGNAL.x, SIGNAL.y, SIGNAL.z); for (let i = 0; i < a.count; i++) { const x = a.getX(i) * 2, k = a.getY(i) + 0.5, half = mix(0.35, SIGNAL.r * 0.98, k); P.copy(from).lerp(to, k); a.setXYZ(i, P.x + x * half, P.y - x * half * 0.22, P.z); }
  beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { p: { value: 0 }, t: { value: 0 } }, vertexShader: plain,
    fragmentShader: `varying vec2 v; uniform float p, t; float h(float n){ return fract(sin(n * 127.1) * 43758.5453); } void main(){ float x = abs(v.x * 2.0 - 1.0), s = smoothstep(1.0, 0.35, x), dust = 0.75 + 0.25 * sin(v.x * 23.0 + sin(v.y * 17.0 - t) * 2.0 + t * 0.7); gl_FragColor = vec4(vec3(p * s * dust * (0.3 * exp(-v.y * 3.2) + 0.045) * smoothstep(1.0, 0.72, v.y)), 1.0); }` })); beam.frustumCulled = false; scene.add(beam);
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3).setUsage(THREE.DynamicDrawUsage)); rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#fff", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
  for (const m of [cloakMesh, hoodMesh]) { m.frustumCulled = false; bot.torso.current.add(m); }
}
const DROPS = 1700;
function fall(t: number, k: number) {
  (rain.material as THREE.LineBasicMaterial).opacity = k; const a = rain.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < DROPS; i++) { const y = 10 - ((hash(i + 0.2) * 16 + t * (13 + 6 * hash(i + 0.5))) % 16), x = (hash(i) - 0.5) * 13 - y * 0.1, z = -9 + 17 * hash(i + 0.8); a.setXYZ(i * 2, x, y, z); a.setXYZ(i * 2 + 1, x - 0.045, y + 0.42, z); }
  a.needsUpdate = true;
}
function light(name: string, at: THREE.Vector3, to: THREE.Vector3, power: number) { const l = L[name]; l.position.copy(at); l.intensity = power; l.target.position.copy(to); l.target.updateMatrixWorld(); }

/* ---------- Shots ---------- */
type Lens = { from: THREE.Vector3; at: THREE.Vector3; fov: number; roll?: number; blur?: number; focus?: THREE.Vector3; dim?: number };
const still = () => 0;
/** The light there is without lightning: none from the moment his visor is the only thing left, until he stands in front of us. */
const dusk = (t: number) => (t >= B.dark && t < B.here ? 1 - span(t, B.dark, B.dark + 0.1) : 1);
/** On the roof, back to us, with the storm as it is at this moment. `edge` is how much light there is on his outline without lightning. */
function stand(t: number, o: Partial<Wind> & { turn?: number; head?: [number, number, number]; edge?: number; key?: number; storm?: number; z?: number } = {}) {
  const b = bot, w = hold(t), { k, n } = strike(t), up = dusk(t), z = o.z ?? 0, on = 1.5 * (o.edge ?? 0.5) * up, bolt = k * (o.storm ?? 1), lit = signal(t) * (t < B.dark || t >= B.shots.wide ? 1 : t < B.here ? up : 0);
  b.root.current.position.set(0, 0.015 * Math.sin(w * 1.6), z); b.root.current.rotation.set(0, o.turn ?? Math.PI, 0); b.torso.current.rotation.set(0, 0, 0); b.neck.current.rotation.set(...(o.head ?? [0, 0, 0]));
  face({ power: 0 }); drape({ t: w, blow: 0.5, flare: 0, lag: still, lo: -2.4, hi: 2.4, ...o }); fall(w, 0.13 * up + 0.3 * Math.min(1, k)); rain.position.z = z ? 4 : 0; show({}); stage.environmentIntensity = Math.min(1, up + 0.8 * k);
  rim.value = on + 1.5 * bolt; const p = on + 3 * bolt, s = Math.sign(B.strikes[n][2]);
  light("left", V(-3.6, 2.6, z - 2.6), V(0, 0.5, z), 26 * (on + bolt * (s < 0 ? 4 : 1.5))); light("right", V(3.6, 2.2, z - 2.6), V(0, 0.4, z), 22 * (on + bolt * (s > 0 ? 4 : 1.5))); light("top", V(0.4, 4.6, z - 1.6), V(0, 0.6, z), 8 * p); light("key", V(-1.6, 2.6, z + 4), V(0, 0.4, z), (o.key ?? 0.8) * (up + 0.7 * bolt * (1 - up)));
  const q = clamp((t - B.print[0]) / (B.print[1] - B.print[0])), glow = q ? 0.8 + 0.5 * Math.exp(-Math.abs(t - B.name) * 6) : 0; chestInk.color.setScalar(1.5 * glow); ember.position.set(0, -0.25, z + 1.15); ember.intensity = 1.6 * glow * q;
  const u = skyMat.uniforms; u.flash.value = k; u.at.value = B.strikes[n][2]; u.lit.value = lit; (beam.material as THREE.ShaderMaterial).uniforms.p.value = lit; (beam.material as THREE.ShaderMaterial).uniforms.t.value = w;
  const gone = B.outs.filter((x) => t >= x).length, last = B.outs[gone - 1] ?? -9, blink = gone && t - last < 0.16 && Math.floor((t - last) * 25) % 2 ? 1 : 0; townMat.uniforms.out.value = (gone - blink) / 6; townMat.uniforms.flash.value = k; u.town.value = 1 - gone / 6; u.base.value = up; u.town.value *= up; townMat.uniforms.gleam.value = up;
  sign.visible = false;
}
/** The searchlight: it catches, drops, and then holds. */
const signal = (t: number) => { const s = t - B.switch; return s < 0 ? 0 : (s < 0.07 ? 0.8 : s < 0.16 ? 0.12 : s < 0.24 ? 0.6 : s < 0.3 ? 0.25 : 1) * (1 + 0.8 * Math.exp(-Math.max(0, s - 0.3) * 4)) * (1 + 0.02 * Math.sin(t * 37)) + 0.9 * (t > B.decode[1] + 0.1 ? Math.exp(-(t - B.decode[1] - 0.1) * 4) : 0); };
function show(o: { line?: number; wide?: number; snow?: number; eyes?: number; full?: number; gone?: number; t?: number }) { const u = someone.uniforms; for (const k of ["line", "wide", "snow", "eyes", "full", "gone", "t"] as const) u[k].value = o[k] ?? 0; }
const shake = (t: number, k: number) => V(k * Math.sin(t * 90), k * Math.cos(t * 77), 0);
const SHOTS: [keyof typeof B.shots, (t: number, p: number) => Lens][] = [
  ["storm", (t, p) => { const { k } = strike(t); stand(t, { edge: 0.1 + 0.3 * span(t, 0.9, 3), key: 0.3, blow: 1.1, head: [0.05, 0.15 - 0.2 * p, 0] }); return { from: V(0.5 - 0.3 * p, -0.5, mix(12.6, 10.6, p)).add(shake(t, 0.03 * Math.min(1, k))), at: V(0, 2.35, 0), fov: 44, blur: 0.012 }; }],
  // Over his head, down on the city. Six blocks, six switches.
  ["city", (t, p) => { stand(t, { edge: 0.45, key: 0.5, blow: 0.7, head: [0.2, 0.25 - 0.45 * p, 0] }); return { from: V(mix(1.5, 0.9, p), mix(3.5, 3.15, p), mix(7.2, 6.3, p)), at: V(-0.3, 0.3, -4), fov: 50, blur: 0.012, focus: V(0, 0.5, -6) }; }],
  ["beam", (t, p) => { const s = t - B.switch, d = t - B.decode[1] - 0.1, hit = d > 0 ? Math.exp(-d * 6) : 0; stand(t, { edge: mix(0.06, 0.55, span(s, 0, 0.5)), key: 0.3, blow: 0.9, head: [-0.1 - 0.25 * span(s, 0.1, 1.2), 0, 0] }); return { from: V(0.6 - 0.5 * p, -1.0, mix(13.4, 12.2, p)).add(shake(t, 0.05 * hit)), at: V(0, 2.55, 0), fov: 60, blur: 0.008 }; }],
  // From top to bottom: the signal, VIT Chennai, and him. None of them covers another. On DEFEND his cloak opens.
  ["vit", (t, p) => {
    const d = t - B.words[1][0] as number, o = d > 0 ? 1 - Math.exp(-d * 7) : 0, hit = d > 0 ? Math.exp(-d * 6) : 0, s = t - B.shots.vit - 0.12, on = s < 0 ? 0 : s < 0.06 ? 0.9 : s < 0.13 ? 0.1 : s < 0.2 ? 0.7 : s < 0.26 ? 0.3 : 1;
    stand(t, { edge: 0.6, key: 0.5, head: [0.1 - 0.42 * span(t, B.shots.vit + 0.9, B.shots.vit + 2.3), 0, 0], blow: 0.6 + 0.5 * o, flare: 0.34 * o + 0.1 * hit }); sign.visible = true; (sign.material as THREE.MeshBasicMaterial).color.setScalar(1.25 * on);
    return { from: V(mix(0.35, 0, p), 0.6, mix(9.4, 8.5, p)).add(shake(t, 0.04 * hit)), at: V(0, 2.2, 0), fov: 54, blur: 0.006 };
  }],
  // Nothing moves. Even the rain hangs in the air.
  ["still", (t, p) => { stand(t, { edge: 0.5, key: 0.4, blow: 0.4 }); return { from: V(0, 0.75, mix(4.5, 3.9, p)), at: V(0, 0.72, 0), fov: 38, blur: 0.014, focus: V(0, 1, -0.3) }; }],
  ["turn", (t) => {
    const a = B.shots.turn, z = B.shots.visor - 0.04, at = (x: number) => Math.PI * (1 + span(x, a + 0.02, z)), th = at(t), speed = (at(t + 0.02) - at(t - 0.02)) / 0.04;
    stand(t, { edge: 0.5, key: 0.3, turn: th, head: [0.14, 0.4 * Math.sin(Math.PI * span(t, a - 0.05, z - 0.1)), 0], blow: 0.35, flare: 0.09 * speed, lag: (v) => at(t - 0.26 * v) - th }); return { from: V(0, mix(0.75, 0.86, span(t, a, z)), mix(3.9, 3.35, span(t, a, z))), at: V(0, mix(0.72, 0.93, span(t, a, z)), 0), fov: mix(38, 36, span(t, a, z)), blur: 0.014, focus: V(0, 1, 0.3) };
  }],
  // The visor: dead, a line, snow and two eyes, the face, strips, and his own grin.
  ["visor", (t, p) => {
    const q = span(t, B.line, B.line + 0.12), c = span(t, B.static - 0.05, B.static + 0.05), f = t - B.face, hit = f > 0 ? Math.exp(-f * 7) : 0, gone = clamp((t - B.tear) / (B.grin - B.tear)), g = t - B.grin;
    stand(t, { turn: 0, head: [0.05, 0, 0], edge: 0.28, key: 0.8, blow: 0.4, storm: 0.8 });
    show({ t, line: q * (1 - c), wide: 1.3 * q + 0.1, snow: c * (f < 0 ? 0.75 : 0.1 + 0.5 * hit + (gone ? 0.35 : 0)) * (1 - span(g, 0, 0.12)), eyes: span(t, B.static, B.face - 0.08) * (f < 0 ? 1 : 0), full: f < 0 ? 0 : 1 + 1.2 * hit, gone });
    face({ grin: 1, tear: g < 0 ? 0 : 0.7 * (1 - span(g, 0, 0.3)), power: g < 0 ? 0 : 1 + 0.5 * Math.exp(-g * 6), t, y: 0.02 }); const s = span(t, B.shots.visor - 0.3, B.face + 0.2);
    return { from: V(0, mix(0.86, 1.0, s), mix(3.35, 2.45, s) - 0.1 * p).add(shake(t, 0.012 * hit)), at: V(0, mix(0.93, 1.045, s), 0), fov: 36, blur: 0.009, focus: V(0, 1.05, 0.42) };
  }],
  // He walks out of the dark. His steps are heard, but he is only ever seen where the lightning finds him.
  ["walk", (t) => {
    const n = t < B.near ? 0 : t < B.here ? 1 : 2, s = t - B.here, here = n === 2, hit = here ? Math.exp(-s * 5) : 0, next = n ? B.here : B.near, step = Math.sin((Math.PI * (t - B.steps[0])) / (B.steps[1] - B.steps[0]));
    const z = here ? 7.6 : n ? mix(3.4, 4, (t - B.near) / (B.here - B.near)) : mix(-1, 0.4, span(t, B.steps[0], B.near)), shut = here ? 0 : span(t, next - 0.13, next - 0.07), gust = here ? 1 - Math.exp(-s * 11) : 0;
    stand(t, { turn: 0, z, edge: 0.8 + 0.6 * hit, key: here ? 7 : 5, head: here ? [0.1, 0, 0.17 * span(s, 0.5, 0.85)] : [0.18, 0, 0.03 * step], blow: here ? -0.5 - 0.7 * hit : 0.9, flare: here ? 0.2 + 0.4 * gust + 0.25 * gust * Math.exp(-s * 3) : 0.1, lo: here ? -2.66 : -2.7, hi: here ? 2.66 : 2.7 });
    if (!here) { bot.root.current.position.x = 0.05 * step; bot.root.current.position.y -= 0.05 * Math.abs(step); }
    face({ grin: 1, t, y: 0.02, power: (1 - shut) * (here ? 1.05 + 0.4 * hit : 1.35) });
    // At first the picture is still the one of the visor; then the grin drifts away into the black.
    const q = span(t, B.shots.walk, B.shots.walk + 0.45), far = 2.35 * (13 / 2.35) ** q;
    return { from: V(0, mix(1, -0.6, q), far - 1 - (here ? 0.15 * span(s, 0, 2) : 0)).add(shake(t, 0.05 * hit)), at: V(0, mix(1.045, 0.99, q), -1), fov: mix(36, 50, q), blur: 0.01, focus: V(0, 1, z + 0.4) };
  }],
  // The same roof as at the start, but now we know who it is.
  ["wide", (t, p) => {
    const { k } = strike(t); stand(t, { turn: 0, edge: 0.75, key: 2.4, blow: 1.3, lo: -2.72, hi: 2.72, head: [0.06, 0, 0] }); face({ grin: 1, t, power: 1.3 });
    return { from: V(0, -1.3, mix(12.2, 13.6, p)).add(shake(t, 0.05 * Math.min(1, k))), at: V(0, 1.1, 0), fov: 60, blur: 0.006, dim: 1 - span(t, B.end - 0.3, B.end - 0.03) };
  }],
];
const starts = SHOTS.map(([n]) => B.shots[n]);
const shotAt = (t: number) => { let i = starts.length - 1; while (i > 0 && t < starts[i]) i--; return i; };

/* ---------- Words ---------- */
const over = Object.assign(document.createElement("canvas"), { width: W, height: H }), g2 = over.getContext("2d")!;
const type = (size: number, weight = 700, wide = "expanded") => { g2.font = `${weight} ${size}px Hubot`; (g2 as any).fontStretch = wide; };
/** One line that rises out of nothing and leaves the same way. */
function line(text: string, y: number, size: number, t: number, a: number, z: number, o: { colour?: string; weight?: number; space?: number; fit?: number; glow?: number } = {}) {
  const i = out3(t, a, a + 0.32), e = span(t, z - 0.14, z); if (t < a || t >= z) return;
  (g2 as any).letterSpacing = `${o.space ?? 0}px`; type(size, o.weight ?? 800);
  if (!o.fit && g2.measureText(text).width > 880) o = { ...o, fit: 880 };
  if (o.fit) { const k = o.fit / g2.measureText(text).width; (g2 as any).letterSpacing = `${(o.space ?? 0) * k}px`; size = Math.min(size * k, 150); type(size, o.weight ?? 800); }
  g2.save(); g2.beginPath(); g2.rect(0, y - size * 0.95, W, size * 1.22); g2.clip(); g2.globalAlpha = i * (1 - e); g2.textAlign = "center"; g2.fillStyle = o.colour ?? "#fff"; g2.shadowColor = "rgba(0,0,0,0.9)"; g2.shadowBlur = 26;
  g2.fillText(text, W / 2 + (o.space ?? 0) / 2, y + (1 - i) * size * 0.9 - e * size * 0.25); g2.restore();
}

const small = { colour: "#c9c9c9", weight: 600, space: 5 };
function words2(t: number) {
  const shade = (k: number, y = 1060) => { if (k <= 0) return; const s = g2.createLinearGradient(0, y, 0, y + 330); s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(1, `rgba(0,0,0,${0.72 * k})`); g2.fillStyle = s; g2.fillRect(0, y, W, H - y); };
  for (const [a, z, top, big] of B.captions as [number, number, string, string][]) { shade(span(t, a, a + 0.2) * (1 - span(t, z - 0.14, z))); line(top, 1262, 40, t, a, z, small); line(big, 1392, 120, t, a + 0.16, z, { fit: 860 }); }
  // The three words of the motto, each on its own hit.
  for (const [a, z, w] of B.words as [number, number, string][]) { if (t < a || t >= z) continue; const h = Math.exp(-(t - a) * 9), e = span(t, z - 0.1, z); shade(1 - e, a === B.here ? 1180 : 1060); g2.save(); g2.globalAlpha = 1 - e; g2.translate(W / 2, 1352); g2.scale(1 + 0.16 * h, 1 + 0.16 * h); type(100, 900); (g2 as any).letterSpacing = "0px"; const size = (100 * 900) / g2.measureText(w).width; type(Math.min(size, 190), 900); g2.textAlign = "center"; g2.fillStyle = "#fff"; g2.shadowColor = `rgba(255,255,255,${0.25 + 0.6 * h})`; g2.shadowBlur = 30 + 50 * h; g2.fillText(w, 0, 0); g2.restore(); }
  const mark = (set: string[], a: number, y: number, width: number, alpha: number) => { const h = Math.exp(-(t - a) * 6); g2.save(); g2.globalAlpha = alpha; g2.translate(W / 2, y); g2.scale(1 + 0.1 * h, 1 + 0.1 * h); g2.strokeStyle = "#fff"; g2.shadowColor = `rgba(255,255,255,${0.35 + 0.5 * h})`; g2.shadowBlur = 26 + 60 * h; letters(g2, set, width, 7.4, 58, (i) => (t - a + 0.06) * 8 - i * 0.28); g2.restore(); };
  if (t >= B.name && t < B.shots.wide) { shade(1, 1180); mark(ROPA, B.name, 1385, 820, 1 - span(t, B.shots.wide - 0.1, B.shots.wide)); }
  if (t >= B.dscs) {
    const fade = 1 - span(t, B.end - 0.3, B.end - 0.03); shade(fade, 1090); mark(LETTERS, B.dscs, 1352, 800, fade); g2.save(); g2.globalAlpha = fade; line("DEPARTMENT SOCIETY OF CYBER SECURITY", 1502, 30, t, B.dscs + 0.25, B.end + 1, { weight: 600, fit: 800, space: 2 }); g2.restore();
    const words = ["DECODE.", "DEFEND.", "DOMINATE."], gap = 34; type(42, 800); (g2 as any).letterSpacing = "0px"; const wide = words.map((w) => g2.measureText(w).width), k = (800 - 2 * gap) / wide.reduce((x, y) => x + y); let x = W / 2 - 400;
    words.forEach((w, i) => { const a = B.motto[i], h = Math.exp(-(t - a) * 9), at = x + (wide[i] * k) / 2; x += wide[i] * k + gap; if (t < a) return; g2.save(); g2.globalAlpha = fade; g2.translate(at, 1572); g2.scale(1 + 0.3 * h, 1 + 0.3 * h); type(42 * k, 800); g2.textAlign = "center"; g2.fillStyle = "#fff"; g2.shadowColor = `rgba(255,255,255,${h})`; g2.shadowBlur = 40 * h; g2.fillText(w, 0, 0); g2.restore(); });
  }
  const f = t < B.here ? t - B.face : t - B.here; if (f >= 0 && f < 0.3) { g2.fillStyle = `rgba(255,255,255,${0.6 * Math.exp(-f * 20)})`; g2.fillRect(0, 0, W, H); }
}

/* ---------- Camera: many samples a frame give soft focus, motion blur and clean edges ---------- */
function cinema(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 160), half = { type: THREE.HalfFloatType } as const;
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
        c = (c + b * 0.07) * dim; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        vec2 q = (v - 0.5) * vec2(0.8, 1.0); c *= 1.0 - 0.95 * dot(q, q) * 1.5; vec4 w = texture2D(o, v); c = c * (1.0 - w.a) + w.rgb; c += (r(gl_FragCoord.xy) - 0.5) * 0.028; gl_FragColor = vec4(vec3(dot(c, vec3(0.3, 0.59, 0.11))), 1.0); }` });
  const blit = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => { quad.material = m; gl.setRenderTarget(to); gl.render(flat, ortho); }, right = V(0, 0, 0), up = V(0, 0, 0), dir = V(0, 0, 0), eye = V(0, 0, 0);
  gl.autoClear = false;
  return (time: number, samples: number) => {
    gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear(); const n = shotAt(time + 1e-4), end = (starts[n + 1] ?? B.end) - 1e-4; let last!: Lens;
    sky(gl, time);
    for (let i = 0; i < samples; i++) {
      const t = Math.min(time + (i / samples) * 0.5 / FPS, end), l = (last = SHOTS[n][1](t, clamp((t - starts[n]) / (end - starts[n]))));
      camera.fov = l.fov; camera.position.copy(l.from); camera.up.set(Math.sin(l.roll ?? 0), Math.cos(l.roll ?? 0), 0); camera.lookAt(l.at); camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); camera.getWorldDirection(dir); eye.copy(camera.position);
      // The lens moves about a little, and the view is skewed so that whatever is in focus stays put.
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / samples) * (l.blur ?? 0), dx = Math.cos(a) * r, dy = Math.sin(a) * r, far = (l.focus ?? l.at).clone().sub(eye).dot(dir), px = H / (2 * Math.tan((l.fov * Math.PI) / 360) * far);
      camera.position.addScaledVector(right, dx).addScaledVector(up, dy); camera.setViewOffset(W, H, ((i * 0.7548) % 1) - 0.5 - dx * px, ((i * 0.5698) % 1) - 0.5 + dy * px, W, H); camera.updateProjectionMatrix();
      gl.setRenderTarget(one); gl.setClearColor(0x000000, 1); gl.clear(); gl.render(scene, camera); add.uniforms.k.value = 1 / samples; blit(add, sum);
    }
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = 1; g2.clearRect(0, 0, W, H); words2(time); words.needsUpdate = true;
    blit(bright, bloom); grade.uniforms.dim.value = last.dim ?? 1; grade.uniforms.seed.value = (time * 7.13) % 1; blit(grade, null);
  };
}
/** The dark room he reflects. */
function room(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color("#040404");
  for (const [x, y, z, w, h, r, g, b] of [[-5, 2.5, -2.5, 1.6, 6, 3.4, 3.4, 3.4], [5, 2.5, -2.5, 1.4, 6, 3, 3, 3], [0, 6, 1, 4, 2, 1.2, 1.2, 1.2], [-3.5, 1.5, 4, 1, 3.4, 0.6, 0.6, 0.6]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const p = new THREE.PMREMGenerator(gl), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`could not load ${src}`)); i.src = src; });
(async () => {
  const [vit, man] = await Promise.all([load("/vit.png"), load("/photo.jpg")]); await document.fonts.add(await new FontFace("Hubot", "url(/hubot.woff2)", { weight: "200 900", stretch: "75% 125%" }).load()); develop(man); print = emblemTexture("#ffffff").image as HTMLCanvasElement;
  const el = document.getElementById("r")!;
  flushSync(() => createRoot(el).render(
    <Canvas frameloop="never" dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }} onCreated={({ gl, scene }) => {
      bot.kit.facePanel.computeBoundingBox(); const pane = bot.kit.facePanel.boundingBox; let ink: THREE.Mesh; someone.uniforms.pane.value.set((pane.max.y + pane.min.y) / 2, (pane.max.y - pane.min.y) / 2, 0);
      build(scene, vit); bot.torso.current.traverse((o: any) => { if (o.geometry === bot.wear.emblem && o.material === bot.wear.print) ink = o; }); ink!.parent!.add(new THREE.Mesh(bot.wear.emblem, chestInk)); bot.root.current.traverse((o: any) => { if (o.userData.under || o.geometry === bot.wear.hood || o.geometry === bot.wear.name) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
      scene.environment = room(gl); const shoot = cinema(gl, scene);
      Object.assign(window, { frame: async (t: number, n: number) => { shoot(t, n); const blob: Blob = await new Promise((r) => gl.domElement.toBlob((x) => r(x!), "image/jpeg", 0.95)); await fetch("/frame", { method: "POST", body: blob }); }, ready: true });
    }}><Ropa /></Canvas>));
})();
