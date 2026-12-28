// Direction signs: small enamel boards on the walls just before a corner that say which way the
// church, the bank and the station are. Only the corners are chosen by hand. The way itself is
// looked up in the street plan, so an arrow cannot point the wrong way.
(function (root) {
  'use strict';
  const { path, squares, ways } = root.Plan || require('./plan.js').Plan;
  const { long } = root.Layout || require('./layout.js').Layout;
  const TEXT = { church: 'CHIESA', bank: 'BANCO DEI COMMERCI', station: 'STAZIONE' };
  const GOAL = { church: [96, 68], bank: [87, 156], station: [312, 292] };
  // Coming along this way (1 as it is drawn in plan.js, -1 against that) up to the corner with that
  // one, and what is on the boards. The last one says that a lantern nearby is not in the way.
  const CORNERS = [
    ['sarti', -1, 'corso', ['church', 'bank', 'station'], true],
    ['sarti', -1, 'cardatori', ['church', 'station']],
    ['corso', -1, 'campana', ['church', 'bank']],
    ['corso', 1, 'campana', ['church', 'station']],
    ['corso', -1, 'fontana', ['church', 'bank']],
    ['corso', 1, 'libri', ['station']],
    ['campana', -1, 'corso', ['bank', 'station']],
    ['mura', -1, 'monte', ['bank']],
    ['porta', 1, 'corso', ['bank', 'church']],
    ['fabbri', -1, 'corso', ['bank', 'church']],
    ['officine', -1, 'sarti', ['station']],
    ['ponte', 1, 'tintori', ['station', 'church']],
    ['scalo', -1, 'ponte', ['station']],
    ['nord', 1, 'casa', ['station']],
    ['nord', -1, 'forno', ['church']],
    ['colle', 1, 'vino', ['station']],
    ['ferrovia', 1, 'est', ['station']],
    ['ferrovia', -1, 'est', ['church', 'bank']],
    ['vino', -1, 'libri', ['church', 'bank']],
    ['casa', -1, 'vino', ['church', 'station']],
    ['libri', -1, 'corso', ['bank', 'station']],
  ];
  // The streets as a net of points two metres apart, tied together where they cross or open onto
  // the same square.
  let net = null;

  function streets() {
    if (net) {
      return net;
    }

    const nodes = [];
    const at = {};
    const tie = (a, b) => {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      a.to.push([b, d]);
      b.to.push([a, d]);
    };

    for (const k in path) {
      if (ways[k].foot) {
        continue;
      }

      const p = path[k];
      const d = long(p);
      const all = (at[k] = []);
      let i = 1;
      for (let s = 0; s <= d.at(-1); s += 2) {
        while (i < p.length - 1 && d[i] < s) {
          i++;
        }

        const t = (s - d[i - 1]) / (d[i] - d[i - 1]);
        const q = {
          x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t,
          z: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t,
          way: k,
          s,
          to: [],
        };
        if (all.length) {
          tie(all.at(-1), q);
        }

        all.push(q);
      }

      nodes.push(...all);
    }

    const near = (l, p) =>
      l.reduce((a, b) =>
        Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a,
      );
    for (const k in at) {
      for (const m in at) {
        if (m !== k) {
          for (const e of [at[k][0], at[k].at(-1)]) {
            const q = near(at[m], e);
            if (Math.hypot(q.x - e.x, q.z - e.z) < 7) {
              tie(e, q);
            }
          }
        }
      }
    }

    for (const name in squares) {
      const ring = squares[name];
      const gap = (q) =>
        Math.min(
          ...ring.map((a, i) => {
            const b = ring[(i + 1) % ring.length];
            const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
            const t = Math.max(
              0,
              Math.min(1, ((q.x - a[0]) * (b[0] - a[0]) + (q.z - a[1]) * (b[1] - a[1])) / l),
            );
            return Math.hypot(q.x - a[0] - (b[0] - a[0]) * t, q.z - a[1] - (b[1] - a[1]) * t);
          }),
        );
      const ends = Object.values(at)
        .flatMap((l) => [l[0], l.at(-1)])
        .filter((e) => gap(e) < 9);
      ends.forEach((a, i) =>
        ends.slice(i + 1).forEach((b) => {
          if (a.way !== b.way) {
            tie(a, b);
          }
        }),
      );
    }

    return (net = { nodes, at, near });
  }

  // How far every point is from a place, and which neighbour is on the way there.
  const sought = {};

  function towards(goal) {
    if (sought[goal]) {
      return sought[goal];
    }

    const { nodes, near } = streets();
    const [x, z] = GOAL[goal];
    const far = new Map(nodes.map((n) => [n, 1e9]));
    const next = new Map();
    const open = new Set();
    for (const n of nodes) {
      if (Math.hypot(n.x - x, n.z - z) < 26) {
        far.set(n, Math.hypot(n.x - x, n.z - z));
        open.add(n);
      }
    }

    if (!open.size) {
      const n = near(nodes, { x, z });
      far.set(n, 0);
      open.add(n);
    }

    while (open.size) {
      let a = null;
      for (const n of open) {
        if (!a || far.get(n) < far.get(a)) {
          a = n;
        }
      }

      open.delete(a);
      for (const [b, d] of a.to) {
        if (far.get(a) + d < far.get(b) - 1e-6) {
          far.set(b, far.get(a) + d);
          next.set(b, a);
          open.add(b);
        }
      }
    }

    return (sought[goal] = { far, next });
  }

  const turnOf = (a, b) => {
    const d = Math.atan2(b[0], -b[1]) - Math.atan2(a[0], -a[1]);
    return Math.atan2(Math.sin(d), Math.cos(d));
  };

  // Every sign with its place on the wall: x, z, the direction n out of the wall, "to" the way its
  // readers drive, and the boards from top to bottom. "lamps" are the lanterns on the walls, which
  // should not hang in front of one.
  function place(city, lamps = []) {
    const { at, near } = streets();
    const busy = [
      ...(city.def.shops || []),
      ...(city.courts || []).map((c) => ({ ...c, w: 4 })),
      ...(city.sites || []),
      ...(city.def.landmarks || []),
    ];
    return CORNERS.map(([way, dir, other, goals, fine]) => {
      const line = at[way];
      let meet = null;
      let best = 1e9;
      for (const q of line) {
        const o = near(at[other], q);
        const d = Math.hypot(o.x - q.x, o.z - q.z);
        if (d < best) {
          best = d;
          meet = q;
        }
      }

      const m = line.indexOf(meet);
      for (let back = 3; back < 14; back++) {
        const i = m - dir * back;
        const q = line[i];
        const b = line[i - dir];
        const f = line[i + dir];
        if (!q || !b || !f) {
          break;
        }

        const l = Math.hypot(f.x - b.x, f.z - b.z);
        const to = [(f.x - b.x) / l, (f.z - b.z) / l];
        const right = [-to[1], to[0]];
        let r = 1.5;
        while (r < 9 && !city.inside(q.x + right[0] * r, q.z + right[1] * r)) {
          r += 0.05;
        }

        if (r >= 9) {
          continue;
        }

        const x = q.x + right[0] * r;
        const z = q.z + right[1] * r;
        if (
          ![-1, -0.5, 0.5, 1].every(
            (s) =>
              city.inside(x + right[0] * 0.5 + to[0] * s, z + right[1] * 0.5 + to[1] * s) &&
              !city.inside(x - right[0] * 0.6 + to[0] * s, z - right[1] * 0.6 + to[1] * s),
          )
        ) {
          continue;
        }

        if (busy.some((s) => Math.hypot(s.x - x, s.z - z) < s.w / 2 + 1)) {
          continue;
        }

        if (
          !fine &&
          lamps.some(({ p }) => {
            const s = (p[0] - x) * to[0] + (p[2] - z) * to[1];
            const o = Math.hypot(p[0] - x, p[2] - z);
            return o < 5.5 && s < 0.8;
          })
        ) {
          continue;
        }

        const boards = goals
          .map((goal) => {
            const { next, far } = towards(goal);
            let a = q;
            let went = 0;
            let ahead = [];
            while (went < back * 2 + 16 && next.has(a)) {
              const b = next.get(a);
              went += Math.hypot(b.x - a.x, b.z - a.z);
              if (went > 0) {
                ahead.push([went, b]);
              }

              a = b;
            }

            const e = ahead.at(-1)?.[1] || q;
            const h = ahead.find((v) => v[0] >= back * 2 + 3)?.[1] || q;
            const turn = turnOf(to, [e.x - h.x, e.z - h.z]);
            const first = ahead[0]?.[1] || q;
            return {
              goal,
              text: TEXT[goal],
              turn,
              arrow: Math.abs(turn) < 0.6 ? 'on' : turn < 0 ? 'left' : 'right',
              back: (first.x - q.x) * to[0] + (first.z - q.z) * to[1] < 0,
              far: far.get(q),
            };
          })
          .filter((b) => !b.back && Math.abs(b.turn) < 2.5); // nobody is told to turn round
        return { x, z, corner: meet, n: [-right[0], -right[1]], to, way, other, boards };
      }

      return { way, other, lost: true, boards: [] };
    });
  }

  root.Signs = { place, TEXT, streets, towards };
})(typeof module === 'undefined' ? window : module.exports);
