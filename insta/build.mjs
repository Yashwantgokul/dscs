/**
 * Builds a DSCS Instagram grid: one wide picture sliced into three 1080 x 1080 squares that
 * line up as the top row of the profile grid, each still readable on its own:
 *
 *   node insta/build.mjs
 *
 *   1 — Byte, the mascot        2 — the rising fingerprint + DSCS      3 — the name and line
 *
 * The fingerprint and the wordmark are drawn from src/lib/mark.ts, so they match the site and
 * print. Uses the Chrome already on this machine, and the brochure's fonts.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { markSvg, wordSvg } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const TILE = 1080, W = TILE * 3, H = TILE, SCALE = 2;

const p = {
  bg: "radial-gradient(120% 120% at 50% 20%, #1a1a1a 0%, #0b0b0b 48%, #050505 100%)",
  mark: "#ffffff", ripple: "#ffffff", head: "#ffffff", sub: "#bdbdbd", rule: "rgba(255,255,255,.22)", eyebrow: "#8c8c8c",
};

// ---------------------------------------------------------------- drawing

/** Broken rings spreading from a point and fading out, as on the brochure cover. Units are px. */
function ripples(cx, cy, first, gap, count, top) {
  let out = "";
  for (let k = 0; k < count; k++) {
    const r = first + gap * k;
    const at = (a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    const pieces = 3 + (k % 3);
    for (let i = 0; i < pieces; i++) {
      const start = k * 1.9 + (i * 2 * Math.PI) / pieces;
      const sweep = (2 * Math.PI) / pieces - 0.1 - 0.16 * ((k * 0.37 + i * 0.61) % 1);
      out += `<path d="M${at(start)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(start + sweep)}" opacity="${(top * (1 - k / (count - 1))).toFixed(3)}"/>`;
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" fill="none" stroke="${p.ripple}" stroke-width="2.2" stroke-linecap="round" style="position:absolute;inset:0;width:100%;height:100%">${out}</svg>`;
}

const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(root, "brochure/assets", `${name}.woff2`)));
const byte = uri("image/png", readFileSync(join(root, "magazine/byte-front.png")));
const vit = uri("image/png", readFileSync(join(root, "brochure/assets/vit-chennai.png")));

const css = `
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px}
.grid{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${p.bg};color:${p.head}}
.seam{position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.05)}
/* Tile 1 — Byte */
.spot{position:absolute;left:-40px;top:70px;width:1160px;height:1160px;background:radial-gradient(circle at 50% 44%, rgba(255,255,255,.13) 0%, rgba(255,255,255,.05) 36%, rgba(255,255,255,0) 64%)}
.byte{position:absolute;left:150px;bottom:-72px;height:1150px;filter:drop-shadow(0 16px 60px rgba(0,0,0,.6))}
/* Tile 2 — mark + wordmark */
.mark{position:absolute;left:${1620}px;top:452px;transform:translate(-50%,-50%);height:560px;color:${p.mark}}
.mark svg{height:100%;width:auto;display:block}
.word{position:absolute;left:${1620}px;top:812px;transform:translateX(-50%);height:66px;color:${p.mark}}
.word svg{height:100%;width:auto;display:block}
.tier{position:absolute;left:${1620}px;top:906px;transform:translateX(-50%);font:600 20px/1 Mona,sans-serif;letter-spacing:.46em;text-transform:uppercase;color:${p.eyebrow}}
/* Tile 3 — name + line */
.vit{position:absolute;right:96px;top:92px;height:92px;opacity:.9}
.text{position:absolute;left:2268px;top:50%;transform:translateY(-50%);width:880px}
.head{font-family:Hubot,sans-serif;font-weight:720;font-stretch:125%;letter-spacing:-.035em;line-height:.97;font-size:86px;color:${p.head}}
.sub{margin-top:34px;font:500 27px/1.45 Mona,sans-serif;letter-spacing:.01em;color:${p.sub};max-width:760px}
.sub b{color:${p.head};font-weight:650}
.foot{margin-top:18px;font:600 18px/1 Mona,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:${p.eyebrow}}
`;

const body = `
<div class="grid">
  ${ripples(1620, 540, 230, 62, 13, 0.14)}
  ${ripples(540, 560, 150, 40, 10, 0.16)}
  <div class="spot"></div>
  <img class="byte" src="${byte}" alt="Byte">
  <div class="mark">${markSvg({ pads: p.mark })}</div>
  <span class="word">${wordSvg({ line: 6.6 })}</span>
  <span class="tier">VIT Chennai</span>
  <img class="vit" src="${vit}" alt="VIT Chennai">
  <div class="text">
    <h1 class="head">Department<br>Society of<br>Cyber Security</h1>
    <p class="sub">Learning to <b>build</b> secure systems &mdash; and to <b>break</b> them.</p>
    <p class="foot">Computer Science &amp; Engineering &middot; VIT Chennai</p>
  </div>
  <div class="seam" style="left:${TILE}px"></div>
  <div class="seam" style="left:${TILE * 2}px"></div>
</div>`;

// ---------------------------------------------------------------- build

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
await page.setContent(`<!doctype html><meta charset="utf-8"><title>DSCS Instagram grid</title><style>${css}</style>${body}`, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const shot = await page.screenshot({ type: "png" });

// The full strip, then each square tile left to right.
await sharp(shot).resize(W, H).png({ compressionLevel: 9 }).toFile(join(here, "DSCS-insta-strip.png"));
for (let i = 0; i < 3; i++) {
  const file = join(here, `DSCS-insta-${i + 1}.png`);
  await sharp(shot).extract({ left: i * TILE * SCALE, top: 0, width: TILE * SCALE, height: H * SCALE }).resize(TILE, TILE).png({ compressionLevel: 9 }).toFile(file);
  console.log(file);
}
await browser.close();
