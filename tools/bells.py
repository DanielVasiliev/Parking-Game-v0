"""Cuts one stroke out of a recording of a church clock striking twelve, sounds/bells.mp3. The game strikes it as often as the hour needs.

    python3 -I tools/bells.py <folder with the recording from freesound.org> sounds
"""

import subprocess, sys
from pathlib import Path
import numpy as np

SR, FILE = 44100, "219044_4056007.mp3"
START, END = 28.33, 32.0  # seconds: the twelfth stroke, the only one that rings out
LOWER = 0.84  # played this much slower: a bigger, deeper bell

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
command = ["ffmpeg", "-v", "error", "-ss", str(START), "-t", str(END - START), "-i", str(raw / FILE)]
command += ["-ac", "1", "-af", f"asetrate=48000*{LOWER},aresample={SR},highpass=f=120", "-ar", str(SR), "-f", "f32le", "-"]
y = np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, np.float32).astype(float)

# Start right at the stroke, which is where the sound jumps up the most.
step = SR // 200
loud = np.array([np.sqrt((y[i : i + step] ** 2).mean()) for i in range(0, SR // 2, step)])
first = max(0, int(np.argmax(np.diff(loud))) * step - step)
y = y[first:]
n, m = SR // 500, 2 * SR
y[:n] *= np.linspace(0, 1, n)
y[-m:] *= np.linspace(1, 0, m) ** 1.5
y *= 0.8 / np.abs(y).max()
print(f"{len(y) / SR:.1f} s, starts {first / SR:.2f} s into the cut")
command = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "96k", "-map_metadata", "-1"]
subprocess.run([*command, str(out / "bells.mp3")], input=y.astype("<f4").tobytes(), check=True)
