"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef } from "react";
import { framesOf, showcase } from "@/content/site";
import { drawSides, face, layPicture, look, type Camera, type Rect } from "@/lib/block";
import { HEIGHT, STEM, WIDTH, letters, loopsOf, type Loop } from "@/lib/letters";
import { makePages, type Picture } from "@/lib/pages";

const word = [
  ["D", "Department"],
  ["S", "Society of"],
  ["C", "Cyber"],
  ["S", "Security"],
] as const;

/** Seconds each page stays: a slow start, a blur, and a slow stop on the last one. */
const STAYS = [0.42, 0.3, 0.22, 0.17, 0.13, 0.11, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.11, 0.12, 0.13, 0.15, 0.18, 0.24];
const CUTS = STAYS.reduce<number[]>((at, stay) => [...at, at[at.length - 1] + stay], [0]);
/** From this page on, all four letters look out on the same picture. */
const SHARED = STAYS.length;
/** When the camera moves, when the scan line crosses, and when it is all over. */
const MOVE = [0.95, 3.35];
const SCAN = [3.4, 4.1];
const END = 4.4;
/** How far the camera swings round to the side and down, in radians. */
const SWING = { yaw: -0.98, pitch: 0.24 };
/**
 * A grey veil over the pages while they fly past. Together with their floor and ceiling in
 * pages.ts it keeps one page within 10% of the next in luminance, below what counts as a
 * flash (WCAG 2.3.1), and keeps the letters visible on a dark page. Do not thin it.
 */
const VEIL = { grey: 51, thick: 0.7 };

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
/** Like `mix`, for sizes: every step multiplies by the same amount, which reads as steady motion. */
const scale = (a: number, b: number, x: number) => a * (b / a) ** x;

/** Sentinel, until the latest event has photos of its own. */
const stills: Picture[] = [
  { src: "/film/code.webp", x: 0.53 },
  { src: "/film/together.webp", x: 0.42 },
  { src: "/film/typing.webp", x: 0.2 },
  { src: "/film/cheer.webp", x: 0.48 },
  { src: "/film/bump.webp", x: 0.45 },
];
/** The page the letters come to rest on: one face behind two rows, or five along a single one. */
const closing = (tall: boolean): Picture =>
  tall ? { src: "/film/code.webp", x: 0.53 } : { src: "/film/people.webp", x: 0.36, y: 0.3, zoom: 1.45 };

function pictures(tall: boolean): Picture[] {
  const event = showcase[0] && framesOf(showcase[0]);
  const photos = event?.real
    ? event.frames.slice(0, 7).map((f) => ({ src: getImageProps({ src: f.src!, alt: "", width: 640, height: Math.round((640 * f.height) / f.width) }).props.src }))
    : [];
  return [...photos, ...stills.slice(0, Math.max(0, stills.length - photos.length)), closing(tall)];
}

/**
 * The society's title card. Pages flip past; the camera backs out of them and swings low
 * along the letters D S C S, which the pages turn out to be inside; it settles in front of
 * them, and a scan line leaves them white. It plays
 * once, when it is scrolled to, and starts over if it is left halfway.
 *
 * The letters are real shapes in the page. The canvas only lies over them while the
 * film runs, so without scripts or with reduced motion the finished card is simply there.
 */
