/**
 * The DSCS logo: a fingerprint whose lines rise to the top as a circuit.
 *
 * One function feeds the logo on the site and in print, Sentinel's chest emblem and
 * the 3D ridges, so they are always the same shape. Lines are polylines with y up,
 * roughly x -0.8..0.8 and y -1.2..1.2. The sponsor video keeps the first logo, which
 * is in video/mark.ts.
 */
export type Point = [number, number];
export type Ridge = {
  points: Point[];
  /** True when the end of the line finishes in a circuit pad. */
  pad: boolean;
};

type Options = {
  /** How many rings to show, counted from the middle. 5 is the whole logo. */
  rings: number;
  /** A simpler drawing with fewer, heavier lines, for small sizes. */
  small: boolean;
  /** 0 is the DSCS logo. Any other number is a different finger from the same family. */
  seed: number;
};

/** The drawing below is in its own units, with y down; this many of them make one. */
const UNIT = 198;
/** The height of its middle. */
const MIDDLE = -4;

/** Line weight of the logo, and of its small version. */
export const STROKE = 13 / UNIT;
export const SMALL_STROKE = 20 / UNIT;
/** Radius of a pad, for a line of weight 1. */
export const PAD = 0.808;
/** The middle of the arches. */
export const CORE_Y = MIDDLE / UNIT;

/** Just large enough for the logo, pads and all: [width, height]. */
export const MARK_SIZE = [1.64, 2.48] as const;
export const MARK_VIEWBOX = `${-MARK_SIZE[0] / 2} ${-MARK_SIZE[1] / 2} ${MARK_SIZE[0]} ${MARK_SIZE[1]}`;

/** The letters of the logo's own DSCS, each 44 wide and 36 high, for a line of about 6 to 7.5. */
export const LETTERS = (() => {
  const s = "M44 0H10Q0 0 0 9T10 18H34Q44 18 44 27T34 36H0";
  return ["M0 0H28Q44 0 44 16V20Q44 36 28 36H0Z", s, "M44 0H16Q0 0 0 16V20Q0 36 16 36H44", s];
})();

const span = (from: Point, to: Point, steps: number): Point[] =>
  Array.from({ length: steps }, (_, i) => [from[0] + ((to[0] - from[0]) * (i + 1)) / steps, from[1] + ((to[1] - from[1]) * (i + 1)) / steps]);

/** A curve from `a` to `b` that leaves and arrives heading for `corner`. */
const curve = (a: Point, corner: Point, b: Point): Point[] =>
  Array.from({ length: 12 }, (_, i) => {
    const t = (i + 1) / 12;
    const mix = (n: 0 | 1) => (1 - t) ** 2 * a[n] + 2 * t * (1 - t) * corner[n] + t * t * b[n];
    return [mix(0), mix(1)];
  });

/** A line through `corners`, rounded off by `r`. */
function bent(corners: Point[], r: number): Point[] {
  const toward = (a: Point, b: Point): Point => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t = Math.min(r, d / 2) / d;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const out: Point[] = [corners[0]];
  corners.slice(1, -1).forEach((corner, i) => {
    const from = toward(corner, corners[i]);
    const to = toward(corner, corners[i + 2]);
    out.push(...span(out[out.length - 1], from, 12), ...curve(from, corner, to));
  });
  out.push(...span(out[out.length - 1], corners[corners.length - 1], 12));
  return out;
}

