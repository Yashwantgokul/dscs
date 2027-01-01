/**
 * Builds the signal film for Instagram: 30 seconds, 1080 x 1920.
 *
 *   node signal/build.mjs                    the film
 *   node signal/build.mjs look 1.5 13.8 17   these seconds side by side, in signal/build/look.jpg
 *   node signal/build.mjs from 14.5 16.3     draws these seconds again
 *   node signal/build.mjs part 0 15           draws what is missing there, and makes no film. Each part needs about 1 GB of memory
 *   node signal/build.mjs encode             draws nothing, and makes the film from the frames there are
 *   node signal/build.mjs mix                only the sound again, over the picture already drawn
 *
 * Needs signal/build/photo.jpg and the narration (voice.py), and Python with numpy and scipy for music.py.
 * Uses the Chrome on this computer. Times are in beats.json, the picture is in scene.tsx.
 */
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import ffmpeg from "ffmpeg-static";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), work = join(here, "build");
const W = 1080, H = 1920, FPS = 30, SAMPLES = 12, beats = JSON.parse(readFileSync(join(here, "beats.json"), "utf8"));
mkdirSync(work, { recursive: true });
const args = process.argv.slice(2), name = "DSCS-signal";
const run = (command, list) => { const { status, stderr, stdout } = spawnSync(command, list, { encoding: "utf8", windowsHide: true }); if (status) throw new Error(`${command} failed\n${stderr}`); return stdout; };

