/**
 * The sponsor teaser, drawn in the browser one frame at a time. build.mjs opens this page,
 * asks for each frame and saves it, so the result never depends on how fast the computer is.
 *
 * All times are frames at 60 a second. One beat is 25 frames and one bar is 100, the same
 * grid as music.py, so anything placed on a multiple of 25 lands on the beat.
 */
import * as THREE from "three";

const { W, H, mark, blur } = window.FILM;
const tall = H > W;
/** Sizes are written for a 1080-pixel short side. */
const U = Math.min(W, H) / 1080;

// ---------------------------------------------------------------- words

const words = {
  name: "DSCS",
  full: "Department Society of Cyber Security",
  campus: "VIT Chennai",
  headline: [["Beyond", "the classroom."], ["Into", "the real world."]],
  lines: [["We learn", "by building."], ["We defend", "what we build."], ["We do it", "together."]],
  tiers: [
    { name: "Bronze", price: "Up to ₹15K", gets: "6 benefits", rings: 3 },
    { name: "Silver", price: "₹15K to ₹20K", gets: "7 benefits", rings: 5 },
    { name: "Gold", price: "₹20K to ₹30K", gets: "11 benefits", rings: 7 },
    { name: "Diamond", price: "Above ₹30K", gets: "All 14 benefits", rings: 10 },
  ],
  tiersTitle: "Four ways to sponsor",
  call: ["Sponsor", "DSCS"],
  email: "dscs.vitc@gmail.com",
};

// ---------------------------------------------------------------- easing

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (f, a, b) => clamp((f - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const smooth = (x) => x * x * (3 - 2 * x);
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** A knock that dies away after each of the given frames. */
const knock = (f, at, fall) => at.reduce((sum, a) => sum + (f >= a ? Math.exp(-(f - a) / fall) : 0), 0);

const HITS = [200, 300, 400, 600, 800, 1000, 1050, 1100, 1150, 1200, 1500];
const KICKS = [];
for (let b = 2; b < 10; b++) for (const k of b % 2 ? [0, 0.75, 2.5] : [0, 1.75, 3.5]) KICKS.push(b * 100 + k * 25);

// ---------------------------------------------------------------- renderer

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.autoClear = false;
document.body.append(renderer.domElement);
const target = (w, h, extra) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
const shotA = target(W, H, { samples: 4 });
const shotB = target(W, H, { samples: 4 });
const sum = target(W, H);
const mips = Array.from({ length: 6 }, (_, i) => [0, 1].map(() => target(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))));

const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
function pass(fragmentShader, uniforms, extra = {}) {
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, ...extra });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  return (to, values = {}) => {
    for (const [k, v] of Object.entries(values)) material.uniforms[k].value = v;
    renderer.setRenderTarget(to);
    renderer.render(scene, flat);
  };
}

// ---------------------------------------------------------------- ribbons

/** Turns polylines into one flat mesh. Each ribbon can be drawn on from its start to its end. */
function ribbons(lines, width) {
  const pos = [], u = [], id = [], ring = [], index = [];
  lines.forEach(({ points, k = 0 }, i) => {
    const run = [0];
    for (let j = 1; j < points.length; j++) run.push(run[j - 1] + Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]));
    points.forEach(([x, y, z = 0], j) => {
      const [ax, ay] = points[Math.max(0, j - 1)], [bx, by] = points[Math.min(points.length - 1, j + 1)];
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = (-(by - ay) / l) * width / 2, ny = ((bx - ax) / l) * width / 2;
      const n = pos.length / 3;
      pos.push(x + nx, y + ny, z, x - nx, y - ny, z);
      for (let s = 0; s < 2; s++) { u.push(run[j] / run.at(-1)); id.push(i); ring.push(k); }
      if (j) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aU", new THREE.Float32BufferAttribute(u, 1));
  g.setAttribute("aId", new THREE.Float32BufferAttribute(id, 1));
  g.setAttribute("aRing", new THREE.Float32BufferAttribute(ring, 1));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uTo: { value: new Float32Array(32) }, uHeat: { value: new Float32Array(32) },
      uInk: { value: new THREE.Color(1, 1, 1) }, uGain: { value: 1 }, uTail: { value: 0 }, uHead: { value: 3 }, uSharp: { value: 12 },
      uFog: { value: new THREE.Vector4(0, 0.001, 1e3, 1e3 + 1) },
    },
    vertexShader: `
      attribute float aU, aId, aRing; uniform float uTo[32], uHeat[32];
      varying float vU, vTo, vHeat, vZ;
      void main(){ vU = aU; vTo = uTo[int(aId + 0.5)]; vHeat = uHeat[int(aId + 0.5)];
        vec4 p = modelViewMatrix * vec4(position, 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `
      uniform vec3 uInk; uniform float uGain, uTail, uHead, uSharp; uniform vec4 uFog;
      varying float vU, vTo, vHeat, vZ;
      void main(){
        if (vU > vTo) discard;
        float behind = vTo - vU, lead = exp(-behind * uSharp);
        // uTail 0 keeps the whole line. 1 keeps only a comet behind the leading end.
        float keep = mix(1.0, lead, uTail);
        float fog = smoothstep(uFog.x, uFog.y, vZ) * (1.0 - smoothstep(uFog.z, uFog.w, vZ));
        float moving = 1.0 - step(0.9999, vTo);
        gl_FragColor = vec4(uInk * (1.0 + vHeat + uHead * lead * moving), clamp(keep * fog * uGain, 0.0, 1.0));
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Round dots that lie flat in the plane of the print: line ends and circuit pads. */
function dots(count) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28), material, count);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4(), c = new THREE.Color();
  mesh.setColorAt(0, c);
  return { mesh, material, set(i, x, y, r, bright = 1) { m.makeScale(r, r, 1).setPosition(x, y, 0); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setScalar(bright)); }, done() { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
}

const LINE = 0.042;
/** The logo's ridges with the ring each belongs to. Lines that end in a pad start from it. */
const ridges = mark.map((r, i) => ({ k: i < 4 ? i >> 1 : 2 + Math.floor((i - 4) / 3), pad: r.pad, points: r.pad ? r.points.slice().reverse() : r.points }));
const lengthAt = (points, u) => {
  const x = clamp(u) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(x)), t = x - i;
  return [mix(points[i][0], points[i + 1][0], t), mix(points[i][1], points[i + 1][1], t)];
};

