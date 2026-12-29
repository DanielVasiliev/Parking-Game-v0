"""Builds sounds/it-drivers.* and sounds/it-people.* from recordings of real people.

  pip install audb librosa soundfile praat-parselmouth scipy; apt install espeak-ng
  python3 -I tools/voices.py <Multilingual Spoken Words folder with it_splits.csv and it/clips/> <work folder> <old sounds> <sounds folder>

Three kinds of pieces:
- What people say with feeling comes from Emozionalmente: volunteers acting short sentences angrily, happily, surprised.
  Whole sentences become street talk. Where a part of a sentence is what somebody would shout at a car ("presto!"), only
  that part is kept: the computer voice espeak says the same sentence, and lining the two up shows where each word starts.
- Single words ("Attento!") come from the spoken words corpus. Most of those are read out flatly, so the ones whose pitch
  moves the most win.
- Sounds without words (a gasp, a laugh) are EmoGator's, cut out of the sounds folder of version 93 (<old sounds>).

Everything is then made to sound like a voice across a street instead of one at a microphone: no boom, a little
more edge, even loudness. The echo of the street is added by the game (js/sound/sound.js), because it depends on the place.
"""

import csv, ctypes, json, subprocess, sys, tempfile, warnings
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import librosa, numpy as np, parselmouth, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt

warnings.filterwarnings("ignore")
SR = 24000
HOP = 240  # 10 ms

# word: (when drivers call it, when people on foot say it). People on foot react to the car without words,
# see tools/cries.py: spoken warnings didn't sound right.
WORDS = {
    "partenza": ("", "depart"),
    "carrozza": ("", "depart"),
    "signori": ("", "depart"),
    "pane": ("", "chant"),
    "lavoro": ("", "chant"),
    "pace": ("", "chant"),
    "diritti": ("", "chant"),
    "unità": ("", "chant"),
    "attento": ("warn", "near"),
    "attenzione": ("warn", ""),
    "occhio": ("warn", "near"),
    "fermo": ("warn", ""),
    "ferma": ("warn", ""),
    "piano": ("slow", "near"),
    "andiamo": ("angry slow", ""),
    "avanti": ("angry slow", ""),
    "basta": ("angry", ""),
    "sveglia": ("angry slow", ""),
    "dai": ("angry slow", "near"),
    "vergogna": ("angry", "near"),
    "stupido": ("angry", ""),
    "imbecille": ("angry", ""),
    "disgraziato": ("angry", "near"),
    "animale": ("angry", ""),
    "bestia": ("angry", ""),
    "pazzo": ("angry warn", "near"),
    "matto": ("angry warn", "near"),
    "madonna": ("shock angry", "near"),
    "mamma": ("shock", ""),
    "dio": ("shock", ""),
    "ciao": ("", "hello"),
    "salve": ("", "hello"),
    "signora": ("", "hello"),
    "guarda": ("", "near"),
    "permesso": ("", "near"),
    "davvero": ("", "talk"),
    "certo": ("", "talk"),
    "perché": ("", "talk"),
    "salute": ("", "toast"),
    "viva": ("", "toast"),
}

