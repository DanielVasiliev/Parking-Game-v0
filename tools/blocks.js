// Cuts the houses out of the street plan (js/town/street-plan.js) and writes them to js/town/house-blocks.js, with the
// sidewalks and the fronts of the shops.
//
//     node tools/blocks.js        needs polygon-clipping (npm install polygon-clipping, not part of the game)

import fs from 'node:fs';
import path from 'node:path';
import clip from 'polygon-clipping';
import { beside, isInside, withPointEvery } from '../js/town/curves.js';
import * as Plan from '../js/town/street-plan.js';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const close = (p) => [...p, p[0]];
const shape = (p) => [close(p)];
const area = (p) =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;
const disc = ([x, z], r) =>
  Array.from({ length: 14 }, (_, i) => [
    x + r * Math.cos((i * Math.PI) / 7 + 0.2),
    z + r * Math.sin((i * Math.PI) / 7 + 0.2),
  ]);
const strips = {};
for (const k in Plan.ways) {
  const p = Plan.path[k];
  const w = Plan.ways[k].wide;
  strips[k] = clip.union(
    shape(Plan.strip(p, w)),
    shape(disc(p[0], w / 2 - 0.05)),
    shape(disc(p.at(-1), w / 2 - 0.05)),
  );
}

const open = [...Object.values(Plan.squares), Plan.yard].map(shape);
const stairs = shape(Plan.strip([Plan.steps.a, Plan.steps.b], Plan.steps.wide));
const plinths = Plan.landmarks.map((l) => {
  const [a, b] = l.n;
  const P = (s, o) => [l.x - b * s + a * o, l.z + a * s + b * o];
  const w = l.w / 2 - 0.02;
  return shape([P(-w, -3), P(w, -3), P(w, l.step), P(-w, l.step)]);
}); // the steps of the big buildings stand on the street
const street = clip.difference(clip.union(...Object.values(strips), ...open, stairs), ...plinths);
const [x0, z0, x1, z1] = [-120, -40, 460, 370];
const mid = 150;
const land = clip.difference(
  shape([
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ]),
  street,
);
let blocks = land
  .flatMap((p) =>
    p.length > 1
      ? [
          [x0, mid],
          [mid, x1],
        ].flatMap(([a, b]) =>
          clip.intersection(
            p,
            shape([
              [a, z0],
              [b, z0],
              [b, z1],
              [a, z1],
            ]),
          ),
        )
      : [p],
  )
  .map((p) => p[0].slice(0, -1))
  .filter((p) => Math.abs(area(p)) > 60);
const fronts = Plan.landmarks.flatMap((l) => {
  const [a, b] = l.n;
  const P = (s, o) => [l.x - b * s + a * o, l.z + a * s + b * o];
  return [-1, 1].flatMap((s) => [P((s * l.w) / 2, 0), P((s * l.w) / 2, l.step)]);
});
const fixed = (p) => fronts.some((q) => near(p, q) < 0.3);
const tidy = (p) => {
  let out = p;
  for (let go = true; go;) {
    go = false;
    out = out.filter((a, i) => {
      if (go) {
        return true;
      }

      const b = out[(i + 1) % out.length];
      const c = out[(i + out.length - 1) % out.length];
      const l = near(b, c);
      const off = l
        ? Math.abs((a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0])) / l
        : 0;
      if (!fixed(a) && ((near(a, b) < 1.2 && !fixed(b)) || off < 0.03)) {
        go = true;
        return false;
      }

      return true;
    });
  }

  return out;
};

// Corners of houses at a crossing are cut off, more where they are sharp.
const corners = (p) => {
  const way = Math.sign(area(p));
  return p.flatMap((q, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const b = p[(i + 1) % p.length];
    const u = [a[0] - q[0], a[1] - q[1]];
    const v = [b[0] - q[0], b[1] - q[1]];
    const l = Math.hypot(...u);
    const m = Math.hypot(...v);
    const c = (u[0] * v[0] + u[1] * v[1]) / l / m;
    const out = (u[0] * v[1] - u[1] * v[0]) * way < 0;
    if (
      !out ||
      c < -0.5 ||
      fixed(q) ||
      [q[0] - x0, q[0] - x1, q[0] - mid, q[1] - z0, q[1] - z1].some((d) => Math.abs(d) < 0.01)
    ) {
      return [q];
    }

    const d = Math.min(c > 0.45 ? 3 : 2.3, l * 0.45, m * 0.45);
    return [
      [q[0] + (u[0] / l) * d, q[1] + (u[1] / l) * d],
      [q[0] + (v[0] / m) * d, q[1] + (v[1] / m) * d],
    ];
  });
};

