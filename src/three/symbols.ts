/**
 * The pillars' symbols, each drawn with the same 28 lines as every other form in forms.ts.
 * A symbol is a list of lines, and a line is a list of corners in a box of roughly
 * -1.25..1.25. The lines are then walked at an even pace, so any of them can become any other.
 */
type P2 = [number, number];
type V3 = [number, number, number];
type Line = V3[];

const TAU = Math.PI * 2;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** `n` values spread evenly from `a` to `b`. */
const spread = (n: number, a: number, b: number) => range(n).map((i) => (n > 1 ? a + ((b - a) * i) / (n - 1) : (a + b) / 2));

const circle = (cx: number, cy: number, r: number, from = 0, to = TAU): P2[] => spread(49, from, to).map((a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]);

/** A closed outline with its corners rounded off by up to `r`. */
function rounded(corners: P2[], r: number): P2[] {
  const out: P2[] = [];
  corners.forEach((c, i) => {
    const toward = (n: P2): P2 => {
      const [dx, dy] = [n[0] - c[0], n[1] - c[1]];
      const d = Math.hypot(dx, dy);
      const k = Math.min(r, d / 2) / d;
      return [c[0] + dx * k, c[1] + dy * k];
    };
    const a = toward(corners.at(i - 1)!);
    const b = toward(corners[(i + 1) % corners.length]);
    for (const t of spread(7, 0, 1)) out.push([0, 1].map((n) => (1 - t) ** 2 * a[n] + 2 * t * (1 - t) * c[n] + t * t * b[n]) as P2);
  });
  return [...out, out[0]];
}

const flat = (outline: P2[], z: number): Line => outline.map(([x, y]) => [x, y, z]);
/** The same outline `n` times from back to front, which reads as something solid. */
const solid = (outline: P2[], n: number, depth: number, z = 0) => spread(n, z - depth / 2, z + depth / 2).map((at) => flat(outline, at));
const place = (outline: P2[], angle: number, x = 0, y = 0): P2[] =>
  outline.map(([px, py]) => [x + px * Math.cos(angle) - py * Math.sin(angle), y + px * Math.sin(angle) + py * Math.cos(angle)]);

/** How far an outline is from `centre` in the direction `a`. */
function reach(outline: P2[], [cx, cy]: P2, a: number) {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  let far = 0;
  outline.forEach(([x1, y1], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length];
    const [ex, ey] = [x2 - x1, y2 - y1];
    const cross = dx * ey - dy * ex;
    if (Math.abs(cross) < 1e-9) return;
    const t = ((x1 - cx) * ey - (y1 - cy) * ex) / cross;
    const u = ((x1 - cx) * dy - (y1 - cy) * dx) / cross;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) far = Math.max(far, t);
  });
  return far;
}
/** `n` outlines growing from `inner` to `outer` like the ridges of a print. `lift` gives the depth of each, from 0 to 1. */
function ripple(inner: P2[], outer: P2[], centre: P2, n: number, lift: (k: number) => number): Line[] {
  const angles = spread(241, -Math.PI / 2, TAU - Math.PI / 2);
  const near = angles.map((a) => reach(inner, centre, a));
  const far = angles.map((a) => reach(outer, centre, a));
  return spread(n, 0, 1).map((k) =>
    angles.map((a, i) => {
      const r = near[i] + (far[i] - near[i]) * k;
      return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a), lift(k)];
    }),
  );
}

/** A round hole over a slot that widens downwards. `size` is the radius of the hole. */
const keyhole = ([x, y]: P2, size: number): P2[] => [
  ...circle(x, y, size, -0.3 * Math.PI, 1.3 * Math.PI),
  [x - size * 0.95, y - size * 2.7],
  [x + size * 0.95, y - size * 2.7],
];

function padlock(): Line[] {
  const eye: P2 = [0, -0.42];
  const body = rounded([[-0.86, -1.2], [0.86, -1.2], [0.86, 0.22], [-0.86, 0.22]], 0.2);
  const hole = keyhole(eye, 0.15);
  const deep = 0.22;
  // Round the bar of the shackle, which goes a little way into the body.
  const shackle = range(8).map((i): Line => {
    const a = (i / 8) * TAU;
    const r = 0.53 + 0.095 * Math.cos(a);
    const z = 0.095 * Math.sin(a);
    return [[r, 0.22, z], ...circle(0, 0.62, r, 0, Math.PI).map(([x, y]): V3 => [x, y, z]), [-r, 0.22, z]];
  });
  return [...ripple(hole, body, eye, 14, (k) => deep * (1 - 0.12 * k ** 6)), ...solid(body, 6, deep * 1.7), ...shackle];
}

