// The engine: recordings of a real car at several speeds, pulling and coasting, all playing at once and in step (sounds/engine-*,
// made by tools/engines.py). Each runs faster or slower until it turns like the engine does, and the ones that fit best are heard.
(function (root) {
'use strict';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// How loud each loop is at this speed: the two nearest share, by their distance on a scale of ratios.
function shares(speeds, rpm) {
  const n = speeds.length, out = speeds.map(() => 0); if (rpm <= speeds[0]) { out[0] = 1; return out; } if (rpm >= speeds[n-1]) { out[n-1] = 1; return out; }
  let i = 0; while (speeds[i+1] < rpm) i++; const k = Math.log(rpm/speeds[i])/Math.log(speeds[i+1]/speeds[i]), a = k*Math.PI/2; out[i] = Math.cos(a)**1.4; out[i+1] = Math.sin(a)**1.4; return out;
}
class Motor {
  constructor(ac, sound, list, out) {
    this.ac = ac; this.pull = 0; const at = ac.currentTime+.05;
    this.air = ac.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 9000; this.air.Q.value = .4; this.gain = ac.createGain(); this.gain.gain.value = 0; this.air.connect(this.gain).connect(out);
    this.loops = list.map(l => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = sound; s.loop = true; s.loopStart = l.at; s.loopEnd = l.at+l.long; g.gain.value = 0; s.connect(g).connect(this.air); s.start(at, l.at); return { ...l, s, g }; });
    this.sets = ['off', 'on'].map(load => this.loops.filter(l => l.load === load));
  }
  // "load" is the pedal, 0 to 1; "top" the highest rpm; "inside" when heard from the driver's seat.
  set(rpm, load, idle, top, inside = false, t = this.ac.currentTime) {
    const T = .03, high = clamp((rpm-idle)/(top-idle), 0, 1), turn = rpm*(1+.012*(1-high)*(Math.sin(t*7.1)*.6+Math.sin(t*11.7+1)*.4)); this.pull += (clamp(load*1.5, 0, 1)-this.pull)*.18; const p = this.pull*Math.PI/2;
    this.sets.forEach((set, on) => { const w = shares(set.map(l => l.rpm), rpm), k = on ? Math.sin(p) : Math.cos(p)*.62; set.forEach((l, i) => { l.s.playbackRate.setTargetAtTime(turn/l.rpm, t, T); l.g.gain.setTargetAtTime(w[i]*k, t, T); }); });
    this.gain.gain.setTargetAtTime((.27+.27*high+.1*this.pull)*(inside ? .8 : 1), t, T*2); this.air.frequency.setTargetAtTime((inside ? 1500 : 4200)+(inside ? 1400 : 5200)*Math.max(high, this.pull*.7), t, T*2);
  }
  hush() { this.gain.gain.setTargetAtTime(0, this.ac.currentTime, .035); }
  stop() { this.hush(); for (const l of this.loops) l.s.stop(this.ac.currentTime+.3); }
}
root.Motor = { Motor, shares };
})(typeof module === 'undefined' ? window : module.exports);
