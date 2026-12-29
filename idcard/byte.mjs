/**
 * The member card with Byte, our mascot: he looks out from behind the photo on the front, and gives a thumbs up on the back.
 * members.mjs builds it. To draw Byte again after changing him, delete idcard/byte-beside.png and idcard/byte-thumb.png.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-generator";
import sharp from "sharp";
import { drawByte } from "../magazine/draw.mjs";
import { markSvg, wordSvg } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

/** The website, e.g. "dscs.example.in", once it has an address. The QR code opens it and it is printed on the back. Blank: both are the club's email. */
const website = "";
/** The names on the back. Leave one blank to take it off the card. */
const instagram = "@dscs_vitc";
const linkedin = "DSCS VIT Chennai";
const saying = ["Think like AI.", "Defend like a hacker."];

// ---------------------------------------------------------------- pictures

const here = dirname(fileURLToPath(import.meta.url));
const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
/** The page with its bleed, in mm, and pixels in a millimetre. */
const PAGE = [111, 154], MM = 16;
/** The photo inside its border, and where the border's outer edge is on the trimmed card. */
export const FRAME = [39, 53];
const LINE = 0.8, EDGE = { x: 31.5, y: 43, w: FRAME[0] + 2 * LINE, h: FRAME[1] + 2 * LINE };

/** Everything here is in millimetres of the trimmed card, so the bleed is below 0. */
const svg = (body, attributes = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 111 154" ${attributes}>${body}</svg>`;
const star = (x, y, r, fill) => `<path fill="${fill}" transform="translate(${x} ${y}) scale(${r})" d="M0-1C.1-.22.22-.1 1 0 .22.1.1.22 0 1-.1.22-.22.1-1 0-.22-.1-.1-.22 0-1Z"/>`;

/** The dark half of a side as one picture: big faint circles, Byte in front of them, and shade where the words go. */
async function scene(browser, side, circles, shade) {
  const file = join(here, `byte-${side}.png`), [w, h] = PAGE.map((n) => n * MM);
  if (!existsSync(file)) await drawByte(browser, side, file, {}, { page: PAGE, mm: MM });
  const layer = (body) => Buffer.from(svg(body, `width="${w}" height="${h}"`));
  const base = await sharp(layer(`<rect x="-3" y="-3" width="111" height="154" fill="#060606"/>${circles}`))
    .composite([{ input: file }, { input: layer(shade) }]).removeAlpha().raw().toBuffer();
  // A trace of grain, or the slow fades would print in steps.
  let seed = 7;
  for (let i = 0; i < base.length; i += 3) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const grain = ((seed >> 16) % 5) - 2;
    for (let c = 0; c < 3; c++) base[i + c] = Math.max(0, Math.min(255, base[i + c] + grain));
  }
  return uri("image/jpeg", await sharp(base, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 93, chromaSubsampling: "4:4:4" }).toBuffer());
}

const fade = (id, from, to, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}">${stops.map(([at, color, opacity = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`).join("")}</linearGradient>`;

const frontCircles = `<defs>${fade("a", [40, 10], [90, 90], [[0, "#fff", 0.075], [1, "#fff", 0.01]])}${fade("b", [60, 20], [100, 90], [[0, "#fff", 0.09], [1, "#fff", 0.015]])}</defs>
  <circle cx="108" cy="78" r="68" fill="url(#a)"/><circle cx="108" cy="78" r="47" fill="url(#b)"/><circle cx="42" cy="82" r="56" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width=".18"/>`;
const frontShade = `<defs>${fade("s", [70, 100], [108, 124], [[0, "#fff", 0], [1, "#fff", 0.2]])}${fade("c", [0, 84], [0, 118], [[0, "#060606", 0], [1, "#060606", 0.7]])}<filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter><filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".9"/></filter></defs>
  <rect x="-3" y="80" width="111" height="71" fill="url(#c)"/><path d="M61 107C74 95 92 97 101 110 105 115.5 107 119 108 122V151H61Z" fill="url(#s)"/>
  <rect x="${EDGE.x}" y="${EDGE.y + 1.5}" width="${EDGE.w}" height="${EDGE.h}" rx="5" fill="#000" fill-opacity=".85" filter="url(#f)"/>
  <rect x="${EDGE.x}" y="${EDGE.y}" width="${EDGE.w}" height="${EDGE.h}" rx="5" fill="#fff" fill-opacity=".5" filter="url(#g)"/>`;
const backCircles = `<defs>${fade("a", [50, 10], [100, 100], [[0, "#fff", 0.09], [1, "#fff", 0.015]])}</defs><circle cx="104" cy="58" r="50" fill="url(#a)"/><circle cx="20" cy="70" r="62" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width=".18"/>`;
const backShade = `<defs>${fade("c", [0, 94], [0, 122], [[0, "#060606", 0], [1, "#060606", 0.86]])}</defs><rect x="-3" y="90" width="111" height="61" fill="url(#c)"/>`;