/** A print that can be drawn on line by line. */
function printMesh() {
  const group = new THREE.Group(), lines = ribbons(ridges, LINE), ends = dots(ridges.length * 3);
  group.add(lines, ends.mesh);
  return {
    group,
    /** `at(i)` gives how much of line i is drawn; `heat(i)` how brightly it glows. */
    draw(at, heat, gain = 1) {
      const u = lines.material.uniforms;
      u.uGain.value = gain;
      ends.material.opacity = gain;
      ridges.forEach((r, i) => {
        const p = at(i), h = heat(i);
        u.uTo.value[i] = p <= 0 ? -1 : p;
        u.uHeat.value[i] = h;
        const on = p > 0 ? 1 : 0, [hx, hy] = lengthAt(r.points, p), live = p < 1 ? 4 : 1 + h;
        ends.set(i * 3, r.points[0][0], r.points[0][1], on * (r.pad ? 0.0445 : LINE / 2), 1 + h);
        ends.set(i * 3 + 1, hx, hy, on * (p < 1 ? LINE * 0.72 : LINE / 2), live);
        ends.set(i * 3 + 2, 0, 0, 0);
      });
      ends.done();
    },
  };
}

// ---------------------------------------------------------------- type

const sheet = document.createElement("canvas");
sheet.width = W; sheet.height = H;
const pen = sheet.getContext("2d");
const sheetTexture = new THREE.CanvasTexture(sheet);
sheetTexture.generateMipmaps = false;
sheetTexture.minFilter = THREE.LinearFilter;
/** The sheet is only a mask: its opacity says where the ink goes. */
const layText = pass("uniform sampler2D map; uniform vec3 ink; void main(){ gl_FragColor = vec4(ink, texture2D(map, vUv).a); }", { map: sheetTexture, ink: new THREE.Color(1, 1, 1) }, { transparent: true });

function font(size, { weight = 680, wide = true, track = -0.02 } = {}) {
  pen.font = `${weight} ${size}px ${wide ? "Hubot, HubotExt" : "Mona, MonaExt"}`;
  pen.fontStretch = wide ? "expanded" : "normal";
  pen.letterSpacing = `${track * size}px`;
}
/** Writes a line. `up` from 0 to 1 raises it out of its own baseline. */
function write(text, x, y, size, { up = 1, alpha = 1, align = "left", ...style } = {}) {
  if (up <= 0 || alpha <= 0) return;
  pen.save();
  font(size, style);
  pen.textAlign = align;
  pen.globalAlpha = alpha;
  if (up < 1) {
    pen.beginPath();
    pen.rect(0, y - size * 0.98, W, size * 1.24);
    pen.clip();
  }
  pen.fillText(text, x, y + (1 - up) * size * 1.2);
  pen.restore();
}
const rise = (f, at, length = 22) => outExpo(span(f, at, at + length));
/** Size at which the longest of these lines fills the given width. */
function fit(lines, width, style) { font(100, style); return (100 * width) / Math.max(...lines.map((l) => pen.measureText(l).width)); }

function withText(to, ink, draw) {
  pen.clearRect(0, 0, W, H);
  pen.fillStyle = pen.strokeStyle = "#fff";
  draw();
  sheetTexture.needsUpdate = true;
  layText(to, { ink: new THREE.Color().setScalar(ink) });
}

// ---------------------------------------------------------------- clips

const cache = new Map();
async function load(url) {
  if (!cache.has(url)) {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false; texture.generateMipmaps = false;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    cache.set(url, texture);
    if (cache.size > 10) { const [old, t] = cache.entries().next().value; t.image.close?.(); t.dispose(); cache.delete(old); }
  }
  return cache.get(url);
}
const COUNT = window.FILM.shots;
/** Frames of a clip either side of a fractional position, so slow motion stays smooth. */
const pair = (clip, at) => { const x = clamp(at, 0, COUNT[clip] - 1.001), i = Math.floor(x); return [i, i + 1].map((n) => `/shots/${clip}_${String(n + 1).padStart(4, "0")}.jpg`).concat(x - i); };

