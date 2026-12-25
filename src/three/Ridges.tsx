"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { FORM_RADIUS, PADS, PARTS, RIDGES, SAMPLES, curl, formPositions, hash } from "./forms";
import { HACKER_EYE } from "./hacker";
import { live } from "./live";
import { flight } from "./flight";
import { LANDING, opening, openingFrame, span } from "./opening";
import { land, leave, transit } from "./print";
import { damp, stage } from "./stage";
import { PAD } from "@/lib/mark";

const SIDES = 9;
const COUNT = RIDGES * SAMPLES;
const tint = new THREE.Color();
const LIGHT = new THREE.Color("#8c8c8c");
const DARK = new THREE.Color("#f2f2f2");
const matrix = new THREE.Matrix4();
const home = new THREE.Matrix4();
const turning = new THREE.Quaternion();

function buildGeometry() {
  const geometry = new THREE.BufferGeometry();
  const verts = COUNT * SIDES;
  const along = new Float32Array(verts);
  const seed = new Float32Array(verts);
  const part = new Float32Array(verts * 2);
  const eye = new Float32Array(verts);
  const index: number[] = [];
  for (let i = 0; i < RIDGES; i++) {
    for (let j = 0; j < SAMPLES; j++) {
      const c = i * SAMPLES + j;
      for (let k = 0; k < SIDES; k++) {
        const v = c * SIDES + k;
        along[v] = j / (SAMPLES - 1);
        seed[v] = hash(i);
        const { line, from, to } = PARTS[i];
        part.set([from + (to - from) * along[v], hash(line + 40)], v * 2);
        eye[v] = i < HACKER_EYE.lines ? 1 : 0;
        if (j < SAMPLES - 1) {
          const a = v;
          const b = c * SIDES + ((k + 1) % SIDES);
          index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
        }
      }
    }
  }
  const dynamic = () => new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", dynamic());
  geometry.setAttribute("normal", dynamic());
  geometry.setAttribute("aAlong", new THREE.BufferAttribute(along, 1));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  geometry.setAttribute("aPart", new THREE.BufferAttribute(part, 2));
  geometry.setAttribute("aEye", new THREE.BufferAttribute(eye, 1));
  geometry.setIndex(index);
  return geometry;
}

