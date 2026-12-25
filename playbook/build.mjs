/**
 * Builds the cover of the CTF playbook:
 *
 *   node playbook/build.mjs         the cover, as a PDF for the printer and a PNG to share
 *   node playbook/build.mjs byte    first draws Byte and his flag again (after changing the flag's message, or the pose in magazine/portrait.tsx)
 *
 * The PDF is A4 plus 3 mm of bleed on every side; the PNG is exactly A4. Uses the Chrome already on this machine.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { PAGE, drawByte } from "../magazine/draw.mjs";
import { LETTERS } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

const title = "CTF Playbook";
const hint = "The first flag is on this cover.";
const event = "DSCS inauguration, VIT Chennai";
/**
 * What the flag says: exactly 16 letters. Each row is two letters in binary, 8 squares each,
 * read from left to right: a white square is 1 and a black one is 0.
 */
const message = "DSCS{first_flag}";

// ---------------------------------------------------------------- page

const here = dirname(fileURLToPath(import.meta.url)), portrait = join(here, "byte-flag.png");
const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(here, "../brochure/assets", `${name}.woff2`)));

/** The logo's DSCS, stretched: every letter is `by` wider, with its corners and line weight left as they are. */
function wideWord(by, gap, line) {
  const widen = (d) => d.replace(/([A-Z])([^A-Z]*)/g, (_, command, numbers) => command + (numbers.match(/[\d.]+/g) ?? [])
    .map((n, i) => (command !== "V" && i % 2 === 0 && n > 22 ? +n + by : n)).join(" "));
  const step = 44 + by + gap;
  return `<svg viewBox="${-line / 2} ${-line / 2} ${step * 3 + 44 + by + line} ${36 + line}" fill="none" stroke="currentColor" stroke-width="${line}" role="img" aria-label="DSCS">${LETTERS.map((d, i) => `<path d="${widen(d)}" transform="translate(${step * i} 0)"/>`).join("")}</svg>`;
}

// Laid out on the trimmed page (.cover); the background and Byte run on into the bleed around it.
const html = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}, ${event}</title><style>
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
@page{size:${PAGE[0]}mm ${PAGE[1]}mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{position:relative;width:${PAGE[0]}mm;height:${PAGE[1]}mm;overflow:hidden;background:linear-gradient(#fff 40%,#f0f0f0);color:#050505;font:500 12pt/1 Mona,sans-serif}
.byte{position:absolute;inset:0;width:100%}
/* The shadows Byte and the foot of the pole leave on the ground. */
.shadow{position:absolute;background:radial-gradient(closest-side,#05050540,#0505052b 30%,#05050512 60%,#05050500)}
.shadow.pole{left:45.6mm;top:238.2mm;width:24mm;height:3.6mm}
.shadow.body{left:87mm;top:235.6mm;width:60mm;height:6.4mm}
.cover{position:absolute;left:3mm;top:3mm;width:210mm;height:297mm}
.cover>*{position:absolute}
/* The strip across the top runs into the bleed on three sides. DSCS is as wide as the title. */
.strip{left:-3mm;right:-3mm;top:-3mm;height:35.8mm;padding:11mm 15mm 0;background:#050505;color:#fff}
.strip svg{display:block;width:186mm}
h1{left:11.2mm;bottom:25mm;font-family:Hubot,sans-serif;font-stretch:125%;font-weight:520;font-size:70.8pt;letter-spacing:-.035em;line-height:.95;white-space:nowrap}
.line{left:12mm;right:12mm;bottom:14mm;display:flex;justify-content:space-between}
</style></head><body>
<div class="shadow body"></div><div class="shadow pole"></div>
<img class="byte" src="${uri("image/png", readFileSync(portrait))}" alt="Byte, the DSCS robot, holding up a flag of black and white squares">
<div class="cover"><div class="strip">${wideWord(56, 20, 6)}</div><h1>${title}</h1><p class="line"><span>${hint}</span><span>${event}</span></p></div>
</body></html>`;

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--disable-gpu-watchdog"] });
try {
  if (process.argv[2] === "byte" || !existsSync(portrait)) await drawByte(browser, "flag", portrait, { message });
  const px = 96 / 25.4, page = await browser.newPage(), out = join(here, "DSCS-ctf-playbook-cover");
  await page.setViewport({ width: Math.ceil(PAGE[0] * px), height: Math.ceil(PAGE[1] * px), deviceScaleFactor: 2.5 });
  await page.setContent(html(), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(`${out}.pdf`, await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }));
  await page.screenshot({ path: `${out}.png`, clip: { x: 3 * px, y: 3 * px, width: 210 * px, height: 297 * px } });
  console.log(`${out}.pdf\n${out}.png`);
} finally { await browser.close(); }
