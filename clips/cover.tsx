/** The fist bump on the brochure's cover, with nothing behind it. `cover.json` holds the pose and the camera. */

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { Fig } from "./cover-robot";
const C = (window as any).CFG;
let n = 0;
function Shot() { useFrame(({ gl, scene, camera }) => { gl.render(scene, camera); if (++n === 12) (window as any).DONE = true; }, 1); return null; }
createRoot(document.getElementById("r")!).render(
  <Canvas camera={{ position: C.cam, fov: C.fov, near: 1, far: 90 }} dpr={1} shadows={{ type: THREE.PCFShadowMap }}
    onCreated={({ camera }: any) => { camera.lookAt(...(C.at as [number, number, number])); C.tile && camera.setViewOffset(...C.tile); }}
    gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}>
    <Environment resolution={1024} frames={1}>
      <color attach="background" args={["#1c1c1c"]} />
      <Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[9, 5, 1]} />
      <Lightformer form="rect" intensity={3.4} position={[-6, 1.5, -1]} rotation-y={Math.PI / 2} scale={[3, 7, 1]} />
      <Lightformer form="rect" intensity={3.4} position={[6, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[3, 7, 1]} />
      <Lightformer form="rect" intensity={1.3} position={[0, 2.5, 7]} rotation-y={Math.PI} scale={[4, 1.2, 1]} />
      <Lightformer form="rect" color="#000" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
    </Environment>
    <directionalLight position={[-2, 5.5, 6]} intensity={1.1} castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={6}>
      <orthographicCamera attach="shadow-camera" args={[-4, 4, 4, -4, 0.1, 20]} />
    </directionalLight>
    <directionalLight position={[-5, 3, -5]} intensity={C.rim} />
    <directionalLight position={[5, 3, -5]} intensity={C.rim} />
    <Fig cfg={C.left} /><Fig cfg={C.right} />
    <Shot />
  </Canvas>);
