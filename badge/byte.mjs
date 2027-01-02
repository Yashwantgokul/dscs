/**
 * Builds the community badge with Byte on it, hood up and a finger to his visor:
 *
 *   node badge/byte.mjs
 *
 * You get a PNG with a clear background, large enough to share or to print as a sticker or a patch.
 * The marks in the rim are a message in binary: start after the yellow dot and go clockwise, over the top
 * behind his hood. Long is 1, short is 0, 8 to a letter. Edit the words below, then run it again.
 * To draw Byte again after changing him, delete badge/byte.png. His pose and lights are in magazine/portrait.tsx.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { drawByte } from "../magazine/draw.mjs";

// ---------------------------------------------------------------- content

const ribbon = "COMMUNITY MEMBER";
const below = "DSCS VIT CHENNAI";
/** What the rim says: 12 plain letters, half of them on each side. */
const message = "DSCS{unseen}";
/** Across the PNG, in pixels. */
const PIXELS = 2880;

// ---------------------------------------------------------------- drawing

/** The ring is 100 across, round 0 0. The picture is 120, which leaves room for his hood and the ribbon. */
const VIEW = [-60, -64.5, 120];
const c = { ink: "#070707", white: "#ffffff", yellow: "#ffcc12", deep: "#d99a00", fold: "#7a5200" };
/** The ring's metal edge, the dark track inside it, and the window. */
const OUT = 50, TRACK = 48.3, WINDOW = 41.6, MID = 44.95;
/** Byte's picture: how wide it is, where its top is, and the middle of his visor. */
const BYTE = { size: 114, top: -70.4 }, EYES = -35.5;
const here = dirname(fileURLToPath(import.meta.url));
const f = (n) => n.toFixed(3), rad = (deg) => (deg * Math.PI) / 180;
/** A point `r` from `cy` on the middle line, `deg` clockwise from the top. */
const at = (r, deg, cy = 0) => `${f(r * Math.sin(rad(deg)))} ${f(cy - r * Math.cos(rad(deg)))}`;

/** A fingerprint made of light, spreading from his visor: broken rings with pads at some of their ends. */
function halo() {
  let lines = "", pads = "";
  for (let k = 0; k < 15; k++) {
    const r = 24 + 4.1 * k, pieces = 3 + (k % 3), fade = f(Math.max(0.1, 1 - k / 14));
    for (let i = 0; i < pieces; i++) {
      const start = k * 77 + (i * 360) / pieces, sweep = 360 / pieces - 7 - 12 * ((k * 0.37 + i * 0.61) % 1);
      lines += `<path opacity="${fade}" d="M${at(r, start, EYES)}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${at(r, start + sweep, EYES)}"/>`;
      if ((k + i) % 2) { const [x, y] = at(r, start + sweep, EYES).split(" "); pads += `<circle opacity="${fade}" cx="${x}" cy="${y}" r="1.15"/>`; }
    }
  }
  return `<g fill="none" stroke="${c.yellow}" stroke-width="1.35" stroke-linecap="round">${lines}</g><g fill="${c.yellow}">${pads}</g>`;
}

/** Where the marks are on each side, in degrees: between the ribbon and his hood. */
const MARKS = [[257.5, 318], [42, 102.5]];
function marks() {
  const bits = [...message].map((letter) => letter.charCodeAt(0).toString(2).padStart(8, "0")).join("");
  if (bits.length !== 96) throw new Error("The rim holds exactly 12 plain letters.");
  const d = [...bits].map((bit, i) => {
    const [from, to] = MARKS[i < 48 ? 0 : 1], deg = from + ((to - from) * (i % 48)) / 47, half = bit === "1" ? 1.75 : 0.01;
    return `M${at(MID - half, deg)}L${at(MID + half, deg)}`;
  }).join("");
  const [x, y] = at(MID, MARKS[0][0] - 2.5).split(" ");
  return `<path d="${d}" stroke="${c.white}" stroke-width=".6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r=".95" fill="${c.yellow}"/>`;
}

