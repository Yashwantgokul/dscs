"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { PLATE_Y } from "./forms";
import { live } from "./live";
import { damp, stage } from "./stage";

/** The four application layers the request path runs through. */
export function Plates() {
  const root = useRef<THREE.Group>(null);
  const plates = useRef<(THREE.Group | null)[]>([]);
  const materials = useMemo(
    () =>
      PLATE_Y.map(
        () =>
          new THREE.MeshPhysicalMaterial({
            color: "#9a9a9a",
            metalness: 0.1,
            roughness: 0.12,
            clearcoat: 1,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
      ),
    [],
  );
  const edges = useMemo(() => PLATE_Y.map(() => new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0 })), []);
  const outline = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 0.86;
    const r = 0.12;
    shape.moveTo(-w + r, -w);
    shape.lineTo(w - r, -w).absarc(w - r, -w + r, r, -Math.PI / 2, 0, false);
    shape.lineTo(w, w - r).absarc(w - r, w - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-w + r, w).absarc(-w + r, w - r, r, Math.PI / 2, Math.PI, false);
    shape.lineTo(-w, -w + r).absarc(-w + r, -w + r, r, Math.PI, Math.PI * 1.5, false);
    return new THREE.BufferGeometry().setFromPoints(shape.getPoints(12)).rotateX(Math.PI / 2);
  }, []);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const p = live.plates;
    g.visible = p.weight > 0.01;
    if (!g.visible) return;
    g.position.set(p.x, p.y, live.ridge.z);
    g.scale.setScalar(p.scale);
    g.rotation.set(live.ridge.tilt - live.look.y * 0.06, live.ridge.turn + live.look.x * 0.12, 0);
    const rate = stage.reduced ? 1000 : 7;
    plates.current.forEach((plate, i) => {
      if (!plate) return;
      const chosen = stage.plate === i;
      const s = damp(plate.scale.x, chosen ? 1.1 : 1, rate, dt);
      plate.scale.set(s, 1, s);
      plate.position.y = PLATE_Y[i] + (1 - p.weight) * (i - 1.5) * -0.5;
      materials[i].opacity = damp(materials[i].opacity, p.weight * (chosen ? 0.5 : 0.17), rate, dt);
      edges[i].opacity = damp(edges[i].opacity, p.weight * (chosen ? 1 : 0.42), rate, dt);
    });
  });

  return (
    <group ref={root} visible={false}>
      {PLATE_Y.map((y, i) => (
        <group key={y} position={[0, y, 0]} ref={(el) => { plates.current[i] = el; }}>
          <RoundedBox args={[1.72, 0.05, 1.72]} radius={0.024} smoothness={3} material={materials[i]} />
          <lineLoop geometry={outline} material={edges[i]} position={[0, 0.026, 0]} />
        </group>
      ))}
    </group>
  );
}
