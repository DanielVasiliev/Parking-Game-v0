"""Cuts the engine loops of the game from recordings of real cars that pull away or slow down. See sounds/SOURCES.md.
  python3 -I tools/engines.py <folder with fiat500.mp3 and p404.mp3> <output folder>
1. track:  how fast does the engine turn at each moment? The firing order and its multiples must fit.
2. unroll: stretch the sound so that every engine cycle (two turns) is equally long: a car that speeds up becomes one that holds its speed.
3. join:   put runs of whole cycles together where they fit best, until the loop is long enough, and its end into its start.
All loops begin at the same crank angle, so the game can play them in step and fade from one to the next.
"""

import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt

SR, SECONDS, ROLL = 44100, 2.6, 0.12
# engine: file, firings per turn, loops of (load, rpm of the loop, moments in seconds where the car does that, lowest and highest rpm there)
ENGINES = {
    "twin": (
        "fiat500.mp3",
        1,
        [
            ("off", 900, [(0, 0.85)], 1150, 1500),
            ("off", 1800, [(3.55, 4.12), (4.3, 4.85)], 1600, 2400),
            ("off", 2500, [(3.15, 3.95)], 2100, 2750),
            ("off", 4000, [(10.4, 10.95)], 3700, 4600),
            ("on", 1300, [(0.2, 1.3)], 1150, 1650),
            ("on", 1850, [(1.5, 2.45)], 1500, 2200),
            ("on", 2600, [(5.35, 6.2)], 2200, 2950),
            ("on", 3050, [(6.3, 7.4)], 2700, 3250),
            ("on", 3500, [(7.5, 8.8)], 3100, 3750),
            ("on", 4350, [(9.3, 10.45)], 3900, 4650),
        ],
    ),
    "four": (
        "p404.mp3",
        2,
        [
            ("off", 800, [(0.3, 12)], 1000, 1300),
            ("off", 1550, [(40.5, 53)], 1450, 1700),
            ("off", 2200, [(92, 98), (110, 118.5)], 1950, 2350),
            ("off", 3300, [(144, 147)], 2200, 2550),
            ("on", 1450, [(24, 26), (60, 60.8)], 1300, 1650),
            ("on", 1950, [(31, 34), (61, 62)], 1650, 2200),
            ("on", 2450, [(27.2, 27.8), (35, 38.8), (62.6, 63.6)], 2150, 2700),
            ("on", 2800, [(121.3, 122.9), (64, 65.3), (127.5, 134)], 2550, 3000),
            ("on", 3700, [(121.3, 122.9), (64, 65.3), (127.5, 134)], 2550, 3000),
            ("on", 5000, [(121.3, 122.9), (64, 65.3), (127.5, 134)], 2550, 3000),
        ],
    ),
}


def load(p):
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
            capture_output=True,
            check=True,
        ).stdout,
        np.float32,
    ).astype(float)


def track(y, lo, hi, fires, hop=0.01, win=0.15):
    n, h, N = int(win * SR), int(hop * SR), 32768
    T = max(1, (len(y) - n) // h)
    w = np.hanning(n)
    top = int(4200 * N / SR)
    S = np.array([np.abs(np.fft.rfft(y[i * h : i * h + n] * w, N))[:top] for i in range(T)])
    S = np.log(S + 1e-5 * S.max())
    S -= uniform_filter1d(S, int(300 * N / SR), axis=1)
    rpm = np.exp(np.arange(np.log(lo), np.log(hi), 0.004))
    f = rpm / 60 * fires * N / SR
    score = np.zeros((T, len(f)))
    for m in range(1, 13):
        for k, sign in ((f * m, 1), (f * (m - 0.5), -0.6)):
            ok = k < top - 2
            a = k[ok].astype(int)
            score[:, ok] += sign * (S[:, a] * (1 - k[ok] + a) + S[:, a + 1] * (k[ok] - a)) / m**0.35
    D, back = score[0].copy(), []
    for t in range(1, T):  # the best path through time: speed changes smoothly
        steps = (
            np.array(
                [
                    (
                        np.concatenate(
                            [
                                np.full(max(0, d), -1e9),
                                D[max(0, -d) or None :] if d <= 0 else D[:-d],
                            ]
                        )
                        if d > 0
                        else np.concatenate([D[-d:], np.full(-d, -1e9)])
                    )
                    for d in range(-5, 6)
                ]
            )
            - 0.08 * np.abs(np.arange(-5, 6))[:, None]
        )
        pick = steps.argmax(0)
        back.append(np.arange(len(f)) - (pick - 5))
        D = steps.max(0) + score[t]
    p = [int(D.argmax())]
    for b in back[::-1]:
        p.append(int(b[p[-1]]))
    return np.arange(T) * hop + win / 2, gaussian_filter1d(rpm[np.array(p[::-1])], 3)


def stretch(y, phase, M):
    a, b = np.ceil(phase[0]), np.floor(phase[-1])
    where = np.interp(np.arange(int((b - a) * M)) / M + a, phase, np.arange(len(y)))
    i = np.clip(where.astype(int), 1, len(y) - 3)
    u = where - i
    p0, p1, p2, p3 = y[i - 1], y[i], y[i + 1], y[i + 2]
    return (
        p1
        + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))),
        a,
    )


