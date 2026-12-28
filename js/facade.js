// House fronts: walls with real openings, windows and doors set back into them, slatted shutters on
// hinges, stone frames, iron grilles, eaves with round tiles, gutters, pipes, lanterns and climbing
// plants. Positions on a front are (s, v, o): metres along the wall, up from the foot of the house,
// and out towards the street.
(function () {
  'use strict';
  const T = THREE;
  const CELL = 36;

  class Skin {
    // quads with colour, texture coordinates and a soft shade by height
    constructor() {
      this.p = [];
      this.n = [];
      this.c = [];
      this.t = [];
      this.i = [];
      this.s = [];
      this.w = [];
    }

    // Dark where a wall meets the street and under the eaves. foot and top are set by house().
    dim(y) {
      if (this.foot === undefined) {
        return [1, 0];
      }

      const v = y - this.foot;
      const soft = (t) => {
        t = Math.min(1, Math.max(0, t));
        return t * t * (3 - 2 * t);
      };

      return [
        (0.5 + 0.5 * soft(v / 1.5)) * (0.45 + 0.55 * soft((this.top - v) / 1.3)),
        Math.max(0, v),
      ];
    }

    guess(c) {
      if (c !== this.lately || c.r !== this.red) {
        this.lately = c;
        this.red = c.r;
        this.kind = Surface.guess(c) || 3;
      }

      return this.kind;
    } // most faces have the colour of the one before

    // n is one normal for the face, or four for a round shape.
    quad(a, b, c, d, n, col, uv = [0, 0, 1, 1]) {
      const o = this.p.length / 3;
      const w = this.wear ?? col.what ?? this.guess(col);
      const many = Array.isArray(n[0]);
      this.w.push(w, w, w, w);
      for (let i = 0; i < 4; i++) {
        const q = i === 0 ? a : i === 1 ? b : i === 2 ? c : d;
        const m = many ? n[i] : n;
        const s = this.dim(q[1]);
        this.p.push(q[0], q[1], q[2]);
        this.n.push(m[0], m[1], m[2]);
        this.c.push(col.r, col.g, col.b);
        this.s.push(s[0], s[1]);
      }

      this.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }

    // A flat shape with any number of corners.
    fan(pts, n, col, uv) {
      const o = this.p.length / 3;
      const w = this.wear ?? col.what ?? this.guess(col);
      pts.forEach((q, i) => {
        const s = this.dim(q[1]);
        this.w.push(w);
        this.p.push(...q);
        this.n.push(...n);
        this.c.push(col.r, col.g, col.b);
        this.s.push(s[0], s[1]);
        this.t.push(...uv[i]);
        if (i > 1) {
          this.i.push(o, o + i - 1, o + i);
        }
      });
    }

    mesh(mat, shadow = true) {
      const g = new T.BufferGeometry();
      const half = (a) => {
        const o = new Uint16Array(a.length);
        for (let i = 0; i < o.length; i++) {
          o[i] = T.DataUtils.toHalfFloat(a[i]);
        }

        return o;
      };

      const small = new Int8Array(this.n.length);
      for (let i = 0; i < small.length; i++) {
        small[i] = Math.round(this.n[i] * 127);
        // a whole town of this is a lot of memory, so only places and texture coordinates are kept
        // in full
      }

      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.BufferAttribute(small, 3, true));
      g.setAttribute('color', new T.Float16BufferAttribute(half(this.c), 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.t, 2));
      g.setAttribute('shade', new T.Float16BufferAttribute(half(this.s), 2));
      if (this.w.length * 3 === this.p.length) {
        g.setAttribute('stuff', new T.Uint8BufferAttribute(this.w, 1));
      }

      g.setIndex(this.i);
      const m = (this.made = new T.Mesh(g, mat));
      m.castShadow = m.receiveShadow = shadow;
      return m;
    }
  }

  const PLASTER = [
    '#c79a62',
    '#bf8450',
    '#b5745c',
    '#c6ab82',
    '#d6c8a6',
    '#bb8a6c',
    '#ceb47e',
    '#b7a082',
    '#ab9780',
    '#cbb092',
    '#c08e74',
    '#d2b98c',
  ];
  const SHUTTER = ['#4d3427', '#5d4030', '#42302a', '#66503c', '#4a5746', '#3e4a42', '#6b5a48'];
  const DOOR = ['#4a3222', '#38473c', '#573828', '#2f3b44', '#3d2c22', '#5b4632'];
  const mixed = (what, c) => {
    c.what = Surface.WHAT[what];
    return c;
  };

  // k: { city, rnd, dark, snow, lit, shops, leaves }. Returns house(edge, from, to, shops) and
  // meshes(materials).
  function builder(k) {
    const { city, dark, lit, shops, leaves, doors, wash, sills } = k;
    const cells = new Map();
    const ins = Fronts.doors(city);
    const cellAt = (x, z) => {
      const id = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
      if (!cells.has(id)) {
        cells.set(id, {
          wall: new Skin(),
          roof: new Skin(),
          trim: new Skin(),
          pane: new Skin(),
          glow: new Skin(),
        });
      }

      return cells.get(id);
    };

    // Each house has its own chance, so a change in one never moves the rest of the street. Every
    // part of it ("turn") starts with fresh dice, so a lamp that is on at night never moves a door.
    const chances = (e, s0) => {
      const seed = Fronts.seed(e, s0);
      const start = (s) => {
        const r = city.random(s);
        r();
        r();
        r();
        return r;
      };

      let dice = start(seed);
      const rnd = () => dice();
      const turn = (n) => {
        dice = start(((seed * 31 + n * 7919) % 2147483000) + 1);
      };

      const pick = (a) => a[Math.floor(rnd() * a.length)];
      const col = (h, v = 0) =>
        new T.Color(h).offsetHSL((rnd() - 0.5) * 0.014, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * v);
      return { seed, rnd, pick, col, turn };
    };

    // What can be told from far away: how high it is, how many floors, what colour.
    function who([e, s0, s1, own = []], c = chances(e, s0)) {
      const { rnd, pick, col } = c;
      const mid = (s0 + s1) / 2;
      const mx = e.a[0] + e.u[0] * mid;
      const mz = e.a[1] + e.u[1] * mid;
      const y0 = city.ground(mx + e.n[0] * 0.3, mz + e.n[1] * 0.3);
      const K = Fronts.style(city, e, s0, s1, own);
      const base = Math.max(
        K.hut ? 2.35 + rnd() * 0.75 : 3.45 + rnd() * 0.35,
        own.some((o) => o.kind === 'court') ? 3.75 : K.hut && own.length ? 3.3 : 0,
      );
      const site = own.some((o) => o.kind === 'site');
      const tall = K.high + rnd() * 0.3;
      const chance = rnd();
      const floors = K.hut ? 0 : chance < K.tall[0] ? 1 : chance < K.tall[1] ? 2 : 3;
      const hu = rnd() * 5;
      const hv = rnd() * 5;
      const shade = col(pick(K.plaster || PLASTER), 0.06);
      return {
        seed: c.seed,
        lot: Fronts.means(city, e, s0, s1).lot,
        y0,
        base,
        site,
        K,
        tall,
        floors,
        hu,
        hv,
        shade,
        H: base + floors * tall + 0.35,
      };
    }

    function house(e, s0, s1, own = [], lamp = false, plan = {}) {
      const c = chances(e, s0);
      const { rnd, pick, col, turn } = c;
      const me = who([e, s0, s1, own], c);
      let kin = plan.like;
      while (kin?.[5].like) {
        kin = kin[5].like;
      }

      if (kin) {
        const k = who(kin);
        const up = k.y0 - me.y0;
        Object.assign(me, {
          K: k.K,
          tall: k.tall,
          floors: k.floors,
          shade: k.shade,
          base: k.base + up,
          H: k.H + up,
          seed: k.seed,
        });
      }

      const { y0, base, site, K, tall, floors, hu, hv, shade, H } = me;
      const look = city.random(me.seed + 3);
      const tone = (c, m) => {
        const d = c.clone().multiplyScalar(m);
        d.what = c.what;
        return d;
      };

      const w = s1 - s0;
      const mid = (s0 + s1) / 2;
      const gp = (s) => [e.a[0] + e.u[0] * s, e.a[1] + e.u[1] * s];
      const gy = (s) => {
        const [x, z] = gp(s);
        return city.ground(x + e.n[0] * 0.3, z + e.n[1] * 0.3);
      };

      const [mx, mz] = gp(mid);
      const { wall, roof, trim, pane, glow } = cellAt(mx, mz);
      const low = Math.min(gy(s0), gy(s1)) - y0 - 0.4;
      for (const sk of [wall, trim, pane]) {
        sk.foot = y0;
        sk.top = H;
      }

      const hut = K.hut;
      wall.wear =
        100 +
        Math.round(
          100 *
            (hut
              ? 0.95
              : Math.min(
                  1,
                  Math.max(0, 0.5 - 0.5 * K.rich + 0.5 * K.poor + (look() - 0.5) * 0.24),
                )),
        );
      const left = Math.sign(e.u[0] * e.n[1] - e.u[1] * e.n[0]) < 0;
      const at = (s, v, o) => {
        const [x, z] = gp(s);
        return [x + e.n[0] * o, y0 + v, z + e.n[1] * o];
      };

      const N = [e.n[0], 0, e.n[1]];
      const U = [e.u[0], 0, e.u[1]];
      const neg = (a) => a.map((q) => -q);
      const dirn = (s, v, o) => {
        const l = Math.hypot(s, v, o) || 1;
        return [(U[0] * s + N[0] * o) / l, v / l, (U[2] * s + N[2] * o) / l];
      };

      const face = (sk, a, b, c, d, n, q, uv) =>
        left
          ? sk.quad(
              b,
              a,
              d,
              c,
              Array.isArray(n[0]) ? [n[1], n[0], n[3], n[2]] : n,
              q,
              uv && [uv[2], uv[1], uv[0], uv[3]],
            )
          : sk.quad(a, b, c, d, n, q, uv);
      const map = (a, b, v0, v1) => [
        (a + e.a[0]) / 6 + hu,
        v0 / 6 + hv,
        (b + e.a[0]) / 6 + hu,
        v1 / 6 + hv,
      ];
      const front = (sk, a, b, v0, v1, o, q, uv) =>
        face(
          sk,
          at(a, v0, o),
          at(b, v0, o),
          at(b, v1, o),
          at(a, v1, o),
          N,
          q,
          uv || map(a, b, v0, v1),
        );
      // sides: which faces to draw, l r t b f
      const box = (a, b, v0, v1, o0, o1, q, sk = trim, sides = 'lrtbf') => {
        if (sides.includes('f')) {
          front(sk, a, b, v0, v1, o1, q);
        }

        if (sides.includes('t')) {
          face(sk, at(a, v1, o1), at(b, v1, o1), at(b, v1, o0), at(a, v1, o0), [0, 1, 0], q);
        }

        if (sides.includes('b')) {
          face(sk, at(a, v0, o0), at(b, v0, o0), at(b, v0, o1), at(a, v0, o1), [0, -1, 0], q);
        }

        if (sides.includes('r')) {
          face(sk, at(b, v0, o1), at(b, v0, o0), at(b, v1, o0), at(b, v1, o1), U, q);
        }

        if (sides.includes('l')) {
          face(sk, at(a, v0, o0), at(a, v0, o1), at(a, v1, o1), at(a, v1, o0), neg(U), q);
        }
      };

      // a round bar between two points on the front
      const tube = (p, q, r, c, n = 6, sk = trim) => {
        const d = q.map((v, i) => v - p[i]);
        const l = Math.hypot(...d);
        const z = d.map((v) => v / l);
        const h = Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const cross = (a, b) => [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ];
        let x = cross(h, z);
        const xl = Math.hypot(...x);
        x = x.map((v) => v / xl);
        const y = cross(z, x);
        const ring = (i) => {
          const a = (i / n) * Math.PI * 2;
          return [0, 1, 2].map((j) => x[j] * Math.cos(a) + y[j] * Math.sin(a));
        };

        const put = (o, m) => at(o[0] + m[0] * r, o[1] + m[1] * r, o[2] + m[2] * r);
        for (let i = 0; i < n; i++) {
          const a = ring(i);
          const b = ring(i + 1);
          face(
            sk,
            put(p, a),
            put(p, b),
            put(q, b),
            put(q, a),
            [dirn(...a), dirn(...b), dirn(...b), dirn(...a)],
            c,
          );
        }
      };

      const knob = (s, v, o, r, q) => {
        for (let i = 0; i < 8; i++) {
          for (const [r0, o0, r1, o1] of [
            [1, 0, 0.72, 0.7],
            [0.72, 0.7, 0, 1],
          ]) {
            const a = (i / 8) * 6.283;
            const b = ((i + 1) / 8) * 6.283;
            const P = (a, k, z) => at(s + Math.cos(a) * r * k, v + Math.sin(a) * r * k, o + z * r);
            const n = (a, k, z) => dirn(Math.cos(a) * k, Math.sin(a) * k, z);
            face(
              trim,
              P(b, r0, o0),
              P(a, r0, o0),
              P(a, r1, o1),
              P(b, r1, o1),
              [n(b, r0, o0), n(a, r0, o0), n(a, r1, o1 + 0.01), n(b, r1, o1 + 0.01)],
              q,
            );
          }
        }
      };

      // A house number: a small marble plate with the figures cut in and painted dark.
      const FIG = {
        0: [[0, 0, 1, 0, 1, 2, 0, 2, 0, 0]],
        1: [[0.2, 1.6, 0.6, 2, 0.6, 0]],
        2: [[0, 1.6, 0.3, 2, 0.8, 2, 1, 1.6, 1, 1.2, 0, 0, 1, 0]],
        3: [[0, 2, 1, 2, 0.45, 1.2, 0.9, 1, 1, 0.5, 0.7, 0, 0, 0.1]],
        4: [[0.75, 0, 0.75, 2, 0, 0.6, 1, 0.6]],
        5: [[1, 2, 0.1, 2, 0, 1.1, 0.7, 1.2, 1, 0.7, 0.8, 0.1, 0, 0]],
        6: [[0.9, 2, 0.2, 1.2, 0, 0.5, 0.3, 0, 0.8, 0, 1, 0.5, 0.8, 1, 0.1, 0.8]],
        7: [[0, 2, 1, 2, 0.4, 0]],
        8: [
          [
            0.5, 1.1, 0.1, 1.5, 0.3, 2, 0.7, 2, 0.9, 1.5, 0.5, 1.1, 0, 0.6, 0.2, 0, 0.8, 0, 1, 0.6,
            0.5, 1.1,
          ],
        ],
        9: [[0.1, 0, 0.8, 0.8, 1, 1.5, 0.7, 2, 0.2, 2, 0, 1.5, 0.2, 1, 0.9, 1.2]],
      };
      const number = (s, v, text) => {
        const ink = new T.Color('#2b2a2c');
        const W = 0.085 + text.length * 0.05;
        ink.what = 0;
        box(
          s - W / 2,
          s + W / 2,
          v - 0.075,
          v + 0.075,
          0,
          0.016,
          mixed('stone', new T.Color('#d9d2c2')),
        );
        [...text].forEach((f, i) => {
          const way = left ? -1 : 1;
          const x = s + way * ((i - (text.length - 1) / 2) * 0.055 - 0.017);
          for (const L of FIG[f]) {
            for (let k = 2; k < L.length; k += 2) {
              const a = [x + way * L[k - 2] * 0.034, v - 0.04 + L[k - 1] * 0.04];
              const b = [x + way * L[k] * 0.034, v - 0.04 + L[k + 1] * 0.04];
              const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              const u = (-(b[1] - a[1]) / d) * 0.0048;
              const w = ((b[0] - a[0]) / d) * 0.0048;
              face(
                trim,
                at(a[0] - u, a[1] - w, 0.0172),
                at(b[0] - u, b[1] - w, 0.0172),
                at(b[0] + u, b[1] + w, 0.0172),
                at(a[0] + u, a[1] + w, 0.0172),
                N,
                ink,
              );
              face(
                trim,
                at(b[0] - u, b[1] - w, 0.0172),
                at(a[0] - u, a[1] - w, 0.0172),
                at(a[0] + u, a[1] + w, 0.0172),
                at(b[0] + u, b[1] + w, 0.0172),
                N,
                ink,
              );
            }
          }
        });
      };

      // ---------- what this house is made of
      const plinth = tone(shade, 0.74);
      const stone = mixed('stone', col(pick(['#cdc1a8', '#c5b79c', '#d3cab6']), 0.05));
      const grey = mixed('stone', col('#a79c88', 0.05));
      const iron = mixed('metal', new T.Color('#2a2826'));
      const wood = mixed('louver', col(pick(K.shutter || SHUTTER), 0.04));
      const frame = mixed('wood', col(pick(['#d9d0bc', '#cfc4ac', '#6a4c36', '#8a7a62']), 0.05));
      const banded = rnd() < K.banded;
      const framed = rnd() < K.framed;
      const bare = rnd() < K.bare;
      const blocks = rnd() < 0.3;
      const holes = [];
      const yards = [];
      for (const o of own) {
        if (o.kind === 'site') {
          continue;
        } else if (o.kind === 'court') {
          const g =
            Math.max(
              ...[-1, 0, 1].flatMap((i) =>
                [0.2, -0.4, -1.2, -2].map((q) => {
                  const [x, z] = gp(o.s + i * Court.HALF);
                  return city.smooth(x + e.n[0] * q, z + e.n[1] * q);
                }),
              ),
            ) -
            y0 +
            0.02;
          yards.push([o, g]);
          holes.push({
            a: o.s - Court.HALF,
            b: o.s + Court.HALF,
            v0: g - 0.35,
            v1: g + Court.HIGH,
          });
        } else {
          const y = Math.max(gy(o.a), gy(o.b)) + 0.05;
          Object.assign(o, { low: y - y0, high: y - y0 + Shops.HIGH });
          const [x, z] = gp(o.s);
          shops.push({ kind: o.kind, w: o.w, p: [x, y, z], n: e.n });
          lit.push({
            p: [x + e.n[0] * 1.1, y + 1.9, z + e.n[1] * 1.1],
            wall: at(o.s, 2, 0.02),
            n: N,
            shop: true,
          });
          holes.push({ a: o.a, b: o.b, v0: o.low, v1: o.high, shop: true });
        }
      }

      // Sheets and boards that run up and down: cut into widths, each with its own shade.
      const clad = (a, b, v0, v1, o, q, wide = 0.82, sk = trim) => {
        for (let i = Math.floor(a / wide); i * wide < b; i++) {
          const x = Math.max(a, i * wide);
          const X = Math.min(b, (i + 1) * wide);
          const t = Math.sin(i * 91.7 + me.seed) * 43.7;
          const k = tone(q, 0.78 + 0.4 * (t - Math.floor(t)));
          if (X - x > 0.004) {
            face(sk, at(X, v0, o), at(X, v1, o), at(x, v1, o), at(x, v0, o), N, k, [
              0,
              0,
              1,
              (X - x) / 0.82,
            ]);
          }
        }
      };

      const SHEET = ['#8a8478', '#7d6a58', '#8b6a50', '#767872', '#94897a'];
      const skins = hut
        ? [null, null, 'boards', 'sheet', null, 'sheet'][Math.floor((me.lot * 7 + look() * 3) % 6)]
        : null;
      const coat =
        skins &&
        (skins === 'boards'
          ? mixed(
              'boards',
              col(['#8a7a64', '#5f5344', '#94826a', '#6e6a5e'][Math.floor(look() * 4)], 0.05),
            )
          : mixed('ribs', col(SHEET[Math.floor(look() * 5)], 0.05)));
      // The sides and floor of an opening in the wall, down to depth d.
      const reveal = (h, d, sk = wall, q = tone(shade, 0.86)) => {
        face(
          sk,
          at(h.a, h.v0, 0),
          at(h.a, h.v0, -d),
          at(h.a, h.v1, -d),
          at(h.a, h.v1, 0),
          U,
          q,
          map(0, d, h.v0, h.v1),
        );
        face(
          sk,
          at(h.b, h.v0, -d),
          at(h.b, h.v0, 0),
          at(h.b, h.v1, 0),
          at(h.b, h.v1, -d),
          neg(U),
          q,
          map(0, d, h.v0, h.v1),
        );
        face(
          sk,
          at(h.a, h.v0, 0),
          at(h.b, h.v0, 0),
          at(h.b, h.v0, -d),
          at(h.a, h.v0, -d),
          [0, 1, 0],
          q,
          map(h.a, h.b, 0, d),
        );
        if (!h.arch) {
          face(
            sk,
            at(h.a, h.v1, -d),
            at(h.b, h.v1, -d),
            at(h.b, h.v1, 0),
            at(h.a, h.v1, 0),
            [0, -1, 0],
            tone(q, 0.7),
            map(h.a, h.b, 0, d),
          );
        }
      };

      // Colour of a pane tells the shader: red = lamp is on, green = kind of curtain, blue = its
      // own chance.
      const glass = (a, b, v0, v1, o, on, curtain) =>
        front(pane, a, b, v0, v1, o, new T.Color(on ? 1 : 0, curtain, rnd()), [0, 0, 1, 1]);
      // ---------- windows A shutter on a hinge at s: "way" is the direction from the hinge to its
      // free edge when closed, "open" the angle.
      const shutter = (s, way, sw, v0, v1, open) => {
        const c = Math.cos(open);
        const n = Math.sin(open);
        const th = 0.035;
        const rest = -0.045 + ((framed ? 0.1 : 0.062) * (1 - c)) / 2 + (th * (1 - c)) / 2;
        // x along the leaf, o through its thickness
        const P = (x, o) => [s + way * (x * c - o * n), rest + x * n + o * c];
        const q = [P(0, 0), P(sw, 0), P(sw, th), P(0, th)];
        const put = (i, v) => at(q[i][0], v, q[i][1]);
        const nf = dirn(-way * n, 0, c);
        const ns = dirn(way * c, 0, n);
        const back = neg(nf);
        const uv = [0, 0, 1, 1];
        const edge = tone(wood, 0.8);
        edge.what = Surface.WHAT.wood;
        const side = (i, j, m, k2) => {
          const A = put(i, v0);
          const B = put(j, v0);
          const C = put(j, v1);
          const E = put(i, v1);
          const f = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
          const g = [E[0] - A[0], E[1] - A[1], E[2] - A[2]];
          const cx = [
            f[1] * g[2] - f[2] * g[1],
            f[2] * g[0] - f[0] * g[2],
            f[0] * g[1] - f[1] * g[0],
          ];
          if (cx[0] * m[0] + cx[1] * m[1] + cx[2] * m[2] > 0) {
            trim.quad(A, B, C, E, m, k2, uv);
          } else {
            trim.quad(B, A, E, C, m, k2, [1, 0, 0, 1]);
          }
        };

        side(3, 2, nf, wood);
        side(0, 1, back, wood);
        side(1, 2, ns, edge);
        {
          const A = put(0, v1);
          const B = put(1, v1);
          const C = put(2, v1);
          const E = put(3, v1);
          (B[2] - A[2]) * (E[0] - A[0]) - (B[0] - A[0]) * (E[2] - A[2]) > 0
            ? trim.quad(A, B, C, E, [0, 1, 0], edge)
            : trim.quad(B, A, E, C, [0, 1, 0], edge);
        }

        for (const v of [v0 + 0.16, v1 - 0.2]) {
          box(s - 0.03, s + 0.03, v, v + 0.035, 0, 0.03, iron, trim, 'tf');
        }
      };

      const casement = (h, d, on, curtain, bars) => {
        // wooden frame, middle post and glazing bars around the glass
        const o = -d + 0.035;
        const f = 0.05;
        glass(h.a, h.b, h.v0, h.v1, -d, on, curtain);
        box(h.a, h.a + f, h.v0, h.v1, -d, o, frame, trim, 'rf');
        box(h.b - f, h.b, h.v0, h.v1, -d, o, frame, trim, 'lf');
        box(h.a, h.b, h.v0, h.v0 + f + 0.02, -d, o, frame, trim, 'tf');
        box(h.a, h.b, h.v1 - f, h.v1, -d, o, frame, trim, 'bf');
        const c = (h.a + h.b) / 2;
        box(c - 0.04, c + 0.04, h.v0, h.v1, -d, o + 0.012, frame, trim, 'lrf');
        for (let i = 1; i < bars; i++) {
          const v = h.v0 + ((h.v1 - h.v0) * i) / bars;
          box(h.a, h.b, v - 0.014, v + 0.014, -d, o - 0.008, frame, trim, 'tbf');
        }
      };

      const surround = (h, sw, out, sill = true) => {
        box(h.a - sw, h.a, h.v0, h.v1, 0, out, stone);
        box(h.b, h.b + sw, h.v0, h.v1, 0, out, stone);
        box(h.a - sw, h.b + sw, h.v1, h.v1 + sw, 0, out, stone);
        if (sill) {
          box(h.a - sw - 0.04, h.b + sw + 0.04, h.v0 - 0.09, h.v0, 0, 0.13, stone);
        }
      };

      const flowers = (h) => {
        const y = h.v0 + 0.02;
        box(
          h.a + 0.02,
          h.b - 0.02,
          y - 0.02,
          y + 0.16,
          0.0,
          0.2,
          mixed('stone', col('#a5603f', 0.05)),
        );
        for (let i = 0; i < 7; i++) {
          const p = at(
            h.a + ((h.b - h.a) * (i + 0.5)) / 7,
            y + 0.22 + rnd() * 0.05,
            0.12 + rnd() * 0.06,
          );
          leaves.add(
            p[0],
            p[1],
            p[2],
            0.11 + rnd() * 0.05,
            pick(['#5a7f48', '#6b8f55', '#4e713f']),
            'small',
            3,
          );
        }

        const f = pick(['#c43d44', '#d9727c', '#e9ddd2', '#c7484a']);
        if (rnd() < 0.8) {
          for (let i = 0; i < 6; i++) {
            const p = at(
              h.a + ((h.b - h.a) * (i + 0.3 + rnd() * 0.4)) / 6,
              y + 0.26 + rnd() * 0.12,
              0.16 + rnd() * 0.07,
            );
            leaves.add(p[0], p[1], p[2], 0.055 + rnd() * 0.03, f, 'bloom', 2);
          }
        }

        if (rnd() < 0.5) {
          for (let i = 0; i < 5; i++) {
            const p = at(h.a + ((h.b - h.a) * (i + 0.5)) / 5, y + 0.02 - rnd() * 0.22, 0.23);
            leaves.add(p[0], p[1], p[2], 0.09, '#5f8450', 'small', 2, new T.Vector3(...N));
          }
        }
      };

      const { cols, step, ways } = Fronts.entrances(city, [e, s0, s1, own]);
      const ww = 0.88 + rnd() * 0.14;
      const hood = framed && rnd() < K.hood;
      const two = rnd() < 0.5 ? 3 : 4;
      const still = rnd() < 0.3;
      for (let f = 0; f < floors; f++) {
        const last = f === floors - 1 && floors > 1 && rnd() < 0.55;
        const hh = last ? 1.05 : 1.5 + (f === 0 ? 0.1 : 0);
        const v = base + f * tall + (last ? 0.95 : 0.72);
        if (banded) {
          const b = base + f * tall;
          box(s0, s1, b - 0.07, b + 0.05, 0, 0.055, stone, trim, 'tbf');
          if (rnd() < 0.5) {
            box(s0, s1, v - 0.13, v - 0.07, 0, 0.035, stone, trim, 'tbf');
          }
        }

        for (let i = 0; i < cols; i++) {
          turn(1 + f * 20 + i);
          if (w < Fronts.NARROW) {
            continue;
          }

          const c = s0 + step * (i + 0.5);
          const h = { a: c - ww / 2, b: c + ww / 2, v0: v, v1: v + hh };
          const on = rnd() < (dark ? 0.36 : 0.05);
          const shut = !on && rnd() < 0.27;
          holes.push(h);
          const balcony =
            !shut &&
            !bare &&
            f === 0 &&
            floors > 1 &&
            w > 5 &&
            i === Math.floor(cols / 2) &&
            rnd() < 0.16 + 0.2 * K.rich;
          const rail = !balcony && !shut && !last && !bare && rnd() < K.rail;
          const long = balcony || rail;
          const barred = !long && !site && f === 0 && (bare || rnd() < K.bars);
          if (long) {
            h.v0 = base + f * tall + 0.12;
          }

          reveal(h, 0.2, wall, tone(shade, 0.92));
          const mark = [trim, pane].map((skin) => ({ skin, part: [skin.i.length] }));
          if (shut) {
            front(trim, h.a, h.b, h.v0, h.v1, -0.1, new T.Color('#0c0a08'));
          } else {
            casement(h, 0.19, on, rnd(), long ? two + 1 : two);
          }

          for (const b of mark) {
            b.part[1] = b.skin.i.length;
          }

          if (framed) {
            surround(h, 0.12, 0.035, !balcony);
          } else {
            box(h.a - 0.05, h.b + 0.05, h.v0 - 0.07, h.v0, 0, 0.1, stone);
          }

          if (hood && !last) {
            box(h.a - 0.2, h.b + 0.2, h.v1 + 0.2, h.v1 + 0.27, 0, 0.17, stone);
            box(h.a - 0.15, h.b + 0.15, h.v1 + 0.12, h.v1 + 0.2, 0, 0.1, stone);
          }

          let angles = null;
          let built = null;
          let line = null;
          let kind = shut ? 'open' : 'close';
          const fold = (q) => Math.PI - (rnd() < 0.22 ? 0.5 + rnd() * 1.15 : 0.05 + rnd() * 0.13);
          if (barred) {
            for (let q = 0; q < 7; q++) {
              const x = h.a + 0.06 + (q * (ww - 0.12)) / 6;
              box(x - 0.008, x + 0.008, h.v0 - 0.03, h.v1 + 0.03, 0.05, 0.066, iron, trim, 'lrf');
            }

            for (const q of [0.12, 0.5, 0.88]) {
              const y = h.v0 + (h.v1 - h.v0) * q;
              box(h.a - 0.03, h.b + 0.03, y - 0.012, y + 0.012, 0.035, 0.05, iron, trim, 'tbf');
            }
          }

          if (rail) {
            const a = h.a - 0.1;
            const b = h.b + 0.1;
            const o = 0.17;
            const y = h.v0;
            box(a - 0.03, b + 0.03, y - 0.09, y, 0, 0.2, stone);
            for (let q = 0; q <= 9; q++) {
              const x = a + ((b - a) * q) / 9;
              box(x - 0.007, x + 0.007, y, y + 0.95, o - 0.014, o, iron, trim, 'lrf');
            }

            box(a - 0.01, b + 0.01, y + 0.95, y + 0.98, 0, o + 0.012, iron, trim, 'tflrb');
            box(a, b, y + 0.06, y + 0.08, o - 0.014, o, iron, trim, 'tf');
          }

          if (((barred || bare) && !shut) || (last && rnd() < 0.3 && !shut)) {
            /* small attic windows and those behind bars have none */
          } else {
            const part = [trim.i.length];
            angles = [-1, 1].map((q) => {
              const open = shut ? (still ? 0 : rnd() < 0.3 ? 0.12 + rnd() * 0.3 : 0) : fold(q);
              shutter(
                q < 0 ? h.a + 0.004 : h.b - 0.004,
                -q,
                ww / 2 - 0.006,
                h.v0 + 0.015,
                h.v1 - 0.01,
                open,
              );
              return open;
            });
            part[1] = trim.i.length;
            built = [{ skin: trim, part }];
          }

          if (balcony) {
            const a = h.a - 0.45;
            const b = h.b + 0.45;
            const y = h.v0 - 0.02;
            const o = 0.72;
            box(a, b, y - 0.14, y, 0, o, stone);
            for (const x of [a + 0.12, b - 0.24]) {
              box(x, x + 0.12, y - 0.36, y - 0.14, 0, 0.42, stone);
            }

            for (let x = a + 0.04; x < b; x += 0.115) {
              box(x - 0.007, x + 0.007, y, y + 0.92, o - 0.05, o - 0.036, iron, trim, 'lrf');
            }

            for (const x of [a + 0.03, b - 0.045]) {
              for (let q = 0.1; q < o - 0.05; q += 0.115) {
                box(x, x + 0.014, y, y + 0.92, q, q + 0.014, iron, trim, 'lrf');
              }
            }

            box(a + 0.02, b - 0.02, y + 0.92, y + 0.95, o - 0.06, o - 0.02, iron);
            for (const x of [a + 0.02, b - 0.055]) {
              box(x, x + 0.035, y + 0.92, y + 0.95, 0, o - 0.03, iron);
            }

            box(a + 0.02, b - 0.02, y + 0.08, y + 0.1, o - 0.052, o - 0.032, iron);
            for (let q = 0; q < 14; q++) {
              const p = at(
                a + 0.15 + rnd() * (b - a - 0.3),
                y + 0.12 + rnd() * 0.5,
                o - 0.14 + rnd() * 0.16,
              );
              leaves.add(
                p[0],
                p[1],
                p[2],
                0.12 + rnd() * 0.06,
                pick(['#58794a', '#6b8c56']),
                'small',
                3,
              );
            }
          } else if (!shut && !long && !barred && wash && rnd() < K.wash) {
            const v = h.v0 - 0.2;
            const a = h.a - 0.32;
            const b = h.b + 0.32;
            for (const s of [a, b]) {
              tube([s, v - 0.02, 0], [s, v, 0.56], 0.011, iron, 4);
            }

            wash.push((line = { a: at(a, v, 0.5), b: at(b, v, 0.5), n: e.n }));
            kind = 'wash';
            for (const o of [0.5, 0.3]) {
              tube([a, v, o], [b, v, o], 0.004, mixed('cloth', new T.Color('#cfc8b8')), 3);
            }
          } else if (!shut && !last && !long && !barred && rnd() < K.flowers) {
            flowers(h);
            kind = 'water';
          }

          // Windows where somebody can turn up, see sills.js.
          if (
            sills &&
            f < 2 &&
            !on &&
            !long &&
            !barred &&
            !last &&
            (kind === 'wash' ||
              kind === 'water' ||
              (angles && (shut || angles.every((q) => q > 2.9))))
          ) {
            const p = at(c, h.v0, 0);
            const other = e.u[0] * e.n[1] - e.u[1] * e.n[0] < 0;
            sills.push({
              kind,
              x: p[0],
              y: p[1],
              z: p[2],
              n: e.n,
              w: ww,
              h: hh,
              bars: two,
              framed,
              frame,
              tint: wood,
              angles: angles && (other ? [...angles].reverse() : angles),
              glass: mark.filter((b) => b.part[1] > b.part[0]),
              leaves: built,
              line,
            });
          }
        }
      }

      // ---------- ground floor: arched and plain doors, workshop gates, barred windows
      for (const [i, way] of ways.entries()) {
        if (!way) {
          continue;
        }

        turn(200 + i);
        const { c } = way;
        const g = gy(c) - y0;
        if (hut && way.kind !== 'gate') {
          // knocked together from planks
          const door = way.kind === 'door';
          const dw = door ? 0.48 : 0.34;
          const h = door
            ? { a: c - dw, b: c + dw, v0: g - 0.35, v1: g + 1.92 }
            : { a: c - dw, b: c + dw, v0: g + 1.05, v1: g + 1.68 };
          const q = mixed('wood', col(pick(['#5d6a5e', '#6b5744', '#54616a', '#7a6248']), 0.06));
          holes.push(h);
          reveal(h, 0.1, trim, tone(shade, 0.6));
          if (door) {
            const [x, z] = gp(c + dw / 2);
            doors?.push({
              x,
              z,
              n: e.n,
              u: e.u,
              mid: gp(c + 0.006),
              y: y0 + g + 0.05,
              w: dw,
              h: 1.92,
              arch: false,
              tint: q,
            });
            clad(h.a, h.b, g - 0.35, h.v1, -0.06, q, 0.17);
            for (const v of [0.35, 1.5]) {
              box(
                h.a + 0.04,
                h.b - 0.04,
                g + v,
                g + v + 0.1,
                -0.06,
                -0.035,
                tone(q, 0.8),
                trim,
                'tbf',
              );
            }

            box(h.b - 0.14, h.b - 0.1, g + 0.9, g + 1.02, -0.06, -0.02, iron);
            box(h.a - 0.1, h.b + 0.1, g - 0.4, g + 0.04, -0.1, 0.22, grey);
          } else {
            casement(h, 0.09, rnd() < (dark ? 0.45 : 0), rnd(), 2);
          }

          for (const [a, b, v0, v1] of [
            [h.a - 0.08, h.a, h.v0, h.v1 + 0.08],
            [h.b, h.b + 0.08, h.v0, h.v1 + 0.08],
            [h.a, h.b, h.v1, h.v1 + 0.08],
            ...(door ? [] : [[h.a - 0.08, h.b + 0.08, h.v0 - 0.07, h.v0]]),
          ]) {
            box(a, b, v0, v1, 0, 0.03, tone(wood, 0.9));
          }

          continue;
        }

        if (way.kind === 'door') {
          const { arch } = way;
          const dw = arch ? 0.62 : 0.56;
          const dh = arch ? 1.95 : 2.3;
          const sw = 0.17;
          const h = { a: c - dw, b: c + dw, v0: g - 0.35, v1: g + dh + (arch ? dw : 0), arch };
          const d = 0.24;
          const q = mixed('wood', col(pick(DOOR), 0.04));
          const sg = 14;
          holes.push(h);
          {
            const [x, z] = gp(c + dw / 2);
            if (!site) {
              doors?.push({
                x,
                z,
                n: e.n,
                u: e.u,
                mid: gp(c + 0.006),
                y: y0 + g + 0.05,
                w: dw,
                h: dh,
                arch,
                tint: q,
              });
            }
          }

          reveal({ ...h, v1: arch ? g + dh : h.v1 }, d, trim, tone(stone, 0.8));
          const arc = (R, a) => [c + Math.cos(a) * R, g + dh + Math.sin(a) * R];
          if (arch) {
            for (let k2 = 0; k2 < sg; k2++) {
              const a0 = (Math.PI * k2) / sg;
              const a1 = (Math.PI * (k2 + 1)) / sg;
              const [x0, z0] = arc(dw, a0);
              const [x1, z1] = arc(dw, a1);
              const [X0, Z0] = arc(dw + sw, a0);
              const [X1, Z1] = arc(dw + sw, a1);
              const blk = tone(stone, blocks ? 0.88 + ((Math.floor(k2 / 2) * 37) % 5) * 0.05 : 1);
              face(wall, at(x1, z1, 0), at(x0, z0, 0), at(x0, h.v1, 0), at(x1, h.v1, 0), N, shade, [
                (x1 + e.a[0]) / 6 + hu,
                z1 / 6 + hv,
                (x0 + e.a[0]) / 6 + hu,
                h.v1 / 6 + hv,
              ]);
              face(
                trim,
                at(x1, z1, 0.045),
                at(x0, z0, 0.045),
                at(X0, Z0, 0.045),
                at(X1, Z1, 0.045),
                N,
                blk,
              );
              {
                const n0 = dirn(Math.cos(a0), Math.sin(a0), 0);
                const n1 = dirn(Math.cos(a1), Math.sin(a1), 0);
                face(
                  trim,
                  at(X1, Z1, 0.045),
                  at(X0, Z0, 0.045),
                  at(X0, Z0, 0),
                  at(X1, Z1, 0),
                  [n1, n0, n0, n1],
                  blk,
                );
                face(
                  trim,
                  at(x1, z1, -d),
                  at(x0, z0, -d),
                  at(x0, z0, 0.045),
                  at(x1, z1, 0.045),
                  [neg(n1), neg(n0), neg(n0), neg(n1)],
                  tone(stone, 0.72),
                );
              }

              face(
                pane,
                at(c, g + dh, -d + 0.02),
                at(c, g + dh, -d + 0.02),
                at(...arc(dw, a0), -d + 0.02),
                at(...arc(dw, a1), -d + 0.02),
                N,
                new T.Color(0, 0.97, 0.4),
                [0.5, 0.5, 0.5, 0.5],
              );
              if (k2 % 2 === 0 && k2) {
                tube([...arc(0.12, a0), -d + 0.06], [...arc(dw, a0), -d + 0.06], 0.011, iron, 4);
              }
            }
          }

          if (arch) {
            for (let k2 = 0; k2 < 6; k2++) {
              tube(
                [...arc(0.13, (Math.PI * k2) / 6), -d + 0.06],
                [...arc(0.13, (Math.PI * (k2 + 1)) / 6), -d + 0.06],
                0.013,
                iron,
                4,
              );
            }

            box(h.a, h.b, g + dh - 0.05, g + dh + 0.05, -d, -d + 0.12, q);
            box(c - 0.09, c + 0.09, g + dh + dw - 0.02, g + dh + dw + sw + 0.05, 0, 0.085, stone);
          }

          for (const m of [-1, 1]) {
            for (let b = 0, v = g - 0.35; v < g + dh - 0.01; b++) {
              const vh = blocks ? Math.min(0.34, g + dh - v) : g + dh - v;
              const o = sw + (blocks && b % 2 ? 0.09 : 0);
              const k2 = tone(stone, blocks ? 0.9 + ((b * 53) % 5) * 0.045 : 1);
              box(
                m < 0 ? h.a - o : h.b,
                m < 0 ? h.a : h.b + o,
                v + (blocks ? 0.008 : 0),
                v + vh,
                0,
                0.045,
                k2,
              );
              v += vh;
            }
          }

          if (!arch) {
            box(h.a - sw, h.b + sw, h.v1, h.v1 + 0.2, 0, 0.05, stone);
            box(h.a - sw - 0.06, h.b + sw + 0.06, h.v1 + 0.2, h.v1 + 0.28, 0, 0.15, stone);
          }

          front(trim, h.a, h.b, g - 0.35, g + dh, -d + 0.03, tone(q, 0.78));
          for (const m of [-1, 1]) {
            const x0 = m < 0 ? h.a + 0.03 : c + 0.012;
            const x1 = m < 0 ? c - 0.012 : h.b - 0.03;
            box(x0, x1, g + 0.03, g + dh - 0.06, -d + 0.03, -d + 0.055, q);
            for (const [a0, a1] of [
              [0.08, 0.3],
              [0.35, 0.62],
              [0.67, 0.94],
            ]) {
              const A = g + (dh - 0.06) * a0;
              const B = g + (dh - 0.06) * a1;
              box(x0 + 0.075, x1 - 0.075, A, B, -d + 0.055, -d + 0.062, tone(q, 0.55));
              box(
                x0 + 0.105,
                x1 - 0.105,
                A + 0.035,
                B - 0.035,
                -d + 0.06,
                -d + 0.082,
                tone(q, 1.12),
              );
            }
          }

          {
            const br = mixed('metal', new T.Color('#9a7c42'));
            knob(c + 0.075, g + 1.05, -d + 0.115, 0.032, br);
            tube([c + 0.075, g + 1.05, -d + 0.055], [c + 0.075, g + 1.05, -d + 0.1], 0.014, br, 6);
            box(
              c + 0.055,
              c + 0.095,
              g + 0.93,
              g + 1.12,
              -d + 0.055,
              -d + 0.06,
              tone(br, 0.7),
              trim,
              'f',
            );
            if (rnd() < 0.6) {
              for (const m of [-1, 1]) {
                knob(c + m * 0.29, g + 1.45, -d + 0.1, 0.022, iron);
                for (let q2 = 0; q2 < 8; q2++) {
                  const a0 = (q2 / 8) * 6.283;
                  const a1 = ((q2 + 1) / 8) * 6.283;
                  tube(
                    [
                      c + m * 0.29 + Math.sin(a0) * 0.045,
                      g + 1.4 + Math.cos(a0) * 0.045,
                      -d + 0.105,
                    ],
                    [
                      c + m * 0.29 + Math.sin(a1) * 0.045,
                      g + 1.4 + Math.cos(a1) * 0.045,
                      -d + 0.105,
                    ],
                    0.008,
                    iron,
                    4,
                  );
                }
              }
            } else {
              box(c - 0.38, c - 0.16, g + 1.0, g + 1.045, -d + 0.08, -d + 0.088, br);
            }
          }

          box(h.a - sw - 0.03, h.b + sw + 0.03, g - 0.4, g + 0.05, -d, 0.17, grey);
          if (rnd() < 0.7) {
            const x = h.b + sw + 0.16;
            box(x, x + 0.13, g + 1.35, g + 1.55, 0, 0.02, mixed('metal', new T.Color('#8f7746')));
            for (let q2 = 0; q2 < 3; q2++) {
              knob(
                x + 0.065,
                g + 1.39 + q2 * 0.06,
                0.022,
                0.011,
                mixed('metal', new T.Color('#d8cfae')),
              );
            }
          }

          if (rnd() < 0.75) {
            number(h.a - sw - 0.25, g + 2.0, String(1 + Math.floor(rnd() * rnd() * 96)));
          }
        } else if (way.kind === 'gate') {
          const gw = 0.95;
          const gh = 2.35;
          const h = { a: c - gw, b: c + gw, v0: g - 0.35, v1: g + gh };
          holes.push(h);
          reveal(h, 0.16, trim, tone(grey, 0.75));
          const leaf = mixed('ribs', col(pick(['#55564e', '#5c5348', '#46514b', '#6a6252']), 0.05));
          front(trim, h.a, h.b, h.v0, h.v1, -0.14, leaf, [0, 0, 1, gh + 0.35]);
          box(h.a, h.b, h.v1 - 0.22, h.v1, -0.16, -0.03, tone(leaf, 0.8));
          box(c - 0.09, c + 0.09, g + 0.28, g + 0.31, -0.14, -0.1, iron);
          box(h.a - 0.1, h.b + 0.1, h.v1, h.v1 + 0.17, 0, 0.03, grey);
          if (rnd() < 0.5) {
            const aw = mixed(
              'cloth',
              col(pick(['#8a4a3e', '#bfae88', '#56695a', '#7a6a50']), 0.04),
            );
            const A = h.a - 0.12;
            const B = h.b + 0.12;
            const V = h.v1 + 0.12;
            const O = 0.8;
            const n = [N[0] * 0.45, 0.89, N[2] * 0.45];
            const m = neg(n);
            face(
              trim,
              at(A, V, 0.02),
              at(B, V, 0.02),
              at(B, V - 0.42, O),
              at(A, V - 0.42, O),
              n,
              aw,
            );
            face(
              trim,
              at(A, V - 0.42, O),
              at(B, V - 0.42, O),
              at(B, V - 0.012, 0.02),
              at(A, V - 0.012, 0.02),
              m,
              tone(aw, 0.7),
            );
            for (let q2 = 0; q2 < 9; q2++) {
              const x = A + ((B - A) * q2) / 9;
              const X = A + ((B - A) * (q2 + 1)) / 9;
              face(
                trim,
                at(x, V - 0.6 + (q2 % 2) * 0.02, O + 0.005),
                at(X, V - 0.6 + (q2 % 2) * 0.02, O + 0.005),
                at(X, V - 0.42, O),
                at(x, V - 0.42, O),
                N,
                aw,
              );
              face(
                trim,
                at(X, V - 0.6 + (q2 % 2) * 0.02, O),
                at(x, V - 0.6 + (q2 % 2) * 0.02, O),
                at(x, V - 0.42, O - 0.005),
                at(X, V - 0.42, O - 0.005),
                neg(N),
                tone(aw, 0.7),
              );
            }

            for (const x of [A + 0.02, B - 0.02]) {
              tube([x, V - 0.42, O - 0.01], [x, V - 0.75, 0.02], 0.012, iron, 5);
            }
          }
        } else {
          const h = { a: c - 0.38, b: c + 0.38, v0: g + 1.25, v1: g + 2.35 };
          holes.push(h);
          reveal(h, 0.22);
          casement(h, 0.2, rnd() < (dark ? 0.3 : 0), rnd(), 3);
          surround(h, 0.11, 0.04);
          for (let q = 0; q < 6; q++) {
            tube(
              [h.a + 0.07 + q * 0.124, h.v0 - 0.02, 0.055],
              [h.a + 0.07 + q * 0.124, h.v1 + 0.02, 0.055],
              0.0095,
              iron,
              5,
            );
          }

          for (let q = 0; q < 4; q++) {
            const v = h.v0 + 0.1 + q * 0.3;
            box(h.a - 0.02, h.b + 0.02, v, v + 0.022, 0.045, 0.06, iron);
          }
        }
      }

      turn(300);
      if (site) {
        const raw = mixed('stone', new T.Color('#a39a89'));
        const fresh = mixed('stone', new T.Color('#d9c8a4'));
        for (const [f, q, from, to] of [
          [0, raw, 0.04, 0.7],
          [1, raw, 0.35, 0.93],
          [1, fresh, 0.04, 0.3],
        ]) {
          for (let x = s0 + w * from; x < s0 + w * to; x += 0.3) {
            const e2 = Math.min(x + 0.3, s0 + w * to);
            const y = base + f * tall;
            const p = (city.noise(x * 0.8, f * 7 + 3) - 0.5) * 0.9;
            let b = y - 0.55 + p * 0.8;
            let t = y + 0.66;
            if (holes.some((h) => x < h.b + 0.06 && e2 > h.a - 0.06 && h.v0 < t && h.v1 > b)) {
              t = b + 0.3;
            }

            front(trim, x, e2, b, t, 0.008, q);
          }
        }
      }

      for (const [o, g] of yards) {
        Court.build(
          {
            c: o.s,
            g,
            at,
            face,
            front,
            box,
            tube,
            N,
            U,
            neg,
            dirn,
            rnd,
            pick,
            col,
            tone,
            mixed,
            shade,
            stone,
            grey,
            iron,
            frame,
            wood,
            glass,
            wall,
            trim,
            pane,
            glow,
            leaves,
            map,
            dark,
            lamp: (l) => lit.push(l),
          },
          {
            ...o,
            washing: wash && {
              push: (l) =>
                wash.push({ a: at(l.s0, l.v, l.o), b: at(l.s1, l.v, l.o), n: e.n, cord: true }),
            },
          },
        );
      }

      // ---------- the wall itself, in cells around the openings; rows also let the shade change
      // with height
      {
        const uniq = (a) => [...new Set(a.map((q) => +q.toFixed(4)))].sort((a, b) => a - b);
        const xs = uniq([s0, s1, ...holes.flatMap((h) => [h.a, h.b])]);
        const vs = uniq([
          low,
          0,
          0.5,
          1.5,
          base,
          base + tall,
          H - 1.3,
          H - 0.5,
          H,
          ...holes.flatMap((h) => [h.v0, h.v1]),
        ]).filter((v) => v >= low - 0.001 && v <= H + 0.001);
        for (let j = 0; j + 1 < vs.length; j++) {
          const v = (vs[j] + vs[j + 1]) / 2;
          let from = null;
          for (let i = 0; i < xs.length; i++) {
            const x = (xs[i] + (xs[i + 1] ?? 0)) / 2;
            const solid =
              i + 1 < xs.length && !holes.some((h) => x > h.a && x < h.b && v > h.v0 && v < h.v1);
            if (solid && from === null) {
              from = xs[i];
            }

            if (!solid && from !== null) {
              if (coat) {
                clad(from, xs[i], vs[j], vs[j + 1], 0, coat, skins === 'boards' ? 0.19 : 0.82);
              } else {
                front(wall, from, xs[i], vs[j], vs[j + 1], 0, shade);
              }

              from = null;
            }
          }
        }
      }

      if (!hut) {
        const top = 0.5 + rnd() * 0.6;
        const k2 = rnd() < 0.45 ? grey : plinth;
        const sk = k2 === grey ? trim : wall;
        let from = s0 + 0.01;
        const cut = holes
          .filter((h) => h.v0 < top)
          .sort((a, b) => a.a - b.a)
          .map((h) => [h.a - (h.shop ? 0 : 0.18), h.b + (h.shop ? 0 : 0.18)]);
        for (const [a, b] of [...cut, [s1 - 0.01, s1]]) {
          if (a - from > 0.05) {
            box(from, a, low, top, 0, 0.035, k2, sk, 'lrtf');
          }

          from = Math.max(from, b);
        }
      }

      // The very corner of a row, so that no daylight shows between this front and the one around
      // the corner.
      for (const [on, x] of [
        [s0 < 0.1, s0],
        [s1 > e.len - 0.1, s1],
      ]) {
        if (on) {
          for (const [v, t] of [
            [low, 0],
            [0, 1.5],
            [1.5, H - 1.3],
            [H - 1.3, H],
          ]) {
            box(x - 0.058, x + 0.058, v, t, -0.1, 0.003, shade, wall, 'lrf');
          }
        }
      }

      // ---------- eaves, round tiles, gutter and pipe
      const S = Roofs.shape(plan, s0, s1);
      const ov = Roofs.OVER;
      const rc = new T.Color().setScalar(0.78 + look() * 0.3);
      const tile = (o) => H + S.over(o);
      const timber = mixed('wood', new T.Color('#6f5540'));
      const eaves = look();
      Roofs.build({
        at,
        H,
        s0,
        s1,
        roof: plan,
        S,
        N,
        U,
        skins: { roof, wall, trim },
        clay: rc,
        shade,
        wood: timber,
        tube,
        rnd: look,
        mid: [mid, -0.3],
        lower: plan.court ? 4.2 : hut ? H - 1 : 3.4,
        hut,
      });
      if (hut) {
        // roofing sheets, weighed down with whatever was at hand
        const back = -(plan.ridge || 5);
        const wide = 0.86;
        const n = Math.max(1, Math.round((s1 - s0 + 0.06) / wide));
        const W = (s1 - s0 + 0.06) / n;
        for (let i = 0; i < n; i++) {
          const a = s0 - 0.03 + W * i;
          const b = a + W + 0.05;
          const [f0, n0] = S.run(a + 0.04);
          const [f1, n1] = S.run(b - 0.08);
          const far = Math.max(back, f0, f1);
          const tip =
            Math.min(n0, n1, ov) + (Math.min(n0, n1) > ov - 0.03 ? look() * 0.16 - 0.1 : 0);
          if (tip - far < 0.1) {
            continue;
          }

          const q = mixed(
            'ribs',
            new T.Color(SHEET[Math.floor(look() * 5)]).multiplyScalar(0.75 + look() * 0.5),
          );
          const y = 0.05 + (i % 2) * 0.02;
          const P = (s, o, d = 0) => at(s, tile(o) + y - d, o);
          face(
            trim,
            P(b, tip),
            P(b, far),
            P(a, far),
            P(a, tip),
            dirn(0, 0.96, 0.27),
            q,
            [0, 0, 1, 1],
          );
          face(
            trim,
            P(a, tip, 0.012),
            P(a, far, 0.012),
            P(b, far, 0.012),
            P(b, tip, 0.012),
            dirn(0, -0.96, -0.27),
            tone(q, 0.6),
            [0, 0, 1, 1],
          );
          if (look() < 0.55) {
            const s = a + W * (0.25 + look() * 0.5);
            const o = tip - 0.3 - look() * 1.2;
            if (o > far) {
              box(
                s - 0.12,
                s + 0.12,
                tile(o) + y - 0.03,
                tile(o) + y + 0.12,
                o - 0.1,
                o + 0.1,
                mixed('stone', new T.Color('#8f8573')),
              );
            }
          }
        }

        if (look() < 0.7) {
          const s = mid + (look() - 0.5) * w * 0.4;
          if (S.has(s, -1.2)) {
            const z = mixed('metal', new T.Color('#5a4c40'));
            tube([s, tile(-1.2), -1.2], [s, tile(-1.2) + 0.9, -1.2], 0.055, z, 7);
            tube([s, tile(-1.2) + 0.98, -1.2], [s, tile(-1.2) + 1.02, -1.2], 0.12, z, 7);
          }
        }
      }

      if (!hut) {
        const wide = 0.215;
        const n = Math.round((s1 - s0 + 0.06) / wide);
        const W = (s1 - s0 + 0.06) / n;
        const back = -1.15;
        const [l0, r0] = S.range(ov);
        const [l1, r1] = S.range(back);
        const first = Math.floor((Math.min(l0, l1) - s0) / W);
        const last = Math.ceil((Math.max(r0, r1) - s0) / W);
        for (let i = first; i <= last; i++) {
          const c = s0 - 0.03 + W * (i + 0.5);
          const r = W * 0.43;
          const clay = rc.clone().multiplyScalar(0.82 + look() * 0.36);
          const [far, near] = S.run(c);
          const eave = near > ov - 0.03;
          const tip = eave ? ov + 0.02 + look() * 0.035 : near;
          const end = Math.max(back, far);
          if (tip - end < 0.06) {
            continue;
          }

          const P = (a, o, q) =>
            at(c + Math.cos(a) * r * q, tile(o) + Math.sin(a) * r * 0.9 * q, o);
          for (let j = 0; j < 4; j++) {
            const a0 = (Math.PI * j) / 4;
            const a1 = (Math.PI * (j + 1)) / 4;
            const n0 = dirn(Math.cos(a0), Math.sin(a0), 0.2);
            const n1 = dirn(Math.cos(a1), Math.sin(a1), 0.2);
            face(
              roof,
              P(a1, tip, 1.05),
              P(a0, tip, 1.05),
              P(a0, end, 0.9),
              P(a1, end, 0.9),
              [n1, n0, n0, n1],
              clay,
              [c / 3.6 + j * 0.03, 0, c / 3.6 + j * 0.03 + 0.03, 0.45],
            );
            if (eave) {
              face(
                roof,
                P(a1, tip, 0.72),
                P(a0, tip, 0.72),
                P(a0, tip, 1.05),
                P(a1, tip, 1.05),
                N,
                tone(clay, 0.7),
                [c / 3.6, 0.1, c / 3.6 + 0.02, 0.12],
              );
            }
          }
        }
      }

      // A band under the eaves, cut at the corners like the roof above it.
      const ledge = (v0, v1, o1) => {
        const [a, b] = S.range(0).map((q, i) => (i ? Math.max(q, s1) : Math.min(q, s0)));
        const [A, B] = S.range(o1);
        face(trim, at(A, v0, o1), at(B, v0, o1), at(B, v1, o1), at(A, v1, o1), N, stone);
        face(trim, at(A, v1, o1), at(B, v1, o1), at(b, v1, 0), at(a, v1, 0), [0, 1, 0], stone);
        face(trim, at(a, v0, 0), at(b, v0, 0), at(B, v0, o1), at(A, v0, o1), [0, -1, 0], stone);
        face(trim, at(B, v0, o1), at(b, v0, 0), at(b, v1, 0), at(B, v1, o1), U, stone);
        face(trim, at(a, v0, 0), at(A, v0, o1), at(A, v1, o1), at(a, v1, 0), neg(U), stone);
      };

      if (hut) {
        /* only the sheets */
      } else if (eaves < K.moulded) {
        ledge(H - 0.5, H - 0.41, 0.07);
        ledge(H - 0.41, H - 0.27, 0.15);
        ledge(H - 0.27, H - 0.16, 0.26);
        ledge(H - 0.16, H - 0.06, 0.3);
      } else {
        ledge(H - 0.3, H - 0.2, 0.05);
        const beam = mixed('wood', col('#54402f', 0.04));
        const [a, b] = S.range(ov - 0.06);
        for (let s = s0 + 0.18; s < s1 - 0.05; s += 0.44) {
          if (s - 0.04 > a && s + 0.04 < b) {
            box(s - 0.04, s + 0.04, H - 0.19, H - 0.07, 0, ov - 0.06, beam, trim, 'lrbf');
          }
        }
      }

      if (!hut) {
        const zinc = mixed(
          'metal',
          new T.Color(['#6f6656', '#7a6a52', '#59584f'][Math.floor(look() * 3)]),
        );
        const o = ov + 0.075;
        const r = 0.065;
        const y = tile(ov) - 0.02;
        const [a, b] = S.range(o);
        if (b - a > 0.1) {
          for (let j = 0; j < 4; j++) {
            const a0 = Math.PI + (Math.PI * j) / 4;
            const a1 = Math.PI + (Math.PI * (j + 1)) / 4;
            const n0 = dirn(0, Math.sin(a0), Math.cos(a0));
            const n1 = dirn(0, Math.sin(a1), Math.cos(a1));
            face(
              trim,
              at(a, y + Math.sin(a0) * r, o + Math.cos(a0) * r),
              at(b, y + Math.sin(a0) * r, o + Math.cos(a0) * r),
              at(b, y + Math.sin(a1) * r, o + Math.cos(a1) * r),
              at(a, y + Math.sin(a1) * r, o + Math.cos(a1) * r),
              [n0, n0, n1, n1],
              zinc,
            );
          }
        }

        if (rnd() < 0.75 && w > 2.4) {
          const x = Math.min(s1, b) - 0.16;
          const blocked = own.some((q) => q.kind !== 'site' && q.b > x - 0.12);
          tube([x, y - 0.05, o], [x, y - 0.3, o], 0.042, zinc, 8);
          tube([x, y - 0.3, o], [x, y - 0.78, 0.075], 0.042, zinc, 8);
          if (!blocked) {
            const foot = gy(x) - y0;
            tube([x, y - 0.78, 0.075], [x, foot + 1.6, 0.075], 0.042, zinc, 8);
            tube([x, foot + 1.6, 0.078], [x, foot - 0.1, 0.078], 0.052, iron, 8);
            for (let v = foot + 1.6; v < y - 1; v += 1.9) {
              box(x - 0.065, x + 0.065, v - 0.02, v + 0.02, 0, 0.13, iron);
            }
          } else {
            tube([x, y - 0.78, 0.075], [x, base - 0.1, 0.075], 0.042, zinc, 8);
          }
        }
      }

      if (rnd() < 0.45 && !hut) {
        const c = mid + (rnd() - 0.5) * w * 0.4;
        const h = H + 1.6 + rnd() * 0.7;
        const br = mixed('stone', tone(shade, 0.8));
        if ([-0.45, 0.45].every((q) => S.has(c + q, -2.2) && S.has(c + q, -3)) && plan.ridge > 3) {
          box(c - 0.32, c + 0.32, H + 0.4, h, -2.9, -2.3, br, trim);
          box(c - 0.38, c + 0.38, h, h + 0.09, -2.96, -2.24, grey);
          for (const q of [-0.17, 0.17]) {
            box(
              c + q - 0.09,
              c + q + 0.09,
              h + 0.09,
              h + 0.33,
              -2.7,
              -2.5,
              mixed('stone', new T.Color('#a8664a')),
            );
          }
        }
      }

      // ---------- cables, boxes, posters, weeds
      if (rnd() < 0.6 - 0.6 * K.rich) {
        const c = new T.Color('#2f2b26');
        c.what = 0;
        const v = base - 0.2;
        let x = s0;
        while (x < s1 - 0.01) {
          const X = Math.min(s1, x + 1.3 + rnd() * 1.4);
          const sag = 0.02 + rnd() * 0.05;
          tube([x, v, 0.025], [(x + X) / 2, v - sag, 0.025], 0.009, c, 4);
          tube([(x + X) / 2, v - sag, 0.025], [X, v, 0.025], 0.009, c, 4);
          box(
            X - 0.025,
            X + 0.025,
            v - 0.03,
            v + 0.03,
            0,
            0.04,
            mixed('stone', new T.Color('#d8d2c4')),
          );
          x = X;
        }

        if (rnd() < 0.5) {
          const X = s0 + w * 0.93;
          if (!own.some((o) => o.b > X - 0.2)) {
            tube([X, v, 0.02], [X, gy(X) - y0 + 1.75, 0.02], 0.009, c, 4);
            box(
              X - 0.11,
              X + 0.11,
              gy(X) - y0 + 1.35,
              gy(X) - y0 + 1.75,
              0,
              0.1,
              mixed('metal', col('#8a867a', 0.08)),
            );
          }
        }
      }

      const free = (x, r) =>
        !holes.some((h) => x + r > h.a - 0.2 && x - r < h.b + 0.2 && h.v0 < 2.4);
      {
        const x = s0 + w * (0.15 + rnd() * 0.7);
        const g = gy(x) - y0;
        if (free(x, 0.35) && rnd() < 0.6 - 0.6 * K.rich) {
          for (let i = 0; i < 3; i++) {
            const X = x + (rnd() - 0.5) * 0.34;
            const v = g + 1.3 + rnd() * 0.25;
            const a = 0.17 + rnd() * 0.07;
            front(
              trim,
              X - a,
              X + a,
              v,
              v + a * 2.7,
              0.006 + i * 0.003,
              mixed(
                'paper',
                col(pick(['#c9b27c', '#a8685a', '#7f9293', '#d8cba4', '#98a078', '#cfc6b2']), 0.06),
              ),
              [0, 0, 1, 1],
            );
          }
        }
      }

      for (let s = s0 + 0.2; s < s1; s += 0.5 + rnd() * 2.6) {
        if (
          !holes.some((h) => h.v0 < 0.3 && s > h.a - 0.25 && s < h.b + 0.25) &&
          rnd() < 0.55 - 0.5 * K.rich + 0.3 * K.poor
        ) {
          const p = at(s, gy(s) - y0 + 0.05, 0.07);
          leaves.add(
            p[0],
            p[1],
            p[2],
            0.06 + rnd() * 0.08,
            pick(['#7c8a4e', '#66794a', '#8a9058']),
            'grass',
            2,
          );
        }
      }

      // ---------- what poverty leaves on a wall: cement slapped over the holes, boards for a
      // window, a sheet nailed on, wires strung as needed
      if (K.poor > 0.1) {
        turn(500);
        const clear = (a, b, v0, v1) =>
          a > s0 + 0.05 &&
          b < s1 - 0.05 &&
          !holes.some(
            (h) => a < h.b + 0.14 && b > h.a - 0.14 && v0 < h.v1 + 0.12 && v1 > h.v0 - 0.12,
          );
        const sky = H - 0.6;
        for (let i = 0; i < 3; i++) {
          const r = 0.3 + rnd() * 0.55;
          const t = 0.22 + rnd() * 0.4;
          const x = s0 + rnd() * w;
          const v = 0.7 + rnd() * (sky - 1.2);
          const k = pick(['#8f897c', '#9d9484', '#857f74']);
          const s = rnd() * 9;
          if (rnd() > K.poor * 0.75 || coat || !clear(x - r, x + r, v - t, v + t)) {
            continue;
          }

          const pts = Array.from({ length: 11 }, (_, j) => {
            const a = (j / 11) * 6.283;
            const q = 0.72 + 0.28 * Math.sin(j * 2.3 + s) * Math.cos(j * 1.1 + s);
            return at(x + Math.cos(a) * r * q, v + Math.sin(a) * t * q, 0.006);
          });
          trim.fan(
            left ? pts.reverse() : pts,
            N,
            mixed('stone', col(k, 0.06)),
            pts.map(() => [0, 0]),
          );
        }

        if (!hut) {
          for (const h of holes) {
            if (!h.shop && h.v0 > 1 && h.b - h.a < 1.3 && rnd() < K.poor * 0.1) {
              for (let i = 0; i < 4; i++) {
                const y = h.v0 + 0.12 + (i * (h.v1 - h.v0 - 0.3)) / 3;
                box(
                  h.a - 0.1 - rnd() * 0.08,
                  h.b + 0.06 + rnd() * 0.1,
                  y,
                  y + 0.15,
                  0.07,
                  0.095,
                  mixed('boards', col(pick(['#8a7658', '#75634a', '#9a8768']), 0.06)),
                  trim,
                  'lrtbf',
                );
              }
            }
          }
        }

        if (rnd() < K.poor * 0.4) {
          const x = s0 + rnd() * (w - 1);
          const v = 0.1 + rnd() * Math.max(0.3, base - 1.7);
          const X = x + 0.8 + rnd() * 0.5;
          if (clear(x, X, v, v + 0.95)) {
            clad(x, X, v, v + 0.95, 0.02, mixed('ribs', new T.Color(pick(SHEET))), 0.5);
          }
        }

        const n = Math.round(K.poor * (1 + rnd() * 2.4));
        const c = new T.Color('#2b2824');
        c.what = 0;
        for (let i = 0; i < n; i++) {
          const a = s0 + rnd() * w * 0.3;
          const b = s1 - rnd() * w * 0.3;
          const v = base - 0.5 + rnd() * Math.max(0.3, Math.min(1.1, H - base));
          const y = v + (rnd() - 0.5) * 0.7;
          const sag = 0.1 + rnd() * 0.3;
          for (let j = 0; j < 5; j++) {
            const P = (k) => [
              a + ((b - a) * k) / 5,
              v + ((y - v) * k) / 5 - sag * 4 * (k / 5) * (1 - k / 5),
              0.05 + 0.04 * i,
            ];
            tube(P(j), P(j + 1), 0.008, c, 4);
          }
        }
      }

      // ---------- a climbing plant: stems that wander up and fork, leaves along them, thick at the
      // top and hanging over
      turn(400);
      if (rnd() < K.climb && !own.length) {
        const bloom = rnd() < 0.3;
        const out = new T.Vector3(...N);
        const tint = bloom
          ? ['#6d8f52', '#5c7f48', '#7c9a5a']
          : ['#587f45', '#66904f', '#4b6f3b', '#76975a'];
        const first = rnd() < 0.5;
        const low = holes.filter((h) => h.v0 < gy((h.a + h.b) / 2) - y0 + 0.3);
        const open = (s) =>
          low.every((h) => s < h.a - 0.42 || s > h.b + 0.42) &&
          !ins.some((d) => {
            const [X, Z] = gp(s);
            return (
              Math.abs(d.x - X) < 3 &&
              Math.abs(d.z - Z) < 3 &&
              Fronts.blocks(d, { x: X + e.n[0] * 0.1, z: Z + e.n[1] * 0.1, hx: 0.5, hz: 0.5 })
            );
          });
        const x = [
          first ? s0 + 0.25 : s1 - 0.45,
          first ? s1 - 0.45 : s0 + 0.25,
          ...low.flatMap((h) => [h.b + 0.5, h.a - 0.5]),
        ].find((s) => s > s0 + 0.2 && s < s1 - 0.2 && open(s));
        const deep = bloom ? '#35492a' : '#2c4226';
        const W0 = Math.round(w);
        const bark = mixed('bark', new T.Color('#6a5644'));
        const tip = Math.min(H - 0.6, base + 0.4 + rnd() * tall * 1.6);
        const at2 = (s, v, o, r, cell, c, n) => {
          const p = at(Math.min(s1 - 0.05, Math.max(s0 + 0.05, s)), v, o);
          leaves.add(p[0], p[1], p[2], r, c, cell, n, out);
        };

        // Two or three thin stems, then a carpet of leaves that hugs the wall. How far it has
        // spread changes with height, and the rim is thin and ragged.
        const foot = gy(x ?? s0) - y0;
        const side = x < (s0 + s1) / 2 ? 1 : -1;
        const seed = rnd() * 50;
        const wide = (v) => {
          const q = (v - foot - 0.9) / (tip - foot - 0.9);
          return q < 0
            ? 0
            : (0.14 + Math.min(1, q * q * 1.6) * (0.55 + w * 0.27)) *
                (0.35 + 1.15 * city.noise(v * 0.9, seed)) *
                (q > 0.8 ? Math.sqrt(Math.max(0, 1 - (q - 0.8) * 4.2)) : 1);
        };

        const lean = (v) =>
          x + side * Math.max(0, v - foot - 1) * 0.13 + (city.noise(v * 0.5 + seed, 3) - 0.5) * 0.5;
        const clear = (s, v, m) =>
          holes.every((h) => {
            const k = low.includes(h) ? -0.22 : m;
            return s < h.a + k || s > h.b - k || v < h.v0 + m || v > h.v1 - k;
          });
        const past = (s, v) => {
          for (const h of low) {
            if (v < h.v1 + 0.2 && s > h.a - 0.24 && s < h.b + 0.24) {
              return s < (h.a + h.b) / 2 ? h.a - 0.24 : h.b + 0.24;
            }
          }

          return s;
        }; // it may frame a door, but never hangs in front of one

        if (x !== undefined) {
          for (let i = 0; i < 3; i++) {
            let s = x + (i - 1) * 0.07;
            let v = foot;
            const end = tip * (0.95 - i * 0.2);
            while (v < end) {
              const V = v + 0.3;
              const S = past(
                lean(V) + (i - 1) * (0.06 + Math.min(0.5, (V - foot) * 0.1)) + (rnd() - 0.5) * 0.1,
                V,
              );
              tube(
                [s, v, 0.035],
                [S, V, 0.035],
                (0.03 - i * 0.006) * (1 - (0.6 * (v - foot)) / (tip - foot)),
                bark,
                5,
              );
              s = S;
              v = V;
            }
          }
        }

        if (x !== undefined) {
          for (let v = foot + 0.55; v < tip + 0.35; v += 0.2) {
            const W = wide(v);
            const m = lean(v);
            for (let s = m - W; s <= m + W + 0.05; s += 0.24) {
              const S = s + (rnd() - 0.5) * 0.18;
              const V = v + (rnd() - 0.5) * 0.16;
              const f = W ? 1 - Math.abs(s - m) / (W + 0.1) : 0;
              if (rnd() > 0.35 + f * 1.3 || !clear(S, V, 0.1)) {
                continue;
              }

              at2(S, V, 0.055, 0.2 + rnd() * 0.05, 'ivy', deep, 1);
              at2(
                S + (rnd() - 0.5) * 0.12,
                V + (rnd() - 0.5) * 0.1,
                0.1 + f * (0.07 + rnd() * 0.13),
                0.2 + rnd() * 0.07,
                'ivy',
                pick(tint),
                1,
              );
            }
          }
        }

        if (x !== undefined) {
          for (let i = 0; i < 5 + W0; i++) {
            const v = tip - rnd() * (tip - foot - 1.6) * 0.8;
            const W = wide(v);
            const s = lean(v) + (rnd() * 2 - 1) * W;
            if (clear(s, v - 0.3, -0.05) && clear(s, v - 0.55, -0.05)) {
              at2(s, v - 0.32, 0.16 + rnd() * 0.1, 0.24 + rnd() * 0.12, 'strand', pick(tint), 1);
            }
          }
        }

        if (bloom && x !== undefined) {
          for (let i = 0; i < 34; i++) {
            const v = tip - rnd() * rnd() * (tip - foot) * 0.62;
            const W = wide(v) * 1.05;
            const s = lean(v) + (rnd() * 2 - 1) * W;
            if (clear(s, v, 0.1)) {
              at2(
                s,
                v,
                0.2 + rnd() * 0.18,
                0.13 + rnd() * 0.09,
                'bloom',
                pick(['#c2579a', '#cf6cab', '#b04a8c']),
                2,
              );
            }
          }
        }
      }

      if (lamp && hut) {
        tube(
          [s0 + 0.3, 0, 0.04],
          [s0 + 0.3, 3.75, 0.04],
          0.05,
          mixed('wood', new T.Color('#5e4c3a')),
          7,
        );
      }

      if (lamp) {
        lantern(
          at,
          trim,
          glow,
          tube,
          box,
          hut
            ? s0 + 0.3
            : s0 + step * Math.round(cols / 2) > s0 + 0.4 && cols > 1
              ? s0 + step * Math.round(cols / 2)
              : s0 + 0.3,
          hut ? 3.2 : base - 0.55,
          N,
        );
      }

      return { H };
    }

    // A six-sided street lantern on a curled iron bracket.
    function lantern(at, trim, glow, tube, box, s, v, N) {
      const iron = mixed('metal', new T.Color('#201f1c'));
      const O = 0.72;
      const y = v + 0.42;
      box(s - 0.05, s + 0.05, y - 0.42, y + 0.1, 0, 0.025, iron);
      tube([s, y, 0.02], [s, y + 0.02, O], 0.014, iron, 6);
      for (let i = 0, a = Math.PI * 0.98, p = [s, y - 0.36, 0.03]; i < 9; i++) {
        const q = [
          s,
          y - 0.36 + 0.36 * Math.sin((i / 8) * 1.45),
          0.03 + 0.5 * (1 - Math.cos((i / 8) * 1.5)),
        ];
        if (i) {
          tube(p, q, 0.011, iron, 5);
        }

        p = q;
      }

      for (let i = 0, p; i < 12; i++) {
        const a = i * 0.62;
        const r = 0.085 - 0.0062 * i;
        const q = [s, y - 0.1 + Math.sin(a) * r, 0.17 + Math.cos(a) * r];
        if (i) {
          tube(p, q, 0.008, iron, 4);
        }

        p = q;
      }

      const ring = (r, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.52;
        return [Math.cos(a) * r, Math.sin(a) * r];
      };

      const shell = (r0, v0, r1, v1, sk, c, lift = 0.4) => {
        for (let i = 0; i < 6; i++) {
          const [a, b] = ring(r0, i);
          const [c1, d] = ring(r0, i + 1);
          const [e1, f] = ring(r1, i + 1);
          const [g, h] = ring(r1, i);
          const m = ((i + 0.5) / 6) * Math.PI * 2 + 0.52;
          const n = Math.hypot(Math.cos(m), lift, Math.sin(m));
          const A = at(s + a, v0, O + b);
          const B = at(s + c1, v0, O + d);
          const C = at(s + e1, v1, O + f);
          const E = at(s + g, v1, O + h);
          const o = at(s + Math.cos(m), 0, Math.sin(m));
          const z = at(s, 0, 0);
          const nn = [(o[0] - z[0]) / n, lift / n, (o[2] - z[2]) / n];
          const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
          const w = [E[0] - A[0], E[1] - A[1], E[2] - A[2]];
          const x = u[1] * w[2] - u[2] * w[1];
          const q = u[2] * w[0] - u[0] * w[2];
          const t = u[0] * w[1] - u[1] * w[0];
          if (x * nn[0] + q * nn[1] + t * nn[2] > 0) {
            sk.quad(A, B, C, E, nn, c);
          } else {
            sk.quad(B, A, E, C, nn, c);
          }
        }
      };

      const b = y - 0.52;
      shell(0.085, b, 0.135, b + 0.33, glow, new T.Color(k.dark ? '#ffcf85' : '#d8cfb4'), -0.1);
      shell(0.16, b + 0.33, 0.05, b + 0.44, trim, iron, 1.2);
      shell(0.05, b + 0.44, 0.035, b + 0.5, trim, iron, 0.5);
      shell(0.03, b - 0.05, 0.09, b, trim, iron, -0.8);
      for (let i = 0; i < 6; i++) {
        const [a, c] = ring(0.09, i);
        const [d, f] = ring(0.14, i);
        tube([s + a, b, O + c], [s + d, b + 0.33, O + f], 0.008, iron, 4);
      }

      tube([s, b + 0.48, O], [s, y + 0.02, O], 0.009, iron, 4);
      const p = at(s, b + 0.12, O);
      lit.push({ p, wall: at(s, v, 0.02), n: N });
    }

    // One piece of town is finished before the next is begun, so the long lists behind it can go.
    const cellOf = (e, s0, s1) => {
      const s = (s0 + s1) / 2;
      return (
        Math.floor((e.a[0] + e.u[0] * s) / CELL) + ',' + Math.floor((e.a[1] + e.u[1] * s) / CELL)
      );
    };

    // Gives back meshes, and between them how far it has come, from 0 to 1.
    function* all(list, mats) {
      Roofs.plan(city, list, who);
      let done = 0;
      const by = new Map();
      for (const h of list) {
        const id = cellOf(...h);
        if (!by.has(id)) {
          by.set(id, []);
        }

        by.get(id).push(h);
      }

      for (const l of by.values()) {
        for (const h of l) {
          {
            const r = h[5];
            r.hip = r.mitre[1] > 0;
            house(...h);
          }

          if (++done % 4 === 0) {
            yield done / list.length;
          }
        }

        for (const m of meshes(mats)) {
          yield m;
        }

        cells.clear();
      }
    }

    const meshes = (mats) =>
      [...cells.values()].flatMap((c) =>
        Object.entries(c)
          .filter(([, sk]) => sk.i.length)
          .map(([n, sk]) => sk.mesh(mats[n], n !== 'pane' && n !== 'glow')),
      );
    return { all };
  }

  window.Facade = { builder, Skin };
})();
