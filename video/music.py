"""
Composes and synthesises the soundtrack of the sponsor teaser. No samples: every sound is made here.

    python video/music.py video/build/music.wav

144 BPM, D minor, 18 bars, exactly 30 seconds. At 60 frames a second one beat is
25 frames, so film.js cuts on the same grid. Bars and what is on screen:

    0-2   the fingerprint draws itself      ticks, drone, riser
    2-4   the headline                      first drop
    4-10  three clips                       full groove, a new chord every two bars
    10-12 the tiers, one every half bar     rising chimes, snare build
    12-14 all four tiers                    groove, thinner
    14-15 the fists travel                  near silence
    15-18 contact, "Sponsor DSCS"           final hit and tail
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, lfilter, sosfilt, sosfiltfilt

SR = 48000
BEAT = 60 / 144
BAR = 4 * BEAT
S16 = BEAT / 4
LENGTH = int(SR * 30)
rng = np.random.default_rng(7)

bar = lambda b, beat=0.0: b * BAR + beat * BEAT
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)
secs = lambda n: np.arange(int(n * SR)) / SR


# ------------------------------------------------------------ building blocks

def bus():
    return np.zeros((LENGTH + SR * 4, 2))


def put(track, sound, at, gain=1.0, pan=0.0):
    """Adds a mono or stereo sound at a time in seconds. Pan runs from -1 to 1."""
    i = max(0, int(round(at * SR)))
    if sound.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sound = np.stack([sound * np.cos(a), sound * np.sin(a)], 1) * 1.2
    n = min(len(sound), len(track) - i)
    if n > 0:
        track[i:i + n] += sound[:n] * gain


def band(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output="sos"), x, axis=0)


def saw(freq, n, phase=0.0):
    """Band-limited sawtooth. `freq` is a number or one value per sample."""
    dt = np.broadcast_to(np.asarray(freq, float) / SR, (n,))
    p = (phase + np.cumsum(dt)) % 1.0
    out = 2 * p - 1
    lo = p < dt
    t = p[lo] / dt[lo]
    out[lo] -= t + t - t * t - 1
    hi = p > 1 - dt
    t = (p[hi] - 1) / dt[hi]
    out[hi] -= t * t + t + t + 1
    return out


def sweep(x, cutoff, q=0.8, block=96):
    """Low-pass whose cutoff moves: one value per sample."""
    out = np.empty_like(x)
    zi = np.zeros((2,) + x.shape[1:])
    for i in range(0, len(x), block):
        w = 2 * np.pi * min(max(cutoff[min(i, len(cutoff) - 1)], 20), SR * 0.45) / SR
        alpha, c = np.sin(w) / (2 * q), np.cos(w)
        b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / (1 + alpha)
        a = np.array([1, -2 * c / (1 + alpha), (1 - alpha) / (1 + alpha)])
        out[i:i + block], zi = lfilter(b, a, x[i:i + block], axis=0, zi=zi)
    return out


def adsr(n, attack=0.004, release=0.05):
    e = np.ones(n)
    a, r = min(n, int(attack * SR)), min(n, int(release * SR))
    e[:a] *= np.linspace(0, 1, a) ** 0.7
    e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e


def noise(seconds, stereo=False):
    n = int(seconds * SR)
    return rng.standard_normal((n, 2) if stereo else n)


def room(seconds, dark, pre=0.012):
    """A reverb tail: stereo noise that dies away, losing its top end first."""
    t = secs(seconds)
    tail = rng.standard_normal((len(t), 2)) * np.exp(-6.2 * t / seconds)[:, None]
    bright = band(tail, "low", dark * 2.4, 1) * np.exp(-9 * t / seconds)[:, None]
    tail = band(bright + band(tail, "low", dark, 2), "high", 180, 2)
    tail = np.concatenate([np.zeros((int(pre * SR), 2)), tail])
    return tail / np.sqrt((tail ** 2).sum(0))


def wet(x, ir):
    return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)


def echo(x, delay, feedback=0.45, dark=3200, taps=6):
    """Ping-pong echo."""
    out, d, cur = np.zeros_like(x), int(delay * SR), x
    for i in range(1, taps + 1):
        cur = band(cur[:, ::-1] * feedback, "low", dark, 1)
        out[d * i:] += cur[:len(cur) - d * i]
    return out


# ------------------------------------------------------------ instruments

def kick(hard=1.0):
    t = secs(0.5)
    f = 46 + 190 * np.exp(-t * 42) + 40 * np.exp(-t * 9)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = band(noise(0.5), "high", 2500) * np.exp(-t * 320) * 0.35
    return np.tanh((body * 1.9 + click) * hard) * adsr(len(t), 0.0005, 0.08)


def snare():
    t = secs(0.42)
    tone = np.sin(2 * np.pi * np.cumsum(185 + 90 * np.exp(-t * 60)) / SR) * np.exp(-t * 24)
    hiss = band(band(noise(0.42), "high", 1100), "low", 9500) * (np.exp(-t * 15) * 0.6 + np.exp(-t * 70))
    clap = sum(np.where(t > d, np.exp(-(t - d) * 130), 0) for d in (0.0, 0.011, 0.021)) * band(noise(0.42), "band", [900, 3200])
    return np.tanh(tone * 0.9 + hiss * 0.55 + clap * 0.55) * adsr(len(t), 0.0005, 0.05)


def hat(length=0.05):
    t = secs(length * 2.5)
    metal = sum(np.sign(np.sin(2 * np.pi * f * t + f)) for f in (3817, 5211, 6473, 7919, 9301)) / 5
    return band(metal * 0.5 + noise(length * 2.5) * 0.5, "high", 7600, 3) * np.exp(-t / length * 2.6) * adsr(len(t), 0.0005, 0.01)


def pluck(midi, length=0.32, bright=1.0):
    """Glassy two-operator FM."""
    t = secs(length)
    f = hz(midi)
    mod = np.sin(2 * np.pi * f * 2.003 * t) * (3.4 * bright * np.exp(-t * 26) + 0.4)
    x = np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 8.5) + 0.35 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 16)
    return x * adsr(len(t), 0.002, 0.06)


def bell(midi, length=2.0):
    t = secs(length)
    f = hz(midi)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 2.4), (2.0, 0.5, 3.6), (2.76, 0.32, 6), (5.4, 0.2, 11), (8.93, 0.1, 18)))
    return x * adsr(len(t), 0.001, 0.4)


def tick(freq):
    """A blip of data."""
    t = secs(0.05)
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.7 * t)) * np.exp(-t * 130)


def key_press():
    t = secs(0.07)
    return band(noise(0.07), "band", [1700 + rng.random() * 900, 6200]) * np.exp(-t * 150) + 0.5 * np.sin(2 * np.pi * (210 + rng.random() * 60) * t) * np.exp(-t * 90)


def impact(size=1.0):
    t = secs(2.6)
    boom = np.sin(2 * np.pi * np.cumsum(33 + 95 * np.exp(-t * 11)) / SR) * np.exp(-t * 2.1)
    crack = band(noise(2.6), "low", 5200) * np.exp(-t * 26) * 0.7
    dust = band(noise(2.6), "band", [250, 2600]) * np.exp(-t * 4.2) * 0.14
    return np.tanh((boom * 1.7 + crack + dust) * size) * adsr(len(t), 0.0005, 0.6)


def whoosh(length, peak=0.72, low=350, high=7500):
    """Air rushing past, loudest at `peak`, crossing from one side to the other."""
    n = int(length * SR)
    p = np.arange(n) / n
    env = np.where(p < peak, (p / peak) ** 2.6, np.maximum(0, 1 - (p - peak) / (1 - peak)) ** 1.8)
    x = sweep(noise(length), low + (high - low) * env ** 1.4, 1.1)
    x = band(x, "high", 220)
    a = (np.clip((p - 0.5) * 1.5, -1, 1) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * env[:, None]


def riser(length, start=38, octaves=2.0):
    n = int(length * SR)
    p = np.arange(n) / n
    f = hz(start) * 2 ** (octaves * p ** 1.7)
    tone = np.stack([saw(f * (1 + d), n, d * 40 % 1) + saw(f * 1.5 * (1 - d), n, 0.3) * 0.5 for d in (-0.006, 0.006)], 1)
    air = band(noise(length, True), "high", 900) * 0.7
    gate = 0.62 + 0.38 * np.sin(2 * np.pi * np.cumsum(4 / BEAT * 0.25 * 2 ** (np.floor(p * 3))) / SR)
    x = sweep(tone * 0.32 + air * 0.3, 250 + 9500 * p ** 2.4, 1.3)
    return x * (p ** 1.6 * gate)[:, None] * adsr(n, 0.02, 0.012)[:, None]


def supersaw(notes, length, cutoff, attack=0.01, release=0.2, voices=5):
    n = int(length * SR)
    out = np.zeros((n, 2))
    for m in notes:
        for v in range(voices):
            d = (v - (voices - 1) / 2) / (voices / 2)
            x = saw(hz(m) * 2 ** (d * 0.15 / 12), n, rng.random())
            a = (d * 0.9 + 1) * np.pi / 4
            out += np.stack([x * np.cos(a), x * np.sin(a)], 1)
    out /= np.sqrt(voices * len(notes))
    return sweep(out, np.broadcast_to(cutoff, (n,)), 0.9) * adsr(n, attack, release)[:, None]


def growl(midi, length, talk=2.0, top=1500):
    """The bass: a clean sub under two beating, distorted saws whose filter moves with the beat."""
    n = int(length * SR)
    t = np.arange(n) / SR
    f = hz(midi)
    sub = np.sin(2 * np.pi * f * t)
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * t * talk / BEAT)
    grit = np.stack([saw(f * 2 * k, n, 0.1) + saw(f * 2 / k, n, 0.6) + 0.6 * saw(f * 4 * k, n, 0.35) for k in (1.0045, 0.9962)], 1)
    grit = np.tanh(sweep(grit * 0.7, 160 + top * lfo ** 1.6, 2.2) * 1.8)
    return (band(grit, "high", 110) * 0.42 + sub[:, None] * 0.75) * adsr(n, 0.006, 0.05)[:, None]


# ------------------------------------------------------------ the score

# Root of the bass and the chord above it, as MIDI notes.
Dm = (26, [62, 65, 69, 74])
Bb = (22, [62, 65, 70, 74])
C = (24, [60, 64, 67, 76])
F = (29, [60, 65, 69, 77])
Gm = (31, [62, 67, 70, 74])
Am = (33, [60, 64, 69, 76])

drums, tops, bass, pads, arps, fx = (bus() for _ in range(6))
duck_at = []


def hit(t, gain=1.0):
    put(drums, kick(), t, 0.95 * gain)
    duck_at.append((t, gain))


# Bars 0-2: a drone opens while each line of the print ticks into place.
n = int(2 * BAR * SR)
p = np.arange(n) / n
drone = np.stack([saw(hz(38) * k, n, 0.2) + saw(hz(50) / k, n, 0.7) * 0.5 + saw(hz(45) * k, n, 0.4) * 0.4 for k in (1.003, 0.997)], 1)
put(pads, sweep(drone, 90 + 1500 * p ** 3, 1.6) * (0.15 + 0.85 * p ** 1.3)[:, None], 0, 0.26)
put(fx, impact(0.7), 0.0, 0.32)
scale = [74, 77, 79, 81, 84, 86, 89, 91, 93, 96, 98]
for i in range(28):
    # The moment film.js starts drawing each of the logo's 28 lines.
    at = 0.1 + 1.55 * (i / 27) ** 0.8
    put(fx, tick(hz(scale[min(10, int(i / 27 * 10.99))])), at, 0.12 + 0.1 * i / 27, np.sin(i * 2.4) * 0.8)
# The name appears with a chime.
for i, m in enumerate((74, 81, 86)):
    put(arps, bell(m, 1.4), bar(1, 1) + i * S16 * 0.5, 0.16, -0.3 + 0.3 * i)
for i in range(16, 31):
    put(arps, pluck(Dm[1][[0, 2, 3, 1][i % 4]] + (12 if i % 8 > 5 else 0), 0.3, (i - 14) / 16), i * S16, 0.05 + 0.2 * ((i - 15) / 16) ** 1.5, 0.5 * (-1) ** i)
put(fx, riser(BAR * 1.0, 38, 2), bar(1) - 0.02, 0.5)
put(fx, whoosh(1.1, 0.93), bar(2) - 1.02, 0.55)

# The groove. Half-time: the snare lands once a bar, so it feels huge at 144.
KICKS = {"full": [[0, 1.75, 3.5], [0, 0.75, 2.5]], "thin": [[0], [0, 2.5]]}


def groove(start, bars, chords, kind="full", energy=1.0, fill=True):
    for b in range(bars):
        root, notes = chords[b % len(chords)]
        t0 = bar(start + b)
        for k in KICKS[kind][b % 2]:
            hit(t0 + k * BEAT, 1 if k == 0 else 0.86)
        put(drums, snare(), t0 + 2 * BEAT, 0.72)
        for s in range(16):
            if kind == "thin" and s % 2:
                continue
            accent = 1 if s % 4 == 2 else 0.5 if s % 2 == 0 else 0.34
            put(tops, hat(0.11 if s % 8 == 6 else 0.035), t0 + s * S16 + (0.006 if s % 2 else 0), 0.2 * accent * energy, 0.35 if s % 4 == 1 else -0.25)
        if fill and b % 2 == 1:
            for s in range(6):
                put(tops, hat(0.03), t0 + 3 * BEAT + s * BEAT / 6, 0.06 + 0.018 * s, -0.6 + 0.24 * s)
        for at, length, talk in ((0, 1.5, 2), (1.75, 0.7, 4), (2.5, 1.42, 3 if b % 2 else 2)):
            put(bass, growl(root + 12, length * BEAT, talk, 1700 * energy), t0 + at * BEAT, 0.62)
        for s in range(16):
            m = notes[[0, 2, 1, 3, 2, 0, 3, 1][s % 8]] + (12 if s % 16 in (6, 11, 14) else 0)
            put(arps, pluck(m, 0.3, 0.55 + 0.45 * energy), t0 + s * S16, (0.24 if s % 4 == 0 else 0.15) * energy, 0.6 * np.sin(s * 1.9))


def swell(chord, start, length, cutoff=2600, gain=0.17):
    put(pads, supersaw(chord[1] + [chord[0] + 24], length, cutoff, 0.02, 0.18), start, gain)


# Bars 2-4: first drop, headline.
put(fx, impact(1.1), bar(2), 0.62)
groove(2, 2, [Dm, Dm], energy=0.85)
swell(Dm, bar(2), 2 * BAR, 1900)
put(fx, whoosh(0.62, 0.85), bar(3) - 0.52, 0.5)
put(fx, impact(0.8), bar(3), 0.3)

# Bars 4-10: three clips, a chord each.
for start, chord in ((4, Bb), (6, F), (8, C)):
    put(fx, whoosh(0.72, 0.86), bar(start) - 0.6, 0.55)
    put(fx, impact(0.8), bar(start), 0.36)
    groove(start, 2, [chord, chord])
    swell(chord, bar(start), 2 * BAR, 3000)
put(fx, whoosh(0.45, 0.85), bar(9) - 0.38, 0.4)
# A small tune on top, so the middle has something to remember.
for start, tune in ((4, [(0, 74), (1.5, 77), (3, 81), (4, 79), (5.5, 77), (7, 74)]), (6, [(0, 81), (1.5, 77), (3, 84), (4, 81), (5.5, 79), (7, 77)]), (8, [(0, 79), (1.5, 76), (3, 84), (4, 86), (5.5, 84), (6.5, 88), (7.25, 91)])):
    for beat, m in tune:
        put(arps, bell(m, 1.4), bar(start, beat), 0.13, 0.25)
# Keys, under the typing.
for i in range(22):
    put(fx, key_press(), bar(4) + 0.12 + i * S16 * 1.35 + rng.random() * 0.03, 0.12 + 0.08 * rng.random(), rng.random() - 0.5)

# Bars 10-12: one tier each half bar, each on a higher chord.
put(fx, whoosh(0.6, 0.86), bar(10) - 0.5, 0.45)
for i, (chord, top) in enumerate(((Gm, 74), (Am, 76), (Bb, 77), (C, 79))):
    t0 = bar(10, i * 2)
    hit(t0, 0.9)
    put(fx, impact(0.6 + 0.12 * i), t0, 0.2 + 0.05 * i)
    put(bass, growl(chord[0] + (0 if chord[0] > 28 else 12), 1.9 * BEAT, 2 + i, 900 + 500 * i), t0, 0.55)
    swell(chord, t0, 2 * BEAT, 1500 + 1100 * i, 0.15 + 0.02 * i)
    for j, m in enumerate((top, top + 5, top + 12)[:2 + (i > 1)]):
        put(arps, bell(m, 1.6), t0 + j * S16, 0.22 - 0.04 * j, -0.3 + 0.3 * j)
    # As many ticks as the print gains rings.
    for j in range((3, 2, 2, 3)[i]):
        put(fx, tick(hz(top + 12 + 3 * j)), t0 + j * S16 * 0.8, 0.2, 0.5 * (-1) ** j)
for i in range(16):
    s = i / 15
    put(drums, band(snare(), "high", 250 + 500 * s), bar(11) + i * S16, 0.1 + 0.36 * s ** 2)
put(fx, riser(BAR, 43, 1.5), bar(11), 0.34)

# Bars 12-14: all four side by side. Steadier, so the prices can be read.
put(fx, impact(1.0), bar(12), 0.46)
groove(12, 2, [Bb, C], energy=0.75, fill=False)
swell(Bb, bar(12), BAR, 2400, 0.16)
swell(C, bar(13), BAR, 3200, 0.17)

# Bar 14: everything stops. A heartbeat, and air being drawn in.
for beat, g in ((0, 0.5), (0.75, 0.32), (2, 0.6), (2.75, 0.4)):
    put(drums, band(kick(0.7), "low", 170), bar(14, beat), g)
put(fx, riser(BAR - 0.05, 38, 2.6), bar(14), 0.55)
put(fx, whoosh(1.45, 0.96, 200, 11000), bar(15) - 1.4, 0.65)

# Bars 15-18: the fists meet.
put(fx, impact(1.4), bar(15), 0.85)
t = secs(3)
put(fx, band(noise(3, True), "high", 3800) * (np.exp(-t * 2.4) * adsr(len(t), 0.001, 0.5))[:, None], bar(15), 0.13)
duck_at.append((bar(15), 0.7))
D5 = (26, [62, 69, 74, 77])
n = int(3 * BAR * SR)
p = np.arange(n) / n
put(pads, supersaw([50] + D5[1] + [81], 3 * BAR, 350 + 6200 * np.exp(-p * 3.4), 0.004, 2.2, 7), bar(15), 0.32)
put(bass, growl(38, 2 * BAR, 1, 1100) * np.linspace(1, 0.05, int(2 * BAR * SR))[:, None] ** 1.3, bar(15), 0.62)
for b in (0, 1):
    for k in ([1.75, 3.5] if b == 0 else [0, 2.5]):
        hit(bar(15 + b, k), 0.62 - 0.16 * b)
    put(drums, snare(), bar(15 + b, 2), 0.5 - 0.17 * b)
    for s in range(0, 16, 2):
        put(tops, hat(0.04), bar(15 + b) + s * S16, 0.09 * (1 - (b * 16 + s) / 34), 0.3 * (-1) ** (s // 2))
for i in range(36):
    m = D5[1][[0, 2, 1, 3][i % 4]] + (12 if i % 8 > 4 else 0)
    put(arps, pluck(m, 0.34, 0.9 - i / 50), bar(15) + i * S16, 0.21 * (1 - i / 38) ** 1.1, 0.7 * np.sin(i * 1.9))
for i, m in enumerate((74, 81, 86, 89)):
    put(arps, bell(m, 3.2), bar(15) + i * S16 * 1.0, 0.24 - 0.02 * i, -0.4 + 0.27 * i)
for i, m in enumerate((86, 81, 74)):
    put(arps, bell(m, 3.0), bar(17, i * 0.5), 0.13)

# ------------------------------------------------------------ mix

# Everything but the drums steps back for each kick: that is the pumping feel.
N = len(drums)
duck = np.ones(N)
for t0, g in duck_at:
    i, m = int(t0 * SR), int(0.36 * SR)
    curve = 1 - 0.72 * g * (1 - np.linspace(0, 1, m) ** 1.3)
    curve[:120] = np.linspace(1, curve[120], 120)
    k = min(m, N - i)
    duck[i:i + k] = np.minimum(duck[i:i + k], curve[:k])
duck = duck[:, None]

plate, hall = room(1.3, 5200), room(3.4, 3400, 0.025)
arps_wet = arps + echo(arps, 3 * S16, 0.5) * 0.75
bass_mono = band(bass, "low", 130).mean(1, keepdims=True)
bass = bass - band(bass, "low", 130) + bass_mono
mix = (
    drums * 0.92
    + tops * 1.2
    + bass * duck * 0.52
    + band(pads, "high", 150) * duck * 1.35
    + band(arps_wet, "high", 260) * (0.35 + 0.65 * duck) * 1.3
    + fx * 0.95
)
send = band(arps_wet * 0.42 + pads * 0.3 * duck + fx * 0.3, "high", 240)
mix += wet(send, hall) * 0.75 * (0.4 + 0.6 * duck) + wet(drums * 0.2 + tops * 0.25, plate) * 0.4

mix = band(mix, "high", 28, 2)
# The breath before the hit: pull the room down so the contact lands harder.
t = np.arange(N) / SR
gap = np.clip((bar(15) - t) / 0.045, 0, 1) * (t < bar(15))
mix *= np.where((t > bar(15) - 0.045) & (t < bar(15)), gap, 1)[:, None]

mix = mix[:LENGTH]
air = mix - band(mix, "low", 7000, 1)
mix = mix + air * 0.22
mix /= np.percentile(np.abs(mix), 99.9) * 1.12


def limit(x, ceiling=0.89, look=0.004, release=0.09):
    """Look-ahead limiter."""
    peak = np.abs(x).max(1)
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    w = int(look * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    need = minimum_filter1d(need, 2 * w + 1)
    a, g, cur = np.exp(-1 / (release * SR)), np.empty_like(need), 1.0
    for i, v in enumerate(need.tolist()):
        cur = v if v < cur else v + (cur - v) * a
        g[i] = cur
    return np.clip(x * uniform_filter1d(g, w)[:, None], -ceiling, ceiling)


mix = limit(np.tanh(mix * 0.8) * 1.1, 0.84)
fade = np.clip((30 - np.arange(LENGTH) / SR) / 0.9, 0, 1) ** 1.4
mix *= fade[:, None]
mix[:96] *= np.linspace(0, 1, 96)[:, None]

wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
rms = lambda a, b: 20 * np.log10(np.sqrt((mix[int(bar(a) * SR):int(bar(b) * SR)] ** 2).mean()) + 1e-9)
mono = mix.mean(1)
power = np.abs(np.fft.rfft(mono)) ** 2
freq = np.fft.rfftfreq(len(mono), 1 / SR)
print("share by range, dB:", {n: round(float(10 * np.log10(power[(freq >= a) & (freq < b)].sum() / power.sum())), 1) for n, a, b in (("sub", 20, 60), ("bass", 60, 250), ("low mid", 250, 500), ("mid", 500, 2000), ("high mid", 2000, 6000), ("air", 6000, 18000))})
print("level by section, dB:", {f"{a}-{b}": round(float(rms(a, b)), 1) for a, b in ((0, 1), (1, 2), (2, 4), (4, 6), (6, 8), (8, 10), (10, 11), (11, 12), (12, 14), (14, 15), (15, 16), (16, 17), (17, 18))})