def unroll(y, fires, lo, hi, M):
    """The sound with M samples in every engine cycle. Each cycle is laid on top of the ones before it, so that none of them drifts."""
    t, rpm = track(y, lo, hi, fires)
    at = np.arange(len(y)) / SR
    phase = np.concatenate([[0], np.cumsum(np.interp(at, t, rpm) / 120 / SR)[:-1]])
    far = int(M / (2 * fires) * 0.3)
    left = []
    for _ in range(4):
        x, a = stretch(y, phase, M)
        X = sosfiltfilt(butter(2, 1500, fs=SR, output="sos"), x)
        n = len(X) // M
        mould = X[:M].copy()
        off = np.zeros(n)
        for c in range(1, n):
            cut = X[c * M : (c + 1) * M]
            shift = int(round(off[c - 1]))
            d = np.arange(max(-far, shift - far // 3), min(far, shift + far // 3) + 1)
            r = [np.dot(np.roll(cut, -k), mould) for k in d]
            off[c] = d[int(np.argmax(r))]
            mould = mould * 0.8 + np.roll(cut, -int(off[c])) * 0.2
        left.append(np.std(off) / M * 360 * 2)
        smooth = gaussian_filter1d(off, 1.2) / M
        phase = phase - np.interp(phase, a + np.arange(n) + 0.5, smooth) if n > 1 else phase
    x, _ = stretch(y, phase, M)
    return x, float(np.median(np.diff(phase)) * SR * 120), left[0], left[-1]


def crank(x, M, size=720):
    """One average cycle of a loop, its low and middle tones only, to compare crank angles between loops."""
    c = x[: len(x) // M * M].reshape(-1, M).mean(0)
    S = np.fft.rfft(c)
    S[0] = 0
    S[17:] = 0
    S = S / np.sqrt(np.abs(S) + 0.01 * np.abs(S).max())
    return np.fft.irfft(np.concatenate([S[:17], np.zeros(size // 2 + 1 - 17)]), size)


def keep(x, rate):
    """Playing a sound "rate" times faster moves the pipes and the body of the car up as well. This puts them back where they were."""
    N = len(x)
    S = np.fft.rfft(x)
    f = np.fft.rfftfreq(N, 1 / SR)
    P = np.abs(S) ** 2
    g = np.geomspace(40, 18000, 90)
    band = np.array([P[(f > q / 1.18) & (f < q * 1.18)].mean() for q in g])
    band = np.exp(gaussian_filter1d(np.log(band + 1e-20), 2.0))
    was, now = np.interp(f * rate, g, np.log(band)), np.interp(f, g, np.log(band))
    return np.fft.irfft(S * np.exp(np.clip((was - now) / 2, -2.5, 2.5) * 0.8), N)


def join(parts, M, cycles, rng):
    fade, out = M // 2, None
    run = lambda x: x[: len(x) // M * M]
    parts = [run(p) for p in parts if len(p) >= 5 * M]

    def piece(tail):  # a run that goes on where the last one stopped, not the one just used
        best = None
        for p in parts:
            n = len(p) // M
            for s in range(0, n - 3):
                L = min(n - s - 1, int(rng.integers(4, 9)))
                if L < 3:
                    continue
                c = (
                    0
                    if tail is None
                    else float(
                        np.dot(p[s * M : s * M + fade], tail)
                        / (np.linalg.norm(p[s * M : s * M + fade]) * np.linalg.norm(tail) + 1e-9)
                    )
                )
                c += rng.random() * 0.25
                if best is None or c > best[0]:
                    best = (c, p[s * M : (s + L) * M + fade])
        return best[1]

    k = np.linspace(0, 1, fade)
    out = piece(None)
    while len(out) < cycles * M + fade:
        q = piece(out[-fade:])
        out = np.concatenate([out[:-fade], out[-fade:] * (1 - k) + q[:fade] * k, q[fade:]])
    out = out[: cycles * M + fade].copy()
    out[:fade] = out[:fade] * k + out[-fade:] * (1 - k)
    return out[:-fade]


def tone(x, name):
    """The microphones were close to the exhaust: less boom, and all loops equally loud to the ear."""
    N = len(x)
    S = np.fft.rfft(x)
    f = np.fft.rfftfreq(N, 1 / SR)
    cut = {"twin": 6, "four": 11}[name]
    S = (
        S
        * 10 ** (-cut / 20 / (1 + (f / 190) ** 3))
        * 10 ** (-5 / 20 / (1 + (5200 / np.maximum(f, 1)) ** 4))
    )
    ear = f**2 / (f**2 + 170**2) / np.sqrt(1 + (f / 7000) ** 4)
    loud = np.sqrt(2 * np.sum(np.abs(S * ear) ** 2)) / N
    x = np.fft.irfft(S, N) / loud * 0.095
    return np.tanh(x * 1.15) / 1.15


def main():
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    dst.mkdir(exist_ok=True)
    for name, (file, fires, loops) in ENGINES.items():
        y = sosfiltfilt(butter(2, 38, "high", fs=SR, output="sos"), load(src / file))
        rng = np.random.default_rng(5)
        out, listing, at, last = [], [], 0, None
        for load_, rpm, spans, lo, hi in loops:
            parts, note = [], []
            for a, b in spans:
                w = y[int(a * SR) : int(b * SR)]
                w = w / np.sqrt(gaussian_filter1d(w * w, SR * 0.09) + 1e-9)
                M = round(SR * 120 / rpm)
                x, real, r0, r1 = unroll(w, fires, lo, hi, M)
                x = keep(x, rpm / real)
                parts.append(x)
                note.append(f"{real:.0f}rpm {r0:.0f}>{r1:.0f} deg")
            cycles = round(SECONDS * rpm / 120)
            x = join(parts, M, cycles, rng)
            x = tone(x, name)
            now = crank(x, M)
            d = 0
            if last is not None:
                d = int(np.argmax([np.dot(np.roll(now, -k), last) for k in range(720)]))
                x = np.roll(x, -round(d * M / 720))
                now = np.roll(now, -d)
            last = now if last is None else last * 0.5 + now * 0.5
            roll = int(ROLL * SR)
            piece = np.concatenate([x[-roll:], x, x[:roll]])
            out.append(piece)
            listing.append(
                {
                    "load": load_,
                    "rpm": round(SR * 120 / M, 2),
                    "at": round((at + roll) / SR, 6),
                    "long": round(len(x) / SR, 6),
                }
            )
            at += len(piece)
            print(
                name,
                load_,
                rpm,
                "|",
                " ".join(note),
                "|",
                f"peak {np.abs(x).max():.2f} turned {d}",
                flush=True,
            )
        with tempfile.TemporaryDirectory() as t:
            wavfile.write(
                f"{t}/a.wav", SR, (np.clip(np.concatenate(out), -1, 1) * 32767).astype(np.int16)
            )
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-y",
                    "-i",
                    f"{t}/a.wav",
                    "-b:a",
                    "96k",
                    "-map_metadata",
                    "-1",
                    str(dst / f"engine-{name}.mp3"),
                ],
                check=True,
            )
        (dst / f"engine-{name}.json").write_text(
            json.dumps(listing).replace("}, {", "},\n {") + "\n"
        )


if __name__ == "__main__":
    main()
