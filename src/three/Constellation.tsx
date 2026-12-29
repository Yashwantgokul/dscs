"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { STROKE, fingerprint, lengthOf, resample } from "@/lib/mark";
import { BOTTOM, CARD_RATIO, MIDDLE, chart, sky, type Chart } from "./sky";
import { hash } from "./forms";
import { live } from "./live";
import { inOut, span } from "./opening";
import { damp, stage, type SlotEntry } from "./stage";

const DUST = 3200;
const MAX = 120;
/** Pieces of line. Each card has at most four: one up, one down, and a stretch to its neighbour on both. */
const PIECES = MAX * 4;
const DEPTH = 12;

/** Points spread evenly along the ridges, domed like a fingertip. */
function printPoints() {
  const lines = fingerprint().map((ridge) => ({ ridge, length: lengthOf(ridge.points) }));
  const total = lines.reduce((sum, l) => sum + l.length, 0);
  const points: THREE.Vector3[] = [];
  for (const { ridge, length } of lines) {
    for (const [x, y] of resample(ridge.points, Math.max(2, Math.round((length / total) * DUST)))) {
      points.push(new THREE.Vector3(x, y, 0.34 * (1 - (x * x + y * y * 0.6) / 1.1)));
    }
  }
  return points;
}

const dot = `
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;`;

function useKit() {
  return useMemo(() => {
    const print = printPoints();

    const dust = new THREE.BufferGeometry();
    const home = new Float32Array(print.length * 3);
    const away = new Float32Array(print.length * 3);
    const seed = new Float32Array(print.length);
    print.forEach((p, i) => {
      const thick = STROKE * 0.42;
      home.set([p.x + (hash(i) - 0.5) * 2 * thick, p.y + (hash(i + 0.3) - 0.5) * 2 * thick, p.z + (hash(i + 0.6) - 0.5) * 0.07], i * 3);
      away.set([hash(i + 7.1) * 2 - 1, hash(i + 9.7) * 2 - 1, hash(i + 3.9)], i * 3);
      seed[i] = hash(i * 1.31 + 5);
    });
    dust.setAttribute("position", new THREE.BufferAttribute(home, 3));
    dust.setAttribute("aAway", new THREE.BufferAttribute(away, 3));
    dust.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uHome: { value: new THREE.Matrix4() },
        uP: { value: 0 },
        uTime: { value: 0 },
        uPx: { value: 1 },
        uFade: { value: 0 },
        uHalf: { value: new THREE.Vector2(1, 1) },
        uShift: { value: 0 },
        uLook: { value: new THREE.Vector2() },
      },
      vertexShader: `
        attribute vec3 aAway; attribute float aSeed;
        uniform mat4 uHome; uniform float uP, uTime, uPx, uFade, uShift; uniform vec2 uHalf, uLook;
        varying float vAlpha;
        void main(){
          // Loosen from the fingertip down, with enough scatter to look natural.
          float start = 0.03 + 0.26 * aSeed + 0.16 * (0.5 - position.y * 0.38);
          float t = clamp((uP - start) / 0.32, 0.0, 1.0);
          t = t * t * (3.0 - 2.0 * t);
          vec3 near = (uHome * vec4(position, 1.0)).xyz;
          float z = -7.0 + 8.0 * aAway.z;
          vec3 far = vec3(aAway.xy * uHalf * 1.08 * (${DEPTH}.0 - z) / ${DEPTH}.0, z);
          far.xy += 0.12 * vec2(sin(uTime * 0.13 + aSeed * 40.0), cos(uTime * 0.11 + aSeed * 57.0));
          far.xy -= uLook * (z + 7.0) * 0.035;
          far.y += uShift;
          float a = aSeed * 6.283 + position.x * 2.0;
          vec3 p = mix(near, far, t) + sin(t * 3.1416) * vec3(cos(a) * 0.7, sin(a) * 0.7, 1.4 * aSeed);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = mix(2.5, 1.5 + 1.6 * aSeed * aSeed, t);
          gl_PointSize = size * uPx * ${DEPTH}.0 / -mv.z;
          float twinkle = 0.78 + 0.22 * sin(uTime * (0.6 + aSeed) + aSeed * 90.0);
          vAlpha = uFade * twinkle * mix(0.62 + 0.38 * aSeed, 0.16 + 0.4 * aSeed * aSeed, t);
        }`,
      fragmentShader: `varying float vAlpha; void main(){ ${dot}
        gl_FragColor = vec4(vec3(0.86), vAlpha * smoothstep(1.0, 0.45, d)); }`,
    });

    const nodes = new THREE.BufferGeometry();
    nodes.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage));
    nodes.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage));
    const nodeMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPx: { value: 1 } },
      vertexShader: `attribute float aGlow; uniform float uPx; varying float vGlow;
        void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vGlow = aGlow;
          gl_PointSize = 30.0 * uPx * ${DEPTH}.0 / -mv.z; }`,
      fragmentShader: `varying float vGlow; void main(){ ${dot}
        float a = smoothstep(0.26, 0.16, d) + 0.4 * pow(1.0 - d, 2.6);
        gl_FragColor = vec4(vec3(1.0), clamp(a, 0.0, 1.0) * vGlow); }`,
    });

    const lines = new THREE.BufferGeometry();
    lines.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PIECES * 6), 3).setUsage(THREE.DynamicDrawUsage));
    lines.setAttribute("color", new THREE.BufferAttribute(new Float32Array(PIECES * 8), 4).setUsage(THREE.DynamicDrawUsage));
    const lineMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });

    return { print, dust, dustMaterial, nodes, nodeMaterial, lines, lineMaterial };
  }, []);
}

