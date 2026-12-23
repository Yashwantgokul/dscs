"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { stage } from "@/three/stage";

const load = () => import("@/three/Scene");
// Fetch alongside the page's own scripts rather than after them.
if (typeof window !== "undefined") void load();
const Scene = dynamic(load, { ssr: false });

const fallback = () => {
  // Set as well as announced: the intro may not be listening yet.
  stage.ready = true;
  document.documentElement.classList.add("no-webgl");
  window.dispatchEvent(new Event("stage:ready"));
};

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    fallback();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function StageCanvas() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      stage.reduced = query.matches;
    };
    sync();
    query.addEventListener("change", sync);
    // The home page's intro reveals the stage itself; everywhere else it is immediate.
    if (!document.querySelector("[data-intro]")) stage.revealed = true;

    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      setOk(true);
    } else fallback();
    return () => query.removeEventListener("change", sync);
  }, []);
  return ok ? (
    <Guard>
      <Scene />
    </Guard>
  ) : null;
}