blocks = blocks.map(tidy).map(corners);
// the two halves of the land meet here: both keep the point where the seam reaches the street
const seam = blocks.flat().filter((q) => Math.abs(q[0] - mid) < 0.01);
blocks = blocks.map((p) =>
  p.flatMap((q, i) => {
    const b = p[(i + 1) % p.length];
    const on = (v) => Math.abs(v[0] - mid) < 0.01;
    if (on(q) === on(b)) {
      return [q];
    }

    const far = on(q) ? b : q;
    const lost = seam.find((v) => near(v, far) < 1.5 && !p.some((w) => near(w, v) < 0.01));
    return lost ? [q, lost] : [q];
  }),
);
const plot = { shape: Plan.stationPlot };
for (const d of [...Plan.dents, plot]) {
  blocks = blocks.flatMap((p) => {
    if (!clip.intersection(shape(p), shape(d.shape)).length) {
      return [p];
    }

    const first = p[0];
    const cut = clip.difference(shape(p), shape(d.shape)).map((q) => q[0].slice(0, -1));
    return cut.map((q) => {
      if (area(q) * area(p) < 0) {
        q.reverse();
      }

      const k = Math.max(
        0,
        q.findIndex((a) => near(a, first) < 0.001),
      );
      return [...q.slice(k), ...q.slice(0, k)];
    });
  });
} // yards and alleys among the shacks keep their sharp corners, and so does the plot of the gas station

// A shop needs a straight piece of wall: the bend within its front is taken out.
const shops = [];
for (const t of Plan.trades) {
  const named = typeof t[0] === 'string';
  const [kind, w = 4.2] = named ? t.slice(3) : t.slice(1);
  const at = named
    ? ((o) => [o.x, o.z])(
        Plan.placeOn(t[0], t[1], ((t[2] === 'r' ? 1 : -1) * Plan.ways[t[0]].wide) / 2),
      )
    : t[0];
  let best = null;
  blocks.forEach((p, k) =>
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const l = near(a, b);
      const s = Math.max(
        0,
        Math.min(l, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / l),
      );
      const q = [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l];
      const d = near(q, at);
      if (!best || d < best.d) {
        best = { d, k, i, s, q };
      }
    }),
  );
  const p = blocks[best.k];
  const n = p.length;
  const half = w / 2 + 0.75;
  const walk = (dir) => {
    let i = best.i;
    let left = half;
    let from = best.q;
    for (;;) {
      const j = dir > 0 ? (i + 1) % n : i;
      const d = near(from, p[j]);
      if (d >= left) {
        return {
          i,
          at: [
            from[0] + ((p[j][0] - from[0]) * left) / d,
            from[1] + ((p[j][1] - from[1]) * left) / d,
          ],
        };
      }

      left -= d;
      from = p[j];
      i = (i + dir + n) % n;
    }
  };

  const A = walk(-1);
  const B = walk(1);
  const gone = new Set();
  for (let i = A.i; i !== B.i; i = (i + 1) % n) {
    gone.add((i + 1) % n);
  }

  if ([...gone].some((i) => fixed(p[i]))) {
    console.warn('front of a big building in the way:', t.join(' '));
  }

  const out = [];
  for (let i = 0; i < n; i++) {
    if (!gone.has(i)) {
      out.push(p[i]);
    }

    if (i === A.i) {
      out.push(A.at, B.at);
    }
  }

  if (A.i !== B.i && gone.has(A.i)) {
    console.warn('odd corner', t.join(' '));
  }

  const L = near(A.at, B.at);
  if (best.d > 2 || L < w + 0.9) {
    console.warn('shop does not fit:', t.join(' '), best.d.toFixed(1), L.toFixed(1));
  }

  blocks[best.k] = out.filter((a, i) => {
    const b = out[(i + 1) % out.length];
    return near(a, b) > 0.3 || [A.at, B.at].some((q) => q === a);
  });
  shops.push({ x: (A.at[0] + B.at[0]) / 2, z: (A.at[1] + B.at[1]) / 2, w, kind });
}

