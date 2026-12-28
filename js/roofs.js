// Roofs of the houses along the streets. Every house covers the ground behind its own front. Where
// two fronts meet at a corner the roofs are cut along the line halfway between them, so they join
// in a hip or a valley, and whatever stands higher shows a closed wall. Positions are (s, v, o), as
// in facade.js: along the wall, up, and out towards the street.
(function () {
  'use strict';
  const T = THREE;
  const OVER = 0.56;
  const PITCH = 0.277;
  const RIDGE = 5;
  const BACK = 9.4;
  // overhang, rise per metre, how far back the ridge lies, the back wall, and the overhang there
  const REAR = 0.32;

  // Before anything is built: which fronts are neighbours, what each roof covers, and which fronts
  // belong to one building. Each entry of the list is [wall, from, to, shops, lamp]; a sixth is
  // added: { cuts, mitre, ridge, back, like } (js/fronts.js already says "like" for a bit of wall
  // that belongs to the house before it).
  function plan(city, list, who) {
    const by = new Map();
    const starts = new Map();
    const ends = new Map();
    for (const h of list) {
      if (!by.has(h[0])) {
        by.set(h[0], []);
      }

      by.get(h[0]).push(h);
    }

    for (const e of by.keys()) {
      starts.set(e.a, e);
      ends.set(e.b, e);
    }

    const block = new Map();
    (city.def.blocks || []).forEach((p, i) => p.forEach((q) => block.set(q, i)));
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    const bend = (e, f) => {
      const c = dot(e.n, f.n);
      const s = dot(e.u, f.n);
      return Math.abs(s) < 0.02 && c > 0 ? 0 : s;
    }; // more than 0: the corner sticks out into the street

    const line = (e, j) => [
      dot(e.u, j.n),
      dot(e.n, j.n),
      (e.a[0] - j.a[0]) * j.n[0] + (e.a[1] - j.a[1]) * j.n[1],
    ]; // how far in front of wall j a point (s, o) of wall e is
    const lots = [
      ...city.courts.map((c) => ({
        x: c.x,
        z: c.z,
        u: c.u,
        n: c.n,
        half: 4.3,
        from: 4.7,
        to: 13.3,
      })),
      ...(city.def.landmarks || []).map((l) => ({
        x: l.x,
        z: l.z,
        u: [l.n[1], -l.n[0]],
        n: l.n,
        half: l.w / 2 + 0.4,
        from: 0,
        to: 24,
      })),
    ];
    const taken = (x, z) =>
      lots.some((l) => {
        const p = [x - l.x, z - l.z];
        const o = -dot(p, l.n);
        return Math.abs(dot(p, l.u)) < l.half && o > l.from && o < l.to;
      });
    // Shacks: a short bit of wall round a corner has no roof of its own to speak of, the shack
    // beside it simply ends there.
    const shack = (e) =>
      city.def.district?.((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2) === 'shack';
    const stub = (e) => e.len < 3.2 && shack(e);
    for (const [e, row] of by) {
      const cuts = [];
      const near = new Set([e]);
      const mitre = [0, 0];
      for (const way of [0, 1]) {
        // to the left and to the right, for as long as the row keeps turning the same way
        let from = e;
        let turn = 0;
        let far = 0;
        for (let k = 0; k < 6; k++) {
          const j = way ? starts.get(from.b) : ends.get(from.a);
          if (!j || near.has(j) || stub(e) || stub(j)) {
            break;
          }

          const t = way ? bend(from, j) : bend(j, from);
          near.add(j);
          if (!t || (turn && Math.sign(t) !== turn)) {
            break;
          }

          turn = Math.sign(t);
          if (!k) {
            mitre[way] = turn;
          }

          const [p, q, r] = line(e, j);
          if (q < -0.97) {
            break;
          }

          cuts.push(turn > 0 ? [p, q - 1, r] : [-p, 1 - q, -r]);
          far += j.len;
          if (far > 12) {
            break;
          }

          from = j;
        }
      }

      const low = shack(e);
      const short = stub(e);
      const least = low ? 0.1 : 0.05;
      const others = city.walls.filter(
        (j) => (low ? j !== e : !near.has(j)) && block.get(j.a) === block.get(e.a),
      ); // shacks stand close: there the walls round the corner count too
      row.forEach((h, i) => {
        const [, s0, s1, own] = h;
        const c = [...cuts];
        if (i || !mitre[0]) {
          c.push([-1, 0, s0 - 0.03]);
        }

        if (i < row.length - 1 || !mitre[1]) {
          c.push([1, 0, -s1 - 0.03]);
        }

        const deep = [s0 + 0.1, (s0 + s1) / 2, s1 - 0.1].map((s) => {
          let best = 60;
          const x = e.a[0] + e.u[0] * s - e.n[0] * 0.05;
          const z = e.a[1] + e.u[1] * s - e.n[1] * 0.05;
          for (const j of others) {
            const v = -dot(e.n, j.n);
            if (v < least) {
              continue;
            }

            const t = ((j.a[0] - x) * j.n[0] + (j.a[1] - z) * j.n[1]) / v;
            if (t < 0.5 || t > best) {
              continue;
            }

            const w = (x - e.n[0] * t - j.a[0]) * j.u[0] + (z - e.n[1] * t - j.a[1]) * j.u[1];
            if (w > 0 && w < j.len) {
              best = t;
            }
          }

          return best;
        });
        const open = Math.min(...deep);
        const ridge = short
          ? 0.7
          : open < 2.4 * RIDGE
            ? Math.min(RIDGE, Math.max(...deep.filter((d) => d < 60)) / 2)
            : RIDGE;
        let back = short || open < 2.4 * RIDGE ? ridge : Math.min(low ? 7 : BACK, open / 2);
        for (let o = ridge + 0.4; o < back + REAR + 0.4 && back > ridge; o += 0.8) {
          for (let s = s0 - 0.4; s < s1 + 0.8; s += 0.8) {
            if (taken(e.a[0] + e.u[0] * s - e.n[0] * o, e.a[1] + e.u[1] * s - e.n[1] * o)) {
              back = ridge;
              break;
            }
          }
        }

        h[5] = {
          like: h[5]?.like,
          cuts: c,
          mitre: [i ? 0 : mitre[0], i < row.length - 1 ? 0 : mitre[1]],
          ridge,
          back,
          court: own.some((q) => q.kind === 'court'),
        };
      });
    }

    // Around a real corner the house is one house: the same height, floors and colour on every side
    // of it.
    const fixed = (h) => h[3].some((q) => q.kind === 'court' || q.kind === 'site');
    const head = (h) => (h[5].like ? head(h[5].like) : h);
    for (const [e, row] of by) {
      const f = starts.get(e.b);
      if (!f || bend(e, f) < 0.3) {
        continue;
      }

      const a = row.at(-1);
      const b = by.get(f)[0];
      const A = head(a);
      const B = head(b);
      if (A === B || fixed(a) || fixed(b) || fixed(A) || fixed(B)) {
        continue;
      }

      const top = who(A);
      const fits = (h) => {
        const low = top.base + top.y0 - who(h).y0;
        return low > 3.4 && low < 4.4;
      };

      if (list.filter((h) => head(h) === B).every(fits)) {
        B[5].like = A;
      }
    }

    return list;
  }

  // What is left of a shape after cutting away the far side of a line [p, q, r]: p*s+q*o+r > 0.
  function cut(shape, [p, q, r]) {
    const out = [];
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length];
      const x = p * a[0] + q * a[1] + r;
      const y = p * b[0] + q * b[1] + r;
      if (x <= 0) {
        out.push(a);
      }

      if ((x < 0 && y > 0) || (x > 0 && y < 0)) {
        const t = x / (x - y);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    return out.filter((a, i) => {
      const b = out[(i + 1) % out.length];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4;
    });
  }

  function shape(roof, s0, s1) {
    const { cuts, ridge, back } = roof;
    const area = (o0, o1) =>
      cuts.reduce(
        (p, c) => (p.length ? cut(p, c) : p),
        [
          [s0 - 30, o0],
          [s1 + 30, o0],
          [s1 + 30, o1],
          [s0 - 30, o1],
        ],
      );
    const range = (o) => {
      let a = s0 - 30;
      let b = s1 + 30;
      for (const [p, q, r] of cuts) {
        const k = -(q * o + r);
        if (p > 1e-6) {
          b = Math.min(b, k / p);
        } else if (p < -1e-6) {
          a = Math.max(a, k / p);
        } else if (k < 0) {
          b = a - 1;
        }
      }

      return [a, b];
    }; // from where to where, at this distance from the wall

    const run = (s) => {
      let a = -1e9;
      let b = 1e9;
      for (const [p, q, r] of cuts) {
        const k = -(p * s + r);
        if (q > 1e-6) {
          b = Math.min(b, k / q);
        } else if (q < -1e-6) {
          a = Math.max(a, k / q);
        } else if (k < 0) {
          b = a - 1;
        }
      }

      return [a, b];
    }; // the same the other way

    const over = (o) =>
      // height above the top of the wall
      o >= -ridge ? (OVER - o) * PITCH - 0.03 : (OVER + 2 * ridge + o) * PITCH - 0.03;
    return {
      area,
      range,
      run,
      over,
      has: (s, o) => cuts.every(([p, q, r]) => p * s + q * o + r <= 0),
    };
  }

  // t: the tools of the house (see facade.js).
  function build(t) {
    const {
      at,
      H,
      s0,
      s1,
      roof: R,
      S,
      N,
      U,
      skins: { roof, wall, trim },
      clay,
      shade,
      wood,
      tube,
      rnd,
      lower,
    } = t;
    const { ridge, back } = R;
    const top = (o) => H + S.over(o);
    const P = ([s, o], v) => at(s, v, o);
    const flat = (sk, pts, n, c, uv) => {
      const a = pts[0];
      const b = pts[1];
      const d = pts[2];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const flip = g[0] * n[0] + g[1] * n[1] + g[2] * n[2] < 0;
      sk.fan(flip ? [...pts].reverse() : pts, n, c, flip ? [...uv].reverse() : uv);
    };

    const slope = (o0, o1, way) => {
      const p = S.area(o0, o1);
      if (p.length > 2) {
        flat(
          roof,
          p.map((q) => P(q, top(q[1]))),
          new T.Vector3(N[0] * PITCH * way, 1, N[2] * PITCH * way).normalize().toArray(),
          clay,
          p.map(([s, o]) => [s / 3.6, (OVER - o) / 3.6]),
        );
      }

      return p;
    };

    const front = slope(-ridge, OVER, 1);
    const behind = back > ridge ? slope(-back - REAR, -ridge, -1) : [];
    {
      const p = S.area(0, OVER);
      if (p.length > 2) {
        flat(
          trim,
          p.map((q) => P(q, H - 0.06)),
          [0, -1, 0],
          wood,
          p.map(([s, o]) => [s, o]),
        );
      }
    }

    // Walls under every open side. Seen from outside the shape, so their light comes from there.
    const keep = wall.top;
    wall.top = H + 2.8;
    const upright = (a, b, sk, foot, c) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz);
      if (l < 0.02) {
        return;
      }

      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n = [dz / l, -dx / l];
      const mid = t.mid;
      if ((m[0] - mid[0]) * n[0] + (m[1] - mid[1]) * n[1] < 0) {
        n = [-n[0], -n[1]];
      }

      flat(
        sk,
        [P(a, foot), P(b, foot), P(b, top(b[1]) - 0.01), P(a, top(a[1]) - 0.01)],
        [U[0] * n[0] + N[0] * n[1], 0, U[2] * n[0] + N[2] * n[1]],
        c,
        [
          [0, foot / 6],
          [l / 6, foot / 6],
          [l / 6, top(b[1]) / 6],
          [0, top(a[1]) / 6],
        ],
      );
    };

    const sides = (o0, o1, sk, foot, c) => {
      const p = S.area(o0, o1);
      if (p.length > 2) {
        p.forEach((a, i) => {
          const b = p[(i + 1) % p.length];
          if (
            Math.abs(a[1] - b[1]) < 1e-3 &&
            (Math.abs(a[1] - o0) < 1e-3 || Math.abs(a[1] - o1) < 1e-3)
          ) {
            return;
          }

          upright(a, b, sk, foot, c);
        });
      }
    };

    sides(0, OVER, trim, H - 0.06, wood);
    sides(-ridge, 0, wall, lower, shade);
    if (back > ridge) {
      sides(-back, -ridge, wall, lower, shade);
      sides(-back - REAR, -back, trim, H + S.over(-back - REAR) - 0.05, wood);
    }

    {
      const o = back > ridge ? -back : -ridge + 0.06;
      const [a, b] = S.range(o);
      if (b - a > 0.05) {
        upright([a, o], [b, o], wall, back > ridge ? -1 : lower, shade);
      }
    }

    wall.top = keep;
    // Half-round tiles over the ridge, and down the hips where both sides are one house.
    const cap = (a, b) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(l / 0.42));
      for (let i = 0; i < n; i++) {
        const p = (k) => {
          const s = a[0] + ((b[0] - a[0]) * k) / n;
          const o = a[1] + ((b[1] - a[1]) * k) / n;
          return [s, top(o) + 0.0, o];
        };

        tube(
          p(i),
          p(i + 1.08),
          0.1 + (i % 2) * 0.006,
          clay.clone().multiplyScalar(0.8 + rnd() * 0.35),
          6,
          roof,
        );
      }
    };

    {
      const [a, b] = S.range(-ridge);
      if (b - a > 0.3) {
        cap([a, -ridge], [b, -ridge]);
      }
    }

    if (R.hip && !t.hut) {
      front.forEach((a, i) => {
        const b = front[(i + 1) % front.length];
        if (
          Math.abs(a[1] - b[1]) > 0.3 &&
          Math.abs(a[0] - b[0]) > 0.02 &&
          (a[0] + b[0]) / 2 > t.mid[0]
        ) {
          cap(...(a[1] > b[1] ? [a, b] : [b, a]));
        }
      });
    }

    return { front, behind };
  }

  window.Roofs = { plan, shape, build, OVER };
})();
