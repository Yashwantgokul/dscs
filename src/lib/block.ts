import type { Loop } from "./letters";

/**
 * Just enough 3D for the footer's film: flat letters with thickness, seen by one camera and
 * drawn on a plain 2D canvas. It needs no WebGL, so it works beside the site's own scene
 * and on phones where that one is switched off.
 *
 * The world is the page itself: one unit is one pixel, y points down, the letters' faces
 * lie at z = 0 and their backs behind that. A camera with no yaw, no pitch and the
 * distance `lens` sees the page exactly as it is laid out.
 */
export type Camera = { x: number; y: number; distance: number; yaw: number; pitch: number };
type Spot = { x: number; y: number; depth: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Shot = ReturnType<typeof look>;

const NEAR = 0.04;

export function look(camera: Camera, lens: number, W: number, H: number) {
  const [sy, cy, sp, cp] = [Math.sin(camera.yaw), Math.cos(camera.yaw), Math.sin(camera.pitch), Math.cos(camera.pitch)];
  // Closer still when the camera itself is, or it would look straight through the letters.
  const near = Math.min(lens * NEAR, camera.distance * 0.3);
  /** Into the camera's space: x and y across the view, depth away from the lens. */
  const see = (px: number, py: number, pz: number): Spot => {
    const qx = px - camera.x;
    const qy = py - camera.y;
    const z = qx * sy + pz * cy;
    return { x: qx * cy - pz * sy, y: qy * cp - z * sp, depth: camera.distance - (qy * sp + z * cp) };
  };
  const flat = (s: Spot): [number, number] => [W / 2 + (lens * s.x) / s.depth, H / 2 + (lens * s.y) / s.depth];
  /** Cuts off whatever is behind the lens, then puts the rest on screen. */
  const outline = (spots: Spot[]) => {
    const out: [number, number][] = [];
    spots.forEach((b, i) => {
      const a = spots[(i || spots.length) - 1];
      if (a.depth > near !== b.depth > near) {
        const t = (a.depth - near) / (a.depth - b.depth);
        out.push(flat({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, depth: near }));
      }
      if (b.depth > near) out.push(flat(b));
    });
    return out;
  };
  /** Whether any of these points' surroundings can be on screen. */
  const visible = (points: [number, number][]) =>
    points.some(([x]) => x > 0) && points.some(([x]) => x < W) && points.some(([, y]) => y > 0) && points.some(([, y]) => y < H);
  return { see, flat, outline, visible, near };
}

const trace = (path: Path2D | CanvasRenderingContext2D, points: [number, number][]) => {
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
};

export function face({ see, outline }: Shot, loops: Loop[]) {
  const path = new Path2D();
  for (const loop of loops) {
    const points = outline(loop.map(([x, y]) => see(x, y, 0)));
    if (points.length > 2) trace(path, points);
  }
  return path;
}

/** The sides of a letter that can be seen, furthest first, lit from the upper left. */
export function drawSides(c: CanvasRenderingContext2D, { see, outline, visible }: Shot, loops: Loop[], thick: number, light: number) {
  const sides: { depth: number; points: [number, number][]; grey: number }[] = [];
  for (const loop of loops) {
    const front = loop.map(([x, y]) => see(x, y, 0));
    const back = loop.map(([x, y]) => see(x, y, -thick));
    loop.forEach(([bx, by], i) => {
      const j = (i || loop.length) - 1;
      const points = outline([front[j], front[i], back[i], back[j]]);
      if (points.length < 3 || !visible(points)) return;
      let area = 0;
      points.forEach(([x, y], n) => {
        const [px, py] = points[(n || points.length) - 1];
        area += px * y - x * py;
      });
      // Outlines run one way and holes the other, so this drops every side that faces away.
      if (area >= 0) return;
      const [ax, ay] = loop[j];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const lit = Math.max(0, ((ay - by) * 0.86 + (bx - ax) * 0.5) / long);
      sides.push({ depth: front[i].depth + front[j].depth + back[i].depth + back[j].depth, points, grey: 3 * Math.round((5 + light * (20 + 70 * lit)) / 3) });
    });
  }
  sides.sort((a, b) => b.depth - a.depth);
  c.lineWidth = 1;
  // Neighbours of one shade go down together, which is far less work than one by one.
  sides.forEach(({ points, grey }, i) => {
    if (grey !== sides[i - 1]?.grey) c.beginPath();
    trace(c, points);
    if (grey === sides[i + 1]?.grey) return;
    c.fillStyle = c.strokeStyle = `rgb(${grey} ${grey} ${grey})`;
    c.fill();
    // Closes the hairline between neighbours.
    c.stroke();
  });
}

/**
 * Lays a picture on the letters' plane at `to`, or only the part of it within `inside`.
 * A canvas can skew a picture but not put it in perspective, so it goes down in tiles,
 * each skewed to fit its own place. They are small enough for the joins not to show.
 */
export function layPicture(c: CanvasRenderingContext2D, { see, flat, visible, near }: Shot, dpr: number, picture: HTMLCanvasElement, to: Rect, inside: Rect, turned: boolean) {
  const left = Math.max(to.x, inside.x);
  const top = Math.max(to.y, inside.y);
  const w = Math.min(to.x + to.w, inside.x + inside.w) - left;
  const h = Math.min(to.y + to.h, inside.y + inside.h) - top;
  if (w <= 0 || h <= 0) return;
  const [columns, rows] = turned ? [5, 6] : [1, 1];
  /** Picture pixels per pixel of the page, and per tile. */
  const [kx, ky] = [picture.width / to.w, picture.height / to.h];
  const [sw, sh] = [(w / columns) * kx, (h / rows) * ky];
  const corners = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: columns + 1 }, (_, i) => {
      const spot = see(left + (w * i) / columns, top + (h * r) / rows, 0);
      return spot.depth > near ? flat(spot) : null;
    }),
  );
  // A little larger than its place, so no gap shows between tiles.
  const spare = turned ? 1.03 : 1;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < columns; i++) {
      const [a, b, d, e] = [corners[r][i], corners[r][i + 1], corners[r + 1][i], corners[r + 1][i + 1]];
      if (!a || !b || !d || !e || !visible([a, b, d, e])) continue;
      // Averages of opposite edges, so the misfit is shared between both sides.
      const across = [(b[0] - a[0] + e[0] - d[0]) / 2, (b[1] - a[1] + e[1] - d[1]) / 2];
      const down = [(d[0] - a[0] + e[0] - b[0]) / 2, (d[1] - a[1] + e[1] - b[1]) / 2];
      const x = (a[0] + b[0] + d[0] + e[0]) / 4 - across[0] / 2 - down[0] / 2;
      const y = (a[1] + b[1] + d[1] + e[1]) / 4 - across[1] / 2 - down[1] / 2;
      c.setTransform((dpr * across[0]) / sw, (dpr * across[1]) / sw, (dpr * down[0]) / sh, (dpr * down[1]) / sh, dpr * x, dpr * y);
      const sx = (left - to.x) * kx + sw * i;
      const sy = (top - to.y) * ky + sh * r;
      const [tw, th] = [Math.min(sw * spare, picture.width - sx), Math.min(sh * spare, picture.height - sy)];
      if (tw > 0 && th > 0) c.drawImage(picture, sx, sy, tw, th, 0, 0, tw, th);
    }
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
}