/** Round the middle at distance `r`, from one angle to another. */
const arc = (r: number, from: number, to: number): Point[] =>
  Array.from({ length: 61 }, (_, i) => {
    const a = from + ((to - from) * i) / 60;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

type Side = -1 | 1;
/** From `foot`, in at `bend`, to the start of the arch on that side. */
const leg = (side: Side, r: number, bend: number, foot: number, step: number) =>
  bent([[side * (r + step), foot], [side * (r + step), bend + step], [side * r, bend], [side * r, 0]], 11);

function arch(r: number, bend: number, left: number, right: number, step: number) {
  return [...leg(-1, r, bend, left, step), ...arc(r, -Math.PI, 0), ...leg(1, r, bend, right, step).reverse()];
}

/** Up over the arch as far as `x`, and from there straight up to `top`. */
function lift(side: Side, r: number, x: number, top: number): Point[] {
  const turn = 20;
  // Leaves the arch a little early, so the turn upwards is a curve.
  const a = Math.atan2(-Math.sqrt(r * r - x * x), x) + (side * turn) / r;
  const from: Point = [r * Math.cos(a), r * Math.sin(a)];
  const corner: Point = [x, from[1] - (x - from[0]) / Math.tan(a)];
  const up: Point = [x, corner[1] - turn];
  return [...arc(r, side < 0 ? -Math.PI : 0, a), ...curve(from, corner, up), ...span(up, [x, top], 12)];
}

/** `ring` is counted from the middle, `at` says at which ends there is a pad. */
type Line = { ring: number; points: Point[]; at?: "start" | "end" | "both" };

/** `vary` gives each finger its own lengths; it returns 0 for the logo. */
function whole(vary: (n: number, by: number) => number): Line[] {
  const shift = vary(0, 9);
  const rise = (side: Side, r: number, x: number, top: number, bend: number, foot: number) => [...leg(side, r, bend + shift, foot, 30), ...lift(side, r, x, top)];
  return [
    { ring: 0, points: span([0, 233], [0, 0], 24) },
    { ring: 0, points: span([-30, 205], [-30, 150 + vary(1, 14)], 12), at: "end" },
    { ring: 1, points: arch(30, 104 + shift, 206 + vary(2, 16), 190 + vary(3, 22), 30), at: "end" },
    { ring: 2, points: arch(60, 82 + shift, 164 + vary(4, 24), 178 + vary(5, 24), 30), at: "start" },
    { ring: 3, points: rise(-1, 90, 0, -236 + Math.abs(vary(6, 16)), 60, 136 + vary(7, 14)), at: "end" },
    { ring: 3, points: rise(1, 90, 30, -190 + vary(8, 26), 60, 122 + vary(9, 14)) },
    { ring: 4, points: rise(-1, 120, -30, -196 + vary(10, 26), 38, 82 + vary(11, 8)), at: "end" },
    { ring: 4, points: rise(1, 120, 60, -168 + vary(12, 26), 38, 94 + vary(13, 12)), at: "both" },
    { ring: 5, points: lift(-1, 150, -60, -176 + vary(14, 14)), at: "start" },
    { ring: 5, points: arc(150, 0, -0.911 + vary(15, 0.1)), at: "end" },
  ];
}

function simple(): Line[] {
  const rise = (side: Side, r: number, x: number, top: number, foot: number) => [...leg(side, r, 58, foot, 46), ...lift(side, r, x, top)];
  return [
    { ring: 0, points: span([0, 230], [0, 6], 24) },
    { ring: 1, points: arch(46, 94, 200, 176, 46), at: "end" },
    { ring: 2, points: rise(-1, 92, 0, -228, 132), at: "end" },
    { ring: 2, points: rise(1, 92, 46, -176, 118) },
    { ring: 3, points: lift(-1, 138, -46, -172), at: "start" },
    { ring: 3, points: arc(138, 0, -0.86), at: "end" },
  ];
}

const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return x - Math.floor(x);
};

/** Cuts a line in two, `at` along it from 0 to 1, leaving a gap. A negative gap makes the two overlap. */
function cut(points: Point[], at: number, gap: number): [Point[], Point[]] {
  const count = 400;
  const even = resample(points, count);
  const half = ((gap / 2) * (count - 1)) / lengthOf(points);
  const middle = at * (count - 1);
  return [even.slice(0, Math.round(middle - half) + 1), even.slice(Math.round(middle + half))];
}

export function fingerprint(options: Partial<Options> = {}): Ridge[] {
  const { rings, small, seed } = { rings: 5, small: false, seed: 0, ...options };
  const vary = (n: number, by: number) => (seed ? (hash(seed * 17 + n) * 2 - 1) * by : 0);
  const mirror = seed % 2 ? -1 : 1;
  const ridges: Ridge[] = [];
  (small ? simple() : whole(vary)).forEach(({ ring, points, at }, n) => {
    if (ring > rings) return;
    const line = points.map(([x, y]): Point => [(mirror * x) / UNIT, (MIDDLE - y) / UNIT]);
    // Other fingers have breaks in their ridges, each in its own places.
    const broken = seed > 0 && ring > 1;
    // A pad is always at the end of its line, so a line with two becomes two that overlap.
    if (at === "both" || broken) {
      const [a, b] = cut(line, broken ? 0.42 + vary(n + 20, 0.18) : 0.5, broken ? 0.12 : -0.1);
      ridges.push({ points: a.reverse(), pad: at === "both" || at === "start" }, { points: b, pad: at === "both" || at === "end" });
    } else ridges.push({ points: at === "start" ? line.reverse() : line, pad: at !== undefined });
  });
  return ridges;
}

/** A piece of line number `line`, from one share of its length to another. */
export type Strand = Ridge & { line: number; from: number; to: number };

/** The logo as exactly `count` lines, for shapes that need that many. Its lines are cut into pieces that overlap, so no joint shows. */
export function strands(count: number): Strand[] {
  const lines = fingerprint().map((ridge) => ({ ...ridge, length: lengthOf(ridge.points), pieces: 1 }));
  for (let n = lines.length; n < count; n++) lines.reduce((a, b) => (b.length / b.pieces > a.length / a.pieces ? b : a)).pieces++;
  return lines.flatMap(({ points, pad, pieces }, line) => {
    const out: Strand[] = [];
    let rest = points;
    for (let left = pieces; left > 1; left--) {
      const [piece, after] = cut(rest, 1 / left, -0.1);
      out.push({ points: piece, pad: false, line, from: (pieces - left) / pieces, to: (pieces - left + 1) / pieces });
      rest = after;
    }
    out.push({ points: rest, pad, line, from: 1 - 1 / pieces, to: 1 });
    return out;
  });
}

export const lengthOf = (points: Point[]) => points.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);

