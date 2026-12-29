/** Draws Byte for print, for the covers of the magazine and the playbook and for the member card. */
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url)), src = join(here, "../src");
/** Pixels in a millimetre, about 300 dpi. */
export const MM = 12;
/** A4 with 3 mm of bleed on every side. */
export const PAGE = [216, 303];

/** Draws `side` of portrait.tsx for a whole page and saves it as `file`, with nothing behind it. `more` is passed on to it, and `size` is for a page that is not A4. */
export async function drawByte(browser, side, file, more = {}, { page: sheet = PAGE, mm = MM } = {}) {
  const { outputFiles: [{ text: js }] } = await build({
    entryPoints: [join(here, "portrait.tsx")], bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error",
    plugins: [{ name: "site", setup(b) {
      b.onResolve({ filter: /^@\// }, (a) => ({ path: normalize([".tsx", ".ts"].map((e) => join(src, a.path.slice(2)) + e).find(existsSync)) }));
      // Byte's parts are private to his file; the portrait needs to pose them.
      b.onLoad({ filter: /Byte\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { useKit, ArmRig, emblemTexture, palmShape };` }));
      b.onLoad({ filter: /Hoodie\.tsx$/ }, (a) => ({ loader: "tsx", contents: `${readFileSync(a.path, "utf8")}\nexport { collar };`.replace("NAME: Patch = { v: 0.51, ru: 0.138, rv: 0.052,", "NAME: Patch = { v: 0.625, ru: 0.134, rv: 0.11,") })); // his name, higher up, clear of his hand
      // A finer hood for print, with a thinner hem that does not poke through the folds.
      b.onLoad({ filter: /three.hood\.ts$/ }, (a) => ({ loader: "ts", contents: readFileSync(a.path, "utf8").replace("COLS = 60", "COLS = 240").replace("ROWS = 38", "ROWS = 152").replace("HEM = 7", "HEM = 28").replace("const r = 0.03", "const r = 0.018") }));
    } }],
  });
  // Drawn half as large again and in six pieces, because the whole picture is too big for one go.
  const [W, H] = sheet.map((n) => n * mm * 1.5), w = W / 2, h = H / 3, tiles = [];
  let cfg;
  const server = createServer((q, r) => {
    r.setHeader("content-type", q.url === "/s.js" ? "text/javascript" : "text/html");
    r.end(q.url === "/s.js" ? js : `<!doctype html><meta charset=utf-8><body style="margin:0"><div id="r" style="width:${w}px;height:${h}px"></div><script>CFG=${JSON.stringify(cfg)}</script><script src="/s.js"></script>`);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    for (let i = 0; i < 6; i++) {
      const left = (i % 2) * w, top = (i >> 1) * h, page = await browser.newPage();
      cfg = { ...more, side, tile: [W, H, left, top, w, h] };
      let wrong;
      page.on("pageerror", (e) => { wrong ??= e.message; });
      await page.setViewport({ width: w, height: h });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.waitForFunction("window.DONE", { timeout: 60000 }).catch((e) => { throw new Error(wrong ?? e.message); });
      const url = await page.evaluate(() => document.querySelector("canvas").toDataURL());
      tiles.push({ input: Buffer.from(url.split(",")[1], "base64"), left, top });
      await page.close();
    }
  } finally { server.close(); }
  const whole = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).png().toBuffer();
  await sharp(whole).resize(sheet[0] * mm).png({ compressionLevel: 9 }).toFile(file);
}
