#!/usr/bin/env python3
"""Cuts the horns out of the recordings listed in sounds/SOURCES.md and writes sounds/horns.mp3 and sounds/horns.json.

    python3 tools/horns.py <folder with the downloads> sounds

Each horn becomes: the start as recorded, a stretch that can go round for as long as the button is held, and the end as recorded.
"""

import json, subprocess, sys
from pathlib import Path
import numpy as np

SR = 44100
# name: (file, start, end, where the steady part may begin and end), in seconds
HORNS = {
    "city65": ("182474.mp3", 1.625, 2.72, 1.80, 2.52),
    "saloon66": ("479995.mp3", 16.0, 19.72, 16.6, 19.3),
    "other": ("479995.mp3", 2.74, 3.80, 2.95, 3.55),
    "scooter": ("438616.mp3", 5.085, 5.78, 5.20, 5.64),
}


def load(p):
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
            capture_output=True,
            check=True,
        ).stdout,
        np.float32,
    ).astype(np.float64)


def clean(y):  # nothing below 180 Hz: rumble of the old films
    f = np.fft.rfft(y)
    k = np.fft.rfftfreq(len(y), 1 / SR)
    return np.fft.irfft(f * np.clip((k - 140) / 80, 0, 1), len(y))


def loop(
    y, a, b, fade
):  # the two places in the steady part that sound most alike, with the first faded into the second
    w = fade
    best = (-1, 0, 0)
    for i in range(a + w, a + w + int(0.06 * SR), 23):
        A = y[i - w : i]
        lo = max(i + int(0.55 * (b - a)), i + w)
        if lo >= b:
            continue
        S = y[lo - w : b]
        c = np.correlate(S, A, "valid")
        e = np.sqrt(np.convolve(S**2, np.ones(w), "valid") * (A @ A)) + 1e-9
        k = int(np.argmax(c / e))
        r = c[k] / e[k]
        if r > best[0]:
            best = (r, i, lo + k)
    r, i, j = best
    t = np.linspace(0, 1, w)
    y = y.copy()
    g = 1 / np.sqrt(1 - 2 * (1 - r) * t * (1 - t)) if r > 0 else 1
    y[j - w : j] = (y[j - w : j] * (1 - t) + y[i - w : i] * t) * g
    return y, i, j, r


raw, out = Path(sys.argv[1]), Path(sys.argv[2])
parts, table, at = [], {}, 0
for name, (file, start, end, a, b) in HORNS.items():
    y = clean(load(raw / file))
    s = int(start * SR)
    y = y[s : int(end * SR)]
    y, i, j, r = loop(y, int(a * SR) - s, int(b * SR) - s, int(0.03 * SR))
    y /= np.sqrt((y[i:j] ** 2).mean()) * 7
    n = int(0.004 * SR)
    y[:n] *= np.linspace(0, 1, n)
    m = int(0.03 * SR)
    y[-m:] *= np.linspace(1, 0, m)
    table[name] = {
        "at": round(at / SR, 5),
        "loop": [round((at + i) / SR, 5), round((at + j) / SR, 5)],
        "off": round((at + int(b * SR) - s) / SR, 5),
        "end": round((at + len(y)) / SR, 5),
    }
    print(name, table[name], f"match {r:.3f} peak {abs(y).max():.2f}")
    gap = np.zeros(int(0.15 * SR))
    parts += [y, gap]
    at += len(y) + len(gap)
pcm = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype("<i2").tobytes()
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-f",
        "s16le",
        "-ar",
        str(SR),
        "-ac",
        "1",
        "-i",
        "-",
        "-b:a",
        "96k",
        str(out / "horns.mp3"),
    ],
    input=pcm,
    check=True,
)
(out / "horns.json").write_text(json.dumps(table) + "\n")
