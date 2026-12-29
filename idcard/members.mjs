/**
 * Builds the club members' ID cards, with a photo on the front:
 *
 *   node idcard/members.mjs         the card with a large photo
 *   node idcard/members.mjs byte    the card with Byte, our mascot, behind the photo (see byte.mjs)
 *
 * 1. Put everyone in idcard/members/list.csv (opens in Excel): name, role, register_no, photo.
 *    Leave register_no empty to keep it off Byte's card.
 * 2. Put their photos in the same folder, as JPG, PNG or WebP. Leave `photo` empty if the file
 *    is named after the person, e.g. "Asha Rao.jpg".
 * 3. Run it again. The cards are saved in that folder too.
 *
 * The folder is kept out of Git, because it holds people's details. Without anyone in the list
 * you still get the blank card, to fill in by hand, and a preview with a sample on it.
 * Same size as the event card: A6, 105 x 148 mm, plus 3 mm bleed on every side.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { markSvg } from "../src/lib/mark.ts";
import { folder, list, readMembers } from "./list.mjs";

// ---------------------------------------------------------------- content

/** Printed under the register number, e.g. "Valid until June 2027". Left out while blank. */
const valid = "";
/** Where to write about a lost card. */
const email = "dscs.vitc@gmail.com";

// ---------------------------------------------------------------- members

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, "../brochure/assets");
const members = readMembers();

const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
/** The other design, if it was asked for. */
const byte = process.argv[2] === "byte" ? await import("./byte.mjs") : undefined;
const FRAME = byte?.FRAME ?? [72, 85]; // mm, on the first card with the bleed on the right

/** Turned upright, cropped to the frame from the top, and made black and white like the rest of the card. */
async function portrait({ name, photo }) {
  const files = readdirSync(folder), same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const file = files.find((f) => (photo ? same(f, photo) : same(parse(f).name, name) && /^\.(jpe?g|png|webp)$/i.test(extname(f))));
  if (!file) return console.warn(`  No photo for ${name}${photo ? ` (${photo})` : ""}: that card gets an empty frame.`);
  const [w, h] = FRAME.map((mm) => Math.round((mm * 300) / 25.4));
  const upright = await sharp(join(folder, file)).rotate().toBuffer({ resolveWithObject: true });
  if (Math.min(upright.info.width / w, upright.info.height / h) < 0.6) console.warn(`  ${file} is small and will look soft in print. Use one at least ${w} x ${h} pixels.`);
  return uri("image/jpeg", await sharp(upright.data).resize(w, h, { fit: "cover", position: "top" }).flatten({ background: "#d9d9d9" }).greyscale().normalise({ lower: 0.5, upper: 99.5 }).jpeg({ quality: 94 }).toBuffer());
}

// ---------------------------------------------------------------- pictures

const font = (name) => uri("font/woff2", readFileSync(join(assets, `${name}.woff2`)));

const print = (cls = "") => markSvg({ attributes: `class="${cls}"` });

// ---------------------------------------------------------------- cards

// Laid out on the trimmed card (.card); backgrounds run on into the bleed around it.
// The top 9 mm stays empty in the middle for the lanyard slot.
const css = `
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
@page{size:111mm 154mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{background:#050505;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 8.5pt/1.4 Mona,sans-serif;color:#fff}
.side{position:relative;width:111mm;height:154mm;overflow:hidden;break-after:page;background:#050505}
.side:last-child{break-after:auto}
.card{position:absolute;left:3mm;top:3mm;width:105mm;height:148mm}
.card>*{position:absolute}
h1,h2,.word,.band{font-family:Hubot,sans-serif;font-stretch:125%;font-weight:680;letter-spacing:-.035em;line-height:1}
.brand{left:8mm;top:11mm;display:flex;align-items:center;gap:2.4mm;font-size:7.6pt;line-height:1.25}
.brand svg{height:9.6mm}
.vit{right:8mm;top:11.2mm;height:9.4mm}
.word{left:0;top:112mm;width:85mm;height:36mm;transform-origin:0 0;transform:rotate(-90deg);display:flex;align-items:center;justify-content:center;font-size:48.5pt;padding-bottom:3mm}
.photo{left:36mm;top:27mm;width:${FRAME[0]}mm;height:${FRAME[1]}mm;background:#d9d9d9;overflow:hidden}
.photo img{position:absolute;display:block}
.photo .whole{inset:0;width:100%;height:100%}
.paste{position:absolute;left:17mm;top:20mm;width:35mm;height:45mm;border:.25mm dashed #595959;color:#595959;display:grid;place-items:center;text-align:center;font-size:7.6pt}
.panel{left:-3mm;right:-3mm;top:112mm;bottom:-3mm;background:#fff;color:#050505;padding:0 11mm}
.panel>*{position:absolute;left:11mm;right:11mm}
.panel h1{top:5.6mm;height:23pt;display:flex;align-items:center;font-size:23pt;white-space:nowrap}
.panel .role{top:15.6mm;white-space:nowrap;font-weight:600;font-size:11pt;line-height:1.2}
.panel .facts{top:25mm;padding-top:2.4mm;border-top:.25mm solid #050505;display:flex;justify-content:space-between;font-size:9pt;line-height:1.2}
.panel span{color:#595959}
.panel .line{height:10mm;border-bottom:.25mm solid #050505;font-size:7.6pt;line-height:1}
.back h2{left:7.7mm;top:14mm;font-size:23pt;line-height:1.02}
.seal{left:22mm;top:39mm;height:67mm;width:61mm}
.lost{left:8mm;right:8mm;bottom:26mm;padding-top:3mm;border-top:.2mm solid #bdbdbd66;display:flex;justify-content:space-between;font-size:9.5pt;line-height:1.2}
.lost b{font-weight:600}
.band{left:-3mm;right:-3mm;bottom:-3mm;height:23mm;padding:0 11mm 3mm;display:flex;align-items:center;font-size:31pt;background:#fff;color:#050505}
`;

