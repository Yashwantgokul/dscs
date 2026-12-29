/**
 * Builds the DSCS intro: a ~12 second logo reveal that ends on the website, as an MP4.
 *
 *   node intro/build.mjs            wide, 1920 x 1080
 *   node intro/build.mjs --still 630   one frame (frame number) as a PNG, to check a moment
 *
 * The fingerprint and the DSCS wordmark are drawn from src/lib/mark.ts; the picture is animated
 * here, frame by frame, and the music is in music.py (needs Python with numpy and scipy). Every
 * element is a pure function of the frame, so the picture and the soundtrack stay locked together.
 * Uses the Chrome already on this machine, and the brochure's fonts. Working files go in intro/build.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import puppeteer from "puppeteer-core";
import { LETTERS, PAD, STROKE, MARK_VIEWBOX, fingerprint, toPath, wordBox } from "../src/lib/mark.ts";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), work = join(here, "build");
const W = 1920, H = 1080, FPS = 60, SECONDS = 12, FRAMES = FPS * SECONDS;
const URL = "dscs.live";
const still = process.argv[2] === "--still" ? Number(process.argv[3]) : null;
mkdirSync(work, { recursive: true });

const run = (command, args) => {
  const { status, stderr } = spawnSync(command, args, { encoding: "utf8" });
  if (status) throw new Error(`${command} failed\n${stderr}`);
};

// ---------------------------------------------------------------- the logo, as data

// Reveal the ridges bottom to top, so the print rises. Order by how high each line reaches.
const marks = fingerprint();
const order = marks.map((_, i) => i).sort((a, b) => Math.max(...marks[a].points.map((p) => p[1])) - Math.max(...marks[b].points.map((p) => p[1])));
const ridgePaths = order.map((idx) => `<path class="rg" pathLength="1" d="${toPath(marks[idx].points, 240)}"/>`).join("");
const padDots = order.map((idx, i) => {
  if (!marks[idx].pad) return "";
  const [x, y] = marks[idx].points[marks[idx].points.length - 1];
  return `<circle class="pad" data-at="${(2.0 + i * 0.4 + 0.85).toFixed(3)}" cx="${x.toFixed(4)}" cy="${(-y).toFixed(4)}" r="${(PAD * STROKE).toFixed(4)}"/>`;
}).join("");
const letters = LETTERS.map((d, i) => `<path class="lt" pathLength="1" transform="translate(${58 * i} 0)" d="${d}"/>`).join("");

/** Broken rings spreading from the centre, faint, as atmosphere. Centred on the mark at (960, 360). */
function ripples(cx, cy) {
  let out = "";
  for (let k = 0; k < 12; k++) {
    const r = 150 + 46 * k;
    const at = (a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    const pieces = 3 + (k % 3);
    for (let i = 0; i < pieces; i++) {
      const s = k * 1.9 + (i * 2 * Math.PI) / pieces;
      const sweep = (2 * Math.PI) / pieces - 0.12 - 0.16 * ((k * 0.37 + i * 0.61) % 1);
      out += `<path d="M${at(s)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(s + sweep)}" opacity="${(0.12 * (1 - k / 11)).toFixed(3)}"/>`;
    }
  }
  return out;
}

// ---------------------------------------------------------------- the page

const uri = (type, name) => `data:${type};base64,${readFileSync(join(root, "brochure/assets", name)).toString("base64")}`;
const MARK_CY = 360, WORD_CY = 648;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Hubot;font-weight:200 900;font-stretch:75% 125%;src:url(${uri("font/woff2", "hubot.woff2")})}
@font-face{font-family:Mona;font-weight:200 900;src:url(${uri("font/woff2", "mona.woff2")})}
*{margin:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
#stage{position:relative;width:${W}px;height:${H}px;background:radial-gradient(120% 100% at 50% 32%,#161616 0%,#0a0a0a 52%,#050505 100%)}
.mid{position:absolute;left:50%;transform:translateX(-50%)}
#rip{position:absolute;inset:0;color:#fff}
#core{position:absolute;left:960px;top:${MARK_CY}px;width:760px;height:760px;transform:translate(-50%,-50%);background:radial-gradient(circle,rgba(255,255,255,.2) 0%,rgba(255,255,255,.06) 32%,rgba(255,255,255,0) 60%);opacity:0}
#mark{position:absolute;left:960px;top:${MARK_CY}px;height:380px;transform:translate(-50%,-50%);color:#fff;overflow:visible}
#mark path{fill:none;stroke:#fff;stroke-width:${STROKE.toFixed(4)};stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:0}
#mark circle{fill:#fff;stroke:none;opacity:0;transform-box:fill-box;transform-origin:center}
#word{top:${WORD_CY}px;height:74px;overflow:visible;opacity:0}
#word path{fill:none;stroke:#fff;stroke-width:6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:1}
#tag{top:734px;font:600 25px/1 Mona,sans-serif;letter-spacing:.015em;color:#cfcfcf;white-space:nowrap;opacity:0}
#tag .dot{color:#6f6f6f;margin:0 14px}
#url{top:800px;font-family:Hubot,sans-serif;font-weight:720;font-stretch:125%;letter-spacing:-.02em;font-size:88px;color:#fff;opacity:0}
#rule{top:910px;width:300px;height:2px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);opacity:0;transform:translateX(-50%) scaleX(0)}
</style></head><body>
<div id="stage">
  <svg id="rip" viewBox="0 0 ${W} ${H}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" style="opacity:0">
    ${ripples(960, MARK_CY)}
    <circle id="sw0" cx="960" cy="${MARK_CY}" fill="none" stroke="#fff"/>
    <circle id="sw1" cx="960" cy="${MARK_CY}" fill="none" stroke="#fff"/>
    <circle id="sw2" cx="960" cy="${MARK_CY}" fill="none" stroke="#fff"/>
  </svg>
  <div id="core"></div>
  <svg id="mark" class="" viewBox="${MARK_VIEWBOX}">${ridgePaths}${padDots}</svg>
  <svg id="word" class="mid" viewBox="${wordBox(58, 6)}">${letters}</svg>
  <div id="tag" class="mid">Department Society of Cyber Security<span class="dot">&middot;</span>VIT Chennai</div>
  <div id="url" class="mid">${URL}</div>
  <div id="rule" class="mid"></div>
</div>
<script>
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-Math.pow(1-clamp(x),3);
const easeIO=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
const lerp=(a,b,t)=>a+(b-a)*t;
const spike=(t,c,w)=>Math.exp(-Math.pow((t-c)/w,2));
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const rgs=$$('#mark path'), pads=$$('#mark circle'), lts=$$('#word path');
const mark=$('#mark'), core=$('#core'), rip=$('#rip'), word=$('#word'), tag=$('#tag'), url=$('#url'), rule=$('#rule');
const sw=[0,1,2].map(i=>$('#sw'+i)), swT=[2.0,7.0,10.3];

window.frame=function(n){
  const t=n/60;
  // Atmosphere: a core glow and the ripple field, pulsing at each impact.
  const breathe=0.5+0.5*Math.sin(t*1.6);
  core.style.opacity = (clamp((t-0.5)/1.5)*lerp(0.5,0.85,breathe)*(t<7?1:0.5) + 0.7*spike(t,2,0.5) + 0.6*spike(t,7,0.4) + 0.7*spike(t,10.3,0.5)).toFixed(3);
  rip.style.opacity = clamp((t-0.4)/1.4, 0, 0.9).toFixed(3);
  sw.forEach((c,i)=>{ const pr=clamp((t-swT[i])/1.3); const on=pr>0&&pr<1;
    c.setAttribute('r', lerp(40,620,ease(pr)).toFixed(1));
    c.setAttribute('stroke-width', lerp(5,0.5,pr).toFixed(2));
    c.style.opacity = on?((1-pr)*0.5).toFixed(3):0; });

  // The mark: ridges rise bottom to top, pads pop as each lands, a bloom when the print is whole.
  const grow=easeIO((t-2.0)/1.4);
  const bloom=spike(t,7.0,0.42);
  mark.style.transform='translate(-50%,-50%) scale('+lerp(0.95,1,clamp(grow)).toFixed(4)+')';
  const glow = (clamp((t-2)/5)*10 + bloom*26);
  mark.style.filter = 'drop-shadow(0 0 '+glow.toFixed(1)+'px rgba(255,255,255,'+(0.25+0.5*bloom).toFixed(3)+'))';
  rgs.forEach((p,i)=>{ const s=2.0+i*0.40, pr=ease((t-s)/0.85);
    p.style.strokeDashoffset=(1-pr).toFixed(4); p.style.opacity=(t>s?1:0); });
  pads.forEach(c=>{ const at=+c.dataset.at, pp=clamp((t-at)/0.22);
    c.style.opacity=pp.toFixed(3); c.style.transform='scale('+lerp(0,1,ease(pp)).toFixed(3)+')'; });

  // The DSCS wordmark draws, letter by letter.
  word.style.opacity=(t>8?1:0);
  lts.forEach((p,i)=>{ const s=8.0+i*0.22; p.style.strokeDashoffset=(1-ease((t-s)/0.55)).toFixed(4); });

  // The tagline fades up.
  const tg=clamp((t-9.3)/0.8);
  tag.style.opacity=tg.toFixed(3);
  tag.style.transform='translateX(-50%) translateY('+lerp(14,0,ease(tg)).toFixed(1)+'px)';
  tag.style.filter='blur('+lerp(6,0,ease(tg)).toFixed(2)+'px)';

  // The website is revealed: scale and glow settle, an underline sweeps.
  const ur=clamp((t-10.3)/0.7);
  url.style.opacity=ur.toFixed(3);
  url.style.transform='translateX(-50%) scale('+lerp(1.09,1,ease(ur)).toFixed(4)+')';
  url.style.filter='blur('+lerp(10,0,ease(ur)).toFixed(2)+'px) drop-shadow(0 0 '+(18*spike(t,10.7,0.4)).toFixed(1)+'px rgba(255,255,255,.6))';
  const rl=clamp((t-10.6)/0.8);
  rule.style.opacity=(rl>0?lerp(0,0.9,ease(rl)):0).toFixed(3);
  rule.style.transform='translateX(-50%) scaleX('+ease(rl).toFixed(3)+')';
};
window.frame(0);
document.fonts.ready.then(()=>{window.READY=true;});
</script></body></html>`;

// ---------------------------------------------------------------- render

const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--force-color-profile=srgb"] });
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (e) => console.log("page error:", e.message));
  await tab.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await tab.setContent(page, { waitUntil: "load" });
  await tab.waitForFunction("window.READY", { timeout: 20000 });

  if (still !== null) {
    await tab.evaluate((n) => window.frame(n), still);
    const out = join(work, `still-${still}.png`);
    await tab.screenshot({ path: out, type: "png" });
    console.log(out);
  } else {
    const music = join(work, "music.wav");
    if (!existsSync(music)) run("python", [join(here, "music.py"), music]);
    const out = join(here, "DSCS-intro-wide.mp4");
    const encoder = spawn(ffmpeg, ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(FPS), "-i", "-",
      "-i", music, "-map", "0:v", "-map", "1:a",
      "-vf", "scale=in_range=pc:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-f", "mp4", `${out}.part`], { stdio: ["pipe", "inherit", "inherit"] });
    const ended = new Promise((done, fail) => encoder.on("close", (c) => (c ? fail(new Error(`ffmpeg ${c}`)) : done())));
    ended.catch(() => {});
    encoder.stdin.on("error", () => {});
    const began = Date.now();
    for (let n = 0; n < FRAMES; n++) {
      await tab.evaluate((n) => window.frame(n), n);
      const shot = await tab.screenshot({ type: "jpeg", quality: 95 });
      if (!encoder.stdin.write(shot)) await new Promise((r) => encoder.stdin.once("drain", r));
      if (n % 120 === 119) console.log(`${n + 1}/${FRAMES} frames, ${Math.round((Date.now() - began) / 1000)} s`);
    }
    encoder.stdin.end();
    await ended;
    renameSync(`${out}.part`, out);
    console.log(out);
  }
} finally {
  await browser.close();
}
