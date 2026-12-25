"use client";

import { getImageProps } from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { framesOf, showcase } from "@/content/site";
import { drawSides, face, layPicture, look, type Camera, type Rect } from "@/lib/block";
import { HEIGHT, STEM, letters, loopsOf, type Loop } from "@/lib/letters";
import { makePages, type Picture } from "@/lib/pages";

/** The only page the film plays on. Everywhere else the footer is simply there. */
const PLAYS_ON = "/";
/** Seconds each page stays: a slow start, a blur, and a slow stop on the last one. */
const STAYS = [0.42, 0.3, 0.22, 0.17, 0.13, 0.11, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.11, 0.12, 0.13, 0.15, 0.18, 0.24];
const CUTS = STAYS.reduce<number[]>((at, stay) => [...at, at[at.length - 1] + stay], [0]);
/** From this page on, all four letters look out on the same picture. */
const SHARED = STAYS.length;
/** When the camera moves, when the logo starts to draw itself, when the scan line crosses, and when it is all over. */
const MOVE = [0.95, 3.35];
const PRINT = 2.5;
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
  { src: "/film/typing.webp", x: 0.42 },
  { src: "/film/cheer.webp", x: 0.48 },
  { src: "/film/bump.webp", x: 0.45 },
];
/** The page the letters come to rest on: five faces in a row. */
const closing: Picture = { src: "/film/people.webp", x: 0.39, y: 0.27, zoom: 1.45 };

function pictures(): Picture[] {
  const event = showcase[0] && framesOf(showcase[0]);
  const photos = event?.real
    ? event.frames.slice(0, 7).map((f) => ({ src: getImageProps({ src: f.src!, alt: "", width: 640, height: Math.round((640 * f.height) / f.width) }).props.src }))
    : [];
  return [...photos, ...stills.slice(0, Math.max(0, stills.length - photos.length)), closing];
}

/** The footer's word as shapes, each letter exactly where the text has it, in pixels from `home`. */
function measure(word: HTMLElement, home: DOMRect) {
  const style = getComputedStyle(word);
  const size = parseFloat(style.fontSize);
  const unit = size / 1000;
  const pen = document.createElement("canvas").getContext("2d")!;
  pen.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("D");
  const line = word.getBoundingClientRect();
  const baseline = line.top + (line.height - up - down) / 2 + up - home.top;

  const blocks = [...word.textContent!].map((letter, i) => {
    const range = document.createRange();
    range.setStart(word.firstChild!, i);
    range.setEnd(word.firstChild!, i + 1);
    const left = range.getBoundingClientRect().left - home.left;
    const loops = loopsOf(letters[letter as keyof typeof letters]).map((loop): Loop => loop.map(([x, y]) => [left + x * unit, baseline + y * unit]));
    const xs = loops[0].map(([x]) => x);
    const ys = loops[0].map(([, y]) => y);
    const box: Rect = { x: Math.min(...xs), y: Math.min(...ys), w: 0, h: 0 };
    box.w = Math.max(...xs) - box.x;
    box.h = Math.max(...ys) - box.y;
    return { left, box, loops };
  });
  const last = blocks[blocks.length - 1].box;
  const whole: Rect = { x: blocks[0].box.x, y: baseline - HEIGHT * unit, w: last.x + last.w - blocks[0].box.x, h: HEIGHT * unit };
  const stem = { x: blocks[0].left + (STEM.x + STEM.width / 2) * unit, y: baseline + STEM.y * unit, w: STEM.width * unit, h: STEM.height * unit };
  return { blocks, whole, stem };
}

/**
 * The end of every page, with a film on the home page only. When the footer is scrolled to, pages flip past; the camera backs
 * out of them and swings low along the letters D S C S, which the pages turn out to be
 * inside; it settles in front of the footer, the logo draws itself beside the word, and a
 * scan line leaves the letters white. It plays once per visit to the page, and starts over
 * if it is left halfway.
 *
 * The page ships with the finished footer, so that is also what anyone without scripts or
 * with reduced motion sees. The canvas only lies over it while the film runs.
 */
