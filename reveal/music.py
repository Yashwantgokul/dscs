"""
Soundtrack and narration of the reveal film. No samples: everything but the voice is made here.

    python reveal/music.py reveal/build/sound.wav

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
drums, pads, arps, fx, voice = (bus() for _ in range(5))

# ---------------------------------------------------------------- before the name: a drone that keeps tightening
n = int(B["dark"] * SR)
p = np.arange(n) / n
drone = np.stack([saw(hz(26) * k, n, 0.2) + saw(hz(38) / k, n, 0.7) * 0.6 + saw(hz(45) * k, n, 0.4) * 0.3 for k in (1.003, 0.997)], 1)
put(pads, sweep(drone, 110 + 120 * np.sin(p * 40) ** 2 + 1500 * p ** 2.6, 1.5) * (0.35 + 0.65 * p)[:, None] * adsr(n, 0.3, 0.05)[:, None], 0, 0.3)
put(fx, impact(0.9), 0.0, 0.4)
for name, hit in (("weak", 0.2), ("worth", 0.2), ("vit", 0.34), ("curiosity", 0.2), ("prepared", 0.26), ("tonight", 0.2)):
    put(fx, whoosh(0.5, 0.92), S[name] - 0.5, 0.2)
    put(fx, impact(0.9), S[name], hit)
t = S["weak"]
while t < B["dark"] - 0.2:  # a heartbeat, twice as fast once his hand closes
    put(drums, band(kick(0.9), "low", 210), t, 0.34)
    t += BEAT if t < S["prepared"] else BEAT / 2
t, i = 0.0, 0
while t < B["dark"] - 0.3:  # a clock in the network
    put(fx, tick(hz(86 if i % 4 else 93)), t, 0.03 + 0.045 * t / B["dark"], 0.6 * np.sin(i * 1.7))
    t += BEAT / 2
    i += 1
for i in range(9):  # links snap
    put(fx, band(noise(0.05), "high", 2500) * np.exp(-secs(0.05) * 90), B["hurt"] + 0.05 + i * 0.07 + 0.02 * np.sin(i * 9), 0.16, np.sin(i * 2.9) * 0.8)
put(pads, supersaw([50, 57, 62, 65], 2.4, 2200, 0.25, 0.5), S["vit"], 0.15)
for i, m in enumerate((62, 69, 74)):
    put(arps, bell(m, 2.2), S["vit"] + 0.04 + i * 0.1, 0.13, -0.3 + 0.3 * i)
put(pads, supersaw([46, 53, 58, 62], 2.2, 2400, 0.1, 0.3), S["curiosity"], 0.13)
put(pads, supersaw([48, 55, 60, 64], 1.6, 3000, 0.08, 0.2), S["prepared"], 0.14)
put(fx, riser(B["dark"] - S["tonight"], 38, 2.0), S["tonight"], 0.42)

# ---------------------------------------------------------------- silence, and then his name
put(fx, impact(1.4), B["name"], 0.85)
put(pads, supersaw([38, 50, 57, 62], 0.95, 3200, 0.005, 0.5), B["name"], 0.2)
buzz = np.tanh(3 * np.sin(2 * np.pi * 100 * secs(0.8))) * (0.3 + 0.7 * (np.sin(2 * np.pi * 17 * secs(0.8)) > -0.2)) * np.exp(-secs(0.8) * 3.5)
put(fx, band(buzz, "band", [180, 5000]), B["name"], 0.15)  # neon
put(arps, bell(74, 2.0), B["name"] + 0.02, 0.2)

# ---------------------------------------------------------------- the turn, the photo, the face
put(fx, whoosh(0.9, 0.78, 200, 6500), S["turn"] - 0.02, 0.85)
put(fx, impact(1.2), B["flash"], 0.6)
shot = band(noise(0.16), "high", 1800) * np.exp(-secs(0.16) * 45)
put(fx, shot, B["flash"], 0.55)
put(fx, shot, B["flash"] + 0.09, 0.3)
ring = np.sin(2 * np.pi * hz(98) * secs(0.5)) * np.linspace(1, 0.2, len(secs(0.5)))
put(fx, ring, B["flash"], 0.035)
steps = np.repeat(rng.choice([0, 1, 1], 40), SR // 80)
tear = np.tanh(saw(np.repeat(rng.uniform(60, 900, 40), SR // 80), len(steps)) * 2) * steps
put(fx, band(tear, "high", 300), S["grin"] - 0.07, 0.2)
put(drums, growl(26, S["final"] - S["grin"], 4, 2200), S["grin"], 0.5)
put(fx, whoosh(0.4, 0.95), S["final"] - 0.38, 0.6)

# ---------------------------------------------------------------- the community
put(fx, impact(1.5), S["final"], 0.9)
put(pads, supersaw([38, 50, 57, 62, 65], B["dscs"] - S["final"], 3600, 0.005, 0.15), S["final"], 0.22)
put(drums, growl(26, B["dscs"] - S["final"], 1, 1400), S["final"], 0.42)
for k in range(3):
    put(drums, kick(1.0), S["final"] + 0.5 * (k + 1), 0.4)
put(fx, whoosh(0.4, 0.95), B["dscs"] - 0.38, 0.5)
put(fx, impact(1.6), B["dscs"], 1.0)
put(pads, supersaw([38, 50, 57, 62, 66, 69], B["end"] - B["dscs"], 5200, 0.005, 0.9), B["dscs"], 0.24)
put(drums, growl(26, 1.3, 1, 1200), B["dscs"], 0.42)
for i, m in enumerate((74, 78, 81, 86)):
    put(arps, bell(m, 2.0), B["dscs"] + 0.03 + i * 0.07, 0.17, -0.45 + 0.3 * i)
for i in range(3):
    put(drums, kick(1.1), B["motto"] + i * B["mottoStep"], 0.42)
    put(arps, pluck(74 + (0, 4, 7)[i], 0.3, 1.0), B["motto"] + i * B["mottoStep"], 0.16)

# ---------------------------------------------------------------- the voice
for name, at in B["voice"].items():
    sr, x = wavfile.read(here / "build" / f"vo-{name}.wav")
    x = resample_poly(x / 32768, SR, sr)
    x = band(band(x, "high", 70), "low", 11000)
    x = x / np.sqrt((x[np.abs(x) > 0.02] ** 2).mean()) * 0.17
    x = np.tanh((x + band(x, "low", 190) * 0.55) * 1.7) / 1.7
    put(voice, x * adsr(len(x), 0.004, 0.03), at, 1.25 if name in ("vit", "name", "society", "dscs") else 1.0)

hall, plate = room(2.8, 3200, 0.025), room(1.1, 4800)
music = drums * 0.85 + band(pads, "high", 45) * 1.1 + arps * 1.0 + fx * 0.9 + wet(band(arps * 0.5 + pads * 0.25 + fx * 0.3, "high", 220), hall) * 0.7
music = band(music, "high", 28)[:LENGTH]
music /= np.percentile(np.abs(music), 99.9) * 1.25
said = uniform_filter1d(np.abs(voice[:LENGTH]).max(1), int(0.16 * SR))
duck = 1 - 0.74 * np.clip(said / 0.05, 0, 1)
duck = uniform_filter1d(duck, int(0.05 * SR))
spoken = voice[:LENGTH] + wet(voice, plate)[:LENGTH] * 0.1 + wet(band(voice, "high", 250), hall)[:LENGTH] * 0.13
quiet = np.ones(LENGTH)
quiet[int((B["dark"] + 0.02) * SR):int((B["name"] - 0.01) * SR)] = 0.12  # the pause before the name really is one
quiet = uniform_filter1d(quiet, int(0.02 * SR))
mix = music * (duck * quiet)[:, None] + spoken * 1.5


def limit(x, ceiling=0.89, look=0.004, release=0.09):
    need = np.minimum(1, ceiling / np.maximum(np.abs(x).max(1), 1e-9))
    w = int(look * SR)
    need = minimum_filter1d(need, 2 * w + 1)
    a, g, cur = np.exp(-1 / (release * SR)), np.empty_like(need), 1.0
    for i, v in enumerate(need.tolist()):
        cur = v if v < cur else v + (cur - v) * a
        g[i] = cur
    return np.clip(x * uniform_filter1d(g, w)[:, None], -ceiling, ceiling)


mix = limit(mix * 1.15, 0.86)
mix *= (np.clip((B["end"] - np.arange(LENGTH) / SR) / 0.35, 0, 1) ** 1.3)[:, None]
mix[:96] *= np.linspace(0, 1, 96)[:, None]
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
over = [20 * np.log10(np.sqrt((spoken[int(a * SR):int((a + 0.6) * SR)] ** 2).mean()) * 1.5 / np.sqrt(((music * duck[:, None])[int(a * SR):int((a + 0.6) * SR)] ** 2).mean())) for a in B["voice"].values()]
print("sound: voice above music, in dB:", dict(zip(B["voice"], np.round(over, 1).tolist())))
