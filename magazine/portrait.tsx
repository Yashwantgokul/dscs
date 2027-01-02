/**
 * Byte's portraits for print: the magazine's front and back cover, the playbook's cover, both sides of the member card and the badge, with nothing behind him.
 * `draw.mjs` runs this in Chrome. The poses, the camera and the lights are all here. A picture covers the whole page, bleed included.
 */
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { ArmRig, emblemTexture, palmShape, useKit } from "@/three/Byte";
import { shapeHood } from "@/three/hood";
import { HoodieBody, collar as collarShape, useHoodie } from "@/three/Hoodie";
import { skin } from "@/three/surfaces";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { tile, side } = (window as any).CFG as { tile: [number, number, number, number, number, number]; side: "front" | "back" | "flag" | "beside" | "thumb" | "badge" };
/** On the member card he stands in the dark, behind everything else. */
const dark = side === "beside" || side === "thumb";
/** On the badge he wears his hood, and his eyes and one of his lights are yellow. */
const hooded = side === "badge", YELLOW = "#ffcc12";

/** Knuckle and joint say how far a finger is folded. `lean` tips it sideways and `at` moves its root, to cross two of them. */
type Finger = { knuckle: number; joint: number; lean?: number; at?: [number, number, number] };
const folded: Finger[] = [{ knuckle: 1.5, joint: 1.9 }, { knuckle: 1.55, joint: 1.9 }, { knuckle: 1.6, joint: 1.9 }];
type Pose = {
  turn: number; nod: number; look: number; tilt: number; eyes: [number, number]; happy?: number;
  /** The raised hand: where its wrist is, how it is turned, how big it is, and where the elbow points. */
  hand: { wrist: THREE.Vector3; yaw: number; roll: number; pitch: number; size: number; elbow: THREE.Vector3 };
  /** Index first. */
  fingers: Finger[];
  thumb?: { turn: [number, number, number]; at: [number, number, number]; joint?: number };
};
const POSES: Record<typeof side, Pose> = {
  /** A finger to his visor. */
  front: {
    turn: -0.1, nod: 0.05, look: 0.06, tilt: 0.09, eyes: [0, 0.16],
    hand: { wrist: V(0.03, 0.48, 0.6), yaw: -1.15, roll: 0.03, pitch: 0, size: 1.8, elbow: V(-1, -1.5, 0.3) },
    fingers: [{ knuckle: 0.02, joint: 0.06, at: [0.04, -0.056, 0] }, ...folded],
  },
  /** From behind, looking back over his shoulder, with his fingers crossed. */
  back: {
    turn: Math.PI, nod: 0.04, look: -2.42, tilt: 0.05, eyes: [0, 0.05],
    hand: { wrist: V(-0.12, -0.37, -0.6), yaw: 0.1, roll: -0.42, pitch: 0, size: 1.7, elbow: V(-1, -0.4, -0.1) },
    fingers: [{ knuckle: 0.02, joint: 0.1, lean: -0.3, at: [0.044, -0.058, 0.014] }, { knuckle: -0.02, joint: 0.06, lean: 0.14, at: [0.014, -0.066, -0.012] }, ...folded.slice(1)],
  },
  /** Holding up the flag on the cover of the CTF playbook. */
  flag: {
    turn: 0, nod: -0.05, look: -0.12, tilt: 0.07, eyes: [0, 0.05], happy: 1,
    hand: { wrist: V(-1, 0.14, 0.36), yaw: Math.PI, roll: -Math.PI / 2, pitch: 0, size: 1.85, elbow: V(-0.15, -1, -0.1) },
    fingers: [{ knuckle: 1.15, joint: 1.75 }, { knuckle: 1.15, joint: 1.75 }, { knuckle: 1.15, joint: 1.75 }, { knuckle: 1.15, joint: 1.75 }],
    thumb: { turn: [-1.15, 0, -0.25], at: [0.052, -0.045, 0.02], joint: 1.2 },
  },
  /** On the front of the member card, leaning in from the right behind the photo. */
  beside: {
    turn: -0.3, nod: 0.03, look: -0.12, tilt: 0.32, eyes: [0, 0.04], happy: 1,
    hand: { wrist: V(-0.72, -0.72, 0.15), yaw: 0, roll: Math.PI, pitch: 0, size: 1.7, elbow: V(-1, 0, -0.4) },
    fingers: [{ knuckle: 0.3, joint: 0.4 }, { knuckle: 0.35, joint: 0.45 }, { knuckle: 0.4, joint: 0.5 }, { knuckle: 0.45, joint: 0.55 }],
  },
  /** On the back of the member card, with his thumb up. The fist is sculpted, see `Fist`. */
  thumb: {
    turn: -0.22, nod: 0.03, look: -0.1, tilt: 0.3, eyes: [0, 0.04], happy: 1,
    hand: { wrist: V(-0.62, 0.24, 0.5), yaw: 0, roll: 0, pitch: 0, size: 1, elbow: V(-0.4, -1, -0.1) },
    fingers: [...folded, folded[2]],
  },
  /** On the community badge, hood up and a finger to his visor: you did not see him. */
  badge: {
    turn: -0.1, nod: 0.1, look: 0.04, tilt: 0.07, eyes: [0, 0.1],
    hand: { wrist: V(0.03, 0.44, 0.66), yaw: -1.15, roll: 0.03, pitch: 0, size: 1.8, elbow: V(-1, -1.5, 0.3) },
    fingers: [{ knuckle: 0.02, joint: 0.06, at: [0.04, -0.056, 0] }, ...folded],
  },
};
const POSE = POSES[side];
const CAMERA = hooded ? { from: V(0, 0.55, 9), at: V(0, 0.55, 0), tall: 2.5 } : side === "beside" ? { from: V(-0.76, 0.76, 9), at: V(-0.76, 0.76, 0), tall: 2.3 } : side === "thumb" ? { from: V(-0.79, 0.73, 9), at: V(-0.79, 0.73, 0), tall: 2.65 } : side === "flag" ? { from: V(-0.2, 0.42, 9), at: V(-0.2, 0.42, 0), tall: 6.9 } : { from: V(0, 0.478, 9), at: V(0, 0.478, 0), tall: 2.6 };

