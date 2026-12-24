/**
 * The opening film, "One touch": a finger meets dark glass and leaves a print,
 * the camera dives into its ridges, the ridges straighten into circuit lines,
 * and the lines curl up into the DSCS mark.
 *
 * `t` is the only clock, in seconds. The Director advances it with clamped frame
 * times, so a slow computer plays the film slower instead of skipping parts of
 * it. The page follows along through "opening:beat" events. The camera's path is
 * in flight.ts and the glass, finger and ridges are in Press.tsx.
 */
export type Beat = "point" | "touch" | "title" | "name" | "open";

const CUES: [Beat, number][] = [
  ["open", 8.5],
  ["name", 7.1],
  ["title", 6.6],
  ["touch", 0],
];

/** When each part of the film happens: [from, to]. */
export const SHOTS = {
  approach: [0.1, 0.95],
  press: [0.7, 1.45],
  lift: [1.6, 2.3],
  /** The flat print rises into canyons. */
  relief: [2.2, 3.5],
  straighten: [3.5, 4.8],
  /** The circuit lines light up along the ridges, and the ridges sink away. */
  lines: [4.3, 5.0],
  sink: [4.9, 5.9],
} as const;
/** When the straight lines are called in to form the mark. */
const GATHER = 5.4;

/** Sentinel's own entrance, which only plays if it is on screen during a film. */
export const ASSEMBLE = { from: 2.1, to: 4.7 };

export const opening = {
  /** Set by the intro once the scene is ready. */
  playing: false,
  t: 0,
  beat: "point" as Beat,
  /** Seconds since the finished mark set off for Sentinel's hoodie, or -1. */
  landing: -1,
};
/** How long the mark takes to reach the hoodie, and for the ink to settle after. */
export const LANDING = { flight: 1.5, whole: 2.6 };

export const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const outExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
/** How far through a shot the film is, eased. */
export const shot = (name: keyof typeof SHOTS) => {
  const x = span(opening.t, SHOTS[name][0], SHOTS[name][1]);
  return x * x * (3 - 2 * x);
};

export function startOpening() {
  Object.assign(opening, { playing: true, t: 0, beat: "point", landing: -1 });
}

/** The film is over: the page opens while the mark flies to the hoodie. */
export function landOpening() {
  opening.playing = false;
  opening.landing = 0;
}

export function endOpening() {
  opening.playing = false;
  // After a skip nothing is left half-built.
  opening.t = Math.max(opening.t, CUES[0][1]);
}

export function advanceOpening(dt: number) {
  if (opening.landing >= 0) {
    opening.landing += dt;
    if (opening.landing > LANDING.whole) opening.landing = -1;
  }
  if (!opening.playing) return;
  opening.t += dt;
  const beat = CUES.find(([, at]) => opening.t >= at)![0];
  if (beat !== opening.beat) {
    opening.beat = beat;
    window.dispatchEvent(new CustomEvent<Beat>("opening:beat", { detail: beat }));
  }
}

/** What the logo's lines are doing. They take over from the ridges part-way through. */
export function openingFrame() {
  return {
    form: "traces" as const,
    /** How far line `n` of the mark, 0 at its centre and 1 outside, has curled into place. */
    gather: (n: number) => inOut(span(opening.t, GATHER + 0.3 * n, GATHER + 1 + 0.3 * n)),
    /** Line weight, from nothing to full. */
    line: shot("lines"),
  };
}