/** The ribbon hangs on a circle of its own, with its ends folded behind it. Angles are from straight down. */
const R = { cy: -60, inner: 86, outer: 98.4, end: 32, tail: [25.5, 37], drop: 4.2 };
const on = (r, deg, drop = 0) => `${f(r * Math.sin(rad(deg)))} ${f(R.cy + drop + r * Math.cos(rad(deg)))}`;
const band = (a, b, drop = 0) => `M${on(R.inner, a, drop)}A${R.inner} ${R.inner} 0 0 ${b > a ? 0 : 1} ${on(R.inner, b, drop)}L${on(R.outer, b, drop)}A${R.outer} ${R.outer} 0 0 ${b > a ? 1 : 0} ${on(R.outer, a, drop)}Z`;
function banner() {
  const ends = [-1, 1].map((s) => {
    const [a, b] = R.tail.map((n) => n * s), turn = s > 0 ? [0, 1] : [1, 0], middle = (R.inner + R.outer) / 2;
    const tail = `M${on(R.inner, a, R.drop)}A${R.inner} ${R.inner} 0 0 ${turn[0]} ${on(R.inner, b, R.drop)}L${on(middle, b - s * 3, R.drop)}L${on(R.outer, b, R.drop)}A${R.outer} ${R.outer} 0 0 ${turn[1]} ${on(R.outer, a, R.drop)}Z`;
    return `<path d="${tail}" fill="${c.deep}"/><path d="M${on(R.outer, a, R.drop)}L${on(R.outer, R.end * s)}L${on(R.outer, a)}Z" fill="${c.fold}"/>`;
  }).join("");
  const size = 6.9, line = (R.inner + R.outer) / 2 + (size * 0.73) / 2;
  const hair = (r) => `<path d="M${on(r, -R.end)}A${r} ${r} 0 0 0 ${on(r, R.end)}" fill="none" stroke="${c.ink}" stroke-width=".28"/>`;
  return `<defs><linearGradient id="silk" gradientUnits="userSpaceOnUse" x1="-52" x2="52" y1="0" y2="0"><stop offset="0" stop-color="#f0b400"/><stop offset=".3" stop-color="#ffd93d"/><stop offset=".55" stop-color="${c.yellow}"/><stop offset="1" stop-color="#eeb000"/></linearGradient>
      <path id="text" d="M${on(line, -R.end)}A${line} ${line} 0 0 0 ${on(line, R.end)}"/></defs>
    ${ends}<path d="${band(-R.end, R.end)}" fill="url(#silk)"/>${hair(R.inner + 1)}${hair(R.outer - 1)}
    <text font-size="${size}" fill="${c.ink}" letter-spacing=".03em"><textPath href="#text" startOffset="50%">${ribbon}</textPath></text>`;
}

const page = (byte, font) => {
  const svg = (body, style = "") => `<svg viewBox="${VIEW[0]} ${VIEW[1]} ${VIEW[2]} ${VIEW[2]}" style="${style}">${body}</svg>`;
  const unit = 100 / VIEW[2];
  const box = (r) => `left:${(-r - VIEW[0]) * unit}vw;top:${(-r - VIEW[1]) * unit}vw;width:${2 * r * unit}vw;height:${2 * r * unit}vw`;
  const robot = (more = "") => `<image href="${byte}" x="${-BYTE.size / 2}" y="${BYTE.top}" width="${BYTE.size}" height="${BYTE.size}" ${more}/>`;
  const low = MID + 1.35;
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font})}
*{margin:0}body{overflow:hidden}svg,i,div{position:absolute;display:block}svg{left:0;top:0;width:100vw;height:100vw}
i{border-radius:50%}text{font-family:Hubot,sans-serif;font-weight:760;font-stretch:125%;text-anchor:middle}
</style>
${svg(`<defs><filter id="edge" filterUnits="userSpaceOnUse" x="-60" y="-65" width="120" height="70" color-interpolation-filters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius="1.45"/><feGaussianBlur stdDeviation=".45"/><feComponentTransfer result="shape"><feFuncA type="linear" slope="14" intercept="-6.5"/></feComponentTransfer>
    <feFlood flood-color="#fff"/><feComposite in2="shape" operator="in"/></filter>
    <mask id="hood"><g filter="url(#edge)">${robot('clip-path="url(#top)"')}</g></mask><clipPath id="top"><rect x="-60" y="-65" width="120" height="38"/></clipPath>
    <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="-29" x2="29" y1="-40" y2="-52"><stop offset="0" stop-color="#8f8f8f"/><stop offset=".22" stop-color="#fff"/><stop offset=".42" stop-color="#9a9a9a"/><stop offset=".6" stop-color="#f4f4f4"/><stop offset=".8" stop-color="#7d7d7d"/><stop offset="1" stop-color="#dcdcdc"/></linearGradient></defs>
  <rect x="-60" y="-65" width="120" height="70" fill="url(#metal)" mask="url(#hood)"/>`)}
