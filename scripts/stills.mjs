/**
 * Photographs each page's opening 3D scene into public/stills, so visitors see
 * it from first paint while the live version loads.
 *
 *   npm run build && npm start        (in one terminal)
 *   npm run stills                    (in another; then rebuild)
 *
 * The showcase page only exists once it has photos; to photograph it before then,
 * build with NEXT_PUBLIC_PREVIEW=1.
 *
 * Uses the Chrome already on this machine. Set CHROME_PATH or SITE_URL to override.
 */
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const site = process.env.SITE_URL ?? "http://localhost:3000";
const chrome = process.env.CHROME_PATH;
// All of them, or only those named: npm run stills showcase
const named = process.argv.slice(2);
const pages = named.length ? named : ["home", "about", "team", "showcase", "initiatives", "events", "resources", "community", "contact"];
const shapes = [
  { suffix: "", width: 1920, height: 1080, scale: 1, size: 1050 },
  { suffix: "-tall", width: 390, height: 844, scale: 3, size: 900 },
];

const browser = await puppeteer.launch({
  ...(chrome ? { executablePath: chrome } : { channel: "chrome" }),
  headless: true,
  args: ["--ignore-gpu-blocklist"],
});

for (const shape of shapes) {
  const page = await browser.newPage();
  await page.setViewport({ width: shape.width, height: shape.height, deviceScaleFactor: shape.scale });
  // Reduced motion gives the resting pose, which is also the live scene's first frame.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  for (const name of pages) {
    const response = await page.goto(`${site}/${name === "home" ? "" : name}`, { waitUntil: "load" });
    if (response.status() === 404) {
      // Planned pages stay hidden until they are published. Their existing stills are kept.
      console.log(`${name}: page is hidden, skipped`);
      continue;
    }
    await page.waitForSelector("html.stage-live", { timeout: 30000 });
    await page.addStyleTag({
      content: `html, body { background: transparent !important } * { visibility: hidden !important }
        .stage-canvas, .stage-canvas * { visibility: visible !important }`,
    });
    const box = await page.evaluate(async (poster) => {
      await new Promise((r) => setTimeout(r, 300));
      const r = document.querySelector(`[data-poster="${poster}"]`).getBoundingClientRect();
      const side = 1.7 * Math.min(1.03 * r.width, r.height);
      return { left: r.left + r.width / 2 - side / 2, top: r.top + r.height / 2 - side / 2, side };
    }, name);

    const shot = await page.screenshot({ omitBackground: true, type: "png" });
    // The frame may reach past the window, so pad before cropping.
    const px = (v) => Math.round(v * shape.scale);
    const pad = px(box.side);
    const padded = await sharp(shot)
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();
    const info = await sharp(padded)
      .extract({ left: px(box.left) + pad, top: px(box.top) + pad, width: pad, height: pad })
      .resize(shape.size)
      .webp({ quality: 72, alphaQuality: 60, effort: 6 })
      .toFile(`public/stills/${name}${shape.suffix}.webp`);
    console.log(`${name}${shape.suffix}.webp ${Math.round(info.size / 1024)} KB`);
  }
  await page.close();
}
await browser.close();
