/**
 * Byte's portraits for the magazine's front and back cover, with nothing behind him. `build.mjs byte` runs
 * this in Chrome. The poses, the camera and the lights are all here. A picture covers the whole page, bleed included.
 */
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { ArmRig, emblemTexture, palmShape, useKit } from "@/three/Byte";
import { HoodieBody, collar as collarShape, useHoodie } from "@/three/Hoodie";
import { skin } from "@/three/surfaces";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { tile, side } = (window as any).CFG as { tile: [number, number, number, number, number, number]; side: "front" | "back" };

/** Knuckle and joint say how far a finger is folded. `lean` tips it sideways and `at` moves its root, to cross two of them. */
type Finger = { knuckle: number; joint: number; lean?: number; at?: [number, number, number] };
const folded: Finger[] = [{ knuckle: 1.5, joint: 1.9 }, { knuckle: 1.55, joint: 1.9 }, { knuckle: 1.6, joint: 1.9 }];
const POSES = {
  /** A finger to his visor. */
  front: {
    turn: -0.1, nod: 0.05, look: 0.06, tilt: 0.09, eyes: [0, 0.16],
    /** The raised hand: where its wrist is, how it is turned, how big it is, and where the elbow points. */
    hand: { wrist: V(0.03, 0.48, 0.6), yaw: -1.15, roll: 0.03, pitch: 0, size: 1.8, elbow: V(-1, -1.5, 0.3) },
    /** Index first. */
    fingers: [{ knuckle: 0.02, joint: 0.06, at: [0.04, -0.056, 0] }, ...folded] as Finger[],
  },
  /** From behind, looking back over his shoulder, with his fingers crossed. */
  back: {
    turn: Math.PI, nod: 0.04, look: -2.42, tilt: 0.05, eyes: [0, 0.05],
    hand: { wrist: V(-0.12, -0.37, -0.6), yaw: 0.1, roll: -0.42, pitch: 0, size: 1.7, elbow: V(-1, -0.4, -0.1) },
    fingers: [{ knuckle: 0.02, joint: 0.1, lean: -0.3, at: [0.044, -0.058, 0.014] }, { knuckle: -0.02, joint: 0.06, lean: 0.14, at: [0.014, -0.066, -0.012] }, ...folded.slice(1)] as Finger[],
  },
};
const POSE = POSES[side];
const CAMERA = { from: V(0, 0.478, 9), at: V(0, 0.478, 0), tall: 2.6 };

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

function Portrait() {
  const kit = useKit();
  const print = useMemo(() => emblemTexture("#ffffff"), []);
  const wear = useHoodie(print);
  const [root, neck, sL, eL, sR, eR, collar] = Array.from({ length: 7 }, () => useRef<any>(null));
  const count = useRef(0);

  useFrame(({ gl, scene, camera }) => {
    root.current.rotation.y = POSE.turn;
    root.current.traverse((o: any) => { if (o.userData.under) o.visible = false; });
    neck.current.rotation.set(POSE.nod, POSE.look, POSE.tilt);
    // From the front, only ragged ends of the folded hood would show beside his neck.
    root.current.traverse((o: any) => { if (o.geometry === wear.hood) o.visible = side === "back"; });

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
    const groups = hand.children.filter((c: any) => c.type === "Group");
    // On this hand the index finger is the last of the four.
    groups.slice(0, 4).reverse().forEach((f: any, i: number) => {
      const { knuckle, joint, lean = 0, at } = POSE.fingers[i];
      f.rotation.set(-knuckle, 0, lean, "ZYX");
      if (at) f.position.set(...at);
      f.children.find((c: any) => c.type === "Group").rotation.x = -joint;
    });
    // The thumb lies across the folded fingers.
    groups[4].rotation.set(-0.45, 0, -0.85);
    groups[4].position.set(0.05, -0.02, 0.035);

    wear.print.emissiveIntensity = 0.5;
    const u = kit.face.uniforms;
    u.uPower.value = 1; u.uOpen.value = 1; u.uSmile.value = 0; u.uLook.value.set(...POSE.eyes);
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
    wear.collar = skin(collarShape(0), 440, 120);
    wear.fabric.side = THREE.DoubleSide;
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
      <ArmRig kit={kit} wear={wear} side={-1} shoulder={sL} elbow={eL} />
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

const fov = (2 * Math.atan(CAMERA.tall / 2 / CAMERA.from.z) * 180) / Math.PI;
createRoot(document.getElementById("r")!).render(
  <Canvas camera={{ position: CAMERA.from, fov, near: 1, far: 40 }} dpr={1} shadows={{ type: THREE.PCFShadowMap }}
    onCreated={({ camera }: any) => { camera.lookAt(CAMERA.at); camera.setViewOffset(...tile); }}
    gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}>
    {/* A studio with one big soft light, and black flags at the sides that draw the edges of the white helmet. */}
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={["#8a8a8a"]} />
      <Lightformer form="rect" intensity={3.2} position={[-3, 5, 3]} target={[0, 0.8, 0]} scale={[6, 4, 1]} />
      <Lightformer form="rect" intensity={2.6} position={[4.5, 2.4, 5]} target={[0, 0.8, 0]} scale={[1.1, 4.5, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[-6, 0.5, -1.5]} rotation-y={Math.PI / 2} scale={[5, 9, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[6, 0.5, -1.5]} rotation-y={-Math.PI / 2} scale={[5, 9, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
    </Environment>
    {/* The key light is six lights side by side, which makes its shadows soft. */}
    {Array.from({ length: 6 }, (_, i) => (
      <directionalLight key={i} position={[-3.5 + Math.cos(i * 1.05) * 0.9, 8 + Math.sin(i * 1.05) * 0.9, 4 + Math.cos(i * 2.1) * 0.6]} intensity={1.7 / 6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5}>
        <orthographicCamera attach="shadow-camera" args={[-1.6, 1.6, 1.8, -1.4, 0.1, 20]} />
      </directionalLight>
    ))}
    <Portrait />
  </Canvas>);
