/**
 * Builds the event stickers, in black and white with one touch of yellow:
 *
 *   node stickers/build.mjs
 *
 * Each sticker becomes a 600 dpi PNG with its white border and a clear background, which is
 * what sticker printers ask for. All of them also go on one A4 sheet as a PDF, with a thin
 * line to cut along. Edit the colours and stickers below, then run it again.
 * Uses the Chrome already on this machine, and the brochure's fonts.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { MARK_VIEWBOX, fingerprint, toPath } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const DPI = 600, PX = DPI / 25.4;
/** White border around every sticker, in mm. */
const BORDER = 2.4;

// ---------------------------------------------------------------- stickers

const c = { ink: "#0a0a0a", white: "#ffffff", silver: "#d4d4d4", grey: "#8c8c8c", yellow: "#ffcc12" };

/**
 * `size` is the artwork in mm, before the border. `at` is its top left corner on the A4 sheet.
 * `ground` fills a round sticker, or one with a `corner` radius.
 * `backing` puts a coloured shape behind the artwork, following its outline, that many mm wider.
 */
const stickers = (pic) => ({
  bat: {
    size: [92, 88], at: [12, 13],
    art: `<svg class="fill" viewBox="0 0 92 88"><defs><radialGradient id="moon"><stop offset=".25" stop-color="#ffdc4a"/><stop offset="1" stop-color="${c.yellow}"/></radialGradient></defs>
        <circle cx="46" cy="38" r="37" fill="url(#moon)"/></svg>
      <div class="fill" style="clip-path:circle(37mm at 46mm 38mm)">${ripples(92, 88, 46, 24, 19, 3.6, 9, "#c98f00")}</div>
      <img src="${pic.bat}" style="left:1mm;top:1mm;width:90mm">
      ${lettering([92, 88], "DSCS", 77, 22.4, 5, c.white, c.ink)}
      <p class="tag" style="top:79.4mm"><span style="background:${c.yellow};color:${c.ink}">On the night shift</span></p>`,
  },
  flag: {
    size: [66, 88], at: [126, 13],
    art: `<img src="${pic.flag}" style="left:2mm;top:0;width:62mm;clip-path:inset(0 0 6mm 0)">
      ${lettering([66, 88], "Flag captured.", 82.5, 7.8, 4, c.white, c.ink)}`,
  },
  "peer-reviewed": {
    size: [64, 64], at: [14, 118], round: true, ground: `radial-gradient(circle at 50% 41%,${c.white},${c.silver} 45%,#a6a6a6)`,
    art: `${ripples(64, 64, 32, 26, 5.4, 2.7, 10, "#6e6e6e")}
      <img src="${pic.left}" style="right:31.55mm;bottom:-1mm;width:30.25mm"><img src="${pic.right}" style="left:31.55mm;bottom:-1mm;width:29.55mm">
      <div class="fill" style="background:linear-gradient(#0a0a0a00 57%,${c.ink} 72%)"></div><p class="mid" style="top:47mm;font-size:16pt">Peer<br>reviewed.</p>`,
  },
  source: {
    size: [58, 58], at: [88, 121], round: true, ground: `radial-gradient(circle at 50% 45%,${c.white} 30%,#b0b0b0 72%)`,
    art: `<img src="${pic.source}" style="left:-2.5mm;top:3.5mm;width:63mm">
      <div class="fill" style="background:linear-gradient(#0a0a0a00 60%,${c.ink} 75%)"></div><p class="mid" style="top:43.6mm;font-size:13.5pt">I read<br>the source.</p>`,
  },
  fingerprint: {
    size: [36, 44], at: [158, 128], backing: [2.6, c.ink],
    art: `<div class="fill" style="color:${c.white}">${print("fill")}</div>`,
  },
  "trust-no-input": {
    size: [92, 36], at: [14, 196], corner: 5, ground: c.ink,
    art: `<p style="left:7mm;top:6.4mm;font-size:27.5pt">Trust no input.</p>
      <div class="field"><span>' OR 1=1 --</span><i></i></div>`,
  },
  dscs: {
    size: [72, 24], at: [123, 202], corner: 12, ground: c.ink,
    art: `<div style="left:8mm;top:4mm;width:13.2mm;height:16mm;color:${c.white}">${print("fill", true)}</div>
      <p style="left:24.5mm;top:4.6mm;font-size:28pt">DSCS</p><p class="plain" style="left:25mm;top:15.4mm">VIT Chennai</p>`,
  },
  "bat-emblem": {
    size: [84, 40], at: [63, 246],
    art: `<svg class="fill" viewBox="0 0 84 40"><path d="${BAT}" fill="${c.ink}"/></svg>
      <div class="fill" style="clip-path:path('${BAT.replace(/-?[\d.]+/g, (n) => ((n * 96) / 25.4).toFixed(2))}')">${ripples(84, 40, 42, 19.5, 13.6, 2.5, 12, "#b4b4b4")}</div>
      <div style="left:32.6mm;top:11.4mm;width:18.8mm;height:22.4mm;color:${c.yellow}">${print("fill")}</div>`,
  },
});