# The sentences of Emozionalmente that people in a street could say.
SENTENCES = {
    "s0": "è andato a scuola dopo pranzo",
    "s1": "tornerà a casa presto",
    "s3": "zia Marta ha detto che devo stare a casa stasera",
    "s5": "Tommaso ha detto che dovevo scegliere io cosa fare",
    "s6": "il capo mi ha affidato un altro lavoro",
    "s7": "ieri un gatto ha bevuto dalla tazza",
    "s8": "non sapevo che fosse in città",
    "s12": "il cane ha riportato qui la palla",
    "s13": "la cascata fa molto rumore",
    "s14": "l'ho incontrato oggi dopo due anni",
    "s15": "gli operai si alzano presto",
    "s16": "oggi c'è una partita di basket",
}
# name, sentence, first word, word after the last, feelings, when drivers, when people, voices of each sex
PHRASES = [
    ("presto", "s1", 3, None, ("anger",), "angry slow", "", 2),
    ("presto", "s15", 4, None, ("anger",), "angry slow", "", 2),
    ("fa molto rumore", "s13", 2, None, ("anger",), "angry", "", 3),
    ("dopo due anni", "s14", 3, None, ("anger", "surprise"), "angry slow", "", 2),
    ("Tommaso", "s5", 0, 1, ("happiness", "surprise"), "", "hello", 2),
    ("zia Marta", "s3", 0, 2, ("happiness", "surprise"), "", "hello", 2),
    ("stasera", "s3", 8, None, ("happiness", "surprise"), "", "talk", 1),
    ("fosse in città", "s8", 0, None, ("surprise",), "", "talk", 3),
    ("incontrato oggi", "s14", 0, None, ("surprise", "happiness"), "", "talk", 3),
    ("un gatto", "s7", 0, None, ("surprise", "happiness"), "", "talk", 2),
    ("il capo", "s6", 0, None, ("anger", "surprise"), "", "talk", 3),
    ("a scuola", "s0", 0, None, ("surprise", "happiness"), "", "talk", 1),
    ("a casa presto", "s1", 0, None, ("happiness", "surprise"), "", "talk", 1),
    ("il cane", "s12", 0, None, ("happiness", "surprise"), "", "talk", 1),
    ("gli operai", "s15", 0, None, ("anger", "surprise"), "", "talk", 1),
    ("una partita", "s16", 0, None, ("happiness", "surprise"), "", "talk", 2),
]
LONGEST = 2.5  # seconds; in a chat each side has about two
# Pieces that a sound classifier (YAMNet) heard as a sneeze, a duck or a dial tone: word, voice, seconds.
REJECTED = [
    ("presto", "f", 0.52),
    ("fa molto rumore", "f", 1.78),
    ("occhio", "m", 0.58),
    ("dai", "f", 0.29),
    ("dai", "f", 0.26),
    ("pazzo", "f", 0.56),
    ("Tommaso", "f", 0.54),
]
FLAT = 5  # semitones; a word whose pitch moves less is somebody reading aloud
REACTIONS = ("warn", "shock", "slow")  # on foot these are cries, see tools/cries.py
KEEP = "grumble huff gasp startled oh huh mm laugh phew".split()


def load(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
    ).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def loudness(y):
    return librosa.feature.rms(y=y, frame_length=600, hop_length=HOP)[0]


def spoken(y):
    """First and last frame with a voice, and how far the voice stands out from the room, in dB."""
    e = loudness(y)
    floor = np.percentile(e, 8)
    on = np.where(e > max(e.max() * 0.05, floor * 2))[0]
    if len(on) < 12:
        return None
    return max(0, on[0] - 2), min(len(e), on[-1] + 5), 20 * np.log10(e.max() / (floor + 1e-6))


def melody(y):
    """How far the pitch moves, in semitones, and its middle in Hz."""
    p = parselmouth.Sound(y, SR).to_pitch(0.01, 70, 600).selected_array["frequency"]
    p = p[p > 0]
    if len(p) < 8:
        return 0, 0
    s = 12 * np.log2(p / np.median(p))
    s = s[np.abs(s) < 14]
    return float(np.percentile(s, 92) - np.percentile(s, 8)), float(np.median(p))


def effort(y):
    """Raised voices have more treble: energy above 1 kHz against below, in dB."""
    s = np.abs(np.fft.rfft(y)) ** 2
    f = np.fft.rfftfreq(len(y), 1 / SR)
    high, low = s[(f > 1000) & (f < 4000)].sum(), s[(f > 100) & (f < 1000)].sum()
    return float(10 * np.log10(high / (low + 1e-12) + 1e-12))


def shape(y):
    m = librosa.feature.mfcc(y=y, sr=SR, n_mfcc=13, n_fft=600, hop_length=HOP, n_mels=40, fmax=7600)
    m = np.vstack([m[1:], librosa.feature.delta(m, width=5) * 2])
    return (m - m.mean(1, keepdims=True)) / (m.std(1, keepdims=True) + 1e-6)


