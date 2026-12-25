"use client";

import { useMemo, type RefObject } from "react";
import * as THREE from "three";
import { RIDGES, SAMPLES, formPositions } from "./forms";
import { hoodGeometry } from "./hood";
import { INK, chest } from "./print";
import { FRONT, loft, noise, normalAt, panel, patchUV, rim, skin, type Patch, type Surface } from "./surfaces";

/**
 * Byte's hoodie. Every piece is marked as cloth, which tells the opening
 * film to bring it in last, over the finished body.
 */
const cloth = { cloth: true };

/* ---------- Cut ---------- */

const bell = (x: number, centre: number, width: number) => Math.exp(-(((x - centre) / width) ** 2));
/** Creases: narrow along their crest and soft between, like heavy jersey. */
const crease = (x: number, y: number, wrap: number, seed: number) => 0.5 - Math.sqrt(noise(x, y, wrap, seed) ** 2 + 0.012);

const bodyShape = loft(
  [
    [0.33, -0.7, 0.86, 0],
    [0.4, -0.655, 0.84, 0.005],
    [0.468, -0.56, 0.82, 0.015],
    [0.492, -0.36, 0.8, 0.02],
    [0.515, -0.1, 0.78, 0.028],
    [0.565, 0.14, 0.74, 0.032],
    [0.612, 0.3, 0.66, 0.024],
    [0.55, 0.435, 0.64, 0.004],
    [0.33, 0.555, 0.76, -0.01],
    [0.17, 0.585, 0.9, -0.01],
  ],
  2.45,
  (u, v) => {
    const gather = bell(v, 0.14, 0.15) * 0.048 * crease(u * 15, v * 3.2, 15, 1);
    // Drag lines fan down and in from each armpit.
    const side = Math.abs(Math.cos(u * Math.PI * 2));
    const drag = bell(v, 0.52, 0.2) * side ** 1.5 * 0.044 * crease(u * 6 + 0.4, v * 9 + side * 2, 6, 4);
    const drape = 0.02 * noise(u * 5, v * 5, 5, 9);
    return gather + drag + drape;
  },
);

const sleeve = (seed: number, folds: number) => (u: number, v: number) => {
  const wave = noise(u * 4, v * 3, 4, seed) * 0.9;
  // Uneven from fold to fold, so the sleeve looks slept in rather than ribbed.
  const depth = 0.0085 * (0.65 + 0.6 * noise(u * 3, v * 5, 3, seed + 20));
  return depth * Math.sin(v * folds + wave * 4.2 + Math.cos(u * Math.PI * 2) * 1.1) * bell(v, 0.45, 0.42) + 0.009 * wave;
};
const upperSleeve = loft(
  [
    [0.0, -0.5, 1, 0],
    [0.095, -0.49, 1, 0],
    [0.128, -0.42, 1, 0],
    [0.138, -0.27, 1, 0],
    [0.155, -0.1, 1, 0],
    [0.176, 0.04, 1, 0],
    [0.166, 0.145, 1, 0],
    [0.1, 0.222, 1, 0],
    [0.0, 0.245, 1, 0],
  ],
  2.15,
  sleeve(3, 38),
);
const lowerSleeve = loft(
  [
    [0.07, -0.455, 1, 0],
    [0.112, -0.435, 1, 0],
    [0.146, -0.36, 1, 0],
    [0.143, -0.2, 1, 0],
    [0.13, -0.04, 1, 0],
    [0.095, 0.06, 1, 0],
    [0.0, 0.09, 1, 0],
  ],
  2.15,
  sleeve(7, 34),
);
const hem = loft(
  [
    [0.325, -0.795, 0.86, 0],
    [0.352, -0.79, 0.86, 0],
    [0.36, -0.74, 0.86, 0],
    [0.352, -0.685, 0.86, 0],
    [0.33, -0.675, 0.86, 0],
  ],
  2.4,
);
const cuff = loft(
  [
    [0.066, -0.535, 1, 0],
    [0.084, -0.53, 1, 0],
    [0.09, -0.49, 1, 0],
    [0.086, -0.44, 1, 0],
    [0.07, -0.435, 1, 0],
  ],
  2.1,
);

/** The collar. With the hood down, its fabric piles up behind the neck; worn, the pile goes. */
const collar = (up: number): Surface => (u, v, out) => {
  const a = u * Math.PI * 2;
  const b = v * Math.PI * 2;
  const back = 0.5 - 0.5 * Math.sin(a);
  const front = 1 - back;
  const pile = back ** 1.3 * (1 - 0.8 * up);
  const fold = 0.016 * noise(u * 9, v * 3, 9, 2) * (0.35 + back * (1 - 0.7 * up));
  const thick = 0.058 + 0.088 * pile + fold;
  const reach = 0.222 + 0.05 * back;
  const across = reach + Math.cos(b) * thick;
  const dip = -0.115 * front ** 5;
  return out.set(
    Math.cos(a) * across * 1.12,
    0.6 + dip + 0.02 * back * (1 - up) + Math.sin(b) * thick * (1.05 - 0.1 * front),
    Math.sin(a) * across + 0.035 * front - 0.03 * back,
  );
};

