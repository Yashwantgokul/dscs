import { MARK_SIZE, STROKE, fingerprint, toPath } from "./mark";

/**
 * The pages that flip past in the footer's film. Some are pictures, the rest are drawn
 * here. All of them end up in the same narrow range of greys: never black, so the
 * letters keep their edges, and never bright, so the flipping does not flash.
 */
const FLOOR = "#343434";
const CEILING = "#d2d2d2";
/** Milliseconds the pictures get to arrive. */
const PATIENCE = 1500;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/**
 * `x` and `y` are the point to keep in the middle of the screen, 0 to 1. A picture always
 * fills the page, unless `zoom` is given: then that point is exactly in the middle.
 */
export type Picture = { src: string; x?: number; y?: number; zoom?: number };

/** `size` is the height of the print in screen heights or widths, whichever is longer. */
const print =
  (seed: number, size: number, x: number, y: number, turn = 0): Draw =>
  (c, w, h) => {
    c.translate(w * x, h * y);
    c.rotate(turn);
    const k = (Math.max(w, h) * size) / MARK_SIZE[1];
    c.scale(k, k);
    c.lineWidth = STROKE;
    c.lineCap = "round";
    c.stroke(new Path2D(fingerprint({ seed }).map((ridge) => toPath(ridge.points)).join("")));
  };

const text =
  (source: string, columns: number): Draw =>
  (c, w, h) => {
    const size = Math.max(w / columns, h / 26) * 1.6;
    const lines = source.split("\n");
    c.font = `600 ${size}px ${MONO}`;
    const rows = Math.ceil(h / (size * 1.5)) + 1;
    for (let i = 0; i < rows; i++) {
      c.globalAlpha = i % 5 === 2 ? 1 : 0.62;
      c.fillText(lines[i % lines.length], size * 0.7, size * 1.5 * (i + 0.7));
    }
  };

/** The society's own name, as a computer stores it. */
const hex = Array.from("Department Society of Cyber Security. ", (ch) => ch.charCodeAt(0).toString(16).padStart(2, "0"));
const dump = Array.from({ length: 19 }, (_, row) => Array.from({ length: 16 }, (_, i) => hex[(row * 16 + i) % hex.length]).join(" ")).join("\n");

const drawn = {
  touch: print(0, 1.15, 0.5, 0.5),
  code: text(
    `app.get("/orders/:id", requireLogin, (req) =>
  orders.find({
    id: req.params.id,
    owner: req.user.id,
  })
)

const ok = await argon2.verify(user.hash, password)
if (!ok) throw new Unauthorized()
`,
    34,
  ),
  ridges: print(5, 2.6, 0.5, 0.35, 0.3),
  shell: text(
    `$ file flag.png
flag.png: PNG image data, 640 x 480
$ strings flag.png | grep DSCS
DSCS{every_identity_has_a_purpose}
$ sha256sum flag.png
$ whoami
defender
`,
    30,
  ),
  traces: print(0, 3.1, 0.5, -0.35),
  hex: text(dump, 30),
  other: print(9, 1.7, 0.42, 0.6, -0.4),
} satisfies Record<string, Draw>;

/** Prints, code and pictures take turns. A number is the place of a picture in the list. */
const order: (keyof typeof drawn | number)[] = ["touch", 0, "code", 1, "ridges", 2, "shell", 3, "traces", 4, "hex", 5, "other", 6, 7];

function page(w: number, h: number, draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const fill = (how: GlobalCompositeOperation, colour: string) => {
    c.globalCompositeOperation = how;
    c.fillStyle = colour;
    c.fillRect(0, 0, w, h);
  };
  fill("source-over", "#000");
  c.save();
  c.fillStyle = c.strokeStyle = "#fff";
  draw(c, w, h);
  c.restore();
  fill("saturation", "#808080");
  fill("screen", FLOOR);
  fill("multiply", CEILING);
  return canvas;
}

const load = async ({ src, x = 0.5, y = 0.5, zoom }: Picture): Promise<Draw | null> => {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    return null;
  }
  return (c, w, h) => {
    const k = Math.max(w / image.naturalWidth, h / image.naturalHeight) * (zoom ?? 1);
    const [iw, ih] = [image.naturalWidth * k, image.naturalHeight * k];
    const place = (screen: number, size: number, at: number) => {
      const start = screen / 2 - size * at;
      return zoom ? start : Math.min(0, Math.max(screen - size, start));
    };
    c.drawImage(image, place(w, iw, x), place(h, ih, y), iw, ih);
  };
};

/**
 * Makes the pages one per frame, so scrolling stays smooth meanwhile. The last picture
 * is the last page. One that fails to load is left out, and so is one that is late: videos
 * on the same page can hold pictures up for a long time, and the footer is empty meanwhile.
 */
export async function makePages(w: number, h: number, pictures: Picture[], stopped: () => boolean) {
  const late = new Promise<null>((done) => setTimeout(done, PATIENCE, null));
  const loading = pictures.map((picture) => Promise.race([load(picture), late]));
  const last = pictures.length - 1;
  const pages: HTMLCanvasElement[] = [];
  const add = async (draw: Draw | null | undefined) => {
    if (!draw || stopped()) return;
    await new Promise(requestAnimationFrame);
    const made = page(w, h, draw);
    if (made) pages.push(made);
  };
  for (const item of order) {
    if (typeof item === "string") await add(drawn[item]);
    else if (item < last) await add(await loading[item]);
  }
  await add(await loading[last]);
  return pages;
}
