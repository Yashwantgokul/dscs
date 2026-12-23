"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function SmoothScroll() {
  const lenis = useRef<Lenis | null>(null);
  const path = usePathname();
  const lastPath = useRef(path);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const instance = new Lenis({ autoRaf: true, lerp: 0.12, anchors: { offset: -96 } });
    lenis.current = instance;
    const lock = (e: Event) => ((e as CustomEvent<boolean>).detail ? instance.stop() : instance.start());
    window.addEventListener("menu:open", lock);
    return () => {
      window.removeEventListener("menu:open", lock);
      instance.destroy();
      lenis.current = null;
    };
  }, []);

  useEffect(() => {
    // Only on navigation: a refresh should keep the reader where they were.
    if (lastPath.current === path) return;
    lastPath.current = path;
    if (!window.location.hash) lenis.current?.scrollTo(0, { immediate: true, force: true });
  }, [path]);

  return null;
}