/** Our own bat: hood, ears and the cape's scalloped edge. In mm, 84 x 40. */
const BAT = (() => {
  const half = [[0, 8.6], [2, 7.6, 3.6, 8], [5.4, 3.6, 7, 0.4], [9.4, 5, 9.2, 11.4], [13, 14, 19, 12], [30, 8.6, 42, 4], [35, 11, 34.4, 23], [27, 18.6, 22.6, 28.4], [16, 25, 11.4, 34], [4, 31.4, 0, 40]];
  const point = (side, x, y) => `${(42 + side * x).toFixed(2)} ${y}`;
  let d = `M${point(1, ...half[0])}`;
  for (const [a, b, x, y] of half.slice(1)) d += `Q${point(1, a, b)} ${point(1, x, y)}`;
  for (let i = half.length - 1; i > 0; i--) d += `Q${point(-1, half[i][0], half[i][1])} ${point(-1, ...half[i - 1].slice(-2))}`;
  return `${d}Z`;
})();

/** Centred lettering in one colour with an edge in another. `y` is the baseline; everything is in mm. */
function lettering([w, h], text, y, size, edge, fill, rim) {
  // The bar closes the gaps in and between the letters. Under small letters it also evens out the edge.
  const caps = text === text.toUpperCase(), cap = size * 0.73, wide = text.length * size * (caps ? 0.36 : 0.28);
  return `<svg class="fill" viewBox="0 0 ${w} ${h}"><rect x="${w / 2 - wide}" y="${y - cap}" width="${wide * 2}" height="${cap + (caps ? 0 : size * 0.2)}" fill="${rim}" ${caps ? "" : `stroke="${rim}" stroke-width="${edge}" stroke-linejoin="round"`}/>
    <text class="shout" x="${w / 2}" y="${y}" font-size="${size}" fill="${fill}" stroke="${rim}" stroke-width="${edge}">${text}</text></svg>`;
}

// ---------------------------------------------------------------- pictures

const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(root, "brochure/assets", `${name}.woff2`)));

/** The logo, with the dots at the ends of its lines in `dots`. `small` is the simpler drawing for small sizes. */
function print(cls, small = false, dots = c.yellow) {
  const ridges = fingerprint(small ? { rings: 4, inner: 0.16, spacing: 0.215, breaks: false } : {});
  const line = small ? 0.095 : 0.042;
  return `<svg class="${cls}" viewBox="${MARK_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round">${ridges
    .map(({ points, pad }) => {
      const [x, y] = points.at(-1);
      return `<path d="${toPath(points, 110)}"/>${pad ? `<circle cx="${x.toFixed(3)}" cy="${(-y).toFixed(3)}" r="${line * 1.05}" fill="${dots}" stroke="none"/>` : ""}`;
    })
    .join("")}</svg>`;
}

/** Broken rings spreading from a point and fading out, as on the brochure's cover. Units are mm. */
function ripples(w, h, cx, cy, first, gap, count, colour) {
  let out = "";
  for (let k = 0; k < count; k++) {
    const r = first + gap * k;
    const at = (a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    const pieces = 3 + (k % 3);
    for (let i = 0; i < pieces; i++) {
      const start = k * 1.9 + (i * 2 * Math.PI) / pieces;
      const sweep = (2 * Math.PI) / pieces - 0.1 - 0.16 * ((k * 0.37 + i * 0.61) % 1);
      out += `<path d="M${at(start)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(start + sweep)}" opacity="${(0.8 - (0.6 * k) / (count - 1)).toFixed(3)}"/>`;
    }
  }
  return `<svg class="fill" viewBox="0 0 ${w} ${h}" fill="none" stroke="${colour}" stroke-width=".6" stroke-linecap="round">${out}</svg>`;
}

const css = `
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
*{box-sizing:border-box;margin:0;padding:0}
body{background:transparent;color:#fff}
.sticker{position:absolute;left:0;top:0}
.sticker *:not(span,br,i){position:absolute}
.sticker svg{overflow:visible}.sticker svg *{position:static}
.fill{left:0;top:0;width:100%;height:100%}
p{font:680 10pt/1 Hubot,sans-serif;font-stretch:125%;letter-spacing:-.035em;white-space:nowrap}
.plain{font:500 9.5pt/1 Mona,sans-serif;letter-spacing:0}
.mid,.tag{left:0;right:0;text-align:center}
.shout{font-family:Hubot,sans-serif;font-weight:680;font-stretch:125%;letter-spacing:-.02em;text-anchor:middle;paint-order:stroke fill;stroke-linejoin:round}
.tag span{display:inline-block;padding:1.9mm 5mm 2.1mm;border-radius:9mm;font-size:11.5pt;letter-spacing:-.02em}
.field{left:7mm;right:7mm;bottom:6mm;height:11.4mm;border-radius:2mm;background:${c.yellow};color:${c.ink};display:flex;align-items:center;padding:0 3.5mm;font:500 15pt/1 Consolas,Menlo,monospace}
.field i{width:.5mm;height:6mm;margin-left:1mm;background:${c.ink}}
`;

// ---------------------------------------------------------------- cutting

/** For every pixel, the squared distance to the nearest one where `inside` is 1 (Felzenszwalb and Huttenlocher). */
function distances(inside, w, h) {
  const far = 1e12, d = new Float64Array(w * h), n = Math.max(w, h);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? 0 : far;
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (start, step, length) => {
    for (let q = 0; q < length; q++) f[q] = d[start + q * step];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s;
      while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]))) <= z[k]) k--;
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < length; q++) {
      while (z[j + 1] < q) j++;
      d[start + q * step] = (q - v[j]) ** 2 + f[v[j]];
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  return d;
}