/** Bends an arm so its wrist lands on `wrist`, with the elbow towards `pole`. */
function bend(shoulder: THREE.Object3D, elbow: THREE.Object3D, from: THREE.Vector3, wrist: THREE.Vector3, pole: THREE.Vector3) {
  const A = 0.56, B = 0.52, to = wrist.clone().sub(from), d = Math.min(A + B - 0.01, to.length()), dir = to.normalize();
  const out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const cos = (A * A + d * d - B * B) / (2 * A * d), down = V(0, -1, 0);
  const at = dir.clone().multiplyScalar(A * cos).addScaledVector(out, A * Math.sqrt(1 - cos * cos));
  const lower = dir.clone().multiplyScalar(d).sub(at).normalize();
  shoulder.quaternion.setFromUnitVectors(down, at.clone().normalize());
  elbow.quaternion.setFromUnitVectors(down, lower.applyQuaternion(shoulder.quaternion.clone().invert()));
}

/** The pole goes through the middle of the closed hand. */
const POLE = { x: POSES.flag.hand.wrist.x - 0.293, z: POSES.flag.hand.wrist.z + 0.066, radius: 0.02, top: 2.7, foot: -1.5 };
/** One square of the flag, and its size in squares: 16 by 8, with a hem of half a square. */
const SQUARE = 0.125, ACROSS = 17, DOWN = 9;

/**
 * The flag. Each row is two bytes, read from left to right: a white square is 1 and a black one is 0.
 * `CFG.message` is what it says, 16 letters.
 */