const layClip = pass(`
  uniform sampler2D a, b; uniform float between, scale, black, gain, shade; uniform vec2 size, from, to, fade;
  void main(){
    vec2 px = vec2(vUv.x, 1.0 - vUv.y) * size;
    vec2 uv = from + (px - to) / vec2(scale, scale * 0.5625);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    float v = mix(texture2D(a, uv).g, texture2D(b, uv).g, between);
    v = max(0.0, v - black) / (1.0 - black);
    vec2 soft = smoothstep(vec2(0.0), max(fade, vec2(0.0001)), min(uv, 1.0 - uv));
    v = pow(v, 2.2) * gain * soft.x * soft.y;
    // Quiet the side the words sit on.
    v *= mix(1.0, shade, ${tall ? "smoothstep(0.52, 0.68, px.y / size.y)" : "smoothstep(0.42, 0.66, px.x / size.x)"});
    gl_FragColor = vec4(vec3(v), 1.0);
  }`, { a: null, b: null, between: 0, scale: W, black: 0.02, gain: 1, shade: 1, size: new THREE.Vector2(W, H), from: new THREE.Vector2(), to: new THREE.Vector2(), fade: new THREE.Vector2() });

/**
 * Which clip frame is on screen, and how it is framed. `from` is a point in the clip, `to` is
 * where that point goes on screen (both as fractions), `zoom` is the clip's width in screens.
 */
const push = (f, a, b, z0, z1) => mix(z0, z1, span(f, a, b)) * (1 + 0.012 * knock(f, KICKS, 7));
const clips = {
  typing: (f) => f < 500
    ? { clip: "typing", at: (f - 392) * 0.82, from: [0.42, 0.5], to: tall ? [0.5, 0.33] : [0.32, 0.5], zoom: push(f, 392, 500, tall ? 1.75 : 1.08, tall ? 1.9 : 1.18), shade: 0.22 }
    : { clip: "typing", at: (f - 392) * 0.82, from: [0.3, 0.5], to: tall ? [0.5, 0.35] : [0.3, 0.52], zoom: push(f, 500, 610, tall ? 2.8 : 1.6, tall ? 3.1 : 1.78), shade: 0.12 },
  code: (f) => f < 700
    ? { clip: "code", at: (f - 590) * 0.8, from: [0.525, 0.5], to: tall ? [0.5, 0.33] : [0.275, 0.5], zoom: push(f, 590, 700, tall ? 1.7 : 1.02, tall ? 1.85 : 1.1), shade: 0.4 }
    : { clip: "code", at: (f - 590) * 0.8, from: [0.53, 0.57], to: tall ? [0.5, 0.36] : [0.255, 0.5], zoom: push(f, 700, 812, tall ? 2.5 : 1.5, tall ? 2.85 : 1.68), shade: 0.16 },
  team: (f) => f < 900
    ? { clip: "laptop", at: 30 + (f - 790) * 1.1, from: [0.38, 0.45], to: tall ? [0.5, 0.33] : [0.285, 0.47], zoom: push(f, 790, 900, tall ? 1.75 : 1.12, tall ? 1.9 : 1.2), shade: 0.35 }
    : { clip: "people", at: 18 + (f - 900) * 0.95, from: [0.345, 0.42], to: tall ? [0.5, 0.36] : [0.275, 0.48], zoom: push(f, 900, 1012, tall ? 1.42 : 0.82, tall ? 1.5 : 0.88) * (1 + 0.1 * Math.exp(-(f - 900) / 9)), shade: 0.8, black: 0.052 },
  /** Contact is frame 60 of the clip and lands on frame 1500 of the film. */
  bump: (f) => {
    const before = f < 1500;
    const at = before ? 60 * (span(f, 1392, 1500) ** 1.25) : 60 + 107 * (1 - (1 - span(f, 1500, 1830)) ** 1.9);
    const out = outExpo(span(f, 1500, 1560));
    const wide = tall ? 1.66 : 0.94, close = tall ? 2.5 : 1.75;
    const zoom = before ? mix(close * 0.86, close, smooth(span(f, 1392, 1500))) : mix(close * 1.06, wide, out) * (1 + 0.035 * span(f, 1520, 1800));
    const rest = tall ? [0.5, 0.29] : [0.25, 0.51];
    return { clip: "bump", at, from: [0.4, 0.5], to: before ? [0.5, 0.5] : [mix(0.5, rest[0], out), mix(0.5, rest[1], out)], zoom, shade: before ? 1 : mix(1, tall ? 0.25 : 0.4, out), gain: before ? mix(0.35, 1, span(f, 1392, 1500)) : 1 };
  },
};
async function drawClip(to, name, f) {
  const c = clips[name](f), [a, b, between] = pair(c.clip, c.at);
  layClip(to, { a: await load(a), b: await load(b), between, scale: c.zoom * (tall ? W : W), from: new THREE.Vector2(...c.from), to: new THREE.Vector2(c.to[0] * W, c.to[1] * H), shade: c.shade ?? 1, gain: c.gain ?? 1, black: c.black ?? 0.022, fade: tall ? new THREE.Vector2(0.02, 0.16) : new THREE.Vector2(0.09, 0.02) });
}

// ---------------------------------------------------------------- shots

const camera = new THREE.PerspectiveCamera(30, W / H, 0.01, 200);
function clear(to, v) { renderer.setRenderTarget(to); renderer.setClearColor(new THREE.Color().setScalar(v), 1); renderer.clear(); }
function draw3d(to, scene) { renderer.setRenderTarget(to); renderer.render(scene, camera); }

