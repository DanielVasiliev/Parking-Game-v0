"""Builds sounds/<language>-people.mp3 and .json: what people in the street say when a car comes too close.

  python -I tools/expressions.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <output folder> [language]

Spoken by the Kokoro speech model (Apache 2.0) through kokoro-onnx (MIT). A new city needs one more entry in PHRASES."""
import json, subprocess, sys, tempfile
from pathlib import Path
import librosa, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
SRC, OUT, LANG = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else 'it'
# What is said, how it sounds (IPA), when, and how fast. near: a car brushes past. warn: it comes straight at them.
# slow: they step aside. shock: someone was hit or something crashed.
PHRASES = {'it': [('Ehi!', 'ˈeːi!', 'near warn slow', 1.05), ('Ooh!', 'ˈoːː!', 'near shock', .9), ('Aspetta!', 'aspˈɛtːa!', 'slow warn', 1.1), ('Oddio!', 'odːˈiːo!', 'shock warn', 1.05),
                  ('Mamma mia!', 'mˈamma mˈiːa!', 'shock near', 1.05), ('Ma dai!', 'ma dˈaːi!', 'near slow', 1.), ('Fermo!', 'fˈeːrmo!', 'warn', 1.1), ('Che fai?', 'ke fˈaːi?', 'near warn', 1.1)]}
# Several different people from the voices of the model: a blend, then a shift in pitch (semitones).
PEOPLE = {'it': [('m', {'im_nicola': 1}, 2.2), ('m', {'im_nicola': .6, 'em_alex': .4}, .6), ('f', {'if_sara': 1}, .4), ('f', {'if_sara': .6, 'ef_dora': .4}, -1.6)]}
k = Kokoro(str(SRC/'kokoro-v1.0.onnx'), str(SRC/'voices-v1.0.bin')); gap, out, listing, at = .25, [], [], 0
for text, sound, mood, pace in PHRASES[LANG]:
    for sex, blend, shift in PEOPLE[LANG]:
        y, sr = k.create(sound, voice=sum(k.get_voice_style(n)*w for n, w in blend.items()), speed=pace, lang=LANG, is_phonemes=True)
        y = librosa.effects.pitch_shift(librosa.effects.trim(y, top_db=34)[0], sr=sr, n_steps=shift); n, e = int(.008*sr), int(.06*sr); y[:n] *= np.linspace(0, 1, n); y[-e:] *= np.linspace(1, 0, e)
        y = np.tanh(y/np.abs(y).max()*1.5); y = y/(np.sqrt(np.mean(y**2))+1e-6)*.13; hole = np.zeros(int(gap*sr), np.float32); out += [hole, y]; at += len(hole)
        f = librosa.yin(y, fmin=70, fmax=520, sr=sr); print(f'{text:12}{sex} {len(y)/sr:.2f} s, pitch {np.median(f):.0f} Hz, peak {np.abs(y).max():.2f}')
        listing.append({'word': text, 'mood': mood.split(), 'sex': sex, 'at': round(at/sr-.02, 3), 'long': round(len(y)/sr+.06, 3)}); at += len(y)
with tempfile.TemporaryDirectory() as t:
    sf.write(f'{t}/a.wav', np.concatenate(out+[hole]), sr); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{t}/a.wav', '-b:a', '64k', '-map_metadata', '-1', str(OUT/f'{LANG}-people.mp3')], check=True)
(OUT/f'{LANG}-people.json').write_text(json.dumps(listing, ensure_ascii=False).replace('}, {', '},\n {')+'\n')