/** A pair of keys, one for faculty and one for students, crossed at the middle. */
function keys(): Line[] {
  const bow = 0.42;
  const bar = 0.085;
  const neck = Math.asin(bar / bow);
  const outline: P2[] = [
    ...circle(0, 0.86, bow, -Math.PI / 2 + neck, 1.5 * Math.PI - neck),
    ...rounded([[-bar, 0.3], [-bar, -1.3], [bar, -1.3], [bar, -1.2], [0.36, -1.2], [0.36, -1.0], [0.22, -1.0], [0.22, -0.88], [0.36, -0.88], [0.36, -0.68], [bar, -0.68], [bar, 0.3]], 0.03).slice(4, -4),
  ];
  const closed = [...outline, outline[0]];
  const hole = circle(0, 0.86, 0.23);
  const key = (angle: number, z: number, mirror: number) =>
    [...solid(closed, 7, 0.15, z), ...solid(hole, 5, 0.15, z), ...solid(circle(0, 0.86, 0.325), 2, 0.15, z)].map((line) => {
      const turned = place(line.map(([x, y]) => [x * mirror, y]), angle);
      return line.map(([, , depth], i): V3 => [turned[i][0], turned[i][1], depth]);
    });
  return [...key(0.62, 0.13, 1), ...key(-0.62, -0.13, -1)];
}

/** Ripples spreading from a keyhole to the edge of the shield. */
export function keyShield(outline: (t: number) => P2): Line[] {
  const eye: P2 = [0, 0.12];
  return ripple(keyhole(eye, 0.15), range(200).map((i) => outline(i / 200)), eye, 28, (k) => 0.42 * (1 - k * k));
}

/** The sign for code. */
function code(): Line[] {
  const chevron = (way: number): P2[] =>
    rounded(([[-1.24, 0], [-0.62, 0.72], [-0.42, 0.54], [-0.9, 0], [-0.42, -0.54], [-0.62, -0.72]] as P2[]).map(([x, y]) => [x * way, y]), 0.05);
  const slash = rounded([[0.13, 0.98], [0.37, 0.98], [-0.13, -0.98], [-0.37, -0.98]], 0.05);
  return [...solid(chevron(1), 9, 0.36), ...solid(slash, 10, 0.36), ...solid(chevron(-1), 9, 0.36)];
}

/** Three links, each holding the next. */
function chain(): Line[] {
  const link = (at: number, n: number, upright: boolean) =>
    range(n).map((i): Line => {
      const a = (i / n) * TAU;
      const r = 0.29 + 0.1 * Math.cos(a);
      const off = 0.1 * Math.sin(a);
      const half = 0.27;
      const loop: P2[] = [...circle(half, 0, r, -Math.PI / 2, Math.PI / 2), ...circle(-half, 0, r, Math.PI / 2, 1.5 * Math.PI)];
      // Along the diagonal, so that all three fit the box.
      return [...loop, loop[0]].map(([x, y]) => {
        const [px, py, pz] = upright ? [x + at, off, y] : [x + at, y, off];
        const c = Math.SQRT1_2;
        return [(px - py) * c, (px + py) * c, pz];
      });
    });
  return [...link(-0.87, 9, false), ...link(0, 10, true), ...link(0.87, 9, false)];
}

/** Bars that rise, and an arrow that rises with them. */
function growth(): Line[] {
  const bars = range(4).flatMap((i) => {
    const x = -0.9 + i * 0.6;
    const top = -0.72 + i * 0.36;
    return solid(rounded([[x - 0.2, -1.15], [x + 0.2, -1.15], [x + 0.2, top], [x - 0.2, top]], 0.03), 5, 0.4);
  });
  const arrow = rounded([[-1.14, -0.32], [-0.36, 0.3], [-0.06, 0.1], [0.72, 0.84], [0.52, 1.04], [1.16, 1.2], [1.02, 0.54], [0.83, 0.73], [-0.05, -0.1], [-0.35, 0.1], [-1.04, -0.45]], 0.03);
  return [...bars, ...solid(arrow, 8, 0.24)];
}

const at = (line: Line, lengths: number[], s: number): V3 => {
  const goal = s * lengths[lengths.length - 1];
  let n = 1;
  while (n < lengths.length - 1 && lengths[n] < goal) n++;
  const k = Math.min(1, Math.max(0, (goal - lengths[n - 1]) / (lengths[n] - lengths[n - 1] || 1)));
  return [0, 1, 2].map((d) => line[n - 1][d] + (line[n][d] - line[n - 1][d]) * k) as V3;
};

/** Turns a symbol into a form: a point for line `i`, at `s` from 0 to 1 along it. It is drawn the first time it is needed. */
export function traced(draw: () => Line[]) {
  let kit: { line: Line; lengths: number[] }[] | undefined;
  return (i: number, s: number): V3 => {
    kit ??= draw().map((line) => {
      let total = 0;
      return { line, lengths: line.map((p, n) => (total += n ? Math.hypot(...([0, 1, 2].map((d) => p[d] - line[n - 1][d]) as V3)) : 0)) };
    });
    const { line, lengths } = kit[i % kit.length];
    return at(line, lengths, s);
  };
}

export const symbols = { padlock, keys, code, chain, growth };
