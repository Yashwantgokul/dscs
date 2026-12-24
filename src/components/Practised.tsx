"use client";

import { useEffect, useRef, useState } from "react";
import { Slot } from "./Slot";
import { Band } from "./ui";
import type { SlotConfig } from "@/three/stage";

/** The film has four shots of this many seconds, and the headline ends on a different word in each. */
const SHOT = 3;
const words = ["studied.", "broken.", "fixed.", "practised."];
const LAST = words.length - 1;

/**
 * Opening of the About page: a silent film behind the headline, with Sentinel in front.
 * Phones, data saver and reduced motion get a still and the finished sentence instead.
 */
export function Practised({ lead, config, poster }: { lead: string; config: SlotConfig; poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [film, setFilm] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [paused, setPaused] = useState(false);
  const [word, setWord] = useState(LAST);

  // The film is only fetched where it will play, and after everything the page needs first.
  useEffect(() => {
    const suits = matchMedia("(min-width: 64rem) and (prefers-reduced-motion: no-preference)");
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const decide = () => {
      setFilm(suits.matches && !saving);
      if (!suits.matches) {
        setRolling(false);
        setWord(LAST);
      }
    };
    if (document.readyState === "complete") decide();
    else window.addEventListener("load", decide, { once: true });
    suits.addEventListener("change", decide);
    return () => {
      window.removeEventListener("load", decide);
      suits.removeEventListener("change", decide);
    };
  }, []);

  // Plays only while it can be seen.
  useEffect(() => {
    const el = video.current;
    if (!film || !el) return;
    el.muted = true;
    const watch = new IntersectionObserver(([seen]) => {
      if (seen.isIntersecting && !paused) el.play().catch(() => {});
      else el.pause();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [film, paused]);

  // The word follows the frame on screen, so the two cannot drift apart.
  useEffect(() => {
    if (!rolling) return;
    let frame = 0;
    const follow = () => {
      const el = video.current;
      if (el) setWord(Math.min(LAST, Math.floor(el.currentTime / SHOT)));
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [rolling]);

  return (
    <Band
      tone="dark"
      className="grid min-h-[100svh] items-center gap-x-10 pt-24 pb-20 lg:grid-cols-[1.15fr_1fr]"
      backdrop={
        <>
          <picture>
            <source media="(min-width: 64rem)" srcSet="/film/practised.webp" />
            <img src="/film/practised-tall.webp" alt="" className="film" />
          </picture>
          {film && (
            <video
              ref={video}
              src="/film/practised.mp4"
              className="film film-moving"
              data-rolling={rolling}
              onPlaying={() => setRolling(true)}
              onError={() => {
                setFilm(false);
                setRolling(false);
                setWord(LAST);
              }}
              muted
              loop
              playsInline
              preload="auto"
              tabIndex={-1}
            />
          )}
          <div className="film-shade" />
        </>
      }
    >
      <div className="order-2 min-w-0 lg:order-1">
        <h1 className="display text-[length:var(--text-display)]">
          <span className="sr-only">Cybersecurity, practised.</span>
          <span aria-hidden className="block">
            Cybersecurity,
          </span>
          <span aria-hidden className="film-words">
            {words.map((text, i) => (
              <span key={text} data-on={i === word}>
                {text}
              </span>
            ))}
          </span>
        </h1>
        <p className="lead mt-8">{lead}</p>
      </div>
      <Slot config={config} poster={poster} className="order-1 h-[44svh] lg:order-2 lg:h-[76svh]" />
      {film && (
        <button type="button" className="link absolute bottom-7 left-[var(--gutter)] text-sm" onClick={() => setPaused(!paused)}>
          {paused ? "Play film" : "Pause film"}
        </button>
      )}
    </Band>
  );
}
