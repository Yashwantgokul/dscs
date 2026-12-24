"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Showcase } from "@/content/site";
import type { SlotConfig } from "@/three/stage";
import { Film, FilmToggle } from "./Film";
import { Print } from "./Print";
import { Slot } from "./Slot";

/** A place in the walk. Without a photo or a clip it holds a fingerprint. */
export type Frame = { id: string; src?: string; video?: string; width: number; height: number; caption?: string };

const tunnel: SlotConfig = { form: "tunnel", tone: "dark", flow: 1, ridge: { scale: 1 } };

/** How far before the first photo the walk begins, in photos. */
const LEAD = 0.9;
const LONGEST_WALK = 14;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Slow down at each photo, hurry between them. */
const linger = (t: number) => {
  const i = Math.floor(t);
  const f = t - i;
  return i + (f < 0.5 ? 4 * f ** 3 : 1 - 4 * (1 - f) ** 3);
};

export function Picture({ frame, index, title, sizes, eager, play = true }: { frame: Frame; index: number; title: string; sizes: string; eager?: boolean; play?: boolean }) {
  const alt = frame.caption ?? `${frame.video ? "Clip" : "Photo"} ${index + 1} from ${title}`;
  if (frame.video) {
    return (
      <span className="relative block h-full w-full bg-carbon" style={{ aspectRatio: frame.width / frame.height }}>
        <Film src={frame.video} poster={frame.src} alt={frame.src ? alt : ""} active={play} />
        {/* An edge, so dark clips do not melt into the dark around them. */}
        <span className="absolute inset-0 rounded-lg shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)]" />
      </span>
    );
  }
  return frame.src ? (
    <Image
      src={frame.src}
      alt={alt}
      width={frame.width}
      height={frame.height}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      draggable={false}
      className="h-full w-full object-cover"
    />
  ) : (
    <span className="grid h-full w-full place-items-center bg-carbon text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)]" style={{ aspectRatio: frame.width / frame.height }}>
      <Print seed={index + 3} className="h-[68%] opacity-80" />
    </span>
  );
}