/** The light panel on the front, with soft waves in its corner. */
const wave = svg(`<defs>${fade("p", [0, 100], [70, 151], [[0, "#fff"], [1, "#f2f2f2"]])}${fade("q", [64, 151], [100, 116], [[0, "#fff", 0], [0.45, "#d2d2d2", 0.75], [1, "#c2c2c2"]])}${fade("r", [70, 151], [104, 128], [[0, "#fff", 0.2], [1, "#fff", 0.95]])}</defs>
  <path d="M-3 96C2 101 4 106.5 13 106.5H67C84 106.5 84 121.5 108 121.5V151H-3Z" fill="url(#p)"/>
  <path d="M108 121.5V151H58C76 143 74 121.2 96 120.7 100 121.3 103 121.5 108 121.5Z" fill="url(#q)"/>
  <path d="M108 129C90 129 86 143 70 151H108Z" fill="url(#r)"/>
  <path d="M61 107C74 95 92 97 101 110 105 115.5 107 119 108 122" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".18"/>
  ${star(96.5, 139.5, 3.6, "#0a0a0a")}`, 'class="layer"');
const foot = svg(`<path d="M-3 131.5H82C93 131.5 95 120.5 108 117.5V151H-3Z" fill="#f4f4f4"/>`, 'class="layer"');
const orbit = svg(`<defs>${fade("o", [6, 84], [48, 44], [[0, "#fff", 0.95], [0.3, "#fff", 0.4], [0.5, "#fff", 0.14], [0.75, "#fff", 0.35], [1, "#fff", 0.85]])}</defs><ellipse cx="27.5" cy="62" rx="26" ry="13" transform="rotate(-42 27.5 62)" fill="none" stroke="url(#o)" stroke-width=".22"/>${star(44.2, 44.3, 2.5, "#fff")}`, 'class="layer"');

/** A QR code as one shape, with its quiet border. */
function code(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code"><path d="${d}" fill="#050505" shape-rendering="crispEdges"/></svg>`;
}

const icon = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const ICONS = {
  globe: icon(`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>`),
  mail: icon(`<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3.5 7l8.5 6.5L20.5 7"/>`),
  instagram: icon(`<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>`),
  linkedin: `<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M5 2.5h14A2.5 2.5 0 0 1 21.5 5v14a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 19V5A2.5 2.5 0 0 1 5 2.5ZM6 10v8h2.6v-8ZM7.3 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM10.5 10v8h2.6v-4.3c0-1 .5-1.7 1.4-1.7s1.3.7 1.3 1.7V18h2.6v-4.8c0-2.2-1.2-3.4-2.9-3.4-1.1 0-1.9.5-2.4 1.2V10Z"/></svg>`,
};

// ---------------------------------------------------------------- the card

const css = `
.art,.layer{left:-3mm;top:-3mm;width:111mm;height:154mm}
.byte .brand{top:12mm;font-size:7.4pt}
.byte .vit{top:12.2mm;height:9mm}
.bar{width:.2mm;background:#ffffff8c}
.byte .word{top:43mm;left:7mm;width:14mm;height:56mm;transform:none;font-size:0;padding:0}
.byte .word span{position:absolute;left:0;top:56mm;width:56mm;height:14mm;transform-origin:0 0;transform:rotate(-90deg);font-family:Mona;font-stretch:100%;font-weight:640;letter-spacing:-.015em;font-size:41pt;line-height:14mm;text-align:center;white-space:nowrap}
.edge{left:${EDGE.x}mm;top:${EDGE.y}mm;width:${EDGE.w}mm;height:${EDGE.h}mm;border-radius:5mm;background:linear-gradient(160deg,#fff,#bababa 55%,#f4f4f4)}
.byte .photo{position:absolute;left:${LINE}mm;top:${LINE}mm;width:${FRAME[0]}mm;height:${FRAME[1]}mm;border-radius:4.2mm;background:linear-gradient(#ababab,#e6e6e6)}
.byte .panel{top:106.5mm;background:none}
.byte .panel h1{top:8mm;height:12mm;font-family:Mona;font-stretch:100%;font-weight:660;letter-spacing:-.02em;font-size:29pt}
.byte .panel .long{top:5.6mm;height:16mm;font-size:21pt;line-height:1.04}
.byte .panel .role{top:21.2mm;font-weight:450;font-size:12.4pt;color:#3a3a3a}
.byte .panel .long+.role{top:23.6mm}
/* With a register number under a line, everything above it moves up. */
.byte .more h1{top:3.8mm}
.byte .more .role{top:16mm}
.byte .more .long{top:2.4mm}
.byte .more .long+.role{top:19mm}
.byte .rule{top:26.6mm;right:34mm;height:.25mm;background:linear-gradient(90deg,#050505 60%,#05050500)}
.byte .number{top:30.2mm;font-size:10.4pt;line-height:1.2}
.byte .number b{font-weight:680;margin-left:2.2mm}
.byte .dscs{left:8mm;top:14.2mm;width:35mm}
.caps{font-size:6.5pt;line-height:1.5;letter-spacing:.2em;text-transform:uppercase;white-space:nowrap}
.sign{left:15.6mm;top:44mm;height:36mm}
.say{left:8mm;top:88mm;font-size:6.6pt;line-height:1.8;letter-spacing:.15em}
.code{left:8mm;top:104mm;width:23mm;height:23mm;border-radius:2mm;background:#fff}
.code .qr{display:block;width:100%;height:100%}
.join{left:45mm;top:108.6mm;font-size:8.4pt;line-height:1.4;color:#e9e9e9}
.join b{display:block;margin-bottom:1.2mm;font-size:9pt;font-weight:680;color:#fff}
.contact{left:8mm;right:8mm;top:137mm;height:5mm;display:flex;align-items:center;justify-content:space-between;color:#0a0a0a;font-size:6.9pt;line-height:1;white-space:nowrap}
.contact span{display:flex;align-items:center;gap:1.3mm}
.contact svg{width:3.7mm;height:3.7mm}
.contact i{width:.2mm;height:5mm;background:#0a0a0a80}
`;

