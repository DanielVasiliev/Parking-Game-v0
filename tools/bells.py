#!/usr/bin/env python3
"""Cuts the church bells out of the recording listed in sounds/SOURCES.md and writes sounds/bells.mp3.

    python3 tools/bells.py <folder with the download> sounds

The recording runs for almost two minutes. The game plays the first strokes, a stretch in full swing, and the last strokes dying away.
"""

import subprocess, sys
from pathlib import Path
import numpy as np

SR, FILE = 44100, "369678.mp3"
START, LEAVE, BACK, END, FADE = (
    2.9,
    17.0,
    80.0,
    101.5,
    1.6,
)  # seconds: from START to LEAVE, then on from BACK to END

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
y = np.frombuffer(
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(raw / FILE),
            "-ac",
            "1",
            "-ar",
            str(SR),
            "-f",
            "f32le",
            "-",
        ],
        capture_output=True,
        check=True,
    ).stdout,
    np.float32,
).astype(np.float64)
f = np.fft.rfft(y)
k = np.fft.rfftfreq(len(y), 1 / SR)
y = np.fft.irfft(f * np.clip((k - 90) / 60, 0, 1), len(y))  # no wind and traffic from below
at = lambda t: int(t * SR)
w = at(FADE)
a, b = y[at(START) : at(LEAVE)].copy(), y[at(BACK) : at(END)].copy()
level = lambda s: np.sqrt((s**2).mean())
a_end, b_start = level(a[-2 * w :]), level(b[: 2 * w])
a *= np.linspace(1, b_start / a_end, len(a)) ** 1.0  # the start was played softer
t = np.linspace(0, np.pi / 2, w)
a[-w:] = a[-w:] * np.cos(t) + b[:w] * np.sin(t)
z = np.concatenate([a, b[w:]])
n = at(0.05)
z[:n] *= np.linspace(0, 1, n)
m = at(2.5)
z[-m:] *= np.linspace(1, 0, m) ** 1.5
z *= 0.8 / abs(z).max()
print(f"{len(z)/SR:.1f} s, average {20*np.log10(level(z)):.0f} dB")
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
        "80k",
        str(out / "bells.mp3"),
    ],
    input=(z * 32767).astype("<i2").tobytes(),
    check=True,
)
