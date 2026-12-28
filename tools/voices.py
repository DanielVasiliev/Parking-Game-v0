"""Builds sounds/it-drivers.* and sounds/it-people.* from recordings of real people.

  python3 -I tools/voices.py <Multilingual Spoken Words folder with clips/ and it_splits.csv> <folder of EmoGator .mp3 files> <output folder>

Words come from the spoken words corpus, wordless sounds (a gasp, an "oh", a grumble, a laugh) from EmoGator. For each it keeps
clear recordings that are close to how most people sound, one per speaker. They are cut out, brought to one loudness and
otherwise left alone: no pitch change, no added edge, because that is what makes a voice sound made by a machine.
"""

import csv, json, subprocess, sys, tempfile, warnings
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import librosa, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt

warnings.filterwarnings("ignore")
SR = 24000
# word: (when drivers call it, when people on foot say it, how many voices of each sex)
WORDS = {
    "partenza": ("", "depart"),
    "carrozza": ("", "depart"),
    "signori": ("", "depart"),
    "pane": ("", "chant"),
    "lavoro": ("", "chant"),
    "pace": ("", "chant"),
    "diritti": ("", "chant"),
    "unità": ("", "chant"),
    "attento": ("warn", "warn near"),
    "fermo": ("warn", "warn"),
    "piano": ("slow", "slow near"),
    "andiamo": ("angry", ""),
    "avanti": ("angry", ""),
    "basta": ("angry", ""),
    "dai": ("angry slow", "near slow"),
    "pazzo": ("angry warn", "near"),
    "madonna": ("shock angry", "shock near"),
    "mamma": ("shock", "shock"),
    "dio": ("shock", "shock"),
    "aspetta": ("", "warn slow"),
    "ciao": ("", "hello"),
    "salve": ("", "hello"),
    "signora": ("", "hello"),
    "guarda": ("", "near"),
    "ecco": ("", "talk"),
    "beh": ("", "talk"),
    "bravo": ("", "talk"),
    "scusa": ("", "near"),
    "permesso": ("", "near"),
    "perché": ("", "talk"),
    "grazie": ("", "talk"),
    "salute": ("", "toast"),
    "viva": ("", "toast"),
}
# feeling in EmoGator: (name, when drivers, when people, shortest, longest)
SOUNDS = {
    "03": ("grumble", "angry", "", 0.3, 1.1),
    "06": ("huff", "angry slow", "near", 0.25, 0.9),
    "15": ("gasp", "shock", "shock warn", 0.25, 1),
    "27": ("startled", "shock warn", "shock warn", 0.25, 1),
    "28": ("oh", "", "hello", 0.3, 1),
    "05": ("huh", "", "near slow talk", 0.25, 0.9),
    "17": ("mm", "", "talk", 0.3, 1),
    "02": ("laugh", "", "talk merry", 0.5, 1.5),
    "22": ("phew", "", "relief", 0.4, 1.4),
}


def load(p):
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(p), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
            capture_output=True,
        ).stdout,
        np.float32,
    ).copy()


def look(job):
    p, lo, hi, word = job
    y = load(p)
    if len(y) < SR * 0.3 or np.abs(y).max() < 0.02 or (np.abs(y) > 0.985).mean() > 0.0005:
        return None
    e = librosa.feature.rms(y=y, frame_length=480, hop_length=120)[0]
    n = len(e)
    top = e.max()
    mid = n // 3 + int(np.argmax(e[n // 3 : 2 * n // 3])) if word else int(np.argmax(e))
    floor = np.percentile(e, 8)
    quiet = max(top * 0.05, floor * 1.8)
    a = b = mid
    gap = 9 if word else 26
    while a > 0 and (e[max(0, a - gap) : a + 1] > quiet).any():
        a -= 1
    while b < n - 1 and (e[b : b + gap + 1] > quiet).any():
        b += 1
    a = max(0, a - 3)
    b = min(n - 1, b + 5)
    long = (b - a) * 120 / SR
    snr = 20 * np.log10(top / (floor + 1e-6) + 1e-9)
    if not lo < long < hi or snr < (24 if word else 30) or (word and (a < 3 or b > n - 4)):
        return None
    w = y[a * 120 : b * 120]
    f0, voiced, prob = librosa.pyin(w, fmin=70, fmax=600, sr=SR, frame_length=1024, hop_length=256)
    f = f0[~np.isnan(f0)]
    pitch = float(np.median(f)) if len(f) > 4 else 0
    m = librosa.feature.mfcc(y=w, sr=SR, n_mfcc=13)
    c = librosa.feature.spectral_centroid(y=w, sr=SR)[0]
    r = librosa.feature.rms(y=w)[0]
    return dict(
        p=str(p),
        y=w,
        long=long,
        snr=snr,
        pitch=pitch,
        voiced=float(np.mean(~np.isnan(f0))),
        rise=float(np.log2(np.percentile(f, 90) / np.percentile(f, 15))) if len(f) > 4 else 0,
        f=np.concatenate(
            [
                m[1:].mean(1) / 12,
                m[1:].std(1) / 8,
                [
                    np.log2(long) * 2,
                    float(np.mean(~np.isnan(f0))) * 2,
                    c.mean() / 900,
                    r.std() / r.mean() * 2,
                ],
            ]
        ),
    )


