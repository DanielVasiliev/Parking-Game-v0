// Life at the windows. Now and then a woman near the player's way opens a window and takes in the
// washing or waters her flowers, or she opens or closes the shutters. The class Sills decides who,
// where and when, without graphics; "view" draws it. A place is a window from facade.js: { kind, x,
// z, y, n, w, h, ... }, y is the height of its sill.
const FIRST = [16, 10];
const NEXT = [30, 30];
const PIECE = 1.8;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const mix = (a, b, t) => a + (b - a) * t;
const span = (t, a, b) => ease((t - a) / (b - a)); // 0 before a, 1 after b, smooth between
const length = (w) =>
  w.kind === 'wash'
    ? 2.2 + PIECE * (w.pieces || 3) + 2
    : w.kind === 'water'
      ? 10.4
      : w.kind === 'open'
        ? 8.6
        : 5.4;

class Sills {
  // wet: rain or snow, dark: night. Then nobody waters flowers or hangs out washing, but shutters
  // are always opened and closed.
  constructor(city, places, { wet = false, dark = false, seed = 60271 } = {}) {
    let luck = seed;
    const dice = (this.dice = () => (luck = (luck * 16807) % 2147483647) / 2147483647);
    this.city = city;
    this.now = null;
    this.seen = 0;
    this.done = new Set();
    this.wait = FIRST[0] + dice() * FIRST[1];
    this.places = places.filter((w) =>
      w.kind === 'open' || w.kind === 'close' ? !(dark && w.kind === 'open') : !wet && !dark,
    );
  }

  clear(a, b) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.ceil(l / 0.6);
    for (let i = 1; i < n; i++) {
      if (this.city.inside(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) {
        return false;
      }
    }

    return true;
  }

  // How good a window is to look at from where the player will be: 0 is not at all.
  worth(w, c) {
    if (this.done.has(w)) {
      return 0;
    }

    const x = w.x + w.n[0] * 0.7;
    const z = w.z + w.n[1] * 0.7;
    const dx = x - c.position[0];
    const dz = z - c.position[2];
    const d = Math.hypot(dx, dz);
    if (d < 13 || d > 44) {
      return 0;
    }

    const ahead = (dx * Math.sin(c.heading) - dz * Math.cos(c.heading)) / d;
    const faces = -(dx * w.n[0] + dz * w.n[1]) / d;
    return ahead < 0.75 || faces < 0.12 || !this.clear([c.position[0], c.position[2]], [x, z])
      ? 0
      : (1.3 - Math.abs(d - 26) / 26) * (0.4 + faces);
  }

  start(c) {
    const list = this.places.map((w) => [w, this.worth(w, c)]).filter((q) => q[1] > 0);
    if (!list.length) {
      return false;
    }

    const kinds = [...new Set(list.map((q) => q[0].kind))].sort();
    const fresh = kinds.filter((k) => k !== this.last);
    const kind = (fresh.length ? fresh : kinds)[
      Math.floor(this.dice() * (fresh.length || kinds.length))
    ];
    // not the same thing twice in a row if there is another
    const own = list.filter((q) => q[0].kind === kind);
    let r = this.dice() * own.reduce((s, q) => s + q[1], 0);
    const w = own.find((q) => (r -= q[1]) <= 0)?.[0] || own[0][0];
    this.last = kind;
    this.done.add(w);
    this.seen++;
    this.now = { w, t: 0, long: length(w), look: Math.floor(this.dice() * 997) };
    return true;
  }

  step(dt, c) {
    if (this.now) {
      this.now.t += dt;
      if (this.now.t >= this.now.long) {
        this.now = null;
        this.wait = NEXT[0] + this.dice() * NEXT[1];
      }

      return;
    }

    if ((this.wait -= dt) <= 0 && !this.start(c)) {
      this.wait = 0.6;
    }
  }
}

// How far everything is at time t: the two window leaves (0 shut, 1 open), her place (0 back in
// the room, 1 at the sill), how far she leans out, and the shutters (0 shut, 1 folded back).
function acts(kind, t, long) {
  if (kind === 'wash' || kind === 'water') {
    return {
      pane: span(t, 0, 1.1) * (1 - span(t, long - 1.1, long)),
      at: span(t, 0.7, 1.8) * (1 - span(t, long - 2, long - 0.9)),
      lean:
        kind === 'water'
          ? 0.3 * span(t, 1.6, 2.3) * (1 - span(t, long - 2.5, long - 1.8))
          : span(t, 1.7, 2.3) * (1 - span(t, long - 2.4, long - 1.8)),
      leaf: 1,
    };
  }

  if (kind === 'open') {
    return {
      pane: 1 - span(t, long - 1.1, long),
      at: span(t, 0.9, 1.9) * (1 - span(t, long - 2, long - 0.9)),
      lean: 0.55 * span(t, 2.1, 3) * (1 - span(t, long - 2.8, long - 2)),
      leaf: span(t, 0.2, 2),
    };
  }

  return {
    pane: span(t, 0, 1),
    at: span(t, 0.6, 1.5) * (1 - span(t, 3.1, 4.2)),
    lean: 0.8 * span(t, 1.4, 2.1) * (1 - span(t, 2.7, 3.7)),
    leaf: 1 - span(t, 2.5, 4.6),
  };
}

export { Sills, acts, length, PIECE, clamp, mix, span };
