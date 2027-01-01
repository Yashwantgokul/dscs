"""
The narrator of the signal film. Kokoro, a free voice that runs on this computer.

    python signal/voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> signal/build

Writes one WAV per line and lines.json with how long each one lasts. Needs kokoro-onnx, soundfile, numpy.
"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    ("weakness", "Every system has a weakness.", 1.15),
    ("looking", "And someone is always looking for it.", 1.25),
    ("trace", "They left no trace.", 1.1),
    ("found", "We found the fingerprint.", 1.15),
    ("vit", "From V I T Chennai, a new guardian rises.", 1.25),
    ("name", "Ropa.", 0.9),
    ("society", "Department Society of Cyber Security.", 1.3),
    ("decode", "Decode.", 1.05),
    ("defend", "Defend.", 1.05),
    ("dominate", "Dominate.", 1.05),
]
DEEP = 0.89
models, out = Path(sys.argv[1]), Path(sys.argv[2])
voice = sys.argv[3] if len(sys.argv) > 3 else "am_fenrir"
k = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
info = {}
for name, text, speed in LINES:
    x, sr = k.create(text, voice=voice, speed=speed, lang="en-gb" if voice.startswith("b") else "en-us")
    loud = np.flatnonzero(np.abs(x) > 0.012)
    x = x[max(0, loud[0] - 300):loud[-1] + 1500]
    # A little slower and deeper than it was spoken, like a trailer.
    x = np.interp(np.arange(0, len(x) - 1, DEEP), np.arange(len(x)), x)
    sf.write(out / f"vo-{name}.wav", x, sr)
    info[name] = round(len(x) / sr, 3)
(out / "lines.json").write_text(json.dumps(info, indent=1))
print(voice, info, "total", round(sum(info.values()), 2))
