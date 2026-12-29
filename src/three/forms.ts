import { CORE_Y, STROKE, resample, strands } from "@/lib/mark";
import { hackerLine } from "./hacker";
import { keyShield, symbols, traced } from "./symbols";

/**
 * Every shape the ridges can take. A form maps (ridge i, position s along it)
 * to a point in a box of roughly -1.25..1.25, so any form can become any other.
 */
export type FormName =
  | "fingerprint"
  | "strata"
  | "helix"
  | "shield"
  | "years"
  | "mobius"
  | "summit"
  | "orbit"
  | "signal"
  | "busBroken"
  | "busFixed"
  | "flag"
  | "tunnel"
  | "scatter"
  | "traces"
  | "hacker"
  | "padlock"
  | "keys"
  | "code"
  | "chain"
  | "growth"
  | "dust";

/** The logo, cut into as many lines as the richer shapes need. */
const print = strands(28);
export const RIDGES = print.length;
export const SAMPLES = 110;
export const PADS = print.map((r) => r.pad);
/** Which line of the logo each ridge is a piece of, and which part of it. */
export const PARTS = print.map(({ line, from, to }) => ({ line, from, to }));

export const PLATE_Y = [0.99, 0.33, -0.33, -0.99] as const;

/** Distance between neighbouring ridges of the print in the opening film. */
export const PITCH = 0.083;
/** Where its circuit lines step sideways at 45 degrees: [y, how far]. */
export const KNEES = [[-1.0, 0.16], [-0.42, -0.2], [0.34, 0.24], [0.95, -0.14]] as const;
export const bend = (y: number) =>
  KNEES.reduce((x, [at, by]) => x + by * Math.min(1, Math.max(0, (y - at) / Math.abs(by))), 0);
/** Ridges in order from left to right, so lines hardly cross when they gather into the print. */
const lanes = print
  .map(({ points, pad }, i) => ({ i, x: pad ? points[points.length - 1][0] : points.reduce((sum, p) => sum + p[0], 0) / points.length }))
  .sort((a, b) => a.x - b.x)
  .reduce<number[]>((order, { i }, lane) => ((order[i] = lane), order), []);

const TAU = Math.PI * 2;
/** The middle of the mark's arches. */
export const EYE_Y = CORE_Y;
/**
 * Where round each circle of "orbit" a ridge starts, and which way it runs. Matched
 * to its arc in the print, so the print's arcs simply grow into whole circles.
 */
const sweepOf = print.map(({ points }) => {
  const line = resample(points, SAMPLES);
  const angle = (j: number) => Math.atan2(line[j][1] - EYE_Y, line[j][0]);
  const mid = Math.round(SAMPLES * 0.25);
  const turn = angle(mid + 6) - angle(mid - 6);
  const way = Math.sin(turn) < 0 ? -1 : 1;
  return { way, start: angle(mid) - way * 0.25 * Math.PI * 2 };
});
export const orbitAngle = (i: number, s: number) => sweepOf[i].start + sweepOf[i].way * s * Math.PI * 2;

type V3 = [number, number, number];
type Form = (i: number, s: number) => V3;

export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const spow = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;

/** Heater-shield outline, t from 0 to 1, starting at the bottom point. */
function shieldOutline(t: number): [number, number] {
  const half = t < 0.5 ? t * 2 : (1 - t) * 2;
  const side = t < 0.5 ? 1 : -1;
  let x: number, y: number;
  if (half < 0.72) {
    const q = half / 0.72;
    x = 0.95 * Math.sin((q * Math.PI) / 2) ** 0.8;
    y = -1.15 + 1.95 * q ** 1.35;
  } else {
    const q = (half - 0.72) / 0.28;
    x = 0.95 * (1 - q);
    y = 0.8 + 0.22 * q ** 1.6;
  }
  return [side * x, y];
}