function collarGeometry() {
  const g = skin(collar(0), 110, 30);
  const worn = skin(collar(1), 110, 30);
  g.morphAttributes.position = [worn.attributes.position];
  g.morphAttributes.normal = [worn.attributes.normal];
  return g;
}

const POCKET: Patch = { v: 0.235, ru: 0.125, rv: 0.125, corner: 5, taper: 0.32 };
/** The back of the hoodie, as a surface of its own that faces forwards. */
const backShape: Surface = (u, v, out) => bodyShape(u + 0.5, v, out);
const NAME: Patch = { v: 0.51, ru: 0.138, rv: 0.052, corner: 40 };
const PRINT: Patch = { v: 0.515, ru: 0.102, rv: 0.152, corner: 40 };

/** Work out where each point of the mark is printed, so the 3D lines can lie on the ink. */
function tracePrint() {
  const mark = formPositions("fingerprint");
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let printed = 0;
  let drawn = 0;
  for (let c = 0; c < RIDGES * SAMPLES; c++) {
    const a = c * 3;
    const [u, v] = patchUV(PRINT, -mark[a] * INK, mark[a + 1] * INK);
    bodyShape(u, v, p).addScaledVector(normalAt(bodyShape, u, v, n), 0.006).toArray(chest.at, a);
    if (c % SAMPLES) {
      printed += Math.hypot(chest.at[a] - chest.at[a - 3], chest.at[a + 1] - chest.at[a - 2]);
      drawn += Math.hypot(mark[a] - mark[a - 3], mark[a + 1] - mark[a - 2]);
    }
  }
  chest.scale = printed / drawn;
}

