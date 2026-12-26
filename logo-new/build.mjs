/**
 * Builds the DSCS logo files, a fingerprint whose lines rise to the top as a circuit:
 *
 *   node logo-new/build.mjs
 *
 * Makes an SVG and a PNG in plain white and plain black: with DSCS below the logo and beside it
 * (wide), and in brochure/logo the logo alone. Also one picture of both in white on black.
 * The site and the print files draw the same logo from src/lib/mark.ts, so change both together.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { LETTERS } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const LINE = 13, DOT = 10.5;
const n = (v) => +v.toFixed(2);

/** A line through `points` with its corners rounded by up to `r`. */
function smooth(points, r) {
  const toward = ([ax, ay], [bx, by]) => {
    const d = Math.hypot(bx - ax, by - ay), t = Math.min(r, d / 2) / d;
    return `${n(ax + (bx - ax) * t)} ${n(ay + (by - ay) * t)}`;
  };
  return points.map((p, i) => (i === 0 ? `M${p.map(n).join(" ")}` : i === points.length - 1 ? `L${p.map(n).join(" ")}` : `L${toward(p, points[i - 1])}Q${p.map(n).join(" ")} ${toward(p, points[i + 1])}`)).join("");
}

/**
 * Half a ridge. `side` is -1 for left and 1 for right, `r` its distance from the middle.
 * It rises from `foot`, steps in at `bend`, goes over the arch as far as `x` and then up to `top`.
 */
function rise({ side, r, x, top, bend, foot, step = 30 }) {
  const y = -Math.sqrt(r * r - x * x), turn = 20;
  const legs = foot === undefined ? [] : [[side * (r + step), foot], [side * (r + step), bend + step], [side * r, bend], [side * r, 0]];
  // Leave the arch a little early, so the turn upwards is a curve.
  const a = Math.atan2(y, x) + (side * turn) / r, from = [r * Math.cos(a), r * Math.sin(a)];
  const corner = from[1] - (x - from[0]) / Math.tan(a); // where the arch, carried straight on, meets x
  const start = legs.length ? smooth(legs, 11) : `M${side * r} 0`;
  return `${start}A${r} ${r} 0 0 ${side < 0 ? 1 : 0} ${from.map(n).join(" ")}Q${x} ${n(corner)} ${x} ${n(corner - turn)}V${top}`;
}

/** A whole arch: up one side, over and down the other. */
const arch = (r, bend, left, right, step = 30) =>
  `${smooth([[-r - step, left], [-r - step, bend + step], [-r, bend], [-r, 0]], 11)}A${r} ${r} 0 0 1 ${r} 0${smooth([[r, 0], [r, bend], [r + step, bend + step], [r + step, right]], 11).replace(/^M[^L]+/, "")}`;

const lines = [
  "M0 0V232",
  arch(30, 104, 206, 190),
  arch(60, 82, 164, 178),
  rise({ side: -1, r: 90, x: 0, top: -236, bend: 60, foot: 136 }),
  rise({ side: 1, r: 90, x: 30, top: -190, bend: 60, foot: 122 }),
  rise({ side: -1, r: 120, x: -30, top: -196, bend: 38, foot: 82 }),
  rise({ side: 1, r: 120, x: 60, top: -168, bend: 38, foot: 94 }),
  rise({ side: -1, r: 150, x: -60, top: -176 }),
  "M150 0A150 150 0 0 0 92 -118.5",
  "M-30 150V204",
];
const dots = [[0, -236], [-30, -196], [60, -168], [-150, 0], [92, -118.5], [-30, 150], [60, 190], [-90, 164], [150, 94]];

/** The word, with its top left corner at x, y. `gap` is from the start of one letter to the next. */
const word = (x, y, gap, size, line) => `<g transform="translate(${x} ${y}) scale(${size})" stroke-width="${line}" stroke-linecap="butt" stroke-linejoin="miter">${LETTERS.map((d, i) => `<path d="${d}" transform="translate(${gap * i} 0)"/>`).join("")}</g>`;

const drawing = (ink, text) => `<g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="${LINE}" d="${lines.join("")}"/>${text}</g><g fill="${ink}">${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${DOT}"/>`).join("")}</g>`;
const wrap = (box, art) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><title>DSCS</title>${art}</svg>`;
const below = word(-157, 284, 90, 1, 7.5), beside = word(225, -65, 58, 3.4, 5.8);

const files = {
  white: wrap("-185 -260 370 595", drawing("#fff", below)),
  black: wrap("-185 -260 370 595", drawing("#000", below)),
  "wide-white": wrap("-185 -260 1175 512", drawing("#fff", beside)),
  "wide-black": wrap("-185 -260 1175 512", drawing("#000", beside)),
};
const alone = "-162 -249 324 490";
const all = [
  ...Object.entries(files).map(([name, svg]) => [join(here, `DSCS-logo-rising-${name}`), svg]),
  [join(here, "../brochure/logo/DSCS-fingerprint-white"), wrap(alone, drawing("#fff", ""))],
  [join(here, "../brochure/logo/DSCS-fingerprint-black"), wrap(alone, drawing("#000", ""))],
];
for (const [file, svg] of all) {
  writeFileSync(`${file}.svg`, svg);
  await sharp(Buffer.from(svg), { density: 300 }).resize({ height: 3000 }).png({ compressionLevel: 9 }).toFile(`${file}.png`);
}
const preview = wrap("0 0 1900 900", `<rect width="1900" height="900" fill="#000"/><g transform="translate(400 412)">${drawing("#fff", below)}</g><g transform="translate(1000 454) scale(.72)">${drawing("#fff", beside)}</g>`);
await sharp(Buffer.from(preview), { density: 144 }).png().toFile(join(here, "DSCS-logo-rising-preview.png"));

// ---------------------------------------------------------------- LinkedIn avatar
// A square mark, centred with room to spare so it still reads when LinkedIn masks it to a
// circle (profile) or a rounded square (page). Mark only: the word is unreadable this small.
const SIZE = 800, MARK = 1.14; // the mark fills ~56% of the square's height
const avatar = (bg, ink) => wrap(`0 0 ${SIZE} ${SIZE}`, `${bg}<g transform="translate(${SIZE / 2} ${SIZE / 2 + 4 * MARK}) scale(${MARK})">${drawing(ink, "")}</g>`);
const dark = `<defs><radialGradient id="bg" cx="50%" cy="36%" r="85%"><stop offset="0" stop-color="#1b1b1b"/><stop offset="55%" stop-color="#0b0b0b"/><stop offset="100%" stop-color="#050505"/></radialGradient></defs><rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>`;
for (const [name, svg] of [["DSCS-linkedin-avatar", avatar(dark, "#fff")], ["DSCS-linkedin-avatar-light", avatar(`<rect width="${SIZE}" height="${SIZE}" fill="#fff"/>`, "#050505")]]) {
  writeFileSync(join(here, `${name}.svg`), svg);
  await sharp(Buffer.from(svg), { density: 300 }).resize(SIZE, SIZE).png({ compressionLevel: 9 }).toFile(join(here, `${name}.png`));
}
