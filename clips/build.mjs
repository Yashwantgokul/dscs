/**
 * Makes the robot clips on the site, and the two brochure pictures that match them:
 *
 *   node clips/build.mjs                    every clip and its still, into public/film
 *   node clips/build.mjs typing             only one: typing, code, together, bump, people or cheer
 *   node clips/build.mjs look typing 1.6    one frame, 1.6 seconds in, saved in clips/build to look at
 *   node clips/build.mjs check              measures how far each fingertip is from its key while typing
 *   node clips/build.mjs brochure           brochure/assets/bump.png and together.png
 *
 * All of them take about five minutes. It uses the Chrome installed on your computer. If a run stops
 * because the graphics card gave up, run it again: finished parts are kept in clips/build until the next full run.
 * The About film is typing, code, together and bump in a row, so changing one of those remakes it too.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import ffmpeg from "ffmpeg-static";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), work = join(here, "build"), site = join(root, "public/film");
mkdirSync(work, { recursive: true });

/** The four shots of the About film come first in `practised`, three seconds each. `poster` is the second its still shows. */
const CLIPS = {
  typing: { film: "practised", from: 0, frames: 90, poster: 1.6 },
  code: { film: "practised", from: 90, frames: 90, poster: 1.9 },
  together: { film: "practised", from: 180, frames: 90, poster: 2.2 },
  bump: { film: "practised", from: 270, frames: 90, poster: 1.35 },
  people: { film: "crew", from: 0, frames: 270, poster: 6.6, tall: 0.27 },
  cheer: { film: "cheer", from: 0, frames: 90, poster: 1.3, width: 1280 },
};
const ABOUT = ["typing", "code", "together", "bump"];

