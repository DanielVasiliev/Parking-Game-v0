// All sound is generated: engine firing pulses, tyre squeal, stones under the wheels, rain.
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
    e = { out, low, eng, a, b, c, squeal: noise('bandpass', 950, 6), road: noise('lowpass', 210, .7), rain: noise('highpass', 2600, .3), knock: noise('lowpass', 380, 1) };
  } catch { ac = null; }
}
const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, .035);
function update(car, wet) {
  if (!e) return; const s = car.spec.engine, f = Math.max(12, car.rpm/60*(s.cylinders||2)/2), slip = Math.max(...car.wheels.map(w => w.ground ? w.slip : 0)), v = Math.abs(car.speed);
  set(e.a.o.frequency, f); set(e.b.o.frequency, f/2); set(e.c.o.frequency, f*2.01); set(e.low.frequency, 220+car.rpm*.13+car.throttle*650); set(e.eng.gain, .05+car.throttle*.075+car.rpm/s.redline*.03);
  set(e.squeal.g.gain, Math.min(.09, Math.max(0, slip-1.4)*.03)*(wet ? .35 : 1)); set(e.squeal.b.frequency, 760+slip*40); set(e.road.g.gain, Math.min(.32, v*.03*(car.wheels[0].surface === 'asphalt' ? .35 : 1))); set(e.rain.g.gain, wet ? .035 : 0);
}
function knock(power) { if (!e) return; const g = e.knock.g.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.min(.9, .2+power*.18), t); g.exponentialRampToValueAtTime(.001, t+.28); }
function horn() { if (!e) return; for (const f of [392, 494]) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t); for (const d of [0, .24]) { g.gain.setValueAtTime(.035, t+d); g.gain.setValueAtTime(0, t+d+.16); } o.connect(g).connect(e.low); g.connect(e.out); o.start(t); o.stop(t+.5); } }
function quiet() { if (e) for (const g of [e.eng.gain, e.squeal.g.gain, e.road.g.gain]) set(g, 0); }
window.Sound = { start, update, knock, horn, quiet, set on(v) { on = v; if (e) e.out.gain.value = v ? 1 : 0; } };
})();
