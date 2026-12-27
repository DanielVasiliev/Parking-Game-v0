// Sound: tyre squeal, stones and rain are generated; the engine (motor.js), voices, horns and thumps are recordings.
(function () {
let ac, e, on = true;
function start() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new AudioContext; const out = ac.createGain(); out.gain.value = on ? 1 : 0; out.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
    const noise = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { g, b }; };
    const osc = (type, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; g.gain.value = vol; o.connect(g); o.start(); return { o, g }; };
    const low = ac.createBiquadFilter(), eng = ac.createGain(); low.type = 'lowpass'; low.frequency.value = 400; eng.gain.value = 0; low.connect(eng).connect(out);
    const a = osc('sawtooth', .5), b = osc('square', .28), c = osc('sawtooth', .2); for (const x of [a, b, c]) x.g.connect(low);
    e = { out, low, eng, a, b, c, squeal: noise('bandpass', 950, 6), road: noise('lowpass', 210, .7), rain: noise('highpass', 2600, .3), knock: noise('lowpass', 380, 1), water: noise('lowpass', 900, .3) };
    const hall = ac.createBuffer(2, ac.sampleRate*.9, ac.sampleRate); for (let k = 0; k < 2; k++) { const h = hall.getChannelData(k); for (let i = 0; i < h.length; i++) { const t = i/ac.sampleRate; h[i] = t < .012 ? 0 : (Math.random()*2-1)*Math.exp(-t*7)*.5; } for (const [t, v] of [[.017, .7], [.031, .5], [.049, .4], [.078, .25]]) h[Math.floor((t+k*.003)*ac.sampleRate)] += v; }
    fetchThumps(); fetchHorns(); fetchBells();
    e.echo = ac.createConvolver(); e.echo.buffer = hall; const wet = ac.createGain(); wet.gain.value = .8; e.echo.connect(wet).connect(out);
  } catch { ac = null; }
}
const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, .035);
// The recordings that belong to this engine. Until they are there, or for an engine without any, simple tones take their place.
let motor = null; const banks = {}, BANK = { 2: 'twin', 4: 'four' };
const recording = kind => banks[kind] ??= (() => { const b = {}; (async () => { try { const file = `sounds/engine-${kind}`, list = await (await fetch(fresh(file+'.json'))).json(); b.sound = await ac.decodeAudioData(await (await fetch(fresh(file+'.mp3'))).arrayBuffer()); b.list = list; } catch (x) { console.warn('No engine sound:', x); } })(); return b; })();
function engine(car, inside) {
  const s = car.spec.engine, kind = s.electric ? null : BANK[s.cylinders]; if (motor && motor.kind !== kind) { motor.stop(); motor = null; } if (!kind) return false;
  const bank = recording(kind); if (!bank.list) return false;
  if (!motor) { motor = new Motor.Motor(ac, bank.sound, bank.list, e.out); motor.kind = kind; } motor.set(car.rpm, car.throttle, s.idle, s.redline, inside); return true;
}
function update(car, wet, inside) {
  if (!e) return; const s = car.spec.engine, real = engine(car, inside), f = Math.max(12, car.rpm/60*(s.cylinders||2)/2), slip = Math.max(...car.wheels.map(w => w.ground ? w.slip : 0)), v = Math.abs(car.speed);
  set(e.a.o.frequency, f); set(e.b.o.frequency, f/2); set(e.c.o.frequency, f*2.01); set(e.low.frequency, 220+car.rpm*.13+car.throttle*650); set(e.eng.gain, real ? 0 : .05+car.throttle*.075+car.rpm/s.redline*.03);
  set(e.squeal.g.gain, Math.min(.09, Math.max(0, slip-1.4)*.03)*(wet ? .35 : 1)); set(e.squeal.b.frequency, 760+slip*40); set(e.road.g.gain, Math.min(.32, v*.03*(car.wheels[0].surface === 'asphalt' ? .35 : 1))); set(e.rain.g.gain, wet ? .035 : 0);
}
function knock(power) { if (!e) return; const g = e.knock.g.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.min(.9, .2+power*.18), t); g.exponentialRampToValueAtTime(.001, t+.28); }
// A wheel over the edge of a hole or an iron cap: a dull thump from real recordings (sounds/bumps.*, see tools/bumps.py), felt more
// than heard. "edge" is how hard, 0 to 1. No bright noise in here: on a phone, which has no bass, that turns into a snare drum.
let thumps = null, lastThump = -1;
async function fetchThumps() { try { const list = await (await fetch(fresh('sounds/bumps.json'))).json(), sound = await ac.decodeAudioData(await (await fetch(fresh('sounds/bumps.mp3'))).arrayBuffer()); thumps = { list, sound }; } catch (x) { console.warn('No bump sounds:', x); } }
function bump(edge, side = 0, iron = false) {
  if (!e || !thumps) return; const t = ac.currentTime+.004, v = Math.min(1, edge), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), pan = ac.createStereoPanner();
  let i = Math.floor(Math.random()*(thumps.list.length-1)); if (i >= lastThump) i++; lastThump = i; const piece = thumps.list[i % thumps.list.length];
  s.buffer = thumps.sound; s.playbackRate.value = (iron ? 1.22 : 1.06-.12*v)*(.95+Math.random()*.1); f.type = 'lowpass'; f.frequency.value = 320+430*v; f.Q.value = .5; g.gain.value = (iron ? .05 : .05+.1*v)*(.85+Math.random()*.3); pan.pan.value = side*.3;
  s.connect(f).connect(g).connect(pan).connect(e.out); s.start(t, piece.at, piece.long);
}
// A wheel through a puddle: water pushed aside, a soft swell that darkens as the drops fall back. It must not start like a drum.
function splash(power) { if (!e) return; const g = e.water.g.gain, f = e.water.b.frequency, t = ac.currentTime, v = Math.min(.09, .018+power*.012); for (const p of [g, f]) p.cancelScheduledValues(t); g.setValueAtTime(Math.max(.001, g.value), t); g.linearRampToValueAtTime(v, t+.11); g.exponentialRampToValueAtTime(v*.4, t+.32); g.exponentialRampToValueAtTime(.001, t+.85); f.setValueAtTime(1100, t); f.exponentialRampToValueAtTime(380, t+.6); }
// ---------- the street around the car: every sound has a place, fades with distance and echoes off the walls
const ear = { x: 0, z: 0, a: 0 }; let words = null, spoke = -9;
function listen(camera) { const m = camera.matrixWorld.elements; ear.x = m[12]; ear.z = m[14]; ear.a = Math.atan2(-m[8], m[10]); }
function spot(at, loud) {
  const dx = at.x-ear.x, dz = at.z-ear.z, d = Math.hypot(dx, dz), g = ac.createGain(), f = ac.createBiquadFilter(), pan = ac.createStereoPanner(), wet = ac.createGain(); g.gain.value = loud/(1+(d/7)**1.5); f.type = 'lowpass'; f.frequency.value = 9000/(1+d/14);
  pan.pan.value = Math.max(-.85, Math.min(.85, (dx*Math.cos(ear.a)+dz*Math.sin(ear.a))/(d+2.5))); wet.gain.value = .25+Math.min(.5, d/50); g.connect(f).connect(pan).connect(e.out); f.connect(wet).connect(e.echo); return g;
}
// Horns of the time, from recordings of real ones (sounds/horns.*, see tools/horns.py): the small car bleats, the saloon sounds its
// two notes, a scooter croaks, bicycles ring. In every recording the middle goes round for as long as the horn is held; "off" is where
// it was let go. Until the file is there, a horn is silent.
const HORN = { city65: .7, saloon66: .65, truck64: .42, scooter: .32 }, BEATS = { tap: [[0, .13]], double: [[0, .12], [.24, .2]], long: [[0, .75]] };
let horns = null;
async function fetchHorns() { try { const list = await (await fetch(fresh('sounds/horns.json'))).json(), sound = await ac.decodeAudioData(await (await fetch(fresh('sounds/horns.mp3'))).arrayBuffer()); horns = { list, sound }; } catch (x) { console.warn('No horn sounds:', x); } }
// Presses the horn button at t. The answer lets go of it again, at a time of your choice.
function press(name, out, t, tune = 1) {
  const p = horns.list[name], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = horns.sound; s.loop = true; s.loopStart = p.loop[0]; s.loopEnd = p.loop[1]; s.playbackRate.value = tune; g.gain.value = 1; s.connect(g).connect(out); s.start(t, p.at);
  return stop => { g.gain.setValueAtTime(1, stop); g.gain.linearRampToValueAtTime(0, stop+.025); s.stop(stop+.03); const r = ac.createBufferSource(), v = ac.createGain(); r.buffer = horns.sound; r.playbackRate.value = tune; v.gain.setValueAtTime(0, stop); v.gain.linearRampToValueAtTime(1, stop+.025); r.connect(v).connect(out); r.start(stop, p.off, p.end-p.off); };
}
function horn(at) {
  if (!e) return; const t = ac.currentTime+.01;
  if (at.kind === 'bike') { const out = spot(at, .12); for (const s of [0, .13, .42, .55]) for (const [f, v] of [[2350, 1], [3880, .5], [5900, .2]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t+s); g.gain.linearRampToValueAtTime(v*.4, t+s+.003); g.gain.exponentialRampToValueAtTime(.001, t+s+.4); o.connect(g).connect(out); o.start(t+s); o.stop(t+s+.42); } return; }
  if (!horns) return; const kind = HORN[at.kind] ? at.kind : 'city65', dice = Math.abs(at.x*7.3+at.z*3.1), name = kind === 'truck64' ? 'scooter' : kind === 'saloon66' && dice%2 < 1 ? 'other' : kind, out = spot(at, HORN[kind]), tune = .95+dice%1*.1; // no two cars alike
  for (const [s, l] of BEATS[at.style]||BEATS.tap) press(name, out, t+s, tune)(t+s+l);
}
// Glasses that touch: a few thin, high tones that ring for a moment, one glass after the other.
function clink(at) { if (!e) return; const out = spot(at, .3); for (let i = 0; i < (at.many||2); i++) { const t = ac.currentTime+.01+i*.055+Math.random()*.02, k = .93+Math.random()*.16; for (const [f, v, l] of [[2650, .1, .34], [4180, .07, .24], [6050, .045, .15], [7900, .02, .08]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f*k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t+.0015); g.gain.exponentialRampToValueAtTime(.0003, t+l); o.connect(g).connect(out); o.start(t); o.stop(t+l+.02); } } }
// The relay of the turn signals behind the dashboard: a small dry click, a shade lower when it lets go.
function relay(on) { if (!e) return; const t = ac.currentTime+.005; for (const [f, v, l] of on ? [[1750, .05, .012], [620, .035, .02]] : [[1350, .038, .012], [520, .028, .018]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f*.6, t+l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t+.0012); g.gain.exponentialRampToValueAtTime(.0004, t+l); o.connect(g).connect(e.out); o.start(t); o.stop(t+l+.01); } }
// The railcar: the recorded four-cylinder at half its pitch, which makes a big slow diesel of it, and the wheels on the joints of the rails.
let rail = null;
function train(r) {
  if (!e) return; const d = r ? Math.hypot(r.x-ear.x, r.z-ear.z) : 999; if (d > 110) { if (rail) { const old = rail; rail = null; old.g.gain.setTargetAtTime(0, ac.currentTime, .2); for (const s of old.all) s.stop(ac.currentTime+1); } return; }
  const bank = recording('four'); if (!bank.list) return; const t = ac.currentTime;
  if (!rail) { const g = ac.createGain(), f = ac.createBiquadFilter(), pan = ac.createStereoPanner(), wet = ac.createGain(); g.gain.value = 0; f.type = 'lowpass'; wet.gain.value = .35; g.connect(f).connect(pan).connect(e.out); f.connect(wet).connect(e.echo); const loop = (l, rate) => { const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = bank.sound; s.loop = true; s.loopStart = l.at; s.loopEnd = l.at+l.long; s.playbackRate.value = rate; v.gain.value = 0; s.connect(v).connect(g); s.start(t, l.at); return { s, v, rpm: l.rpm }; };
    const by = load => bank.list.filter(l => l.load === load).sort((a, b) => a.rpm-b.rpm), idle = loop(by('off')[0], .5), pull = loop(by('on')[Math.min(2, by('on').length-1)], .5); rail = { g, f, pan, idle, pull, all: [idle.s, pull.s], joint: 0 }; }
  const go = Math.min(1, r.v/8), on = r.pull ? 1 : 0, ms = .25, q = rail; q.g.gain.setTargetAtTime(1/(1+(d/13)**1.6), t, .1); q.f.frequency.setTargetAtTime(5200/(1+d/22), t, .1); q.pan.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, ((r.x-ear.x)*Math.cos(ear.a)+(r.z-ear.z)*Math.sin(ear.a))/(d+6))), t, .1);
  q.idle.v.gain.setTargetAtTime(.42*(1-.8*on), t, ms); q.pull.v.gain.setTargetAtTime(on*(.34+.12*go), t, ms); q.idle.s.playbackRate.setTargetAtTime(.5+.12*go, t, ms); q.pull.s.playbackRate.setTargetAtTime(.42+.2*((r.v/2.6)%1)*(r.v < 7.8 ? 1 : .6), t, ms); // it changes up a gear every few metres per second
  if (r.v > .8 && Math.floor(r.gone/12) !== q.joint) { q.joint = Math.floor(r.gone/12); for (const k of [0, 2.3/r.v]) tap(r, t+k); }
}
function tap(at, t) { if (!thumps) return; const s = ac.createBufferSource(), piece = thumps.list[Math.floor(Math.random()*thumps.list.length)]; s.buffer = thumps.sound; s.playbackRate.value = 1.35; s.connect(spot(at, .5)); s.start(t, piece.at, piece.long); }
// The church bells (sounds/bells.mp3, see tools/bells.py) carry much further than anything else in the street.
let peal = null, chimes = null;
async function fetchBells() { try { chimes = await ac.decodeAudioData(await (await fetch(fresh('sounds/bells.mp3'))).arrayBuffer()); } catch (x) { console.warn('No bells', x); } }
function bells(at) {
  if (!e) return; const t = ac.currentTime; if (!at) { if (peal) { peal.g.gain.setTargetAtTime(0, t, .15); peal.s.stop(t+1); peal = null; } return; }
  if (!peal) { if (!chimes) return; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), pan = ac.createStereoPanner(), wet = ac.createGain(); s.buffer = chimes; g.gain.value = 0; f.type = 'lowpass'; wet.gain.value = .3; s.connect(g).connect(f).connect(pan).connect(e.out); f.connect(wet).connect(e.echo); s.start(t); peal = { s, g, f, pan }; }
  const dx = at.x-ear.x, dz = at.z-ear.z, d = Math.hypot(dx, dz); peal.g.gain.setTargetAtTime(.5/(1+(d/45)**1.6), t, .12); peal.f.frequency.setTargetAtTime(7500/(1+d/70), t, .12); peal.pan.pan.setTargetAtTime(Math.max(-.6, Math.min(.6, (dx*Math.cos(ear.a)+dz*Math.sin(ear.a))/(d+14))), t, .12);
}
// The guard's whistle: a high note with a pea rattling in it. The railcar answers with two deep horns.
function whistle(at) { if (!e) return; const t = ac.currentTime+.02, out = spot(at, .34), g = ac.createGain(), trill = ac.createOscillator(), deep = ac.createGain(), sway = ac.createGain(), L = .85; g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t+.03); g.gain.setValueAtTime(.3, t+L); g.gain.linearRampToValueAtTime(0, t+L+.07); trill.frequency.setValueAtTime(26, t); trill.frequency.linearRampToValueAtTime(37, t+.2); deep.gain.value = 120; sway.gain.value = .13; trill.connect(deep); trill.connect(sway).connect(g.gain);
  for (const [f, v] of [[2780, 1], [3060, .5], [5560, .12]]) { const o = ac.createOscillator(), a = ac.createGain(); a.gain.value = v; o.frequency.setValueAtTime(f*.93, t); o.frequency.exponentialRampToValueAtTime(f, t+.06); deep.connect(o.frequency); o.connect(a).connect(g); o.start(t); o.stop(t+L+.1); } trill.start(t); trill.stop(t+L+.1); }
