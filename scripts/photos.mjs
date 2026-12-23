/**
 * Prepares showcase photos. Put originals in photos/<event>/ and run:
 *
 *   npm run photos        (also runs by itself before `npm run dev` and `npm run build`)
 *
 * Each one is turned upright, shrunk, stripped of hidden data such as GPS location,
 * and saved to public/showcase/<event>/. They appear in order of file name.
 * Originals stay on this machine: photos/ is ignored by Git.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const from = "photos";
const to = "public/showcase";
const list = "src/content/photos.json";
const readable = /\.(jpe?g|png|webp|avif|tiff?)$/i;
const byName = (a, b) => a.localeCompare(b, "en", { numeric: true });
const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
const idOf = (file) => path.parse(file).name.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();

for (const event of folders(from)) {
  const files = readdirSync(path.join(from, event)).filter((f) => !f.startsWith("."));
  for (const file of files.filter((f) => !readable.test(f))) {
    console.warn(`photos: skipped ${event}/${file}. Save it as JPG first${/\.hei[cf]$/i.test(file) ? " (iPhone HEIC files can't be read here)" : ""}.`);
  }
  const originals = files.filter((f) => readable.test(f)).sort(byName);
  // Nothing here (for example on the web host): keep what was prepared earlier.
  if (!originals.length) continue;
  const out = path.join(to, event);
  mkdirSync(out, { recursive: true });
  const keep = new Set();
  for (const file of originals) {
    const name = `${idOf(file)}.webp`;
    if (keep.has(name)) {
      console.warn(`photos: skipped ${event}/${file}. Another photo has the same name.`);
      continue;
    }
    const source = path.join(from, event, file);
    const target = path.join(out, name);
    try {
      if (!existsSync(target) || statSync(target).mtimeMs < statSync(source).mtimeMs) {
        await sharp(source).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(target);
        console.log(`photos: ${event}/${name}`);
      }
      keep.add(name);
    } catch (error) {
      console.warn(`photos: could not read ${event}/${file} (${error.message})`);
    }
  }
  // Drop prepared copies whose original has been taken out.
  if (keep.size) for (const old of readdirSync(out)) if (old.endsWith(".webp") && !keep.has(old)) rmSync(path.join(out, old));
}

const photos = {};
for (const event of folders(to).sort(byName)) {
  photos[event] = [];
  for (const file of readdirSync(path.join(to, event)).filter((f) => f.endsWith(".webp")).sort(byName)) {
    const { width, height } = await sharp(path.join(to, event, file)).metadata();
    photos[event].push({ id: path.parse(file).name, src: `/showcase/${event}/${file}`, width, height });
  }
}
const text = `${JSON.stringify(photos, null, 2)}\n`;
if (!existsSync(list) || readFileSync(list, "utf8") !== text) writeFileSync(list, text);