async function pack() {
  const out = await build({
    entryPoints: [join(here, "scene.tsx")], bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error",
    plugins: [{ name: "site", setup(b) {
      b.onResolve({ filter: /^@\// }, (a) => { const p = join(root, "src", a.path.slice(2)); return { path: normalize([".tsx", ".ts"].map((e) => p + e).find(existsSync)) }; });
      // The robot's parts are private to its file; the film needs to pose them.
      b.onLoad({ filter: /Byte\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { useKit, ArmRig, emblemTexture };` }));
    } }],
  });
  return `${out.outputFiles[0].text}`;
}
const FILES = { "/vit.png": join(root, "brochure/assets/vit-chennai.png"), "/photo.jpg": join(work, "photo.jpg"), "/hubot.woff2": join(root, "brochure/assets/hubot.woff2") };
async function open(use) {
  const js = await pack(); let sink = () => {};
  const server = createServer((q, r) => {
    const at = q.url.split("?")[0];
    if (at === "/frame") { const c = []; q.on("data", (d) => c.push(d)).on("end", async () => { await sink(Buffer.concat(c)); r.end(); }); }
    else if (at === "/s.js") { r.setHeader("content-type", "text/javascript"); r.end(js); }
    else if (FILES[at]) r.end(readFileSync(FILES[at]));
    else { r.setHeader("content-type", "text/html"); r.end(`<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><div id="r" style="width:${W}px;height:${H}px"></div><script src="/s.js"></script>`); }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--disable-gpu-watchdog"], protocolTimeout: 90000 });
  try {
    const page = await browser.newPage(), wrong = [];
    page.on("pageerror", (e) => wrong.push(e.message));
    page.on("console", (m) => /context lost|shader error|not compiled/i.test(m.text()) && wrong.push(m.text().slice(0, 900)));
    await page.setViewport({ width: W, height: H }); await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.ready, { timeout: 30000 }).catch(() => { throw new Error(wrong[0] ?? "the scene did not start"); });
    await use(page, (f) => (sink = f)); if (wrong.length) throw new Error(`Chrome reported: ${wrong[0]}`);
  } finally { await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]).catch(() => {}); browser.process()?.kill(); server.close(); }
}
const score = () => new Promise((done, no) => { const p = spawn("python", [join(here, "music.py"), join(work, "sound.wav")], { stdio: "inherit", windowsHide: true }); p.on("close", (bad) => (bad ? no(new Error("music.py failed")) : done())); });
function mux() {
  const wav = join(work, "sound.wav"), made = join(work, `${name}-done.mp4`), out = join(here, `${name}.mp4`);
  run(ffmpeg, ["-y", "-loglevel", "error", "-i", join(work, `${name}-picture.mp4`), "-i", wav, "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-t", String(beats.end), "-movflags", "+faststart", "-map_metadata", "-1", made]);
  try { copyFileSync(made, out); console.log(out); } catch (e) { console.log(`${out} is open in another program (${e.code}). The new film is ${made}`); }
}
if (args[0] === "mix") { await score(); mux(); }
else if (args[0] === "look") {
  const times = args.slice(1).filter((x) => !x.startsWith("-")).map(Number), shots = [];
  await open(async (page, sink) => { sink((x) => { shots.push(x); }); const at = Date.now(); for (const t of times) await page.evaluate((a, n) => window.frame(a, n), t, SAMPLES); console.log(`${((Date.now() - at) / times.length / 1000).toFixed(2)} s a frame`); });
  const w = 432, h = 768, across = Math.min(5, times.length), small = await Promise.all(shots.map((s) => sharp(s).resize(w, h).toBuffer()));
  await sharp({ create: { width: w * across, height: h * Math.ceil(times.length / across), channels: 3, background: "#333" } }).composite(small.map((input, i) => ({ input, left: w * (i % across), top: h * Math.floor(i / across) }))).jpeg({ quality: 90 }).toFile(join(work, "look.jpg"));
  if (times.length === 1) await sharp(shots[0]).toFile(join(work, "one.jpg"));
} else {
  // Frames are kept in signal/build/frames, so after a change `from 14.5 16.3` draws only those seconds again.
  const dir = join(work, "frames"), started = Date.now(), total = Math.round(beats.end * FPS); mkdirSync(dir, { recursive: true });
  const file = (i) => join(dir, `${String(i).padStart(4, "0")}.jpg`), n = args.findIndex((x) => x === "from" || x === "part");
  const [a, z] = n >= 0 ? [Math.round(args[n + 1] * FPS), Math.round(args[n + 2] * FPS)] : [0, total];
  // Frames newer than the scene are kept, so a run that broke off goes on where it stopped. `from` always draws.
  const newer = (made, ...from) => existsSync(made) && from.every((x) => statSync(made).mtimeMs > statSync(join(here, x)).mtimeMs), again = args[0] === "from";
  const whole = (i) => { if (!existsSync(file(i))) return false; const x = readFileSync(file(i)); return x.length > 1000 && x.at(-2) === 0xff && x.at(-1) === 0xd9; }, every = Array.from({ length: total }, (_, i) => i);
  let left = args[0] === "encode" ? [] : every.filter((i) => i >= a && i < z ? again || !newer(file(i), "scene.tsx", "beats.json") || !whole(i) : again && !whole(i));
  for (let go = 1, all = left.length; left.length; go++) await open(async (page, sink) => {
    sink((x) => { writeFileSync(file(left[0]), x); left.shift(); });
    while (left.length) { await page.evaluate(async (list, n, fps) => { for (const k of list) await window.frame(k / fps, n); }, left.slice(0, 30), SAMPLES, FPS); console.log(`${all - left.length}/${all} frames, ${Math.round((Date.now() - started) / 1000)} s`); }
  }).catch((e) => { if (go === 4) throw e; console.log(`Chrome stopped (${e.message}); going on from frame ${left[0]}`); });
  if (args[0] === "part") process.exit();
  // One missing picture would put everything after it ahead of the sound.
  const gaps = every.filter((i) => !whole(i)); if (gaps.length) throw new Error(`these frames are missing or broken: ${gaps}`);
  const sound = newer(join(work, "sound.wav"), "music.py", "beats.json") ? null : score(), f = spawn(ffmpeg, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,lutyuv=u=128:v=128", "-c:v", "libx264", "-preset", "faster", "-threads", "6", "-crf", "20", "-maxrate", "18M", "-bufsize", "30M", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", join(work, `${name}-picture.mp4`)], { stdio: ["pipe", "ignore", "inherit"], windowsHide: true });
  for (let i = 0; i < total; i++) await new Promise((r) => f.stdin.write(readFileSync(file(i)), r));
  f.stdin.end(); await Promise.all([sound, new Promise((r) => f.on("close", r))]);
  mux();
}