function railhorn(at) { if (!e) return; const t = ac.currentTime+.02, out = spot(at, .5), low = ac.createBiquadFilter(), g = ac.createGain(); low.type = 'lowpass'; low.frequency.value = 1500; low.connect(g).connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t+.05); g.gain.setValueAtTime(.3, t+.5); g.gain.linearRampToValueAtTime(0, t+.68); for (const n of [277, 370]) for (const k of [1, 1.004, .997]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(n*k*.95, t); o.frequency.exponentialRampToValueAtTime(n*k, t+.09); const v = ac.createGain(); v.gain.value = .3; o.connect(v).connect(low); o.start(t); o.stop(t+.7); } }
// The player's own horn sounds for as long as the button is held, from under the hood.
let own = null;
function hoot(kind) {
  if (!e || !kind) { if (own) { own(Math.max(ac.currentTime+.005, own.from+.09)); own = null; } return; }
  if (own || !horns) return; const t = ac.currentTime+.005, g = ac.createGain(), low = ac.createBiquadFilter(), wet = ac.createGain(); g.gain.value = (HORN[kind]||HORN.city65)*.9; low.type = 'lowpass'; low.frequency.value = 5200; wet.gain.value = .3;
  low.connect(g); g.connect(e.out); g.connect(wet).connect(e.echo); own = press(kind === 'truck64' ? 'scooter' : HORN[kind] ? kind : 'city65', low, t); own.from = t;
}
// What people call out, in the language of the place: "drivers" shout from their cars, "people" on foot only mutter.
// Each file is many short recordings in a row, sounds/<language>-<who>. See sounds/SOURCES.md.
const LOUD = { drivers: .42, people: .26 }; let tongue = '';
function say(mood, sex, at) {
  const set = words?.[at.on]; if (!e || !set || ac.currentTime-spoke < .9) return; const all = set.list.filter(w => w.mood.includes(mood)), fit = all.filter(w => w.sex === sex), free = (fit.length ? fit : all), pick = free.filter(w => !set.past.includes(w.word)), from = pick.length ? pick : free; if (!from.length) return;
  const w = from[Math.floor(Math.random()*from.length)], s = ac.createBufferSource(); set.past = [w.word, ...set.past].slice(0, 3); spoke = ac.currentTime; s.buffer = set.sound; s.playbackRate.value = .96+Math.random()*.08; s.connect(spot(at, LOUD[at.on]*(at.soft||1))); s.start(0, w.at, w.long);
}
// A word called by one, or by a crowd: every recording of it at once, each a little late and in a voice of its own.
function chant(at, sex) {
  const set = words?.people; if (!e || !set) return; const all = set.list.filter(w => w.word === at.word && w.mood.includes('chant')); if (!all.length) return; const one = all.filter(w => w.sex === sex), list = at.many ? [...all, ...all, ...all] : (one.length ? one : all).slice(0, 1), out = spot(at, at.many ? .5/Math.sqrt(list.length) : .2); spoke = Math.max(spoke, ac.currentTime-.2);
  list.forEach((w, i) => { const s = ac.createBufferSource(); s.buffer = set.sound; s.playbackRate.value = at.many ? .9+((i*7)%list.length)/list.length*.17 : .97; s.connect(out); s.start(ac.currentTime+(at.many ? Math.random()*.11 : 0), w.at, w.long); });
}
async function learn(language) {
  if (!ac || !language || language === tongue) return; tongue = language; const all = {};
  await Promise.all(Object.keys(LOUD).map(async who => { try { const file = `sounds/${language}-${who}`, list = await (await fetch(fresh(file+'.json'))).json(), sound = await ac.decodeAudioData(await (await fetch(fresh(file+'.mp3'))).arrayBuffer()); all[who] = { list, sound, past: [] }; } catch (x) { console.warn('No voices:', x); } })); if (tongue === language) words = all;
}
function quiet() { hoot(); train(); bells(); motor?.hush(); if (e) for (const g of [e.eng.gain, e.squeal.g.gain, e.road.g.gain]) set(g, 0); }
window.Sound = { train, bells, whistle, railhorn, start, update, knock, bump, splash, horn, hoot, clink, relay, say, chant, learn, listen, quiet, set on(v) { on = v; if (e) e.out.gain.value = v ? 1 : 0; } };
})();
