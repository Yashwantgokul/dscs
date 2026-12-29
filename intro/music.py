"""
Soundtrack for the DSCS intro: a 12-second logo reveal. No samples; every sound is made here.

    python intro/music.py intro/build/music.wav

120 BPM, D minor, 12 seconds. The instruments are the ones from the sponsor teaser
(video/music.py); the score is new and locked to what film draws, at 60 frames a second:

    0.0-2.0   darkness, a core light grows        drone, riser, sparse ticks
    2.0-7.0   the 11 ridges rise, bottom to top   hit, pad per bar, an ascending note per ridge
    7.0-8.0   the print blooms whole              impact and a bell cluster
    8.0-9.3   the DSCS wordmark draws             chord swell, four plucks
    9.3-10.3  the tagline fades in                shimmer
    10.3-12.0 dscs.live is revealed               resolve, a bright ding, descending bells, tail
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 48000
BEAT = 60 / 120
SECONDS = 12
LENGTH = int(SR * SECONDS)
rng = np.random.default_rng(11)

hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)
secs = lambda n: np.arange(int(n * SR)) / SR

# The ridge schedule, shared with film: ridge i begins rising at 2.0 + i*0.40 and takes 0.85 s.
RIDGES, R_FROM, R_STEP = 11, 2.0, 0.40

# ------------------------------------------------------------ building blocks

def bus():
    return np.zeros((LENGTH + SR * 4, 2))


def put(track, sound, at, gain=1.0, pan=0.0):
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
    t = secs(seconds)
    tail = rng.standard_normal((len(t), 2)) * np.exp(-6.2 * t / seconds)[:, None]
    bright = band(tail, "low", dark * 2.4, 1) * np.exp(-9 * t / seconds)[:, None]
    tail = band(bright + band(tail, "low", dark, 2), "high", 180, 2)
    tail = np.concatenate([np.zeros((int(pre * SR), 2)), tail])
    return tail / np.sqrt((tail ** 2).sum(0))


def wet(x, ir):
    return np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)


def echo(x, delay, feedback=0.4, dark=3200, taps=5):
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


def hat(length=0.05):
    t = secs(length * 2.5)
    metal = sum(np.sign(np.sin(2 * np.pi * f * t + f)) for f in (3817, 5211, 6473, 7919, 9301)) / 5
    return band(metal * 0.5 + noise(length * 2.5) * 0.5, "high", 7600, 3) * np.exp(-t / length * 2.6) * adsr(len(t), 0.0005, 0.01)


def pluck(midi, length=0.32, bright=1.0):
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
    t = secs(0.05)
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.7 * t)) * np.exp(-t * 130)


def impact(size=1.0):
    t = secs(2.6)
    boom = np.sin(2 * np.pi * np.cumsum(33 + 95 * np.exp(-t * 11)) / SR) * np.exp(-t * 2.1)
    crack = band(noise(2.6), "low", 5200) * np.exp(-t * 26) * 0.7
    dust = band(noise(2.6), "band", [250, 2600]) * np.exp(-t * 4.2) * 0.14
    return np.tanh((boom * 1.7 + crack + dust) * size) * adsr(len(t), 0.0005, 0.6)


def whoosh(length, peak=0.72, low=350, high=7500):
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
    x = sweep(tone * 0.32 + air * 0.3, 250 + 9500 * p ** 2.4, 1.3)
    return x * (p ** 1.6)[:, None] * adsr(n, 0.02, 0.012)[:, None]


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
    n = int(length * SR)
    t = np.arange(n) / SR
    f = hz(midi)
    sub = np.sin(2 * np.pi * f * t)
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * t * talk / BEAT)
    grit = np.stack([saw(f * 2 * k, n, 0.1) + saw(f * 2 / k, n, 0.6) + 0.6 * saw(f * 4 * k, n, 0.35) for k in (1.0045, 0.9962)], 1)
    grit = np.tanh(sweep(grit * 0.7, 160 + top * lfo ** 1.6, 2.2) * 1.8)
    return (band(grit, "high", 110) * 0.42 + sub[:, None] * 0.75) * adsr(n, 0.006, 0.05)[:, None]


# ------------------------------------------------------------ the score

# Root of the bass, chord above it, as MIDI.
Dm = (26, [62, 65, 69, 74])
Bb = (22, [62, 65, 70, 74])
F = (29, [60, 65, 69, 77])
Dadd9 = (26, [62, 66, 69, 76])

drums, bass, pads, arps, fx = (bus() for _ in range(5))


def swell(chord, start, length, cutoff=2600, gain=0.17):
    put(pads, supersaw(chord[1] + [chord[0] + 24], length, cutoff, 0.02, 0.2), start, gain)


def pulse(start, end, gain=0.3):
    """A soft heartbeat on every beat, low-passed so it drives without a click."""
    t = start
    while t < end:
        put(drums, band(kick(0.7), "low", 185), t, gain)
        t += BEAT


# 0.0-2.0  Darkness. A drone opens and a riser pulls toward the first hit.
n = int(2 * SR)
p = np.arange(n) / n
drone = np.stack([saw(hz(38) * k, n, 0.2) + saw(hz(50) / k, n, 0.7) * 0.5 + saw(hz(45) * k, n, 0.4) * 0.4 for k in (1.003, 0.997)], 1)
put(pads, sweep(drone, 90 + 1400 * p ** 3, 1.6) * (0.1 + 0.9 * p ** 1.3)[:, None], 0, 0.24)
put(fx, impact(0.7), 0.0, 0.28)
for i in range(6):
    put(fx, tick(hz(74 + i * 3)), 0.2 + i * 0.26, 0.08 + 0.015 * i, np.sin(i * 2.3) * 0.7)
put(fx, riser(1.7, 36, 2.2), 0.3, 0.5)
put(fx, whoosh(0.8, 0.92), 1.3, 0.5)

# 2.0-7.0  The ridges rise. A hit, a chord per bar, an ascending note as each ridge lands.
put(fx, impact(1.25), 2.0, 0.6)
swell(Dm, 2.0, 2.0, 1800, 0.18)
swell(Bb, 4.0, 2.0, 2600, 0.18)
swell(F, 6.0, 1.6, 3400, 0.18)
pulse(2.0, 6.75, 0.28)
for root, at, length in ((26, 2.0, 2.0), (22, 4.0, 2.0), (29, 6.0, 1.0)):
    put(bass, growl(root, length, 1.5, 1200), at, 0.5)
scale = [62, 65, 69, 72, 74, 77, 81, 84, 86, 89, 93]
for i in range(RIDGES):
    s = R_FROM + i * R_STEP
    pan = 0.6 * np.sin(i * 1.9)
    put(arps, pluck(scale[i], 0.32, 0.4 + 0.5 * i / 10), s, 0.11 + 0.11 * i / 10, pan)
    put(fx, tick(hz(scale[i] + 12)), s + 0.85, 0.07, pan)  # the pad pops when the line lands
put(fx, riser(1.4, 44, 1.7), 5.5, 0.38)

# 7.0-8.0  The print blooms. Impact and a bell cluster.
put(fx, impact(1.0), 7.0, 0.52)
swell(Dm, 7.0, 2.2, 4200, 0.18)
for i, m in enumerate((74, 81, 86, 89)):
    put(arps, bell(m, 2.2), 7.0 + i * 0.07, 0.22 - 0.03 * i, -0.4 + 0.27 * i)

# 8.0-9.3  The DSCS wordmark draws: four plucks, one a letter.
put(fx, whoosh(0.5, 0.85), 7.95, 0.3)
swell(F, 8.0, 1.5, 3400, 0.16)
for i, m in enumerate((62, 69, 74, 77)):
    put(arps, pluck(m, 0.34, 0.9), 8.1 + i * 0.22, 0.2, -0.3 + 0.2 * i)

# 9.3-10.3  The tagline fades in: shimmer only.
swell(Dm, 9.3, 1.1, 2600, 0.12)
for i in range(8):
    put(fx, tick(hz(86 + (i % 3) * 3)), 9.4 + i * 0.1, 0.045, np.sin(i * 2.1) * 0.6)

# 10.3-12.0  dscs.live is revealed. Resolve, a bright ding, descending bells, tail.
put(fx, whoosh(0.6, 0.9, 200, 9000), 10.0, 0.5)
put(fx, impact(1.3), 10.3, 0.62)
swell(Dadd9, 10.3, 1.75, 5200, 0.2)
put(bass, growl(26, 1.7, 1.0, 1200), 10.3, 0.6)
put(arps, bell(86, 3.0), 10.46, 0.3, 0.1)
put(arps, bell(74, 3.0), 10.46, 0.22, -0.1)
pulse(10.3, 11.6, 0.22)
for i, m in enumerate((89, 86, 81, 74)):
    put(arps, bell(m, 2.6), 10.8 + i * 0.18, 0.14 - 0.015 * i, -0.4 + 0.27 * i)

# ------------------------------------------------------------ mix

plate, hall = room(1.2, 5200), room(3.0, 3400, 0.025)
arps_wet = arps + echo(arps, 0.5 * BEAT, 0.45) * 0.7
mix = (
    drums * 0.9
    + bass * 0.52
    + band(pads, "high", 150) * 1.35
    + band(arps_wet, "high", 260) * 1.25
    + fx * 0.95
)
send = band(arps_wet * 0.42 + pads * 0.3 + fx * 0.3, "high", 240)
mix += wet(send, hall) * 0.7 + wet(drums * 0.2, plate) * 0.35
mix = band(mix, "high", 28, 2)
mix = mix[:LENGTH]
air = mix - band(mix, "low", 7000, 1)
mix = mix + air * 0.22
mix /= np.percentile(np.abs(mix), 99.9) * 1.12


def limit(x, ceiling=0.89, look=0.004, release=0.09):
    peak = np.abs(x).max(1)
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    w = int(look * SR)
    need = minimum_filter1d(need, 2 * w + 1)
    a, g, cur = np.exp(-1 / (release * SR)), np.empty_like(need), 1.0
    for i, v in enumerate(need.tolist()):
        cur = v if v < cur else v + (cur - v) * a
        g[i] = cur
    return np.clip(x * uniform_filter1d(g, w)[:, None], -ceiling, ceiling)


mix = limit(np.tanh(mix * 0.8) * 1.1, 0.84)
fade = np.clip((SECONDS - np.arange(LENGTH) / SR) / 0.5, 0, 1) ** 1.4
mix *= fade[:, None]
mix[:96] *= np.linspace(0, 1, 96)[:, None]

wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
print(f"wrote {SECONDS}s, peak {np.abs(mix).max():.3f}")
