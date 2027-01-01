"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { PAD, STROKE, fingerprint, resample } from "@/lib/mark";
import { INK } from "./print";
import { HoodieBody, SleeveLower, SleeveUpper, useHoodie, type HoodieKit } from "./Hoodie";
import { hacked } from "./hacker";
import { hoodGrip, reach, shapeHood } from "./hood";
import { live } from "./live";
import { ASSEMBLE, inOut, opening, outExpo, span } from "./opening";
import { hash } from "./forms";
import { damp, stage, type Pose } from "./stage";
import { turn } from "./turn";
import { loft, panel, rim, skin, superellipsoid, type Patch } from "./surfaces";

/* ---------- Form ---------- */

const headShape = superellipsoid(0.45, 0.385, 0.41, 2.32, 0.06);
const chestShape = loft(
  [
    [0.0, -0.46, 0.8, 0],
    [0.2, -0.46, 0.8, 0],
    [0.29, -0.41, 0.8, 0],
    [0.36, -0.2, 0.78, 0.01],
    [0.47, 0.08, 0.74, 0.03],
    [0.52, 0.28, 0.68, 0.025],
    [0.45, 0.44, 0.66, 0],
    [0.24, 0.53, 0.72, -0.01],
    [0.0, 0.54, 0.8, -0.01],
  ],
  2.5,
);
const hipShape = loft(
  [
    [0.0, -0.62, 1, 0],
    [0.07, -0.61, 1, 0],
    [0.12, -0.54, 0.98, 0],
    [0.22, -0.3, 0.88, 0],
    [0.3, -0.06, 0.82, 0],
    [0.28, 0.06, 0.82, 0],
    [0.16, 0.1, 0.85, 0],
    [0.0, 0.1, 0.85, 0],
  ],
  2.4,
);
const forearmShape = loft(
  [
    [0.0, -0.47, 1, 0],
    [0.075, -0.47, 1, 0],
    [0.098, -0.42, 1, 0],
    [0.112, -0.24, 1, 0],
    [0.095, -0.08, 1, 0],
    [0.06, -0.03, 1, 0],
    [0.0, -0.03, 1, 0],
  ],
  2.3,
);
const upperArmShape = loft(
  [
    [0.0, -0.4, 1, 0],
    [0.055, -0.39, 1, 0],
    [0.082, -0.33, 1, 0],
    [0.094, -0.12, 1, 0],
    [0.07, 0.0, 1, 0],
    [0.0, 0.02, 1, 0],
  ],
  2.2,
);
const shoulderShape = superellipsoid(0.17, 0.175, 0.17, 2.3);
const palmShape = superellipsoid(0.066, 0.078, 0.036, 3);

const VISOR: Patch = { v: 0.5, ru: 0.152, rv: 0.15, corner: 3 };
/** A shallow seam that breaks up the chest shell. */
const BREASTPLATE: Patch = { v: 0.585, ru: 0.158, rv: 0.215, corner: 3.2 };
const EMBLEM: Patch = { v: 0.6, ru: 0.066, rv: 0.116, corner: 40 };

/* ---------- Emblem and face ---------- */

