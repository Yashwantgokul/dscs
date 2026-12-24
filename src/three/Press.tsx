"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { flight } from "./flight";
import { KNEES, PADS, PITCH, RIDGES, SAMPLES, hash } from "./forms";
import { live } from "./live";
import { opening, shot, span } from "./opening";
import { stage } from "./stage";

/**
 * The opening film's own scenery: the finger behind the glass, the print it
 * leaves, the canyons that print turns into, and the lights that run through
 * them to the ends of the mark. The print and the canyons are one surface, so
 * the camera can fall from one into the other without a cut.
 */
const WIDE = 1.3;
const TALL = 1.7;
/** How far the ridges rise, in print units. */
const HEIGHT = 0.062;

const f = (n: number) => n.toFixed(4);

const common = `
  float rand(vec2 p){ p = fract(p * vec2(0.12334, 0.45621)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){
    // Kept clear of zero, where floor and fract can disagree and leave a line across the print.
    p += 200.0;
    vec2 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u);
    return mix(mix(rand(i), rand(i + vec2(1, 0)), u.x), mix(rand(i + vec2(0, 1)), rand(i + vec2(1, 1)), u.x), u.y);
  }`;

const surface = `
  uniform float uRelief, uStraight;
  ${common}
  float bend(float y){
    return ${KNEES.map(([at, by]) => `${f(by)} * clamp((y - ${f(at)}) / ${f(Math.abs(by))}, 0.0, 1.0)`).join(" + ")};
  }
  /** A place where one ridge ends between two others. It leaves a seam running off to the left. */
  float ending(vec2 p){ return atan(p.y, p.x) / 6.28318; }
  /** Counts ridges: a whole number on every crest. */
  float ridge(vec2 p){
    vec2 q = p + 0.07 * (vec2(noise(p * 2.1 + 3.0), noise(p * 2.1 + 19.0)) - 0.5);
    // A loop: ridges fold over a short slanted core, and flatten out below it.
    vec2 a = q - vec2(0.05, 0.22), b = vec2(-0.13, -0.42);
    float fold = length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) / (1.0 + 0.16 * smoothstep(0.0, 1.2, abs(q.y)));
    float base = 0.36 - (q.y + 0.42) * 0.9 + 0.22 * q.x * q.x;
    float loop = mix(fold, base, 0.75 * smoothstep(-0.45, -1.1, q.y)) / ${f(PITCH)};
    loop += 0.55 * noise(p * 4.3);
    // All on the left: the camera flies up the right-hand side, where a seam would show.
    loop += ending(p - vec2(-0.34, 0.31)) + ending(p - vec2(-0.47, -0.22)) - ending(p - vec2(-0.22, 0.62));
    loop += ending(p - vec2(-0.12, -0.71)) - ending(p - vec2(-0.05, 0.86));
    float lines = (p.x - bend(p.y)) / ${f(PITCH)};
    return mix(loop, lines, uStraight);
  }
  float crest(float r){ return smoothstep(0.12, 0.86, 0.5 + 0.5 * cos(6.28318 * r)); }
  float ground(vec2 p, float r){
    float rough = noise(p * 26.0) + 0.4 * noise(p * 55.0);
    return ${f(HEIGHT)} * (crest(r) + 0.09 * rough * (1.0 - uStraight * 0.8)) * uRelief;
  }`;

/** A fine grid whose triangles lean the way the circuit lines do, or their walls come out as saw teeth. */
function sheet() {
  const columns = 400;
  const rows = 520;
  const geometry = new THREE.PlaneGeometry(WIDE * 2, TALL * 2, columns, rows);
  const index = geometry.index!;
  for (let row = 0; row < rows; row++) {
    const y = TALL - ((row + 0.5) / rows) * TALL * 2;
    if (!KNEES.some(([at, by]) => by < 0 && y > at - 0.02 && y < at - by + 0.02)) continue;
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      [a, b, b + 1, a, b + 1, a + 1].forEach((v, n) => index.setX((row * columns + column) * 6 + n, v));
    }
  }
  return geometry;
}

