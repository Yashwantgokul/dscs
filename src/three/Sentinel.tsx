"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { fingerprint, resample } from "@/lib/mark";
import { live } from "./live";
import { damp, stage, type Pose } from "./stage";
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

function emblemTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.translate(256, 256);
  g.scale(182, -182);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = "#0a0a0a";
  g.lineWidth = 0.062;
  for (const ridge of fingerprint({ rings: 7, inner: 0.09, spacing: 0.118 })) {
    const pts = resample(ridge.points, 50);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    if (ridge.pad) {
      g.beginPath();
      g.arc(pts[49][0], pts[49][1], 0.058, 0, 7);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Sentinel's eyes: light behind glass, drawn as distance fields so they can change shape. */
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
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec2 uLook; uniform float uOpen, uSmile, uScan, uPower, uTime;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      float eye(vec2 p){
        float h = mix(0.012, 0.19, uOpen);
        float open = box(p, vec2(0.092, h), min(0.09, h));
        vec2 q = p + vec2(0.0, 0.10);
        float arc = abs(length(q) - 0.15) - 0.034;
        arc = max(arc, -q.y + 0.03);
        return mix(open, arc, uSmile);
      }
      void main(){
        vec2 p = (vUv * 2.0 - 1.0) * vec2(1.32, 1.0) - uLook;
        p /= 1.42;
        float d = min(eye(p - vec2(-0.33, 0.0)), eye(p - vec2(0.33, 0.0)));
        float aa = fwidth(d) + 0.004;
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
      map: emblemTexture(),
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

function ArmRig({ kit, side, shoulder, elbow }: { kit: Kit; side: 1 | -1; shoulder: RefObject<THREE.Group | null>; elbow: RefObject<THREE.Group | null> }) {
  return (
    <group position={[side * 0.6, 0.3, 0]}>
      <mesh geometry={kit.sphere} material={kit.joint} position={[-side * 0.09, 0, 0]} scale={0.115} />
      <group ref={shoulder}>
        <mesh geometry={kit.shoulder} material={kit.ceramic} castShadow receiveShadow />
        <mesh geometry={kit.ring} material={kit.silver} position={[0, -0.158, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.074} />
        <mesh geometry={kit.upperArm} material={kit.ceramic} position={[0, -0.12, 0]} castShadow receiveShadow />
        <group ref={elbow} position={[0, -0.56, 0]}>
          <mesh geometry={kit.sphere} material={kit.joint} scale={0.071} castShadow />
          <mesh geometry={kit.disc} material={kit.silver} rotation={[0, 0, Math.PI / 2]} scale={[0.05, 0.15, 0.05]} />
          <mesh geometry={kit.forearm} material={kit.ceramic} position={[0, -0.02, 0]} castShadow receiveShadow />
          <mesh geometry={kit.ring} material={kit.silver} position={[0, -0.482, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.062} />
          <mesh geometry={kit.sphere} material={kit.joint} position={[0, -0.52, 0]} scale={0.046} />
          <group position={[0, -0.62, 0]} rotation={[0, -side * 0.9, 0]} scale={1.25}>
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

/* ---------- Behaviour ---------- */

export function Sentinel() {
  const kit = useKit();
  const root = useRef<THREE.Group>(null);
  const float = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const nearShoulder = useRef<THREE.Group>(null);
  const nearElbow = useRef<THREE.Group>(null);
  const farShoulder = useRef<THREE.Group>(null);
  const farElbow = useRef<THREE.Group>(null);
  const mind = useRef({
    near: { ...rest },
    far: { ...rest },
    nod: 0,
    lean: 0,
    tiltHead: 0,
    glance: 0,
    rise: 0,
    wake: 0,
    blinkAt: 2,
    greeted: false,
  });

  useFrame((state, delta) => {
    const g = root.current;
    if (!g || !float.current || !torso.current || !neck.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const m = mind.current;
    const s = live.sentinel;
    const still = stage.reduced;
    const rate = still ? 1000 : 4.2;

    // Entrance: rise into frame, then the eyes come on.
    const entering = stage.revealed ? 1 : 0;
    m.rise = still ? 1 : damp(m.rise, entering, 1.9, dt);
    m.wake = still ? 1 : damp(m.wake, m.rise > 0.82 ? 1 : 0, 5, dt);
    if (!m.greeted && m.wake > 0.6) {
      m.greeted = true;
      if (!still && !stage.reaction.pose && s.pose === "idle") stage.reaction = { pose: "wave", until: performance.now() + 3200 };
    }

    g.visible = s.present && m.rise > 0.002;
    if (!g.visible) return;
    g.position.set(s.x, s.y - (1 - m.rise) * 2.4 * s.scale, 0.4);
    g.scale.setScalar(s.scale);
    g.rotation.y = s.turn;

    const pose = POSES[s.pose];
    for (const side of ["near", "far"] as const) {
      for (const key of ["lift", "out", "bend", "fold", "twist"] as const) {
        m[side][key] = damp(m[side][key], pose[side][key], rate, dt);
      }
    }
    m.nod = damp(m.nod, pose.nod, rate, dt);
    m.lean = damp(m.lean, pose.lean, rate, dt);
    m.tiltHead = damp(m.tiltHead, pose.tiltHead, rate, dt);

    const breath = still ? 0 : Math.sin(t * 1.35);
    const wave = !still && s.pose === "wave" ? Math.sin(t * 8.5) * 0.24 : 0;
    const cheer = !still && s.pose === "celebrate" ? Math.sin(t * 9) : 0;
    float.current.position.y = breath * 0.022 + Math.abs(cheer) * 0.07;
    float.current.rotation.z = still ? 0 : Math.sin(t * 0.7) * 0.008;

    // Eyes lead, head follows, body last. That order is what makes it feel attentive.
    const lookX = live.look.x;
    const lookY = live.look.y;
    torso.current.rotation.set(m.lean - lookY * 0.03, lookX * 0.13, 0);
    torso.current.scale.set(1 + breath * 0.004, 1, 1 + breath * 0.012);
    // While holding something, attention is split between it and the visitor.
    const glance = s.pose === "hold" ? -0.22 : 0;
    m.glance = damp(m.glance, glance, rate, dt);
    neck.current.rotation.set(m.nod - lookY * 0.24, lookX * 0.46 - s.turn * 0.35 + m.glance, m.tiltHead - lookX * 0.05);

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

    // Face
    const u = kit.face.uniforms;
    let open = 1;
    if (!still) {
      const since = t - m.blinkAt;
      if (since > 0 && since < 0.2) open = Math.abs(since / 0.1 - 1);
      if (since >= 0.2) m.blinkAt = t + (Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 3.8);
    }
    const happy = s.pose === "celebrate" || s.pose === "wave" ? 1 : 0;
    u.uOpen.value = open * (s.pose === "scan" ? 0.62 : 1);
    u.uSmile.value = damp(u.uSmile.value, happy, rate * 2, dt);
    u.uScan.value = damp(u.uScan.value, s.pose === "scan" && !still ? 1 : 0, rate, dt);
    u.uLook.value.set(lookX * 0.2, lookY * 0.16);
    u.uPower.value = m.wake;
    u.uTime.value = t;
  });

  return (
    <group ref={root} visible={false}>
      <group ref={float} position={[0, 0, 0]}>
        <group ref={torso}>
          <mesh geometry={kit.chest} material={kit.ceramic} castShadow receiveShadow />
          <mesh geometry={kit.breastplate} material={kit.joint} />
          <mesh geometry={kit.emblemPanel} material={kit.emblem} />
          <ArmRig kit={kit} side={-1} shoulder={nearShoulder} elbow={nearElbow} />
          <ArmRig kit={kit} side={1} shoulder={farShoulder} elbow={farElbow} />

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
          <mesh key={i} geometry={kit.ring} material={i % 2 ? kit.silver : kit.joint} position={[0, -0.49 - i * 0.045, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.21 + i * 0.006, 0.17, 0.2]} />
        ))}
        <mesh geometry={kit.disc} material={kit.joint} position={[0, -0.56, 0]} scale={[0.18, 0.24, 0.145]} />
        <mesh geometry={kit.hip} material={kit.ceramic} position={[0, -0.76, 0]} castShadow receiveShadow />
        <mesh geometry={kit.ring} material={kit.silver} position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.125} />
      </group>
    </group>
  );
}
