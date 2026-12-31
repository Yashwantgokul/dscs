/**
 * Builds the neck tags (lanyards) for the event ID card, the member card and the core team, in black and in white:
 *
 *   node idcard/tag.mjs          all of them
 *   node idcard/tag.mjs core     only one: id, member, member-caps, core or core-caps
 *
 * Makes a PDF of each for the printer: the whole strap laid flat at real size, plus 3 mm
 * bleed on every side. Also a PNG preview with the card on it, taken from the card's own preview,
 * so run `node idcard/build.mjs` or `node idcard/members.mjs` first if the card has changed.
 * The core and all-caps tags have no card of their own, so their previews are just the two straps.
 * Only solid black and white are used, no greys, so it can be printed in a single colour.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { MARK_SIZE, markSvg, wordSvg } from "../src/lib/mark.ts";

/** In mm. Ask the printer for theirs; the design scales with the width. */
const WIDTH = 20, LENGTH = 900, BLEED = 3;
/** Left plain at both ends, where the two sides cross and are stitched to the hook. */
const STITCH = 50;

const colours = { black: ["#000000", "#ffffff"], white: ["#ffffff", "#000000"] }; // strap, print

// ---------------------------------------------------------------- strap

// Drawn hanging, on a strap 20 wide: y is 0 behind the neck and grows down to the hook.
const K = WIDTH / 20, END = LENGTH / 2 / K;

/** Turned the same way as the words, so it reads in line with them. Starts at `bottom` and is `h` across the strap. */
const along = (bottom, h, w, svg) => `<g transform="translate(10 ${bottom}) rotate(-90)">${svg(`x="0" y="${-h / 2}" width="${w}" height="${h}"`)}</g>`;
const logo = (bottom, h) => along(bottom, h, (h * MARK_SIZE[0]) / MARK_SIZE[1], (attributes) => markSvg({ attributes }));
/** The logo's own DSCS. */
const name = (bottom, h) => along(bottom, h, (h * 220) / 42, (attributes) => wordSvg({ gap: 56, line: 6, attributes }));

/** Lines of text that read upwards, starting at `bottom`. */
function words(bottom, size, lines) {
  const cap = size * 0.73, step = size * 1.12, tall = cap + step * (lines.length - 1);
  return lines.map((line, i) => `<text transform="translate(${10 - tall / 2 + cap + step * i} ${bottom}) rotate(-90)" font-size="${size}">${line}</text>`).join("");
}

/** The logo's circuit lines: side by side, stepping sideways together at 45 degrees, ending in dots. `steps` are heights. */
function traces(top, bottom, steps, open = false) {
  const starts = [5, 0, 8, 3, 10, 2], ends = [2, 9, 4, 11, 0, 6], gap = 2.3, shift = 2.3;
  let out = "";
  for (let i = 0; i < 6; i++) {
    let x = 3.1 + gap * i + (open ? shift / 2 : 0), way = open ? 0 : 1;
    const from = open ? top : top + starts[i], to = bottom - ends[i];
    let d = `M${x} ${from}`;
    for (const y of steps) {
      // Staggered, so the lines stay the same distance apart round the bend.
      const by = way * shift, at = y - way * 0.414 * (x - 10);
      d += `V${at.toFixed(3)}l${by} ${Math.abs(by)}`;
      x += by; way = -way;
    }
    out += `<path d="${d}V${to}"/><circle cx="${x}" cy="${to}" r="1.05" fill="currentColor" stroke="none"/>${open ? "" : `<circle cx="${3.1 + gap * i}" cy="${from}" r="1.05" fill="currentColor" stroke="none"/>`}`;
  }
  return `<g fill="none" stroke="currentColor" stroke-width=".8" stroke-linejoin="round">${out}</g>`;
}

/** A word cut out of a solid block that runs across the whole strap, `long` from end to end. */
const block = (bottom, long, size, word) => `<g><rect class="block" x="-4" y="${bottom - long}" width="28" height="${long}" fill="currentColor"/><text class="cut" text-anchor="middle" transform="translate(${10 + size * 0.365} ${bottom - long / 2}) rotate(-90)" font-size="${size}">${word}</text></g>`;