// Sidewalks: along the wall, wherever no other way or square opens.
const walks = [];
const inside = (shapes, q) =>
  shapes.some((m) => (Array.isArray(m[0][0][0]) ? m : [m]).some((p) => isInside(p[0], ...q)));
for (const k in Plan.ways) {
  for (const side of Plan.ways[k].walk || '') {
    const dir = side === 'r' ? 1 : -1;
    const wide = 1.4;
    const line = withPointEvery(beside(Plan.path[k], dir * (Plan.ways[k].wide / 2 - wide)), 1);
    const others = [
      ...Object.entries(strips)
        .filter(([n]) => n !== k)
        .map((e) => e[1]),
      ...open,
      shape(Plan.stationPlot),
    ];
    let run = [];
    const flush = () => {
      if (run.length > 5) {
        const kerb = run.filter(
          (_, i) => i === run.length - 1 || (i % 4 === 0 && i < run.length - 2),
        );
        walks.push({ height: 0.13, kerb, wall: beside(kerb, dir * (wide + 0.25)) });
      }

      run = [];
    };

    for (const q of line) {
      if (inside(others, q)) {
        flush();
      } else {
        run.push(q);
      }
    }

    flush();
  }
}

// Both ends of a sidewalk belong to a building: it goes on to the corner, turns with the wall and
// ends in a rounded kerb. Where two of them reach the same corner, or stop a few steps apart along
// the same wall, they become one.
const WALK = 1.4;
const IN = 0.25;
const along = (p) => {
  const at = [0];
  p.forEach((q, i) => at.push(at[i] + near(q, p[(i + 1) % p.length])));
  return at;
};

const rims = blocks.map((p) => ({ p, at: along(p), out: Math.sign(area(p)) || 1 }));
const edge = (r, s) => {
  const L = r.at.at(-1);
  s = ((s % L) + L) % L;
  let i = 0;
  while (i < r.p.length - 1 && r.at[i + 1] <= s) {
    i++;
  }

  const a = r.p[i];
  const b = r.p[(i + 1) % r.p.length];
  const l = near(a, b) || 1;
  const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  let n = [u[1], -u[0]];
  if (isInside(r.p, (a[0] + b[0]) / 2 + n[0] * 0.02, (a[1] + b[1]) / 2 + n[1] * 0.02)) {
    n = [-n[0], -n[1]];
  }

  return { i, u, n, q: [a[0] + u[0] * (s - r.at[i]), a[1] + u[1] * (s - r.at[i])] };
};

const foot = (q) => {
  let best = null;
  for (const r of rims) {
    r.p.forEach((a, i) => {
      const b = r.p[(i + 1) % r.p.length];
      const l = near(a, b);
      if (!l) {
        return;
      }

      const t = Math.max(
        0,
        Math.min(l, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l),
      );
      const d = Math.hypot(
        a[0] + ((b[0] - a[0]) * t) / l - q[0],
        a[1] + ((b[1] - a[1]) * t) / l - q[1],
      );
      if (!best || d < best.d) {
        best = { r, s: r.at[i] + t, d };
      }
    });
  }

  return best;
};

// The strip beside the wall from s, "far" metres on (backwards if way is -1), "reach(t)" wide after
// t metres. Round a corner it fans out.
const strip = (r, s, way, far, reach) => {
  const out = [];
  const put = (q, n, w) =>
    out.push({
      kerb: [q[0] + n[0] * w, q[1] + n[1] * w],
      wall: [q[0] - n[0] * IN, q[1] - n[1] * IN],
    });
  let last = null;
  const stops = new Set();
  for (let t = 0; t < far; t += 0.3) {
    stops.add(t);
  }

  stops.add(far);
  const L = r.at.at(-1);
  for (const c of r.at) {
    for (const k of [-L, 0, L]) {
      const t = (c + k - s) * way;
      if (t > 0.02 && t < far - 0.02) {
        stops.add(t);
      }
    }
  }

  for (const t of [...stops].sort((a, b) => a - b)) {
    const e = edge(r, s + way * (t + 1e-4));
    const q = e.q;
    if (last && last.i !== e.i) {
      const a = Math.atan2(last.n[1], last.n[0]);
      let d = Math.atan2(e.n[1], e.n[0]) - a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const n = Math.max(1, Math.ceil(Math.abs(d) / 0.35));
      for (let k = 0; k < n; k++) {
        put(q, [Math.cos(a + (d * k) / n), Math.sin(a + (d * k) / n)], reach(t));
      }
    }

    put(q, e.n, reach(t));
    last = e;
  }

  return out;
};

