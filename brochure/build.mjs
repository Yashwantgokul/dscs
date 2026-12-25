/**
 * Builds the sponsorship brochure as a PDF, once per palette:
 *
 *   node brochure/build.mjs
 *
 * Edit the content below, then run it again. Uses the Chrome already on this machine.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { MARK_VIEWBOX, fingerprint, toPath } from "../src/lib/mark.ts";

// ---------------------------------------------------------------- content

/** Who sponsors should write to. */
const contact = {
  people: [
    { name: "Vardaa Maheshwari", phone: "82602 52992" },
    { name: "Yashwant Gokul P", phone: "82480 59760" },
  ],
  email: "dscs.vitc@gmail.com",
};

/** Highest tier first. `depth` is how many of the benefits below it includes, counted from the top. */
const tiers = [
  { name: "Diamond", price: "Above ₹30K", depth: 14, rings: 10 },
  { name: "Gold", price: "₹20K to ₹30K", depth: 11, rings: 7 },
  { name: "Silver", price: "₹15K to ₹20K", depth: 7, rings: 5 },
  { name: "Bronze", price: "Up to ₹15K", depth: 6, rings: 3 },
];
const benefits = [
  "Offer internships",
  "Instagram story mention",
  "Vote of thanks",
  "Logo on posters",
  "Logo on banners",
  "Logo on certificates",
  "Social media grid post",
  "Promotion through screening",
  "Seminar or webinar",
  "Logo on the website",
  "Promotion of your event",
  "Stall at the event",
  "Named as event partner",
  "Post-event mail",
];
const pillars = [
  ["Academic foundation", "Cybersecurity learning that follows the curriculum, each layer resting on the one before it."],
  ["Faculty partnership", "Mentorship and academic guidance, with faculty and students working on the same problems."],
  ["Build and defend", "Secure software development. Members learn to write the system and to protect it."],
  ["Programme focused", "Learning across academic years, so there is a next step whichever year you are in."],
  ["Continuity", "Leadership and knowledge are handed over, so each committee starts where the last one finished."],
  ["Measurable outcomes", "Projects, research and achievements that can be pointed to, not just hours attended."],
];

const commitments = [
  ["Practical learning", "Learning through building, testing and solving."],
  ["Ethical security", "Promoting responsible research and disclosure."],
  ["Collaboration", "Encouraging peer learning and <span style='white-space:nowrap'>cross-batch</span> participation."],
  ["Industry connection", "Bridging student learning with professional perspectives."],
];

// ---------------------------------------------------------------- palettes

const palettes = {
  // Taken from the "Sponsorship tiers" page of the earlier hackathon PDF.
  indigo: {
    night: "#07051f", deep: "#2a1c7c", accent: "#6252c6", onAccent: "#ffffff", ink: "#120d3d",
    paper: "#ffffff", shade: "#e4e1f6", soft: "#554f80", pale: "#c3bdec", trace: "#8f82e6", wire: "#6252c6", tick: "#2b2a7c",
    tones: [[7, 5, 31], [70, 56, 160], [246, 244, 255]],
  },
  // The DSCS website.
  black: {
    night: "#050505", deep: "#1c1c1c", accent: "#ffffff", onAccent: "#050505", ink: "#050505",
    paper: "#ffffff", shade: "#dcdcdc", soft: "#595959", pale: "#bdbdbd", trace: "#8c8c8c", wire: "#050505", tick: "#050505",
    tones: [[5, 5, 5], [118, 118, 118], [255, 255, 255]],
  },
};

// ---------------------------------------------------------------- pictures

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const uri = (type, data) => `data:${type};base64,${data.toString("base64")}`;
const font = (name) => uri("font/woff2", readFileSync(join(here, "assets", `${name}.woff2`)));