export function PhotoWalk({ event, frames }: { event: Showcase; frames: Frame[] }) {
  const [able, setAble] = useState(false);
  const [asGrid, setAsGrid] = useState(false);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const section = useRef<HTMLElement>(null);
  const stops = useRef<(HTMLLIElement | null)[]>([]);
  const viewer = useRef<HTMLDialogElement>(null);

  const walking = able && !asGrid;
  const real = frames.some((frame) => frame.src);
  const walk = frames.slice(0, LONGEST_WALK);
  const grid = walking ? frames.slice(LONGEST_WALK) : frames;
  const n = walk.length;

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => setAble(!calm.matches && !document.documentElement.classList.contains("no-webgl"));
    decide();
    calm.addEventListener("change", decide);
    return () => calm.removeEventListener("change", decide);
  }, []);

  useEffect(() => {
    if (!walking) return;
    const el = section.current!.firstElementChild as HTMLElement;
    let raf = 0;
    let shown = -1;
    let lookX = 0;
    let lookY = 0;
    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const box = el.getBoundingClientRect();
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (box.bottom < 0 || box.top > H) return;
      const p = clamp(-box.top / Math.max(1, box.height - H));
      const at = linger(p * (n - 1 + LEAD) - LEAD);
      lookX += (pointer.x - lookX) * 0.06;
      lookY += (pointer.y - lookY) * 0.06;

      stops.current.forEach((stop, i) => {
        if (!stop) return;
        const d = i - at;
        const visible = d < 4.5 && d > -0.8;
        const visibility = visible ? "visible" : "hidden";
        if (stop.style.visibility !== visibility) stop.style.visibility = visibility;
        if (!visible) return;
        const side = i % 2 ? -1 : 1;
        const near = clamp(1 - Math.abs(d));
        const facing = near * near * (3 - 2 * near);
        const ahead = Math.max(0, d);
        const past = Math.max(0, -d);
        const x = side * W * (0.46 * (1 - facing) + 0.3 * past) - lookX * (30 + ahead * 46);
        const y = Math.sin(i * 1.7) * H * 0.07 * (1 - facing) - lookY * (18 + ahead * 26);
        const z = past * 640 - ahead * 760;
        const turn = -side * 38 * (1 - facing) + lookX * 9 * facing;
        stop.style.transform =
          `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) ` +
          `rotateY(${turn.toFixed(2)}deg) rotateX(${(-lookY * 7 * facing).toFixed(2)}deg)`;
        stop.style.opacity = clamp(1 - past * 1.35).toFixed(3);
        (stop.lastElementChild as HTMLElement).style.opacity = clamp((ahead - 0.1) * 0.3, 0, 0.94).toFixed(3);
      });
      const now = clamp(Math.round(at), 0, n - 1);
      if (now !== shown) {
        shown = now;
        setActive(now);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [walking, n]);

  /** Walk to a photo that the keyboard has reached. */
  const goTo = (i: number) => {
    const el = section.current!.firstElementChild as HTMLElement;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((i + LEAD) / (n - 1 + LEAD)) * (el.offsetHeight - window.innerHeight) });
  };

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    viewer.current?.showModal();
    window.dispatchEvent(new CustomEvent("menu:open", { detail: true }));
    return () => {
      window.dispatchEvent(new CustomEvent("menu:open", { detail: false }));
    };
  }, [isOpen]);
  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + frames.length) % frames.length));

  const toggle = (
    <button
      type="button"
      className="link"
      onClick={() => {
        setAsGrid(!asGrid);
        requestAnimationFrame(() => section.current?.scrollIntoView({ behavior: "instant" }));
      }}
    >
      {asGrid ? "Walk through them" : "Show all at once"}
    </button>
  );

  return (
    <section ref={section} aria-label={`Photos from ${event.title}`} className="on-dark relative">
      {walking && (
        <div data-zone className="relative" style={{ height: `${(n - 1 + LEAD) * 75 + 100}svh` }}>
          <div aria-hidden className="absolute inset-0 z-0 bg-obsidian" />
          <div className="sticky top-0 z-[2] h-svh overflow-clip">
            <Slot config={tunnel} className="absolute inset-0" />
            <ul className="walk">
              {walk.map((frame, i) => (
                <li
                  key={frame.id}
                  ref={(el) => { stops.current[i] = el; }}
                  className="walk-stop"
                  data-active={active === i || undefined}
                  style={{ zIndex: n - i, aspectRatio: frame.width / frame.height, ["--ratio" as string]: frame.width / frame.height }}
                >
                  <button
                    type="button"
                    disabled={!frame.src}
                    className="block h-full w-full overflow-hidden rounded-lg"
                    onClick={() => setOpen(i)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && goTo(i)}
                  >
                    <Picture frame={frame} index={i} title={event.title} sizes="(min-width: 64rem) 56vw, 84vw" eager={i < 2} play={active === i} />
                  </button>
                  <span aria-hidden className="walk-shade" />
                </li>
              ))}
            </ul>
            <div className="absolute inset-x-0 bottom-0 z-[20] flex flex-wrap items-end justify-between gap-x-10 gap-y-2 bg-linear-to-t from-obsidian from-45% to-transparent px-[var(--gutter)] pt-14 pb-6">
              <p className="max-w-[60ch]">
                {walk[active]?.caption && <span className="block text-lg font-semibold">{walk[active].caption}</span>}
                <span className="muted">{real ? `${active + 1} of ${n}` : "Photos coming soon"}</span>
              </p>
              <div className="flex gap-7">
                {walk.some((frame) => frame.video) && <FilmToggle />}
                {real && toggle}
              </div>
            </div>
          </div>
        </div>
      )}

      {grid.length > 0 && (
        <div className="relative">
          <div aria-hidden className="absolute inset-0 z-0 bg-obsidian" />
          <div className="relative z-[2] mx-auto max-w-[1680px] px-[var(--gutter)] py-24">
            {!walking && (
              <div className="mb-8 flex gap-7">
                {able && toggle}
                {grid.some((frame) => frame.video) && <FilmToggle />}
              </div>
            )}
            <ul className="columns-1 gap-5 sm:columns-2 xl:columns-3">
              {grid.map((frame) => {
                const i = frames.indexOf(frame);
                return (
                  <li key={frame.id} className="mb-5 break-inside-avoid">
                    <button type="button" disabled={!frame.src} className="block w-full overflow-hidden rounded-lg" onClick={() => setOpen(i)}>
                      <Picture frame={frame} index={i} title={event.title} sizes="(min-width: 80rem) 33vw, (min-width: 40rem) 50vw, 100vw" />
                    </button>
                    {frame.caption && <p className="muted mt-2">{frame.caption}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <dialog
        ref={viewer}
        className="viewer"
        aria-label={`Photo from ${event.title}`}
        data-lenis-prevent
        onClose={() => setOpen(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {open !== null && (
          <>
            <div className="viewer-photo" onClick={(e) => e.target === e.currentTarget && viewer.current?.close()}>
              {frames[open].video ? (
                <video key={frames[open].id} src={frames[open].video} poster={frames[open].src} controls autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-contain" />
              ) : frames[open].src && (
                <Image key={frames[open].id} src={frames[open].src} alt={frames[open].caption ?? `Photo ${open + 1} from ${event.title}`} fill sizes="100vw" className="pointer-events-none object-contain" />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-2 px-[var(--gutter)] py-5">
              <p aria-live="polite">
                {frames[open].caption && <span className="mr-4 font-semibold">{frames[open].caption}</span>}
                <span className="muted">
                  {open + 1} of {frames.length}
                </span>
              </p>
              <div className="flex gap-7">
                <button type="button" className="link" onClick={() => step(-1)}>Previous</button>
                <button type="button" className="link" onClick={() => step(1)}>Next</button>
                <button type="button" className="link" onClick={() => viewer.current?.close()}>Close</button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
