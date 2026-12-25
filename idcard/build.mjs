/**
 * Builds the event ID card, front and back for each role, once per palette:
 *
 *   node idcard/build.mjs
 *
 * Makes a PDF for the printer (A6 card, 105 x 148 mm, plus 3 mm bleed on every side)
 * and a PNG preview of the trimmed cards. Edit the content below, then run it again.
 * Uses the Chrome already on this machine, and the brochure's fonts and pictures.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { MARK_VIEWBOX, fingerprint, toPath } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

/** Printed on the front. While `name` is blank the card says "Event pass"; a blank `when` is left out. */
const event = {
  name: "",
  /** e.g. "20 January 2027, MG Auditorium" */
  when: "",
};

/** One front and back is made for each. `fields` are the lines to write on, under the name. */
const roles = [
  { name: "Participant", fields: ["Register no.", "Team"] },
  { name: "Volunteer", fields: ["Register no.", "Duty"] },
  { name: "Organiser", fields: ["Register no.", "Team"] },
  { name: "Guest", fields: ["Organisation"] },
];

/** Where to write about a lost card. */
const email = "dscs.vitc@gmail.com";

// ---------------------------------------------------------------- palettes

/** The brochure's colours. `bands` are the role strips, [background, text], in the order of `roles`. */
const palettes = {
  indigo: {
    night: "#07051f", deep: "#2a1c7c", ink: "#120d3d", soft: "#554f80", pale: "#c3bdec",
    bands: [["#6252c6", "#ffffff"], ["#c3bdec", "#120d3d"], ["#07051f", "#ffffff"], ["#8f82e6", "#07051f"]],
    tones: [[7, 5, 31], [70, 56, 160], [246, 244, 255]],
  },
  black: {
    night: "#050505", deep: "#1c1c1c", ink: "#050505", soft: "#595959", pale: "#bdbdbd",
    bands: [["#050505", "#ffffff"], ["#dcdcdc", "#050505"], ["#595959", "#ffffff"], ["#8c8c8c", "#050505"]],
    tones: [[5, 5, 5], [118, 118, 118], [255, 255, 255]],
  },
};

// ---------------------------------------------------------------- pictures

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, "../brochure/assets");
const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(assets, `${name}.woff2`)));

/** Recolours a greyscale render along the palette. */
async function tint(file, tones) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const v = (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255;
    const [a, b, t] = v < 0.5 ? [tones[0], tones[1], v * 2] : [tones[1], tones[2], v * 2 - 1];
    for (let c = 0; c < 3; c++) data[i + c] = Math.round(a[c] + (b[c] - a[c]) * t);
  }
  return uri("image/png", await sharp(data, { raw: info }).png().toBuffer());
}

/** The logo. `small` is the simpler drawing for small sizes. */
function print(cls, small = false) {
  const ridges = fingerprint(small ? { rings: 4, inner: 0.16, spacing: 0.215, breaks: false } : {});
  const line = small ? 0.095 : 0.04;
  return `<svg class="${cls}" viewBox="${MARK_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" aria-hidden="true">${ridges
    .map(({ points, pad }) => {
      const [x, y] = points.at(-1);
      return `<path d="${toPath(points, 90)}"/>${pad ? `<circle cx="${x.toFixed(3)}" cy="${(-y).toFixed(3)}" r="${line * 1.05}" fill="currentColor" stroke="none"/>` : ""}`;
    })
    .join("")}</svg>`;
}