def espeak(folder):
    """Lets espeak say every sentence. Gives the sound and when each word starts."""

    class Event(ctypes.Structure):
        _fields_ = [
            ("type", ctypes.c_int),
            ("uid", ctypes.c_uint),
            ("position", ctypes.c_int),
            ("length", ctypes.c_int),
            ("ms", ctypes.c_int),
            ("sample", ctypes.c_int),
            ("user", ctypes.c_void_p),
            ("id", ctypes.c_char * 8),
        ]

    lib = ctypes.CDLL("libespeak-ng.so.1")
    rate = lib.espeak_Initialize(1, 500, None, 0)
    lib.espeak_SetVoiceByName(b"it")
    lib.espeak_SetParameter(1, 165, 0)
    kind = ctypes.CFUNCTYPE(
        ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.POINTER(Event)
    )
    out = {}
    for name, text in SENTENCES.items():
        starts, sound, at = {}, [], {0}
        for i, c in enumerate(text):
            if c == " ":
                at.add(i + 1)

        def heard(wav, n, events):
            if n > 0:
                sound.append(np.ctypeslib.as_array(wav, (n,)).copy())
            i = 0
            while events[i].type:
                if events[i].type == 1 and events[i].position - 1 in at:
                    starts[events[i].position - 1] = events[i].ms / 1000
                i += 1
            return 0

        call = kind(heard)
        lib.espeak_SetSynthCallback(call)
        b = text.encode() + b"\0"
        lib.espeak_Synth(b, len(b), 0, 1, 0, 1, None, None)
        lib.espeak_Synchronize()
        file = Path(folder) / f"{name}.wav"
        sf.write(file, np.concatenate(sound) / 32768, rate)
        y = load(file)
        a, b, _ = spoken(y)
        out[name] = (shape(y[a * HOP : b * HOP]), [starts[p] - a / 100 for p in sorted(starts)])
    return out


def sentence(job):
    """One acted sentence: where its words start, and the parts of it that are wanted."""
    file, (model, starts), phrases = job
    y = load(file)
    if np.abs(y).max() < 0.02 or (np.abs(y) > 0.985).mean() > 0.0005 or not (s := spoken(y)):
        return []
    a, b, clear = s
    w = y[a * HOP : b * HOP]
    steps = np.array([[1, 1], [1, 2], [2, 1], [1, 0], [0, 1]])
    _, path = librosa.sequence.dtw(
        model, shape(w), step_sizes_sigma=steps, weights_mul=np.array([1, 1, 1, 1.6, 1.6])
    )
    path, e, cuts = path[::-1], loudness(w), []
    for start in starts:  # the quietest moment close to where the word should start
        t = int(path[np.argmin(np.abs(path[:, 0] - start * 100)), 1])
        lo = max(0, t - 7)
        cuts.append(lo + int(np.argmin(e[lo : t + 8])) if t > 5 else 0)
    out = []
    for i, first, last in phrases:
        f, l = cuts[first], cuts[last] if last else len(e)
        piece = w[f * HOP : l * HOP]
        said = " ".join(SENTENCES[PHRASES[i][1]].split()[first:last])
        vowels = sum(c in "aeiouàèéìòù" for c in said)
        if len(piece) < 0.12 * vowels * SR or len(piece) > LONGEST * SR:
            continue
        gap = max(e[c] / e[f:l].max() for c, cut in ((f, first), (min(l, len(e) - 1), last)) if cut) if first or last else 0
        moves, pitch = melody(piece)
        out.append(
            dict(i=i, y=piece, clear=clear, gap=20 * np.log10(gap + 1e-6), moves=moves, pitch=pitch, effort=effort(piece))
        )
    return out


def word(file):
    """The one word in the middle of a clip, if it stands free."""
    y = load(file)
    if len(y) < SR * 0.3 or np.abs(y).max() < 0.02 or (np.abs(y) > 0.985).mean() > 0.0005:
        return None
    e = loudness(y)
    n, floor = len(e), np.percentile(e, 8)
    a = b = n // 3 + int(np.argmax(e[n // 3 : 2 * n // 3]))
    quiet = max(e.max() * 0.05, floor * 1.8)
    while a > 0 and (e[max(0, a - 5) : a + 1] > quiet).any():
        a -= 1
    while b < n - 1 and (e[b : b + 6] > quiet).any():
        b += 1
    a, b = max(0, a - 2), min(n - 1, b + 3)
    clear = 20 * np.log10(e.max() / (floor + 1e-6))
    if not 0.22 < (b - a) / 100 < 0.95 or clear < 22 or a < 2 or b > n - 3:
        return None
    w = y[a * HOP : b * HOP]
    moves, pitch = melody(w)
    return dict(y=w, clear=clear, gap=-60, moves=moves, pitch=pitch, effort=effort(w), shape=shape(w))