/** Recolours a greyscale render along the palette, and fades the chosen edges (as fractions of the size; `clear` is left empty at the bottom). */
async function tint(file, { tones }, { crop, width, fade = {} } = {}) {
  let image = sharp(file).ensureAlpha();
  if (crop) image = image.extract(crop);
  if (width) image = image.resize({ width, kernel: "lanczos3" });
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const ease = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  const light = (i) => (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const v = light(i);
      const [a, b, t] = v < 0.5 ? [tones[0], tones[1], v * 2] : [tones[1], tones[2], v * 2 - 1];
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(a[c] + (b[c] - a[c]) * t);
      let keep = 1;
      if (fade.left) keep *= ease(x / w / fade.left);
      if (fade.right) keep *= ease((1 - x / w) / fade.right);
      if (fade.top) keep *= ease(y / h / fade.top);
      if (fade.bottom) keep *= ease((1 - y / h - (fade.clear ?? 0)) / fade.bottom);
      data[i + 3] = Math.round(data[i + 3] * keep);
    }
  }
  return uri("image/png", await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer());
}

function print({ rings = 10, stroke = 0.042, box = MARK_VIEWBOX, cls = "", small = false } = {}) {
  const ridges = small ? fingerprint({ rings: 4, inner: 0.16, spacing: 0.215, breaks: false }) : fingerprint({ rings });
  const line = small ? 0.095 : stroke;
  return `<svg class="${cls}" viewBox="${box}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" aria-hidden="true">${ridges
    .map((r) => {
      const [x, y] = r.points.at(-1);
      return `<path d="${toPath(r.points, 90)}"/>${r.pad ? `<circle cx="${x.toFixed(3)}" cy="${(-y).toFixed(3)}" r="${line * 1.05}" fill="currentColor" stroke="none"/>` : ""}`;
    })
    .join("")}</svg>`;
}

