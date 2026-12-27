// Sound: engine firing pulses, tyre squeal, stones, rain and horns are generated; voices are short recordings.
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
    e = { hiss: buf, out, low, eng, a, b, c, squeal: noise('bandpass', 950, 6), road: noise('lowpass', 210, .7), rain: noise('highpass', 2600, .3), knock: noise('lowpass', 380, 1), water: noise('bandpass', 1500, .6) };
    const hall = ac.createBuffer(2, ac.sampleRate*.9, ac.sampleRate); for (let k = 0; k < 2; k++) { const h = hall.getChannelData(k); for (let i = 0; i < h.length; i++) { const t = i/ac.sampleRate; h[i] = t < .012 ? 0 : (Math.random()*2-1)*Math.exp(-t*7)*.5; } for (const [t, v] of [[.017, .7], [.031, .5], [.049, .4], [.078, .25]]) h[Math.floor((t+k*.003)*ac.sampleRate)] += v; }
    e.echo = ac.createConvolver(); e.echo.buffer = hall; const wet = ac.createGain(); wet.gain.value = .8; e.echo.connect(wet).connect(out);
  } catch { ac = null; }
}
const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, .035);
function update(car, wet) {
  if (!e) return; const s = car.spec.engine, f = Math.max(12, car.rpm/60*(s.cylinders||2)/2), slip = Math.max(...car.wheels.map(w => w.ground ? w.slip : 0)), v = Math.abs(car.speed);
  set(e.a.o.frequency, f); set(e.b.o.frequency, f/2); set(e.c.o.frequency, f*2.01); set(e.low.frequency, 220+car.rpm*.13+car.throttle*650); set(e.eng.gain, .05+car.throttle*.075+car.rpm/s.redline*.03);
  set(e.squeal.g.gain, Math.min(.09, Math.max(0, slip-1.4)*.03)*(wet ? .35 : 1)); set(e.squeal.b.frequency, 760+slip*40); set(e.road.g.gain, Math.min(.32, v*.03*(car.wheels[0].surface === 'asphalt' ? .35 : 1))); set(e.rain.g.gain, wet ? .035 : 0);
}
function knock(power) { if (!e) return; const g = e.knock.g.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.min(.9, .2+power*.18), t); g.exponentialRampToValueAtTime(.001, t+.28); }
// A wheel over something in the road, heard through the car: "edge" is how hard the tyre meets it, 0 to 1. Three things sound:
// the tyre's dull slap, the body answering a moment later on its springs, and, faintly, whatever is loose inside.
let lastRattle = -9;
function bump(edge, side = 0, iron = false) {
  if (!e) return; const t = ac.currentTime+.004, v = Math.min(1, edge), out = ac.createGain(), pan = ac.createStereoPanner(), vary = .92+Math.random()*.16; out.gain.value = .07+.1*v; pan.pan.value = side*.3; out.connect(pan).connect(e.out);
  const ring = (f0, f1, vol, at, rise, fall) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0*vary, t+at); o.frequency.exponentialRampToValueAtTime(f1*vary, t+at+fall*.6); g.gain.setValueAtTime(0, t+at); g.gain.linearRampToValueAtTime(vol, t+at+rise); g.gain.exponentialRampToValueAtTime(.0008, t+at+rise+fall); o.connect(g).connect(out); o.start(t+at); o.stop(t+at+rise+fall+.02); };
  const grain = (type, f, q, vol, at, rise, fall) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = e.hiss; b.type = type; b.frequency.value = f*vary; b.Q.value = q; g.gain.setValueAtTime(0, t+at); g.gain.linearRampToValueAtTime(vol, t+at+rise); g.gain.exponentialRampToValueAtTime(.0008, t+at+rise+fall); s.connect(b).connect(g).connect(out); s.start(t+at, Math.random()*1.5, rise+fall+.05); };
  grain('lowpass', 260+420*v, .8, .5+.4*v, 0, .004, .055); ring(104, 62, .55+.35*v, .004, .007, .10+.05*v); ring(58, 41, .5*v, .032, .02, .16); // slap, thud, the body settling
  if (iron) { grain('bandpass', 720, 9, .5, .002, .002, .07); grain('bandpass', 1330, 12, .22, .003, .002, .05); } // an iron cap knocks in its frame
  else if (v > .35 && t-lastRattle > .25) { lastRattle = t; for (let i = 0, at = .03; i < 3; i++, at += .022+Math.random()*.03) grain('bandpass', 1500+Math.random()*1700, 5, .1*v*(1-i*.25), at, .002, .022); }
}
// A wheel through a puddle: a short wet slap that darkens as the drops fall back.
function splash(power) { if (!e) return; const g = e.water.g.gain, f = e.water.b.frequency, t = ac.currentTime, v = Math.min(.3, .05+power*.035); for (const p of [g, f]) p.cancelScheduledValues(t); g.setValueAtTime(.001, t); g.exponentialRampToValueAtTime(v, t+.03); g.exponentialRampToValueAtTime(v*.3, t+.18); g.exponentialRampToValueAtTime(.001, t+.55); f.setValueAtTime(2600, t); f.exponentialRampToValueAtTime(700, t+.5); }
// ---------- the street around the car: every sound has a place, fades with distance and echoes off the walls
const ear = { x: 0, z: 0, a: 0 }; let words = null, spoke = -9;
function listen(camera) { const m = camera.matrixWorld.elements; ear.x = m[12]; ear.z = m[14]; ear.a = Math.atan2(-m[8], m[10]); }
function spot(at, loud) {
  const dx = at.x-ear.x, dz = at.z-ear.z, d = Math.hypot(dx, dz), g = ac.createGain(), f = ac.createBiquadFilter(), pan = ac.createStereoPanner(), wet = ac.createGain(); g.gain.value = loud/(1+(d/7)**1.5); f.type = 'lowpass'; f.frequency.value = 9000/(1+d/14);
  pan.pan.value = Math.max(-.85, Math.min(.85, (dx*Math.cos(ear.a)+dz*Math.sin(ear.a))/(d+2.5))); wet.gain.value = .25+Math.min(.5, d/50); g.connect(f).connect(pan).connect(e.out); f.connect(wet).connect(e.echo); return g;
}
// Horns of the time: small cars bleat on one note, bigger ones on two, scooters buzz, bicycles ring.
const HORN = { city65: [[415], .28], saloon66: [[349, 440], .23], scooter: [[540], .15] }, BEATS = { tap: [[0, .13]], double: [[0, .12], [.2, .2]], long: [[0, .75]] };
function horn(at) {
  if (!e) return; const t = ac.currentTime+.01;
  if (at.kind === 'bike') { const out = spot(at, .12); for (const s of [0, .13, .42, .55]) for (const [f, v] of [[2350, 1], [3880, .5], [5900, .2]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t+s); g.gain.linearRampToValueAtTime(v*.4, t+s+.003); g.gain.exponentialRampToValueAtTime(.001, t+s+.4); o.connect(g).connect(out); o.start(t+s); o.stop(t+s+.42); } return; }
  const [notes, loud] = HORN[at.kind]||HORN.city65, out = spot(at, loud), body = ac.createBiquadFilter(), off = 1+((at.x*7.3+at.z*3.1)%1)*.05; body.type = 'peaking'; body.frequency.value = 1500; body.Q.value = 1.1; body.gain.value = 9; body.connect(out);
  for (const [s, l] of BEATS[at.style]||BEATS.tap) for (const n of notes) for (const k of [1, 1.006]) { const o = ac.createOscillator(), g = ac.createGain(), f = n*off*k; o.type = 'sawtooth'; o.frequency.setValueAtTime(f*.93, t+s); o.frequency.exponentialRampToValueAtTime(f, t+s+.05); g.gain.setValueAtTime(0, t+s); g.gain.linearRampToValueAtTime(.4, t+s+.018); g.gain.setValueAtTime(.4, t+s+l); g.gain.linearRampToValueAtTime(0, t+s+l+.05); o.connect(g).connect(body); o.start(t+s); o.stop(t+s+l+.07); }
}
// What people call out, in the language of the place: "drivers" shout from their cars, "people" on foot only mutter.
// Each file is many short recordings in a row, sounds/<language>-<who>. See sounds/SOURCES.md.
const LOUD = { drivers: .42, people: .26 }; let tongue = '';
function say(mood, sex, at) {
  const set = words?.[at.on]; if (!e || !set || ac.currentTime-spoke < .9) return; const all = set.list.filter(w => w.mood.includes(mood)), fit = all.filter(w => w.sex === sex), free = (fit.length ? fit : all), pick = free.filter(w => !set.past.includes(w.word)), from = pick.length ? pick : free; if (!from.length) return;
  const w = from[Math.floor(Math.random()*from.length)], s = ac.createBufferSource(); set.past = [w.word, ...set.past].slice(0, 3); spoke = ac.currentTime; s.buffer = set.sound; s.playbackRate.value = .96+Math.random()*.08; s.connect(spot(at, LOUD[at.on])); s.start(0, w.at, w.long);
}
async function learn(language) {
  if (!ac || !language || language === tongue) return; tongue = language; const all = {};
  await Promise.all(Object.keys(LOUD).map(async who => { try { const file = `sounds/${language}-${who}`, list = await (await fetch(file+'.json')).json(), sound = await ac.decodeAudioData(await (await fetch(file+'.mp3')).arrayBuffer()); all[who] = { list, sound, past: [] }; } catch (x) { console.warn('No voices:', x); } })); if (tongue === language) words = all;
}
function quiet() { if (e) for (const g of [e.eng.gain, e.squeal.g.gain, e.road.g.gain]) set(g, 0); }
window.Sound = { start, update, knock, bump, splash, horn, say, learn, listen, quiet, set on(v) { on = v; if (e) e.out.gain.value = v ? 1 : 0; } };
})();
