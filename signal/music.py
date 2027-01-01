"""
Soundtrack and narration of the signal film. No samples: everything but the voice is made here.

    python signal/music.py signal/build/sound.wav

The instruments and the limiter are the ones of the intro (intro/music.py). The times come from beats.json, so the
hits stay on the cuts. The music steps back whenever the voice speaks.
"""
import json
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
B = json.loads((here / "beats.json").read_text())
tools = (here.parent / "intro" / "music.py").read_text(encoding="utf8").split("# ------------------------------------------------------------ the score")[0]
exec(tools.replace("SECONDS = 12", f"SECONDS = {B['end']}"))
from scipy.signal import resample_poly

S = B["shots"]
drums, pads, arps, fx, voice, near = (bus() for _ in range(6))  # near: what is still heard when everything else stops
STILL, FACE, END = S["still"], B["face"], B["end"]


def thunder(power, close=0.5):
    """A crack, and then the sky rolling away."""
    t = secs(4.5)
    crack = band(noise(4.5, True), "high", 900) * (np.exp(-t * 16) + 0.5 * np.exp(-np.abs(t - 0.14) * 30))[:, None] * close
    roll = sum(np.exp(-np.maximum(t - d, 0) * k) * (t > d) * g for d, k, g in ((0, 2.2, 1), (0.32, 2.6, 0.7), (0.8, 2.0, 0.55), (1.5, 1.6, 0.4)))
    low = band(noise(4.5, True), "low", 170) * 3.4 + band(noise(4.5, True), "band", [120, 700]) * 0.5
    return np.tanh((low * uniform_filter1d(roll, 900)[:, None] + crack) * power) * adsr(len(t), 0.001, 1.2)[:, None]


# ---------------------------------------------------------------- the storm: rain and wind, all the way, except in the silence
n = LENGTH
t = np.arange(n) / SR
drops = band(noise(END, True), "band", [900, 9000]) * 0.5 + band(noise(END, True), "low", 420) * 0.45
gusts = sweep(noise(END, True), 380 + 260 * np.sin(t * 0.9) * np.sin(t * 0.37 + 1), 3.0) * (0.5 + 0.5 * np.sin(t * 0.7 + 2))[:, None]
put(fx, (drops * 0.055 + gusts * 0.05) * np.clip(t / 0.15, 0, 1)[:, None], 0)
for at, power, *_ in B["strikes"]:  # with the light: this storm is right above us
    boom = thunder(0.9 + 0.5 * power, 0.8 if at in (0.3, FACE, B["here"], 29.0) else 0.5)
    if at == B["here"]:
        boom *= np.exp(-np.maximum(secs(4.5) - 0.5, 0) * 4.5)[:, None]  # gone before his name is said
    put(fx, boom, at, (0.62 * power + 0.12) * (0.5 if at == S["wide"] else 1))  # softer under the narrator

# ---------------------------------------------------------------- the city, and its lights
n = int(STILL * SR)
p = np.arange(n) / n
drone = np.stack([saw(hz(26) * k, n, 0.2) + saw(hz(38) / k, n, 0.7) * 0.6 + saw(hz(45) * k, n, 0.4) * 0.3 for k in (1.003, 0.997)], 1)
put(pads, sweep(drone, 110 + 110 * np.sin(p * 40) ** 2 + 900 * p ** 2.2, 1.5) * (0.35 + 0.65 * p)[:, None] * adsr(n, 0.8, 0.02)[:, None], 0, 0.3)
put(fx, whoosh(0.6, 0.92), S["city"] - 0.55, 0.3)
at = S["city"]
while at < B["outs"][-1] - 0.1:
    put(drums, band(kick(0.9), "low", 210), at, 0.34)
    at += BEAT
for i, at in enumerate(B["outs"]):  # a breaker, and the hum that dies with it
    q = secs(0.5)
    down = np.sin(2 * np.pi * np.cumsum(hz(57 - 2 * i) * np.exp(-q * 3.2)) / SR) * np.exp(-q * 6)
    put(fx, np.tanh(down * 2), at, 0.16 + 0.02 * i, np.sin(i * 2.3) * 0.6)
    put(fx, band(noise(0.06), "band", [700, 5000]) * np.exp(-secs(0.06) * 90), at, 0.55, np.sin(i * 2.3) * 0.6)
    put(drums, kick(1.0), at, 0.26 + 0.06 * i)