export function TitleCard() {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current!;
    const canvas = sheet.current!;
    const c = canvas.getContext("2d");
    if (!c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const seats = [...el.querySelectorAll<SVGElement>("[data-letter]")];
    const names = [...el.querySelectorAll<HTMLElement>("[data-name]")];
    const shapes = word.map(([name]) => loopsOf(letters[name]));
    let pages: HTMLCanvasElement[] = [];
    let making = false;
    let stopped = false;
    let seen = false;
    let frame = 0;
    let t = 0;
    let before = 0;

    let W = 0;
    let H = 0;
    let dpr = 1;
    /** Each letter where it stands on the page, in pixels. */
    let blocks: { box: Rect; loops: Loop[] }[] = [];
    let lockup = { left: 0, right: 0, top: 0, bottom: 0 };
    /** Pixels per unit of the letters' drawing. */
    let unit = 1;
    const measure = () => {
      const home = canvas.getBoundingClientRect();
      W = home.width;
      H = home.height;
      // Sharp enough for a phone, without asking a 4K screen for eight million pixels.
      dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, W * H)));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const rects = seats.map((seat) => seat.getBoundingClientRect());
      unit = rects[0].width / WIDTH;
      blocks = rects.map((r, i) => {
        const box = { x: r.left - home.left, y: r.top - home.top, w: r.width, h: r.height };
        return { box, loops: shapes[i].map((loop) => loop.map(([x, y]): [number, number] => [box.x + x * unit, box.y + y * unit])) };
      });
      lockup = {
        left: Math.min(...rects.map((r) => r.left)) - home.left,
        right: Math.max(...rects.map((r) => r.right)) - home.left,
        top: Math.min(...rects.map((r) => r.top)) - home.top,
        bottom: Math.max(...rects.map((r) => r.bottom)) - home.top,
      };
    };

    /** The camera's path: out of the D's upright, low along the word, and round to the front. */
    const film = (u: number): Camera & { lens: number; close: number } => {
      const lens = 0.95 * Math.max(W, H);
      const d = blocks[0].box;
      // Near enough for the upright to fill the screen.
      const close = 1 / (1.06 * Math.max(W / (STEM.width * unit), H / (STEM.height * unit)));
      const beside = Math.min(0.62, Math.max(close * 1.5, 0.52 * Math.min(1, W / H + 0.25)));
      const out = smooth(span(u, 0, 0.42));
      const back = smooth(span(u, 0.4, 1));
      const swing = smooth(span(u, 0.03, 0.42)) * (1 - smooth(span(u, 0.46, 1)));
      const along = smooth(span(u, 0.12, 1));
      return {
        lens,
        close,
        x: mix(d.x + STEM.x * unit, W / 2, along),
        y: mix(d.y + STEM.y * unit, H / 2, smooth(span(u, 0.1, 0.8))),
        distance: lens * (u < 0.41 ? scale(close, beside, out) : scale(beside, 1, back)),
        yaw: SWING.yaw * swing,
        pitch: SWING.pitch * swing,
      };
    };

    /** Where a page lies on the letters' plane so that it covers `over`. */
    const cover = (page: HTMLCanvasElement, over: Rect, size = 1): Rect => {
      const k = Math.max(over.w / page.width, over.h / page.height) * size;
      const [w, h] = [page.width * k, page.height * k];
      return { x: over.x + (over.w - w) / 2, y: over.y + (over.h - h) / 2, w, h };
    };

    const paint = () => {
      let i = CUTS.length - 1;
      while (i > 0 && t < CUTS[i]) i--;
      const u = span(t, MOVE[0], MOVE[1]);
      const camera = film(u);
      const shot = look(camera, camera.lens, W, H);
      const fast = Math.min(smooth(span(t, 0.25, 0.55)), 1 - smooth(span(t, 2.6, 3)));
      const turned = i ? span(t, CUTS[i], CUTS[i] + Math.min(0.2, STAYS[Math.min(i, STAYS.length - 1)] * 0.85)) : 1;
      const at = (letter: number, n: number) => (n >= SHARED ? pages[pages.length - 1] : pages[(n + letter * 3) % Math.max(1, pages.length - 1)]);
      const screen: Rect = { x: 0, y: 0, w: W, h: H };
      const whole = { x: lockup.left, y: lockup.top, w: lockup.right - lockup.left, h: lockup.bottom - lockup.top };

      /** One letter's own page, or its share of the picture behind all four. */
      const place = (letter: number, n: number): Rect => {
        const page = at(letter, n);
        if (n >= SHARED) return cover(page, W > H ? screen : { ...whole, x: whole.x - whole.w * 0.1, w: whole.w * 1.2 });
        const cell = blocks[letter].box;
        if (letter || u >= 0.35) return cover(page, cell);
        // The first pages fill the screen, and shrink to the D as the camera backs out of it.
        const grow = smooth(span(u, 0, 0.35));
        const first = { w: W * camera.close, h: H * camera.close };
        const w = scale(first.w, cell.w, grow);
        const h = scale(first.h, cell.h, grow);
        const x = mix(cell.x + STEM.x * unit, cell.x + cell.w / 2, grow);
        const y = mix(cell.y + STEM.y * unit, cell.y + cell.h / 2, grow);
        return cover(page, { x: x - w / 2, y: y - h / 2, w, h }, 1.12 - 0.1 * span(t, 0, MOVE[0]));
      };

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalAlpha = 1;
      c.clearRect(0, 0, W, H);
      const thick = 0.42 * HEIGHT * unit * (1 - smooth(span(u, 0.72, 1)));
      const light = 1 - smooth(span(u, 0.8, 1));
      const wide = lockup.right - lockup.left;
      const soft = wide * 0.1;
      const scan = lockup.left - soft + (wide + 2 * soft) * smooth(span(t, SCAN[0], SCAN[1]));

      // Furthest first, so near letters stand in front of far ones.
      const order = blocks
        .map(({ box }, n) => ({ n, depth: shot.see(box.x + box.w / 2, box.y + box.h / 2, 0).depth }))
        .sort((a, b) => b.depth - a.depth);
      for (const { n } of order) {
        const { loops } = blocks[n];
        if (u > 0 && thick > 0.5) drawSides(c, shot, loops, thick, light);
        c.save();
        c.clip(face(shot, loops));
        c.fillStyle = "#2b2b2b";
        c.fillRect(0, 0, W, H);
        const turnedAway = camera.yaw !== 0;
        const cell = blocks[n].box;
        layPicture(c, shot, dpr, at(n, i), place(n, i), cell, turnedAway);
        // The page before it is still folding up and away, towards the top edge that can be seen.
        if (turned < 1) {
          const from = place(n, i - 1);
          const y = Math.max(from.y, cell.y);
          layPicture(c, shot, dpr, at(n, i - 1), { ...from, y, h: from.h * (1 - turned ** 1.6) }, cell, turnedAway);
        }
        c.fillStyle = `rgb(${VEIL.grey} ${VEIL.grey} ${VEIL.grey} / ${VEIL.thick * fast})`;
        c.fillRect(0, 0, W, H);
        c.fillStyle = `rgb(0 0 0 / ${1 - span(t, 0, 0.3)})`;
        c.fillRect(0, 0, W, H);
        if (t > SCAN[0]) {
          // White behind the line, with a soft edge. In plain steps, because the first gradient
          // on a canvas makes some graphics drivers stop for half a second.
          const steps = 24;
          const edge = (n: number) => Math.round((scan - soft + (soft * n) / steps) * dpr) / dpr;
          c.fillStyle = "#fff";
          c.fillRect(0, 0, edge(0), H);
          for (let n = 0; n < steps; n++) {
            c.fillStyle = `rgb(255 255 255 / ${1 - (n + 0.5) / steps})`;
            c.fillRect(edge(n), 0, edge(n + 1) - edge(n), H);
          }
        }
        c.restore();
      }

      if (t > SCAN[0] && t < SCAN[1]) {
        const reach = (lockup.bottom - lockup.top) * 0.07;
        const from = lockup.top - reach;
        const long = lockup.bottom - lockup.top + 2 * reach;
        const strength = Math.min(1, 6 * span(t, SCAN[0], SCAN[1]), 6 * (1 - span(t, SCAN[0], SCAN[1])));
        // Each layer is shorter than the last, so the ends fade out.
        for (let n = 0; n < 8; n++) {
          c.fillStyle = `rgb(255 255 255 / ${0.35 * strength})`;
          c.fillRect(scan - 1, from + (reach * n) / 8, 2, long - (2 * reach * n) / 8);
        }
      }
      // The line uncovers the words as well.
      names.forEach((name, n) => {
        const { x, w } = blocks[n].box;
        name.style.clipPath = `inset(-10% ${100 * (1 - span(scan, x, x + w))}% -10% 0)`;
      });
    };

    const bare = () => names.forEach((name) => name.style.removeProperty("clip-path"));
    const finish = () => {
      stopped = true;
      el.dataset.state = "done";
      bare();
      sight.disconnect();
      near.disconnect();
      resize.disconnect();
      // Hands the memory back at once.
      pages.forEach((page) => (page.width = 0));
      pages = [];
      canvas.width = 0;
    };
    const tick = (now: number) => {
      // Clamped, so a slow phone plays it slower instead of skipping parts of it.
      t += Math.min(0.05, (now - before) / 1000);
      before = now;
      if (t >= END) return finish();
      paint();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (stopped || frame || !seen || pages.length < 2) return;
      measure();
      t = 0;
      before = performance.now();
      el.dataset.state = "play";
      frame = requestAnimationFrame(tick);
    };
    const rewind = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      el.dataset.state = "wait";
      bare();
    };

    const prepare = async () => {
      if (making) return;
      making = true;
      const { width, height } = canvas.getBoundingClientRect();
      const k = Math.min(1, 1100 / Math.max(width, height)) * (Math.max(width, height) < 1000 ? 1.25 : 1);
      const made = await makePages(Math.round(width * k), Math.round(height * k), pictures(height > width), () => stopped);
      if (stopped) return;
      pages = made;
      if (pages.length < 2) return finish();
      start();
    };

    el.dataset.state = "wait";
    const near = new IntersectionObserver(([e]) => e.isIntersecting && void prepare(), { rootMargin: "120% 0px" });
    const sight = new IntersectionObserver(
      ([e]) => {
        seen = e.intersectionRatio >= 0.6;
        if (seen) start();
        else if (!e.isIntersecting && frame) rewind();
      },
      { threshold: [0, 0.6] },
    );
    const resize = new ResizeObserver(() => frame && measure());
    near.observe(el);
    sight.observe(el);
    resize.observe(canvas);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      near.disconnect();
      sight.disconnect();
      resize.disconnect();
      delete el.dataset.state;
      bare();
    };
  }, []);

  return (
    <section className="card">
      <div ref={box} className="card-screen">
        <h2 className="card-word">
          <span className="sr-only">DSCS: </span>
          <span className="card-letters" aria-hidden>
            {word.map(([name], i) => (
              <svg key={i} data-letter={name} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="currentColor">
                <path d={letters[name]} />
              </svg>
            ))}
          </span>
          <span className="card-names">
            {word.map(([, meaning], i) => (
              <span key={i} data-name>
                {meaning}{" "}
              </span>
            ))}
          </span>
        </h2>
        <canvas ref={sheet} className="card-film" aria-hidden />
      </div>
    </section>
  );
}