function Flag() {
  const [cloth, geometry] = useMemo(() => {
    const message: string = (window as any).CFG.message, k = 120, canvas = document.createElement("canvas");
    if (!/^[ -~]{16}$/.test(message)) throw new Error("The flag holds exactly 16 plain letters.");
    canvas.width = ACROSS * k; canvas.height = DOWN * k;
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#0d0d0d"; g.fillRect(0, 0, canvas.width, canvas.height);
    // Thin lines between the squares, so they can be counted.
    g.strokeStyle = "#4a4a4a"; g.lineWidth = 3;
    for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo((0.5 + i) * k, 0.5 * k); g.lineTo((0.5 + i) * k, 8.5 * k); g.stroke(); }
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0.5 * k, (0.5 + i) * k); g.lineTo(16.5 * k, (0.5 + i) * k); g.stroke(); }
    g.fillStyle = "#fff";
    [...message].forEach((letter, n) => [...letter.charCodeAt(0).toString(2).padStart(8, "0")].forEach((bit, i) => {
      if (bit === "1") g.fillRect((0.5 + (n % 2) * 8 + i) * k + 5, (0.5 + (n >> 1)) * k + 5, k - 10, k - 10);
    }));
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
    const w = ACROSS * SQUARE, h = DOWN * SQUARE, sheet = new THREE.PlaneGeometry(w, h, 340, 180), at = sheet.attributes.position;
    // Wind: still at the pole, and rolling more and more towards the free end.
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i) / w + 0.5, y = at.getY(i) / h, loose = Math.min(1, x * 1.6), wave = x * 9.5 - y * 1.1;
      at.setXYZ(i, x * w * 0.985, y * h - 0.045 * x * x + 0.022 * loose * Math.sin(wave * 0.9 + 0.8), 0.085 * loose * Math.sin(wave));
    }
    sheet.computeVertexNormals();
    return [new THREE.MeshPhysicalMaterial({ map, side: THREE.DoubleSide, roughness: 0.6, sheen: 0.25, sheenRoughness: 0.4, specularIntensity: 0.4, emissive: "#fff", emissiveMap: map, emissiveIntensity: 0.3 }), sheet];
  }, []);
  const metal = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#0e0e0e", metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }), []);
  return (
    <group position={[POLE.x, 0, POLE.z]}>
      <mesh material={metal} position={[0, (POLE.top + POLE.foot) / 2, 0]} castShadow><cylinderGeometry args={[POLE.radius, POLE.radius, POLE.top - POLE.foot, 96]} /></mesh>
      <mesh material={metal} position={[0, POLE.top + 0.03, 0]}><sphereGeometry args={[0.05, 96, 64]} /></mesh>
      <mesh geometry={geometry} material={cloth} position={[0.01, POLE.top - 0.05 - (DOWN * SQUARE) / 2, 0]} castShadow receiveShadow />
    </group>
  );
}

/** Where the thumbs-up fist is, how it is turned, and half the side of the block it is cut from. */
const FIST = { at: V(-0.6, 0.45, 0.62), turn: [0.05, 0.3, 0.06] as const, half: 0.4 };

/** A gloved fist with the thumb up, seen from the knuckles: four rolled fingers, one above the other, and a thick thumb on top. */
function Fist({ material }: { material: THREE.Material }) {
  const fist = useMemo(() => {
    const N = 130, cubes = new MarchingCubes(N, material, false, false, 90000), p = V(0, 0, 0);
    /** How far `p` is from a rod from `a` to `b`, whose thickness goes from `ra` to `rb`. */
    const rod = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number) => {
      const ab = b.clone().sub(a), n = ab.lengthSq();
      return () => {
        const t = THREE.MathUtils.clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / n, 0, 1);
        return Math.hypot(p.x - a.x - ab.x * t, p.y - a.y - ab.y * t, p.z - a.z - ab.z * t) - ra - (rb - ra) * t;
      };
    };
    /** Joins two shapes, with a soft crease `k` wide. */
    const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
    // Each finger runs across the front and folds back into the palm on the right.
    const fingers = [[0.088, 0.112, 0.046], [0.018, 0.118, 0.045], [-0.05, 0.11, 0.043], [-0.112, 0.092, 0.039]].map(([y, x, r]) => [
      rod(V(-0.082, y, 0.03), V(x - 0.03, y - 0.008, 0.055), r, r), rod(V(x - 0.03, y - 0.008, 0.055), V(x - 0.02, y - 0.012, -0.06), r, r * 0.9),
    ]);
    const palm = [rod(V(-0.05, 0.05, -0.07), V(-0.03, -0.08, -0.07), 0.095, 0.085), rod(V(-0.03, -0.08, -0.07), V(-0.015, -0.22, -0.13), 0.08, 0.084)];
    const thumb = [rod(V(-0.03, 0.08, -0.045), V(-0.032, 0.2, -0.03), 0.066, 0.056), rod(V(-0.032, 0.2, -0.03), V(-0.046, 0.262, -0.036), 0.056, 0.052)];
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      p.set(x, y, z).multiplyScalar(2 / N).subScalar(1).multiplyScalar(FIST.half);
      let d = 1;
      for (const [across, back] of fingers) d = join(d, join(across(), back(), 0.012), 0.014);
      d = join(d, join(palm[0](), palm[1](), 0.05), 0.03);
      d = join(d, join(thumb[0](), thumb[1](), 0.05), 0.024);
      cubes.field[i] = -d * 1000;
    }
    cubes.isolation = 0;
    cubes.update();
    cubes.castShadow = cubes.receiveShadow = true;
    cubes.frustumCulled = false;
    return cubes;
  }, [material]);
  return <primitive object={fist} position={FIST.at} rotation={[...FIST.turn]} scale={FIST.half} />;
}