export function resample(points: Point[], count: number): Point[] {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  const total = lengths[lengths.length - 1];
  const out: Point[] = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const d = (i / (count - 1)) * total;
    while (seg < points.length - 2 && lengths[seg + 1] < d) seg++;
    const span = lengths[seg + 1] - lengths[seg] || 1;
    const t = Math.min(1, Math.max(0, (d - lengths[seg]) / span));
    out.push([
      points[seg][0] + (points[seg + 1][0] - points[seg][0]) * t,
      points[seg][1] + (points[seg + 1][1] - points[seg][1]) * t,
    ]);
  }
  return out;
}

/** SVG path data. Rounded so server and browser render identical markup. */
export function toPath(points: Point[], samples = 90): string {
  return resample(points, samples)
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)} ${(-y).toFixed(3)}`)
    .join("");
}

/** The whole logo as SVG markup, in the current text colour, for the print scripts. */
export function markSvg({ rings, small = false, pads = "currentColor", samples = 160, attributes = "" }: { rings?: number; small?: boolean; pads?: string; samples?: number; attributes?: string } = {}) {
  const line = small ? SMALL_STROKE : STROKE;
  const drawn = fingerprint({ small, ...(rings ? { rings } : {}) });
  const dots = drawn.filter((r) => r.pad).map(({ points }) => {
    const [x, y] = points[points.length - 1];
    return `<circle cx="${x.toFixed(4)}" cy="${(-y).toFixed(4)}" r="${(line * PAD).toFixed(4)}" fill="${pads}" stroke="none"/>`;
  });
  return `<svg ${attributes} viewBox="${MARK_VIEWBOX}" overflow="visible" fill="none" stroke="currentColor" stroke-width="${line.toFixed(4)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawn.map((r) => `<path d="${toPath(r.points, samples)}"/>`).join("")}${dots.join("")}</svg>`;
}

/** The logo's own DSCS as SVG markup. `gap` is from one letter to the next, where 44 is touching. */
export function wordSvg({ gap = 58, line = 6, attributes = "" }: { gap?: number; line?: number; attributes?: string } = {}) {
  return `<svg ${attributes} viewBox="${wordBox(gap, line)}" fill="none" stroke="currentColor" stroke-width="${line}" role="img" aria-label="DSCS">${LETTERS.map((d, i) => `<path d="${d}" transform="translate(${gap * i} 0)"/>`).join("")}</svg>`;
}
export const wordBox = (gap: number, line: number) => `${-line / 2} ${-line / 2} ${gap * 3 + 44 + line} ${36 + line}`;