function bus(i: number, s: number): V3 {
  const cols = 6;
  const rows = Math.ceil(RIDGES / cols);
  const col = i % cols;
  const row = Math.floor(i / cols);
  return [(col - (cols - 1) / 2) * 0.23, 1.3 - 2.6 * s, (row - (rows - 1) / 2) * 0.23];
}

/** Forms drawn from the print itself. "dust" hides the ridges so particles can stand in. */
type Printed = "fingerprint" | "dust";

const forms: Record<Exclude<FormName, Printed>, Form> = {
  // Curriculum in layers, each resting on a wider one.
  strata(i, s) {
    const layers = 5;
    const layer = i % layers;
    const within = Math.floor(i / layers) / Math.ceil(RIDGES / layers);
    const size = 1.12 - layer * 0.2;
    const a = s * TAU + Math.PI / 4;
    return [
      size * spow(Math.cos(a), 0.32),
      -0.82 + layer * 0.4 + within * 0.28,
      size * spow(Math.sin(a), 0.32),
    ];
  },
  // Two strands, faculty and students, joined by rungs.
  helix(i, s) {
    const strands = 10;
    if (i < strands) {
      const side = i % 2 ? Math.PI : 0;
      const lane = (Math.floor(i / 2) - 2) * 0.05;
      const a = s * TAU * 1.35 + side + lane;
      return [0.62 * Math.cos(a), -1.25 + 2.5 * s + lane * 0.6, 0.62 * Math.sin(a)];
    }
    const h = (i - strands + 0.5) / (RIDGES - strands);
    const a = h * TAU * 1.35;
    const r = 0.62 * (1 - 2 * s);
    return [r * Math.cos(a), -1.25 + 2.5 * h, r * Math.sin(a)];
  },
  shield: traced(() => keyShield(shieldOutline)),
  padlock: traced(symbols.padlock),
  keys: traced(symbols.keys),
  code: traced(symbols.code),
  chain: traced(symbols.chain),
  growth: traced(symbols.growth),
  // Four columns, one per year of study, each taller than the last.
  years(i, s) {
    const column = i % 4;
    const n = Math.floor(i / 4) / (Math.ceil(RIDGES / 4) - 1);
    const height = 0.55 + column * 0.6;
    const a = s * TAU;
    return [
      -1.02 + column * 0.68 + 0.27 * Math.cos(a),
      -1.12 + n * height,
      0.27 * Math.sin(a),
    ];
  },
  // One continuous band: each committee hands over to the next.
  mobius(i, s) {
    const w = ((i / (RIDGES - 1)) * 2 - 1) * 0.42;
    const a = s * TAU;
    const r = 0.86 + w * Math.cos(a / 2);
    return [r * Math.cos(a), r * Math.sin(a) * 0.98, w * Math.sin(a / 2) * 1.5];
  },
  summit(i, s) {
    const x = s * 2.5 - 1.25;
    const z = 1 - (i / (RIDGES - 1)) * 2;
    const g = (cx: number, cz: number, w: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / w);
    const y =
      1.55 * g(0.28, -0.15, 0.13) +
      0.62 * g(-0.5, 0.2, 0.09) +
      0.4 * g(0.8, 0.35, 0.07) +
      0.03 * Math.sin(x * 9 + z * 6);
    return [x, -0.72 + y, z];
  },
  // Nested orbits, each on its own tilt.
  orbit(i, s) {
    const r = 0.22 + (i / (RIDGES - 1)) * 0.98;
    const a = orbitAngle(i, s);
    const tilt = i * 0.075;
    const x = r * Math.cos(a);
    const z = r * Math.sin(a);
    return [x, z * Math.sin(tilt), z * Math.cos(tilt)];
  },
  // Arcs leaving a single source.
  signal(i, s) {
    const band = i % 9;
    const lean = (Math.floor(i / 9) / Math.max(1, Math.ceil(RIDGES / 9) - 1) - 0.5) * 1.5;
    const r = 0.16 + band * 0.2;
    const a = (s - 0.5) * 1.9;
    const x = r * Math.cos(a);
    return [-0.8 + x * Math.cos(lean), r * Math.sin(a), x * Math.sin(lean)];
  },
  // A pole and a swallow-tailed flag. Ridges.tsx makes the cloth wave.
  flag(i, s) {
    const pole = 3;
    if (i < pole) return [-0.98 + (i - 1) * 0.022, -1.28 + 2.56 * s, i === 1 ? 0.02 : 0];
    const h = (i - pole) / (RIDGES - pole - 1);
    const reach = 2.05 - 0.42 * (1 - Math.abs(2 * h - 1));
    return [-0.94 + reach * s, 1.22 - 1.3 * h, 0.1 * s * Math.sin(s * 5)];
  },
  // Circuit lines running past the viewer, stepping sideways as they go.
  tunnel(i, s) {
    let lane = i + 0.5;
    for (let j = 1; j <= 5; j++) {
      const at = (j - 0.8 * hash(i * 3.1 + j)) / 5;
      lane += (hash(i + j * 7.7) > 0.5 ? 0.42 : -0.42) * smoothstep(at - 0.012, at + 0.012, s);
    }
    const a = (lane / RIDGES) * TAU;
    return [1.95 * spow(Math.cos(a), 0.55), 1.2 * spow(Math.sin(a), 0.55), -8 + 12.6 * s];
  },
  // Loose filaments adrift around the pieces, before the print has formed.
  scatter(i, s) {
    const a = i * 2.399963;
    const y = 1 - (2 * (i + 0.5)) / RIDGES;
    const flat = Math.sqrt(1 - y * y);
    const r = 1.05 + 0.75 * hash(i);
    const length = (s - 0.5) * (0.16 + 0.34 * hash(i + 5));
    const lean = hash(i + 11) * TAU;
    return [
      r * 1.35 * flat * Math.cos(a) + length * Math.cos(lean),
      r * 0.8 * y + length * Math.sin(lean),
      r * 0.7 * flat * Math.sin(a) + length * 0.6 * Math.sin(lean * 2),
    ];
  },
  // Parallel circuit lines, lying exactly on the straightened ridges of the opening film.
  traces(i, s) {
    // They run whichever way they do in the mark, so none has to turn right round.
    const { points } = print[i];
    const y = 1.6 - 3.2 * (points[0][1] > points[points.length - 1][1] ? s : 1 - s);
    return [(lanes[i] - RIDGES / 2) * PITCH + bend(y), y, 0.066];
  },
  // Someone in a hood. Ridges.tsx lights the eyes.
  hacker: (i, s) => hackerLine(i, s, RIDGES),
  // The request path through an application, intact.
  busFixed: bus,
  // The same path with a flaw at the API layer: lines fray and data escapes.
  busBroken(i, s) {
    const [x, y, z] = bus(i, s);
    const below = smoothstep(PLATE_Y[1] + 0.02, PLATE_Y[1] - 0.3, y);
    if (i % 3 === 0) {
      const dir = i % 2 ? 1 : -1;
      const out = Math.max(0, PLATE_Y[1] - y);
      return [
        x + dir * out * (0.62 + 0.3 * hash(i)),
        Math.max(y, PLATE_Y[1] - out * (0.25 + 0.4 * hash(i + 9))),
        z + out * (hash(i + 4) - 0.35) * 0.8,
      ];
    }
    const settle = 1 - 0.55 * smoothstep(PLATE_Y[1] - 0.3, -1.3, y);
    return [
      x + below * settle * 0.26 * Math.sin(y * 7 + i * 2.1),
      y,
      z + below * settle * 0.26 * Math.cos(y * 6 + i * 1.3),
    ];
  },
};

