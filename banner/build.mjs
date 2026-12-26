/**
 * Builds the DSCS LinkedIn cover banner, in two versions:
 *
 *   node banner/build.mjs
 *
 * Makes a 1584 x 396 PNG each — the size LinkedIn asks for on a profile or page header:
 *   mark  — the rising fingerprint, clean and typographic
 *   byte  — the same lockup with Byte, the mascot, on the left
 * The fingerprint and the DSCS wordmark are drawn from src/lib/mark.ts, so they match the
 * site and print. Uses the Chrome already on this machine, and the brochure's fonts.
 *
 * Note on the overlap: LinkedIn lays the round profile/logo photo over the lower-left of the
 * cover, so the headline sits right of centre and the left stays atmosphere that can be covered.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { markSvg, wordSvg } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

/** LinkedIn's cover size, and how much sharper to render before downscaling. */
const W = 1584, H = 396, SCALE = 2;

/** The site's own monochrome: white logo on obsidian. */
const p = {
  bg: "radial-gradient(120% 150% at 72% 18%, #1a1a1a 0%, #0b0b0b 46%, #050505 100%)",
  mark: "#ffffff", pads: "#ffffff", ripple: "#ffffff", rippleTop: 0.16,
  word: "#ffffff", head: "#ffffff", sub: "#bdbdbd", rule: "rgba(255,255,255,.22)", eyebrow: "#8c8c8c",
};

// ---------------------------------------------------------------- drawing

/** Broken rings spreading from a point and fading out, as on the brochure cover. Units are px. */
function ripples(cx, cy, first, gap, count, colour, top) {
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
  return `<svg viewBox="0 0 ${W} ${H}" fill="none" stroke="${colour}" stroke-width="1.4" stroke-linecap="round" style="position:absolute;inset:0;width:100%;height:100%">${out}</svg>`;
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
.cover{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${p.bg};color:${p.head}}
/* Partner lockup, top right. */
.vit{position:absolute;right:52px;top:34px;height:44px;opacity:.9}
.mark{position:absolute;left:452px;top:50%;transform:translateY(-50%);height:252px;color:${p.mark}}
.mark svg{height:100%;width:auto;display:block}
/* Byte and the spotlight that lifts his black hoodie off the obsidian. */
.spot{position:absolute;left:-40px;top:-120px;width:720px;height:720px;background:radial-gradient(circle at 48% 46%, rgba(255,255,255,.14) 0%, rgba(255,255,255,.05) 34%, rgba(255,255,255,0) 62%)}
.byte{position:absolute;left:96px;bottom:-66px;height:500px;filter:drop-shadow(0 10px 40px rgba(0,0,0,.6))}
.rule{position:absolute;top:92px;height:212px;width:1.5px;background:${p.rule}}
.text{position:absolute;top:50%;transform:translateY(-50%);width:760px}
.eyebrow{display:flex;align-items:center;gap:16px;margin-bottom:22px}
.eyebrow .word{height:26px;color:${p.word}}
.eyebrow .word svg{height:100%;width:auto;display:block}
.eyebrow .tier{font:600 12.5px/1 Mona,sans-serif;letter-spacing:.42em;text-transform:uppercase;color:${p.eyebrow};padding-top:2px}
.head{font-family:Hubot,sans-serif;font-weight:720;font-stretch:125%;letter-spacing:-.035em;line-height:.96;font-size:54px;color:${p.head}}
.sub{margin-top:20px;font:500 17px/1.4 Mona,sans-serif;letter-spacing:.01em;color:${p.sub};max-width:620px}
.sub b{color:${p.head};font-weight:650}
`;

const lockup = `
  <div class="eyebrow">
    <span class="word">${wordSvg({ line: 6.6 })}</span>
    <span class="tier">VIT Chennai</span>
  </div>
  <h1 class="head">Department Society<br>of Cyber Security</h1>
  <p class="sub">Learning to <b>build</b> secure systems &mdash; and to <b>break</b> them.<br>School of Computer Science &amp; Engineering &middot; VIT Chennai</p>`;

const layouts = {
  mark: `
    ${ripples(452, H / 2, 150, 34, 11, p.ripple, p.rippleTop)}
    <div class="mark">${markSvg({ pads: p.pads })}</div>
    <div class="rule" style="left:660px"></div>
    <div class="text" style="left:712px">${lockup}</div>`,
  byte: `
    ${ripples(336, H / 2, 150, 34, 11, p.ripple, p.rippleTop)}
    <div class="spot"></div>
    <img class="byte" src="${byte}" alt="Byte">
    <div class="rule" style="left:636px"></div>
    <div class="text" style="left:688px">${lockup}</div>`,
};

// ---------------------------------------------------------------- build

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });

for (const [name, inner] of Object.entries(layouts)) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><title>DSCS banner</title><style>${css}</style><div class="cover">${inner}<img class="vit" src="${vit}" alt="VIT Chennai"></div>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const shot = await page.screenshot({ type: "png" });
  const file = join(here, `DSCS-linkedin-${name}`);
  await sharp(shot).resize(W, H).png({ compressionLevel: 9 }).toFile(`${file}.png`);
  console.log(`${file}.png`);
}
await browser.close();