/** The member's strap, and the core team's, which differ only in the word on the block. */
const role = (word, size = 11.8) => [start, block(e - 72, 68, size, word), traces(e - 208, e - 149, [e - 193, e - 167]), society(e - 216), campus(e - 294), traces(0, e - 385, [], true)];
// One side of each strap, from the hook up to the neck.
const e = END - STITCH;
const start = logo(e, 14.4) + name(e - 13.5, 9.4);
const society = (bottom) => words(bottom, 6.2, ["Department Society", "of Cyber Security"]);
const campus = (bottom) => logo(bottom, 14.4) + words(bottom - 13.5, 9.4, ["VIT Chennai"]);
const halves = {
  id: [start, traces(e - 136, e - 72, [e - 120, e - 91]), society(e - 144), traces(e - 266, e - 222, [e - 244]), campus(e - 274), traces(0, e - 366, [], true)],
  member: role("Member"),
  "member-caps": role("MEMBER", 10.4),
  core: role("Core"),
  "core-caps": role("CORE"),
};

/** The whole strap, hanging. The far half is turned round, so both sides look the same when worn. */
const strap = (kind) => `<g transform="scale(${K})"><g>${halves[kind].join("")}</g><g transform="rotate(180 10 0)">${halves[kind].join("")}</g></g>`;

const fontFile = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../brochure/assets/hubot.woff2")).toString("base64");
const css = `@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(data:font/woff2;base64,${fontFile})}
*{margin:0;padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{display:block}
text{font-family:Hubot,sans-serif;font-weight:680;font-stretch:125%;letter-spacing:-.025em;fill:currentColor}.cut{fill:var(--strap)}`;
const W = LENGTH + 2 * BLEED, H = WIDTH + 2 * BLEED;

/** Laid flat on its side, as the printer wants it. */
const flat = (kind, [back, ink], bleed = BLEED) => `<svg style="color:${ink};--strap:${back}" viewBox="${-bleed} ${-bleed} ${LENGTH + 2 * bleed} ${WIDTH + 2 * bleed}"><rect x="${-bleed}" y="${-bleed}" width="${LENGTH + 2 * bleed}" height="${WIDTH + 2 * bleed}" fill="${back}"/><g transform="translate(${LENGTH / 2} ${WIDTH}) rotate(-90)">${strap(kind)}</g></svg>`;

// ---------------------------------------------------------------- preview

const here = dirname(fileURLToPath(import.meta.url));
const uri = (data) => `data:image/png;base64,${data.toString("base64")}`;

/** One tag with a card on it. Units are mm, and `x` is the middle. */
function worn(kind, name, card, x) {
  const [back, ink] = colours[name], meet = 176, lean = 13;
  const edge = name === "black" ? "#ffffff" : "#000000";
  const side = (turn) => `<g transform="translate(${x} ${meet}) rotate(${turn}) translate(${-WIDTH / 2} ${-LENGTH / 2 + 8})" filter="url(#soft)" style="color:${ink};--strap:${back}">
      <rect y="150" width="${WIDTH}" height="${LENGTH / 2 - 150}" fill="${back}"/><g clip-path="url(#near)">${strap(kind)}</g>
      <path d="M.9 150V${LENGTH / 2}M${WIDTH - 0.9} 150V${LENGTH / 2}" stroke="${edge}" stroke-opacity=".28" stroke-width=".25" stroke-dasharray="1.1 .7"/>
      <rect y="150" width="${WIDTH}" height="${LENGTH / 2 - 150}" fill="url(#cloth)"/></g>`;
  const steel = `fill="none" stroke="url(#steel)" stroke-linecap="round"`;
  return `${side(lean)}${side(-lean)}
    <image href="${card}" x="${x - 52.5}" y="214" width="105" height="148" clip-path="inset(0 round 3)" filter="url(#soft)"/>
    <g filter="url(#soft)">
      <path d="M${x + 3.6} 204.5c3 3.5 2.4 16-3.6 16s-6.6-12.5-3.6-16c1.6-2 5.6-2 7.2 0" ${steel} stroke-width="2.3"/>
      <rect x="${x - 2.2}" y="193" width="4.4" height="9" fill="url(#steel)"/>
      <circle cx="${x}" cy="201.5" r="3.4" fill="url(#steel)"/>
      <rect x="${x - 13}" y="170" width="26" height="21" rx="2.2" fill="url(#steel)"/>
      <path d="M${x - 11} 173.5h22M${x - 11} 187.5h22" stroke="#fff" stroke-opacity=".5" stroke-width=".4"/>
      <rect x="${x - 4.5}" y="189.5" width="9" height="6" rx="1.5" fill="url(#steel)"/>
    </g>`;
}

