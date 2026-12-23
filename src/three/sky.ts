/**
 * Shared between the team page (cards, as real buttons) and the canvas
 * (particles, points and lines). The canvas owns the motion and writes each
 * card's transform, so the two can never drift apart.
 */
export const sky = {
  layer: null as HTMLElement | null,
  hero: null as HTMLElement | null,
  caption: null as HTMLElement | null,
  cards: [] as (HTMLElement | null)[],
  count: 0,
  /** Card focused from the keyboard, or -1. */
  focus: -1,
  /** A profile is open: hold still behind it. */
  open: false,
};

export type Seat = { x: number; y: number; z: number };
export type Chart = { width: number; seats: Seat[]; links: [number, number][] };

export const CARD_RATIO = 1.36;
const TOP = 96;
const BOTTOM = 84;

const rand = (n: number) => {
  const x = Math.sin(n * 91.7 + 17.3) * 24634.6345;
  return x - Math.floor(x);
};

/**
 * Arrange n cards over the screen without overlaps. Positions are pixels from
 * the centre; z is depth in world units. Listed order runs outwards, so the
 * first people in the committee sit nearest the middle.
 */
export function chart(n: number, W: number, H: number): Chart {
  const side = Math.max(16, W * 0.04);
  const areaW = W - side * 2;
  const areaH = H - TOP - BOTTOM;
  const small = W < 768;
  const tight = small || n > 20;
  const width = Math.max(64, Math.min(216, Math.sqrt((areaW * areaH * (tight ? 0.46 : 0.36)) / (Math.max(1, n) * CARD_RATIO))));
  const height = width * CARD_RATIO;
  const middle = (TOP - BOTTOM) / 2;
  const limitX = Math.max(0, areaW / 2 - width * 0.56);
  const limitY = Math.max(0, areaH / 2 - height * 0.54);

  const seats = Array.from({ length: n }, (_, i): Seat => {
    const r = Math.sqrt((i + 0.35) / n);
    const a = i * 2.399963 + 0.6;
    return { x: r * Math.cos(a) * limitX * 1.1, y: middle + r * Math.sin(a) * limitY * 1.1, z: small ? -0.7 + 1.2 * rand(i + 2) : -2.6 + 3.6 * rand(i + 2) };
  });

  const gapX = width * (tight ? 1.08 : 1.16) + 10;
  const gapY = height * (tight ? 1.06 : 1.12) + 10;
  for (let step = 0; step < 400; step++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = seats[j].x - seats[i].x;
        const dy = seats[j].y - seats[i].y;
        const ox = gapX - Math.abs(dx);
        const oy = gapY - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox / gapX < oy / gapY) {
          const push = (ox / 2) * 0.5 * (dx < 0 ? -1 : 1);
          seats[i].x -= push;
          seats[j].x += push;
        } else {
          const push = (oy / 2) * 0.5 * (dy < 0 ? -1 : 1);
          seats[i].y -= push;
          seats[j].y += push;
        }
      }
    }
    for (const s of seats) {
      s.x = Math.max(-limitX, Math.min(limitX, s.x));
      s.y = Math.max(middle - limitY, Math.min(middle + limitY, s.y));
    }
  }

  // Shortest set of lines that reaches everyone.
  const links: [number, number][] = [];
  const reached = new Set([0]);
  while (n > 1 && reached.size < n) {
    let best: [number, number] = [0, 0];
    let shortest = Infinity;
    for (const i of reached) {
      for (let j = 0; j < n; j++) {
        if (reached.has(j)) continue;
        const d = Math.hypot(seats[i].x - seats[j].x, seats[i].y - seats[j].y);
        if (d < shortest) {
          shortest = d;
          best = [i, j];
        }
      }
    }
    links.push(best);
    reached.add(best[1]);
  }
  return { width, seats, links };
}