// 0-200: signals run up the circuit lines and curl into the fingerprint.
const intro = (() => {
  const scene = new THREE.Scene(), print = printMesh(), holder = new THREE.Group();
  // The pads carry on downwards as faint wires; that is where the signals come from.
  const wires = ridges.map(({ points: [[x, y]] }) => ({ points: Array.from({ length: 60 }, (_, i) => [x, y - 14 * (1 - i / 59)]) }));
  const wire = ribbons(wires, 0.011), signal = ribbons(wires, 0.026);
  holder.add(wire, signal, print.group);
  scene.add(holder);
  // The order lines light up in: scattered, but the same every time.
  const order = ridges.map((_, i) => i).sort((a, b) => hash(a + 3) - hash(b + 3));
  /** music.py plays a tick at each of these. */
  const start = ridges.map((_, i) => 60 * (0.1 + 1.55 * (order.indexOf(i) / (ridges.length - 1)) ** 0.8));
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  return async (to, f) => {
    clear(to, 0);
    const lift = inOut(span(f, 22, 128)), dive = span(f, 168, 200) ** 3.2;
    const seat = tall ? [0, 1.05] : [-1.95, 0.03];
    const settle = smooth(span(f, 78, 132));
    holder.position.set(seat[0] * settle, seat[1] * settle, 0);
    // An orbit about the print: from just above the plane it lies in, up to face it squarely.
    const angle = mix(0.17, Math.PI / 2, lift), far = mix(4.3, tall ? 11.4 : 8.0, smooth(span(f, 22, 128))) - 0.35 * span(f, 128, 175);
    aim.set(0, mix(0.35, 0, lift), 0);
    eye.set(0.45 * (1 - lift), -Math.cos(angle) * far, Math.sin(angle) * far).add(aim);
    camera.up.set(0, Math.sin(angle), Math.cos(angle));
    camera.fov = 30; camera.updateProjectionMatrix();
    camera.position.copy(eye); camera.lookAt(aim);
    // Dive through the core of the print.
    const core = new THREE.Vector3(holder.position.x, holder.position.y + 0.3, 0.02);
    camera.position.copy(eye).lerp(core, dive);
    const fade = 1 - span(f, 96, 140);
    for (const [mesh, gain] of [[wire, 0.2 * fade], [signal, fade]]) mesh.material.uniforms.uGain.value = gain;
    wire.material.uniforms.uHead.value = 0;
    signal.material.uniforms.uTail.value = 1; signal.material.uniforms.uSharp.value = 9; signal.material.uniforms.uHead.value = 5;
    ridges.forEach((r, i) => {
      wire.material.uniforms.uTo.value[i] = r.pad ? 1 : -1;
      const run = (f - start[i] + 34) / 34;
      signal.material.uniforms.uTo.value[i] = r.pad && run > 0 && run < 1.35 ? Math.min(run, 0.9998) : -1;
      if (run > 1) signal.material.uniforms.uTo.value[i] = -1;
    });
    // Once whole, a pulse runs out from the centre, on the beat the name appears.
    print.draw((i) => outExpo(span(f, start[i], start[i] + 62) * 0.62) / outExpo(0.62), (i) => 2.6 * Math.exp(-(((f - 125) / 3.2 - ridges[i].k) ** 2) / 5) + 1.2 * knock(f, [start[i] + 60], 12) + dive * 3);
    draw3d(to, scene);
    const out = 1 - span(f, 178, 192);
    withText(to, 1, () => {
      if (tall) {
        const s = fit([words.name], W * 0.72, { weight: 760 });
        write(words.name, W / 2, H * 0.675, s, { up: rise(f, 125, 30), align: "center", weight: 760, alpha: out });
        write(words.full, W / 2, H * 0.675 + 84 * U, 41 * U, { up: rise(f, 137, 26), align: "center", wide: false, weight: 480, track: 0, alpha: out * 0.86 });
        write(words.campus, W / 2, H * 0.675 + 140 * U, 41 * U, { up: rise(f, 143, 26), align: "center", wide: false, weight: 480, track: 0, alpha: out * 0.86 });
      } else {
        const x = W * 0.455, s = 262 * U;
        write(words.name, x - s * 0.04, H * 0.535, s, { up: rise(f, 125, 30), weight: 760, alpha: out });
        write(words.full, x, H * 0.535 + 78 * U, 43 * U, { up: rise(f, 137, 26), wide: false, weight: 480, track: 0, alpha: out * 0.86 });
        write(words.campus, x, H * 0.535 + 136 * U, 43 * U, { up: rise(f, 143, 26), wide: false, weight: 480, track: 0, alpha: out * 0.86 });
      }
    });
  };
})();

