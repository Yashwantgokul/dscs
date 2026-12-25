/**
 * Builds the front and back cover of the monthly magazine:
 *
 *   node magazine/build.mjs         both covers, each as a PDF for the printer and a PNG to share
 *   node magazine/build.mjs byte    first draws Byte again (after changing his poses in portrait.tsx)
 *
 * Edit `issue` below for each month, then run it again. The PDFs are A4 plus 3 mm of bleed on every side;
 * the PNGs are exactly A4. Uses the Chrome already on this machine.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { markSvg, wordSvg } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

const issue = {
  month: "January 2027",
  headline: "Can you<br>keep a secret?",
  /** The back cover's answer to the headline. */
  answer: "Byte can’t.",
  email: "dscs.vitc@gmail.com",
};

// ---------------------------------------------------------------- Byte

const here = dirname(fileURLToPath(import.meta.url)), src = join(here, "../src");
const portrait = (side) => join(here, `byte-${side}.png`);
const MM = 12; // pixels, about 300 dpi
const PAGE = [216, 303];

async function drawByte(browser, side) {
  const { outputFiles: [{ text: js }] } = await build({
    entryPoints: [join(here, "portrait.tsx")], bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error",
    plugins: [{ name: "site", setup(b) {
      b.onResolve({ filter: /^@\// }, (a) => ({ path: normalize([".tsx", ".ts"].map((e) => join(src, a.path.slice(2)) + e).find(existsSync)) }));
      // Byte's parts are private to his file; the portrait needs to pose them.
      b.onLoad({ filter: /Byte\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { useKit, ArmRig, emblemTexture, palmShape };` }));
      b.onLoad({ filter: /Hoodie\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { collar };`.replace("NAME: Patch = { v: 0.51, ru: 0.138, rv: 0.052,", "NAME: Patch = { v: 0.625, ru: 0.134, rv: 0.11,") })); // his name, higher up, clear of his hand
      // A finer hood for print, with a thinner hem that does not poke through the folds.
      b.onLoad({ filter: /three.hood\.ts$/ }, (a) => ({ loader: "ts", contents: readFileSync(a.path, "utf8").replace("COLS = 60", "COLS = 240").replace("ROWS = 38", "ROWS = 152").replace("HEM = 7", "HEM = 28").replace("const r = 0.03", "const r = 0.018") }));
    } }],
  });
  // Drawn half as large again and in six pieces, because the whole picture is too big for one go.
  const [W, H] = PAGE.map((n) => n * MM * 1.5), w = W / 2, h = H / 3, tiles = [];
  let cfg;
  const server = createServer((q, r) => {
    r.setHeader("content-type", q.url === "/s.js" ? "text/javascript" : "text/html");
    r.end(q.url === "/s.js" ? js : `<!doctype html><meta charset=utf-8><body style="margin:0"><div id="r" style="width:${w}px;height:${h}px"></div><script>CFG=${JSON.stringify(cfg)}</script><script src="/s.js"></script>`);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    for (let i = 0; i < 6; i++) {
      const left = (i % 2) * w, top = (i >> 1) * h, page = await browser.newPage();
      cfg = { side, tile: [W, H, left, top, w, h] };
      let wrong;
      page.on("pageerror", (e) => { wrong ??= e.message; });
      await page.setViewport({ width: w, height: h });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.waitForFunction("window.DONE", { timeout: 60000 }).catch((e) => { throw new Error(wrong ?? e.message); });
      const url = await page.evaluate(() => document.querySelector("canvas").toDataURL());
      tiles.push({ input: Buffer.from(url.split(",")[1], "base64"), left, top });
      await page.close();
    }
  } finally { server.close(); }
  const whole = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).png().toBuffer();
  await sharp(whole).resize(PAGE[0] * MM).png({ compressionLevel: 9 }).toFile(portrait(side));
}

// ---------------------------------------------------------------- page

const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(here, "../brochure/assets", `${name}.woff2`)));