const turn = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
{
  const ends = [];
  for (const w of walks) {
    for (const last of [false, true]) {
      const P = w.kerb;
      const Q = w.wall;
      const take = () => (last ? [P.at(-1), Q.at(-1)] : [P[0], Q[0]]);
      const cut = () => {
        if (last) {
          P.pop();
          Q.pop();
        } else {
          P.shift();
          Q.shift();
        }
      };

      // back to where there is a wall right beside it
      {
        const f = (l) =>
          l.flatMap((q, i) =>
            i
              ? Array.from({ length: 8 }, (_, k) => {
                  const t = (k + 1) / 8;
                  const a = l[i - 1];
                  return [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t];
                })
              : [q],
          );
        const n = Math.min(4, P.length - 1);
        if (last) {
          P.push(...f(P.splice(-n)));
          Q.push(...f(Q.splice(-n)));
        } else {
          P.unshift(...f(P.splice(0, n)));
          Q.unshift(...f(Q.splice(0, n)));
        }
      }

      const first = take()[0];
      const beside = () => {
        const [k] = take();
        const f = foot(k);
        const e = edge(f.r, f.s);
        return (
          Math.abs(f.d - WALK) < (near(k, first) < 5 ? 0.06 : 0.3) &&
          ((k[0] - e.q[0]) * e.n[0] + (k[1] - e.q[1]) * e.n[1]) / f.d > 0.995
        );
      };

      while (P.length > 3 && !beside()) {
        cut();
      }

      const [k] = take();
      const f = foot(k);
      const b = last ? P.at(-2) : P[1];
      const run = [k[0] - b[0], k[1] - b[1]];
      const l = Math.hypot(...run);
      const e = edge(f.r, f.s);
      const way = run[0] * e.u[0] + run[1] * e.u[1] > 0 ? 1 : -1;
      ends.push({ w, last, r: f.r, s: f.s, d: f.d, way, dir: run.map((v) => v / l) });
    }
  }

  const span = (a, b) => {
    const L = a.r.at.at(-1);
    return a.r === b.r && a.way === -b.way ? ((((b.s - a.s) * a.way) % L) + L) % L : 1e9;
  };

  const add = (e, bits) => {
    const k = bits.map((b) => b.kerb);
    const q = bits.map((b) => b.wall);
    if (e.last) {
      e.w.kerb.push(...k);
      e.w.wall.push(...q);
    } else {
      e.w.kerb.unshift(...k.reverse());
      e.w.wall.unshift(...q.reverse());
    }
  };

  const joined = new Set();
  for (const a of ends) {
    for (const b of ends) {
      if (a === b || a.w === b.w || joined.has(a) || joined.has(b)) {
        continue;
      }

      const far = span(a, b);
      if (far > 9) {
        continue;
      }

      joined.add(a);
      joined.add(b);
      add(a, strip(a.r, a.s, a.way, far, (t) => a.d + ((b.d - a.d) * t) / far).slice(1, -1));
      if (!a.last) {
        a.w.kerb.reverse();
        a.w.wall.reverse();
        for (const e of ends) {
          if (e.w === a.w) {
            e.last = !e.last;
          }
        }
      }

      const B = b.w;
      if (b.last) {
        B.kerb.reverse();
        B.wall.reverse();
        for (const e of ends) {
          if (e.w === B) {
            e.last = !e.last;
          }
        }
      }

      a.w.kerb.push(...B.kerb);
      a.w.wall.push(...B.wall);
      walks.splice(walks.indexOf(B), 1);
      for (const e of ends) {
        if (e.w === B) {
          e.w = a.w;
        }
      }
    }
  }

  for (const e of ends) {
    if (joined.has(e)) {
      continue;
    }

    const L = e.r.at.at(-1);
    const next = (s) =>
      Math.min(...e.r.at.map((c) => ((((c - s) * e.way) % L) + L) % L).filter((v) => v > 0.02));
    let far = 0;
    while (far < 5) {
      const n = next(e.s + e.way * far);
      if (
        turn(
          edge(e.r, e.s + e.way * (far + n / 2)).u.map((v) => v * e.way),
          e.dir,
        ) > 0.3
      ) {
        break;
      }

      far += n;
    }

    if (far > 6) {
      far = 0;
    }

    if (far > 0.05) {
      add(
        e,
        strip(e.r, e.s, e.way, far - 0.01, (t) => e.d + (WALK - e.d) * Math.min(1, t / far)).slice(
          1,
        ),
      );
    }

    const at = e.s + e.way * far;
    const a = edge(e.r, at - e.way * 0.02);
    const b = edge(e.r, at + e.way * 0.02);
    const C = b.q;
    const from = Math.atan2(a.n[1], a.n[0]);
    const R = far > 0.05 ? WALK : e.d;
    let t = R;
    while (t < 5 && near(edge(e.r, at + e.way * t).q, C) < R) {
      t += 0.02;
    }

    const T = edge(e.r, at + e.way * t).q;
    let d = Math.atan2(T[1] - C[1], T[0] - C[0]) - from;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    {
      const w = Math.sign((a.n[0] * a.u[1] - a.n[1] * a.u[0]) * e.way);
      if (d * w < 0) {
        d += w * 2 * Math.PI;
      }
    }

    const m = [a.n[0] + b.n[0], a.n[1] + b.n[1]];
    const l = Math.hypot(...m);
    const q = [C[0] - (m[0] / l) * IN, C[1] - (m[1] / l) * IN];
    add(
      e,
      Array.from({ length: 9 }, (_, k) => ({
        kerb: [C[0] + Math.cos(from + (d * k) / 8) * R, C[1] + Math.sin(from + (d * k) / 8) * R],
        wall: q,
      })),
    );
  }
}

