"""Builds sounds/cries.mp3 and .json: what people on foot let out when the car frightens them, without words.

    python3 -I tools/cries.py <folder with the recordings from freesound.org> sounds

Each is made to sound like somebody some 8 metres down the street instead of at a microphone. The echo of the
street is added by the game (js/sound/hearing.js), because it depends on the place.
"""

import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

SR = 24000
METRES = 8
# word, moods, sex, file, from and to in seconds, how loud beside the others
CRIES = [
    ("hey", ["warn", "slow", "shock"], "m", "368824_1648170.mp3", 0, 0.86, 1),
    ("breath", ["shock", "warn"], "f", "213292_1118942.mp3", 1.0, 1.55, 1),
    ("whoo", ["warn", "slow"], "f", "242656_950925.mp3", 0, 0.9, 1),
    ("moan", ["shock", "slow"], "f", "242662_950925.mp3", 0, 0.96, 0.62),
]

raw, out = Path(sys.argv[1]), Path(sys.argv[2])


def filtered(y, order, hertz, kind):
    return sosfilt(butter(order, hertz, kind, fs=SR, output="sos"), y)


def load(file, start, end):
    command = ["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(end - start), "-i", str(raw / file)]
    command += ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, np.float32).astype(float)


def outdoors(y):
    """Less of the chest, more of what carries in a street, and the air takes some treble."""
    y = filtered(filtered(y, 2, 200 + 4 * METRES, "high"), 2, 140, "high")
    y = y - 0.45 * filtered(y, 1, [230, 520], "band")
    y = y + 0.5 * filtered(y, 1, [1300, 3200], "band")
    return filtered(filtered(y, 1, 15000 / (1 + METRES / 6), "low"), 1, 24000 / (1 + METRES / 6), "low")


def loudest(y):
    """How loud its loudest tenth of a second is to the ear (A-weighting)."""
    f = np.fft.rfftfreq(len(y), 1 / SR) ** 2 + 1e-9
    weight = 12194**2 * f**2 / ((f + 20.6**2) * np.sqrt((f + 107.7**2) * (f + 737.9**2)) * (f + 12194**2))
    power = np.fft.irfft(np.fft.rfft(y) * weight, len(y)) ** 2
    return np.sqrt(np.convolve(power, np.ones(SR // 10) / (SR // 10), "same").max())


pieces, listed, at = [], [], 0.1
pieces.append(np.zeros(int(at * SR)))
for word, mood, sex, file, start, end, part in CRIES:
    y = outdoors(load(file, start, end))
    y[: SR // 250] *= np.linspace(0, 1, SR // 250)
    y[-SR // 20 :] *= np.linspace(1, 0, SR // 20)
    y *= part * 0.16 / loudest(y)
    print(word, f"peak {np.abs(y).max():.2f}")
    listed.append({"word": word, "mood": mood, "sex": sex, "at": round(at, 3), "long": round(len(y) / SR, 3)})
    pieces += [y, np.zeros(int(0.2 * SR))]
    at = sum(map(len, pieces)) / SR

command = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-"]
command += ["-b:a", "96k", "-map_metadata", "-1", str(out / "cries.mp3")]
subprocess.run(command, input=np.concatenate(pieces).astype("<f4").tobytes(), check=True)
(out / "cries.json").write_text("[\n" + ",\n".join(" " + json.dumps(x) for x in listed) + "\n]\n")