/** BYTE, in the manner of the logo's own DSCS: letters 44 wide and 36 high. See LETTERS in mark.ts. */
const BYTE = [
  "M0 18V0H32Q42 0 42 9T32 18H0V36H34Q44 36 44 27T34 18H32",
  "M0 0V8Q0 18 10 18H34Q44 18 44 8V0M22 18V36",
  "M0 0H44M22 0V36",
  "M44 0H16Q0 0 0 16V20Q0 36 16 36H44M0 18H38",
];
function nameTexture() {
  const [line, gap] = [7, 60];
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  // Kept in ordinary memory, like the logo, so it survives a reset of the graphics driver.
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  const k = 960 / (gap * 3 + 44 + line);
  g.translate(512, 128);
  g.scale(k, k);
  g.translate(-(gap * 3 + 44) / 2, -18);
  g.lineWidth = line;
  g.strokeStyle = "#fff";
  for (const letter of BYTE) {
    g.stroke(new Path2D(letter));
    g.translate(gap, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A cord resting on the front of the hoodie, from under the hood down to its tip. */
function cord(side: 1 | -1) {
  const points: THREE.Vector3[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const v = 0.865 - t * 0.17;
    const u = FRONT - side * (0.026 + 0.016 * t + 0.004 * Math.sin(t * 5 + side));
    const p = bodyShape(u, v, new THREE.Vector3());
    points.push(p.addScaledVector(normalAt(bodyShape, u, v, n), 0.017 + 0.02 * (1 - t) ** 3));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tip = points[8].clone();
  const along = curve.getTangent(1);
  return {
    string: new THREE.TubeGeometry(curve, 40, 0.0088, 10),
    tip: tip.addScaledVector(along, 0.018),
    turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), along),
  };
}

/* ---------- Fabric ---------- */

function bump(draw: (g: CanvasRenderingContext2D, size: number) => void, x: number, y: number) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  draw(g, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  texture.anisotropy = 4;
  return texture;
}

const fleece = (x: number, y: number) =>
  bump((g, size) => {
    const image = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const knit = 128 + 46 * Math.sin((i % size) * 0.785) * Math.cos(Math.floor(i / size) * 0.785);
      const shade = knit + (noise(i * 1.7, i * 0.31, 9973) * 70) / 2;
      image.data.set([shade, shade, shade, 255], i * 4);
    }
    g.putImageData(image, 0, 0);
  }, x, y);

const ribbing = (count: number) =>
  bump((g, size) => {
    const ramp = g.createLinearGradient(0, 0, size, 0);
    ramp.addColorStop(0, "#000");
    ramp.addColorStop(0.5, "#fff");
    ramp.addColorStop(1, "#000");
    g.fillStyle = ramp;
    g.fillRect(0, 0, size, size);
  }, count, 1);

export type HoodieKit = ReturnType<typeof useHoodie>;

export function useHoodie(print: THREE.Texture) {
  return useMemo(() => {
    // Black, but with a soft sheen so the folds still read against a black page.
    const jersey = (map: THREE.Texture, scale: number, side: THREE.Side = THREE.FrontSide) =>
      new THREE.MeshPhysicalMaterial({
        side,
        color: "#151515",
        roughness: 0.92,
        metalness: 0,
        sheen: 1,
        sheenRoughness: 0.42,
        sheenColor: new THREE.Color("#9a9a9a"),
        bumpMap: map,
        bumpScale: scale,
        envMapIntensity: 0.9,
      });
    const ink = (map: THREE.Texture, glow: number) =>
      new THREE.MeshStandardMaterial({
        map,
        emissive: "#ffffff",
        emissiveMap: map,
        emissiveIntensity: glow,
        transparent: true,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    const cords = [cord(1), cord(-1)];
    tracePrint();
    return {
      fabric: jersey(fleece(26, 18), 0.6),
      lined: jersey(fleece(20, 14), 0.6, THREE.DoubleSide),
      rib: jersey(ribbing(64), 2.2),
      cuffRib: jersey(ribbing(26), 2.2),
      seam: new THREE.MeshStandardMaterial({ color: "#4a4a4a", roughness: 0.8 }),
      lace: new THREE.MeshStandardMaterial({ color: "#dedede", roughness: 0.75 }),
      metal: new THREE.MeshStandardMaterial({ color: "#c9c9c9", metalness: 1, roughness: 0.22 }),
      print: ink(print, 0),
      nameInk: ink(nameTexture(), 0.45),
      body: skin(bodyShape, 160, 110),
      hem: skin(hem, 96, 14),
      collar: collarGeometry(),
      hood: hoodGeometry(),
      pocket: panel(bodyShape, POCKET, 0.017, 0.014),
      pocketSeam: rim(bodyShape, { ...POCKET, ru: POCKET.ru * 0.94, rv: POCKET.rv * 0.93 }, 0.0024, 0.0175),
      emblem: panel(bodyShape, PRINT, 0.0045),
      name: panel(backShape, NAME, 0.0045),
      upper: skin(upperSleeve, 48, 60),
      lower: skin(lowerSleeve, 48, 64),
      cuff: skin(cuff, 48, 12),
      aglet: new THREE.CapsuleGeometry(0.0105, 0.034, 6, 12),
      cords,
    };
  }, [print]);
}

/* ---------- Pieces ---------- */

export function HoodieBody({ kit, collar }: { kit: HoodieKit; collar: RefObject<THREE.Mesh | null> }) {
  return (
    <>
      <mesh geometry={kit.body} material={kit.fabric} userData={cloth} castShadow receiveShadow />
      <mesh geometry={kit.hem} material={kit.rib} userData={cloth} castShadow receiveShadow />
      <mesh geometry={kit.pocket} material={kit.fabric} userData={cloth} receiveShadow />
      <mesh geometry={kit.pocketSeam} material={kit.seam} userData={cloth} />
      <mesh geometry={kit.emblem} material={kit.print} userData={cloth} />
      <mesh geometry={kit.name} material={kit.nameInk} userData={cloth} />
      <mesh geometry={kit.hood} material={kit.lined} userData={cloth} castShadow receiveShadow frustumCulled={false} />
      {/* Morph targets are only picked up when the mesh is constructed with its geometry. */}
      <mesh ref={collar} args={[kit.collar, kit.fabric]} userData={cloth} castShadow receiveShadow />
      {kit.cords.map((c, i) => (
        <group key={i}>
          <mesh geometry={c.string} material={kit.lace} userData={cloth} castShadow />
          <mesh geometry={kit.aglet} material={kit.metal} position={c.tip} quaternion={c.turn} userData={cloth} />
        </group>
      ))}
    </>
  );
}

export function SleeveUpper({ kit }: { kit: HoodieKit }) {
  return (
    <mesh geometry={kit.upper} material={kit.fabric} position={[0, -0.1, 0]} userData={cloth} castShadow receiveShadow />
  );
}

export function SleeveLower({ kit }: { kit: HoodieKit }) {
  return (
    <>
      <mesh geometry={kit.lower} material={kit.fabric} userData={cloth} castShadow receiveShadow />
      <mesh geometry={kit.cuff} material={kit.cuffRib} userData={cloth} castShadow receiveShadow />
    </>
  );
}