/** Broken rings spreading from a point and fading out, as on the brochure's cover. Units are mm. */
function ripples(cx, cy, first, gap, count) {
  let out = "";
  for (let k = 0; k < count; k++) {
    const r = first + gap * k;
    const at = (a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    const pieces = 3 + (k % 3);
    for (let i = 0; i < pieces; i++) {
      const start = k * 1.9 + (i * 2 * Math.PI) / pieces;
      const sweep = (2 * Math.PI) / pieces - 0.1 - 0.16 * ((k * 0.37 + i * 0.61) % 1);
      out += `<path d="M${at(start)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(start + sweep)}" opacity="${(0.75 - (0.67 * k) / (count - 1)).toFixed(3)}"/>`;
    }
  }
  return `<svg class="ripples" viewBox="-3 -3 111 154" fill="none" stroke="currentColor" stroke-width=".6" stroke-linecap="round" aria-hidden="true">${out}</svg>`;
}

// ---------------------------------------------------------------- cards

// Every side is laid out on the trimmed card (.card); backgrounds run on into the bleed around it.
// The top 9 mm stays empty in the middle for the lanyard slot.
const css = (p) => `
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
@page{size:111mm 154mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{background:${p.night};-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 8.5pt/1.4 Mona,sans-serif;color:#fff}
.side{position:relative;width:111mm;height:154mm;overflow:hidden;break-after:page;background:linear-gradient(${p.night} 35%,${p.deep} 100%)}
.side:last-child{break-after:auto}
.card{position:absolute;left:3mm;top:3mm;width:105mm;height:148mm}
.card>*{position:absolute}
h1,h2,.band{font-family:Hubot,sans-serif;font-stretch:125%;font-weight:680;letter-spacing:-.035em;line-height:1}
.brand{left:8mm;top:11mm;display:flex;align-items:center;gap:2.4mm;font-size:7.6pt;line-height:1.25}
.brand svg{height:9.6mm}
.vit{right:8mm;top:11.2mm;height:9.4mm}
.band{left:-3mm;right:-3mm;bottom:-3mm;height:23mm;padding:0 11mm 3mm;display:flex;align-items:center;font-size:31pt}

.front h1{left:7.6mm;top:24.5mm;height:35pt;display:flex;align-items:flex-end;font-size:35pt;white-space:nowrap}
.front h1:has(+.when){top:21.8mm}
.front .when{left:8mm;top:37mm;font-size:9pt;line-height:1;color:${p.pale}}
.ripples{left:-3mm;top:-3mm;width:111mm;height:154mm;color:${p.pale};mask-image:linear-gradient(transparent 35mm,#000 59mm)}
.robot{left:28.2mm;top:42mm;width:62mm}
.panel{left:-3mm;right:-3mm;top:92.5mm;bottom:20mm;padding:3.5mm 11mm 0;background:#fff;color:${p.ink}}
.panel span{display:block;color:${p.soft};font-size:7.6pt;line-height:1}
.panel .name{height:17mm;border-bottom:.3mm solid ${p.ink}}
.panel .more{display:flex;gap:7mm}
.panel .more div{flex:1;padding-top:2.6mm}

.back h2{left:7.7mm;top:14mm;font-size:23pt;line-height:1.02}
.seal{left:22mm;top:39mm;height:67mm;width:61mm;color:#fff}
.lost{left:8mm;right:8mm;bottom:26mm;padding-top:3mm;border-top:.2mm solid ${p.pale}66;display:flex;justify-content:space-between;font-size:9.5pt;line-height:1.2}
.lost b{font-weight:600}
`;

const band = (role, [background, color]) => `<div class="band" style="background:${background};color:${color}">${role.name}</div>`;

const front = (role, colours, { robot, vit }) => `<section class="side front"><div class="card">
  ${ripples(52.5, 53, 16, 4.6, 12)}
  <img class="robot" src="${robot}" alt="A robot in a DSCS hoodie, waving">
  <div class="brand">${print("", true)}<div>Department Society<br>of Cyber Security</div></div>
  <img class="vit" src="${vit}" alt="VIT Chennai">
  <h1>${event.name || "Event pass"}</h1>
  ${event.when ? `<p class="when">${event.when}</p>` : ""}
  <div class="panel"><div class="name"><span>Name</span></div><div class="more">${role.fields.map((f) => `<div><span>${f}</span></div>`).join("")}</div></div>
  ${band(role, colours)}
</div></section>`;

const back = (role, colours) => `<section class="side back"><div class="card">
  <h2>Thinkers, builders<br>and defenders.</h2>
  ${print("seal")}
  <div class="lost"><span>Found this card?</span><b>${email}</b></div>
  ${band(role, colours)}
</div></section>`;

const vit = uri("image/png", readFileSync(join(assets, "vit-chennai.png")));
const MM = 96 / 25.4, SCALE = 3;
const px = (mm) => Math.round(mm * MM * SCALE);

/** The trimmed cards side by side, fronts above backs, with round corners and the lanyard slot cut out. */
async function preview(page, file) {
  const [w, h, gap] = [px(105), px(148), px(9)];
  const cut = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path fill-rule="evenodd" d="M${px(3)} 0H${w - px(3)}A${px(3)} ${px(3)} 0 0 1 ${w} ${px(3)}V${h - px(3)}A${px(3)} ${px(3)} 0 0 1 ${w - px(3)} ${h}H${px(3)}A${px(3)} ${px(3)} 0 0 1 0 ${h - px(3)}V${px(3)}A${px(3)} ${px(3)} 0 0 1 ${px(3)} 0ZM${px(47)} ${px(4)}a${px(1.5)} ${px(1.5)} 0 0 0 0 ${px(3)}H${px(58)}a${px(1.5)} ${px(1.5)} 0 0 0 0 ${-px(3)}Z"/></svg>`);
  const cards = await page.$$(".card");
  const layers = [];
  for (const [i, card] of cards.entries()) {
    const shot = await sharp(await card.screenshot()).resize(w, h, { fit: "fill" }).composite([{ input: cut, blend: "dest-in" }]).png().toBuffer();
    layers.push({ input: shot, left: gap + (i >> 1) * (w + gap), top: gap + (i % 2) * (h + gap) });
  }
  const size = { width: gap + (cards.length / 2) * (w + gap), height: gap + 2 * (h + gap) };
  await sharp({ create: { ...size, channels: 3, background: "#e9e9ec" } }).composite(layers).png().toFile(file);
}

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
// One at a time: two tabs taking screenshots at once block each other.
for (const [name, p] of Object.entries(palettes)) {
  const pictures = { robot: await tint(join(assets, "wave.png"), p.tones), vit };
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 1000, deviceScaleFactor: SCALE });
  const sides = roles.map((role, i) => front(role, p.bands[i], pictures) + back(role, p.bands[i])).join("");
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS event ID card</title><style>${css(p)}</style></head><body>${sides}</body></html>`, { waitUntil: "load", timeout: 120000 });
  await page.evaluate(async (widest) => {
    await document.fonts.ready;
    // A long event name gets smaller until it fits on its line.
    for (const h1 of document.querySelectorAll("h1")) {
      const { width } = h1.getBoundingClientRect();
      if (width > widest) h1.style.fontSize = `${(35 * widest) / width}pt`;
    }
  }, 89 * MM);
  const file = join(here, `DSCS-id-card-${name}`);
  await preview(page, `${file}-preview.png`);
  writeFileSync(`${file}.pdf`, await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 120000 }));
  console.log(`${file}.pdf`);
}
await browser.close();
