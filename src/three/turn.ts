/**
 * Turning Byte round, by dragging or with the button on the home page. It keeps some of
 * the speed it is let go with, stays long enough for the name on its back to be read,
 * and then faces the visitor again. Until someone tries it, Byte now and then twists a little by itself.
 */
const TAU = Math.PI * 2;
/** Seconds it stays the way it was left. */
const LINGER = 3;
/** How quickly a spin dies down, and how firmly it is brought to where it should stop. */
const FRICTION = 2.6;
const SPRING = 18;
/** Fastest spin, in radians a second. */
const FASTEST = 10;

/** Furthest it leans towards or away from the visitor, in radians. */
const LEAN = 0.42;
/** The hint: seconds until the first twist and between twists, how many, and how hard. */
const HINT = { first: 4, every: 8, times: 4, push: 4.2 };

/** Straight back, on the same lap as `angle`. */
const backOf = (angle: number) => Math.floor(angle / TAU) * TAU + Math.PI;

export const turn = {
  /** Radians away from how the scene has it. */
  angle: 0,
  /** The same, leaning towards the visitor. */
  tilt: 0,
  held: false,
  /** Whether the last press was a drag, and so not a click. */
  dragged: false,
  speed: 0,
  goal: null as number | null,
  linger: 0,
  hints: 0,
  wait: HINT.first,

  drag(by: number, lean: number, seconds: number) {
    turn.held = turn.dragged = true;
    turn.hints = HINT.times;
    // Harder to push the further it already leans.
    turn.tilt += lean * Math.max(0, 1 - (turn.tilt * Math.sign(lean)) / LEAN);
    turn.goal = null;
    turn.linger = LINGER;
    turn.angle += by;
    const now = Math.max(-FASTEST, Math.min(FASTEST, by / Math.max(0.004, seconds)));
    turn.speed += (now - turn.speed) * 0.45;
  },

  /** `stopped`: it was held still before being let go. */
  release(stopped: boolean) {
    turn.held = false;
    if (stopped) turn.speed = 0;
  },

  /** Show its back, or its front again. */
  flip() {
    turn.hints = HINT.times;
    const away = turn.linger > 0 && Math.cos(turn.goal ?? turn.angle) < 0;
    turn.goal = away ? backOf(turn.goal ?? turn.angle) + Math.PI : backOf(turn.angle);
    turn.linger = away ? 0 : LINGER + 1;
  },

  /** `front`: something is about to happen on its chest, so it has to face the visitor. */
  advance(dt: number, still: boolean, front: boolean) {
    if (front) {
      turn.held = false;
      if (turn.linger > 0) turn.goal = null;
      turn.linger = 0;
    }
    if (turn.held) return turn.angle;
    turn.tilt = still ? 0 : turn.tilt * Math.exp(-5 * dt);

    if (!still && !front && turn.angle === 0 && turn.hints < HINT.times && (turn.wait -= dt) <= 0) {
      turn.speed = turn.hints++ % 2 ? -HINT.push : HINT.push;
      turn.wait = HINT.every;
    }

    if (turn.linger > 0 && turn.goal === null) {
      turn.angle += still ? 0 : turn.speed * dt;
      turn.speed *= still ? 0 : Math.exp(-FRICTION * dt);
      // Slowing down near its back, it stops with the name square to the visitor.
      const back = backOf(turn.angle);
      if (Math.abs(turn.speed) < 1.6 && Math.abs(turn.angle - back) < 0.75) turn.goal = back;
      else if (Math.abs(turn.speed) < 0.4) turn.linger -= dt;
      return turn.angle;
    }
    if (turn.linger > 0) {
      if (Math.abs(turn.angle - turn.goal!) < 0.2) turn.linger -= dt;
      // From its back it carries on round, rather than going back the way it came.
      if (turn.linger <= 0) turn.goal = turn.goal! + (turn.speed < 0 ? -Math.PI : Math.PI);
    }
    turn.goal ??= Math.round(turn.angle / TAU) * TAU;
    const left = turn.goal - turn.angle;
    if (still) {
      turn.angle = turn.goal;
      turn.speed = 0;
    } else {
      turn.speed += (SPRING * left - 2 * Math.sqrt(SPRING) * turn.speed) * dt;
      turn.angle += turn.speed * dt;
    }
    if (turn.linger <= 0 && Math.abs(left) < 0.002 && Math.abs(turn.speed) < 0.01) turn.angle = turn.speed = 0;
    if (turn.angle === 0 || (still && turn.linger <= 0)) {
      turn.angle = 0;
      turn.goal = null;
    }
    return turn.angle;
  },
};