<i style="${box(OUT)};background:conic-gradient(from 20deg,#fff,#8b8b8b 9%,#3c3c3c 17%,#c9c9c9 27%,#fff 32%,#777 43%,#2e2e2e 52%,#b5b5b5 62%,#fdfdfd 69%,#6d6d6d 80%,#3a3a3a 88%,#fff)"></i>
<i style="${box(TRACK)};background:radial-gradient(circle,#1d1d1d 84%,#060606 99%)"></i>
<i style="${box(WINDOW + 0.75)};background:conic-gradient(from 200deg,#ffe27a,#c98a00 20%,#ffcc12 38%,#8f6200 55%,#ffd84a 74%,#b27b00 88%,#ffe27a)"></i>
<i style="${box(WINDOW)};background:radial-gradient(circle at 50% ${((EYES + WINDOW + 8) / (2 * WINDOW)) * 100}%,#8a5f00,#3d2a00 30%,#120d02 62%,#050505 88%)"></i>
${svg(`<defs><clipPath id="window"><circle r="${WINDOW}"/></clipPath><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.5"/></filter></defs>
  <g clip-path="url(#window)"><g filter="url(#glow)" opacity=".75">${halo()}</g>${halo()}</g>
  ${marks()}
  <defs><path id="foot" d="M${-low} 0A${low} ${low} 0 0 0 ${low} 0"/></defs><text font-size="3.7" fill="${c.white}" letter-spacing=".1em"><textPath href="#foot" startOffset="50%">${below}</textPath></text>`)}
${svg(`<defs><clipPath id="body"><path d="M-60 -62H60V-8H${f(Math.sqrt(WINDOW ** 2 - 64))}A${WINDOW} ${WINDOW} 0 0 1 ${f(-Math.sqrt(WINDOW ** 2 - 64))} -8H-60Z"/></clipPath>
    <linearGradient id="shade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="16" y2="42"><stop offset="0" stop-color="#050505" stop-opacity="0"/><stop offset="1" stop-color="#050505" stop-opacity=".85"/></linearGradient><clipPath id="disc"><circle r="${TRACK}"/></clipPath></defs>
  <g clip-path="url(#disc)"><g clip-path="url(#body)">${robot('style="filter:drop-shadow(0 .6px 1.8px #000)"')}</g></g>
  <g clip-path="url(#body)">${robot()}</g>
  <g clip-path="url(#window)"><rect x="-50" y="2" width="100" height="50" fill="url(#shade)"/></g>`)}
${svg(banner(), "filter:drop-shadow(0 .45vw .5vw #000b)")}`;
};

// ---------------------------------------------------------------- build

const uri = (type, file) => `data:${type};base64,${readFileSync(file).toString("base64")}`;
const picture = join(here, "byte.png"), out = join(here, "DSCS-community-badge-byte.png");
const browser = await puppeteer.launch({ channel: "chrome", headless: true });
try {
  // Square, so the size in mm is only a way of saying how many pixels: a little more than the badge needs.
  if (!existsSync(picture)) await drawByte(browser, "badge", picture, {}, { page: [120, 120], mm: 23 });
  const tab = await browser.newPage();
  await tab.setViewport({ width: PIXELS / 2, height: PIXELS / 2, deviceScaleFactor: 2 });
  await tab.setContent(page(uri("image/png", picture), uri("font/woff2", join(here, "../brochure/assets/hubot.woff2"))), { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  writeFileSync(out, await tab.screenshot({ omitBackground: true }));
} finally {
  await browser.close();
}
console.log(out);