# ---------------------------------------------------------------- the switch, the code, the fingerprint
ON, (D0, D1) = B["switch"], B["decode"]
put(fx, band(noise(0.09), "band", [400, 3800]) * np.exp(-secs(0.09) * 60), ON, 0.9)
put(fx, impact(1.2), ON, 0.6)
for d in (0.16, 0.3):
    put(fx, band(noise(0.05), "band", [1200, 6000]) * np.exp(-secs(0.05) * 90), ON + d, 0.4)
q = secs(STILL - ON)
hum = np.tanh(2 * np.sin(2 * np.pi * 50 * q) + np.sin(2 * np.pi * 100 * q)) * 0.5 + 0.2 * np.sin(2 * np.pi * 400 * q)
put(fx, band(hum, "high", 90) * adsr(len(q), 0.05, 0.02), ON, 0.05)
at, i = B["code"], 0
while at < D1:  # every glyph ticks; they fall into step as the print appears
    put(fx, tick(hz([86, 93, 98, 90][i % 4] if at < D0 else 74 + [0, 3, 7, 10, 12, 15, 19, 22][min(7, int((at - D0) / (D1 - D0) * 8))])), at, 0.09 + 0.06 * (at > D0), np.sin(i * 1.7) * 0.7)
    at += 0.045 + 0.05 * abs(np.sin(i * 12.9)) if at < D0 else BEAT / 8
    i += 1
put(fx, riser(B["words"][0][0] - D0, 38, 2.0), D0, 0.42)
DECODE, DEFEND, DOMINATE = (w[0] for w in B["words"])
put(fx, impact(1.5), DECODE, 0.85)
put(pads, supersaw([38, 50, 57, 62, 65], 1.3, 3600, 0.005, 0.6), DECODE, 0.2)
for i, m in enumerate((74, 77, 81, 86)):
    put(arps, bell(m, 2.2), DECODE + 0.02 + i * 0.05, 0.14, -0.45 + 0.3 * i)

# ---------------------------------------------------------------- VIT Chennai
VIT = S["vit"]
buzz = np.tanh(3 * np.sin(2 * np.pi * 100 * secs(0.9))) * (0.3 + 0.7 * (np.sin(2 * np.pi * 15 * secs(0.9)) > -0.2)) * np.exp(-secs(0.9) * 3.5)
put(fx, band(buzz, "band", [180, 5000]), VIT + 0.12, 0.13)
put(pads, supersaw([46, 53, 58, 62], DEFEND - VIT, 1900, 0.2, 0.1), VIT, 0.15)
for k in range(5):
    put(drums, kick(0.9), DEFEND - BEAT * (5 - k), 0.26 + 0.03 * k)
put(fx, whoosh(0.5, 0.95), DEFEND - 0.48, 0.5)
put(fx, impact(1.5), DEFEND, 0.9)
put(fx, whoosh(0.7, 0.25, 150, 2500), DEFEND, 0.5)  # the cloak
put(pads, supersaw([48, 55, 60, 64, 67], STILL - DEFEND, 3800, 0.005, 0.02), DEFEND, 0.22)
put(drums, growl(24, STILL - DEFEND, 2, 1600), DEFEND, 0.42)
put(fx, riser(STILL - DEFEND, 43, 1.5), DEFEND, 0.3)

# ---------------------------------------------------------------- silence, a heart, and the turn
for at in (STILL + 0.35, STILL + 0.9, S["visor"] + 0.05):
    put(near, band(kick(0.9), "low", 150), at, 0.5)
    put(near, band(kick(0.7), "low", 130), at + 0.2, 0.34)
put(near, whoosh(0.95, 0.6, 160, 3200), S["turn"] - 0.02, 0.6)