export function SignOff({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const path = usePathname();
  const first = useRef(true);

  useEffect(() => {
    const el = ref.current!;
    const canvas = sheet.current!;
    const footer = el.closest("footer")!;
    const word = el.querySelector<HTMLElement>(".sign-word > span")!;
    const c = canvas.getContext("2d");
    const opening = first.current;
    first.current = false;
    if (path !== PLAYS_ON || !c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen as the site loads: do not take away what has been seen.
    if (opening && scrollY > 0 && footer.getBoundingClientRect().top < innerHeight * 0.6) return;

    let pages: HTMLCanvasElement[] = [];
    let making = false;
    let failed = false;
    let stopped = false;
    let seen = false;
    let frame = 0;
    let t = 0;
    let before = 0;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let { blocks, whole, stem } = { blocks: [], whole: {}, stem: {} } as unknown as ReturnType<typeof measure>;
    const fit = () => {
      const home = canvas.getBoundingClientRect();
      W = home.width;
      H = home.height;
      // Sharp enough for a phone, without asking a 4K screen for eight million pixels.
      dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, W * H)));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ({ blocks, whole, stem } = measure(word, home));
    };

    /** The camera's path: out of the D's upright, low along the word, and back to where the page is seen as it is. */
    const film = (u: number): Camera & { lens: number; close: number } => {
      const lens = 0.95 * Math.max(W, H);
      // Near enough for the upright to fill the screen.
      const close = 1 / (1.06 * Math.max(W / stem.w, H / stem.h));
      // The word is small in the footer; on the way the camera stays near enough for it to be big.
      // Not so near that a low, wide footer cuts the letters off.
      const beside = Math.max(close * 1.5, 0.52 * Math.min(1, W / H + 0.25) * Math.max(1, W / H / 2.7) * (whole.w / (0.78 * W)));
      const out = smooth(span(u, 0, 0.42));
      const back = smooth(span(u, 0.4, 1));
      const swing = smooth(span(u, 0.03, 0.42)) * (1 - smooth(span(u, 0.46, 1)));
      const near = u < 0.41 ? scale(close, beside, out) : scale(beside, 1, back);
      // First the middle of the word is in the middle of the screen; then it drifts to its own place.
      const along = smooth(span(u, 0.12, 0.7));
      const middle = { x: whole.x + whole.w / 2, y: whole.y + whole.h / 2 };
      return {
        lens,
        close,
        x: mix(stem.x, middle.x, along) + (W / 2 - middle.x) * back * near,
        y: mix(stem.y, middle.y, along) + (H / 2 - middle.y) * back * near,
        distance: lens * near,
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

      /** One letter's own page, or its share of the picture behind all four. */
      const place = (letter: number, n: number): Rect => {
        const page = at(letter, n);
        if (n >= SHARED) return cover(page, whole, 1.06);
        const cell = blocks[letter].box;
        if (letter || u >= 0.35) return cover(page, cell);
        // The first pages fill the screen, and shrink to the D as the camera backs out of it.
        const grow = smooth(span(u, 0, 0.35));
        const w = scale(W * camera.close, cell.w, grow);
        const h = scale(H * camera.close, cell.h, grow);
        const x = mix(stem.x, cell.x + cell.w / 2, grow);
        const y = mix(stem.y, cell.y + cell.h / 2, grow);
        return cover(page, { x: x - w / 2, y: y - h / 2, w, h }, 1.12 - 0.1 * span(t, 0, MOVE[0]));
      };

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalAlpha = 1;
      c.clearRect(0, 0, W, H);
      const thick = 0.42 * whole.h * (1 - smooth(span(u, 0.72, 1)));
      const light = 1 - smooth(span(u, 0.8, 1));
      const soft = whole.w * 0.1;
      const scan = whole.x - soft + (whole.w + 2 * soft) * smooth(span(t, SCAN[0], SCAN[1]));

      // Furthest first, so near letters stand in front of far ones.
      const order = blocks
        .map(({ box }, n) => ({ n, depth: shot.see(box.x + box.w / 2, box.y + box.h / 2, 0).depth }))
        .sort((a, b) => b.depth - a.depth);
      for (const { n } of order) {
        const { loops, box: cell } = blocks[n];
        if (u > 0 && thick > 0.5) drawSides(c, shot, loops, thick, light);
        c.save();
        c.clip(face(shot, loops));
        c.fillStyle = "#2b2b2b";
        c.fillRect(0, 0, W, H);
        const turnedAway = camera.yaw !== 0;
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
        const reach = whole.h * 0.12;
        const from = whole.y - reach;
        const long = whole.h + 2 * reach;
        const strength = Math.min(1, 6 * span(t, SCAN[0], SCAN[1]), 6 * (1 - span(t, SCAN[0], SCAN[1])));
        // Each layer is shorter than the last, so the ends fade out.
        for (let n = 0; n < 8; n++) {
          c.fillStyle = `rgb(255 255 255 / ${0.35 * strength})`;
          c.fillRect(scan - 1, from + (reach * n) / 8, 2, long - (2 * reach * n) / 8);
        }
      }
    };

    /** The logo draws itself, and the links come back. Timed in globals.css. */
    const print = () => {
      if (el.dataset.state !== "wait") return;
      el.dataset.state = "play";
      void Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)).then(
        () => {
          if (el.dataset.state !== "play") return;
          delete el.dataset.state;
          delete el.dataset.film;
        },
        // Left before it was finished.
        () => {},
      );
    };
    const quiet = () => {
      sight.disconnect();
      near.disconnect();
      resize.disconnect();
      footer.removeEventListener("focusin", finish);
      // Hands the memory back at once.
      pages.forEach((page) => (page.width = 0));
      pages = [];
      canvas.width = 0;
    };
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      el.dataset.film = "done";
      print();
      quiet();
    };
    const tick = (now: number) => {
      // Clamped, so a slow phone plays it slower instead of skipping parts of it.
      t += Math.min(0.05, (now - before) / 1000);
      before = now;
      if (t >= END) return finish();
      if (t >= PRINT) print();
      paint();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (stopped || frame || !seen) return;
      if (failed) {
        // No film, then. The word rises by itself.
        stopped = true;
        print();
        return quiet();
      }
      if (pages.length < 2) return;
      el.dataset.film = "roll";
      fit();
      t = 0;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const rewind = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      delete el.dataset.film;
      el.dataset.state = "wait";
    };

    const prepare = async () => {
      if (making) return;
      making = true;
      const { width, height } = footer.getBoundingClientRect();
      const k = Math.min(1, 1100 / Math.max(width, height)) * (Math.max(width, height) < 1000 ? 1.25 : 1);
      const made = await makePages(Math.round(width * k), Math.round(height * k), pictures(), () => stopped);
      if (stopped) return;
      pages = made;
      failed = pages.length < 2;
      start();
    };

    el.dataset.state = "wait";
    const near = new IntersectionObserver(([e]) => e.isIntersecting && void prepare(), { rootMargin: "120% 0px" });
    const sight = new IntersectionObserver(
      ([e]) => {
        // A footer taller than the screen can never be seen whole.
        seen = e.intersectionRect.height >= 0.75 * Math.min(e.boundingClientRect.height, innerHeight);
        if (seen) start();
        else if (!e.isIntersecting && frame) rewind();
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    const resize = new ResizeObserver(() => frame && fit());
    near.observe(footer);
    sight.observe(footer);
    resize.observe(footer);
    // Whoever has reached the links by keyboard has to see them.
    footer.addEventListener("focusin", finish);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      quiet();
      delete el.dataset.state;
      delete el.dataset.film;
    };
  }, [path]);

  return (
    <>
      <div ref={ref} className={`sign ${className ?? ""}`}>
        {children}
      </div>
      <canvas ref={sheet} className="sign-film" aria-hidden />
    </>
  );
}