function Portrait() {
  const kit = useKit();
  const print = useMemo(() => emblemTexture("#ffffff"), []);
  const wear = useHoodie(print);
  const [root, neck, sL, eL, sR, eR, collar] = Array.from({ length: 7 }, () => useRef<any>(null));
  const count = useRef(0);
  const glove = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#5c5c5c", roughness: 0.5, sheen: 0.5, sheenRoughness: 0.5, specularIntensity: 0.6 }), []);

  useFrame(({ gl, scene, camera }) => {
    root.current.rotation.y = POSE.turn;
    root.current.traverse((o: any) => { if (o.userData.under) o.visible = false; });
    neck.current.rotation.set(POSE.nod, POSE.look, POSE.tilt);
    // From the front, only ragged ends of the folded hood would show beside his neck.
    root.current.traverse((o: any) => { if (o.geometry === wear.hood) o.visible = side === "back" || hooded; });
    if (hooded && !count.current) {
      // The hood turns with his head, round the top of his neck.
      neck.current.updateMatrix();
      shapeHood(wear.hood, 1, neck.current.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.66, 0)));
    }

    sR.current.rotation.set(-0.06, 0, 0.17);
    eR.current.rotation.set(-0.32, 0, 0);
    const { wrist, yaw, roll, pitch, size, elbow } = POSE.hand;
    bend(sL.current, eL.current, V(-0.6, 0.3, 0), wrist, elbow);
    root.current.updateWorldMatrix(true, true);

    // The hand points up whatever the forearm does, hinged at the wrist.
    const hand = eL.current.children.find((c: any) => c.type === "Group" && c.children.length === 6);
    const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, Math.PI + roll, "YXZ"));
    const arm = sL.current.quaternion.clone().multiply(eL.current.quaternion).invert();
    hand.quaternion.copy(arm.multiply(turned));
    // Mirrored, or the thumb would be on the wrong side.
    hand.scale.set(size, size, -size);
    hand.position.copy(V(0, -0.085 * size, 0).applyQuaternion(hand.quaternion)).add(V(0, -0.51, 0));
    if (side === "thumb") hand.visible = false;
    const groups = hand.children.filter((c: any) => c.type === "Group");
    // On this hand the index finger is the last of the four.
    groups.slice(0, 4).reverse().forEach((f: any, i: number) => {
      const { knuckle, joint, lean = 0, at } = POSE.fingers[i];
      f.rotation.set(-knuckle, 0, lean, "ZYX");
      if (at) f.position.set(...at);
      f.children.find((c: any) => c.type === "Group").rotation.x = -joint;
    });
    // The thumb lies across the folded fingers.
    groups[4].rotation.set(...(POSE.thumb?.turn ?? [-0.45, 0, -0.85]));
    groups[4].position.set(...(POSE.thumb?.at ?? [0.05, -0.02, 0.035]));
    if (POSE.thumb?.joint) groups[4].children[0].children.find((c: any) => c.type === "Group").rotation.x = -POSE.thumb.joint;

    wear.print.emissiveIntensity = 0.5;
    const u = kit.face.uniforms;
    u.uPower.value = dark ? 0.86 : 1; u.uOpen.value = 1; u.uSmile.value = POSE.happy ?? 0; u.uLook.value.set(...POSE.eyes);
    gl.render(scene, camera);
    if (++count.current === 12) (window as any).DONE = true;
  }, 1);

  useMemo(() => {
    // Finer than on the site, because a page is printed much larger than a screen shows him.
    kit.palm = skin(palmShape, 160, 120);
    kit.finger = new THREE.CapsuleGeometry(0.0155, 0.05, 24, 48);
    kit.sphere = new THREE.SphereGeometry(1, 96, 64);
    kit.disc = new THREE.CylinderGeometry(1, 1, 1, 160);
    kit.ring = new THREE.TorusGeometry(1, 0.13, 32, 200);
    const open = collarShape(hooded ? 1 : 0), end = V(0, 0, 0);
    // The roll of the collar does not quite meet itself. Up close light shows through the slit, so here its end is drawn over to its start.
    const closed: typeof open = (u, v, out) => open(u, v, out).lerp(open(u, v - 1, end), THREE.MathUtils.smoothstep(v, 0.8, 1));
    wear.collar = skin(side === "flag" || dark || hooded ? closed : open, 440, 120);
    wear.fabric.side = THREE.DoubleSide;
    // The playbook's brighter room would turn his glass and his hoodie grey.
    if (side === "flag") {
      Object.assign(kit.glass, { specularIntensity: 0.4, clearcoat: 0.4, metalness: 0 });
      for (const m of [wear.fabric, wear.rib, wear.cuffRib]) Object.assign(m, { sheen: 0.6, specularIntensity: 0.4 });
    }
    // Lays a picture straight across a curved panel, `size` wide and high, so its shapes stay true.
    const flat = (g: THREE.BufferGeometry, size: (w: number, h: number) => [number, number]) => {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!, at = g.attributes.position, [w, h] = size(max.x - min.x, max.y - min.y);
      for (let i = 0; i < at.count; i++) g.attributes.uv.setXY(i, 0.5 + (at.getX(i) - (min.x + max.x) / 2) / w, 0.5 + (at.getY(i) - (min.y + max.y) / 2) / h);
    };
    flat(kit.facePanel, (w, h) => [w, h]);
    flat(wear.emblem, (_, h) => [h, h]);
    // His name is on his back, so it runs the other way. Its picture is four times as wide as it is high.
    flat(wear.name, (w) => [-w * 0.9, (w * 0.9) / 4]);
  }, [kit, wear]);

  useMemo(() => {
    if (side === "flag" || dark) return;
    if (hooded) {
      // Narrowed eyes, low at the nose and high at the temples.
      const plain = kit.face.fragmentShader;
      kit.face.fragmentShader = plain.replace("float d = min(eye(p - vec2(-0.33, 0.0)), eye(p - vec2(0.33, 0.0)));", "vec2 q = vec2(abs(p.x) - 0.33, p.y); float d = max(box(q, vec2(0.235, 0.15), 0.06), (q.y - 0.02 - 0.44 * q.x) / 1.093);")
        .replace("vec4(vec3(1.0), a)", "vec4(mix(vec3(1.0, 0.72, 0.03), vec3(1.0, 0.86, 0.3), core), a)");
      if (!kit.face.fragmentShader.includes("vec2 q = vec2(abs(p.x) - 0.33, p.y);") || !kit.face.fragmentShader.includes("0.72")) throw new Error("Byte's face has changed: the narrowed eyes no longer fit it.");
      return;
    }
    // A wink: the eye on the viewer's right is the smiling one.
    const shader = kit.face.fragmentShader;
    kit.face.fragmentShader = shader.replace("float eye(vec2 p){", "float eye(vec2 p, float smile){").replace("mix(open, arc, uSmile)", "mix(open, arc, smile)")
      .replace("eye(p - vec2(-0.33, 0.0))", "eye(p - vec2(-0.33, 0.0), 0.0)").replace("eye(p - vec2(0.33, 0.0))", "eye(p - vec2(0.33, 0.0), 1.0)");
    if (!kit.face.fragmentShader.includes("0.0), 1.0)")) throw new Error("Byte's face has changed: the wink no longer fits it.");
  }, [kit]);

  return (
    <group ref={root}>
      <HoodieBody kit={wear} collar={collar} />
      <mesh geometry={kit.hip} material={kit.ceramic} position={[0, -0.76, 0]} />
      <mesh geometry={kit.ring} material={kit.silver} position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.125} />
      <ArmRig kit={kit} wear={wear} side={-1} shoulder={sL} elbow={eL} />
      {side === "thumb" && <Fist material={glove} />}
      <ArmRig kit={kit} wear={wear} side={1} shoulder={sR} elbow={eR} />
      <mesh geometry={kit.disc} material={kit.joint} position={[0, 0.58, 0]} scale={[0.112, 0.2, 0.112]} />
      {[0.555, 0.6, 0.645].map((y) => <mesh key={y} geometry={kit.ring} material={kit.silver} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.122, 0.122, 0.11]} />)}
      <group ref={neck} position={[0, 0.66, 0]}>
        <group position={[0, 0.4, 0.02]}>
          <mesh geometry={kit.head} material={kit.ceramic} castShadow receiveShadow />
          <mesh geometry={kit.visor} material={kit.glass} />
          <mesh geometry={kit.visorRim} material={kit.silver} />
          <mesh geometry={kit.facePanel} material={kit.face} renderOrder={2} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.445, 0, -0.02]} rotation={[0, 0, Math.PI / 2]}>
              <mesh geometry={kit.disc} material={kit.silver} scale={[0.115, 0.05, 0.115]} />
              <mesh geometry={kit.disc} material={kit.ceramic} scale={[0.088, 0.075, 0.088]} />
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

