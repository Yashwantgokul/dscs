"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { live } from "./live";
import { fly } from "./flight";
import { LANDING, advanceOpening, opening, openingFrame, span } from "./opening";
import { inkFor } from "./print";
import { damp, stage, type SlotConfig, type SlotEntry } from "./stage";

/** Where a scene wants the logo: 0 on the hoodie, 1 out in the scene. Follows the scroll. */
function wanted({ config, top }: SlotEntry) {
  // Sections are only held on wide screens; see `.hold` in globals.css.
  const hold = window.innerWidth >= 1024 ? (config.hold ?? 0) : 0;
  if (config.worn === "release") return stage.reduced ? 0 : span(-top, 0.02, hold ? hold * 0.95 : 0.44);
  if (config.worn === "return") return stage.reduced ? 0 : span(top, hold ? -hold * 0.85 : 0.06, hold ? 0.25 : 0.5);
  return 1;
}

/**
 * Turns page layout into scene state. The slot whose zone crosses the middle
 * of the viewport leads; weights ease between slots, so every hand-over
 * (scrolling, or navigating to another page) is one continuous movement.
 */
export function Director() {
  const lead = useRef<SlotEntry | null>(null);
  const settled = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    advanceOpening(dt);
    const film = openingFrame();
    const W = state.size.width;
    const H = state.size.height;
    const world = state.viewport.getCurrentViewport(state.camera, [0, 0, 0]);
    const unit = world.height / H;

    let best: SlotEntry | null = null;
    let bestDistance = Infinity;
    for (const slot of stage.slots) {
      if (slot.removed) continue;
      const rect = slot.el.getBoundingClientRect();
      if (rect.width === 0) continue;
      const zone = slot.zone.getBoundingClientRect();
      slot.at = [
        (rect.left + rect.width / 2 - W / 2) * unit,
        -(rect.top + rect.height / 2 - H / 2) * unit,
        (Math.min(rect.width * 1.03, rect.height) / 2) * unit,
      ];
      slot.top = zone.top / H;
      slot.progress = Math.min(1, Math.max(0, (H / 2 - zone.top) / Math.max(1, zone.height)));
      const distance = slot.config.opening ? -1 : zone.top > H / 2 ? zone.top - H / 2 : zone.bottom < H / 2 ? H / 2 - zone.bottom : 0;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = slot;
      }
    }
    if (best) lead.current = best;

    let total = 0;
    for (const slot of stage.slots) {
      const to = slot === lead.current && !slot.removed ? 1 : 0;
      slot.weight = stage.reduced ? to : damp(slot.weight, to, 4.6, dt);
      if (slot.removed && slot.weight < 0.002) {
        stage.slots.delete(slot);
        continue;
      }
      total += slot.weight;
    }
    if (total === 0) {
      live.anything = false;
      return;
    }

    const r = { x: 0, y: 0, z: 0, scale: 0, tilt: 0, turn: 0, spin: 0, roll: 0, flow: 0 };
    const p = { weight: 0, x: 0, y: 0, scale: 0 };
    const s = { x: 0, y: 0, scale: 0, turn: 0 };
    let dark = 0;
    let onScreen = false;
    let byteScale = 0;
    const exit = world.width / 2 + 1.6;

    for (const slot of stage.slots) {
      const w = slot.weight / total;
      if (w < 0.0005) continue;
      const [x, y, half] = slot.at;
      const c = slot.config;
      const ridge: NonNullable<SlotConfig["ridge"]> = c.opening ? { scale: H > W ? 0.95 : 0.76 } : (c.ridge ?? {});
      const k = half / 1.32;
      if (Math.abs(y) - half * 1.5 < world.height / 2) onScreen = true;
      // Nearer objects drift outwards in perspective; pull them back over the slot.
      const depth = 1 - (ridge.z ?? 0) / state.camera.position.z;
      r.x += w * (x + (ridge.x ?? 0) * half) * depth;
      r.y += w * (y + (ridge.y ?? 0) * half) * depth;
      r.z += w * (ridge.z ?? 0);
      r.scale += w * k * (ridge.scale ?? 1);
      r.tilt += w * (ridge.tilt ?? 0);
      r.turn += w * ((ridge.turn ?? 0) + (stage.reduced ? 0 : (slot.progress - 0.5) * (c.scrollTurn ?? 0) + Math.sin(state.clock.elapsedTime * 0.7) * (ridge.sway ?? 0)));
      r.spin += w * (ridge.spin ?? 0);
      r.roll += w * (ridge.roll ?? 0);
      r.flow += w * (c.flow ?? 0);
      dark += w * (c.tone === "dark" ? 1 : 0);
      if (c.plates) p.weight += w;
      const body = c.byte;
      s.x += w * (body ? x + (body.x ?? 0) * half : exit);
      s.y += w * (y + (body?.y ?? 0) * half);
      s.turn += w * (body?.turn ?? -0.6);
      if (body) {
        s.scale += w * (half / 1.32) * (body.scale ?? 1);
        byteScale += w;
      }
    }

    live.anything = onScreen;
    live.dark = dark;
    // The mark flies to the hoodie from where the film left it.
    const flying = opening.landing >= 0 && opening.landing < LANDING.flight;
    if (!flying) Object.assign(live.ridge, r);
    live.ridge.form = opening.playing ? film.form : flying ? "fingerprint" : lead.current!.config.form;

    const out = opening.playing ? 1 : opening.landing >= 0 ? 0 : wanted(lead.current!);
    // Trails the scroll just enough to smooth the steps of a mouse wheel.
    live.out = stage.reduced || opening.landing >= 0 || !settled.current || Math.abs(out - live.out) < 5e-4 ? out : damp(live.out, out, 7, dt);
    settled.current = stage.revealed;
    const l = opening.landing;
    Object.assign(live.print, inkFor(live.out, l));
    live.print.admire = l >= 0 ? span(l, 0.9, 1.3) * (1 - span(l, 2, 2.6)) : lead.current!.config.worn ? Math.sin(Math.PI * span(live.out, 0, 0.5)) : 0;
    Object.assign(live.plates, { weight: p.weight, x: r.x, y: r.y, scale: r.scale });
    live.byte.x = s.x;
    live.byte.y = s.y;
    live.byte.turn = s.turn;
    if (byteScale > 0.01) live.byte.scale = s.scale / byteScale;
    live.byte.present = s.x < exit - 0.05 && onScreen;
    const reacting = stage.reaction.pose && performance.now() < stage.reaction.until;
    live.byte.pose = reacting ? stage.reaction.pose! : (lead.current!.config.worn && live.out > 0.12 ? "present" : (lead.current!.config.byte?.pose ?? "idle"));

    // Without a cursor (touch, or an idle mouse) the gaze wanders on its own.
    const t = state.clock.elapsedTime;
    const idle = !stage.pointer.seen || performance.now() - stage.pointer.last > 6000;
    const px = idle ? Math.sin(t * 0.43) * 0.45 + Math.sin(t * 0.17) * 0.25 : stage.pointer.x;
    const py = idle ? Math.sin(t * 0.31) * 0.2 : stage.pointer.y;
    live.look.x = stage.reduced ? 0 : damp(live.look.x, px, 5, dt);
    live.look.y = stage.reduced ? 0 : damp(live.look.y, py, 5, dt);

    if (opening.playing) fly(W / H);
  });

  return null;
}
