/**
 * Prepares showcase photos and clips. Put originals in photos/<event>/ and run:
 *
 *   npm run photos        (also runs by itself before `npm run dev` and `npm run build`)
 *
 * Each one is turned upright, shrunk, stripped of hidden data such as GPS location,
 * and saved to public/showcase/<event>/. They appear in order of file name.
 * Clips (MP4, MOV or WebM) are cut to their first 8 seconds, shrunk and saved without sound,
 * with their first frame as a still. That needs ffmpeg, which `npm install` fetches; set
 * FFMPEG_PATH to use another copy.
 * Originals stay on this machine: photos/ is ignored by Git.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const from = "photos";
const to = "public/showcase";
const list = "src/content/photos.json";
const readable = /\.(jpe?g|png|webp|avif|tiff?)$/i;
const moving = /\.(mp4|mov|m4v|webm)$/i;
const CLIP_SECONDS = 8;
const byName = (a, b) => a.localeCompare(b, "en", { numeric: true });
const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
const idOf = (file) => path.parse(file).name.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();

const ffmpeg = process.env.FFMPEG_PATH ?? (await import("ffmpeg-static").then((m) => m.default, () => null)) ?? "ffmpeg";
function prepareClip(source, clip, still) {
  const run = (...args) => execFileSync(ffmpeg, ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  const fit = "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2";
  run("-i", source, "-t", String(CLIP_SECONDS), "-an", "-sn", "-dn", "-map_metadata", "-1", "-vf", `${fit},fps=30`, "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", clip);
  const frame = `${still}.png`;
  run("-i", clip, "-frames:v", "1", frame);
  return sharp(readFileSync(frame)).webp({ quality: 78 }).toFile(still).finally(() => rmSync(frame));
}

for (const event of folders(from)) {
  const files = readdirSync(path.join(from, event)).filter((f) => !f.startsWith("."));
  for (const file of files.filter((f) => !readable.test(f) && !moving.test(f))) {
    console.warn(`photos: skipped ${event}/${file}. Save it as JPG first${/\.hei[cf]$/i.test(file) ? " (iPhone HEIC files can't be read here)" : ""}.`);
  }
  const originals = files.filter((f) => readable.test(f) || moving.test(f)).sort(byName);
  // Nothing here (for example on the web host): keep what was prepared earlier.
  if (!originals.length) continue;
  const out = path.join(to, event);
  mkdirSync(out, { recursive: true });
  const keep = new Set();
  for (const file of originals) {
    const name = `${idOf(file)}.webp`;
    if (keep.has(name)) {
      console.warn(`photos: skipped ${event}/${file}. Another photo or clip has the same name.`);
      continue;
    }
    const source = path.join(from, event, file);
    const target = path.join(out, name);
    const clip = path.join(out, `${idOf(file)}.mp4`);
    try {
      if (moving.test(file)) {
        if (!existsSync(clip) || !existsSync(target) || statSync(clip).mtimeMs < statSync(source).mtimeMs) {
          await prepareClip(source, clip, target);
          console.log(`photos: ${event}/${path.basename(clip)} ${Math.round(statSync(clip).size / 1024)} KB`);
        }
        keep.add(path.basename(clip));
      } else if (!existsSync(target) || statSync(target).mtimeMs < statSync(source).mtimeMs) {
        await sharp(source).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(target);
        console.log(`photos: ${event}/${name}`);
      }
      keep.add(name);
    } catch (error) {
      const why = !moving.test(file) ? error.message : error.code === "ENOENT" ? "ffmpeg is missing, run npm install" : "the clip may be damaged";
      console.warn(`photos: could not read ${event}/${file} (${why})`);
    }
  }
  // Drop prepared copies whose original has been taken out.
  if (keep.size) for (const old of readdirSync(out)) if (/\.(webp|mp4)$/.test(old) && !keep.has(old)) rmSync(path.join(out, old));
}

const photos = {};
for (const event of folders(to).sort(byName)) {
  photos[event] = [];
  for (const file of readdirSync(path.join(to, event)).filter((f) => f.endsWith(".webp")).sort(byName)) {
    const { width, height } = await sharp(path.join(to, event, file)).metadata();
    const id = path.parse(file).name;
    const video = existsSync(path.join(to, event, `${id}.mp4`)) ? { video: `/showcase/${event}/${id}.mp4` } : {};
    photos[event].push({ id, src: `/showcase/${event}/${file}`, width, height, ...video });
  }
}
const text = `${JSON.stringify(photos, null, 2)}\n`;
if (!existsSync(list) || readFileSync(list, "utf8") !== text) writeFileSync(list, text);