def alike(found):
    """How far each word sounds from the others of its kind: a high number is a wrong cut or a wrong word."""
    n = len(found)
    d = np.zeros((n, n))
    for i in range(n):
        for j in range(i):
            c, p = librosa.sequence.dtw(found[i]["shape"], found[j]["shape"])
            d[i, j] = d[j, i] = c[-1, -1] / len(p)
    m = np.array([np.median(np.delete(d[i], i)) for i in range(n)])
    return (m - m.mean()) / (m.std() + 1e-6)


def choose(found, many, taken):
    """The liveliest voices, a speaker only once."""
    out = []
    for x in found:
        x["score"] = (
            min(x["moves"], 14) / 3 + min(x["clear"], 50) / 20 + np.clip(x["effort"], -14, 2) / 7
            + min(0, -22 - x["gap"]) / 4 + x.get("agree", 0.8) * 2 - max(0, x.get("odd", 0)) * 1.2
        )
    for sex in "mf":
        k = 0
        for x in sorted((x for x in found if x["sex"] == sex), key=lambda x: -x["score"]):
            if k < many and x["who"] not in taken:
                taken.add(x["who"])
                out.append(x)
                k += 1
    return out


def outdoors(y):
    """From a voice at a microphone to a voice across a street."""
    y = sosfiltfilt(butter(2, 170, "high", fs=SR, output="sos"), y)
    y = y + 0.5 * sosfilt(butter(1, [1500, 4200], "band", fs=SR, output="sos"), y)
    e = np.repeat(loudness(y), HOP)[: len(y)]
    e = np.convolve(np.pad(e, (0, len(y) - len(e)), "edge"), np.hanning(961) / np.hanning(961).sum(), "same")
    top = np.percentile(e, 90) + 1e-6
    return y * np.maximum(e / top, 0.12) ** -0.3 # quiet parts come up a little, as when one speaks up