// 200-400: flying down a tunnel of ridges, black first, then white.
const tunnel = (() => {
  const scene = new THREE.Scene(), rings = [];
  for (let i = 0; i < 64; i++) {
    const arcs = [], cuts = 2 + Math.floor(hash(i) * 3);
    for (let c = 0; c < cuts; c++) {
      const a0 = (c / cuts) * Math.PI * 2 + hash(i * 7 + c) * 0.5, a1 = ((c + 1) / cuts) * Math.PI * 2 - 0.12 + hash(i * 7 + ((c + 1) % cuts)) * 0.5 * (c + 1 < cuts ? 1 : 1);
      arcs.push({ points: Array.from({ length: 90 }, (_, j) => { const a = mix(a0, a1, j / 89), r = 1.02 + 0.03 * Math.sin(2 * a + i * 0.4) + 0.02 * Math.sin(3 * a - i); return [r * Math.cos(a), r * 1.13 * Math.sin(a)]; }) });
    }
    const mesh = ribbons(arcs, i % 5 === 0 ? 0.085 : 0.034);
    mesh.material.uniforms.uTo.value.fill(1);
    mesh.position.z = -i * 0.62;
    // A gentle bend, so the far end wanders instead of sitting dead centre.
    mesh.scale.setScalar((tall ? 0.86 : 1.18) + 0.1 * Math.sin(i * 0.5));
    rings.push(mesh); scene.add(mesh);
  }
  // Circuit lines running along the walls: they carry the sense of speed.
  const rail = { pos: [], index: [] };
  for (let i = 0; i < 150; i++) {
    const a = Math.floor(hash(i + 300) * 40) / 40 * Math.PI * 2, r = (tall ? 1.05 : 1.4) + hash(i + 500) * 0.35, z = -hash(i + 700) * 36, l = 1.2 + hash(i + 900) * 4, w = 0.012 + 0.012 * hash(i + 60);
    const n = rail.pos.length / 3, tx = -Math.sin(a) * w, ty = Math.cos(a) * w, x = Math.cos(a) * r, y = Math.sin(a) * r * 1.13;
    rail.pos.push(x - tx, y - ty, z, x + tx, y + ty, z, x - tx, y - ty, z - l, x + tx, y + ty, z - l);
    rail.index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  const railShape = new THREE.BufferGeometry();
  railShape.setAttribute("position", new THREE.Float32BufferAttribute(rail.pos, 3));
  for (const name of ["aU", "aId", "aRing"]) railShape.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(rail.pos.length / 3), 1));
  railShape.setIndex(rail.index);
  const rails = new THREE.Mesh(railShape, rings[1].material.clone());
  rails.material.uniforms.uTo.value.fill(1);
  rails.frustumCulled = false;
  scene.add(rails);
  const quiet = pass("uniform float tone, on; uniform vec2 size; void main(){ vec2 q = (vUv - 0.5) / size; gl_FragColor = vec4(vec3(tone), on * (1.0 - smoothstep(0.55, 1.0, pow(pow(abs(q.x), 3.0) + pow(abs(q.y), 3.0), 1.0 / 3.0)))); }", { tone: 0, on: 0, size: new THREE.Vector2() }, { transparent: true });
  return async (to, f) => {
    const light = f >= 300, local = light ? f - 300 : f - 200;
    clear(to, light ? 0.93 : 0);
    // Shoots off on the hit, then settles into a glide.
    const z = (light ? 14 : 0) + 7.5 * outExpo(local / 95) + local * 0.034;
    camera.fov = 58 + 34 * Math.exp(-local / 13); camera.updateProjectionMatrix();
    camera.position.set(0.05 * Math.sin(f * 0.02), 0.04 * Math.cos(f * 0.023), 1.2 - z);
    camera.quaternion.setFromEuler(new THREE.Euler(0, 0, (light ? -1 : 1) * (0.25 * Math.exp(-local / 26) + local * 0.0012)));
    rings.forEach((mesh, i) => {
      mesh.rotation.z = (i % 2 ? 1 : -1) * (0.2 + hash(i + 40) * 0.5) * (f / 60) + i;
      const u = mesh.material.uniforms;
      u.uInk.value.setScalar(light ? 0.004 : 1);
      u.uFog.value.set(0.05, 0.5, 1.6, tall ? 7 : 8.5);
      u.uGain.value = light ? 0.85 : 0.9;
      u.uHeat.value.fill(light ? 0 : 1.1 * knock(local, [0, 25, 75], 9) * (i % 5 === 0 ? 1 : 0.3));
    });
    const ru = rails.material.uniforms;
    ru.uInk.value.setScalar(light ? 0.004 : 1); ru.uGain.value = light ? 0.8 : 0.85; ru.uFog.value.set(0.05, 0.6, 2, 13); ru.uHeat.value.fill(light ? 0 : 1.4 * Math.exp(-local / 14));
    draw3d(to, scene);
    quiet(to, { tone: light ? 0.93 : 0, on: 0.93 * outExpo(span(local, 2, 30)), size: new THREE.Vector2(tall ? 0.56 : 0.47, tall ? 0.13 : 0.27) });
    const lines = words.headline[light ? 1 : 0];
    const size = fit(words.headline.map((l) => l[1]), W * (tall ? 0.86 : 0.66), { weight: 740 }) * (1 + 0.00045 * local);
    withText(to, light ? 0.002 : 1, () => {
      const lead = size * 1.0, y = H / 2 - lead * 0.12;
      write(lines[0], W / 2, y, size, { up: rise(f, light ? 302 : 203), align: "center", weight: 740 });
      write(lines[1], W / 2, y + lead, size, { up: rise(f, light ? 325 : 225), align: "center", weight: 740 });
    });
  };
})();

// 400-1000: the clips.
const clipShot = (name, lines, from, second) => async (to, f) => {
  await drawClip(to, name, f);
  withText(to, 1, () => {
    const size = tall ? fit(words.lines.flat(), W * 0.84, { weight: 720 }) : fit(words.lines.flat(), W * 0.408, { weight: 720 });
    const x = tall ? W * 0.08 : W * 0.54, y = tall ? H * 0.735 : H * 0.5 - size * 0.12;
    write(lines[0], x, y, size, { up: rise(f, from + 4), weight: 720 });
    write(lines[1], x, y + size * 1.06, size, { up: rise(f, second), weight: 720 });
  });
};
const learn = clipShot("typing", words.lines[0], 400, 450), defend = clipShot("code", words.lines[1], 600, 650), together = clipShot("team", words.lines[2], 800, 900);