def choose(found, many, lively):
    F = np.array([x["f"] for x in found])
    middle = np.median(F, 0)
    far = np.sqrt(((F - middle) ** 2).mean(1))
    far = (far - far.mean()) / (far.std() + 1e-6)
    out = []
    for x, d in zip(found, far):
        x["score"] = -d * 1.1 + min(x["snr"], 48) / 15 + min(x["rise"], 0.9) * lively
    for sex in "mf":
        used = set()
        out += [
            x
            for x in sorted((x for x in found if x["sex"] == sex), key=lambda x: -x["score"])
            if not (x["who"] in used or used.add(x["who"]))
        ][:many]
    return out


def finish(y):
    y = sosfiltfilt(butter(2, 90, "high", fs=SR, output="sos"), y)
    n, k = int(0.006 * SR), int(0.06 * SR)
    y[:n] *= np.linspace(0, 1, n)
    y[-k:] *= np.linspace(1, 0, k) ** 1.5
    loud = librosa.feature.rms(y=y, frame_length=1200, hop_length=300)[0]
    y = y / (np.sqrt(np.mean(np.sort(loud)[-max(3, len(loud) // 2) :] ** 2)) + 1e-6) * 0.13
    return y / max(1, np.abs(y).max() / 0.95)


def main():
    words, bursts, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    who = {
        r["LINK"].rsplit(".", 1)[0]: (r["GENDER"][:1].lower(), r["SPEAKER"])
        for r in csv.DictReader(open(words / "it_splits.csv"))
        if r["WORD"] in WORDS and r["VALID"] == "True"
    }
    sets = {"drivers": [], "people": []}
    with ProcessPoolExecutor() as pool:
        for word, (car, foot) in WORDS.items():
            files = [
                p
                for p in sorted((words / "clips" / word).glob("*.opus"))
                if who.get(f"{word}/{p.stem}", ("",))[0] in ("m", "f")
            ][:120]
            found = [
                x
                for x in pool.map(look, [(p, 0.22, 0.95, True) for p in files], chunksize=8)
                if x and x["pitch"]
            ]
            for x in found:
                x["sex"], x["who"] = who[f"{word}/{Path(x['p']).stem}"]
            found = [
                x
                for x in found
                if (75 < x["pitch"] < 210 if x["sex"] == "m" else 145 < x["pitch"] < 380)
            ]
            if len(found) < 2:
                print(word, "too few", len(found), flush=True)
                continue
            for x in choose(found, 2, 1.3):
                print(
                    word,
                    x["sex"],
                    Path(x["p"]).name,
                    f"{x['long']:.2f}s {x['snr']:.0f} dB pitch {x['pitch']:.0f} range {x['rise']:.2f}",
                )
                [sets[k].append((word, m, x)) for k, m in (("drivers", car), ("people", foot)) if m]
        for code, (name, car, foot, lo, hi) in SOUNDS.items():
            files = sorted(bursts.rglob(f"*-{code}-*.mp3"))[:240]
            found = [
                x
                for x in pool.map(look, [(p, lo, hi, False) for p in files], chunksize=8)
                if x and x["voiced"] > 0.25 and x["pitch"]
            ]
            for x in found:
                x["who"] = Path(x["p"]).name[:6]
                x["sex"] = "m" if x["pitch"] < 170 else "f" if 190 < x["pitch"] < 420 else ""
            for x in choose([x for x in found if x["sex"]], 3, 0.6):
                print(
                    name,
                    x["sex"],
                    Path(x["p"]).name,
                    f"{x['long']:.2f}s {x['snr']:.0f} dB pitch {x['pitch']:.0f} range {x['rise']:.2f}",
                )
                [sets[k].append((name, m, x)) for k, m in (("drivers", car), ("people", foot)) if m]
    out.mkdir(exist_ok=True)
    hush = np.zeros(int(0.2 * SR))
    for k, found in sets.items():
        parts, listing, at = [], [], 0
        for word, mood, x in found:
            y = finish(x["y"].astype(float))
            parts += [hush, y]
            at += len(hush)
            listing.append(
                {
                    "word": word,
                    "mood": mood.split(),
                    "sex": x["sex"],
                    "at": round(at / SR, 3),
                    "long": round(len(y) / SR + 0.03, 3),
                }
            )
            at += len(y)
        with tempfile.TemporaryDirectory() as t:
            sf.write(f"{t}/a.wav", np.concatenate(parts + [hush]), SR)
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-y",
                    "-i",
                    f"{t}/a.wav",
                    "-b:a",
                    "64k",
                    "-map_metadata",
                    "-1",
                    str(out / f"it-{k}.mp3"),
                ],
                check=True,
            )
        (out / f"it-{k}.json").write_text(json.dumps(listing).replace("}, {", "},\n {") + "\n")
        print(k, len(listing), "pieces", round(at / SR, 1), "s")


if __name__ == "__main__":
    main()
