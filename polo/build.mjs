/**
 * Builds the black polo tee:
 *
 *   node polo/build.mjs
 *
 * Makes a PNG and a PDF of the chest and back prints at real size, and a picture of the shirt with
 * them on. The prints are plain white. In the PNGs the background is clear; in the PDFs it is black,
 * only so the white can be seen, and should not be printed. Uses the Chrome already on this machine.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { MARK_VIEWBOX, fingerprint, toPath } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const DPI = 600;

// ---------------------------------------------------------------- prints

/** The simple drawing of the logo, `w` wide. At 23 mm its lines are 1 mm, about the thinnest that embroiders well. */
function logo(x, y, w) {
  const line = 0.095, h = (w * 2.68) / 2.2;
  const ridges = fingerprint({ rings: 4, inner: 0.16, spacing: 0.215, breaks: false }).map(({ points, pad }) => {
    const [px, py] = points.at(-1);
    return `<path d="${toPath(points, 110)}"/>${pad ? `<circle cx="${px.toFixed(3)}" cy="${(-py).toFixed(3)}" r="${line * 1.05}" fill="#fff" stroke="none"/>` : ""}`;
  });
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${MARK_VIEWBOX}" overflow="visible" fill="none" stroke="#fff" stroke-width="${line}" stroke-linecap="round">${ridges.join("")}</svg>`;
}

/** `size` is [width, height] in mm. */
const prints = {
  chest: { size: [90, 30], art: `${logo(1, 0.8, 23.3)}<text x="28.6" y="21.2" font-size="17">DSCS</text>` },
  back: {
    size: [270, 82],
    art: `<g text-anchor="middle"><text x="135" y="18.5" font-size="23">Department Society</text><text x="135" y="45" font-size="23">of Cyber Security</text><text x="135" y="75" font-size="12">VIT Chennai</text></g>`,
  },
};

// ---------------------------------------------------------------- shirt

// In mm, with x = 0 down the middle and y = 0 at the top of the shoulders.
const body = "M-88 14C-130 34-190 52-232 70C-250 130-262 200-262 270C-262 420-268 590-266 736C-180 752 180 752 266 736C268 590 262 420 262 270C262 200 250 130 232 70C190 52 130 34 88 14C50 44-50 44-88 14Z";
const sleeve = "M-226 67C-272 86-302 124-324 170L-392 318C-360 342-316 356-272 358L-259 268C-258 196-248 128-226 67Z";
const cuff = "M-383 298L-392 318C-360 342-316 356-272 358L-269 336C-312 333-352 320-383 298Z";
const mirror = (art) => `${art}<g transform="scale(-1 1)">${art}</g>`;

/** Soft folds: blurred light and dark strokes, kept inside `clip`. */
const folds = (clip, lines) => `<g clip-path="url(#${clip})" fill="none" stroke-linecap="round" filter="url(#blur)">${lines.map(([d, w, tone]) => `<path d="${d}" stroke="${tone > 0 ? "#fff" : "#000"}" stroke-opacity="${Math.abs(tone)}" stroke-width="${w}"/>`).join("")}</g>`;
const stitch = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.1" stroke-dasharray="3.5 2.2"/>`;

const cloth = `
  ${mirror(`<path d="${sleeve}" fill="url(#arm)"/><path d="${sleeve}" fill="url(#pique)"/>
    ${folds("in-sleeve", [["M-300 150C-320 210-345 260-362 300", 16, 0.1], ["M-262 150C-280 230-300 290-305 340", 26, -0.4], ["M-250 250C-262 280-268 320-270 350", 20, -0.45], ["M-262 110C-290 160-318 230-335 310", 8, 0.07]])}
    <path d="${cuff}" fill="#1d1d1f"/><path d="${cuff}" fill="url(#rib)"/><path d="M-383 298C-352 320-312 333-269 336" fill="none" stroke="#000" stroke-width="1.6"/>`)}
  <path d="${body}" fill="url(#trunk)"/><path d="${body}" fill="url(#pique)"/>
  ${folds("in-body", [
    ["M-250 285C-215 330-160 360-110 372", 26, 0.07], ["M250 285C215 330 160 360 110 372", 26, 0.055],
    ["M-255 262C-225 290-190 318-150 330", 14, -0.5], ["M255 262C225 290 190 318 150 330", 14, -0.5],
    ["M-150 400C-168 500-160 620-176 740", 30, 0.055], ["M-105 430C-118 540-108 640-118 745", 26, -0.35],
    ["M165 420C150 520 172 620 160 740", 30, 0.055], ["M215 400C205 520 222 620 212 740", 24, -0.35], ["M40 480C52 570 36 660 48 745", 28, 0.035],
    ["M-262 280V740", 26, -0.6], ["M262 280V740", 26, -0.6], ["M-215 78C-170 62-130 46-96 30", 12, 0.09], ["M215 78C170 62 130 46 96 30", 12, 0.09],
  ])}
  ${mirror(`<path d="M-232 70C-250 130-262 200-262 270" fill="none" stroke="#000" stroke-width="2.2"/>${stitch("M-226 72C-244 132-255 200-255 268")}`)}
  ${stitch("M-265 722C-180 738 180 738 265 722")}`;

