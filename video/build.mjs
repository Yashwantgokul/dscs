/**
 * Builds the sponsor teaser as an MP4:
 *
 *   node video/build.mjs            wide, 1920 x 1080
 *   node video/build.mjs tall       upright, 1080 x 1920, for Reels and Shorts
 *   node video/build.mjs wide --at 60,150,300 stills.jpg     only these frames, as one picture
 *
 * The picture is in film.js and the music in music.py (needs Python with numpy and scipy).
 * Uses the Chrome already on this machine. Working files go in video/build and can be deleted.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { fingerprint, resample } from "./mark.ts";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), work = join(here, "build"), shots = join(work, "shots");
const [format = "wide", flag, list, picture] = process.argv.slice(2);
const [W, H] = format === "tall" ? [1080, 1920] : [1920, 1080];
const FRAMES = 1800, stills = flag === "--at" ? list.split(",").map(Number) : null;
mkdirSync(shots, { recursive: true });

const run = (command, args) => {
  const { status, stderr } = spawnSync(command, args, { encoding: "utf8" });
  if (status) throw new Error(`${command} failed\n${stderr}`);
};

// ---------------------------------------------------------------- footage and music

/** Parts of the site's first films, kept in `film`, turned into 60 frames a second. One at a time: this needs a lot of memory. */
const footage = { typing: ["practised", 0, 2.95], code: ["practised", 3, 2.95], laptop: ["practised", 6, 2.95], bump: ["practised", 9, 3], people: ["people", 4.8, 2.4] };
for (const [name, [film, from, length]] of Object.entries(footage)) {
  if (existsSync(join(shots, `${name}_0001.jpg`))) continue;
  console.log(`preparing ${name}`);
  run(ffmpeg, ["-y", "-v", "error", "-threads", "2", "-ss", from, "-t", length, "-i", join(here, "film", `${film}.mp4`), "-vf", "minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1", "-an", "-threads", "1", "-q:v", "2", join(shots, `${name}_%04d.jpg`)].map(String));
}
const counts = {};
for (const file of readdirSync(shots)) counts[file.split("_")[0]] = (counts[file.split("_")[0]] ?? 0) + 1;
const music = join(work, "music.wav");
if (!stills && !existsSync(music)) run("python", [join(here, "music.py"), music]);

// ---------------------------------------------------------------- the page that draws

const film = { W, H, shots: counts, blur: stills ? 2 : 6, mark: fingerprint().map((r) => ({ pad: r.pad, points: resample(r.points, 120).map((p) => p.map((v) => +v.toFixed(4))) })) };
const page = `<!doctype html><body style="margin:0;background:#000"><script>window.FILM=${JSON.stringify(film)}</script>
<script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script><script type="module" src="/film.js"></script>`;
const folders = { three: join(root, "node_modules/three/build"), assets: join(root, "brochure/assets"), shots };
const types = { ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };
let take;
const server = createServer((req, res) => {
  const [, folder, name] = req.url.split("/");
  if (req.method === "POST") {
    const parts = [];
    req.on("data", (d) => parts.push(d)).on("end", async () => { await take(Buffer.concat(parts), +name); res.end(); });
    return;
  }
  if (req.url === "/favicon.ico") return res.writeHead(204).end();
  if (!folder) return res.setHeader("content-type", "text/html").end(page);
  const file = folder === "film.js" ? join(here, "film.js") : folders[folder] && join(folders[folder], basename(name ?? ""));
  if (!file || !existsSync(file)) return res.writeHead(404).end();
  res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream").end(readFileSync(file));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

/** Opens the page in a fresh Chrome, hands it over, and always closes it again. */
async function withPage(work) {
  const browser = await puppeteer.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist"], protocolTimeout: 45000 });
  try {
    const tab = await browser.newPage();
    tab.on("pageerror", (e) => console.log("page error:", e.message));
    tab.on("console", (m) => ["error", "warn"].includes(m.type()) && console.log(m.text()));
    await tab.goto(`http://127.0.0.1:${server.address().port}/`);
    await tab.waitForFunction("window.READY", { timeout: 40000 });
    await work((n) => tab.evaluate((n) => window.frame(n), n));
  } finally {
    await browser.close();
  }
}

/** Renders frames from..to into a file of their own. */
async function section(from, to, file) {
  const encoder = spawn(ffmpeg, ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "60", "-i", "-",
    "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-threads", "3", "-x264-params", "rc-lookahead=20",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-f", "mp4", `${file}.part`], { stdio: ["pipe", "inherit", "inherit"] });
  const ended = new Promise((done, fail) => encoder.on("close", (code) => (code ? fail(new Error(`ffmpeg stopped with ${code}`)) : done())));
  ended.catch(() => {});
  encoder.stdin.on("error", () => {});
  try {
    take = (data) => new Promise((next) => encoder.stdin.write(data, next));
    await withPage(async (frame) => { for (let n = from; n < to; n++) await frame(n); });
    encoder.stdin.end();
    await ended;
    renameSync(`${file}.part`, file);
  } catch (error) {
    encoder.kill();
    throw error;
  }
}

try {
  if (stills) {
    const cols = format === "tall" ? 6 : 3, w = format === "tall" ? 320 : 640, h = Math.round((w * H) / W), tiles = [];
    take = async (data) => { tiles.push(await sharp(data).resize(w, h).png().toBuffer()); };
    await withPage(async (frame) => { for (const n of stills) await frame(n); });
    await sharp({ create: { width: cols * w, height: Math.ceil(tiles.length / cols) * h, channels: 3, background: "#f0f" } })
      .composite(tiles.map((input, i) => ({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h }))).jpeg({ quality: 88 }).toFile(picture);
  } else {
    // In sections of two bars, so a computer short of memory never has to redo much. Finished
    // sections are kept, and only drawn again when film.js has changed since.
    const files = [], changed = statSync(join(here, "film.js")).mtimeMs;
    for (let from = 0; from < FRAMES; from += 200) {
      const file = join(work, `${format}-${String(from).padStart(4, "0")}.mp4`);
      files.push(file);
      for (let attempt = 1; !(existsSync(file) && statSync(file).mtimeMs > changed); attempt++) {
        const began = Date.now();
        try {
          await section(from, from + 200, file);
          console.log(`${format} ${from + 200} of ${FRAMES} frames, ${Math.round((Date.now() - began) / 1000)} s`);
        } catch (error) {
          console.log(`${format} section ${from}, attempt ${attempt}: ${error.message}`);
          if (attempt === 4) throw error;
        }
      }
    }
    const list = join(work, `${format}.txt`), out = join(here, `DSCS-sponsor-teaser-${format}.mp4`);
    writeFileSync(list, files.map((f) => `file '${f.replaceAll("\\", "/")}'`).join("\n"));
    run(ffmpeg, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-i", music, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out]);
    console.log(out);
  }
} finally {
  server.close();
}
