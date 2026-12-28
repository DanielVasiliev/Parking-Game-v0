// Sound: tyre squeal, stones and rain are generated; the engine (motor.js), voices, horns and
// thumps are recordings.
(function () {
  let ac;
  let e;
  let on = true;

  function start() {
    if (ac) {
      ac.resume();
      return;
    }

    try {
      ac = new AudioContext();
      const out = ac.createGain();
      out.gain.value = on ? 1 : 0;
      out.connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }

      const noise = (type, f, q) => {
        const s = ac.createBufferSource();
        const b = ac.createBiquadFilter();
        const g = ac.createGain();
        s.buffer = buf;
        s.loop = true;
        b.type = type;
        b.frequency.value = f;
        b.Q.value = q;
        g.gain.value = 0;
        s.connect(b).connect(g).connect(out);
        s.start();
        return { g, b };
      };

      const osc = (type, vol) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type;
        g.gain.value = vol;
        o.connect(g);
        o.start();
        return { o, g };
      };

      const low = ac.createBiquadFilter();
      const eng = ac.createGain();
      low.type = 'lowpass';
      low.frequency.value = 400;
      eng.gain.value = 0;
      low.connect(eng).connect(out);
      const a = osc('sawtooth', 0.5);
      const b = osc('square', 0.28);
      const c = osc('sawtooth', 0.2);
      for (const x of [a, b, c]) {
        x.g.connect(low);
      }

      e = {
        out,
        low,
        eng,
        a,
        b,
        c,
        squeal: noise('bandpass', 950, 6),
        road: noise('lowpass', 210, 0.7),
        rain: noise('highpass', 2600, 0.3),
        knock: noise('lowpass', 380, 1),
        water: noise('lowpass', 900, 0.3),
      };
      const hall = ac.createBuffer(2, ac.sampleRate * 0.9, ac.sampleRate);
      for (let k = 0; k < 2; k++) {
        const h = hall.getChannelData(k);
        for (let i = 0; i < h.length; i++) {
          const t = i / ac.sampleRate;
          h[i] = t < 0.012 ? 0 : (Math.random() * 2 - 1) * Math.exp(-t * 7) * 0.5;
        }

        for (const [t, v] of [
          [0.017, 0.7],
          [0.031, 0.5],
          [0.049, 0.4],
          [0.078, 0.25],
        ]) {
          h[Math.floor((t + k * 0.003) * ac.sampleRate)] += v;
        }
      }

      fetchThumps();
      fetchHorns();
      fetchBells();
      e.echo = ac.createConvolver();
      e.echo.buffer = hall;
      const wet = ac.createGain();
      wet.gain.value = 0.8;
      e.echo.connect(wet).connect(out);
    } catch {
      ac = null;
    }
  }

  const set = (p, v) => p.setTargetAtTime(v, ac.currentTime, 0.035);
  // The recordings that belong to this engine. Until they are there, or for an engine without any,
  // simple tones take their place.
  let motor = null;
  const banks = {};
  const BANK = { 2: 'twin', 4: 'four' };
  const recording = (kind) =>
    (banks[kind] ??= (() => {
      const b = {};
      (async () => {
        try {
          const file = `sounds/engine-${kind}`;
          const list = await (await fetch(fresh(file + '.json'))).json();
          b.sound = await ac.decodeAudioData(
            await (await fetch(fresh(file + '.mp3'))).arrayBuffer(),
          );
          b.list = list;
        } catch (x) {
          console.warn('No engine sound:', x);
        }
      })();

      return b;
    })());

  function engine(car, inside) {
    const s = car.spec.engine;
    const kind = s.electric ? null : BANK[s.cylinders];
    if (motor && motor.kind !== kind) {
      motor.stop();
      motor = null;
    }

    if (!kind) {
      return false;
    }

    const bank = recording(kind);
    if (!bank.list) {
      return false;
    }

    if (!motor) {
      motor = new Motor.Motor(ac, bank.sound, bank.list, e.out);
      motor.kind = kind;
    }

    motor.set(car.rpm, car.throttle, s.idle, s.redline, inside);
    return true;
  }

  function update(car, wet, inside) {
    if (!e) {
      return;
    }

    const s = car.spec.engine;
    const real = engine(car, inside);
    const f = Math.max(12, ((car.rpm / 60) * (s.cylinders || 2)) / 2);
    const slip = Math.max(...car.wheels.map((w) => (w.ground ? w.slip : 0)));
    const v = Math.abs(car.speed);
    set(e.a.o.frequency, f);
    set(e.b.o.frequency, f / 2);
    set(e.c.o.frequency, f * 2.01);
    set(e.low.frequency, 220 + car.rpm * 0.13 + car.throttle * 650);
    set(e.eng.gain, real ? 0 : 0.05 + car.throttle * 0.075 + (car.rpm / s.redline) * 0.03);
    set(e.squeal.g.gain, Math.min(0.09, Math.max(0, slip - 1.4) * 0.03) * (wet ? 0.35 : 1));
    set(e.squeal.b.frequency, 760 + slip * 40);
    set(e.road.g.gain, Math.min(0.32, v * 0.03 * (car.wheels[0].surface === 'asphalt' ? 0.35 : 1)));
    set(e.rain.g.gain, wet ? 0.035 : 0);
  }

  function knock(power) {
    if (!e) {
      return;
    }

    const g = e.knock.g.gain;
    const t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.min(0.9, 0.2 + power * 0.18), t);
    g.exponentialRampToValueAtTime(0.001, t + 0.28);
  }

  // A wheel over the edge of a hole or an iron cap: a dull thump from real recordings
  // (sounds/bumps.*, see tools/bumps.py), felt more than heard. "edge" is how hard, 0 to 1. No
  // bright noise in here: on a phone, which has no bass, that turns into a snare drum.
  let thumps = null;
  let lastThump = -1;

  async function fetchThumps() {
    try {
      const list = await (await fetch(fresh('sounds/bumps.json'))).json();
      const sound = await ac.decodeAudioData(
        await (await fetch(fresh('sounds/bumps.mp3'))).arrayBuffer(),
      );
      thumps = { list, sound };
    } catch (x) {
      console.warn('No bump sounds:', x);
    }
  }

  function bump(edge, side = 0, iron = false) {
    if (!e || !thumps) {
      return;
    }

    const t = ac.currentTime + 0.004;
    const v = Math.min(1, edge);
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    const pan = ac.createStereoPanner();
    let i = Math.floor(Math.random() * (thumps.list.length - 1));
    if (i >= lastThump) {
      i++;
    }

    lastThump = i;
    const piece = thumps.list[i % thumps.list.length];
    s.buffer = thumps.sound;
    s.playbackRate.value = (iron ? 1.22 : 1.06 - 0.12 * v) * (0.95 + Math.random() * 0.1);
    f.type = 'lowpass';
    f.frequency.value = 320 + 430 * v;
    f.Q.value = 0.5;
    g.gain.value = (iron ? 0.05 : 0.05 + 0.1 * v) * (0.85 + Math.random() * 0.3);
    pan.pan.value = side * 0.3;
    s.connect(f).connect(g).connect(pan).connect(e.out);
    s.start(t, piece.at, piece.long);
  }

  // A wheel through a puddle: water pushed aside, a soft swell that darkens as the drops fall back.
  // It must not start like a drum.
  function splash(power) {
    if (!e) {
      return;
    }

    const g = e.water.g.gain;
    const f = e.water.b.frequency;
    const t = ac.currentTime;
    const v = Math.min(0.09, 0.018 + power * 0.012);
    for (const p of [g, f]) {
      p.cancelScheduledValues(t);
    }

    g.setValueAtTime(Math.max(0.001, g.value), t);
    g.linearRampToValueAtTime(v, t + 0.11);
    g.exponentialRampToValueAtTime(v * 0.4, t + 0.32);
    g.exponentialRampToValueAtTime(0.001, t + 0.85);
    f.setValueAtTime(1100, t);
    f.exponentialRampToValueAtTime(380, t + 0.6);
  }

  // ---------- the street around the car: every sound has a place, fades with distance and echoes
  // off the walls
  const ear = { x: 0, z: 0, a: 0 };
  let words = null;
  let spoke = -9;

  function listen(camera) {
    const m = camera.matrixWorld.elements;
    ear.x = m[12];
    ear.z = m[14];
    ear.a = Math.atan2(-m[8], m[10]);
  }

  function spot(at, loud) {
    const dx = at.x - ear.x;
    const dz = at.z - ear.z;
    const d = Math.hypot(dx, dz);
    const g = ac.createGain();
    const f = ac.createBiquadFilter();
    const pan = ac.createStereoPanner();
    const wet = ac.createGain();
    g.gain.value = loud / (1 + (d / 7) ** 1.5);
    f.type = 'lowpass';
    f.frequency.value = 9000 / (1 + d / 14);
    pan.pan.value = Math.max(
      -0.85,
      Math.min(0.85, (dx * Math.cos(ear.a) + dz * Math.sin(ear.a)) / (d + 2.5)),
    );
    wet.gain.value = 0.25 + Math.min(0.5, d / 50);
    g.connect(f).connect(pan).connect(e.out);
    f.connect(wet).connect(e.echo);
    return g;
  }

  // Horns of the time, from recordings of real ones (sounds/horns.*, see tools/horns.py): the small
  // car bleats, the saloon sounds its two notes, a scooter croaks, bicycles ring. In every
  // recording the middle goes round for as long as the horn is held; "off" is where it was let go.
  // Until the file is there, a horn is silent.
  const HORN = { city65: 0.7, saloon66: 0.65, truck64: 0.42, scooter: 0.32 };
  const BEATS = {
    tap: [[0, 0.13]],
    double: [
      [0, 0.12],
      [0.24, 0.2],
    ],
    long: [[0, 0.75]],
  };
  let horns = null;

  async function fetchHorns() {
    try {
      const list = await (await fetch(fresh('sounds/horns.json'))).json();
      const sound = await ac.decodeAudioData(
        await (await fetch(fresh('sounds/horns.mp3'))).arrayBuffer(),
      );
      horns = { list, sound };
    } catch (x) {
      console.warn('No horn sounds:', x);
    }
  }

  // Presses the horn button at t. The answer lets go of it again, at a time of your choice.
  function press(name, out, t, tune = 1) {
    const p = horns.list[name];
    const s = ac.createBufferSource();
    const g = ac.createGain();
    s.buffer = horns.sound;
    s.loop = true;
    s.loopStart = p.loop[0];
    s.loopEnd = p.loop[1];
    s.playbackRate.value = tune;
    g.gain.value = 1;
    s.connect(g).connect(out);
    s.start(t, p.at);
    return (stop) => {
      g.gain.setValueAtTime(1, stop);
      g.gain.linearRampToValueAtTime(0, stop + 0.025);
      s.stop(stop + 0.03);
      const r = ac.createBufferSource();
      const v = ac.createGain();
      r.buffer = horns.sound;
      r.playbackRate.value = tune;
      v.gain.setValueAtTime(0, stop);
      v.gain.linearRampToValueAtTime(1, stop + 0.025);
      r.connect(v).connect(out);
      r.start(stop, p.off, p.end - p.off);
    };
  }

  function horn(at) {
    if (!e) {
      return;
    }

    const t = ac.currentTime + 0.01;
    if (at.kind === 'bike') {
      const out = spot(at, 0.12);
      for (const s of [0, 0.13, 0.42, 0.55]) {
        for (const [f, v] of [
          [2350, 1],
          [3880, 0.5],
          [5900, 0.2],
        ]) {
          const o = ac.createOscillator();
          const g = ac.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0, t + s);
          g.gain.linearRampToValueAtTime(v * 0.4, t + s + 0.003);
          g.gain.exponentialRampToValueAtTime(0.001, t + s + 0.4);
          o.connect(g).connect(out);
          o.start(t + s);
          o.stop(t + s + 0.42);
        }
      }

      return;
    }

    if (!horns) {
      return;
    }

    const kind = HORN[at.kind] ? at.kind : 'city65';
    const dice = Math.abs(at.x * 7.3 + at.z * 3.1);
    const name =
      kind === 'truck64' ? 'scooter' : kind === 'saloon66' && dice % 2 < 1 ? 'other' : kind;
    const out = spot(at, HORN[kind]);
    const tune = 0.95 + (dice % 1) * 0.1; // no two cars alike
    for (const [s, l] of BEATS[at.style] || BEATS.tap) {
      press(name, out, t + s, tune)(t + s + l);
    }
  }

  // Glasses that touch: a few thin, high tones that ring for a moment, one glass after the other.
  function clink(at) {
    if (!e) {
      return;
    }

    const out = spot(at, 0.3);
    for (let i = 0; i < (at.many || 2); i++) {
      const t = ac.currentTime + 0.01 + i * 0.055 + Math.random() * 0.02;
      const k = 0.93 + Math.random() * 0.16;
      for (const [f, v, l] of [
        [2650, 0.1, 0.34],
        [4180, 0.07, 0.24],
        [6050, 0.045, 0.15],
        [7900, 0.02, 0.08],
      ]) {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.value = f * k;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + 0.0015);
        g.gain.exponentialRampToValueAtTime(0.0003, t + l);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + l + 0.02);
      }
    }
  }

  // The relay of the turn signals behind the dashboard: a small dry click, a shade lower when it
  // lets go.
  function relay(on) {
    if (!e) {
      return;
    }

    const t = ac.currentTime + 0.005;
    for (const [f, v, l] of on
      ? [
          [1750, 0.05, 0.012],
          [620, 0.035, 0.02],
        ]
      : [
          [1350, 0.038, 0.012],
          [520, 0.028, 0.018],
        ]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, t + l);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.0012);
      g.gain.exponentialRampToValueAtTime(0.0004, t + l);
      o.connect(g).connect(e.out);
      o.start(t);
      o.stop(t + l + 0.01);
    }
  }

  // The railcar: the recorded four-cylinder at half its pitch, which makes a big slow diesel of it,
  // and the wheels on the joints of the rails.
  let rail = null;

  function train(r) {
    if (!e) {
      return;
    }

    const d = r ? Math.hypot(r.x - ear.x, r.z - ear.z) : 999;
    if (d > 110) {
      if (rail) {
        const old = rail;
        rail = null;
        old.g.gain.setTargetAtTime(0, ac.currentTime, 0.2);
        for (const s of old.all) {
          s.stop(ac.currentTime + 1);
        }
      }

      return;
    }

    const bank = recording('four');
    if (!bank.list) {
      return;
    }

    const t = ac.currentTime;
    if (!rail) {
      const g = ac.createGain();
      const f = ac.createBiquadFilter();
      const pan = ac.createStereoPanner();
      const wet = ac.createGain();
      g.gain.value = 0;
      f.type = 'lowpass';
      wet.gain.value = 0.35;
      g.connect(f).connect(pan).connect(e.out);
      f.connect(wet).connect(e.echo);
      const loop = (l, rate) => {
        const s = ac.createBufferSource();
        const v = ac.createGain();
        s.buffer = bank.sound;
        s.loop = true;
        s.loopStart = l.at;
        s.loopEnd = l.at + l.long;
        s.playbackRate.value = rate;
        v.gain.value = 0;
        s.connect(v).connect(g);
        s.start(t, l.at);
        return { s, v, rpm: l.rpm };
      };

      const by = (load) => bank.list.filter((l) => l.load === load).sort((a, b) => a.rpm - b.rpm);
      const idle = loop(by('off')[0], 0.5);
      const pull = loop(by('on')[Math.min(2, by('on').length - 1)], 0.5);
      rail = { g, f, pan, idle, pull, all: [idle.s, pull.s], joint: 0 };
    }

    const go = Math.min(1, r.v / 8);
    const on = r.pull ? 1 : 0;
    const ms = 0.25;
    const q = rail;
    q.g.gain.setTargetAtTime(1 / (1 + (d / 13) ** 1.6), t, 0.1);
    q.f.frequency.setTargetAtTime(5200 / (1 + d / 22), t, 0.1);
    q.pan.pan.setTargetAtTime(
      Math.max(
        -0.8,
        Math.min(
          0.8,
          ((r.x - ear.x) * Math.cos(ear.a) + (r.z - ear.z) * Math.sin(ear.a)) / (d + 6),
        ),
      ),
      t,
      0.1,
    );
    q.idle.v.gain.setTargetAtTime(0.42 * (1 - 0.8 * on), t, ms);
    q.pull.v.gain.setTargetAtTime(on * (0.34 + 0.12 * go), t, ms);
    q.idle.s.playbackRate.setTargetAtTime(0.5 + 0.12 * go, t, ms);
    q.pull.s.playbackRate.setTargetAtTime(
      0.42 + 0.2 * ((r.v / 2.6) % 1) * (r.v < 7.8 ? 1 : 0.6),
      t,
      ms,
    ); // it changes up a gear every few metres per second
    if (r.v > 0.8 && Math.floor(r.gone / 12) !== q.joint) {
      q.joint = Math.floor(r.gone / 12);
      for (const k of [0, 2.3 / r.v]) {
        tap(r, t + k);
      }
    }
  }

  function tap(at, t) {
    if (!thumps) {
      return;
    }

    const s = ac.createBufferSource();
    const piece = thumps.list[Math.floor(Math.random() * thumps.list.length)];
    s.buffer = thumps.sound;
    s.playbackRate.value = 1.35;
    s.connect(spot(at, 0.5));
    s.start(t, piece.at, piece.long);
  }

  // The church bells (sounds/bells.mp3, see tools/bells.py) carry much further than anything else
  // in the street.
  let peal = null;
  let chimes = null;

  async function fetchBells() {
    try {
      chimes = await ac.decodeAudioData(
        await (await fetch(fresh('sounds/bells.mp3'))).arrayBuffer(),
      );
    } catch (x) {
      console.warn('No bells', x);
    }
  }

  function bells(at) {
    if (!e) {
      return;
    }

    const t = ac.currentTime;
    if (!at) {
      if (peal) {
        peal.g.gain.setTargetAtTime(0, t, 0.15);
        peal.s.stop(t + 1);
        peal = null;
      }

      return;
    }

    if (!peal) {
      if (!chimes) {
        return;
      }

      const s = ac.createBufferSource();
      const g = ac.createGain();
      const f = ac.createBiquadFilter();
      const pan = ac.createStereoPanner();
      const wet = ac.createGain();
      s.buffer = chimes;
      g.gain.value = 0;
      f.type = 'lowpass';
      wet.gain.value = 0.3;
      s.connect(g).connect(f).connect(pan).connect(e.out);
      f.connect(wet).connect(e.echo);
      s.start(t);
      peal = { s, g, f, pan };
    }

    const dx = at.x - ear.x;
    const dz = at.z - ear.z;
    const d = Math.hypot(dx, dz);
    peal.g.gain.setTargetAtTime(0.5 / (1 + (d / 45) ** 1.6), t, 0.12);
    peal.f.frequency.setTargetAtTime(7500 / (1 + d / 70), t, 0.12);
    peal.pan.pan.setTargetAtTime(
      Math.max(-0.6, Math.min(0.6, (dx * Math.cos(ear.a) + dz * Math.sin(ear.a)) / (d + 14))),
      t,
      0.12,
    );
  }

  // The guard's whistle: a high note with a pea rattling in it. The railcar answers with two deep
  // horns.
  function whistle(at) {
    if (!e) {
      return;
    }

    const t = ac.currentTime + 0.02;
    const out = spot(at, 0.34);
    const g = ac.createGain();
    const trill = ac.createOscillator();
    const deep = ac.createGain();
    const sway = ac.createGain();
    const L = 0.85;
    g.connect(out);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.03);
    g.gain.setValueAtTime(0.3, t + L);
    g.gain.linearRampToValueAtTime(0, t + L + 0.07);
    trill.frequency.setValueAtTime(26, t);
    trill.frequency.linearRampToValueAtTime(37, t + 0.2);
    deep.gain.value = 120;
    sway.gain.value = 0.13;
    trill.connect(deep);
    trill.connect(sway).connect(g.gain);
    for (const [f, v] of [
      [2780, 1],
      [3060, 0.5],
      [5560, 0.12],
    ]) {
      const o = ac.createOscillator();
      const a = ac.createGain();
      a.gain.value = v;
      o.frequency.setValueAtTime(f * 0.93, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      deep.connect(o.frequency);
      o.connect(a).connect(g);
      o.start(t);
      o.stop(t + L + 0.1);
    }

    trill.start(t);
    trill.stop(t + L + 0.1);
  }

  function railhorn(at) {
    if (!e) {
      return;
    }

    const t = ac.currentTime + 0.02;
    const out = spot(at, 0.5);
    const low = ac.createBiquadFilter();
    const g = ac.createGain();
    low.type = 'lowpass';
    low.frequency.value = 1500;
    low.connect(g).connect(out);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.05);
    g.gain.setValueAtTime(0.3, t + 0.5);
    g.gain.linearRampToValueAtTime(0, t + 0.68);
    for (const n of [277, 370]) {
      for (const k of [1, 1.004, 0.997]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(n * k * 0.95, t);
        o.frequency.exponentialRampToValueAtTime(n * k, t + 0.09);
        const v = ac.createGain();
        v.gain.value = 0.3;
        o.connect(v).connect(low);
        o.start(t);
        o.stop(t + 0.7);
      }
    }
  }

  // The player's own horn sounds for as long as the button is held, from under the hood.
  let own = null;

  function hoot(kind) {
    if (!e || !kind) {
      if (own) {
        own(Math.max(ac.currentTime + 0.005, own.from + 0.09));
        own = null;
      }

      return;
    }

    if (own || !horns) {
      return;
    }

    const t = ac.currentTime + 0.005;
    const g = ac.createGain();
    const low = ac.createBiquadFilter();
    const wet = ac.createGain();
    g.gain.value = (HORN[kind] || HORN.city65) * 0.9;
    low.type = 'lowpass';
    low.frequency.value = 5200;
    wet.gain.value = 0.3;
    low.connect(g);
    g.connect(e.out);
    g.connect(wet).connect(e.echo);
    own = press(kind === 'truck64' ? 'scooter' : HORN[kind] ? kind : 'city65', low, t);
    own.from = t;
  }

  // What people call out, in the language of the place: "drivers" shout from their cars, "people"
  // on foot only mutter. Each file is many short recordings in a row, sounds/<language>-<who>. See
  // sounds/SOURCES.md.
  const LOUD = { drivers: 0.42, people: 0.26 };
  let tongue = '';

  function say(mood, sex, at) {
    const set = words?.[at.on];
    if (!e || !set || ac.currentTime - spoke < 0.9) {
      return;
    }

    const all = set.list.filter((w) => w.mood.includes(mood));
    const fit = all.filter((w) => w.sex === sex);
    const free = fit.length ? fit : all;
    const pick = free.filter((w) => !set.past.includes(w.word));
    const from = pick.length ? pick : free;
    if (!from.length) {
      return;
    }

    const w = from[Math.floor(Math.random() * from.length)];
    const s = ac.createBufferSource();
    set.past = [w.word, ...set.past].slice(0, 3);
    spoke = ac.currentTime;
    s.buffer = set.sound;
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    s.connect(spot(at, LOUD[at.on] * (at.soft || 1)));
    s.start(0, w.at, w.long);
  }

  // A word called by one, or by a crowd: every recording of it at once, each a little late and in a
  // voice of its own.
  function chant(at, sex) {
    const set = words?.people;
    if (!e || !set) {
      return;
    }

    const all = set.list.filter((w) => w.word === at.word && w.mood.includes('chant'));
    if (!all.length) {
      return;
    }

    const one = all.filter((w) => w.sex === sex);
    const list = at.many ? [...all, ...all, ...all] : (one.length ? one : all).slice(0, 1);
    const out = spot(at, at.many ? 0.5 / Math.sqrt(list.length) : 0.2);
    spoke = Math.max(spoke, ac.currentTime - 0.2);
    list.forEach((w, i) => {
      const s = ac.createBufferSource();
      s.buffer = set.sound;
      s.playbackRate.value = at.many ? 0.9 + (((i * 7) % list.length) / list.length) * 0.17 : 0.97;
      s.connect(out);
      s.start(ac.currentTime + (at.many ? Math.random() * 0.11 : 0), w.at, w.long);
    });
  }

  async function learn(language) {
    if (!ac || !language || language === tongue) {
      return;
    }

    tongue = language;
    const all = {};
    await Promise.all(
      Object.keys(LOUD).map(async (who) => {
        try {
          const file = `sounds/${language}-${who}`;
          const list = await (await fetch(fresh(file + '.json'))).json();
          const sound = await ac.decodeAudioData(
            await (await fetch(fresh(file + '.mp3'))).arrayBuffer(),
          );
          all[who] = { list, sound, past: [] };
        } catch (x) {
          console.warn('No voices:', x);
        }
      }),
    );
    if (tongue === language) {
      words = all;
    }
  }

  function quiet() {
    hoot();
    train();
    bells();
    motor?.hush();
    if (e) {
      for (const g of [e.eng.gain, e.squeal.g.gain, e.road.g.gain]) {
        set(g, 0);
      }
    }
  }

  window.Sound = {
    train,
    bells,
    whistle,
    railhorn,
    start,
    update,
    knock,
    bump,
    splash,
    horn,
    hoot,
    clink,
    relay,
    say,
    chant,
    learn,
    listen,
    quiet,
    set on(v) {
      on = v;
      if (e) {
        e.out.gain.value = v ? 1 : 0;
      }
    },
  };
})();