# ---------------------------------------------------------------- the visor
LINE, SNOW, TEAR, GRIN = B["line"], B["static"], B["tear"], B["grin"]
q = secs(0.3)
put(near, np.sin(2 * np.pi * np.cumsum(2200 + 9500 * (1 - np.exp(-q * 14))) / SR) * np.exp(-q * 9), LINE, 0.06)  # an old tube wakes up
put(near, band(noise(0.04), "high", 1500) * np.exp(-secs(0.04) * 110), LINE, 0.5)
put(near, band(kick(0.8), "low", 300), LINE, 0.22)
length = FACE - SNOW
snow = band(noise(length, True), "band", [1100, 9000]) * np.repeat(rng.uniform(0.5, 1, int(length * 24) + 1), SR // 24)[:int(length * SR), None]
put(near, snow * np.linspace(0.25, 1, len(snow))[:, None] ** 1.5, SNOW, 0.13)
put(near, riser(length, 45, 1.5), SNOW, 0.4)
put(fx, impact(1.6), FACE, 1.0)
put(fx, band(noise(0.16), "high", 1800) * np.exp(-secs(0.16) * 45), FACE, 0.5)
put(pads, supersaw([38, 39, 50, 57], GRIN - FACE, 3000, 0.003, 0.03), FACE, 0.2)
length = int((GRIN - TEAR) * 80) + 1
steps = np.repeat(rng.choice([0, 1, 1], length), SR // 80)
tear = np.tanh(saw(np.repeat(rng.uniform(60, 900, length), SR // 80), len(steps)) * 2) * steps
put(fx, band(tear, "high", 300), TEAR, 0.24)
put(fx, impact(1.3), GRIN, 0.75)
put(drums, growl(26, B["dark"] - GRIN, 4, 2400), GRIN, 0.55)

# ---------------------------------------------------------------- everything goes dark, and someone walks
DARK, NEAR, HERE, NAME, WIDE, DSCS = B["dark"], B["near"], B["here"], B["name"], S["wide"], B["dscs"]
q = secs(0.6)
put(near, band(noise(0.06), "band", [700, 5000]) * np.exp(-secs(0.06) * 90), DARK, 0.6)
put(near, np.tanh(2 * np.sin(2 * np.pi * np.cumsum(hz(50) * np.exp(-q * 3.5)) / SR) * np.exp(-q * 6)), DARK, 0.4)


def step():
    """A heavy boot on a wet roof."""
    t = secs(0.45)
    sole = np.sin(2 * np.pi * np.cumsum(40 + 70 * np.exp(-t * 30)) / SR) * np.exp(-t * 12)
    grit = band(noise(0.45), "band", [320, 2400]) * (np.exp(-t * 40) + 0.4 * np.exp(-np.abs(t - 0.075) * 70))
    return np.tanh(sole * 1.8 + grit * 0.6 + band(noise(0.45), "high", 3200) * np.exp(-t * 18) * 0.14) * adsr(len(t), 0.001, 0.1)


for i, at in enumerate(B["steps"]):
    put(near, step(), at, 0.5 + 0.17 * i, (-0.25, 0.25, 0)[i])
put(fx, impact(1.3), NEAR, 0.7)
put(fx, impact(1.6), HERE, 1.0)
put(fx, whoosh(0.8, 0.2, 140, 2600), HERE, 0.65)  # the cloak
put(drums, growl(26, NAME - 0.08 - HERE, 2, 2200), HERE, 0.5)
put(pads, supersaw([38, 50, 53, 57, 62], NAME - 0.08 - HERE, 3400, 0.005, 0.03), HERE, 0.2)
P0, P1 = B["print"]
for i, m in enumerate((62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86)):  # a note for every line of the print
    put(arps, bell(m, 1.3), P0 + i * (P1 - P0) * 0.07, 0.085 + 0.004 * i, np.sin(i * 1.9) * 0.6)
put(fx, impact(1.6), NAME, 0.65)
put(pads, supersaw([38, 50, 57, 62], WIDE - NAME, 3600, 0.005, 0.1), NAME, 0.2)
put(drums, growl(26, WIDE - NAME, 1, 1200), NAME, 0.4)
put(arps, bell(74, 2.0), NAME + 0.02, 0.2)
for k in range(2):
    put(drums, kick(1.0), NAME + BEAT * (k + 1), 0.4)

# ---------------------------------------------------------------- the same roof, and who we are
put(fx, whoosh(0.4, 0.95), WIDE - 0.38, 0.5)
put(fx, impact(1.6), DSCS, 0.55)
M = B["motto"]
put(pads, supersaw([46, 53, 58, 62, 65], 1.18, 4200, 0.005, 0.1), DSCS, 0.22)
put(pads, supersaw([48, 55, 60, 64, 67], M[0] - DSCS - 1.15, 4200, 0.005, 0.1), DSCS + 1.15, 0.22)
put(pads, supersaw([38, 50, 57, 62, 66, 69], END - M[0], 5200, 0.005, 0.7), M[0], 0.24)
put(drums, growl(26, END - M[0], 1, 1200), M[0], 0.36)
for i, m in enumerate((74, 78, 81, 86)):
    put(arps, bell(m, 2.0), DSCS + 0.03 + i * 0.07, 0.15, -0.45 + 0.3 * i)
for i, at in enumerate(M):
    put(drums, kick(1.2), at, 0.6)
    put(fx, impact(1.2), at, 0.45 + 0.15 * i)
    put(arps, bell(74 + (0, 4, 7)[i], 1.4), at, 0.14)

# ---------------------------------------------------------------- the voice
for name, at in B["voice"].items():
    sr, x = wavfile.read(here / "build" / f"vo-{name}.wav")
    x = resample_poly(x / 32768, SR, sr)
    x = band(band(x, "high", 70), "low", 11000)
    x = x / np.sqrt((x[np.abs(x) > 0.02] ** 2).mean()) * 0.17
    x = np.tanh((x + band(x, "low", 190) * 0.55) * 1.7) / 1.7
    put(voice, x * adsr(len(x), 0.004, 0.03), at, 1.8 if name == "name" else 1.6 if name == "society" else 1.25 if name in ("vit", "name", "society", "decode", "defend", "dominate") else 1.05)

hall, plate = room(2.8, 3200, 0.025), room(1.1, 4800)
music = drums * 0.85 + band(pads, "high", 45) * 1.1 + arps * 1.0 + fx * 0.9 + wet(band(arps * 0.5 + pads * 0.25 + fx * 0.3, "high", 220), hall) * 0.7
music = band(music, "high", 28)[:LENGTH]
music /= np.percentile(np.abs(music), 99.9) * 1.25
said = uniform_filter1d(np.abs(voice[:LENGTH]).max(1), int(0.16 * SR))
duck = 1 - 0.62 * np.clip(said / 0.05, 0, 1)
duck[int(B["voice"]["name"] * SR):int((B["voice"]["name"] + 0.75) * SR)] *= 0.7
duck = uniform_filter1d(duck, int(0.05 * SR))
spoken = voice[:LENGTH] + wet(voice, plate)[:LENGTH] * 0.1 + wet(band(voice, "high", 250), hall)[:LENGTH] * 0.15
quiet = np.ones(LENGTH)
quiet[int(STILL * SR):int((FACE - 0.005) * SR)] = 0.015  # everything stops, until the lightning on his face
quiet[int((DARK + 0.03) * SR):int((NEAR - 0.005) * SR)] = 0.05  # and again, while he cannot be seen
quiet = uniform_filter1d(quiet, int(0.012 * SR))
close = near[:LENGTH] + wet(near, hall)[:LENGTH] * 0.35
close *= np.where((np.arange(LENGTH) < (FACE - 0.01) * SR) | (np.arange(LENGTH) > (DARK - 0.005) * SR), 1, 0.0)[:, None] * 0.9
mix = music * (duck * quiet)[:, None] + close + spoken * 1.5


def limit(x, ceiling=0.89, look=0.004, release=0.09):
    need = np.minimum(1, ceiling / np.maximum(np.abs(x).max(1), 1e-9))
    w = int(look * SR)
    need = minimum_filter1d(need, 2 * w + 1)
    a, g, cur = np.exp(-1 / (release * SR)), np.empty_like(need), 1.0
    for i, v in enumerate(need.tolist()):
        cur = v if v < cur else v + (cur - v) * a
        g[i] = cur
    return np.clip(x * uniform_filter1d(g, w)[:, None], -ceiling, ceiling)


mix = limit(mix * 1.15, 0.77)
mix *= (np.clip((B["end"] - np.arange(LENGTH) / SR) / 0.35, 0, 1) ** 1.3)[:, None]
mix[:96] *= np.linspace(0, 1, 96)[:, None]
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
over = [20 * np.log10(np.sqrt((spoken[int(a * SR):int((a + 0.6) * SR)] ** 2).mean()) * 1.5 / np.sqrt(((music * duck[:, None])[int(a * SR):int((a + 0.6) * SR)] ** 2).mean())) for a in B["voice"].values()]
print("sound: voice above music, in dB:", dict(zip(B["voice"], np.round(over, 1).tolist())))
