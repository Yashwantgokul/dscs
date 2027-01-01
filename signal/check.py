"""
Checks the finished film: that light and sound land together, that there is no colour, and how loud it is.

    python signal/check.py <ffmpeg>
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

here = Path(__file__).resolve().parent
B, film, ff = json.loads((here / "beats.json").read_text()), str(here / "DSCS-signal.mp4"), sys.argv[1]
run = lambda *a: subprocess.run([ff, "-hide_banner", *a], capture_output=True)
info = run("-i", film).stderr.decode(errors="ignore")
print(*re.findall(r"Duration: [\d:.]+|Stream.*", info), sep="\n")
rgb = np.frombuffer(run("-i", film, "-vf", "scale=90:160", "-f", "rawvideo", "-pix_fmt", "rgb24", "-").stdout, np.uint8).reshape(-1, 160, 90, 3).astype(float)
print("frames", len(rgb), "| most colour in any pixel (0 is none):", np.ptp(rgb, axis=3).max())
light = rgb.mean((1, 2, 3))
x = np.frombuffer(run("-i", film, "-vn", "-ac", "1", "-ar", "48000", "-f", "f32le", "-").stdout, np.float32)
env = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, "same"))
print("tint, mean red-green and blue-green:", (rgb[..., 0] - rgb[..., 1]).mean().round(3), (rgb[..., 2] - rgb[..., 1]).mean().round(3))
print("film", len(rgb) / 30, "s, sound", round(len(x) / 48000, 2), "s")
print("strike  picture(ms)  sound(ms)   after the beat")
for at, *_ in B["strikes"]:
    f = int(round(at * 30)); d = np.diff(light[max(0, f - 4):f + 5]); pic = (max(0, f - 4) + 1 + int(d.argmax())) / 30
    a = int((at - 0.1) * 48000); e = env[a:a + 14400]; r = np.log(e[480:] + 1e-4) - np.log(e[:-480] + 1e-4); snd = (a + 240 + int(r.argmax())) / 48000
    print(f"{at:6.2f} {1000 * (pic - at):9.0f} {1000 * (snd - at):10.0f}")
db = lambda a, z: 20 * np.log10(np.sqrt((x[int(a * 48000):int(z * 48000)] ** 2).mean()) + 1e-9)
print("dB: before the silence", round(db(16, 17), 1), "| silence", round(db(B["shots"]["still"] + 0.08, B["shots"]["still"] + 0.3), 1), "| on his face", round(db(B["face"], B["face"] + 0.4), 1))
print("dB: in the dark", round(db(B["dark"] + 0.15, B["steps"][0] - 0.02), 1), "| his steps", *(round(db(a, a + 0.12), 1) for a in B["steps"]), "| he is here", round(db(B["here"], B["here"] + 0.4), 1))
print("light, 0 to 255: in the dark", round(light[int(22.3 * 30)], 2), "| he is here", round(light[int(B["here"] * 30) + 4], 1))
out = run("-i", film, "-af", "ebur128=peak=true", "-f", "null", "-").stderr.decode(errors="ignore")
print(*re.findall(r"I: +-?[\d.]+ LUFS|Peak: +-?[\d.]+ dBFS", out[out.rindex("Summary"):]))