// 1000-1200: the print gains rings, one tier every half bar.
const climb = (() => {
  const scene = new THREE.Scene(), print = printMesh();
  scene.add(print.group);
  const at = (k) => { const i = words.tiers.findIndex((t) => k < t.rings), first = i ? words.tiers[i - 1].rings : 0; return 1000 + i * 50 + (k - first) * 4; };
  return async (to, f) => {
    clear(to, 0);
    const n = clamp(Math.floor((f - 1000) / 50), 0, 3), local = f - 1000 - n * 50;
    print.draw((i) => outExpo(span(f, at(ridges[i].k) - 4, at(ridges[i].k) + 26)), (i) => 3.2 * Math.exp(-Math.max(0, f - at(ridges[i].k)) / 16));
    camera.fov = 30; camera.updateProjectionMatrix();
    // Step back as it grows.
    const step = [5.6, 6.2, 7.0, 7.6], sink = [0.44, 0.36, 0.22, 0.02], z = mix(n ? step[n - 1] : 3.2, step[n], outExpo(local / 40)) * (tall ? 1.32 : 1) - local * 0.004;
    const width = z * 0.536 * (W / H);
    print.group.rotation.set(-0.12, mix(-0.75, 0.3, smooth(span(f, 985, 1200))), 0);
    print.group.position.set(tall ? 0 : -width * 0.22, (tall ? z * 0.536 * 0.13 : 0) + mix(n ? sink[n - 1] : sink[0], sink[n], outExpo(local / 40)) * (tall ? 0.6 : 1), 0);
    camera.position.set(0, 0, z); camera.quaternion.identity();
    draw3d(to, scene);
    withText(to, 1, () => {
      const t = words.tiers[n], size = fit(words.tiers.map((t) => t.name), W * (tall ? 0.8 : 0.41), { weight: 740 }), x = tall ? W / 2 : W * 0.5, y = tall ? H * 0.775 : H * 0.52, align = tall ? "center" : "left";
      const grow = 1 + 0.0006 * local;
      write(t.name, x, y, size * grow, { up: rise(f, 1000 + n * 50, 16), align, weight: 740 });
      write(t.price, x + (tall ? 0 : size * 0.05), y + size * 0.66, size * 0.47, { up: rise(f, 1004 + n * 50, 16), align, wide: false, weight: 560, track: 0, alpha: 0.92 });
    });
  };
})();

// 1200-1400: all four, on white, held long enough to read.
const table = async (to, f) => {
  clear(to, 0.93);
  withText(to, 0.002, () => {
    const drift = 1 + 0.00012 * (f - 1200);
    pen.save();
    pen.translate(W / 2, H / 2); pen.scale(drift, drift); pen.translate(-W / 2, -H / 2);
    const mini = (cx, cy, s, tier, i) => {
      pen.save();
      pen.translate(cx, cy); pen.scale(s, -s);
      pen.lineWidth = LINE * 1.12; pen.lineCap = pen.lineJoin = "round";
      ridges.forEach((r) => {
        if (r.k >= tier.rings) return;
        const p = outExpo(span(f, 1200 + i * 7 + r.k * 1.4, 1236 + i * 7 + r.k * 1.4));
        if (p <= 0) return;
        const last = Math.max(1, Math.round(p * (r.points.length - 1)));
        pen.beginPath();
        for (let j = 0; j <= last; j++) pen[j ? "lineTo" : "moveTo"](r.points[j][0], r.points[j][1]);
        pen.stroke();
        if (r.pad) { pen.beginPath(); pen.arc(r.points[0][0], r.points[0][1], 0.046, 0, 7); pen.fill(); }
      });
      pen.restore();
    };
    if (tall) {
      const x = W * 0.08;
      write(words.tiersTitle, x, H * 0.165, fit([words.tiersTitle], W * 0.84, { weight: 720 }), { up: rise(f, 1202, 26), weight: 720 });
      [...words.tiers].reverse().forEach((t, i) => {
        const y = H * (0.31 + i * 0.158), late = 1208 + i * 8;
        mini(W * 0.19, y, 92 * U, t, i);
        write(t.name, W * 0.36, y - 16 * U, 84 * U, { up: rise(f, late, 26), weight: 720 });
        write(t.price, W * 0.36, y + 46 * U, 46 * U, { up: rise(f, late + 5, 26), wide: false, weight: 600, track: 0 });
        write(t.gets, W * 0.36, y + 98 * U, 38 * U, { up: rise(f, late + 9, 26), wide: false, weight: 440, track: 0, alpha: 0.8 });
      });
    } else {
      const x0 = W * 0.07, gap = (W * 0.88) / 4;
      write(words.tiersTitle, x0, H * 0.2, 112 * U, { up: rise(f, 1202, 26), weight: 720 });
      words.tiers.forEach((t, i) => {
        const x = x0 + gap * i, late = 1206 + i * 8;
        mini(x + 160 * U, H * 0.485, 158 * U, t, i);
        write(t.name, x, H * 0.79, 78 * U, { up: rise(f, late, 26), weight: 720 });
        write(t.price, x, H * 0.79 + 74 * U, 51 * U, { up: rise(f, late + 5, 26), wide: false, weight: 600, track: 0 });
        write(t.gets, x, H * 0.79 + 134 * U, 41 * U, { up: rise(f, late + 9, 26), wide: false, weight: 440, track: 0, alpha: 0.8 });
      });
    }
    pen.restore();
  });
};