for (const w of walks) {
  for (let i = 1; i < w.kerb.length - 1;) {
    const [a, b, c] = w.kerb.slice(i - 1, i + 2);
    const l = near(a, b);
    const m = near(b, c);
    if (
      l < 0.05 ||
      m < 0.05 ||
      ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / l / m < 0.3
    ) {
      w.kerb.splice(i, 1);
      w.wall.splice(i, 1);
      i = Math.max(1, i - 1);
    } else {
      i++;
    }
  }
} // no tiny steps back where two bits meet

for (const w of walks) {
  w.wall = w.wall.map((q, i) => {
    const k = w.kerb[i];
    const l = near(q, k);
    const at = (t) => [q[0] + ((q[0] - k[0]) / l) * t, q[1] + ((q[1] - k[1]) / l) * t];
    for (let t = 0; t < 1; t += 0.1) {
      if (blocks.some((b) => isInside(b, ...at(t)))) {
        return at(t);
      }
    }

    return q;
  });
} // and no slit beside the wall

const say = (v) => JSON.stringify(v, (_, q) => (typeof q === 'number' ? +q.toFixed(2) : q));
fs.writeFileSync(
  path.join(import.meta.dirname, '../js/town/house-blocks.js'),
  `// Written by tools/blocks.js from js/town/street-plan.js. Do not change by hand.\nexport const blocks = [\n${blocks.map(say).join(',\n')}\n];\nexport const shops = ${say(shops)};\nexport const walks = [\n${walks.map(say).join(',\n')}\n];\n`,
);
const wall = blocks.reduce(
  (s, p) =>
    s +
    p.reduce((t, a, i) => {
      const b = p[(i + 1) % p.length];
      return (
        t +
        (a[0] > x0 + 1 &&
        a[0] < x1 - 1 &&
        b[0] > x0 + 1 &&
        b[0] < x1 - 1 &&
        a[1] > z0 + 1 &&
        b[1] > z0 + 1 &&
        a[1] < z1 - 1 &&
        b[1] < z1 - 1
          ? near(a, b)
          : 0)
      );
    }, 0),
  0,
);
console.log(
  blocks.length,
  'blocks,',
  shops.length,
  'shops,',
  walks.length,
  'sidewalks,',
  Math.round(wall),
  'm of walls',
);