/** The shape `grow` px outside the artwork, with holes filled and tight corners rounded off so a blade can follow it. */
function outline(alpha, w, h, grow, round) {
  const near = distances(alpha, w, h), solid = new Uint8Array(w * h), reach = (grow + round) ** 2;
  // Flood in from the corner: whatever it cannot reach is part of the sticker.
  const outside = new Uint8Array(w * h), queue = [0];
  outside[0] = 1;
  while (queue.length) {
    const i = queue.pop(), x = i % w;
    for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < outside.length && !outside[j] && near[j] > reach) { outside[j] = 1; queue.push(j); }
  }
  const back = distances(outside, w, h);
  const cover = new Uint8Array(w * h);
  for (let i = 0; i < cover.length; i++) cover[i] = Math.round(255 * Math.min(1, Math.max(0, Math.sqrt(back[i]) - round + 0.5)));
  return cover;
}

const layer = (cover, w, h, colour) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const data = Buffer.alloc(w * h * 4);
  for (let i = 0; i < cover.length; i++) { data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = b; data[i * 4 + 3] = cover[i]; }
  return { input: data, raw: { width: w, height: h, channels: 4 } };
};

/** Adds the border. Also returns the same sticker with a thin grey line around it, for the sheet. */
async function cut(shot, backing) {
  const { data, info: { width: w, height: h } } = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  const under = backing?.[0] ?? 0;
  const edge = outline(alpha, w, h, (under + BORDER) * PX, 2.5 * PX);
  const layers = [layer(edge, w, h, "#ffffff")];
  if (backing) layers.push(layer(outline(alpha, w, h, under * PX, 2.5 * PX), w, h, backing[1]));
  layers.push({ input: shot });
  const blank = { create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  const png = (list) => sharp(blank).composite(list).png({ compressionLevel: 1 }).toBuffer();
  const line = outline(edge.map((c) => (c > 127 ? 1 : 0)), w, h, 0.2 * PX, 1);
  return Promise.all([png(layers), png([layer(line, w, h, "#b0b0b0"), ...layers])]);
}

// ---------------------------------------------------------------- build

const MARGIN = 11; // mm of room around the artwork for the border and its rounding
const browser = await puppeteer.launch({ channel: "chrome", headless: true });
const name = "black-yellow";
const pic = Object.fromEntries(["bat", "flag", "left", "right", "source"].map((n) => [n, uri("image/png", readFileSync(join(here, "assets", `${n}.png`)))]));
const page = await browser.newPage();
const folder = join(here, name);
mkdirSync(folder, { recursive: true });
const sheet = [];
for (const [id, s] of Object.entries(stickers(pic))) {
  const [w, h] = s.size;
  await page.setViewport({ width: Math.ceil(((w + 2 * MARGIN) * 96) / 25.4), height: Math.ceil(((h + 2 * MARGIN) * 96) / 25.4), deviceScaleFactor: DPI / 96 });
  const shape = s.round ? "border-radius:50%;overflow:hidden;" : s.corner ? `border-radius:${s.corner}mm;overflow:hidden;` : "";
  const ground = shape ? `background:${s.ground};` : "";
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><div class="sticker" style="left:${MARGIN}mm;top:${MARGIN}mm;width:${w}mm;height:${h}mm;${shape}${ground}">${s.art}</div>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const [plain, lined] = await cut(Buffer.from(await page.screenshot({ omitBackground: true })), s.backing);
  writeFileSync(join(folder, `${id}.png`), await sharp(plain).trim({ threshold: 0 }).withMetadata({ density: DPI }).png({ compressionLevel: 9 }).toBuffer());
  sheet.push(`<img src="${uri("image/png", lined)}" style="position:absolute;left:${s.at[0] - MARGIN}mm;top:${s.at[1] - MARGIN}mm;width:${((await sharp(lined).metadata()).width / PX).toFixed(3)}mm">`);
}
await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><meta charset="utf-8"><title>DSCS stickers</title><style>@page{size:210mm 297mm;margin:0}*{margin:0}html{-webkit-print-color-adjust:exact}main{position:relative;width:210mm;height:296.5mm;overflow:hidden}</style><main>${sheet.join("")}</main>`, { waitUntil: "load" });
await page.evaluate(() => (document.documentElement.style.background = "#dcdce2"));
await page.screenshot({ path: join(here, `DSCS-stickers-${name}-preview.png`) });
await page.evaluate(() => (document.documentElement.style.background = ""));
writeFileSync(join(here, `DSCS-stickers-${name}.pdf`), await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 120000 }));
console.log(join(here, `DSCS-stickers-${name}.pdf`));
await browser.close();