/** Rings spreading from the fist bump, fading from one strength to another. Units are mm. */
function ripples(cx, cy, first, gap, count, [strong, faint]) {
  let out = "";
  for (let k = 0; k < count; k++) {
    const r = first + gap * k;
    const at = (a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    const pieces = 3 + (k % 3);
    for (let i = 0; i < pieces; i++) {
      const start = k * 1.9 + (i * 2 * Math.PI) / pieces;
      const sweep = (2 * Math.PI) / pieces - 0.1 - 0.16 * ((k * 0.37 + i * 0.61) % 1);
      out += `<path d="M${at(start)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(start + sweep)}" opacity="${(strong + ((faint - strong) * k) / (count - 1)).toFixed(3)}"/>`;
    }
  }
  return `<svg class="ripples" viewBox="0 0 210 297" fill="none" stroke="currentColor" stroke-width="0.9" stroke-linecap="round" aria-hidden="true">${out}</svg>`;
}

// ---------------------------------------------------------------- pages

const css = (p) => `
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot")})}
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${font("hubot-ext")});unicode-range:U+20A0-20AB,U+20AD-20C4}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${font("mona-ext")});unicode-range:U+20A0-20AB,U+20AD-20C4}
@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 11pt/1.5 Mona,sans-serif;color:${p.ink}}
.page{position:relative;width:210mm;height:297mm;overflow:hidden;break-after:page;padding:18mm}
.page:last-child{break-after:auto}
.dark{background:${p.night};color:#fff}
.light{background:${p.paper}}
.soft{color:${p.soft}}.dark .soft{color:${p.pale}}
h1,h2,h3,.wide{font-family:Hubot,sans-serif;font-stretch:125%;font-weight:680;letter-spacing:-.035em;line-height:1}
h2{font-size:35pt;text-wrap:balance}
h3{font-size:14pt;letter-spacing:-.02em;line-height:1.2}
.lead{font-size:13.5pt;line-height:1.45;text-wrap:pretty}
.abs{position:absolute}

.cover{background:linear-gradient(${p.night} 58%,${p.deep} 125%)}
.cover .ripples{position:absolute;inset:0;width:210mm;height:297mm;color:${p.pale}}
.cover .bump{position:absolute;left:-5mm;top:44.7mm;width:220mm}
.cover .vit{position:absolute;right:18mm;top:17mm;height:17mm}
.brand{position:relative;display:flex;align-items:center;gap:4.5mm;font-size:11pt;line-height:1.3}
.brand svg{height:15mm}
.cover h1{position:absolute;left:17mm;bottom:45mm;font-size:75pt;line-height:.92}
.cover .foot{position:absolute;left:18mm;width:122mm;text-wrap:balance;bottom:18mm;font-size:13.5pt;line-height:1.4}

.about .seal{position:absolute;right:11.7mm;top:66mm;height:60mm;color:${p.wire}}
.about .label{position:relative;font-size:14pt;font-weight:600;line-height:1}
.about .purpose{color:${p.wire}}
.about h2{position:relative;font-size:40.2pt;line-height:1;margin:6mm 0 0 -.6mm;white-space:nowrap}
.about .why{position:relative;margin-top:11mm;width:114mm;font-size:16pt;line-height:1.48;text-wrap:pretty}
.about .pair{position:absolute;left:18mm;right:18mm;top:131mm;display:grid;grid-template-columns:1fr 1fr;gap:10mm}
.about .pair>div{border-top:.6mm solid ${p.ink};padding-top:7mm}
.about .pair h3{font-size:36pt;letter-spacing:-.04em;line-height:1;margin-left:-.5mm}
.about .word{display:flex;justify-content:space-between;align-items:baseline;margin:5mm 0 3.5mm;line-height:1.2}
.about .word b{font-size:13pt;font-weight:600;color:${p.wire}}
.about .word span{font-size:11pt;color:${p.soft}}
.about .pair p:last-child{font-size:15pt;font-weight:500;line-height:1.4;text-wrap:pretty}
.about .base{position:absolute;left:0;right:0;top:214mm;bottom:0;padding:15mm 18mm 0;background:linear-gradient(100deg,${p.night},${p.deep} 160%);color:#fff}
.about .base h3{font-size:22pt;letter-spacing:-.035em;line-height:1}
.about .base dl{margin-top:11mm;display:grid;grid-template-columns:repeat(4,1fr);gap:5mm}
.about .base dt{font-size:11.3pt;font-weight:600;line-height:1.25;white-space:nowrap}
.about .base dd{margin-top:2mm;font-size:10.6pt;line-height:1.45;color:${p.pale};text-wrap:pretty}

.backing{background:linear-gradient(${p.night} 45%,${p.deep} 130%)}
.backing img{position:absolute;left:0;top:0;width:210mm}
.backing h2{position:absolute;left:18mm;top:159mm;white-space:nowrap;font-size:33pt}
.backing dl{position:absolute;left:18mm;right:18mm;bottom:18mm;display:grid;grid-template-columns:1fr 1fr;gap:9mm 12mm}
.backing dd{margin-top:1.5mm;color:${p.pale};text-wrap:pretty}

.ladder h2+p{margin-top:5mm;width:125mm}
.ladder .steps{position:absolute;left:18mm;right:18mm;bottom:14mm}
.step{display:grid;grid-template-columns:58mm 50mm 1fr;align-items:center}
.step svg{display:block;justify-self:center}
.step .name{font-size:23pt}
.step .price{font-size:12pt;margin-top:2mm}
.step ul{list-style:none;line-height:1.5}
.step b{font-weight:600}

.tiers{background:linear-gradient(${p.night},${p.deep} 52%,${p.night})}
.tiers .lead{margin-top:5mm}
.tiers table{position:absolute;left:18mm;right:18mm;bottom:16mm;width:174mm;border-collapse:separate;border-spacing:0;table-layout:fixed}
.tiers col.what{width:62mm}
.tiers thead th{padding:0 1mm;font-weight:400;height:20mm}
.tiers thead div{height:20mm;border-radius:2mm;background:${p.accent};color:${p.onAccent};display:flex;flex-direction:column;justify-content:center;align-items:center}
.tiers thead .wide{font-size:11.6pt;letter-spacing:-.02em}
.tiers thead small{font-size:8.6pt;margin-top:1.4mm;white-space:nowrap}
.tiers tbody th{text-align:left;font-weight:500;font-size:11.5pt;height:13.6mm;border-bottom:.2mm solid ${p.trace}55}
.tiers tbody td{padding:0;height:13.6mm;border-bottom:.2mm solid ${p.trace}55}
.tiers tbody tr:last-child>*{border-bottom:0}
.tiers td svg{display:block;width:28mm;height:13.6mm;margin:auto}

.talk{background:radial-gradient(95% 70% at 72% 40%,${p.paper} 0%,${p.shade}66 50%,${p.shade} 100%)}
.talk .wave{position:absolute;right:5mm;top:58mm;width:122mm}
.talk h2{font-size:54pt}
.talk .send{position:absolute;left:18mm;top:66mm;width:66mm}
.talk .send ul{list-style:none;margin-top:4mm;display:grid;gap:3.5mm}
.talk .who{position:absolute;left:18mm;right:18mm;bottom:18mm;display:grid;grid-template-columns:1fr 1fr;gap:14mm;align-items:start}
.talk .row{display:flex;justify-content:space-between;align-items:end;height:10.5mm;border-bottom:.3mm solid ${p.ink};padding-bottom:1.6mm;line-height:1.2;color:inherit;text-decoration:none}
.talk .row span:last-child{font-weight:600}
`;

function cell(row, tier) {
  if (row >= tier.depth) return `<td></td>`;
  const last = row === tier.depth - 1;
  // One line runs down from the tier's name and stops at the last thing it includes.
  return (p) => `<td><svg viewBox="0 0 28 13.6" role="img" aria-label="Included"><path d="M14 -.2V${last ? 6.8 : 13.8}" stroke="${p.trace}" stroke-width=".8"/><circle cx="14" cy="6.8" r="3.3" fill="#fff"/><path d="M12.5 6.9l1.1 1.1 2-2.3" fill="none" stroke="${p.tick}" stroke-width=".75" stroke-linecap="round" stroke-linejoin="round"/></svg></td>`;
}
const draw = (c, p) => (typeof c === "string" ? c : c(p));

async function html(p) {
  const film = (name) => join(root, "public/film", `${name}.webp`);
  const [bump, together, wave] = await Promise.all([
    tint(join(here, "assets/bump.png"), p, { fade: { bottom: 0.3, clear: 0.16 } }),
    tint(film("together"), p, { crop: { left: 0, top: 0, width: 950, height: 720 }, width: 2000, fade: { bottom: 0.2 } }),
    tint(join(here, "assets/wave.png"), p),
  ]);
  const vit = uri("image/png", readFileSync(join(here, "assets/vit-chennai.png")));
  const ladder = [...tiers].reverse();
  const row = (label, value, href) => `<a class="row" href="${href}"><span>${label}</span><span>${value}</span></a>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSCS sponsorship brochure</title><style>${css(p)}</style></head><body>

<section class="page dark cover">
  ${ripples(105, 142.5, 49.5, 7.2, 9, [0.6, 0.08])}
  <img class="bump" src="${bump}" alt="Two robots in DSCS hoodies bumping fists">
  ${ripples(105, 142.5, 15, 5.7, 6, [0.95, 0.6])}
  <div class="brand">${print({ small: true })}<div>Department Society<br>of Cyber Security</div></div>
  <img class="vit" src="${vit}" alt="VIT Chennai">
  <h1>Sponsor<br>DSCS</h1>
  <p class="foot">Sponsorship brochure for a community of thinkers, builders and defenders shaping a more secure digital world.</p>
</section>

<section class="page light about">
  ${print({ cls: "seal", stroke: 0.04 })}
  <p class="label purpose">Our purpose</p>
  <h2>Beyond the classroom.<br>Into the real world.</h2>
  <p class="why">To create an environment where students can explore cybersecurity, develop practical skills, collaborate on meaningful challenges and grow into responsible security professionals.</p>
  <div class="pair">
    <div><h3>Vision</h3><p class="word"><b>Recognise.</b><span>Where we want to go</span></p><p>To make cybersecurity a recognised, actively practised and respected discipline within the campus.</p></div>
    <div><h3>Mission</h3><p class="word"><b>Empower.</b><span>How we get there</span></p><p>To bridge academic theory and <span style="white-space:nowrap">real-world</span> readiness through <span style="white-space:nowrap">hands-on</span> practice, mentorship and ethical security initiatives.</p></div>
  </div>
  <div class="base"><h3>Our commitment</h3><dl>${commitments.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("")}</dl></div>
</section>

<section class="page dark backing">
  <img src="${together}" alt="Two robots in DSCS hoodies working at one laptop">
  <h2>What you would be backing</h2>
  <dl>${pillars.map(([t, d]) => `<div><dt><h3>${t}</h3></dt><dd>${d}</dd></div>`).join("")}</dl>
</section>

<section class="page light ladder">
  <h2>Four ways to sponsor</h2>
  <p class="lead soft">Each tier includes everything in the one before it, and leaves a bigger print.</p>
  <div class="steps">${ladder
    .map((t, i) => {
      const below = ladder[i - 1];
      const w = [29, 35, 42, 52][i];
      return `<div class="step" style="height:${[44, 50, 59, 70][i]}mm">${print({ rings: t.rings, stroke: 0.036, box: MARK_VIEWBOX, cls: "p" }).replace("<svg", `<svg style="height:${w * 1.22}mm"`)}
      <div><p class="wide name">${t.name}</p><p class="soft price">${t.price}</p></div>
      <div>${below ? `<b>Everything in ${below.name}, and</b>` : ""}<ul>${benefits.slice(below?.depth ?? 0, t.depth).map((b) => `<li>${b}</li>`).join("")}</ul></div></div>`;
    })
    .join("")}</div>
</section>

<section class="page dark tiers">
  <h2>Sponsorship tiers</h2>
  <p class="lead soft">Follow a line down from a tier. It ends at the last thing that tier includes.</p>
  <table><colgroup><col class="what"><col><col><col><col></colgroup>
  <thead><tr><td></td>${tiers.map((t) => `<th scope="col"><div><span class="wide">${t.name}</span><small>${t.price}</small></div></th>`).join("")}</tr></thead>
  <tbody>${benefits.map((b, i) => `<tr><th scope="row">${b}</th>${tiers.map((t) => draw(cell(i, t), p)).join("")}</tr>`).join("")}</tbody></table>
</section>

<section class="page light talk">
  <h2>Work with us.</h2>
  <img class="wave" src="${wave}" alt="A robot in a DSCS hoodie, waving">
  <div class="send"><h3>To get started, tell us</h3><ul>
    <li>Which tier suits you</li><li>Where we can get your logo</li><li>Any internship, seminar or event you want our students to hear about</li></ul></div>
  <div class="who">
    <div><h3>DSCS, VIT Chennai</h3><p class="soft" style="margin-top:2mm">School of Computer Science and Engineering, Vellore Institute of Technology, Vandalur-Kelambakkam Road, Chennai, Tamil Nadu 600127</p></div>
    <div><h3>Student coordinators</h3>${contact.people.map((c) => row(c.name, c.phone, `tel:+91${c.phone.replace(/\D/g, "")}`)).join("")}${row("Email", contact.email, `mailto:${contact.email}`)}</div>
  </div>
</section>
</body></html>`;
}

const browser = await puppeteer.launch({ channel: "chrome", headless: true });
await Promise.all(Object.entries(palettes).map(async ([name, palette]) => {
  const page = await browser.newPage();
  await page.setContent(await html(palette), { waitUntil: "load", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  const file = join(here, `DSCS-sponsorship-brochure-${name}.pdf`);
  writeFileSync(file, await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, timeout: 120000 }));
  console.log(file);
}));
await browser.close();