const cache = new Map<FormName, Float32Array>();

export function formPositions(name: FormName): Float32Array {
  const hit = cache.get(name);
  if (hit) return hit;
  const data = new Float32Array(RIDGES * SAMPLES * 3);
  for (let i = 0; i < RIDGES; i++) {
    const flat = name === "fingerprint" || name === "dust" ? resample(print[i].points, SAMPLES) : null;
    for (let j = 0; j < SAMPLES; j++) {
      const s = j / (SAMPLES - 1);
      const p: V3 = flat
        ? [flat[j][0], flat[j][1], 0]
        : forms[name as Exclude<FormName, Printed>](i, s);
      data.set(p, (i * SAMPLES + j) * 3);
    }
  }
  cache.set(name, data);
  return data;
}

/** One line of a flat form, as the direction and length of each step along it. */
function steps(form: Float32Array, i: number) {
  const angle = new Float32Array(SAMPLES - 1);
  const length = new Float32Array(SAMPLES - 1);
  for (let j = 0; j < SAMPLES - 1; j++) {
    const a = (i * SAMPLES + j) * 3;
    const dx = form[a + 3] - form[a];
    const dy = form[a + 4] - form[a + 1];
    length[j] = Math.hypot(dx, dy);
    angle[j] = Math.atan2(dy, dx);
    // Keep turning the same way instead of jumping at half a turn.
    if (j) angle[j] += TAU * Math.round((angle[j - 1] - angle[j]) / TAU);
  }
  return { angle, length };
}

