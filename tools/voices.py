"""Builds sounds/it-drivers.mp3 and .json from single Italian words of the Multilingual Spoken Words Corpus.

  python3 -I tools/voices.py <folder with clips/ and it_splits.csv> <output folder>

For each word it keeps the clearest typical recordings: little background noise, close to how most speakers say the
word, lively pitch. Each is cut to the word, raised a little and pressed so that it sounds called out, not read."""
import csv, json, subprocess, sys, warnings
from pathlib import Path
import librosa, numpy as np, soundfile as sf
warnings.filterwarnings('ignore')
SRC, OUT, SR = Path(sys.argv[1]), Path(sys.argv[2]), 24000
MOOD = {'attento': 'warn', 'attenzione': 'warn', 'fermo': 'warn', 'ferma': 'warn', 'piano': 'slow', 'andiamo': 'angry', 'avanti': 'angry', 'basta': 'angry', 'pazzo': 'angry warn', 'matto': 'angry', 'stupido': 'angry', 'madonna': 'shock angry', 'mamma': 'shock', 'aiuto': 'shock'}
who = {r['LINK'].rsplit('.', 1)[0]: (r['GENDER'][0].lower(), r['SPEAKER']) for r in csv.DictReader(open(SRC/'it_splits.csv')) if r['WORD'] in MOOD and r['VALID'] == 'True'}
def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def cut(y):  # the word sits in the middle; grow outwards until the sound drops into a gap
    e = librosa.feature.rms(y=y, frame_length=480, hop_length=120)[0]; n = len(e); top = e.max(); mid = n//3+int(np.argmax(e[n//3:2*n//3])); quiet = max(top*.07, np.percentile(e, 8)*1.6); a = b = mid
    while a > 0 and (e[max(0, a-9):a+1] > quiet).any(): a -= 1
    while b < n-1 and (e[b:b+10] > quiet).any(): b += 1
    return a*120, b*120, 20*np.log10(top/(np.percentile(e, 6)+1e-6)+1e-9)
found = []
for word in MOOD:
    all_ = []
    for p in sorted((SRC/'clips'/word).glob('*.opus')):
        g = who.get(f'{word}/{p.stem}')
        if not g or g[0] not in 'mf': continue
        y = load(p)
        if len(y) < SR*.5 or np.abs(y).max() < .02: continue
        a, b, snr = cut(y); long = (b-a)/SR
        if not .22 < long < .85 or a < 240 or b > len(y)-240 or snr < 24: continue
        w = y[a:b]; f0 = librosa.yin(w, fmin=75, fmax=420, sr=SR, frame_length=1024); m = librosa.feature.mfcc(y=w, sr=SR, n_mfcc=13)[1:]; m = (m-m.mean(1, keepdims=True))/(m.std(1, keepdims=True)+1e-6)
        all_.append(dict(p=p, y=w, sex=g[0], who=g[1], snr=snr, long=long, rise=float(np.percentile(f0, 90)/np.percentile(f0, 20)), m=m))
    if len(all_) < 3: print(word, 'too few', len(all_)); continue
    D = np.array([[librosa.sequence.dtw(x['m'], z['m'])[0][-1, -1]/(x['m'].shape[1]+z['m'].shape[1]) for z in all_] for x in all_]); mean = np.median(D, axis=1)
    for x, d in zip(all_, mean): x['score'] = -(d-mean.mean())/(mean.std()+1e-6)*1.2+min(x['snr'], 45)/14+min(x['rise'], 2.2)*1.1; x['far'] = (d-mean.mean())/(mean.std()+1e-6)
    for sex in 'mf':
        used = set(); take = [x for x in sorted((x for x in all_ if x['sex'] == sex and x['far'] < .6), key=lambda x: -x['score']) if not (x['who'] in used or used.add(x['who']))][:2]
        for x in take: found.append((word, x)); print(word, sex, x['p'].name, f"{x['long']:.2f}s snr {x['snr']:.0f} pitch range {x['rise']:.2f} typical {x['far']:.2f}")
def call(y):
    y = librosa.effects.pitch_shift(y, sr=SR, n_steps=1.6); y = librosa.effects.preemphasis(y, coef=.72); y = y/np.abs(y).max(); y = np.tanh(y*3.2)/np.tanh(3.2)  # a raised voice has more edge and less range
    n, k = int(.012*SR), int(.05*SR); y[:n] *= np.linspace(0, 1, n); y[-k:] *= np.linspace(1, 0, k); return y/(np.sqrt(np.mean(y**2))+1e-6)*.16
gap, out, listing = np.zeros(int(.25*SR), np.float32), [], []; at = 0
for word, x in found:
    y = call(x['y']); out += [gap, y]; at += len(gap); listing.append({'word': word, 'mood': MOOD[word].split(), 'sex': x['sex'], 'at': round(at/SR-.02, 3), 'long': round(len(y)/SR+.08, 3)}); at += len(y)
OUT.mkdir(exist_ok=True); sf.write('/tmp/voices.wav', np.concatenate(out+[gap]), SR)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/voices.wav', '-b:a', '56k', '-map_metadata', '-1', str(OUT/'it-drivers.mp3')], check=True); (OUT/'it-drivers.json').write_text(json.dumps(listing).replace('}, {', '},\n {')+'\n')
print(len(listing), 'words', round(at/SR, 1), 's')
