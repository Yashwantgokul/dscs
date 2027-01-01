"""
The narrator of the reveal film. Kokoro, a free voice that runs on this computer.

    python reveal/voice.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> reveal/build

Writes one WAV per line and lines.json with how long each one lasts. Needs kokoro-onnx, soundfile, numpy.
"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    ("world", "In a world driven by technology,", 1.47),
    ("connection", "where every connection has a vulnerability,", 1.47),
    ("system", "and every system has something worth protecting.", 1.47),
    ("vit", "At V I T Chennai, a new generation is stepping forward.", 1.47),
    ("curiosity", "Driven by curiosity.", 1.47),
    ("united", "United by technology.", 1.47),
    ("prepared", "Prepared to defend the digital world.", 1.47),
    ("tonight", "Tonight, a new identity emerges.", 1.3),
    ("name", "Ropa.", 0.95),
    ("society", "Department Society of Cyber Security.", 1.4),
    ("dscs", "D. S. C. S.", 1.1),
    ("motto", "Defend. Detect. Secure.", 1.2),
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