/** Packs a file with the site's own robot, so the clips always wear the current logo. */
async function pack(file) {
  const out = await build({
    entryPoints: [join(here, file)], bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error",
    plugins: [{ name: "site", setup(b) {
      b.onResolve({ filter: /^@\// }, (a) => { const p = join(root, "src", a.path.slice(2)); return { path: normalize([".tsx", ".ts"].map((e) => p + e).find(existsSync)) }; });
      // The robot's parts are private to its file; the clips need to pose them.
      b.onLoad({ filter: /Sentinel\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { useKit, ArmRig, emblemTexture, headShape, VISOR };` }));
    } }],
  });
  return out.outputFiles[0].text;
}

/** Opens a page in Chrome. One browser at a time, or small graphics cards run out of memory. */
async function open(js, width, height, query, use) {
  let sink = () => {};
  const server = createServer((q, r) => {
    if (q.url === "/frame") { const c = []; q.on("data", (d) => c.push(d)).on("end", async () => { await sink(Buffer.concat(c)); r.end(); }); }
    else if (q.url === "/s.js") { r.setHeader("content-type", "text/javascript"); r.end(js); }
    else { r.setHeader("content-type", "text/html"); r.end(`<!doctype html><meta charset=utf-8><body style="margin:0"><div id="r" style="width:${width}px;height:${height}px;position:absolute"></div><script src="/s.js"></script>`); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--disable-gpu-watchdog"], protocolTimeout: 600000 });
  try {
    const page = await browser.newPage(), wrong = [];
    page.on("pageerror", (e) => wrong.push(e.message));
    page.on("console", (m) => /context lost|shader error/i.test(m.text()) && wrong.push(m.text().slice(0, 200)));
    await page.setViewport({ width, height });
    await page.goto(`http://127.0.0.1:${server.address().port}/?${new URLSearchParams(query)}`);
    const result = await use(page, (f) => (sink = f));
    if (wrong.length) throw new Error(`Chrome reported: ${wrong[0]}`);
    return result;
  } finally { await browser.close(); server.close(); }
}
let scene;
const film = async (name, width, use) => open((scene ??= await pack("scene.tsx")), width, Math.round((width * 9) / 16), { w: width, film: name }, async (page, sink) => { await page.waitForFunction(() => window.ready, { timeout: 30000 }); return use(page, sink); });
const frame = (name, width, time, samples) => film(name, width, async (page, sink) => { let got; sink((x) => { got = x; }); await page.evaluate((t, n) => window.frame(t, n), time, samples); return got; });

const run = (...args) => execFileSync(ffmpeg, ["-y", "-loglevel", "error", ...args], { windowsHide: true, maxBuffer: 1e8 });
const SMALL = ["-an", "-c:v", "libx264", "-preset", "slow", "-threads", "3", "-pix_fmt", "yuv420p", "-x264-params", "aq-mode=3", "-movflags", "+faststart", "-map_metadata", "-1"];
const CLEAN = "hqdn3d=1.5:1.5:5:5";
const master = (name) => join(work, `${name}.mp4`);

/** Draws a clip in near-perfect quality. */
async function draw(name) {
  const { film: reel, from, frames, width = 1920 } = CLIPS[name], started = Date.now();
  await film(reel, width, async (page, sink) => {
    const f = spawn(ffmpeg, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-threads", "3", "-crf", "13", "-pix_fmt", "yuv420p", master(name)], { stdio: ["pipe", "ignore", "inherit"], windowsHide: true });
    sink((x) => new Promise((r) => f.stdin.write(x, r)));
    await page.evaluate(async (n, a, z) => { for (let i = a; i < z; i++) await window.frame(i / 30, n); }, reel === "crew" ? 14 : 20, from, from + frames);
    f.stdin.end(); await new Promise((r) => f.on("close", r));
  });
  console.log(`${name}: drawn in ${Math.round((Date.now() - started) / 1000)} s`);
}
const grab = (file, at) => run("-ss", String(at), "-i", file, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-");
async function still(name, file, at, tall, tallAt = at) {
  await sharp(grab(file, at)).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 72 }).toFile(join(site, `${name}.webp`));
  if (tall !== undefined) await sharp(grab(file, tallAt)).extract({ left: Math.round(tall * (1920 - 560)), top: 0, width: 560, height: 1080 }).webp({ quality: 70 }).toFile(join(site, `${name}-tall.webp`));
}
async function publish(name) {
  const { poster, tall } = CLIPS[name], out = join(site, `${name}.mp4`), about = ABOUT.includes(name);
  run("-i", master(name), "-vf", about ? `scale=1280:-2,${CLEAN}` : CLEAN, "-crf", { people: "24", cheer: "25" }[name] ?? "26", ...SMALL, out);
  await still(name, out, poster, tall);
}
async function publishAbout() {
  for (const name of ABOUT) if (!existsSync(master(name))) await draw(name);
  const list = join(work, "about.txt"), out = join(site, "practised.mp4");
  writeFileSync(list, ABOUT.map((n) => `file '${n}.mp4'\n`).join(""));
  run("-f", "concat", "-safe", "0", "-i", list, "-vf", CLEAN, "-crf", "25", ...SMALL, out);
  await still("practised", out, 10.35, 0.32, 1.6);
}

async function brochure() {
  const assets = join(root, "brochure/assets");
  await sharp(await frame("practised", 3840, 8.2, 48)).extract({ left: 96, top: 60, width: 2664, height: 2019 }).resize(2400).png({ compressionLevel: 9 }).toFile(join(assets, "together.png"));
  const js = await pack("cover.tsx"), pose = JSON.parse(readFileSync(join(here, "cover.json"), "utf8")), tiles = [];
  // Drawn in quarters, because the whole picture is too big for one go.
  for (let i = 0; i < 4; i++) {
    const at = [(i % 2) * 1950, (i >> 1) * 1800], cfg = { ...pose, tile: [3900, 3600, ...at, 1950, 1800] };
    const url = await open(`window.CFG=${JSON.stringify(cfg)};${js}`, 1950, 1800, {}, async (page) => { await page.waitForFunction("window.DONE", { timeout: 90000 }); return page.evaluate(() => document.querySelector("canvas").toDataURL("image/png")); });
    tiles.push({ input: Buffer.from(url.split(",")[1], "base64"), left: at[0], top: at[1] });
  }
  const whole = await sharp({ create: { width: 3900, height: 3600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).png().toBuffer();
  await sharp(whole).resize(2600, 2400).png({ compressionLevel: 9 }).toFile(join(assets, "bump.png"));
  console.log("brochure/assets/together.png and bump.png are ready. Now run: node brochure/build.mjs");
}

async function check() {
  const worst = await film("practised", 320, (page) => page.evaluate(() => { let far = 0; for (let t = 0; t < 3; t += 1 / 60) { window.pose(t); far = Math.max(far, ...window.miss); } return far; }));
  console.log(worst < 0.001 ? "Every fingertip lands on its key." : `A fingertip misses its key by ${(worst / 0.062 * 100).toFixed(0)}% of a key's width.`);
  if (worst >= 0.001) process.exitCode = 1;
}

const [what, name, at] = process.argv.slice(2);
if (what === "check") await check();
else if (what === "brochure") await brochure();
else if (what === "look" && CLIPS[name]) {
  const { film: reel, from, poster } = CLIPS[name], out = join(work, `${name}.jpg`);
  writeFileSync(out, await frame(reel, 1920, from / 30 + Number(at ?? poster), 24)); console.log(out);
} else if (what && !CLIPS[what]) {
  console.log(`I know these clips: ${Object.keys(CLIPS).join(", ")}. Also: look <clip> <seconds>, check, brochure.`); process.exitCode = 1;
} else {
  const names = what ? [what] : Object.keys(CLIPS);
  for (const n of names) { await draw(n); await publish(n); }
  if (names.some((n) => ABOUT.includes(n))) await publishAbout();
  console.log("Saved in public/film.");
}