const leaf = "M-80-14C-94 0-101 22-101 40L-50 122L-3 60C-30 44-58 18-68-12Z";
const front = `${cloth}
  <path d="M-88 14C-84-22-40-34 0-34S84-22 88 14C70 40 30 62 0 66C-30 62-70 40-88 14Z" fill="#0a0a0a"/>
  <path d="M-80-12C-50-36 50-36 80-12C50 4-50 4-80-12Z" fill="#1a1a1c"/><path d="M-80-12C-50 4 50 4 80-12" fill="none" stroke="#000" stroke-width="2"/>
  <path d="M-19 56V218H19V56Z" fill="#1c1c1e"/><path d="M-19 56V218H19V56Z" fill="url(#pique)"/><path d="M-19 60V218H19V60" fill="none" stroke="#000" stroke-width="1.8"/>
  ${stitch("M-14 66V212H14V66M-14 200H14")}
  ${[92, 136, 180].map((y) => `<g transform="translate(0 ${y})"><circle r="6.2" cy="1.2" fill="#000" opacity=".7"/><circle r="6" fill="#2c2c2f" stroke="#4a4a4e" stroke-width=".8"/><circle r="3.7" fill="#222225"/>${[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r=".7" fill="#000"/>`).join("")}</g>`).join("")}
  ${mirror(`<path d="${leaf}" fill="#000" opacity=".55" transform="translate(-1 7)" filter="url(#near)"/><path d="${leaf}" fill="url(#collar)"/><path d="${leaf}" fill="url(#rib)" opacity=".6"/>${stitch("M-95 38L-49 113L-9 61")}`)}`;

const yoke = "M-90 12C-84-20-40-32 0-32S84-20 90 12C95 24 98 36 98 46C60 74-60 74-98 46C-98 36-95 24-90 12Z";
const rear = `${cloth}
  <path d="${yoke}" fill="#000" opacity=".55" transform="translate(0 6)" filter="url(#near)"/><path d="${yoke}" fill="url(#collar)"/><path d="${yoke}" fill="url(#rib)" opacity=".6"/>
  <path d="M-88 6C-50-14 50-14 88 6" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>${stitch("M-93 43C-58 67 58 67 93 43")}`;

/** `at` is the middle of the print on the shirt. */
const wear = (shirt, name, [x, y], cx) => {
  const { size: [w, h], art } = prints[name];
  return `<g transform="translate(${cx} 110)"><g filter="url(#drop)">${shirt}</g><svg x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" opacity=".95">${art}</svg></g>`;
};

const scene = `<svg viewBox="0 0 1760 940" style="width:1760px"><defs>
  <linearGradient id="trunk" x2="1"><stop stop-color="#0e0e0f"/><stop offset=".22" stop-color="#1f1f21"/><stop offset=".5" stop-color="#19191b"/><stop offset=".78" stop-color="#202022"/><stop offset="1" stop-color="#0e0e0f"/></linearGradient>
  <linearGradient id="arm" x1=".1" y1=".2" x2="1" y2=".7"><stop stop-color="#262628"/><stop offset=".6" stop-color="#171719"/><stop offset="1" stop-color="#0c0c0d"/></linearGradient>
  <linearGradient id="collar" x2="0" y2="1"><stop stop-color="#2b2b2e"/><stop offset="1" stop-color="#1d1d1f"/></linearGradient>
  <pattern id="pique" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="2" fill="#fff" opacity=".035"/><rect x="2" y="2" width="2" height="2" fill="#000" opacity=".14"/></pattern>
  <pattern id="rib" width="3.2" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="1.3" height="8" fill="#000" opacity=".32"/></pattern>
  <clipPath id="in-body"><path d="${body}"/></clipPath><clipPath id="in-sleeve"><path d="${sleeve}"/></clipPath>
  <filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="17"/></filter><filter id="near" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-opacity=".3"/></filter></defs>
  <rect width="1760" height="940" fill="#e9e9ec"/>${wear(front, "chest", [118, 178], 445)}${wear(rear, "back", [0, 185], 1315)}</svg>`;

// ---------------------------------------------------------------- build

const font = readFileSync(join(here, "../brochure/assets/hubot.woff2")).toString("base64");
const css = `@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(data:font/woff2;base64,${font})}
*{margin:0;padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{display:block}
text{font-family:Hubot,sans-serif;font-weight:680;font-stretch:125%;letter-spacing:-.03em;fill:#fff}`;

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const show = async (content, extra = "") => {
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS polo tee</title><style>${css}${extra}</style></head><body>${content}</body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
};
for (const [name, { size: [w, h], art }] of Object.entries(prints)) {
  const box = `body{height:${h - 1}mm}body>svg{position:absolute;left:0;top:0;width:${w}mm;height:${h}mm}`;
  const drawing = `<svg viewBox="0 0 ${w} ${h}">${art}</svg>`, file = join(here, `DSCS-polo-${name}`);
  await page.setViewport({ width: Math.ceil((w * 96) / 25.4), height: Math.ceil((h * 96) / 25.4), deviceScaleFactor: DPI / 96 });
  await show(drawing, box);
  const { data, info } = await sharp(await page.screenshot({ omitBackground: true })).trim({ threshold: 0 }).withMetadata({ density: DPI }).png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true });
  writeFileSync(`${file}.png`, data);
  await show(drawing, `@page{size:${w}mm ${h}mm;margin:0}html{background:#000}${box}`);
  writeFileSync(`${file}.pdf`, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  console.log(`${file}  ${((info.width / DPI) * 25.4).toFixed(0)} x ${((info.height / DPI) * 25.4).toFixed(0)} mm`);
}
await page.setViewport({ width: 1760, height: 940, deviceScaleFactor: 2 });
await show(scene);
await page.screenshot({ path: join(here, "DSCS-polo-preview.png") });
await browser.close();
