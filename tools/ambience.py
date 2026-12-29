"""Builds sounds/street-*.mp3, the background of the city, from field recordings.

  pip install librosa soundfile scipy
  python3 -I tools/ambience.py <folder with the recordings from freesound.org> <sounds folder>

Every file goes round without a seam: the end is blended into the beginning. An MP3 has a little silence at both ends,
so there is a bit more of the loop before and after it; js/sound/ambience.js plays only the part between.
"""

import subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt

SR = 32000
BLEND = 3  # seconds the end and the beginning overlap
MARGIN = 0.25  # seconds of the loop repeated at both ends, MARGIN in ambience.js

# name: (recording, from second, seconds, lowest and highest Hz, channels)
# The hum is meant to be like a distant highway, with nothing sharp in it: so little treble.
LOOPS = {
    "hum": ("208502_1756543", 54, 30, 90, 600, 2),
    "rain": ("380651_5902878", 56, 24, 200, 1600, 2),
    # Switched off at the moment, see SWITCHED_ON in js/sound/ambience.js.
    "swifts": ("611708_2247456", 62, 32, 900, 12000, 2),
    "crickets": ("522298_9084007", 88, 24, 1100, 12000, 2),
    "dogs": ("705299_1661766", 72, 40, 250, 5000, 1),
    "market": ("159614_804763", 76, 34, 180, 9000, 1),
    "tavern": ("321626_948861", 154, 30, 200, 3400, 1),
    "workshop": ("254371_436215", 4, 36, 250, 7000, 1),
    "fountain": ("156969_464357", 6, 20, 250, 11000, 1),
}
EVEN = ["hum", "rain"]  # nothing may stick out of these
LOUD = 0.08  # all are equally loud here; ambience.js decides how loud they are in the street


def load(path, start, seconds, channels):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(seconds), "-i", str(path)]
        + ["-ac", str(channels), "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.float32).astype(float).reshape(-1, channels)


def even_out(y):
    """Nothing sticks out: what is louder than the rest for a moment, a car or a call, comes down to it."""
    window = np.hanning(SR // 5)
    power = np.convolve((y**2).mean(1), window / window.sum(), "same")
    level = np.sqrt(power) + 1e-6
    return y * ((level / np.median(level)) ** -0.85)[:, None]


def loop(y):
    n = BLEND * SR
    part = np.linspace(0, np.pi / 2, n)[:, None]
    y = y.copy()
    y[:n] = y[:n] * np.sin(part) + y[-n:] * np.cos(part)
    return y[:-n]


def main():
    recordings, out = Path(sys.argv[1]), Path(sys.argv[2])
    for name, (file, start, seconds, low, high, channels) in LOOPS.items():
        y = load(recordings / f"{file}.mp3", start, seconds, channels)
        y = sosfiltfilt(butter(2, [low, high], "band", fs=SR, output="sos"), y, axis=0)
        y = loop(even_out(y) if name in EVEN else y)
        y *= LOUD / np.sqrt((y**2).mean())
        y = np.tanh(y / 0.8) * 0.8  # a single loud knock must not clip
        m = int(MARGIN * SR)
        y = np.concatenate([y[-m:], y, y[:m]])
        with tempfile.TemporaryDirectory() as t:
            sf.write(f"{t}/a.wav", y, SR)
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", f"{t}/a.wav", "-b:a", "72k" if channels == 2 else "48k"]
                + ["-map_metadata", "-1", str(out / f"street-{name}.mp3")],
                check=True,
            )
        print(name, round(len(y) / SR - 2 * MARGIN, 2), "s, peak", np.abs(y).max().round(2))


if __name__ == "__main__":
    main()