// 1400-1800: the fists meet, and the ask.
let campusLogo;
const close = async (to, f) => {
  await drawClip(to, "bump", f);
  if (f < 1500) return;
  withText(to, 1, () => {
    const fact = { wide: false, weight: 560, track: 0 };
    if (tall) {
      const x = W * 0.08, size = fit(words.call, W * 0.84, { weight: 760 }), y = H * 0.6;
      write(words.call[0], x, y, size, { up: rise(f, 1506, 30), weight: 760 });
      write(words.call[1], x, y + size, size, { up: rise(f, 1518, 30), weight: 760 });
      write(words.email, x, y + size + 104 * U, 66 * U, { up: rise(f, 1550, 30), ...fact });
      const h = 74 * U, w = h * (campusLogo.width / campusLogo.height);
      pen.globalAlpha = smooth(span(f, 1585, 1625)); pen.drawImage(campusLogo, x, y + size + 160 * U, w, h); pen.globalAlpha = 1;
    } else {
      const x = W * 0.578, size = fit(words.call, W * 0.365, { weight: 760 }), y = H * 0.44;
      write(words.call[0], x - size * 0.035, y, size, { up: rise(f, 1506, 30), weight: 760 });
      write(words.call[1], x - size * 0.035, y + size * 0.98, size, { up: rise(f, 1518, 30), weight: 760 });
      write(words.email, x, y + size * 0.98 + 98 * U, 58 * U, { up: rise(f, 1550, 30), ...fact });
      const h = 74 * U, w = h * (campusLogo.width / campusLogo.height);
      pen.globalAlpha = smooth(span(f, 1585, 1625)); pen.drawImage(campusLogo, x, y + size * 0.98 + 158 * U, w, h); pen.globalAlpha = 1;
    }
  });
};

// ---------------------------------------------------------------- cutting

const CUT = [[0, intro], [200, tunnel], [400, learn], [600, defend], [800, together], [1000, climb], [1200, table], [1400, close]];
/** Cuts made by ridges thickening until they fill the frame. The rest are hard cuts on the beat. */
const WIPES = new Set([400, 600, 800, 1000, 1200, 1400]);
const EARLY = 11, LATE = 15;

const wipe = pass(`
  uniform sampler2D a, b; uniform float p, aspect, spin;
  float hash(float n){ return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
  void main(){
    vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
    float ang = atan(q.y, q.x);
    float r = length(q * vec2(1.0, 0.885)) * (1.0 + 0.03 * sin(2.0 * ang + spin) + 0.02 * sin(3.0 * ang - spin));
    float s = 0.062, k = floor(r / s), across = abs(fract(r / s) - 0.5);
    float far = 0.5 * length(vec2(aspect, 1.0)) / s;
    float t = clamp(p * 1.75 - 0.75 * k / far, 0.0, 1.0);
    // Each ridge runs round its ring, then swells.
    float round_ = fract(ang / 6.2831853 + hash(k) + spin * (mod(k, 2.0) - 0.5) * 0.2);
    float drawn = smoothstep(0.0, 0.6, t) * 1.02;
    float thick = 0.13 + 0.4 * smoothstep(0.35, 1.0, t);
    float aa = fwidth(r / s);
    float on = step(round_, drawn) * (1.0 - smoothstep(thick - aa, thick + aa, across)) * step(0.0001, t);
    if (t >= 0.999) on = 1.0;
    vec3 next = texture2D(b, vUv).rgb;
    float edge = exp(-(drawn - round_) * 7.0) * (1.0 - smoothstep(0.5, 0.95, t));
    gl_FragColor = vec4(mix(texture2D(a, vUv).rgb, next + vec3(1.8) * edge, on), 1.0);
  }`, { a: null, b: null, p: 0, aspect: W / H, spin: 0 });
const copy = pass("uniform sampler2D a; uniform float w; void main(){ gl_FragColor = vec4(texture2D(a, vUv).rgb * w, 1.0); }", { a: null, w: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });

const down = pass(`uniform sampler2D a; uniform vec2 px; uniform float first;
  vec3 s(vec2 o){ vec3 c = texture2D(a, vUv + o * px).rgb; float l = max(c.r, max(c.g, c.b)); return first > 0.5 ? c * smoothstep(0.55, 1.5, l) / (1.0 + l * 0.12) : c; }
  void main(){ gl_FragColor = vec4((s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * 0.25, 1.0); }`, { a: null, px: new THREE.Vector2(), first: 0 });
const gauss = pass(`uniform sampler2D a; uniform vec2 dir;
  void main(){ vec3 c = texture2D(a, vUv).rgb * 0.1964826; vec2 o1 = dir * 1.4117647, o2 = dir * 3.2941176, o3 = dir * 5.1764706;
    c += (texture2D(a, vUv + o1).rgb + texture2D(a, vUv - o1).rgb) * 0.2969069; c += (texture2D(a, vUv + o2).rgb + texture2D(a, vUv - o2).rgb) * 0.0944704; c += (texture2D(a, vUv + o3).rgb + texture2D(a, vUv - o3).rgb) * 0.0103814; gl_FragColor = vec4(c, 1.0); }`, { a: null, dir: new THREE.Vector2() });
