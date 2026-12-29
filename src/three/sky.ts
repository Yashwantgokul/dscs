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
  /** How many cards each level of the committee has, from the top down. */
  levels: [] as number[],
  /** Card focused from the keyboard, or -1. */
  focus: -1,
  /** A profile is open: hold still behind it. */
  open: false,
};

export type Seat = { x: number; y: number; z: number };
/** Two neighbouring rows, as places in the list of cards. `same` means that both belong to one level, which was too wide for the screen. */
export type Join = { above: number[]; below: number[]; same: boolean };
/** `pan` is how many pixels the tree is taller than the screen. */
export type Chart = { width: number; seats: Seat[]; joins: Join[]; pan: number };

export const CARD_RATIO = 1.36;
const TOP = 96;
export const BOTTOM = 84;
/** Room for the lines between two rows. */
const GAP = 30;

/** The middle of the space that the header and the caption leave free, in pixels from the centre. */
export const MIDDLE = (TOP - BOTTOM) / 2;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Arrange the committee as a tree, one level under the other. Positions are pixels from
 * the centre; z is depth in world units. A level too wide for the screen takes several rows.
 * Cards never shrink below a readable size: a tree that is then too tall starts at its top
 * and is moved up by `pan` as the visitor scrolls.
 */
export function chart(levels: number[], W: number, H: number): Chart {
  const small = W < 768;
  const areaW = W - Math.max(16, W * 0.04) * 2;
  const areaH = H - TOP - BOTTOM;
  const least = small ? clamp(areaW * 0.28, 84, 120) : 108;
  const most = small ? 3 : Math.max(3, Math.floor(areaW / (least * 1.25)));

  // Split every level into rows of about the same length.
  const rows = levels.flatMap((n, level) => {
    const count = Math.ceil(n / most);
    return Array.from({ length: count }, (_, i) => ({ level, n: Math.floor(n / count) + (i < n % count ? 1 : 0) }));
  });
  if (!rows.length) return { width: least, seats: [], joins: [], pan: 0 };
  const columns = Math.max(3, ...rows.map((row) => row.n));
  const spare = (rows.length - 1) * GAP;
  const width = Math.min(200, areaW / columns / 1.12, Math.max(least, (areaH - spare) / rows.length / CARD_RATIO));
  const height = width * CARD_RATIO;
  const tall = rows.length * height + spare;
  const pan = Math.max(0, tall - areaH);
  const step = Math.min(areaW / columns, width * 1.8);

  const seats: Seat[] = [];
  let y = MIDDLE - Math.min(tall, areaH) / 2 + height / 2;
  rows.forEach((row, i) => {
    if (i) y += height + GAP;
    // Short rows spread out a little, so the tree widens evenly.
    const apart = step * Math.min(1.5, columns / row.n);
    for (let c = 0; c < row.n; c++) seats.push({ x: (c - (row.n - 1) / 2) * apart, y, z: 0 });
  });

  let first = 0;
  const members = rows.map((row) => Array.from({ length: row.n }, () => first++));
  const joins = members.slice(1).map((below, i) => ({ above: members[i], below, same: rows[i].level === rows[i + 1].level }));
  return { width, seats, joins, pan };
}
