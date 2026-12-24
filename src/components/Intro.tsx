"use client";

import { useEffect, useRef, useState } from "react";
import { Slot } from "./Slot";
import { endOpening, opening, startOpening, type Beat } from "@/three/opening";
import { stage, type SlotConfig } from "@/three/stage";

// Also read by the inline script in layout.tsx.
const KEY = "dscs-opening-seen";
const IRIS_MS = 1150;
const scene: SlotConfig = { form: "fingerprint", tone: "dark", flow: 0.7, opening: true };

/**
 * The opening. A touch on dark glass becomes a landscape, then a circuit, then
 * the DSCS mark, and the black falls away to the page. This component holds the
 * words and the backdrop; the film itself is timed in three/opening.ts.
 */
export function Intro() {
  const [gone, setGone] = useState(stage.revealed);
  const [beat, setBeat] = useState<Beat>("point");
  const finish = useRef(() => {});

  useEffect(() => {
    if (stage.revealed) return;
    const html = document.documentElement;
    let ended = false;
    let closing: ReturnType<typeof setTimeout>;

    const end = () => {
      if (ended) return;
      ended = true;
      stage.revealed = true;
      endOpening();
      html.classList.remove("intro-on");
      try {
        localStorage.setItem(KEY, "1");
      } catch {}
      setGone(true);
    };
    finish.current = end;

    if (html.classList.contains("intro-skip") || html.classList.contains("no-webgl")) {
      end();
      return;
    }
    html.classList.add("intro-on");

    const play = () => {
      if (ended) return;
      if (html.classList.contains("no-webgl")) return end();
      stage.revealed = true;
      startOpening();
    };
    const onBeat = (e: Event) => {
      const next = (e as CustomEvent<Beat>).detail;
      setBeat(next);
      if (next === "open") {
        // Let the mark leave for the page while the backdrop is still opening.
        opening.playing = false;
        closing = setTimeout(end, IRIS_MS);
      }
    };
    window.addEventListener("opening:beat", onBeat);
    if (stage.ready) play();
    else window.addEventListener("stage:ready", play, { once: true });
    // Never hold the page hostage to a slow GPU or a failed download.
    const giveUp = setTimeout(end, 18000);

    const gestures = ["keydown", "wheel", "touchmove"] as const;
    gestures.forEach((name) => window.addEventListener(name, end, { once: true, passive: true }));
    return () => {
      clearTimeout(closing);
      clearTimeout(giveUp);
      window.removeEventListener("opening:beat", onBeat);
      window.removeEventListener("stage:ready", play);
      gestures.forEach((name) => window.removeEventListener(name, end));
      html.classList.remove("intro-on");
    };
  }, []);

  if (gone) return null;
  return (
    <div data-intro data-beat={beat} className="intro">
      <div className="intro-back" aria-hidden>
        <div className="intro-point" />
        <p className="intro-title display">
          <span>Every</span>
          <span>identity</span>
          <span>has a</span>
          <span>purpose.</span>
        </p>
        {beat !== "open" && (
          <div data-zone className="absolute inset-0">
            <Slot config={scene} className="intro-slot" />
          </div>
        )}
      </div>
      <div className="intro-front">
        <p aria-hidden className="intro-name text-sm">
          Department Society of Cyber Security
        </p>
        <button
          type="button"
          onClick={() => finish.current()}
          className="pointer-events-auto absolute right-[var(--gutter)] bottom-8 text-sm underline-offset-4 hover:underline"
        >
          Skip
        </button>
      </div>
    </div>
  );
}

export function ReplayIntro() {
  return (
    <button
      type="button"
      className="link"
      onClick={() => {
        try {
          localStorage.removeItem(KEY);
        } catch {}
        window.location.href = "/";
      }}
    >
      Replay the opening
    </button>
  );
}
