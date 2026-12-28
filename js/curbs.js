// Broken kerbs: a few places in town where the edge of the sidewalk has given way. Some kerb stones
// are gone, others lean into the street, the slabs behind them have torn off along a ragged line,
// and what is left of them lies about as rubble. City asks here how high all that is, World draws
// it. Everything is given in "s", metres along the kerb, and "d", metres from its outer edge
// towards the houses.
(function (root) {
  'use strict';
  const STONE = 0.17;
  // how wide a kerb stone is, how high the earth under the slabs lies above the street
  const FLOOR = 0.025;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mix = (a, b, t) => a + (b - a) * t;

  // spot: [x, z, pieces of kerb that are broken]. The same spot always breaks the same way.
  function plan(walks, spot, random) {
    const [x, z, n] = spot;
    let walk = null;
    let at = 0;
    let best = 9;
    for (const w of walks) {
      w.kerb.forEach((p, i) => {
        const d = Math.hypot(p[0] - x, p[1] - z);
        if (d < best) {
          best = d;
          walk = w;
          at = i;
        }
      });
    }

    const i0 = clamp(at - (n >> 1), 1, walk.kerb.length - 2 - n);
    const rnd = random((Math.round(x * 131 + z * 977) % 99991) + 7);
    const pts = [];
    const between = (a, b) => a + (b - a) * rnd();
    for (let i = 0; i < 9; i++) {
      rnd();
    }

    let s = 0;
    for (let i = i0; i <= i0 + n; i++) {
      const p = walk.kerb[i];
      const q = walk.wall[i];
      const wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (i > i0) {
        s += Math.hypot(p[0] - walk.kerb[i - 1][0], p[1] - walk.kerb[i - 1][1]);
      }

      pts.push({ s, p, n: [(q[0] - p[0]) / wide, (q[1] - p[1]) / wide], wide });
    }

    const long = s;
    const find = (s) => {
      let i = 1;
      while (i < n && s > pts[i].s) {
        i++;
      }

      const a = pts[i - 1];
      const b = pts[i];
      return [a, b, (s - a.s) / (b.s - a.s)];
    };

    const spotAt = (s, d) => {
      const [a, b, t] = find(s);
      const k = clamp(t, 0, 1);
      return [
        mix(a.p[0], b.p[0], t) + mix(a.n[0], b.n[0], k) * d,
        mix(a.p[1], b.p[1], t) + mix(a.n[1], b.n[1], k) * d,
      ];
    };

    const wide = (s) => {
      const [a, b, t] = find(s);
      return mix(a.wide, b.wide, clamp(t, 0, 1));
    };

    // The torn edge of the slabs, deepest somewhere near the middle.
    const deep = between(0.5, 0.78);
    const top = between(0.35, 0.65) * long;
    const edge = [[0, STONE]];
    for (let q = between(0.1, 0.2); q < long - 0.1; q += between(0.08, 0.27)) {
      const f = q < top ? q / top : (long - q) / (long - top);
      edge.push([q, STONE + (deep - STONE) * Math.pow(f, 0.5) * between(0.4, 1.12)]);
    }

    edge.push([long, STONE]);
    const torn = (s) => {
      let i = 1;
      while (i < edge.length - 1 && s > edge[i][0]) {
        i++;
      }

      const [a, b] = edge[i - 1];
      const [p, q] = edge[i];
      return mix(b, q, clamp((s - a) / (p - a), 0, 1));
    };

    // The kerb stones: at least one is missing and at least one leans.
    const lost = 1 + Math.floor(rnd() * (n - 1));
    const lean = (lost > 1 && rnd() < 0.5) || lost === n - 1 ? lost - 1 : lost + 1;
    const stones = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i].s;
      const b = pts[i + 1].s;
      const luck = rnd();
      const k = [rnd(), rnd(), rnd(), rnd()];
      if (i === lost || (i !== lean && luck < 0.2)) {
        continue;
      }

      const loose = i === lean || luck < 0.75;
      // half: broken in two, one part is gone
      const half = i !== lean && luck > 0.55 && luck < 0.75;
      stones.push({
        s0: a + (half && k[3] < 0.5 ? (b - a) * 0.45 : 0.008),
        s1: b - (half && k[3] >= 0.5 ? (b - a) * 0.45 : 0.008),
        out: loose ? 0.02 + 0.06 * k[0] : 0,
        down: loose ? 0.015 + 0.05 * k[1] : 0,
        roll: loose ? 0.12 + 0.36 * k[2] : 0,
        turn: loose ? (k[3] - 0.5) * 0.34 : 0,
        tone: k[0],
      });
    }

    // Rubble: s, d, half sizes, turn, tilt. The first ones are the big pieces: a slab in the hole
    // and a kerb stone in the gutter.
    const bits = [];
    {
      const q = between(0.35, 0.65) * long;
      bits.push({
        s: q,
        d: Math.max(0.2, torn(q) * 0.55),
        l: between(0.13, 0.19),
        w: between(0.1, 0.15),
        h: 0.026,
        turn: rnd() * 3,
        tilt: between(0.12, 0.3),
        slab: true,
      });
    }

    if (rnd() < 0.6) {
      bits.push({
        s: pts[lost].s + between(0.1, 0.35),
        d: -between(0.17, 0.27),
        l: between(0.13, 0.2),
        w: 0.075,
        h: 0.055,
        turn: between(-0.7, 0.7),
        tilt: between(-0.1, 0.1),
      });
    }

    for (let i = 0, m = 13 + Math.round(long * 4); i < m; i++) {
      const q = between(-0.15, long + 0.15);
      const size = between(0.018, 0.06) * (rnd() < 0.25 ? 1.35 : 1);
      const inside = rnd() < 0.55 && q > 0.1 && q < long - 0.1;
      bits.push({
        s: q,
        d: inside
          ? between(0.05, Math.max(0.1, torn(q) - 0.08))
          : -between(0.03, 0.2 + 0.25 * rnd()),
        l: size * between(0.9, 1.5),
        w: size,
        h: size * between(0.45, 0.8),
        turn: rnd() * 3,
        tilt: between(-0.35, 0.35),
        slab: rnd() < 0.5,
      });
    }

    for (const b of bits) {
      [b.x, b.z] = spotAt(b.s, b.d);
      b.r = Math.sqrt(b.l * b.w) * 1.15;
      b.top = b.h * 1.9;
    }

    const cracks = edge
      .slice(1, -1)
      .filter((_, i) => i % 3 === 1)
      .slice(0, 3)
      .map(([s, d]) => {
        const line = [[s, d]];
        const far = between(0.3, 0.75);
        const m = 4;
        const side = between(-0.35, 0.35);
        for (let i = 1; i <= m; i++) {
          line.push([
            s + (side * i) / m + between(-0.05, 0.05),
            Math.min(wide(s) - 0.1, d + (far * i) / m),
          ]);
        }

        return line;
      });
    const xs = [];
    const zs = [];
    for (const p of pts) {
      for (const d of [-0.6, 1]) {
        xs.push(p.p[0] + p.n[0] * d);
        zs.push(p.p[1] + p.n[1] * d);
      }
    }

    const box = [
      Math.min(...xs) - 0.3,
      Math.max(...xs) + 0.3,
      Math.min(...zs) - 0.3,
      Math.max(...zs) + 0.3,
    ];
    return {
      walk,
      i0,
      i1: i0 + n,
      long,
      pts,
      edge,
      stones,
      bits,
      cracks,
      torn,
      wide,
      spotAt,
      box,
      x,
      z,
    };
  }

  // Where a point lies along the kerb of a broken place.
  function measure(b, x, z) {
    let best = null;
    for (let i = 1; i < b.pts.length; i++) {
      const p = b.pts[i - 1];
      const q = b.pts[i];
      const l = q.s - p.s;
      const u = [(q.p[0] - p.p[0]) / l, (q.p[1] - p.p[1]) / l];
      const X = x - p.p[0];
      const Z = z - p.p[1];
      const t = X * u[0] + Z * u[1];
      const k = clamp(t, 0, l);
      const off = Math.hypot(X - u[0] * k, Z - u[1] * k);
      if (!best || off < best.off) {
        best = { off, s: p.s + t, d: Math.sign(X * p.n[0] + Z * p.n[1]) * off };
      }
    }

    return best;
  }

  // How high the sidewalk still is at a point on it that lies in a broken place. "whole" is its
  // height elsewhere.
  function level(b, x, z, whole) {
    const { s, d } = measure(b, x, z);
    if (s < 0 || s > b.long) {
      return whole;
    }

    const gone = b.torn(s) - d;
    if (gone <= 0) {
      return whole;
    }

    let h = mix(whole, FLOOR, Math.min(1, gone / 0.04));
    if (d < STONE) {
      for (const k of b.stones) {
        if (s > k.s0 && s < k.s1) {
          h = Math.max(h, whole - k.down);
        }
      }
    }

    return h;
  }

  // What the rubble adds, in the street and in the hole.
  function rubble(b, x, z) {
    let h = 0;
    for (const q of b.bits) {
      const k = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r);
      if (k < 1) {
        h = Math.max(h, q.top * (1 - k * k));
      }
    }

    return h;
  }

  // ---------- drawing. lift(p, h) gives a point h above the street; made(hex) a stone colour.
  function draw(b, { slab, kerb, lift, made, up, run, white, height }) {
    const pale = made('#b9ae9a');
    const grey = made('#a69e8f');
    const dark = made('#8b8375');
    const earth = made('#5f5344');
    const crack = made('#3b352d');
    const at = (s, d, h) => lift(b.spotAt(s, d), h);
    const face = (skin, a, c, d, e, out, col) => {
      // a flat face that looks away from the point "out"
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n) || 1;
      const m = [0, 1, 2].map((i) => (a[i] + c[i] + d[i] + e[i]) / 4 - out[i]);
      n = n.map((q) => q / l);
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) {
        skin.quad(
          e,
          d,
          c,
          a,
          n.map((q) => -q),
          col,
        );
      } else {
        skin.quad(a, c, d, e, n, col);
      }
    };

    const block = (corner, col, low = col) => {
      const P = [];
      for (const y of [-1, 1]) {
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          P.push(corner(i, y, j));
        }
      }

      const mid = [0, 1, 2].map((i) => P.reduce((q, p) => q + p[i], 0) / 8);
      face(kerb, P[4], P[5], P[6], P[7], mid, col);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        face(kerb, P[i], P[j], P[j + 4], P[i + 4], mid, low);
      }
    };

    // What is left of the slabs, from the torn edge to the wall, and the broken face below it.
    for (let i = 1; i < b.edge.length; i++) {
      const [s0, d0] = b.edge[i - 1];
      const [s1, d1] = b.edge[i];
      const w0 = b.wide(s0);
      const w1 = b.wide(s1);
      const A = b.spotAt(s0, d0);
      const B = b.spotAt(s1, d1);
      const C = b.spotAt(s1, w1);
      const D = b.spotAt(s0, w0);
      const uv = (s, d) => [(run + s) / 2, (d - STONE) / 2];
      const pts = [A, B, C, D].map((p) => lift(p, height));
      const t = [uv(s0, d0), uv(s1, d1), uv(s1, w1), uv(s0, w0)];
      const flip = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0;
      if (flip) {
        pts.reverse();
        t.reverse();
      }

      slab.fan(pts, up(...A), white, t);
      const back = b.spotAt((s0 + s1) / 2, Math.max(d0, d1) + 0.5);
      const out = [back[0], lift(back, 0)[1], back[1]];
      const rim = height - 0.055;
      face(kerb, lift(A, rim), lift(B, rim), lift(B, height), lift(A, height), out, pale);
      face(kerb, lift(A, -0.02), lift(B, -0.02), lift(B, rim), lift(A, rim), out, earth);
    }

    for (const s of [0, b.long]) {
      const o = b.spotAt(s ? s + 0.3 : -0.3, 0.08);
      const out = lift(o, 0.05);
      face(
        kerb,
        at(s, 0, -0.06),
        at(s, STONE, -0.06),
        at(s, STONE, height),
        at(s, 0, height),
        out,
        pale,
      );
    } // the ends of the stones that still stand

    for (const k of b.stones) {
      const mid = (k.s0 + k.s1) / 2;
      const half = (k.s1 - k.s0) / 2;
      const c = Math.cos(k.roll);
      const S = Math.sin(k.roll); // leans over its lower outer edge
      block(
        (i, y, j) => {
          const wear = y > 0 ? 0.008 : 0;
          const d = j > 0 ? STONE - wear : j < 0 ? wear : 0;
          const h = y > 0 ? height + 0.06 : 0;
          return at(
            mid + i * (half - wear),
            d * c - h * S - k.out + i * half * k.turn,
            d * S + h * c - 0.06 - k.down,
          );
        },
        k.tone < 0.5 ? grey : dark,
        dark,
      );
    }

    for (const [i, q] of b.bits.entries()) {
      const c = Math.cos(q.turn);
      const S = Math.sin(q.turn);
      const base = q.d > 0 ? FLOOR - 0.006 : -0.004;
      const odd = (a, m) => {
        const v = Math.sin((i * 7.3 + a * 3.1 + m * 12.7 + b.x) * 91.7) * 43758.5;
        return v - Math.floor(v) - 0.5;
      };

      block(
        (x, y, z) => {
          const n = x * 2 + z * 3 + y * 5;
          const X = q.l * (x * (y > 0 ? 0.82 : 1) + odd(n, 1) * 0.4);
          const Z = q.w * (z * (y > 0 ? 0.8 : 1) + odd(n, 2) * 0.4);
          const g = [q.x + X * c + Z * S, q.z - X * S + Z * c];
          return lift(
            g,
            base +
              (y + 1) * q.h * (1 + odd(n, 3) * 0.35) +
              X * Math.sin(q.tilt) * (y > 0 ? 1 : 0.6),
          );
        },
        q.slab ? pale : i % 3 ? grey : dark,
        dark,
      );
    }

    for (const line of b.cracks) {
      for (let i = 1; i < line.length; i++) {
        const [s0, d0] = line[i - 1];
        const [s1, d1] = line[i];
        const l = Math.hypot(s1 - s0, d1 - d0);
        const w = (q) => 0.0075 * (1 - q / line.length);
        const n = [(d1 - d0) / l, -(s1 - s0) / l];
        const P = [
          [s0 - n[0] * w(i - 1), d0 - n[1] * w(i - 1)],
          [s1 - n[0] * w(i), d1 - n[1] * w(i)],
          [s1 + n[0] * w(i), d1 + n[1] * w(i)],
          [s0 + n[0] * w(i - 1), d0 + n[1] * w(i - 1)],
        ].map((q) => at(q[0], q[1], height + 0.004));
        face(kerb, ...P, at(s0, d0, 0), crack);
      }
    }
  }

  // The earth in the hole and what has spilled into the street, as flat pieces: four corners [x, z,
  // how thin the gravel lies there], a height and how dark it is.
  function dirt(b) {
    const out = [];
    for (let i = 1; i < b.edge.length; i++) {
      const [s0, d0] = b.edge[i - 1];
      const [s1, d1] = b.edge[i];
      const far = (s) =>
        -(0.1 + 0.3 * Math.sin(Math.PI * clamp(s / b.long, 0, 1)) ** 0.7) *
        (0.75 + 0.5 * Math.abs(Math.sin(s * 7 + b.x)));
      const p = (s, d, thin = 0) => [...b.spotAt(s, d), thin];
      const add = (q, h, tone) => {
        const [a, c, , e] = q;
        out.push([
          (c[0] - a[0]) * (e[1] - a[1]) - (c[1] - a[1]) * (e[0] - a[0]) < 0 ? q : q.reverse(),
          h,
          tone,
        ]);
      };

      add([p(s0, -0.01), p(s1, -0.01), p(s1, d1), p(s0, d0)], FLOOR, 0.5);
      add([p(s0, far(s0), 1), p(s1, far(s1), 1), p(s1, 0, 0.35), p(s0, 0, 0.35)], 0.016, 0.8);
    }

    return out;
  }

  const Curbs = { plan, level, rubble, draw, dirt };
  if (typeof module !== 'undefined') {
    module.exports = { Curbs };
  } else {
    root.Curbs = Curbs;
  }
})(typeof window === 'undefined' ? globalThis : window);