const grade = pass(`
  uniform sampler2D a, m0, m1, m2, m3, m4, m5; uniform float bloom, split, punch, flash, seed, aspect, paper; uniform vec2 shake;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 look(vec2 uv){ return texture2D(a, uv).rgb + bloom * (texture2D(m0, uv).rgb * 0.5 + texture2D(m1, uv).rgb * 0.4 + texture2D(m2, uv).rgb * 0.34 + texture2D(m3, uv).rgb * 0.3 + texture2D(m4, uv).rgb * 0.24 + texture2D(m5, uv).rgb * 0.18); }
  void main(){
    vec2 q = vUv - 0.5, uv = q * (1.0 - punch) + 0.5 + shake;
    vec2 d = q * dot(q, q) * split;
    vec3 c = vec3(look(uv + d).r, look(uv).g, look(uv - d).b);
    c += flash;
    c *= 1.0 - (1.0 - paper) * 0.55 * smoothstep(0.35, 1.05, length(q * vec2(min(aspect, 1.2), min(1.0 / aspect, 1.2)) * 1.25));
    // Soft shoulder: glows roll off instead of clipping.
    c = mix(c, 1.0 - exp(-c * 1.9) * 1.0, smoothstep(0.55, 1.6, c));
    c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
    vec2 g = gl_FragCoord.xy + seed * 61.7;
    float n = hash(g) + hash(g + 17.3) - 1.0;
    c += n * mix(0.022, 0.012, paper);
    gl_FragColor = vec4(c, 1.0);
  }`, { a: null, m0: null, m1: null, m2: null, m3: null, m4: null, m5: null, bloom: 0.8, split: 0, punch: 0, flash: 0, seed: 0, aspect: W / H, paper: 0, shake: new THREE.Vector2() });

/** One instant of the film, before glow and grain, added to `sum`. */
async function instant(f, weight) {
  let i = CUT.length - 1;
  while (i && f < CUT[i][0]) i--;
  let from = i, p = 1;
  if (WIPES.has(CUT[i][0]) && f < CUT[i][0] + LATE) from = i - 1;
  else if (CUT[i + 1] && WIPES.has(CUT[i + 1][0]) && f >= CUT[i + 1][0] - EARLY) i++;
  if (from !== i) p = span(f, CUT[i][0] - EARLY, CUT[i][0] + LATE);
  await CUT[i][1](shotA, f);
  let result = shotA;
  if (from !== i) {
    // The picture on its way out is finished in B, then both are combined.
    await CUT[from][1](shotB, f);
    wipe(both, { a: shotB.texture, b: shotA.texture, p, spin: CUT[i][0] * 0.013 });
    result = both;
  }
  copy(sum, { a: result.texture, w: weight });
}
const both = target(W, H);

window.frame = async (n, send) => {
  clear(sum, 0);
  for (let s = 0; s < blur; s++) await instant(n + (blur > 1 ? (s / blur - 0.5) * 0.55 : 0), 1 / blur);
  let source = sum;
  mips.forEach(([x, y], i) => {
    down(x, { a: source.texture, px: new THREE.Vector2(0.5 / source.width, 0.5 / source.height).multiplyScalar(1), first: i ? 0 : 1 });
    gauss(y, { a: x.texture, dir: new THREE.Vector2(1 / x.width, 0) });
    gauss(x, { a: y.texture, dir: new THREE.Vector2(0, 1 / x.height) });
    source = x;
  });
  const paper = (n >= 300 && n < 400) || (n >= 1200 && n < 1400) ? 1 : 0, hit = knock(n, HITS, 7), big = knock(n, [1500], 10);
  const jolt = 0.004 * hit + 0.01 * big;
  grade(null, {
    a: sum.texture, ...Object.fromEntries(mips.map(([x], i) => [`m${i}`, x.texture])), paper, seed: n % 97,
    bloom: paper ? 0 : 0.62 + 0.5 * big, split: (paper ? 0 : 0.008) + 0.018 * hit + 0.03 * big, punch: 0.018 * hit + 0.035 * big,
    flash: (n >= 200 && n < 300 ? 0.55 * Math.exp(-(n - 200) / 4) : 0) + (n >= 1500 ? 0.75 * Math.exp(-(n - 1500) / 4.5) : 0),
    shake: new THREE.Vector2(Math.sin(n * 2.1) * jolt, Math.cos(n * 2.7) * jolt),
  });
  // Raw pixels are 8 MB a frame and pile up in Chrome, so send a near-lossless JPEG instead.
  const blob = await new Promise((done) => renderer.domElement.toBlob(done, "image/jpeg", 0.98));
  await fetch(`/frame/${n}`, { method: "POST", body: blob });
};

const faces = [["Hubot", "hubot", "200 900", "75% 125%"], ["HubotExt", "hubot-ext", "200 900", "75% 125%"], ["Mona", "mona", "200 900", "75% 125%"], ["MonaExt", "mona-ext", "200 900", "75% 125%"]];
await Promise.all(faces.map(async ([name, file, weight, stretch]) => document.fonts.add(await new FontFace(name, `url(/assets/${file}.woff2)`, { weight, stretch }).load())));
campusLogo = await createImageBitmap(await (await fetch("/assets/vit-chennai.png")).blob());
window.READY = true;