const home = new THREE.Vector3();
const seat = new THREE.Vector3();

export function Constellation() {
  const kit = useKit();
  const root = useRef<THREE.Group>(null);
  const state = useRef({
    p: 0,
    key: "",
    chart: { width: 0, seats: [], joins: [], pan: 0 } as Chart,
    pan: 0,
    chosen: -1,
    /** Where every card is on screen, in pixels from the centre. */
    screen: new Float32Array(MAX * 2),
    near: new Float32Array(MAX),
    any: 0,
    at: Array.from({ length: MAX }, () => new THREE.Vector3()),
    open: new Float32Array(MAX),
    shade: new Float32Array(MAX),
  });

  useFrame(({ clock, gl, size, camera, viewport }, delta) => {
    const g = root.current;
    if (!g) return;
    let slot: SlotEntry | null = null;
    let total = 0;
    for (const s of stage.slots) {
      total += s.weight;
      if (s.config.constellation) slot = s;
    }
    const share = slot && total ? slot.weight / total : 0;
    g.visible = share > 0.004 && stage.revealed;
    if (!g.visible) return;

    const dt = Math.min(delta, 0.05);
    const m = state.current;
    const W = size.width;
    const H = size.height;
    const world = viewport.getCurrentViewport(camera, [0, 0, 0]);
    const unit = world.height / H;
    const time = stage.reduced ? 0 : clock.elapsedTime;

    // How far through the section the reader has scrolled.
    const layer = slot!.removed ? null : sky.layer;
    let goal = 0;
    let top = 0;
    if (layer && !stage.reduced) {
      const zone = slot!.zone.getBoundingClientRect();
      goal = Math.min(1, Math.max(0, -zone.top / Math.max(1, zone.height - H)));
      top = layer.getBoundingClientRect().top;
    }
    if (!slot!.removed) m.p = stage.reduced ? 0 : damp(m.p, goal, 9, dt);
    const p = m.p;

    const { uniforms } = kit.dustMaterial;
    const px = gl.getPixelRatio();
    const r = live.ridge;
    uniforms.uHome.value.compose(
      seat.set(r.x, r.y, r.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r.tilt - live.look.y * 0.12, r.turn + live.look.x * 0.3, 0)),
      home.setScalar(r.scale),
    );
    uniforms.uP.value = p;
    uniforms.uTime.value = time;
    // Bigger prints get bigger grains, so it reads equally solid on every screen.
    uniforms.uPx.value = px * Math.min(1.7, Math.max(1, (r.scale / unit) / 175));
    uniforms.uFade.value = share;
    uniforms.uHalf.value.set(world.width / 2, world.height / 2);
    uniforms.uShift.value = -top * unit;
    uniforms.uLook.value.set(live.look.x, live.look.y);
    kit.nodeMaterial.uniforms.uPx.value = px;

    const n = Math.min(MAX, sky.levels.reduce((sum, level) => sum + level, 0));
    const key = `${sky.levels} ${W} ${H}`;
    if (key !== m.key) {
      m.key = key;
      m.chart = chart(sky.levels, W, H);
      layer?.style.setProperty("--card", `${m.chart.width}px`);
      layer?.toggleAttribute("data-dense", m.chart.width < 100);
      m.shade.fill(-1);
    }

    // A tree taller than the screen moves up as the visitor scrolls, or to whoever the keyboard has reached.
    const reached = m.chart.seats[sky.focus];
    const pan = reached ? Math.min(m.chart.pan, Math.max(0, reached.y - MIDDLE)) : m.chart.pan * span(p, 0.42, 0.9);
    m.pan = reached ? damp(m.pan, pan, 7, dt) : damp(m.pan, pan, 14, dt);

    // Small cards come further forward, so whoever is chosen is always readable.
    const grow = Math.max(1.28, Math.min(2.3, (W < 768 ? 150 : 200) / Math.max(1, m.chart.width)));

    // Who is the pointer heading for? Nearest card within reach, or keyboard focus.
    let chosen = sky.focus;
    if (chosen < 0 && p > 0.5 && stage.pointer.seen && !sky.open) {
      const mx = (stage.pointer.x * W) / 2;
      const my = (-stage.pointer.y * H) / 2 - top + m.pan;
      let best = 1.05;
      for (let i = 0; i < n; i++) {
        if (m.open[i] < 0.9) continue;
        const s = m.chart.seats[i];
        const d = Math.hypot((mx - s.x) / m.chart.width, (my - s.y) / (m.chart.width * CARD_RATIO));
        if (d < best) {
          best = d;
          chosen = i;
        }
      }
      // A card that has come forward keeps the pointer for as long as it is under it.
      const held = m.chosen;
      if (
        held >= 0 && held < n && m.near[held] > 0.5 &&
        Math.abs(mx - m.screen[held * 2]) < (grow * m.chart.width) / 2 &&
        Math.abs(my - m.pan - m.screen[held * 2 + 1]) < (grow * m.chart.width * CARD_RATIO) / 2
      ) chosen = held;
    }
    m.chosen = chosen;
    m.any = damp(m.any, chosen >= 0 ? 1 : 0, 6, dt);
    const front = DEPTH * (1 - 1 / grow);
    // How far from the centre a card that has come forward can be without leaving the screen or covering the caption.
    const wide = W / 2 - (grow * m.chart.width) / 2 - 10;
    const high = (grow * m.chart.width * CARD_RATIO) / 2 - H / 2 + 10;
    const low = Math.max(high, H / 2 - BOTTOM - (grow * m.chart.width * CARD_RATIO) / 2);

    const nodeAt = kit.nodes.attributes.position as THREE.BufferAttribute;
    const glow = kit.nodes.attributes.aGlow as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const lag = n > 1 ? i / (n - 1) : 0;
      const travel = inOut(span(p, 0.08 + 0.26 * lag, 0.34 + 0.26 * lag));
      const open = inOut(span(p, 0.29 + 0.26 * lag, 0.44 + 0.26 * lag));
      m.open[i] = open;
      const near = (m.near[i] = damp(m.near[i], chosen === i ? 1 : 0, 7, dt));
      const s = m.chart.seats[i];

      const z = s.z + (front - s.z) * near - 1.7 * m.any * (1 - near);
      let x = s.x + Math.sin(time * 0.42 + i * 1.9) * 4 * (1 - near) - live.look.x * (s.z + 3.2) * 5;
      let y = s.y - m.pan + Math.cos(time * 0.36 + i * 2.7) * 4 * (1 - near) + live.look.y * (s.z + 3.2) * 4;
      x += (Math.min(wide, Math.max(-wide, x)) - x) * near;
      y += (Math.min(low, Math.max(high, y)) - y) * near;
      if (chosen >= 0 && chosen !== i) {
        // Make room around whoever has come forward.
        const c = m.chart.seats[chosen];
        const dx = s.x - c.x;
        const dy = s.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        const room = (m.any * 20 * grow * m.chart.width) / d;
        x += (dx / d) * room;
        y += (dy / d) * room;
      }
      const flat = (DEPTH - z) / DEPTH;
      seat.set(x * unit * flat, -(y + top) * unit * flat, z);
      home.copy(kit.print[Math.floor(((i + 0.5) / n) * kit.print.length)]).applyMatrix4(uniforms.uHome.value);
      const at = m.at[i].lerpVectors(home, seat, travel);
      const arc = Math.sin(travel * Math.PI);
      at.z += arc * 2.2;
      at.x += arc * Math.cos(i * 2.4) * 0.5;
      at.y += arc * Math.sin(i * 2.4) * 0.5;
      nodeAt.setXYZ(i, at.x, at.y, at.z);
      glow.setX(i, share * (1 - open * 0.55) * (0.8 + 0.2 * Math.sin(time * 1.7 + i)));

      const k = DEPTH / (DEPTH - at.z);
      const sx = (at.x * k) / unit;
      const sy = (-at.y * k) / unit - top;
      m.screen[i * 2] = sx;
      m.screen[i * 2 + 1] = sy;

      const card = sky.cards[i];
      if (!card) continue;
      const shown = open > 0.01;
      // Inherited styles are written only when they change: they restyle the whole card.
      const visibility = shown ? "visible" : "hidden";
      if (card.style.visibility !== visibility) card.style.visibility = visibility;
      if (!shown) continue;
      const tiltY = (-sx / W) * 26 * (1 - near) + near * live.look.x * 5;
      const tiltX = (sy / H) * 16 * (1 - near) - near * live.look.y * 5;
      card.style.transform =
        `translate(-50%, -50%) translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) perspective(900px) ` +
        `rotateY(${(tiltY + (1 - open) * 80).toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) scale(${(k * (0.15 + 0.85 * open)).toFixed(4)})`;
      card.style.opacity = (Math.min(1, open * 1.4) * share).toFixed(3);
      // Shade instead of fading, so lines stay hidden behind the card.
      const bright = (0.76 + 0.24 * ((s.z + 2.6) / 3.6)) * (1 - 0.6 * m.any * (1 - near));
      const shade = Math.round((1 - bright) * (1 - near) * 100) / 100;
      if (Math.abs(shade - m.shade[i]) > 0.005) {
        m.shade[i] = shade;
        (card.lastElementChild as HTMLElement).style.opacity = String(shade);
      }
      card.toggleAttribute("data-near", chosen === i);
      card.style.zIndex = String(Math.round((z + 8) * 10));
      const events = open > 0.9 ? "auto" : "none";
      if (card.style.pointerEvents !== events) card.style.pointerEvents = events;
    }
    kit.nodes.setDrawRange(0, n);
    nodeAt.needsUpdate = glow.needsUpdate = true;

    const lineAt = kit.lines.attributes.position as THREE.BufferAttribute;
    const tone = kit.lines.attributes.color as THREE.BufferAttribute;
    let pieces = 0;
    /** A line on screen that shows once both `a` and `b` have opened. The cards cover its ends. */
    const draw = (x1: number, y1: number, x2: number, y2: number, a: number, b: number, lit: number) => {
      if (pieces >= PIECES) return;
      const alpha = share * Math.min(m.open[a], m.open[b]) * (0.42 * (1 - 0.5 * m.any) + 0.6 * lit);
      lineAt.setXYZ(pieces * 2, x1 * unit, -(y1 + top) * unit, 0);
      lineAt.setXYZ(pieces * 2 + 1, x2 * unit, -(y2 + top) * unit, 0);
      tone.setXYZW(pieces * 2, 1, 1, 1, alpha);
      tone.setXYZW(pieces * 2 + 1, 1, 1, 1, alpha);
      pieces++;
    };
    const sx = (card: number) => m.screen[card * 2];
    const sy = (card: number) => m.screen[card * 2 + 1];
    let before = 0;
    for (const { above, below, same } of m.chart.joins) {
      // Down from everyone above to a shared line, along it, and down to everyone below.
      const rail = (Math.max(...above.map(sy)) + Math.min(...below.map(sy))) / 2;
      if (same) {
        // Equals in two rows: pass between the cards of the first, so nobody seems to report to them.
        for (let i = 1; i < above.length; i++) {
          const x = (sx(above[i - 1]) + sx(above[i])) / 2;
          draw(x, before, x, rail, above[i], below[0], 0);
        }
      } else for (const card of above) draw(sx(card), sy(card), sx(card), rail, card, below[0], m.near[card]);
      before = rail;
      for (const card of below) draw(sx(card), rail, sx(card), sy(card), above[0], card, m.near[card]);
      const along = [...(same ? [] : above), ...below].sort((a, b) => sx(a) - sx(b));
      for (let i = 1; i < along.length; i++) draw(sx(along[i - 1]), rail, sx(along[i]), rail, along[i - 1], along[i], 0);
    }
    kit.lines.setDrawRange(0, pieces * 2);
    lineAt.needsUpdate = tone.needsUpdate = true;

    if (sky.hero) {
      const out = layer ? span(p, 0.03, 0.15) : 0;
      sky.hero.style.opacity = String(1 - out);
      sky.hero.style.translate = `0 ${-out * 40}px`;
      sky.hero.style.visibility = out >= 1 ? "hidden" : "visible";
    }
    if (sky.caption) {
      const on = span(p, 0.6, 0.72);
      sky.caption.style.opacity = String(on);
      sky.caption.style.visibility = on > 0 ? "visible" : "hidden";
    }
  });

  return (
    <group ref={root} visible={false}>
      <points geometry={kit.dust} material={kit.dustMaterial} frustumCulled={false} />
      <lineSegments geometry={kit.lines} material={kit.lineMaterial} frustumCulled={false} />
      <points geometry={kit.nodes} material={kit.nodeMaterial} frustumCulled={false} />
    </group>
  );
}