/** Byte's picture, on the whole page. From behind he darkens towards the bottom, under the words. */
async function byte(side, alt) {
  const [w, h] = PAGE.map((n) => n * MM), shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><linearGradient id="g" x2="0" y2="1"><stop offset=".81" stop-color="#050505" stop-opacity="0"/><stop offset=".86" stop-color="#050505" stop-opacity=".45"/><stop offset=".92" stop-color="#050505"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  const picture = side === "back" ? await sharp(portrait(side)).composite([{ input: Buffer.from(shade), blend: "atop" }]).png().toBuffer() : readFileSync(portrait(side));
  return `<img class="byte" src="${uri("image/png", picture)}" alt="${alt}">`;
}
const pages = {
  front: async () => `
<div class="cover"><p class="line"><span>Department Society of Cyber Security, VIT Chennai</span><span>${issue.month}</span></p>${wordSvg({ line: 7.5, attributes: 'class="name"' })}</div>
${await byte("front", "Byte, the DSCS robot, winking with a finger raised to his visor")}
<div class="floor"></div>
<div class="cover"><h1>${issue.headline}</h1></div>`,
  // The floor is behind Byte here, so his crossed fingers stay bright.
  back: async () => `
<div class="floor"></div>
${await byte("back", "Byte from behind, looking over his shoulder with his fingers crossed behind his back")}
<div class="cover"><div class="brand">${markSvg()}<p>Department Society<br>of Cyber Security</p></div><h1>${issue.answer}</h1><p class="mail">${issue.email}</p></div>`,
};

// Laid out on the trimmed page (.cover); the background and Byte run on into the bleed around it.
const html = async (side) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS magazine, ${issue.month}, ${side} cover</title><style>
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
@page{size:${PAGE[0]}mm ${PAGE[1]}mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{position:relative;width:${PAGE[0]}mm;height:${PAGE[1]}mm;overflow:hidden;background:linear-gradient(#fff,#cfcfcf);color:#050505;font:500 11pt/1 Mona,sans-serif}
.byte{position:absolute;inset:0;width:100%}
.floor{position:absolute;left:0;right:0;bottom:0;height:112mm;background:linear-gradient(to bottom,#05050500,#05050514 14%,#0505054d 28%,#05050599 42%,#050505d9 56%,#050505f7 68%,#050505 78%)}
.cover{position:absolute;left:3mm;top:3mm;width:210mm;height:297mm}
.cover>*{position:absolute}
.line{left:12mm;right:12mm;top:10mm;display:flex;justify-content:space-between}
.name{left:12mm;top:19mm;width:186mm;display:block}
h1{left:12mm;bottom:14mm;font-family:Hubot,sans-serif;font-stretch:125%;font-weight:680;font-size:51pt;letter-spacing:-.035em;line-height:.95;color:#fff}
.brand{left:12mm;top:10mm;display:flex;align-items:center;gap:4mm;line-height:1.3}
.brand svg{height:15mm}
.mail{right:12mm;bottom:17.4mm;color:#fff}
</style></head><body>${await pages[side]()}</body></html>`;

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--disable-gpu-watchdog"] });
try {
  const px = 96 / 25.4, page = await browser.newPage();
  await page.setViewport({ width: Math.ceil(PAGE[0] * px), height: Math.ceil(PAGE[1] * px), deviceScaleFactor: 2.5 });
  for (const side of ["front", "back"]) {
    if (process.argv[2] === "byte" || !existsSync(portrait(side))) await drawByte(browser, side);
    const out = join(here, `DSCS-magazine-${issue.month.toLowerCase().replace(/\W+/g, "-")}-${side}`);
    await page.setContent(await html(side), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(`${out}.pdf`, await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }));
    await page.screenshot({ path: `${out}.png`, clip: { x: 3 * px, y: 3 * px, width: 210 * px, height: 297 * px } });
    console.log(`${out}.pdf\n${out}.png`);
  }
} finally { await browser.close(); }