function emblemTexture(ink: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  // Kept in ordinary memory, so the logo survives a reset of the graphics driver.
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.translate(512, 512);
  g.scale(512 * INK, -512 * INK);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = ink;
  // The same drawing and line weight as the 3D ridges, which rise out of this one.
  g.lineWidth = STROKE;
  for (const ridge of fingerprint()) {
    const pts = resample(ridge.points, 160);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    if (ridge.pad) {
      g.beginPath();
      g.arc(pts[159][0], pts[159][1], STROKE * PAD, 0, 7);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Byte's eyes: light behind glass, drawn as distance fields so they can change shape. */
function faceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLook: { value: new THREE.Vector2() },
      uOpen: { value: 1 },
      uSmile: { value: 0 },
      uScan: { value: 0 },
      uPower: { value: 0 },
      uTime: { value: 0 },
      uHacked: { value: 0 },
      uTear: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec2 uLook; uniform float uOpen, uSmile, uScan, uPower, uTime, uHacked, uTear;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      float eye(vec2 p){
        float h = mix(0.012, 0.19, uOpen);
        float open = box(p, vec2(0.092, h), min(0.09, h));
        vec2 q = p + vec2(0.0, 0.10);
        float arc = abs(length(q) - 0.15) - 0.034;
        arc = max(arc, -q.y + 0.03);
        return mix(open, arc, uSmile);
      }
      float chance(vec2 n){ return fract(sin(dot(n, vec2(12.9898, 78.233))) * 43758.5453); }
      // The face from hacker.ts: slanted eyes and a crooked grin full of teeth.
      float hacker(vec2 p){
        vec2 q = vec2(abs(p.x) - 0.33, p.y - 0.1);
        float lid = (q.y - 0.02 - 0.46 * q.x) / 1.1;
        float eyes = max(box(q, vec2(0.2, 0.13), 0.05), lid);
        float x = p.x / 0.4;
        float lip = -0.36 + 0.17 * x * x + 0.03 * x;
        float bite = 0.13 * (1.0 - x * x) * abs(fract(p.x * 8.75) * 2.0 - 1.0);
        float mouth = max(max(p.y - lip, lip - bite - 0.03 - p.y) * 0.45, abs(p.x) - 0.4);
        return min(eyes, mouth);
      }
      void main(){
        vec2 p = (vUv * 2.0 - 1.0) * vec2(1.32, 1.0) - uLook;
        p /= 1.42;
        float unit = fwidth(p.x) + fwidth(p.y);
        // The picture tears into rows, which slip sideways and change over one by one.
        float row = floor(vUv.y * 22.0);
        float tick = floor(uTime * 12.0);
        float slip = (chance(vec2(row, tick)) - 0.5) * step(0.45, chance(vec2(tick, row + 7.0)));
        p.x += slip * 0.5 * uTear;
        float d = min(eye(p - vec2(-0.33, 0.0)), eye(p - vec2(0.33, 0.0)));
        if (chance(vec2(row, 3.0)) < uHacked) d = hacker(p);
        float aa = min(fwidth(d), unit) + 0.004;
        float core = 1.0 - smoothstep(-aa, aa, d);
        float glow = exp(-max(d, 0.0) * 9.0) * 0.28;
        float line = sin(uTime * 2.2) * 0.55;
        float scan = exp(-abs(p.y * 1.42 + uLook.y - line) * 60.0) * 0.8 * uScan;
        vec2 edge = abs(vUv * 2.0 - 1.0);
        float mask = 1.0 - smoothstep(0.72, 0.94, max(edge.x, edge.y));
        float a = clamp((core + glow + scan) * mask, 0.0, 1.0) * uPower;
        gl_FragColor = vec4(vec3(1.0), a);
      }`,
  });
}

/* ---------- Poses ---------- */

type Arm = { lift: number; out: number; bend: number; fold: number; twist: number };
const rest: Arm = { lift: 0.06, out: 0.17, bend: 0.32, fold: 0, twist: 0 };
/** near: the arm on the viewer's left. far: the viewer's right. */
const POSES: Record<Pose, { near: Arm; far: Arm; nod: number; lean: number; tiltHead: number }> = {
  idle: { near: rest, far: rest, nod: 0, lean: 0, tiltHead: 0 },
  present: {
    near: { lift: 0.55, out: 0.62, bend: 0.55, fold: 0.25, twist: 0.4 },
    far: rest,
    nod: 0.03,
    lean: 0.03,
    tiltHead: 0.05,
  },
  think: {
    near: { lift: 0.62, out: 0.12, bend: 1.72, fold: -0.42, twist: 0 },
    far: { lift: 0.42, out: 0.16, bend: 1.3, fold: -0.95, twist: 0 },
    nod: 0.1,
    lean: 0,
    tiltHead: -0.13,
  },
  scan: {
    near: { lift: 0.5, out: 0.3, bend: 1.05, fold: 0, twist: 0 },
    far: { lift: 0.5, out: 0.3, bend: 1.05, fold: 0, twist: 0 },
    nod: 0.08,
    lean: 0.06,
    tiltHead: 0,
  },
  hold: {
    near: { lift: 0.25, out: 0.62, bend: 1.0, fold: 0.3, twist: -0.35 },
    far: rest,
    nod: 0.06,
    lean: 0.02,
    tiltHead: 0.06,
  },
  celebrate: {
    near: { lift: 0, out: 2.45, bend: 0, fold: 0.35, twist: 0 },
    far: { lift: 0, out: 2.45, bend: 0, fold: 0.35, twist: 0 },
    nod: -0.12,
    lean: -0.05,
    tiltHead: 0,
  },
  wave: {
    near: rest,
    far: { lift: 0.3, out: 0.38, bend: 0.25, fold: 2.3, twist: 0 },
    nod: -0.03,
    lean: 0,
    tiltHead: 0.11,
  },
};

/* ---------- Parts ---------- */

type Kit = ReturnType<typeof useKit>;

/** Covered by the hoodie: only drawn while the opening film shows Byte undressed. */
const under = { under: true };

function useKit() {
  return useMemo(() => {
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: "#f1f1f1",
      roughness: 0.34,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.82,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#020202",
      roughness: 0.07,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.1,
    });
    const silver = new THREE.MeshStandardMaterial({ color: "#b4b4b4", metalness: 1, roughness: 0.24 });
    const joint = new THREE.MeshStandardMaterial({ color: "#3a3a3a", metalness: 0.9, roughness: 0.42 });
    const emblem = new THREE.MeshPhysicalMaterial({
      map: emblemTexture("#0a0a0a"),
      transparent: true,
      roughness: 0.3,
      metalness: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    return {
      ceramic,
      glass,
      silver,
      joint,
      emblem,
      face: faceMaterial(),
      head: skin(headShape, 96, 72),
      visor: panel(headShape, VISOR, 0.012, 0.03),
      visorRim: rim(headShape, VISOR, 0.0085, 0.001),
      facePanel: panel(headShape, { ...VISOR, ru: VISOR.ru * 0.96, rv: VISOR.rv * 0.96 }, 0.0145),
      chest: skin(chestShape, 96, 72),
      breastplate: rim(chestShape, BREASTPLATE, 0.0042, -0.0012),
      emblemPanel: panel(chestShape, EMBLEM, 0.0025),
      hip: skin(hipShape),
      forearm: skin(forearmShape, 40, 36),
      upperArm: skin(upperArmShape, 40, 32),
      shoulder: skin(shoulderShape, 48, 36),
      palm: skin(palmShape, 32, 24),
      finger: new THREE.CapsuleGeometry(0.0155, 0.05, 6, 14),
      sphere: new THREE.SphereGeometry(1, 32, 24),
      ring: new THREE.TorusGeometry(1, 0.13, 16, 64),
      disc: new THREE.CylinderGeometry(1, 1, 1, 48),
    };
  }, []);
}

function Finger({ kit, x, y = -0.072, z = 0, spread = 0, curl = 0.25, size = 1 }: { kit: Kit; x: number; y?: number; z?: number; spread?: number; curl?: number; size?: number }) {
  return (
    <group position={[x, y, z]} rotation={[-curl, 0, spread]} scale={size}>
      <mesh geometry={kit.finger} material={kit.ceramic} position={[0, -0.032, 0]} castShadow />
      <group position={[0, -0.072, 0]} rotation={[-curl * 1.3, 0, 0]}>
        <mesh geometry={kit.sphere} material={kit.joint} scale={0.0135} />
        <mesh geometry={kit.finger} material={kit.ceramic} position={[0, -0.032, 0]} scale={[0.92, 0.82, 0.92]} castShadow />
      </group>
    </group>
  );
}

function ArmRig({ kit, wear, side, shoulder, elbow }: { kit: Kit; wear: HoodieKit; side: 1 | -1; shoulder: RefObject<THREE.Group | null>; elbow: RefObject<THREE.Group | null> }) {
  return (
    <group position={[side * 0.6, 0.3, 0]}>
      <mesh geometry={kit.sphere} material={kit.joint} position={[-side * 0.09, 0, 0]} scale={0.115} userData={under} />
      <group ref={shoulder}>
        <SleeveUpper kit={wear} />
        <mesh geometry={kit.shoulder} material={kit.ceramic} userData={under} castShadow receiveShadow />
        <mesh geometry={kit.ring} material={kit.silver} position={[0, -0.158, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.074} userData={under} />
        <mesh geometry={kit.upperArm} material={kit.ceramic} position={[0, -0.12, 0]} userData={under} castShadow receiveShadow />
        <group ref={elbow} position={[0, -0.56, 0]}>
          <SleeveLower kit={wear} />
          <mesh geometry={kit.sphere} material={kit.joint} scale={0.071} userData={under} castShadow />
          <mesh geometry={kit.disc} material={kit.silver} rotation={[0, 0, Math.PI / 2]} scale={[0.05, 0.15, 0.05]} userData={under} />
          <mesh geometry={kit.forearm} material={kit.ceramic} position={[0, -0.02, 0]} userData={under} castShadow receiveShadow />
          <mesh geometry={kit.ring} material={kit.silver} position={[0, -0.482, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.062} />
          <mesh geometry={kit.sphere} material={kit.joint} position={[0, -0.52, 0]} scale={0.046} />
          {/* Mirrored front to back, or the thumb would be on the wrong side. Poses that scale the hand must keep the minus. */}
          <group position={[0, -0.62, 0]} rotation={[0, side * (Math.PI - 0.9), 0]} scale={[1.25, 1.25, -1.25]}>
            <mesh geometry={kit.palm} material={kit.ceramic} castShadow />
            {[-0.047, -0.016, 0.016, 0.047].map((x, i) => (
              <Finger key={x} kit={kit} x={x} spread={x * 2.2} curl={0.2 + i * 0.02} size={i === 0 || i === 3 ? 0.88 : 1} />
            ))}
            <group position={[-side * 0.052, 0.025, 0.012]} rotation={[-0.25, 0, -side * 0.75]}>
              <Finger kit={kit} x={0} y={0} curl={0.16} size={0.95} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/* ---------- Taking apart, putting together ---------- */

type Part = {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  /** Offsets in the parent's space: gathered at the core, and in the exploded view. */
  core: THREE.Vector3;
  apart: THREE.Vector3;
  axis: THREE.Vector3;
  tumble: number;
  /** 0 to 1: when this part travels home. The core goes first, the visor last. */
  order: number;
};

/** Work out an exploded view from where each part sits, so new parts are included for free. */
function catalogue(body: THREE.Object3D): Part[] {
  body.updateWorldMatrix(true, true);
  const toBody = body.matrixWorld.clone().invert();
  const parts: Part[] = [];
  const groups: THREE.Object3D[] = [];
  body.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const i = parts.length;
    // Parts of one assembly tumble together, so shells lift apart in clean layers.
    if (!groups.includes(mesh.parent!)) groups.push(mesh.parent!);
    const j = groups.indexOf(mesh.parent!) + 60;
    const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!);
    const c = box.getCenter(new THREE.Vector3()).applyMatrix4(toBody.clone().multiply(mesh.matrixWorld));
    const inverse = new THREE.Matrix3().setFromMatrix4(toBody.clone().multiply(mesh.parent!.matrixWorld)).invert();
    const jitter = (n: number) => hash(i * 3 + n) - 0.5;
    const apart = new THREE.Vector3(
      c.x * 1.75 + jitter(0) * 0.22,
      c.y * 0.82 + jitter(1) * 0.16,
      c.z * 3.4 + jitter(2) * 0.4,
    );
    // The hoodie shares its centre with the chest, so hang it beside the body.
    if (mesh.userData.cloth && Math.abs(c.x) < 0.3) apart.add(new THREE.Vector3(-1.15, 0.1, 0.5));
    parts.push({
      mesh,
      position: mesh.position.clone(),
      quaternion: mesh.quaternion.clone(),
      scale: mesh.scale.clone(),
      core: c.clone().negate().applyMatrix3(inverse),
      apart: apart.applyMatrix3(inverse),
      axis: new THREE.Vector3(hash(j) - 0.5, hash(j + 0.3) - 0.5, hash(j + 0.6) - 0.5).normalize(),
      tumble: 0.35 + hash(j + 0.9) * 0.9,
      order: mesh.userData.cloth
        ? 0.86 + 0.14 * Math.min(1, Math.hypot(c.x, c.y))
        : 0.8 * Math.min(1, (Math.hypot(c.x * 1.1, c.y * 0.75) + Math.max(0, c.z) * 0.9) / 1.35),
    });
  });
  return parts;
}

const spin = new THREE.Quaternion();
const away = new THREE.Vector3();

function arrange(parts: Part[], t: number) {
  const burst = outExpo(span(t, 0, 1.5));
  const length = ASSEMBLE.to - ASSEMBLE.from;
  for (const part of parts) {
    const start = ASSEMBLE.from + part.order * length * 0.62;
    const home = inOut(span(t, start, start + length * 0.38));
    const loose = 1 - home;
    away.copy(part.core).lerp(part.apart, burst).multiplyScalar(loose);
    part.mesh.position.copy(part.position).add(away);
    part.mesh.quaternion.copy(part.quaternion).multiply(spin.setFromAxisAngle(part.axis, loose * (part.tumble + t * 0.12)));
    part.mesh.scale.copy(part.scale).multiplyScalar(Math.max(0.0001, Math.min(1, burst * 1.15)));
  }
}

/* ---------- Behaviour ---------- */

/** Seconds. How often Byte puts the hood up or takes it down, and how long that takes. */
const HOOD = { first: 2.5, wornFor: 6, downFor: 6, action: 2.7 };
/** Poses that leave both hands free to do it. */
const HANDS_FREE: Pose[] = ["idle", "present"];
const SHOULDER = { near: new THREE.Vector3(-0.6, 0.3, 0), far: new THREE.Vector3(0.6, 0.3, 0) };
const edge = new THREE.Vector3();
/** How much further than its body Byte can be taken hold of, arms included. */
const GRIP = 1.45;
const NECK = new THREE.Vector3(0, 0.66, 0);
const pivot = new THREE.Matrix4();

export function Byte() {
  const kit = useKit();
  const print = useMemo(() => emblemTexture("#ffffff"), []);
  const wear = useHoodie(print);
  const root = useRef<THREE.Group>(null);
  const float = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const nearShoulder = useRef<THREE.Group>(null);
  const nearElbow = useRef<THREE.Group>(null);
  const farShoulder = useRef<THREE.Group>(null);
  const farElbow = useRef<THREE.Group>(null);
  const collar = useRef<THREE.Mesh>(null);
  const mind = useRef({
    near: { ...rest },
    far: { ...rest },
    nod: 0,
    lean: 0,
    tiltHead: 0,
    glance: 0,
    wake: 1,
    settled: false,
    blinkAt: 2,
    greeted: false,
    parts: null as Part[] | null,
    whole: true,
    out: 1,
    dressed: false,
    hood: { up: 0, goingUp: true, clock: -1, rest: HOOD.first, neck: new THREE.Matrix4(), shaped: "" },
  });

  // Byte can be dragged round, and clicking on it brings out what else looks through its visor now
  // and then. The canvas lies under the page and never gets the pointer itself, so work out from
  // the window's events whether they landed.
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const at = new THREE.Vector2();
    const ball = new THREE.Sphere();
    const page = document.documentElement;
    const touches = (e: MouseEvent, reach = 1) => {
      if (!root.current?.visible || !neck.current || !torso.current || opening.playing || !live.anything) return false;
      if (e.target instanceof Element && e.target.closest("a, button, input, textarea, select, label, summary, video, dialog, [role=button]")) return false;
      const box = canvas.getBoundingClientRect();
      at.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
      ray.setFromCamera(at, camera);
      const hit = (part: THREE.Object3D, y: number, size: number) => {
        part.localToWorld(ball.center.set(0, y, 0));
        ball.radius = size * reach * live.byte.scale;
        return ray.ray.intersectsSphere(ball);
      };
      return hit(neck.current, 0.4, 0.5) || hit(torso.current, 0.1, 0.55) || (reach > 1 && hit(torso.current, -0.75, 0.45));
    };
    const click = (e: MouseEvent) => {
      if (!turn.dragged && touches(e)) hacked.start();
    };

    let grip: { id: number; x: number; y: number; at: number } | null = null;
    const show = (cursor: "" | "open" | "closed") => {
      if ((page.dataset.grab ?? "") === cursor) return;
      if (cursor) page.dataset.grab = cursor;
      else delete page.dataset.grab;
    };
    const down = (e: PointerEvent) => {
      turn.dragged = false;
      // Fingers are not that exact: anywhere in Byte's place on the page will do.
      const beside = e.pointerType === "touch" && root.current?.visible && !opening.playing && e.target instanceof Element && e.target.closest("[data-byte]");
      if (!e.isPrimary || e.button || !(beside || touches(e, GRIP))) return;
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    };
    const move = (e: PointerEvent) => {
      if (!grip) {
        if (e.pointerType !== "touch") show(touches(e, GRIP) ? "open" : "");
        return;
      }
      if (e.pointerId !== grip.id) return;
      const dx = e.clientX - grip.x;
      const dy = e.clientY - grip.y;
      // A press may tremble, and a finger going up or down is scrolling.
      if (!turn.dragged && (Math.hypot(dx, dy) < 4 || (e.pointerType === "touch" && Math.abs(dx) < Math.abs(dy)))) return;
      if (e.pointerType !== "touch") show("closed");
      // Its chest keeps up with the pointer.
      const visible = 2 * 12 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360);
      const pixels = (canvas.clientHeight / visible) * live.byte.scale * 0.5;
      turn.drag(dx / pixels, dy / pixels / 2, (e.timeStamp - grip.at) / 1000);
      grip = { id: grip.id, x: e.clientX, y: e.clientY, at: e.timeStamp };
    };
    const up = (e: PointerEvent) => {
      if (grip?.id !== e.pointerId) return;
      if (turn.held) turn.release(e.timeStamp - grip.at > 90);
      grip = null;
      show("");
    };
    // Dragging must not select the words it passes over.
    const press = (e: MouseEvent) => {
      if (grip) e.preventDefault();
    };
    window.addEventListener("click", click);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("mousedown", press);
    return () => {
      window.removeEventListener("click", click);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("mousedown", press);
      show("");
    };
  }, [camera, canvas]);

  useFrame((state, delta) => {
    const g = root.current;
    if (!g || !float.current || !torso.current || !neck.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const m = mind.current;
    const s = live.byte;
    const still = stage.reduced;
    // First appearance: take up the pose at once, matching the still image.
    const rate = still || !m.settled ? 1000 : 4.2;

    // In the opening film the eyes only come on once the last part is home.
    if (opening.playing) {
      if (m.whole) m.wake = 0;
      m.whole = false;
    }
    const built = m.whole || opening.t >= ASSEMBLE.to;
    m.wake = still ? 1 : damp(m.wake, built ? 1 : 0, 5, dt);
    if (!m.greeted && stage.revealed && !opening.playing && m.wake > 0.6) {
      m.greeted = true;
      if (!still && !stage.reaction.pose && s.pose === "idle") stage.reaction = { pose: "wave", until: performance.now() + 3200 };
    }

    live.torso = torso.current;
    g.visible = s.present && stage.revealed;
    if (!g.visible) return;
    // Lifted off, the logo leaves a paler stamp of itself behind.
    wear.print.color.setScalar(0.3 + 0.7 * live.print.ink);
    wear.print.emissiveIntensity = 0.45 * live.print.ink + live.print.flash * 0.9;
    wear.print.opacity = live.print.seen;
    g.position.set(s.x, s.y, 0.4);
    g.scale.setScalar(s.scale);
    // While scrolling takes the logo off the hoodie or back, it needs the chest in front.
    const leaving = !turn.held && live.out > 0.01 && live.out < 0.99 && Math.abs(live.out - m.out) > 5e-4;
    m.out = live.out;
    const turned = turn.advance(dt, still, opening.playing || leaving);
    g.rotation.set(turn.tilt, s.turn + turned, 0);

    // Nothing under the hoodie needs drawing once it is on.
    if (m.dressed !== built) {
      m.dressed = built;
      const show = !built;
      float.current.traverse((o) => {
        if (o.userData.under) o.visible = show;
      });
    }

    if (!m.whole) {
      m.parts ??= catalogue(float.current);
      arrange(m.parts, opening.t);
      if (opening.t >= ASSEMBLE.to) m.whole = !opening.playing;
    }

    const pose = POSES[s.pose];
    for (const side of ["near", "far"] as const) {
      for (const key of ["lift", "out", "bend", "fold", "twist"] as const) {
        m[side][key] = damp(m[side][key], pose[side][key], rate, dt);
      }
    }
    m.settled = true;
    m.nod = damp(m.nod, pose.nod, rate, dt);
    m.lean = damp(m.lean, pose.lean, rate, dt);
    m.tiltHead = damp(m.tiltHead, pose.tiltHead, rate, dt);

    const breath = still ? 0 : Math.sin(t * 1.35);
    const wave = !still && s.pose === "wave" ? Math.sin(t * 8.5) * 0.24 : 0;
    const cheer = !still && s.pose === "celebrate" ? Math.sin(t * 9) : 0;
    float.current.position.y = breath * 0.022 + Math.abs(cheer) * 0.07;
    float.current.rotation.z = still ? 0 : Math.sin(t * 0.7) * 0.008;

    // Eyes lead, head follows, body last. That order is what makes it feel attentive.
    // Seen from behind, what is to the visitor's right is to Byte's left.
    const lookX = live.look.x * Math.cos(turned);
    const lookY = live.look.y;
    torso.current.rotation.set(m.lean - lookY * 0.03, lookX * 0.13, 0);
    torso.current.scale.set(1 + breath * 0.004, 1, 1 + breath * 0.012);
    // While holding something, attention is split between it and the visitor.
    const glance = s.pose === "hold" ? -0.22 : 0;
    m.glance = damp(m.glance, glance, rate, dt);
    neck.current.rotation.set(m.nod - lookY * 0.24, lookX * 0.46 - s.turn * 0.35 + m.glance - Math.sin(turned) * 0.5, m.tiltHead - lookX * 0.05);

    const pair = [
      [m.near, nearShoulder.current, nearElbow.current, -1],
      [m.far, farShoulder.current, farElbow.current, 1],
    ] as const;
    for (const [arm, shoulder, elbow, side] of pair) {
      if (!shoulder || !elbow) continue;
      const sway = breath * 0.018 * side;
      shoulder.rotation.set(-arm.lift, side * arm.twist, side * (arm.out + cheer * 0.1) + sway);
      elbow.rotation.set(-arm.bend, 0, side * (arm.fold + (side > 0 ? wave : 0)));
    }

    // Hood: wait, reach for its edge, carry it over, let go.
    const hood = m.hood;
    let holding = 0;
    if (!still && m.whole && m.greeted) {
      if (hood.clock < 0) {
        const free = HANDS_FREE.includes(s.pose) && performance.now() > stage.reaction.until && !(live.out > 0.01 && live.out < 0.99);
        if (free) hood.rest -= dt;
        if (hood.rest <= 0) hood.clock = 0;
      } else {
        hood.clock += dt;
        const p = hood.clock / HOOD.action;
        holding = inOut(span(p, 0, 0.3)) * (1 - inOut(span(p, 0.74, 1)));
        const carried = inOut(span(p, 0.28, 0.76));
        hood.up = hood.goingUp ? carried : 1 - carried;
        if (p >= 1) {
          hood.clock = -1;
          hood.rest = hood.goingUp ? HOOD.wornFor : HOOD.downFor;
          hood.goingUp = !hood.goingUp;
        }
      }
    }
    neck.current.rotation.x += holding * 0.12 + live.print.admire * 0.3;
    neck.current.updateMatrix();
    // The head's movement relative to its rest position, for the cloth to follow.
    hood.neck.copy(neck.current.matrix).multiply(pivot.makeTranslation(-NECK.x, -NECK.y, -NECK.z));
    const r = neck.current.rotation;
    const shaped = hood.up === 0 ? "down" : `${hood.up.toFixed(3)} ${r.x.toFixed(3)} ${r.y.toFixed(3)} ${r.z.toFixed(3)}`;
    if (shaped !== hood.shaped) {
      hood.shaped = shaped;
      shapeHood(wear.hood, hood.up, hood.neck);
      if (collar.current?.morphTargetInfluences) collar.current.morphTargetInfluences[0] = hood.up;
    }
    if (holding > 0) {
      for (const [side, shoulder, elbow, sign] of [
        ["near", nearShoulder.current, nearElbow.current, -1],
        ["far", farShoulder.current, farElbow.current, 1],
      ] as const) {
        if (shoulder && elbow) reach(shoulder, elbow, SHOULDER[side], hoodGrip(hood.up, sign, hood.neck, edge), sign, holding);
      }
    }

    // Face
    const u = kit.face.uniforms;
    let open = 1;
    if (!still) {
      const since = t - m.blinkAt;
      if (since > 0 && since < 0.2) open = Math.abs(since / 0.1 - 1);
      if (since >= 0.2) m.blinkAt = t + (Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 3.8);
    }
    const happy = turn.held || s.pose === "celebrate" || s.pose === "wave" ? 1 : 0;
    u.uOpen.value = open * (s.pose === "scan" ? 0.62 : 1);
    u.uSmile.value = damp(u.uSmile.value, happy, rate * 2, dt);
    u.uScan.value = damp(u.uScan.value, s.pose === "scan" && !still ? 1 : 0, rate, dt);
    u.uLook.value.set(lookX * 0.2, lookY * 0.16);
    u.uPower.value = m.wake;
    u.uTime.value = t;
    // Never by itself for visitors who asked for less motion, and never where nobody would see it.
    if (!still && m.whole && m.greeted && live.anything) {
      const facing = Math.cos(turn.angle) > 0.8 && !turn.held;
      hacked.idle(Math.min(delta, 0.25), facing && hood.clock < 0 && performance.now() > stage.reaction.until);
    }
    const { face, tear } = hacked.advance(delta, still);
    u.uHacked.value = face;
    u.uTear.value = tear;
  });

  return (
    <group ref={root} visible={false}>
      <group ref={float} position={[0, 0, 0]}>
        <group ref={torso}>
          <HoodieBody kit={wear} collar={collar} />
          <mesh geometry={kit.chest} material={kit.ceramic} userData={under} castShadow receiveShadow />
          <mesh geometry={kit.breastplate} material={kit.joint} userData={under} />
          <mesh geometry={kit.emblemPanel} material={kit.emblem} userData={under} />
          <ArmRig kit={kit} wear={wear} side={-1} shoulder={nearShoulder} elbow={nearElbow} />
          <ArmRig kit={kit} wear={wear} side={1} shoulder={farShoulder} elbow={farElbow} />

          <mesh geometry={kit.disc} material={kit.joint} position={[0, 0.58, 0]} scale={[0.112, 0.2, 0.112]} />
          {[0.555, 0.6, 0.645].map((y) => (
            <mesh key={y} geometry={kit.ring} material={kit.silver} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.122, 0.122, 0.11]} />
          ))}
          <group ref={neck} position={[0, 0.66, 0]}>
            <group position={[0, 0.4, 0.02]}>
              <mesh geometry={kit.head} material={kit.ceramic} castShadow receiveShadow />
              <mesh geometry={kit.visor} material={kit.glass} />
              <mesh geometry={kit.visorRim} material={kit.silver} />
              <mesh geometry={kit.facePanel} material={kit.face} renderOrder={2} />
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 0.445, 0, -0.02]} rotation={[0, 0, Math.PI / 2]}>
                  <mesh geometry={kit.disc} material={kit.silver} scale={[0.115, 0.05, 0.115]} />
                  <mesh geometry={kit.disc} material={kit.ceramic} scale={[0.088, 0.075, 0.088]} />
                </group>
              ))}
            </group>
          </group>
        </group>

        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} geometry={kit.ring} material={i % 2 ? kit.silver : kit.joint} position={[0, -0.49 - i * 0.045, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.21 + i * 0.006, 0.17, 0.2]} userData={under} />
        ))}
        <mesh geometry={kit.disc} material={kit.joint} position={[0, -0.56, 0]} scale={[0.18, 0.24, 0.145]} userData={under} />
        <mesh geometry={kit.hip} material={kit.ceramic} position={[0, -0.76, 0]} castShadow receiveShadow />
        <mesh geometry={kit.ring} material={kit.silver} position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.125} />
      </group>
    </group>
  );
}
