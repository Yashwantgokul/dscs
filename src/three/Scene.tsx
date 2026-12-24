"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Constellation } from "./Constellation";
import { Director } from "./Director";
import { live } from "./live";
import { Plates } from "./Plates";
import { Press } from "./Press";
import { Ridges } from "./Ridges";
import { Sentinel } from "./Sentinel";
import { stage } from "./stage";

/**
 * Renders by hand so the GPU rests whenever no 3D is on screen. Shaders are
 * compiled in the background first; the page stays responsive and shows the
 * still images meanwhile.
 */
function Renderer() {
  const compiling = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    if (!stage.ready) {
      if (!compiling.current) {
        compiling.current = true;
        const done = () => {
          stage.ready = true;
          window.dispatchEvent(new Event("stage:ready"));
        };
        gl.compileAsync(scene, camera).then(done, done);
      }
      return;
    }
    gl.domElement.style.visibility = live.anything ? "visible" : "hidden";
    if (live.anything) gl.render(scene, camera);
    if (!stage.live && stage.revealed) {
      stage.live = true;
      document.documentElement.classList.add("stage-live");
    }
  }, 1);
  return null;
}

/** A photographic studio in greyscale: soft boxes against a dark room, for crisp chrome. */
function Studio() {
  // The room is photographed once. If the graphics driver resets, the photograph is lost, so take another.
  const canvas = useThree((state) => state.gl.domElement);
  const [take, setTake] = useState(0);
  useEffect(() => {
    const again = () => setTake((n) => n + 1);
    canvas.addEventListener("webglcontextrestored", again);
    return () => canvas.removeEventListener("webglcontextrestored", again);
  }, [canvas]);
  return (
    <>
      <Environment key={take} resolution={256} frames={1}>
        <color attach="background" args={["#3b3b3b"]} />
        <Lightformer form="rect" intensity={3.2} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[9, 6, 1]} />
        <Lightformer form="rect" intensity={2.6} position={[-6, 1.5, 3]} rotation-y={Math.PI / 2.4} scale={[3, 7, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[6, 0.5, 2]} rotation-y={-Math.PI / 2.2} scale={[1.4, 7, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[2.5, 2.5, 7]} rotation-y={Math.PI} scale={[3, 1.2, 1]} />
        <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
      <directionalLight
        position={[-3, 5.5, 5]}
        intensity={1.25}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
        shadow-radius={6}
      >
        <orthographicCamera attach="shadow-camera" args={[-5, 5, 4, -4, 0.1, 20]} />
      </directionalLight>
    </>
  );
}

export default function Scene() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      stage.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      stage.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      stage.pointer.seen = true;
      stage.pointer.last = performance.now();
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <Canvas
      className="stage-canvas"
      style={{ position: "fixed", inset: 0, pointerEvents: "none" }}
      camera={{ position: [0, 0, 12], fov: 24, near: 1, far: 90 }}
      dpr={[1.25, 1.75]}
      shadows={{ type: THREE.PCFShadowMap }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      aria-hidden
    >
      <Director />
      <Studio />
      <Press />
      <Constellation />
      <Plates />
      <Sentinel />
      {/* After Sentinel, so lines on the hoodie follow this frame's movement. */}
      <Ridges />
      <Renderer />
    </Canvas>
  );
}
