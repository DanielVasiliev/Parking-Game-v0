"""Builds sounds/bumps.mp3 and bumps.json: a small car's wheel dropping into a hole, from real recordings.

    python3 tools/bumps.py <folder with the recordings>

Needs numpy and ffmpeg. The recordings and their licenses are listed in sounds/SOURCES.md.
Phone speakers play almost nothing below 180 Hz, so the body of the thump is moved up to where they do, and whatever is
sharp or hissy is taken away: a dull thud plus bright noise is how a snare drum sounds.
"""

import json, pathlib, subprocess, sys
import numpy as np

RATE = 44100
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / "sounds"


def load(name):
    raw = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(src / name),
            "-ac",
            "1",
            "-ar",
            str(RATE),
            "-f",
            "f32le",
            "-",
        ],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype="<f4").astype(float)


def shape(x, low, high):  # keep what lies between two pitches, with soft slopes
    n = len(x) + RATE // 4
    f = np.fft.rfftfreq(n, 1 / RATE)
    return np.fft.irfft(
        np.fft.rfft(x, n) / np.sqrt((1 + (low / np.maximum(f, 1)) ** 4) * (1 + (f / high) ** 6)), n
    )


def pitch(x, k):
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


rand, long = np.random.default_rng(4), int(0.42 * RATE)
box = load("toolbox.wav")[int(0.462 * RATE) : int(0.95 * RATE)]
time = np.arange(long) / RATE
cabin = shape(rand.normal(size=long) * np.exp(-time / 0.035), 120, 520)
cabin /= np.sqrt((cabin**2).sum())  # the sheet-metal body around the driver
pieces, marks, at = [], [], 0.0
for i in range(5):
    thump = shape(pitch(load(f"impactSoft_heavy_00{i}.ogg"), 1.32 + 0.06 * i), 70, 620)
    loose = shape(pitch(box, 0.84 + 0.05 * i), 160, 850)
    x = np.zeros(long)
    a, b = thump[:long], loose[: long - 900]
    x[: len(a)] += a / np.abs(a).max()
    x[900 : 900 + len(b)] += 0.2 * b / np.abs(b).max()  # things inside answer 20 ms later
    n = 2 * long
    wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(cabin, n), n)[:long]
    x = shape(x + 0.55 * wet, 60, 800)[:long]
    x *= np.minimum(1, time / 0.012) ** 2 * np.minimum(
        1, (long / RATE - time) / 0.12
    )  # rubber gives way: no click at the start
    x *= 0.7 / np.abs(x).max()
    pieces += [x, np.zeros(int(0.08 * RATE))]
    marks.append({"at": round(at, 4), "long": round(long / RATE, 4)})
    at += (long + int(0.08 * RATE)) / RATE
data = np.concatenate(pieces).astype("<f4").tobytes()
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        str(RATE),
        "-ac",
        "1",
        "-i",
        "-",
        "-b:a",
        "96k",
        "-map_metadata",
        "-1",
        str(out / "bumps.mp3"),
    ],
    input=data,
    check=True,
)
(out / "bumps.json").write_text(json.dumps(marks) + "\n")