def finish(y):
    n, k = int(0.006 * SR), int(0.05 * SR)
    y = y.copy()
    y[:n] *= np.linspace(0, 1, n)
    y[-k:] *= np.linspace(1, 0, k) ** 1.5
    loud = np.sort(librosa.feature.rms(y=y, frame_length=1200, hop_length=300)[0])
    y = y / (np.sqrt(np.mean(loud[-max(3, len(loud) // 2) :] ** 2)) + 1e-6) * 0.13
    return y / max(1, np.abs(y).max() / 0.95)


def acted(work):
    """The clips of Emozionalmente in which listeners heard the feeling that was meant."""
    import audb, pandas as pd

    at = dict(cache_root=str(work), verbose=False, num_workers=16)
    db = audb.load("emozionalmente", version="1.0.0", only_metadata=True, full_path=False, **at)
    f = db["files"].df.copy()
    part = lambda t: pd.concat([db[f"emotion.categories.{s}.{t}"].df for s in ("train", "dev", "test")])
    f["felt"], f["agree"] = part("gold_standard")["emotion"], part("gold_standard")["emotion.agreement"]
    f["meant"] = part("desired")["emotion"]
    f = f.join(db["speaker"].df, on="speaker")
    f = f[(f.felt == f.meant) & (f.agree >= 0.6) & (f.age >= 18) & f.gender.isin(["male", "female"])]
    f = f[f.transcription.isin(list(SENTENCES)) & f.felt.isin(["anger", "surprise", "happiness"])]
    media = audb.load("emozionalmente", version="1.0.0", media=list(f.index), **at)
    where = {Path(p).name: p for p in media.files}
    f["path"] = [where[Path(p).name] for p in f.index]
    return f


def main():
    words, work, old, out = map(Path, sys.argv[1:5])
    work.mkdir(exist_ok=True, parents=True)
    sets = {"drivers": [], "people": []}

    def add(name, car, foot, x):
        for k, mood in (("drivers", car), ("people", foot)):
            if mood:
                sets[k].append((name, mood, x["sex"], finish(outdoors(x["y"]))))
        print(f"{name:16} {x['sex']} {len(x['y']) / SR:.2f} s, pitch {x['pitch']:.0f} Hz moves {x['moves']:.1f}, score {x['score']:.1f}")

    who = {
        r["LINK"].rsplit(".", 1)[0]: (r["GENDER"][:1].lower(), r["SPEAKER"])
        for r in csv.DictReader(open(words / "it_splits.csv"))
        if r["WORD"] in WORDS and r["VALID"] == "True"
    }
    models = espeak(work)
    with ProcessPoolExecutor() as pool:
        f = acted(work)
        jobs = [
            (r.path, models[r.transcription], [(i, p[2], p[3]) for i, p in enumerate(PHRASES) if p[1] == r.transcription and r.felt in p[4]])
            for r in f.itertuples()
        ]
        found = [[] for _ in PHRASES]
        for r, parts in zip(f.itertuples(), pool.map(sentence, jobs, chunksize=8)):
            for x in parts:
                found[x["i"]].append({**x, "sex": r.gender[0], "who": r.speaker, "agree": r.agree})
        taken = set()
        for p, l in zip(PHRASES, found):
            for x in choose(l, p[7], taken):
                add(p[0], p[5], p[6], x)

        for name, (car, foot) in WORDS.items():
            files = [
                p
                for p in sorted((words / "it/clips" / name).glob("*.opus"))
                if who.get(f"{name}/{p.stem}", ("",))[0] in ("m", "f")
            ][:110]
            l = []
            for p, x in zip(files, pool.map(word, files, chunksize=8)):
                if x and x["pitch"]:
                    x["sex"], x["who"] = who[f"{name}/{p.stem}"]
                    if (75 < x["pitch"] < 260) if x["sex"] == "m" else (140 < x["pitch"] < 420):
                        l.append(x)
            if len(l) < 3:
                print(name, "too few:", len(l))
                continue
            for x, odd in zip(l, alike(l)):
                x["odd"] = odd
            good = [x for x in l if x["odd"] < 1]
            lively = [x for x in good if x["moves"] >= FLAT]
            for x in choose(lively if len(lively) > 1 else good, 2, set()):
                add(name, car, foot, x)

    for k in sets:
        sound, seen = load(old / f"it-{k}.mp3"), json.loads((old / f"it-{k}.json").read_text())
        for w in seen:
            if w["word"] in KEEP:
                y = sound[int(w["at"] * SR) : int((w["at"] + w["long"] - 0.03) * SR)]
                sets[k].append((w["word"], " ".join(m for m in w["mood"] if k != "people" or m not in REACTIONS), w["sex"], finish(outdoors(y))))

    hush = np.zeros(int(0.2 * SR))
    for k, pieces in sets.items():
        parts, listing, at = [], [], 0
        for name, mood, sex, y in pieces:
            long = len(y) / SR + 0.03
            if any(name == w and sex == s and abs(long - l) < 0.012 for w, s, l in REJECTED):
                continue
            parts += [hush, y]
            at += len(hush)
            listing.append(dict(word=name, mood=mood.split(), sex=sex, at=round(at / SR, 3), long=round(long, 3)))
            at += len(y)
        with tempfile.TemporaryDirectory() as t:
            sf.write(f"{t}/a.wav", np.concatenate(parts + [hush]), SR)
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", f"{t}/a.wav", "-b:a", "48k", "-map_metadata", "-1", str(out / f"it-{k}.mp3")],
                check=True,
            )
        (out / f"it-{k}.json").write_text(json.dumps(listing, ensure_ascii=False).replace("}, {", "},\n {") + "\n")
        print(k, len(listing), "pieces", round(at / SR, 1), "s")


if __name__ == "__main__":
    main()