/** Sweep a circle along each centre-line, carrying the frame so tubes never twist. */
function sweep(geometry: THREE.BufferGeometry, centre: Float32Array, radius: number, widths?: Float32Array) {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const nor = geometry.attributes.normal as THREE.BufferAttribute;
  const P = pos.array as Float32Array;
  const N = nor.array as Float32Array;
  for (let i = 0; i < RIDGES; i++) {
    let nx = 0.03, ny = 0.05, nz = 1;
    const last = (i + 1) * SAMPLES - 1;
    for (let j = 0; j < SAMPLES; j++) {
      const c = (i * SAMPLES + j) * 3;
      const a = j > 0 ? c - 3 : c;
      const b = j < SAMPLES - 1 ? c + 3 : c;
      let tx = centre[b] - centre[a], ty = centre[b + 1] - centre[a + 1], tz = centre[b + 2] - centre[a + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx; ny -= d * ty; nz -= d * tz;
      let nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-4) {
        nx = ty; ny = tz; nz = tx;
        d = nx * tx + ny * ty + nz * tz;
        nx -= d * tx; ny -= d * ty; nz -= d * tz;
        nl = Math.hypot(nx, ny, nz) || 1;
      }
      nx /= nl; ny /= nl; nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const thick = widths ? widths[i * SAMPLES + j] : radius;
      // Rounded ends. They only matter up close, so nothing is worked out further along.
      let r = thick;
      if (j < 9 || j > SAMPLES - 10) {
        const e = (j < 9 ? i * SAMPLES : last) * 3;
        const d = Math.min(1, Math.hypot(centre[c] - centre[e], centre[c + 1] - centre[e + 1], centre[c + 2] - centre[e + 2]) / (thick || 1));
        r *= Math.max(0.35, Math.sqrt(1 - (1 - d) ** 2));
      }
      for (let k = 0; k < SIDES; k++) {
        const ang = (k / SIDES) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const ox = nx * ca + bx * sa, oy = ny * ca + by * sa, oz = nz * ca + bz * sa;
        const v = ((i * SAMPLES + j) * SIDES + k) * 3;
        P[v] = centre[c] + ox * r; P[v + 1] = centre[c + 1] + oy * r; P[v + 2] = centre[c + 2] + oz * r;
        N[v] = ox; N[v + 1] = oy; N[v + 2] = oz;
      }
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

const TURN = Math.PI * 2;
const turned = (angle: number, speed: number, dt: number) =>
  speed > 0.02 ? angle + speed * dt : damp(angle, Math.round(angle / TURN) * TURN, 2.5, dt);

export function Ridges() {
  const group = useRef<THREE.Group>(null);
  const pads = useRef<THREE.InstancedMesh>(null);

  const kit = useMemo(() => {
    const uniforms = { uTime: { value: 0 }, uMark: { value: 0 }, uFlow: { value: 0 }, uWave: { value: 0 }, uStare: { value: 0 }, uBlink: { value: 0 } };
    const material = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.2, envMapIntensity: 1.15 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aAlong, aSeed, aEye;\nattribute vec2 aPart;\nuniform float uTime, uWave, uBlink, uMark;\nvarying float vAlong, vSeed, vEye;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          // In the logo, light runs along its whole lines, not along each piece of them.
          vAlong = mix(aAlong, aPart.x, uMark); vSeed = mix(aSeed, aPart.y, uMark); vEye = aEye;
          // The hacker shuts its eyes.
          transformed.y = mix(transformed.y, ${HACKER_EYE.y.toFixed(3)}, aEye * uBlink * 0.92);
          // Cloth: still at the pole, loosest at the far end.
          float hang = uWave * max(0.0, position.x + 0.94);
          transformed.z += hang * 0.13 * sin(position.x * 3.6 + position.y * 0.9 - uTime * 2.9);
          transformed.y += hang * 0.045 * sin(position.x * 2.7 - uTime * 2.2);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime, uFlow, uStare;\nvarying float vAlong, vSeed, vEye;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float head = fract(uTime * (0.16 + 0.14 * vSeed) + vSeed * 7.0) * 1.3;
          float tail = smoothstep(head - 0.16, head, vAlong) * step(vAlong, head);
          totalEmissiveRadiance += vec3(tail * tail * uFlow * 1.6 + vEye * uStare * 1.4);`,
        );
    };
    return {
      uniforms,
      material,
      geometry: buildGeometry(),
      padMaterial: new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.16, envMapIntensity: 1.2 }),
      padGeometry: new THREE.SphereGeometry(1, 20, 14),
      current: live.lines,
      rates: Float32Array.from({ length: RIDGES }, (_, i) => 2.4 + 2.6 * hash(i + 3)),
      radius: FORM_RADIUS.fingerprint,
      pad: 1,
      angle: 0,
      wheel: 0,
      dirty: true,
      blinkAt: 0,
      /** The lines are in world space, on their way to or from the hoodie. */
      placed: false,
    };
  }, []);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g || !pads.current) return;
    // The film brings the lines in part-way through.
    const film = opening.playing ? openingFrame() : null;
    const line = film?.line ?? 1;
    const flying = opening.landing >= 0 && opening.landing < LANDING.flight;
    // On the hoodie the lines are ink, not metal.
    const worn = !opening.playing && !flying && live.out <= 0;
    g.visible = stage.revealed && line > 0 && !worn;
    if (!g.visible) {
      kit.dirty = true;
      return;
    }
    // Arrive already in shape, matching the still image this replaces.
    const snap = stage.reduced || kit.dirty;
    const dt = Math.min(delta, 0.05);
    const r = live.ridge;

    // Reshape
    const target = formPositions(r.form);
    const { current, rates } = kit;
    let moved = 0;
    for (let i = 0; i < RIDGES; i++) {
      const ease = snap ? 1 : 1 - Math.exp(-rates[i] * dt);
      const end = (i + 1) * SAMPLES * 3;
      if (film) {
        // Timed exactly, so the lines curl up together instead of tangling.
        curl(i, film.gather(i / (RIDGES - 1)), current);
        moved = 1;
        continue;
      }
      for (let j = i * SAMPLES * 3; j < end; j++) {
        const d = target[j] - current[j];
        current[j] += d * ease;
        moved = Math.max(moved, Math.abs(d));
      }
    }
    const radius = film
      ? line * (FORM_RADIUS.traces + (FORM_RADIUS.fingerprint - FORM_RADIUS.traces) * film.gather(0.5))
      : snap ? FORM_RADIUS[r.form] : damp(kit.radius, FORM_RADIUS[r.form], 3, dt);
    const padTarget = film ? film.gather(0.5) : r.form === "fingerprint" ? 1 : r.form.startsWith("bus") ? 0.7 : 0;
    const pad = snap ? padTarget : damp(kit.pad, padTarget, 4, dt);

    const travelling = !opening.playing && live.torso !== null && (flying || live.out < 1);
    if (travelling) {
      // Placed below, once it is known where home is this frame.
      kit.radius = radius;
      kit.pad = pad;
      kit.dirty = false;
      kit.placed = true;
    } else if (kit.placed || moved > 5e-4 || Math.abs(radius - kit.radius) > 1e-5 || Math.abs(pad - kit.pad) > 1e-4 || kit.dirty) {
      kit.radius = radius;
      kit.pad = pad;
      kit.dirty = false;
      kit.placed = false;
      sweep(kit.geometry, current, radius);
      for (let i = 0; i < RIDGES; i++) {
        const e = ((i + 1) * SAMPLES - 1) * 3;
        const shown = PADS[i] || r.form.startsWith("bus");
        const size = shown ? pad * Math.max(radius, 0.013) * 2 * (r.form.startsWith("bus") ? 1.05 : PAD) : 0;
        matrix.makeScale(size, size, size).setPosition(current[e], current[e + 1], current[e + 2]);
        pads.current.setMatrixAt(i, matrix);
      }
      pads.current.instanceMatrix.needsUpdate = true;
    }

    // Place. When a scene stops spinning, settle on the nearest full turn so
    // flat forms such as the fingerprint always come to rest facing forward.
    if (!stage.reduced) {
      kit.angle = turned(kit.angle, r.spin, dt);
      kit.wheel = turned(kit.wheel, r.roll, dt);
    }
    g.matrixAutoUpdate = !opening.playing && !travelling;
    if (opening.playing) {
      g.matrix.copy(flight.matrix);
      g.matrixWorldNeedsUpdate = true;
    }
    g.position.set(r.x, r.y, r.z);
    g.scale.setScalar(Math.max(0.0001, r.scale));
    // The hacker watches the visitor; everything else only leans their way.
    const stare = r.form === "hacker" ? 1 : 0;
    kit.uniforms.uStare.value = snap ? stare : damp(kit.uniforms.uStare.value, stare, 3, dt);
    const heed = kit.uniforms.uStare.value;
    g.rotation.set(r.tilt - live.look.y * (0.06 + 0.14 * heed), r.turn + kit.angle + live.look.x * (0.12 + 0.24 * heed), kit.wheel);
    const now = state.clock.elapsedTime;
    if (now > kit.blinkAt + 0.2) kit.blinkAt = now + 2.4 + Math.random() * 3.6;
    kit.uniforms.uBlink.value = stage.reduced || !stare ? 0 : Math.max(0, 1 - Math.abs((now - kit.blinkAt) / 0.1 - 1));

    if (travelling) {
      const torso = live.torso!;
      torso.updateWorldMatrix(true, false);
      home.compose(g.position, turning.setFromEuler(g.rotation), g.scale);
      if (flying) land(span(opening.landing, 0, LANDING.flight), torso.matrixWorld, live.sentinel.scale, current, home, r.scale, kit.radius);
      else leave(live.out, torso.matrixWorld, live.sentinel.scale, current, home, r.scale, kit.radius, kit.wheel);
      sweep(kit.geometry, transit.at, 0, transit.width);
      const pads_ = flying ? 1 : 1 - span(live.out, 0.25, 0.6);
      for (let i = 0; i < RIDGES; i++) {
        const e = (i + 1) * SAMPLES - 1;
        const size = PADS[i] ? transit.width[e] * 2 * PAD * pads_ : 0;
        matrix.makeScale(size, size, size).setPosition(transit.at[e * 3], transit.at[e * 3 + 1], transit.at[e * 3 + 2]);
        pads.current.setMatrixAt(i, matrix);
      }
      pads.current.instanceMatrix.needsUpdate = true;
      g.matrix.identity();
      g.matrixWorldNeedsUpdate = true;
    }
    // Close to the cloth the lines are still white, like the ink they came from.
    const glow = !travelling ? 0 : flying ? span(opening.landing, 0.7, 1.4) : 1 - span(live.out, 0.08, 0.36);
    kit.material.emissive.setScalar(glow * 0.9);
    kit.padMaterial.emissive.setScalar(glow * 0.9);

    tint.copy(LIGHT).lerp(DARK, live.dark);
    kit.material.color.copy(tint);
    kit.padMaterial.color.copy(tint);
    kit.uniforms.uTime.value = stage.reduced ? 0.4 : state.clock.elapsedTime;
    kit.uniforms.uFlow.value = r.flow;
    kit.uniforms.uMark.value = (film ? film.gather(0.5) > 0.5 : r.form === "fingerprint") ? 1 : 0;
    const wave = r.form === "flag" ? 1 : 0;
    kit.uniforms.uWave.value = snap ? wave : damp(kit.uniforms.uWave.value, wave, 2, dt);
  });

  return (
    <group ref={group}>
      <mesh geometry={kit.geometry} material={kit.material} frustumCulled={false} />
      <instancedMesh ref={pads} args={[kit.padGeometry, kit.padMaterial, RIDGES]} frustumCulled={false} />
    </group>
  );
}
