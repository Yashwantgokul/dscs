"use client";

import { useEffect, useRef, useState } from "react";
import { MARK_VIEWBOX, fingerprint, toPath } from "@/lib/mark";

const CLICKABLE = "a[href], button:not(:disabled), summary, select, [role='button']";
const TYPING = "input, textarea";
const ridges = fingerprint({ rings: 4, inner: 0.3, spacing: 0.185, breaks: true });

/**
 * A fingerprint sensor around the pointer. The dot is the real cursor, set in CSS,
 * so it never lags; only this ring trails it. Over anything clickable the ring
 * opens into the DSCS print, and a press sweeps a scan line through it.
 * Elements with data-cursor="View" get a disc with that word instead of the print.
 */
export function Cursor() {
  const [on, setOn] = useState(false);
  const ring = useRef<HTMLDivElement>(null);

  // Only for a real mouse, and only for people who are happy with movement.
  useEffect(() => {
    const fits = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
    const decide = () => setOn(fits.matches);
    decide();
    fits.addEventListener("change", decide);
    return () => fits.removeEventListener("change", decide);
  }, []);

  useEffect(() => {
    const el = ring.current;
    if (!on || !el) return;
    const html = document.documentElement;
    html.classList.add("scanner");
    const word = el.querySelector<HTMLElement>(".scan-word")!;
    const to = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let raf = 0;
    let last = 0;

    // The browser's top layer keeps the ring above menus and photo viewers too.
    const surface = () => {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    };
    surface();

    const follow = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ease = 1 - Math.exp(-20 * dt);
      at.x += (to.x - at.x) * ease;
      at.y += (to.y - at.y) * ease;
      const there = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.15;
      if (there) Object.assign(at, to);
      el.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, 0)`;
      // Rest once it has caught up, so a still mouse costs nothing.
      raf = there ? 0 : requestAnimationFrame(follow);
    };
    const show = (state: string) => {
      if (el.dataset.state !== state) el.dataset.state = state;
    };
    const read = (target: EventTarget | null) => {
      const node = target instanceof Element ? target : null;
      const hit = node?.closest<HTMLElement>(CLICKABLE);
      if (node?.closest(TYPING)) show("away");
      else show(hit ? "scan" : "idle");
      // Beside small things, so the print never covers the words on them.
      if (hit) el.toggleAttribute("data-beside", hit.getBoundingClientRect().height < 120);
      const label = hit?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
      if (label) word.textContent = label;
      el.toggleAttribute("data-word", Boolean(label));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return show("away");
      to.x = e.clientX;
      to.y = e.clientY;
      if (el.dataset.state === "away") {
        Object.assign(at, to);
        read(e.target);
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(follow);
      }
    };
    const over = (e: PointerEvent) => e.pointerType !== "touch" && read(e.target);
    const leave = () => show("away");
    const press = (e: PointerEvent) => {
      if (e.pointerType === "touch" || el.dataset.state !== "scan") return;
      el.querySelector(".scan-line")!.animate(
        [{ transform: "translateY(-34px)", opacity: 1 }, { transform: "translateY(34px)", opacity: 1 }],
        { duration: 420, easing: "cubic-bezier(.45,0,.3,1)" },
      );
      el.querySelector(el.hasAttribute("data-word") ? ".scan-word" : ".scan-print")!.animate([{ transform: "scale(1)" }, { transform: "scale(0.84)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
    };
    const layered = (e: Event) => (e as CustomEvent<boolean>).detail && surface();

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("menu:open", layered);
    html.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      html.classList.remove("scanner");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("menu:open", layered);
      html.removeEventListener("pointerleave", leave);
    };
  }, [on]);

  if (!on) return null;
  return (
    <div ref={ring} popover="manual" data-state="away" className="scan" aria-hidden>
      <span className="scan-ring" />
      <span className="scan-print">
        <svg viewBox={MARK_VIEWBOX} fill="none" stroke="currentColor" strokeWidth={0.062} strokeLinecap="round">
          {ridges.map((ridge, i) => (
            <path key={i} d={toPath(ridge.points, 26)} pathLength={1} style={{ transitionDelay: `${(i % 5) * 22}ms` }} />
          ))}
        </svg>
        <span className="scan-window">
          <span className="scan-line" />
        </span>
      </span>
      <span className="scan-word" />
    </div>
  );
}