const safe = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const vit = uri("image/png", readFileSync(join(assets, "vit-chennai.png")));
const paste = `<div class="paste">Paste photo<br>35 x 45 mm</div>`;

const front = (picture, panel) => `<section class="side front"><div class="card">
  <div class="brand">${print()}<div>Department Society<br>of Cyber Security</div></div>
  <img class="vit" src="${vit}" alt="VIT Chennai">
  <div class="word">Member</div>
  <div class="photo">${picture}</div>
  <div class="panel">${panel}</div>
</div></section>`;

const filled = ({ name, role, register_no }) => `<h1><b style="font-weight:inherit">${safe(name)}</b></h1><p class="role">${safe(role)}</p>
  <div class="facts"><div>${register_no ? `<span>Register no.</span> ${safe(register_no)}` : ""}</div><div>${valid}</div></div>`;
const blank = `<div class="line" style="top:4.5mm;height:12mm"><span>Name</span></div><div class="line" style="top:20mm;height:11.5mm;right:64mm;border:0"><span>Role</span></div><div class="line" style="top:20mm;left:62mm;border:0"><span>Register no.</span></div>`;

const back = `<section class="side back"><div class="card">
  <h2>Thinkers, builders<br>and defenders.</h2>
  ${print("seal")}
  <div class="lost"><span>Found this card?</span><b>${email}</b></div>
  <div class="band">Club member</div>
</div></section>`;

// ---------------------------------------------------------------- build

const MM = 96 / 25.4, SCALE = 3;
const px = (mm) => Math.round(mm * MM * SCALE);

/** The trimmed cards side by side, with round corners and the lanyard slot cut out. */
async function preview(page, file, round) {
  const [w, h, gap, r] = [px(105), px(148), px(9), px(round)];
  const cut = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path fill-rule="evenodd" d="M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0ZM${px(47)} ${px(4)}a${px(1.5)} ${px(1.5)} 0 0 0 0 ${px(3)}H${px(58)}a${px(1.5)} ${px(1.5)} 0 0 0 0 ${-px(3)}Z"/></svg>`);
  const layers = [];
  for (const [i, card] of (await page.$$(".card")).entries()) {
    layers.push({ input: await sharp(await card.screenshot()).resize(w, h, { fit: "fill" }).composite([{ input: cut, blend: "dest-in" }]).png().toBuffer(), left: gap + i * (w + gap), top: gap });
  }
  await sharp({ create: { width: gap + layers.length * (w + gap), height: h + 2 * gap, channels: 3, background: "#e9e9ec" } }).composite(layers).png().toFile(file);
}

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: byte ? ["--ignore-gpu-blocklist", "--disable-gpu-watchdog"] : [] });
const card = byte ? await byte.design(browser, { email, vit, safe }) : { css: "", widest: 89, front, filled, blank, back, paste, round: 3 };
const name = byte ? "-byte" : "";
const page = await browser.newPage();
await page.setViewport({ width: 800, height: 1000, deviceScaleFactor: SCALE });
const show = async (sides) => {
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS member card</title><style>${css}${card.css}</style></head><body>${sides}</body></html>`, { waitUntil: "load", timeout: 120000 });
  await page.evaluate(async (widest) => {
    await document.fonts.ready;
    // A long name or role gets smaller until it fits on its line.
    for (const el of document.querySelectorAll("h1 b, .role")) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const { width } = range.getBoundingClientRect(), size = parseFloat(getComputedStyle(el).fontSize);
      if (width > widest) el.style.fontSize = `${(size * widest) / width}px`;
    }
  }, card.widest * MM);
};
const save = async (file) => {
  writeFileSync(file, await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 120000 }));
  console.log(file);
};

// Our robot stands in for a member on the sample.
const robot = uri("image/png", await sharp(join(assets, "wave.png")).png().toBuffer());
const sample = card.front(card.sample ?? `<img src="${robot}" alt="Sample photo" style="left:-12mm;top:9mm;width:96mm">`, card.filled(byte ? { name: "Your Name", role: "Your Role / Designation" } : { name: "Your name", role: "Your role", register_no: "00ABC0000" }));
await show(sample + card.back + (byte ? "" : card.front(paste, blank)));
await preview(page, join(here, `DSCS-member-card${name}-preview.png`), card.round);
await show(card.front(card.paste, card.blank) + card.back);
await save(join(here, `DSCS-member-card${name}-blank.pdf`));

if (members.length) {
  let sides = "";
  for (const member of members) {
    const picture = await portrait(member);
    sides += card.front(picture ? `<img class="whole" src="${picture}" alt="">` : card.paste, card.filled(member)) + card.back;
  }
  await show(sides);
  await save(join(folder, `DSCS-member-cards${name}.pdf`));
  console.log(`${members.length} members`);
} else console.log(`Nobody is in ${list} yet, so only the blank card was made.`);
await browser.close();
