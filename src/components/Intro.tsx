"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";
import { stage } from "@/three/stage";

const KEY = "dscs-intro-seen";

/**
 * The opening. The print draws itself from the bottom up, then travels to where
 * the chrome one is waiting behind Sentinel, and the two are swapped in place.
 */
export function Intro() {
  const [gone, setGone] = useState(stage.revealed);
  const root = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage.revealed) return;
    const html = document.documentElement;
    const finish = () => {
      stage.revealed = true;
      setGone(true);
      html.classList.add("intro-done");
      try {
        localStorage.setItem(KEY, "1");
      } catch {}
    };
    if (html.classList.contains("intro-skip")) {
      finish();
      return;
    }

    const began = performance.now();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const leave = () => {
      if (cancelled) return;
      const from = mark.current?.getBoundingClientRect();
      const to = document.querySelector("[data-hero-slot]")?.getBoundingClientRect();
      if (!from || !to || !root.current) return finish();
      // Matches the hero's ridge placement: scale 1.18 at z -1.6 from a camera at 12.
      const half = Math.min(to.width * 1.03, to.height) / 2;
      const depth = 12 / 13.6;
      const height = ((half / 1.32) * 1.18 * 2.68) * depth;
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const options = { duration: 950, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" as const };
      const travel = mark.current!.animate(
        [{ transform: "none", color: "#050505" }, { transform: `translate(${dx}px, ${dy}px) scale(${height / from.height})`, color: "#8a8a8a" }],
        options,
      );
      travel.onfinish = () => {
        if (cancelled) return;
        stage.predrawn = true;
        stage.revealed = true;
        html.classList.add("intro-done");
        root.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" }).finished.then(finish, finish);
      };
    };
    const ready = () => {
      timer = setTimeout(leave, Math.max(0, 2000 - (performance.now() - began)));
    };
    if (stage.ready) ready();
    else window.addEventListener("stage:ready", ready, { once: true });
    // Never hold the page hostage to a slow GPU or a failed download.
    const giveUp = setTimeout(() => !stage.revealed && finish(), 9000);

    const skip = () => finish();
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("wheel", skip, { once: true, passive: true });
    window.addEventListener("touchmove", skip, { once: true, passive: true });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(giveUp);
      window.removeEventListener("stage:ready", ready);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, [gone]);

  if (gone) return null;
  return (
    <div ref={root} data-intro className="intro fixed inset-0 z-[60] grid place-items-center bg-[#f1f1f1]">
      <div ref={mark} className="intro-mark h-[min(52vh,72vw)]">
        <Mark variant="full" className="h-full" />
      </div>
      <button
        type="button"
        onClick={() => {
          stage.revealed = true;
          document.documentElement.classList.add("intro-done");
          setGone(true);
        }}
        className="absolute right-[var(--gutter)] bottom-8 text-sm underline-offset-4 hover:underline"
      >
        Skip intro
      </button>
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