/** Everything members.mjs needs to put the card together. */
export async function design(browser, { email, vit, safe }) {
  const front = await scene(browser, "beside", frontCircles, frontShade), back = await scene(browser, "thumb", backCircles, backShade);
  const contact = [website ? ["globe", website] : ["mail", email], ["instagram", instagram], ["linkedin", linkedin]].filter(([, text]) => text).map(([kind, text]) => `<span>${ICONS[kind]}${text}</span>`).join("<i></i>");
  const bar = (x, y, h) => `<div class="bar" style="left:${x}mm;top:${y}mm;height:${h}mm"></div>`, logo = `<img class="vit" src="${vit}" alt="VIT Chennai">`;
  const robot = uri("image/png", readFileSync(join(here, "../brochure/assets/wave.png")));
  /** A long name takes two lines, broken where they come out most even. */
  const title = (name) => {
    const words = name.split(/\s+/), cut = (i) => [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (name.length < 18 || words.length < 2) return `<h1><b style="font-weight:inherit">${safe(name)}</b></h1>`;
    const lines = words.slice(1).map((_, i) => cut(i + 1)).sort((a, b) => Math.max(...a.map((t) => t.length)) - Math.max(...b.map((t) => t.length)))[0];
    return `<h1 class="long"><b style="font-weight:inherit">${lines.map(safe).join("<br>")}</b></h1>`;
  };
  return {
    css,
    /** The longest a name may be before it gets smaller, in mm. */
    widest: 72,
    front: (picture, panel) => `<section class="side byte"><div class="card">
  <img class="art" src="${front}" alt="Byte, the DSCS mascot">
  <div class="brand">${markSvg()}<div>Department Society<br>of Cyber Security</div></div>${bar(62.5, 11.6, 10)}${logo}
  ${svg(star(28.5, 36.5, 3.1, "#fff"), 'class="layer"')}
  <div class="word"><span>Member</span></div>
  <div class="edge"><div class="photo">${picture}</div></div>
  ${wave}
  ${panel}
</div></section>`,
    /** The name and the role are printed. A register number goes under them for whoever has one in the list. */
    filled: ({ name, role, register_no }) => `<div class="panel${register_no ? " more" : ""}">${title(name)}<p class="role">${safe(role)}</p>
  ${register_no ? `<div class="rule"></div><p class="number"><span>Register no.</span> <b>${safe(register_no)}</b></p>` : ""}</div>`,
    /** Nothing is written by hand on this card: the blank one is for adding names and photos in another program. */
    blank: "",
    paste: "",
    round: 5,
    back: `<section class="side byte"><div class="card">
  <img class="art" src="${back}" alt="Byte, the DSCS mascot, with his thumb up">
  <div class="dscs">${wordSvg()}</div><div class="caps" style="left:8mm;top:23.6mm">Department Society<br>of Cyber Security</div>${bar(65, 13.4, 10)}${logo.replace('class="vit"', 'class="vit" style="top:14mm"')}
  ${svg(star(48.6, 17.2, 2.3, "#ababab"), 'class="layer"')}
  ${orbit}${markSvg({ attributes: 'class="sign"' })}
  <div class="caps say">${saying.join("<br>")}</div>
  <div class="code">${code(website ? `https://${website}` : `mailto:${email}`)}</div>${bar(39, 105, 21)}
  <div class="join"><b>DSCS-MEMBER</b>Be a part of the<br>cyber community.</div>
  ${foot}<div class="contact">${contact}</div>
</div></section>`,
    /** Byte's own photo stands in for a member's on the sample. */
    sample: `<img src="${robot}" alt="Sample photo" style="left:-7.5mm;top:5.5mm;width:63mm">`,
  };
}