function useKit() {
  return useMemo(() => {
    const shared = {
      uTime: { value: 0 },
      uRelief: { value: 0 },
      uStraight: { value: 0 },
      uPress: { value: 0 },
      uLift: { value: 0 },
      uNear: { value: 0 },
      uFade: { value: 1 },
      uEye: { value: flight.eye },
    };

    const print = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `
        ${surface}
        uniform float uFade; varying vec3 vP;
        void main(){
          // Sinks as it fades, out of the way of the lines curling up above it.
          vP = vec3(position.xy, (uRelief > 0.0 ? ground(position.xy, ridge(position.xy)) : 0.0) - 0.15 * (1.0 - uFade));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: `
        ${surface}
        uniform float uTime, uPress, uLift, uFade; uniform vec3 uEye;
        varying vec3 vP;
        void main(){
          vec2 p = vP.xy;
          float r = ridge(p);
          float top = crest(r);

          // Skin only shows where it touches, and touches from the middle outwards.
          float reach = length((p - vec2(0.0, -0.02)) / vec2(0.80, 1.08)) + 0.16 * (noise(p * 5.0) - 0.5);
          float touched = smoothstep(uPress, uPress - 0.2, reach);
          float grain = 0.55 + 0.45 * smoothstep(0.2, 0.7, noise(p * 27.0)) - 0.35 * smoothstep(0.72, 0.9, noise(p * 70.0));
          float glow = 0.62 + 0.38 * uLift + 0.5 * uLift * (1.0 - uLift) * 4.0;
          float flat_ = smoothstep(0.1, 1.0, top) * touched * grain * glow * 0.85;

          vec3 colour = vec3(flat_);
          if (uRelief > 0.0) {
            // The slope comes from neighbouring pixels. Sampling the ridges again for it
            // would keep visitors waiting on the shader compiler.
            vec3 at = vec3(p, ground(p, r));
            vec3 n = normalize(cross(dFdx(at), dFdy(at)));
            n *= sign(n.z);
            vec3 view = normalize(uEye - vP);
            vec3 key = normalize(vec3(-0.62, 0.5, 0.42));
            float lit = max(dot(n, key), 0.0);
            float sheen = pow(max(dot(n, normalize(key + view)), 0.0), 34.0);
            float edge = pow(1.0 - max(dot(n, view), 0.0), 3.0);
            float deep = mix(0.1, 1.0, top);
            float shade = deep * (0.05 + 0.6 * lit + 0.22 * edge) + 0.42 * sheen * deep;
            // Darkness gathers with distance, but never between the lens and the ground below it.
            float away = max(0.0, distance(uEye, vP) - uEye.z);
            float haze = exp(-away * away * 1.3);

            // Light running along the crests, spilling down the walls beside it.
            float id = floor(r + 0.5), seed = rand(vec2(id, 7.0));
            float way = seed > 0.5 ? 1.0 : -1.0;
            float u = fract(p.y * 0.85 * way - uTime * (0.9 + 0.7 * seed) + seed * 9.0);
            float run = pow(u, 9.0) * smoothstep(1.0, 0.985, u);
            float cross_ = abs(r - id);
            float spark = run * (1.5 * smoothstep(0.13, 0.03, cross_) + 0.5 * exp(-cross_ * 5.0)) * smoothstep(0.35, 0.95, uStraight);

            float solid = mix(touched, 1.0, uStraight) * smoothstep(${f(WIDE)}, ${f(WIDE - 0.3)}, abs(p.x)) * smoothstep(${f(TALL)}, ${f(TALL - 0.35)}, abs(p.y));
            colour = mix(colour, vec3(shade * solid), smoothstep(0.0, 0.75, uRelief)) * haze + spark * solid * exp(-away * 0.9);
          }
          colour *= uFade;
          colour += (rand(gl_FragCoord.xy) - 0.5) / 255.0;
          gl_FragColor = vec4(colour, 1.0);
        }`,
    });

    // The finger, seen from the other side of frosted glass: sharp only where it is close.
    const finger = new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${common}
        uniform float uNear, uPress, uLift, uFade; varying vec2 vP;
        void main(){
          float off = 1.0 - uNear;
          vec2 p = vP - off * vec2(0.55, -0.75);
          p.x += p.y < 0.0 ? 0.09 * p.y : 0.0;
          float w = 1.0 + 0.08 * smoothstep(0.0, -2.5, p.y);
          float d = length(vec2(p.x / w, p.y > -0.1 ? (p.y + 0.1) * 0.8 : 0.0)) - 1.02;
          float blur = 0.09 + 1.15 * off;
          float body = smoothstep(blur, -blur - 0.12, d);
          float round_ = sqrt(clamp(1.0 - pow(clamp(1.0 + d, 0.0, 1.0), 2.0), 0.0, 1.0));
          float side = 0.5 + 0.5 * clamp(-p.x * 0.7 + p.y * 0.35, -1.0, 1.0);
          float down = smoothstep(-3.4, -0.4, p.y);
          float skin = body * (0.07 + 0.34 * round_ * side) * down;
          // Pressed skin goes pale and flat against the glass.
          float pale = smoothstep(uPress + 0.02, uPress - 0.3, length((vP - vec2(0.0, -0.02)) / vec2(0.80, 1.08)));
          skin = mix(skin, 0.24, pale * 0.55 * uNear) + 0.05 * pale * uNear;
          skin *= uNear * uNear * uFade;
          skin += (rand(gl_FragCoord.xy) - 0.5) / 255.0;
          gl_FragColor = vec4(vec3(max(skin, 0.0)), 1.0);
        }`,
    });

    const lights = new THREE.BufferGeometry();
    lights.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RIDGES * 3), 3).setUsage(THREE.DynamicDrawUsage));
    lights.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: RIDGES }, (_, i) => hash(i + 2)), 1));
    const light = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 }, uGlow: { value: 0 }, uTime: shared.uTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSeed; uniform float uPx, uTime; varying float vPulse;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vPulse = 0.85 + 0.15 * sin(uTime * 5.0 + aSeed * 40.0);
          gl_PointSize = uPx * clamp(12.0 / -mv.z, 0.8, 2.4);
        }`,
      fragmentShader: `
        uniform float uGlow; varying float vPulse;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float a = smoothstep(0.24, 0.12, d) + 0.55 * pow(1.0 - d, 2.8);
          gl_FragColor = vec4(vec3(1.0), clamp(a, 0.0, 1.0) * uGlow * vPulse);
        }`,
    });

    return {
      shared,
      print,
      finger,
      light,
      lights,
      plane: sheet(),
      pane: new THREE.PlaneGeometry(9, 9),
    };
  }, []);
}

function Film() {
  const kit = useKit();
  const root = useRef<THREE.Group>(null);
  const print = useRef<THREE.Mesh>(null);
  const finger = useRef<THREE.Mesh>(null);
  const lights = useRef<THREE.Points>(null);

  useFrame(({ size, gl }) => {
    const g = root.current;
    if (!g || !print.current || !finger.current || !lights.current) return;
    g.visible = opening.playing;
    if (!g.visible) return;
    const { t } = opening;
    g.matrix.copy(flight.matrix);
    g.matrixWorldNeedsUpdate = true;

    const u = kit.shared;
    const lift = shot("lift");
    u.uTime.value = t;
    u.uPress.value = shot("press") * 1.35;
    u.uLift.value = lift;
    u.uNear.value = shot("approach") * (1 - lift);
    u.uRelief.value = shot("relief");
    u.uStraight.value = shot("straighten");
    u.uFade.value = 1 - shot("sink");
    print.current.visible = u.uFade.value > 0;
    finger.current.visible = u.uNear.value > 0;

    // One light per line. Each runs its line once and comes to rest where it ends.
    const at = kit.lights.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < RIDGES; i++) {
      const go = span(t, 4.5 + 0.7 * hash(i + 21), 6.5 + 0.6 * hash(i + 33));
      const s = (1 - (1 - go) ** 2.2) * (PADS[i] ? 1 : 0.2 + 0.6 * hash(i + 41));
      const c = s * (SAMPLES - 1);
      const j = Math.min(SAMPLES - 2, Math.floor(c));
      const a = (i * SAMPLES + j) * 3;
      const w = c - j;
      at.setXYZ(
        i,
        live.lines[a] * (1 - w) + live.lines[a + 3] * w,
        live.lines[a + 1] * (1 - w) + live.lines[a + 4] * w,
        live.lines[a + 2] * (1 - w) + live.lines[a + 5] * w + 0.05,
      );
    }
    at.needsUpdate = true;
    kit.light.uniforms.uPx.value = size.height * gl.getPixelRatio() * 0.05;
    kit.light.uniforms.uGlow.value = span(t, 4.5, 5.2);
    lights.current.visible = t > 4.5;
  }, 0);

  return (
    <group ref={root} matrixAutoUpdate={false} visible={false}>
      <mesh ref={print} geometry={kit.plane} material={kit.print} frustumCulled={false} />
      <mesh ref={finger} geometry={kit.pane} material={kit.finger} frustumCulled={false} renderOrder={1} />
      <points ref={lights} geometry={kit.lights} material={kit.light} frustumCulled={false} renderOrder={2} />
    </group>
  );
}

/** Only built for visitors who are about to watch it, and dropped afterwards. */
export function Press() {
  const [needed, setNeeded] = useState(
    () => !stage.revealed && !!document.querySelector("[data-intro]") && !document.documentElement.classList.contains("intro-skip"),
  );
  useFrame(() => {
    if (needed && stage.revealed && !opening.playing) setNeeded(false);
  });
  return needed ? <Film /> : null;
}