/** A soft light from the front. It is six lights side by side, which makes its shadows soft. */
const Key = ({ at: [x, y, z], power, reach = 1.6, bias = 0.02 }: { at: [number, number, number]; power: number; reach?: number; bias?: number }) => (
  <>
    {Array.from({ length: 6 }, (_, i) => (
      <directionalLight key={i} position={[x + Math.cos(i * 1.05) * 0.9, y + Math.sin(i * 1.05) * 0.9, z + Math.cos(i * 2.1) * 0.6]} intensity={power / 6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={bias} shadow-radius={5}>
        <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach + 0.2, 0.2 - reach, 0.1, 20]} />
      </directionalLight>
    ))}
  </>
);

/** A dark room with a light behind him on either side, so mostly his edges show. */
const Night = () => (
  <>
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={["#3c3c3c"]} />
      <Lightformer form="rect" intensity={1.5} position={[-3, 5, 3]} target={[0, 0.8, 0]} scale={[5, 3, 1]} />
      <Lightformer form="rect" intensity={5} position={[-5, 2.5, -3]} target={[0, 0.8, 0]} scale={[2, 6, 1]} />
      <Lightformer form="rect" intensity={3} position={[5, 3, -3]} target={[0, 0.8, 0]} scale={[2, 6, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
    </Environment>
    <Key at={[-4, 5, 5]} power={0.95} bias={0.06} />
    <directionalLight position={[-5, 3.5, -4]} intensity={2.2} />
    <directionalLight position={[4, 5, -4]} intensity={1.6} />
  </>
);

/** Lit from behind for the badge: yellow from the left, white from the right, and just enough in front to read him. */
const Reveal = () => (
  <>
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={["#262626"]} />
      <Lightformer form="rect" intensity={2.2} position={[-2.5, 5, 4]} target={[0, 0.8, 0]} scale={[4, 2, 1]} />
      <Lightformer form="rect" color={YELLOW} intensity={9} position={[-5, 2, -2.5]} target={[0, 0.8, 0]} scale={[2, 6, 1]} />
      <Lightformer form="rect" intensity={8} position={[5, 2.5, -2.5]} target={[0, 0.8, 0]} scale={[2, 6, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
    </Environment>
    <Key at={[-2.5, 5, 6]} power={1.5} bias={0.04} />
    <directionalLight color={YELLOW} position={[-5, 2.5, -3.5]} intensity={7} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}>
      <orthographicCamera attach="shadow-camera" args={[-1.8, 1.8, 2, -1.6, 0.1, 20]} />
    </directionalLight>
    <directionalLight position={[5, 3.5, -3.5]} intensity={6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}>
      <orthographicCamera attach="shadow-camera" args={[-1.8, 1.8, 2, -1.6, 0.1, 20]} />
    </directionalLight>
  </>
);

/** One big soft light, and black flags at the sides that draw the edges of the white helmet. */
const Studio = () => (
  <>
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={[side === "flag" ? "#d0d0d0" : "#8a8a8a"]} />
      <Lightformer form="rect" intensity={3.2} position={[-3, 5, 3]} target={[0, 0.8, 0]} scale={[6, 4, 1]} />
      <Lightformer form="rect" intensity={2.6} position={[4.5, 2.4, 5]} target={[0, 0.8, 0]} scale={[1.1, 4.5, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[-6, 0.5, -1.5]} rotation-y={Math.PI / 2} scale={[5, 9, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[6, 0.5, -1.5]} rotation-y={-Math.PI / 2} scale={[5, 9, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
    </Environment>
    <Key at={[-3.5, 8, 4]} power={side === "flag" ? 2.1 : 1.7} reach={side === "flag" ? 2.9 : 1.6} />
  </>
);

const fov = (2 * Math.atan(CAMERA.tall / 2 / CAMERA.from.z) * 180) / Math.PI;
createRoot(document.getElementById("r")!).render(
  <Canvas camera={{ position: CAMERA.from, fov, near: 1, far: 40 }} dpr={1} shadows={{ type: THREE.PCFShadowMap }}
    onCreated={({ camera }: any) => { camera.lookAt(CAMERA.at); camera.setViewOffset(...tile); }}
    gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}>
    {hooded ? <Reveal /> : dark ? <Night /> : <Studio />}
    <Portrait />
    {side === "flag" && <Flag />}
  </Canvas>);
