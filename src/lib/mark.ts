/**
 * The DSCS fingerprint, generated rather than drawn.
 *
 * One function feeds the SVG logo, the favicon, Sentinel's chest emblem and the
 * 3D ridges, so they are always the same shape. To use the official artwork
 * instead, return its centre-lines from `fingerprint()` as polylines (y up,
 * roughly x -1..1 and y -1.25..1.25) and everything downstream follows.
 */
export type Point = [number, number];
export type Ridge = {
  points: Point[];
  /** True when the end of the line finishes in a circuit pad. */
  pad: boolean;
};

type Options = {
  rings: number;
  /** Radius of the innermost ring and distance between rings. */
  inner: number;
  spacing: number;
  /** Break the rings into separate ridges, as in a real print. */
  breaks: boolean;
  /** 0 is the DSCS mark. Any other number is a different finger. */
  seed: number;
};

const CENTRE_Y = -0.3;
const TAU = Math.PI * 2;

function ringPoint(k: number, r: number, a: number, seed: number): Point {
  const own = seed ? 1.7 : 1;
  const wobble = 1 + own * (0.028 * Math.sin(2 * a + k * 0.4 + seed * 1.9) + 0.018 * Math.sin(3 * a - k * 0.55 + seed * 2.7));
  return [r * wobble * Math.cos(a), CENTRE_Y + r * 1.13 * wobble * Math.sin(a)];
}

/** Chaikin corner cutting: rounds the bend where a ridge becomes a trace. */
function smooth(points: Point[], passes: number): Point[] {
  let out = points;
  for (let p = 0; p < passes; p++) {
    const next: Point[] = [out[0]];
    for (let i = 0; i < out.length - 1; i++) {
      const [ax, ay] = out[i];
      const [bx, by] = out[i + 1];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      next.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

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

/**
 * The circuit run a ridge turns into: up, a 45 degree jog outwards, up again.
 * Inner traces jog higher than outer ones so neighbours never cross.
 */
function trace(x: number, y: number, k: number, rings: number, side: 1 | -1, top: number): Point[] {
  const f = k / Math.max(1, rings - 1);
  const jog = side > 0 ? 0.02 + 0.2 * f : 0.03 + 0.2 * f;
  const jogY = side > 0 ? 0.46 + (1 - f) * 0.24 : 0.64 + (1 - f) * 0.16;
  const corners: Point[] = [
    [x, y + 0.04],
    [x, jogY],
    [x + side * jog, jogY + jog],
    [x + side * jog, Math.max(top, jogY + jog + 0.08)],
  ];
  // Densify so smoothing only softens the corners and the jog stays crisp.
  const out: Point[] = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [ax, ay] = corners[i - 1];
    const [bx, by] = corners[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.05));
    for (let j = 1; j <= n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  return out;
}

export function fingerprint(options: Partial<Options> = {}): Ridge[] {
  const { rings, inner, spacing, breaks, seed } = {
    rings: 10,
    inner: 0.075,
    spacing: 0.083,
    breaks: true,
    seed: 0,
    ...options,
  };
  const heights = [1.25, 1.04, 1.17, 0.95, 1.1, 0.9, 1.05, 0.86, 0.97, 0.78];
  const ridges: Ridge[] = [];

  for (let k = 0; k < rings; k++) {
    const f = k / Math.max(1, rings - 1);
    const r = inner + spacing * k;
    // Where the ring opens at the top. The mouth leans right, so ridges on the
    // left flow over the crown before they lift off.
    const right = 0.6 + 0.12 * f;
    const left = 0.42 + 0.06 * f;
    const aRight = Math.acos(right);
    const aLeft = Math.PI - Math.acos(left);
    const from = aLeft;
    const to = TAU + aRight;

    const cuts = breaks
      ? k < 2
        ? [Math.PI * (1.35 + 0.3 * k)]
        : [Math.PI * (1.08 + ((k * 0.37 + seed * 0.13) % 0.42)), Math.PI * (1.58 + ((k * 0.29 + seed * 0.17) % 0.38))]
      : [Math.PI * 1.5];
    const gap = breaks ? 0.032 / r : 0;

    const spans: [number, number][] = [];
    let start = from;
    for (const cut of cuts) {
      spans.push([start, cut - gap]);
      start = cut + gap;
    }
    spans.push([start, to]);

    spans.forEach(([a0, a1], index) => {
      const steps = Math.max(8, Math.ceil(((a1 - a0) * r) / 0.02));
      const arc: Point[] = [];
      for (let i = 0; i <= steps; i++) arc.push(ringPoint(k, r, a0 + ((a1 - a0) * i) / steps, seed));

      const isLeft = index === 0;
      const isRight = index === spans.length - 1;
      const lifts = isRight || (isLeft && k % 2 === 0);
      if (!lifts) {
        ridges.push({ points: arc, pad: false });
        return;
      }
      const run = isLeft ? arc.slice().reverse() : arc;
      const [x, y] = run[run.length - 1];
      const top = heights[(k + seed + (isLeft ? 3 : 0)) % heights.length];
      const side = isLeft ? -1 : 1;
      ridges.push({ points: smooth([...run, ...trace(x, y, k, rings, side, top)], 2), pad: true });
    });
  }
  // Mirrored across both axes: the print sits on top, its circuit lines run down,
  // and its open side faces right.
  return ridges.map((ridge) => ({ ...ridge, points: ridge.points.map(([x, y]): Point => [-x, -y]) }));
}

export const MARK_VIEWBOX = "-1.1 -1.34 2.2 2.68";

/** SVG path data. Rounded so server and browser render identical markup. */
export function toPath(points: Point[], samples = 48): string {
  return resample(points, samples)
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)} ${(-y).toFixed(3)}`)
    .join("");
}