/** Where the front and the back of each card are in its preview, whose cards are 105 x 148 mm with gaps of 9. */
const cards = {
  id: { file: "DSCS-id-card-black-preview.png", wide: 465, places: [[9, 9], [9, 166]] },
  member: { file: "DSCS-member-card-preview.png", wide: 351, places: [[9, 9], [123, 9]] },
};

const strip = (kind, name, y) => `<svg x="20" y="${y}" width="360" height="${(360 * WIDTH) / LENGTH}" viewBox="0 0 ${LENGTH} ${WIDTH}">${flat(kind, colours[name], 0)}</svg>`;

/** The two straps laid flat, for a tag with no card to hang on it. */
const straps = (kind) => `<svg viewBox="0 0 400 46" style="width:2000px"><rect width="400" height="46" fill="#e9e9ec"/>${strip(kind, "black", 12)}${strip(kind, "white", 26)}</svg>`;

const sheet = async (kind) => {
  if (!cards[kind]) return straps(kind);
  const { file, wide, places } = cards[kind], shot = join(here, file);
  const { width } = await sharp(shot).metadata(), px = (mm) => Math.round((mm * width) / wide);
  const [front, back] = await Promise.all(places.map(async ([x, y]) => uri(await sharp(shot).extract({ left: px(x), top: px(y), width: px(105), height: px(148) }).png().toBuffer())));
  return `<svg viewBox="0 0 400 414" style="width:2000px"><defs>
      <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.8" flood-opacity=".28"/></filter>
      <linearGradient id="cloth"><stop stop-opacity=".16"/><stop offset=".25" stop-color="#fff" stop-opacity=".07"/><stop offset=".7" stop-opacity="0"/><stop offset="1" stop-opacity=".2"/></linearGradient>
      <linearGradient id="steel" x1="0" x2="1" y1="0" y2=".25"><stop stop-color="#77777a"/><stop offset=".3" stop-color="#f2f2f4"/><stop offset=".6" stop-color="#a5a5a9"/><stop offset="1" stop-color="#606064"/></linearGradient>
      <clipPath id="near"><rect y="150" width="${WIDTH}" height="${LENGTH / 2 - 150}"/></clipPath></defs>
    <rect width="400" height="414" fill="#e9e9ec"/>
    ${worn(kind, "black", front, 105)}${worn(kind, "white", back, 295)}
    ${strip(kind, "black", 380)}${strip(kind, "white", 393)}</svg>`;
};

// ---------------------------------------------------------------- build

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const show = async (body, extra = "") => {
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS ID card tag</title><style>${css}${extra}</style></head><body>${body}</body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
};
const only = process.argv[2];
for (const kind of Object.keys(halves).filter((kind) => !only || kind === only)) {
  for (const [name, pair] of Object.entries(colours)) {
    await show(flat(kind, pair), `@page{size:${W}mm ${H}mm;margin:0}body{height:${H - 1}mm}body>svg{position:absolute;left:0;top:0;width:${W}mm;height:${H}mm}`);
    const clash = await page.evaluate((mm) => {
      const parts = [...document.querySelectorAll("text:not(.cut), .block, g[fill=none], svg svg")].map((el) => ({ is: el.textContent.trim() || el.tagName, box: el.getBoundingClientRect() }));
      const whole = document.querySelector("svg").getBoundingClientRect();
      // The two lines of a text share a place along the strap; nothing else may.
      return parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => !(/ /.test(a.is) && / /.test(b.is)) && !(a.is === "g" && b.is === "g") && a.box.left < b.box.right + 3 * mm && b.box.left < a.box.right + 3 * mm).map((b) => `${a.is} / ${b.is}`))
        .concat(parts.filter(({ is, box }) => ["g", "svg"].includes(is) && (box.top < whole.top + 4 * mm || box.bottom > whole.bottom - 4 * mm)).map(({ is }) => `${is} / edge`));
    }, 96 / 25.4);
    if (clash.length) throw new Error(`Too close together, change the places in "half": ${clash.join(", ")}`);
    const file = join(here, `DSCS-${kind}-tag-${name}.pdf`);
    writeFileSync(file, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    console.log(file);
  }
  await page.setViewport({ width: 2000, height: cards[kind] ? 2070 : 230, deviceScaleFactor: 1.5 });
  await show(await sheet(kind));
  await page.screenshot({ path: join(here, `DSCS-${kind}-tag-preview.png`) });
}
await browser.close();
