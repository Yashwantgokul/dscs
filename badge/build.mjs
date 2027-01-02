/**
 * Builds the community member badge:
 *
 *   node badge/build.mjs
 *
 * You get a PNG with a clear background to share, and a PDF with 3 mm bleed to print as a round badge.
 * The badge is one large fingerprint with the logo lit up in its middle. The marks round the rim are a
 * message in binary: start after the dot at the top and go clockwise, long is 1, short is 0, 8 to a letter.
 * Edit the words below, then run it again. Uses the Chrome already on this machine, and the brochure's fonts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { MARK_SIZE, markSvg } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

const above = "COMMUNITY MEMBER";
const below = "DSCS VIT CHENNAI";
/** What the rim says. Plain letters, digits and signs only; about 12 to 18 of them look best. */
const message = "DSCS{one_of_us}";
/** Across the printed badge and its bleed, in mm. */
const SIZE = 58, BLEED = 3;
/** Across the PNG, in pixels. */
const PIXELS = 2400;

// ---------------------------------------------------------------- drawing

/** The badge is drawn 100 wide, round 0 0. */
const c = { ink: "#050505", white: "#ffffff", silver: "#bdbdbd", ridge: "#4c4c4c" };
const LOGO = 45, INNER = 32.2, WORDS = 38.1, RIM = [43.4, 47];
const here = dirname(fileURLToPath(import.meta.url));
const f = (n) => n.toFixed(3);
/** A point at distance `r`, `turn` of the way round clockwise from the top. */
const at = (r, turn) => [r * Math.sin(turn * 2 * Math.PI), -r * Math.cos(turn * 2 * Math.PI)];

/** The logo's rings carried on outwards, at its own spacing, open at the top where its lines rise. */
function ridges() {
  const unit = LOGO / MARK_SIZE[1] / 198, gap = 30 * unit, core = 4 * unit;
  let d = "";
  for (let n = 4; n * gap < INNER - 1; n++) {
    const r = n * gap;
    for (const side of [-1, 1]) {
      // Under the logo the lines pick up again, a clear step below where its own ones end.
      const foot = { 4: [136, 122], 5: [82, 94] }[n]?.[side < 0 ? 0 : 1];
      if (foot) { d += `M${f(side * r)} ${f(core + (foot + 34) * unit)}V${INNER}`; continue; }
      const open = side * 84 * unit + side * (n % 2) * 9 * unit;
      const top = core - Math.sqrt(r * r - open * open);
      d += `M${f(side * r)} ${INNER}V${f(core)}A${f(r)} ${f(r)} 0 0 ${side < 0 ? 1 : 0} ${f(open)} ${f(top)}`;
    }
  }
  return `<g clip-path="url(#inner)"><path d="${d}" fill="none" stroke="${c.ridge}" stroke-width="${f(13 * unit)}" stroke-linecap="round"/></g>`;
}

function rim() {
  const bits = [...message].map((letter) => {
    const code = letter.charCodeAt(0);
    if (code > 126 || code < 32) throw new Error(`The rim cannot hold "${letter}".`);
    return code.toString(2).padStart(8, "0");
  }).join("");
  const middle = (RIM[0] + RIM[1]) / 2, slots = bits.length + 1;
  const marks = [...bits].map((bit, i) => {
    const half = bit === "1" ? (RIM[1] - RIM[0]) / 2 - 0.4 : 0.01, turn = (i + 1) / slots;
    return `M${at(middle - half, turn).map(f)}L${at(middle + half, turn).map(f)}`;
  }).join("");
  return `<path d="${marks}" stroke="${c.white}" stroke-width=".9" stroke-linecap="round"/><circle cx="0" cy="${-middle}" r="1.15" fill="${c.white}"/>`;
}

const words = () => {
  const r = WORDS, cap = 3.5, size = cap / 0.73;
  // Letters crowd together along the inside of a curve and spread out along the outside, so each line has its own spacing.
  const line = (id, text, space) => `<text letter-spacing="${space}em" font-size="${f(size)}" fill="${c.white}"><textPath href="#${id}" startOffset="50%">${text}</textPath></text>`;
  return `<defs><path id="above" d="M${-(r - cap / 2)} 0A${r - cap / 2} ${r - cap / 2} 0 0 1 ${r - cap / 2} 0"/><path id="below" d="M${-(r + cap / 2)} 0A${r + cap / 2} ${r + cap / 2} 0 0 0 ${r + cap / 2} 0"/></defs>
    ${line("above", above, 0.03)}${line("below", below, 0.13)}${[-1, 1].map((side) => `<circle cx="${side * r}" cy="0" r="1.15" fill="${c.white}"/>`).join("")}`;
};

const [w, h] = [(LOGO * MARK_SIZE[0]) / MARK_SIZE[1], LOGO];
const art = `<defs><clipPath id="inner"><circle r="${INNER}"/></clipPath></defs>
  ${ridges()}
  <circle r="${INNER + 0.6}" fill="none" stroke="${c.silver}" stroke-width=".35"/>
  ${markSvg({ samples: 300, attributes: `x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" color="${c.white}"` })}
  ${words()}${rim()}`;

const font = `data:font/woff2;base64,${readFileSync(join(here, "../brochure/assets/hubot.woff2")).toString("base64")}`;
const html = (style, body) => `<!doctype html><meta charset="utf-8"><title>DSCS community badge</title><style>
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font})}
*{margin:0}html{-webkit-print-color-adjust:exact}body>svg{display:block}
text{font-family:Hubot,sans-serif;font-weight:680;font-stretch:125%;text-anchor:middle}
${style}</style>${body}`;

// ---------------------------------------------------------------- build

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const show = async (content) => {
    await page.setContent(content, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
  };
  await page.setViewport({ width: PIXELS / 2, height: PIXELS / 2, deviceScaleFactor: 2 });
  await show(html("svg{width:100vw;height:100vh}svg svg{width:auto;height:auto}", `<svg viewBox="-50 -50 100 100"><circle r="50" fill="${c.ink}"/>${art}</svg>`));
  writeFileSync(join(here, "DSCS-community-badge.png"), await page.screenshot({ omitBackground: true }));

  const full = SIZE + 2 * BLEED, half = (50 * full) / SIZE;
  await show(html(`@page{size:${full}mm ${full}mm;margin:0}body>svg{width:${full}mm;height:${full - 0.05}mm}`, `<svg viewBox="${-half} ${-half} ${2 * half} ${2 * half}" preserveAspectRatio="xMidYMid slice"><rect x="${-half}" y="${-half}" width="${2 * half}" height="${2 * half}" fill="${c.ink}"/>${art}</svg>`));
  writeFileSync(join(here, "DSCS-community-badge.pdf"), await page.pdf({ preferCSSPageSize: true, printBackground: true }));
} finally {
  await browser.close();
}
console.log(join(here, "DSCS-community-badge.png"));
