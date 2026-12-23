/**
 * The opening film: Sentinel in pieces, then whole.
 *
 * `t` is the only clock. The Director advances it with clamped frame times, so a
 * slow computer plays the film slower instead of skipping parts of it. The page
 * follows along through "opening:beat" events.
 */
export type Beat = "point" | "burst" | "assemble" | "title" | "awake" | "open";

const CUES: [Beat, number][] = [
  ["open", 7.1],
  ["awake", 4.75],
  ["title", 4.0],
  ["assemble", 2.1],
  ["burst", 0],
];

export const ASSEMBLE = { from: 2.1, to: 4.7 };
/** When the loose lines are called in to form the fingerprint. */
const GATHER = 2.5;

export const opening = {
  /** Set by the intro once the scene is ready. */
  playing: false,
  /** After a skip, whatever is still loose snaps home quickly. */
  hurry: false,
  t: 0,
  beat: "point" as Beat,
};

export const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const outExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));

export function startOpening() {
  Object.assign(opening, { playing: true, hurry: false, t: 0, beat: "point" });
}

export function endOpening() {
  opening.playing = false;
  opening.hurry = true;
}

export function advanceOpening(dt: number) {
  if (opening.playing) {
    opening.t += dt;
    const beat = CUES.find(([, at]) => opening.t >= at)![0];
    if (beat !== opening.beat) {
      opening.beat = beat;
      window.dispatchEvent(new CustomEvent<Beat>("opening:beat", { detail: beat }));
    }
  } else if (opening.hurry && opening.t < ASSEMBLE.to) {
    opening.t = Math.max(opening.t, ASSEMBLE.from) + dt * 4;
  }
}

/** Framing for the film: wide on the pieces, then a slow push in to the face. */
export function openingFrame() {
  const { t } = opening;
  const gather = inOut(span(t, ASSEMBLE.from + 1, ASSEMBLE.to));
  const push = inOut(span(t, 3.9, 5.8));
  return {
    form: t < GATHER ? ("scatter" as const) : ("fingerprint" as const),
    scale: 0.47 + 0.29 * gather + 0.44 * push,
    y: -0.42 * push,
    turn: -1.15 + 1.15 * inOut(span(t, 0, 5.2)),
    ridgeScale: 1.15 - 0.1 * push,
    ridgeY: 0.12 * push,
    ridgeTurn: 0.9 * (1 - inOut(span(t, 1.6, 4.8))),
  };
}