type Curl = { from: ReturnType<typeof steps>; to: ReturnType<typeof steps>; hold: number };
let curls: Curl[] | null = null;

/**
 * Line `i` part-way from "traces" to the print, written into `out`. It bends into
 * shape around a fixed point, the way a wire would, so neighbours stay apart.
 */
export function curl(i: number, amount: number, out: Float32Array) {
  const traces = formPositions("traces");
  const mark = formPositions("fingerprint");
  curls ??= print.map((_, n) => {
    const from = steps(traces, n);
    const to = steps(mark, n);
    const hold = PADS[n] ? SAMPLES - 1 : SAMPLES >> 1;
    const h = Math.min(hold, SAMPLES - 2);
    const whole = TAU * Math.round((from.angle[h] - to.angle[h]) / TAU);
    for (let j = 0; j < to.angle.length; j++) to.angle[j] += whole;
    return { from, to, hold };
  });
  const { from, to, hold } = curls[i];
  const mix = (a: number, b: number) => a + (b - a) * amount;
  const base = i * SAMPLES * 3;
  const put = (j: number, x: number, y: number) => {
    const at = base + j * 3;
    out[at] = x;
    out[at + 1] = y;
    out[at + 2] = mix(traces[at + 2], mark[at + 2]);
  };
  const h = base + hold * 3;
  const x0 = mix(traces[h], mark[h]);
  const y0 = mix(traces[h + 1], mark[h + 1]);
  put(hold, x0, y0);
  for (const way of [-1, 1]) {
    let x = x0;
    let y = y0;
    for (let j = hold + way; j >= 0 && j < SAMPLES; j += way) {
      const n = way > 0 ? j - 1 : j;
      const a = mix(from.angle[n], to.angle[n]);
      const l = mix(from.length[n], to.length[n]) * way;
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      put(j, x, y);
    }
  }
}

/** Line weight per form: open shapes carry a heavier line than dense ones. */
export const FORM_RADIUS: Record<FormName, number> = {
  fingerprint: STROKE / 2,
  strata: 0.011,
  helix: 0.017,
  shield: 0.0085,
  years: 0.016,
  mobius: 0.0095,
  summit: 0.0085,
  orbit: 0.008,
  signal: 0.013,
  busBroken: 0.011,
  busFixed: 0.011,
  flag: 0.0125,
  tunnel: 0.0085,
  scatter: 0.0075,
  traces: 0.009,
  hacker: 0.0105,
  padlock: 0.0105,
  keys: 0.0115,
  code: 0.0115,
  chain: 0.0135,
  growth: 0.0115,
  dust: 0,
};
