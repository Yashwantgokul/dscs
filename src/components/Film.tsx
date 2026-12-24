"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Slot } from "./Slot";
import { Band } from "./ui";
import type { SlotConfig } from "@/three/stage";

/** One switch for every film on the site, so pausing one keeps the rest still too. */
let paused = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const usePaused = () => useSyncExternalStore(subscribe, () => paused, () => false);

/** Whether films play here at all. Never with reduced motion or data saver, and only after the page has loaded. */
function useFilms(wide: boolean) {
  const [able, setAble] = useState(false);
  useEffect(() => {
    const suits = matchMedia(`(prefers-reduced-motion: no-preference)${wide ? " and (min-width: 64rem)" : ""}`);
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const decide = () => setAble(suits.matches && !saving);
    if (document.readyState === "complete") decide();
    else window.addEventListener("load", decide, { once: true });
    suits.addEventListener("change", decide);
    return () => {
      window.removeEventListener("load", decide);
      suits.removeEventListener("change", decide);
    };
  }, [wide]);
  return able;
}

export function FilmToggle({ wide = false, className = "" }: { wide?: boolean; className?: string }) {
  const still = usePaused();
  if (!useFilms(wide)) return null;
  return (
    <button
      type="button"
      className={`link ${className}`}
      onClick={() => {
        paused = !paused;
        listeners.forEach((listener) => listener());
      }}
    >
      {still ? "Play video" : "Pause video"}
    </button>
  );
}

/**
 * A silent loop over its own still, filling whatever holds it. It is fetched when it
 * first comes near the screen and plays only while it can be seen.
 */
export function Film({
  src,
  poster = src.replace(/\.mp4$/, ".webp"),
  tall,
  alt = "",
  active = true,
  wide = false,
  onTime,
}: {
  src: string;
  poster?: string;
  /** A different still for phones. */
  tall?: string;
  alt?: string;
  /** False keeps it waiting on its still. */
  active?: boolean;
  /** Only play on wide screens. */
  wide?: boolean;
  /** Called with the time of the frame on screen, or null when no film is showing. */
  onTime?: (seconds: number | null) => void;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const still = usePaused();
  const able = useFilms(wide);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [broken, setBroken] = useState(false);
  const [wanted, setWanted] = useState(false);
  const show = able && wanted && !broken;
  const play = show && seen && active && !still;

  useEffect(() => {
    const close = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "60% 0px" });
    const inside = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    close.observe(box.current!);
    inside.observe(box.current!);
    return () => {
      close.disconnect();
      inside.disconnect();
    };
  }, []);
  // Once fetched it stays, so scrolling back does not start over.
  useEffect(() => {
    if (near && active) setWanted(true);
  }, [near, active]);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    el.muted = true;
    if (play) el.play().catch(() => {});
    else el.pause();
  }, [play, show]);
  useEffect(() => {
    if (!show) setRolling(false);
  }, [show]);

  const report = useRef(onTime);
  useEffect(() => {
    report.current = onTime;
  });
  useEffect(() => {
    if (!rolling) {
      report.current?.(null);
      return;
    }
    if (!report.current) return;
    let frame = 0;
    const follow = () => {
      if (video.current) report.current?.(video.current.currentTime);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [rolling]);

  return (
    <span ref={box} className="film">
      <picture>
        {tall && <source media="(max-width: 63.99rem)" srcSet={tall} />}
        <img src={poster} alt={alt} loading={onTime ? "eager" : "lazy"} decoding="async" />
      </picture>
      {show && (
        <video ref={video} src={src} data-rolling={rolling} onPlaying={() => setRolling(true)} onError={() => setBroken(true)} muted loop playsInline preload="auto" tabIndex={-1} aria-hidden />
      )}
    </span>
  );
}

/**
 * Opening of a page with a film behind the headline and Sentinel in front.
 * With `endings`, the last word changes at every cut: the film has one shot per word.
 */
export function FilmHero({
  film,
  title,
  endings,
  shot = 3,
  lead,
  config,
  poster,
}: {
  /** Name of the film in public/film, without its ending. */
  film: string;
  title: string;
  endings?: string[];
  /** Seconds each shot lasts. */
  shot?: number;
  lead: string;
  config: SlotConfig;
  poster: string;
}) {
  const last = endings ? endings.length - 1 : 0;
  const [word, setWord] = useState(last);
  return (
    <Band
      tone="dark"
      className="grid min-h-svh items-center gap-x-10 pt-24 pb-20 lg:grid-cols-[1.15fr_1fr]"
      backdrop={
        <>
          <Film
            src={`/film/${film}.mp4`}
            tall={`/film/${film}-tall.webp`}
            wide
            // The word follows the frame on screen, so the two cannot drift apart.
            onTime={(t) => setWord(t === null ? last : Math.min(last, Math.floor(t / shot)))}
          />
          <span className="film-shade" />
        </>
      }
    >
      <div className="order-2 min-w-0 lg:order-1">
        <h1 className="display text-[length:var(--text-display)]">
          {endings ? (
            <>
              <span className="sr-only">{`${title} ${endings[last]}`}</span>
              <span aria-hidden className="block">
                {title}
              </span>
              <span aria-hidden className="film-words">
                {endings.map((text, i) => (
                  <span key={text} data-on={i === word}>
                    {text}
                  </span>
                ))}
              </span>
            </>
          ) : (
            title
          )}
        </h1>
        <p className="lead mt-8">{lead}</p>
      </div>
      <Slot config={config} poster={poster} className="order-1 h-[44svh] lg:order-2 lg:h-[76svh]" />
      <FilmToggle wide className="absolute text-sm bottom-7 left-[var(--gutter)]" />
    </Band>
  );
}
