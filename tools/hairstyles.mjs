// The hair of the women at the windows, made in code for tools/window-women.mjs: hair combed over
// the head in one piece, a bun or loose hair, and locks that have come out at the front.
//
// Metres, the woman faces -z. A direction from the middle of the head is [around, up] in degrees:
// 0 looks forward, 90 to her side (+x), 180 back.

import { cross, dot, norm, sub } from './makehuman.mjs';

const DEGREE = Math.PI / 180;
const GROOVE = 0.007; // metres between the highest and the lowest strands of combed hair
const INTO_THE_NAPE = 0.3; // metres that hanging hair comes closer to the neck for each metre down
const STEP = 5; // degrees between the measured points of a head
const mix = (from, to, part) => from + (to - from) * part;
const clamp = (value, least, most) => Math.min(most, Math.max(least, value));
const add = (a, b, times = 1) => a.map((value, i) => value + b[i] * times);
const mixPoint = (a, b, part) => a.map((value, i) => mix(value, b[i], part));
const smooth = (value, from, to) => {
  const part = clamp((value - from) / (to - from), 0, 1);
  return part * part * (3 - 2 * part);
};

const towards = ([around, up]) => [
  Math.sin(around * DEGREE) * Math.cos(up * DEGREE),
  Math.sin(up * DEGREE),
  -Math.cos(around * DEGREE) * Math.cos(up * DEGREE),
];

const anglesOf = ([x, y, z]) => [
  Math.atan2(x, -z) / DEGREE,
  Math.asin(clamp(y / Math.hypot(x, y, z), -1, 1)) / DEGREE,
];

function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The places of the strands in the hair's part of the picture: [left, top, right, bottom], 0 to 1. */
const COMBED = [0, 0, 0.5, 1];
const LOCKS = [0, 1, 2, 3].map((i) => [0.51 + i * 0.075, 0.004, 0.575 + i * 0.075, 0.996]);
const WISPS = [0, 1, 2].map((i) => [0.82 + i * 0.06, 0.004, 0.872 + i * 0.06, 0.996]);

// ---------- the head under the hair

/** Measures how far the skin of the head is from its middle, in every direction, without the ears. */
class Skull {
  constructor({ pos, tri, wt }, neck) {
    this.neck = neck;
    this.middle = [0, neck[1] + 0.112, neck[2] - 0.022];
    const near = [];
    for (let i = 0; i < tri.length; i += 3) {
      const corners = [pos[tri[i]], pos[tri[i + 1]], pos[tri[i + 2]]];
      if (wt[tri[i]][2] + wt[tri[i]][1] > 0.5 && corners[0][1] > neck[1] - 0.05) {
        near.push(corners);
      }
    }

    this.rows = [];
    for (let up = -90; up <= 90; up += STEP) {
      const row = [];
      for (let around = 0; around < 360; around += STEP) {
        row.push(this.measure(towards([around, up]), near));
      }

      this.rows.push(row);
    }

    this.withoutEars();
  }

  measure(way, triangles) {
    let most = 0;
    for (const [a, b, c] of triangles) {
      const e = sub(b, a);
      const f = sub(c, a);
      const p = cross(way, f);
      const size = dot(e, p);
      if (Math.abs(size) < 1e-12) {
        continue;
      }

      const t = sub(this.middle, a);
      const u = dot(t, p) / size;
      const q = cross(t, e);
      const v = dot(way, q) / size;
      const far = dot(f, q) / size;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0002 && far > most) {
        most = far;
      }
    }

    return most || 0.08;
  }

  /** The least and then the most of what is around each place: narrow things vanish. */
  withoutEars() {
    const wide = 5;
    const pass = (choose) => {
      this.rows = this.rows.map((row) =>
        row.map((_, i) => {
          const around = [];
          for (let k = -wide; k <= wide; k++) {
            around.push(row[(i + k + row.length) % row.length]);
          }

          return choose(around);
        }),
      );
    };

    const before = this.rows;
    pass((list) => Math.min(...list));
    pass((list) => Math.max(...list));
    // only at the sides; the face stays as it is
    this.rows = this.rows.map((row, y) =>
      row.map((value, i) => {
        const side = Math.abs(Math.sin(i * STEP * DEGREE));
        return mix(before[y][i], value, smooth(side, 0.6, 0.85));
      }),
    );
    pass((list) => list.slice(wide - 1, wide + 2).reduce((sum, value) => sum + value / 3, 0));
  }

  reach([around, up]) {
    const row = clamp((up + 90) / STEP, 0, this.rows.length - 1.001);
    const column = ((((around % 360) + 360) % 360) / STEP) % (360 / STEP);
    const [y, x] = [Math.floor(row), Math.floor(column)];
    const at = (r, c) => this.rows[r][c % (360 / STEP)];
    return mix(
      mix(at(y, x), at(y, x + 1), column - x),
      mix(at(y + 1, x), at(y + 1, x + 1), column - x),
      row - y,
    );
  }

  /** A place "lift" metres above the skin. */
  place(angles, lift = 0) {
    return add(this.middle, towards(angles), this.reach(angles) + lift);
  }
}

// ---------- shapes

/** Collects the parts of the hair in the lists that tools/makehuman.mjs uses. */
class Hair {
  constructor(skull, level) {
    this.skull = skull;
    this.level = level; // 0 near by, 1 far away
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.wt = [];
    this.tri = [];
  }

  /** What hangs down lies on the chest and moves with it. */
  weights(y) {
    const onHead = clamp((y - this.skull.neck[1] + 0.12) / 0.14, 0, 1);
    const result = new Array(15).fill(0);
    result[2] = onHead;
    result[1] = 1 - onHead;
    return result;
  }

  /** A net of points. "uvAt" gives the place in the picture for (row, column), each 0 to 1. */
  net(points, uvAt, outside) {
    const first = this.pos.length;
    const rows = points.length;
    const columns = points[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const down = sub(points[Math.min(rows - 1, r + 1)][c], points[Math.max(0, r - 1)][c]);
        const over = sub(points[r][Math.min(columns - 1, c + 1)], points[r][Math.max(0, c - 1)]);
        let normal = norm(cross(over, down));
        if (dot(normal, outside(points[r][c], r, c)) < 0) {
          normal = normal.map((value) => -value);
        }

        this.pos.push(points[r][c]);
        this.nor.push(normal);
        this.uv.push(uvAt(r / (rows - 1), c / (columns - 1)));
        this.wt.push(this.weights(points[r][c][1]));
        if (r && c) {
          const d = first + r * columns + c;
          this.side(d - columns - 1, d - columns, d - 1);
          this.side(d - columns, d, d - 1);
        }
      }
    }
  }

  /** A triangle, turned the way its points look: the back of a triangle would be black in the sun. */
  side(a, b, c) {
    const way = cross(sub(this.pos[b], this.pos[a]), sub(this.pos[c], this.pos[a]));
    const looks = add(add(this.nor[a], this.nor[b]), this.nor[c]);
    this.tri.push(...(dot(way, looks) < 0 ? [a, c, b] : [a, b, c]));
  }

  /**
   * Hair combed over the head. "paths" are lists of directions, side by side; "lift" says how many
   * metres the hair stands off at (path 0 to 1, along it 0 to 1, direction). "roots" is where in the picture
   * it begins: from 0.1 on without single strands. "tails" are points that each path goes on with.
   */
  comb(paths, lift, { rows = 16, strands = 3, seed = 1, roots = 0.004, tails } = {}) {
    const far = this.level;
    const throwDice = dice(seed);
    const grooves = paths.map(() => throwDice());
    const every = far ? 3 : 1;
    const chosen = paths.filter((_, i) => i % every === 0 || i === paths.length - 1);
    const count = far ? 7 : rows;
    const columns = chosen.map((path) => {
      const part = paths.indexOf(path) / (paths.length - 1);
      const line = curveOnHead(path);
      const tail = (tails?.[paths.indexOf(path)] ?? []).filter(
        (_, i) => i && (!far || i % 3 === 0),
      );
      const groove = far ? 0 : grooves[paths.indexOf(path)] - 0.5;
      const onHead = Array.from({ length: count + 1 }, (_, row) => {
        const along = row / count;
        const deep = groove * GROOVE * smooth(along, 0, 0.15);
        return this.skull.place(line(along), lift(part, along, line(along)) + deep);
      });
      return [...onHead, ...tail];
    });
    const points = columns[0].map((_, row) => columns.map((line) => line[row]));
    const [left, top, right, bottom] = COMBED;
    this.net(
      points,
      (along, part) => {
        const across = (part * strands) % 2;
        return [
          mix(left + 0.02, right - 0.03, across > 1 ? 2 - across : across),
          mix(top + roots, bottom - 0.01, along),
        ];
      },
      (point) => sub(point, this.skull.middle),
    );
  }

  /** A flat lock along "path", "width" metres wide. "up" is the way its flat side looks. */
  lock(path, width, { picture = LOCKS[0], bulge = 0.25, up, taper = 0.35, until = 1 } = {}) {
    const rows = this.level ? Math.max(3, Math.round(path.length / 3)) : path.length - 1;
    const columns = this.level ? 1 : 3;
    const points = [];
    const outs = [];
    for (let row = 0; row <= rows; row++) {
      const at = (row / rows) * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(at));
      const middle = mixPoint(path[i], path[i + 1], at - i);
      const along = norm(sub(path[Math.min(path.length - 1, i + 2)], path[Math.max(0, i - 1)]));
      const out = norm(up ? up(middle, row / rows) : sub(middle, this.skull.middle));
      const over = norm(cross(along, out));
      const flat = norm(cross(over, along));
      const part = row / rows;
      const size = width * Math.min(1, 0.45 + part * 3) * (1 - taper * smooth(part, 0.55, 1));
      const outwards = dot(flat, out) < 0 ? flat.map((value) => -value) : flat;
      outs.push(outwards);
      points.push(
        Array.from({ length: columns + 1 }, (_, column) => {
          const side = (column / columns) * 2 - 1;
          const raised = this.level ? 0 : (1 - side * side) * bulge * size;
          return add(add(middle, over, (side * size) / 2), outwards, raised);
        }),
      );
    }

    const [left, top, right, bottom] = picture;
    this.net(
      points,
      (along, part) => [mix(left, right, part), mix(top, bottom, along * until)],
      (_, r) => outs[r],
    );
  }

  /** A round, twisted rope of hair. */
  rope(path, thickness, { seed = 1, from = 0.1 } = {}) {
    const around = this.level ? 4 : 8;
    const every = this.level ? 2 : 1;
    const chosen = path.filter((_, i) => i % every === 0 || i === path.length - 1);
    const middle = path.reduce((sum, point) => add(sum, point, 1 / path.length), [0, 0, 0]);
    const throwDice = dice(seed);
    const bumps = Array.from({ length: around }, () => 0.86 + throwDice() * 0.28);
    bumps.push(bumps[0]);
    let side = null;
    const centres = [];
    const points = chosen.map((point, i) => {
      const along = norm(
        sub(chosen[Math.min(chosen.length - 1, i + 1)], chosen[Math.max(0, i - 1)]),
      );
      side = norm(cross(along, side ? cross(side, along) : sub(point, middle)));
      const other = cross(along, side);
      const part = i / (chosen.length - 1);
      const size = thickness(part);
      centres.push(point);
      return bumps.map((bump, k) => {
        const turn = (k / around) * 2 * Math.PI + part * 2.5;
        return add(
          add(point, side, Math.cos(turn) * size * bump),
          other,
          Math.sin(turn) * size * bump,
        );
      });
    });
    const [left, , right] = COMBED;
    this.net(
      points,
      (along, part) => [
        mix(left, right, from + 0.6 * (part > 0.5 ? 2 - 2 * part : 2 * part)),
        mix(0.15, 0.95, along),
      ],
      (point, r) => sub(point, centres[r]),
    );
  }
}

/** A smooth curve through points. */
function curve(points, count) {
  const at = (i) => points[clamp(i, 0, points.length - 1)];
  return Array.from({ length: count + 1 }, (_, k) => {
    const where = (k / count) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(where));
    const t = where - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b.map(
      (value, n) =>
        value +
        0.5 *
          t *
          (c[n] -
            a[n] +
            t * (2 * a[n] - 5 * value + 4 * c[n] - d[n] + t * (3 * (value - c[n]) + d[n] - a[n]))),
    );
  });
}

/** The way along directions, as a function of 0 to 1: the shortest way over the head between them. */
function curveOnHead(path) {
  const line = curve(path.map(towards), 32).map((point) => anglesOf(point));
  const ways = line.map(towards);
  return (part) => {
    const where = part * 32;
    const i = Math.min(31, Math.floor(where));
    return anglesOf(mixPoint(ways[i], ways[i + 1], where - i));
  };
}

// ---------- the parts of the styles

// Where the hair begins, on her side of +x, from the middle of the forehead to the nape.
const HAIRLINE = [
  [0, 37],
  [16, 37.5],
  [32, 35],
  [45, 28],
  [54, 18],
  [62, 8],
  [70, -4],
  [82, 6],
  [98, 14],
  [114, 8],
  [126, -8],
  [138, -26],
  [154, -38],
  [168, -43],
  [180, -44],
];

const onHairline = (part) => {
  const where = part * (HAIRLINE.length - 1);
  const i = Math.min(HAIRLINE.length - 2, Math.floor(where));
  return mixPoint(HAIRLINE[i], HAIRLINE[i + 1], where - i);
};

const mirrored = ([around, up], side) => [around * side, up];

/** Hair parted at the top and combed down over the ears to one place low at the back. */
function parted(hair, to, { fullness = 0.012, seed }) {
  const count = 30;
  for (const side of [-1, 1]) {
    const paths = Array.from({ length: count + 1 }, (_, i) => {
      const part = i / count;
      const over = mix(37, 138, part); // along the parting, from the forehead to the back
      const root = over > 90 ? [180 - side, 180 - over] : [side, over];
      const temple = [mix(33, 176, part), mix(33, 38, part)];
      const beside = [mix(55, 177, part), mix(11, 26, part)];
      const ear = [mix(82, 178, part), mix(-10, 10, part)];
      return [root, ...[temple, beside, ear].map((way) => mirrored(way, side)), to];
    });
    hair.comb(
      paths,
      (part, along) =>
        0.002 +
        fullness * smooth(along, 0, 0.35) * (1 - 0.6 * smooth(along, 0.8, 1)) +
        0.006 * smooth(along, 0, 0.1),
      { strands: 5, seed: seed + side, rows: 18, roots: 0.1 },
    );
    // the hair under it, from the nape up
    const under = Array.from({ length: 13 }, (_, i) => [
      mirrored(onHairline(mix(0.5, 1, i / 12)), side),
      to,
    ]);
    hair.comb(under, (part, along) => 0.001 + 0.009 * smooth(along, 0, 0.4), {
      strands: 2,
      seed: seed + 5 + side,
      rows: 6,
    });
  }
}

/** A loosely wound bun. */
function bun(hair, at, { radius, thick, turns = 2.4, seed }) {
  const { skull } = hair;
  const out = towards(at);
  const base = skull.place(at, thick * 0.55);
  const side = norm(cross([0, 1, 0], out));
  const up = cross(out, side);
  const throwDice = dice(seed);
  const wobble = Array.from({ length: 12 }, () => throwDice() - 0.5);
  const steps = 46;
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const part = i / steps;
    const turn = part * turns * 2 * Math.PI + seed;
    const loose = 1 + 0.16 * wobble[Math.floor(part * 11.9)];
    const size = mix(radius - thick, 0.004, part ** 1.25) * loose;
    const high = mix(0, radius * 0.75, smooth(part, 0.1, 1));
    return add(
      add(add(base, side, Math.cos(turn) * size), up, Math.sin(turn) * size * 0.92),
      out,
      high,
    );
  });
  hair.rope(
    curve(
      path.filter((_, i) => i % 2 === 0),
      52,
    ),
    (part) => thick * mix(1.05, 0.7, part),
    { seed },
  );
  // a strand laid round it
  const band = Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * 2 * Math.PI + 1;
    const size = radius * 0.93;
    return add(add(add(base, side, Math.cos(turn) * size), up, Math.sin(turn) * size), out, -0.004);
  });
  hair.rope(band, () => thick * 0.62, { seed: seed + 2, from: 0.3 });
  if (!hair.level) {
    for (let i = 0; i < 9; i++) {
      const turn = throwDice() * 2 * Math.PI;
      const point = (size, high, more) =>
        add(
          add(add(base, side, Math.cos(turn + more) * size), up, Math.sin(turn + more) * size),
          out,
          high,
        );
      hair.lock(
        curve(
          [
            point(radius * 0.55, radius * 0.7, 0),
            point(radius * 1.02, radius * 0.35, 0.35),
            point(radius * (1.18 + 0.2 * throwDice()), -0.002, 0.8 + 0.4 * throwDice()),
          ],
          6,
        ),
        0.012,
        { picture: WISPS[i % 3], up: (middle) => sub(middle, base), bulge: 0 },
      );
    }
  }
}

/**
 * A lock that has come loose at "from" and hangs down beside the face. "drop" metres long, "curl"
 * how far it swings, "out" metres off the skin.
 */
function looseLock(
  hair,
  from,
  { drop, curl = 0.008, out = 0.008, width = 0.016, forward = 0, waves = 1.4, picture },
) {
  const { skull } = hair;
  const root = skull.place(from, 0.006);
  const side = Math.sign(from[0]) || 1;
  const steps = 14;
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const part = i / steps;
    const swing = Math.sin(part * waves * 2 * Math.PI) * curl * smooth(part, 0.05, 0.5);
    const y = root[1] - drop * part + 0.012 * Math.sin(Math.min(1, part * 4) * Math.PI);
    const point = [
      root[0] + side * swing * 0.6,
      y,
      root[2] - forward * smooth(part, 0, 0.5) + swing,
    ];
    // never into the cheek
    const angles = anglesOf(sub(point, skull.middle));
    const far = Math.hypot(...sub(point, skull.middle));
    const least = skull.reach(angles) + out * smooth(part, 0, 0.25) + 0.002;
    return far < least ? add(skull.middle, towards(angles), least) : point;
  });
  hair.lock(curve(path, 18), width, { picture, bulge: 0.15, taper: 0.6 });
}

/** A lock of several thin ones that don't quite stay together. */
function strands(hair, [around, up], { drop, curl, forward = 0 }) {
  const side = Math.sign(around);
  const one = (i, width, picture) =>
    looseLock(hair, [around + side * (i - 1) * 3.5, up - Math.abs(i - 1) * 2], {
      drop: drop * (1 - 0.17 * i),
      curl: curl * (1 + 0.25 * i),
      forward: forward * (1 - i * 0.4),
      waves: 1.4 - 0.2 * i,
      width,
      picture,
    });
  one(0, 0.02, WISPS[0]);
  one(1, 0.018, LOCKS[1]);
  one(2, 0.018, WISPS[2]);
}

/** Finds the way that hanging hair takes over the neck, the shoulders and the clothes. */
class Hanging {
  constructor(skull, clothes) {
    this.skull = skull;
    this.clothes = clothes;
  }

  /** The surface of the clothes behind (1) or in front of (-1) a place. */
  surface(x, y, way) {
    let most = -0.02;
    for (const [px, py, pz] of this.clothes) {
      if (Math.abs(px - x) < 0.035 && Math.abs(py - y) < 0.03) {
        most = Math.max(most, pz * way);
      }
    }

    return most * way;
  }

  /**
   * From the direction [around, from] on the head to "drop" metres under the neck's joint, "end"
   * metres to the side. "hidden": the part of it that lies under other hair.
   */
  path({ around, from, end, drop, way = 1, lift, hidden = 0 }) {
    const { skull } = this;
    const { middle, neck } = skull;
    const side = Math.sign(around) || 1;
    const steps = 20;
    const top = skull.place([around, from], lift)[1];
    const path = [];
    let least = 0;
    let before = top;
    for (let i = 0; i <= steps; i++) {
      const y = mix(top, neck[1] - drop, i / steps);
      const height = Math.max(y, neck[1] + 0.035);
      const low = Math.max(0, skull.place([around, from], 0)[1] - height);
      const up = from - Math.atan2(low, 0.105) / DEGREE;
      const raised = hidden
        ? mix(-0.008, lift, smooth(i / steps, hidden * 0.4, hidden * 1.3))
        : lift;
      const [sx, , sz] = skull.place([around, clamp(up, -36, 70)], raised);
      // it hangs from where the head is widest and doesn't follow it into the nape
      const far = Math.hypot(sx, sz - middle[2]);
      const wide = Math.max(far, least - (before - y) * INTO_THE_NAPE);
      least = wide;
      before = y;
      const hx = (sx * wide) / far;
      const hz = middle[2] + ((sz - middle[2]) * wide) / far;
      const below = smooth(neck[1] + 0.045 - y, 0, 0.12);
      const x = mix(hx, end * side, below);
      const z = mix(hz, this.surface(x, y, way) + way * (0.008 + lift * 0.5), below);
      path.push([x, y, z]);
    }

    for (let round = 0; round < 4; round++) {
      for (let i = 1; i < steps; i++) {
        for (const axis of [0, 2]) {
          path[i][axis] = (path[i - 1][axis] + 2 * path[i][axis] + path[i + 1][axis]) / 4;
        }
      }
    }

    return path;
  }
}

/** Where hair that hangs from [around, …] ends, in metres to the side. */
const endOf = (around) => 0.135 * Math.sin(((180 - Math.abs(around)) / 96) * 1.45);

/** Hair combed from the forehead over the crown that then falls down the back, in one piece. */
function falling(hair, clothes, { height, length, fullness, inFront = [], seed }) {
  const hanging = new Hanging(hair.skull, clothes);
  const count = 72;
  const LANDS = 6; // degrees up, where it leaves the head
  const lands = [];
  const paths = Array.from({ length: count + 1 }, (_, i) => {
    const turn = (i / count) * 2 - 1;
    const side = turn < 0 ? -1 : 1;
    const part = Math.abs(turn);
    const root = mirrored(onHairline(part * 0.58), side); // the ears stay under it
    const around = side * mix(180, 82, part ** 0.8);
    const over = mirrored([mix(12, 100, part), mix(82, 30, part)], side);
    lands.push(around);
    return [
      root,
      anglesOf(mixPoint(towards(root), towards(over), 0.85)),
      [around, mix(38, 18, part)],
      [around, LANDS],
    ];
  });
  // how far it stands off where it leaves the head: 0 beside the ear, 1 at the back
  const standsOff = (back) => fullness + 0.55 * height * smooth(back, 0.1, 0.8);
  const tails = lands.map((around) =>
    hanging.path({
      around,
      from: LANDS,
      end: endOf(around),
      drop: length - 0.035,
      lift: standsOff((Math.abs(around) - 84) / 96),
    }),
  );
  hair.comb(
    paths,
    (turn, along) => {
      const isTop = 1 - smooth(Math.abs(turn * 2 - 1), 0.15, 0.75);
      const back = (Math.abs(lands[Math.round(turn * count)]) - 84) / 96;
      const crown = fullness + height * mix(0.25, 1, isTop);
      const over = mix(crown, standsOff(back), smooth(along, 0.6, 1));
      return mix(0.001, over, smooth(along, 0, 0.42));
    },
    { strands: 8, seed, rows: 16, roots: 0.045, tails },
  );

  hangingLocks(hair, hanging, {
    length,
    inFront,
    fullness,
    standsOff,
    from: 24,
    ends: 84,
    wave: 0.006,
  });
}

/**
 * Single locks that hang down over the rest, from ear to ear. "from": degrees up where they begin,
 * "ends": how far round they go, "wave": metres that they swing.
 */
function hangingLocks(
  hair,
  hanging,
  { length, inFront = [], fullness, standsOff, from, ends, wave },
) {
  const { middle, neck } = hair.skull;
  let locks = 0;
  const lock = (place, width) => {
    const hidden = 0.22 + 0.3 * Math.abs(Math.sin(locks * 2.4));
    const path = hanging.path({ ...place, from, hidden });
    const phase = place.around;
    path.forEach((point, i) => {
      const loose = smooth(i / 20, 0.25, 0.8) * wave;
      point[0] += Math.sin(i * 0.45 + phase) * loose;
      point[2] +=
        Math.cos(i * 0.45 + phase) * Math.max(0, loose - 0.006) + Math.max(0, loose - 0.006);
    });
    hair.lock(path, width, {
      picture: LOCKS[locks++ % 4],
      bulge: 0.2,
      taper: 0.4,
      up: ([x, y, z]) =>
        y > neck[1] + 0.02
          ? [x, 0, z - middle[2]]
          : [x * (place.way < 0 ? 0.3 : 0.8), 0, (place.way ?? 1) * 0.1],
    });
  };

  for (let around = ends; around <= 360 - ends; around += hair.level ? 24 : 12) {
    const angle = around > 180 ? around - 360 : around;
    lock(
      {
        around: angle,
        end: endOf(angle),
        drop: length + 0.02 * Math.sin(locks * 2.1),
        lift: standsOff(Math.min(around - ends, 360 - ends - around) / (180 - ends)) + 0.003,
      },
      hair.level ? 0.07 : 0.04,
    );
  }

  for (const [around, end, drop] of inFront) {
    lock({ around, end, drop, way: -1, lift: fullness + 0.003 }, hair.level ? 0.06 : 0.036);
  }
}

/**
 * A side parting: the hair rises from it, sweeps over the forehead and the temples and goes back
 * above the ears. "side" is where the parting is, "to" where it is pinned, on either side.
 */
function sideParted(hair, to, { side, height, seed }) {
  const count = 34;
  for (const way of [-1, 1]) {
    const isBig = way !== side; // the larger part falls to the other side
    const paths = Array.from({ length: count + 1 }, (_, i) => {
      const part = i / count;
      const over = mix(40, 128, part) * DEGREE; // along the parting, to the back
      const beside = side * 0.3 * (1 - part) + way * 0.005;
      const root = anglesOf([beside, Math.sin(over), -Math.cos(over)]);
      const temple = [mix(isBig ? 31 : 38, 155, part), mix(isBig ? 32 : 30, 48, part)];
      const turn = [mix(60, 162, part), mix(isBig ? 4 : 9, 36, part)];
      const ear = [mix(95, 166, part), mix(6, 28, part)];
      return [
        root,
        ...[temple, turn, ear].map((angles) => mirrored(angles, way)),
        mirrored(to, way),
      ];
    });
    hair.comb(
      paths,
      (part, along, [, up]) => {
        const edge = mix(0.3, 1, smooth(part, 0, 0.2)); // rolled in at the forehead
        const rise = mix(0.6 * smooth(part, 0, 0.35), 1, smooth(along, 0, 0.25));
        const isHigh = mix(0.38, 1.15, smooth(up, 12, 58));
        return 0.004 + edge * rise * height * isHigh * (1 - 0.5 * smooth(along, 0.8, 1));
      },
      { strands: 6, seed: seed + way, rows: 20, roots: 0.1 },
    );
    const under = Array.from({ length: 13 }, (_, i) => [
      mirrored(onHairline(mix(0.5, 1, i / 12)), way),
      [way * 178, Math.min(30, to[1])],
    ]);
    hair.comb(under, (part, along) => 0.001 + 0.009 * smooth(along, 0, 0.4), {
      strands: 2,
      seed: seed + 5 + way,
      rows: 6,
    });
  }
}

/**
 * Single locks over the front of sideParted. They sweep over the forehead and the temple, each a
 * little lower or higher than the last, and are tucked in above the ear.
 */
function sweptLocks(hair, { side, height, seed }) {
  const { skull } = hair;
  const throwDice = dice(seed);
  for (const way of [-1, 1]) {
    const isBig = way !== side;
    const count = isBig ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const part = (i / (count - 1)) * (isBig ? 1 : 0.55); // 0 is the lowest one
      const jitter = () => 4 * (throwDice() - 0.5);
      const root = anglesOf([side * 0.29 + way * 0.01, 0.72 + 0.2 * part, -0.75 + 0.32 * part]);
      const over = mirrored([mix(isBig ? 24 : 34, 40, part), mix(37, 60, part) + jitter()], way);
      const temple = mirrored([mix(52, 66, part), mix(isBig ? 12 : 16, 40, part) + jitter()], way);
      const low = mirrored([mix(76, 98, part), mix(-3, 28, part) + jitter()], way);
      const end = mirrored([mix(112, 138, part), mix(6, 26, part)], way);
      const line = curve([root, over, temple, low, end].map(towards), 22);
      const path = line.map((point, k) => {
        const along = k / 22;
        const angles = anglesOf(point);
        const isHigh = mix(0.38, 1.15, smooth(angles[1], 12, 58));
        const rise =
          height *
          isHigh *
          mix(0.35, isBig ? 0.95 : 0.48, smooth(part, 0, 0.5)) *
          smooth(along, 0, 0.25);
        return skull.place(
          angles,
          0.007 + rise + 0.007 * Math.sin(along * Math.PI) + 0.002 * (i % 2),
        );
      });
      hair.lock(path, 0.03 + 0.01 * throwDice(), {
        picture: LOCKS[i % 4],
        bulge: 0.16,
        taper: 0.45,
      });
    }
  }
}

/** Flat dark hair on the back of the head, for gaps between what lies over it. */
function backOfHead(hair) {
  const paths = Array.from({ length: 19 }, (_, i) => {
    const around = mix(84, 276, i / 18);
    return [70, 35, 0].map((up) => [around, up]);
  });
  hair.comb(paths, () => 0.005, { strands: 3, seed: 77, rows: 6, roots: 0.1 });
}

/** Curls rolled up and pinned one beside the other at the back of the head. */
function pinnedCurls(hair, { seed }) {
  const { skull } = hair;
  const throwDice = dice(seed);
  const rows = [
    { up: 46, places: [-155, 180, 155] },
    { up: 31, places: [-132, -155, -178, 158, 134] },
    { up: 15, places: [-122, -143, -166, 170, 146, 122] },
    { up: -1, places: [-118, -138, -160, 180, 160, 138, 118] },
  ];
  for (const { places, up } of rows) {
    for (const around of places) {
      const at = [around + 8 * (throwDice() - 0.5), up + 7 * (throwDice() - 0.5)];
      const out = towards(at);
      const radius = 0.024 + 0.008 * throwDice();
      const middle = skull.place(at, radius * 1.05);
      const tilt = (throwDice() - 0.5) * 1.1;
      const flat = norm(cross([0, 1, 0], out));
      const axis = norm(add(flat, cross(out, flat), Math.tan(tilt)));
      const other = norm(cross(axis, out));
      const path = Array.from({ length: 17 }, (_, i) => {
        const turn = (i / 16) * 2.7 * Math.PI;
        const size = radius * (1 - 0.45 * (i / 16));
        return add(add(middle, out, Math.cos(turn) * size), other, Math.sin(turn) * size);
      });
      hair.lock(path, 0.04 + 0.012 * throwDice(), {
        picture: LOCKS[Math.floor(throwDice() * 4)],
        bulge: 0.12,
        taper: 0.3,
        until: 0.85,
        up: (point) => sub(point, middle),
      });
    }
  }
}

/** A fringe swept to one side: locks from the hairline across the forehead. */
function fringe(hair, { side, low, count = 7 }) {
  const { skull } = hair;
  for (let i = 0; i < count; i++) {
    const part = i / (count - 1);
    const from = [side * mix(-22, 22, part), mix(56, 50, part)];
    const over = [side * mix(8, 46, part), mix(low + 13, low + 8, part)];
    const end = [side * mix(58, 78, part), mix(low - 8, low - 16, part)];
    const path = curve([from, over, end].map(towards), 14).map((way, k) =>
      skull.place(
        anglesOf(way),
        0.004 + 0.016 * Math.sin(Math.min(1, k / 11) * Math.PI) + 0.002 * (i % 3),
      ),
    );
    hair.lock(path, 0.03, {
      picture: i % 3 ? LOCKS[i % 4] : WISPS[i % 3],
      bulge: 0.12,
      taper: 0.4,
    });
  }
}

// ---------- the styles

const bothSides = (action) => [-1, 1].forEach(action);

const STYLES = {
  /** A bun high at the back, with locks that have come out at the front and in the nape. */
  looseBun(hair) {
    sideParted(hair, [174, 58], { side: 1, height: 0.024, seed: 11 });
    sweptLocks(hair, { side: 1, height: 0.024, seed: 16 });
    backOfHead(hair);
    bun(hair, [180, 60], { radius: 0.06, thick: 0.021, seed: 3 });
    bothSides((side) => {
      strands(hair, [side * 52, 24], {
        drop: side > 0 ? 0.165 : 0.14,
        curl: 0.012,
        forward: 0.005,
      });
      looseLock(hair, [side * 68, 6], { drop: 0.1, curl: 0.007, width: 0.013, picture: WISPS[2] });
      looseLock(hair, [side * 150, -28], {
        drop: 0.075,
        curl: 0.008,
        width: 0.014,
        picture: WISPS[1],
      });
    });
    looseLock(hair, [172, -34], { drop: 0.07, curl: 0.007, width: 0.014, picture: WISPS[0] });
  },

  /** Parted in the middle, over the ears, with a knot low in the nape. */
  lowKnot(hair) {
    parted(hair, [180, -14], { fullness: 0.013, seed: 21 });
    bun(hair, [180, -14], { radius: 0.05, thick: 0.018, turns: 2, seed: 5 });
    bothSides((side) => {
      looseLock(hair, [side * 50, 30], {
        drop: 0.14,
        curl: 0.01,
        width: 0.013,
        picture: WISPS[side > 0 ? 1 : 2],
      });
    });
  },

  /** Full at the crown, long over the back and one shoulder. */
  overShoulder(hair, clothes) {
    falling(hair, clothes, {
      height: 0.03,
      length: 0.27,
      fullness: 0.013,
      inFront: [
        [86, 0.112, 0.25],
        [78, 0.09, 0.27],
        [96, 0.128, 0.2],
      ],
      seed: 31,
    });
    fringe(hair, { side: 1, low: 21 });
    strands(hair, [-48, 31], { drop: 0.17, curl: 0.01 });
  },

  /** High at the crown, swept back from a side parting, curls pinned at the back, waves below. */
  pinnedCurls(hair, clothes) {
    sideParted(hair, [150, 26], { side: -1, height: 0.048, seed: 41 });
    sweptLocks(hair, { side: -1, height: 0.048, seed: 15 });
    backOfHead(hair);
    pinnedCurls(hair, { seed: 9 });
    hangingLocks(hair, new Hanging(hair.skull, clothes), {
      length: 0.05,
      fullness: 0.014,
      standsOff: (back) => 0.012 + 0.012 * back,
      from: 4,
      ends: 97,
      wave: 0.017,
      inFront: [
        [-100, 0.1, 0.03],
        [102, 0.105, 0.035],
        [-112, 0.125, 0.02],
        [114, 0.13, 0.015],
      ],
    });
    looseLock(hair, [-58, 20], { drop: 0.1, curl: 0.009, width: 0.013, picture: WISPS[1] });
  },
};

/** The hair of a woman: "parts" as from makePerson, "neck" the joint of her head. */
function makeHair(style, parts, neck, level) {
  const skull = (parts.skull ??= new Skull(parts.body, neck));
  const hair = new Hair(skull, level);
  const isLow = ([, y]) => y < neck[1] + 0.02 && y > neck[1] - 0.4;
  const clothes = [...parts.outfit.pos, ...parts.body.pos].filter(isLow);
  STYLES[style](hair, clothes);
  return hair;
}

// ---------- the picture of the strands

/** An SVG picture of strands, "size" pixels wide and high. Dark, with a sheen that comes and goes. */
function strandsPicture(size) {
  const throwDice = dice(7);
  const lines = [];
  const strand = (x0, x1, x2, y0, y1, width, light, opacity = 1) => {
    const colour = [1, 0.86, 0.76].map((tint) => Math.round(light * tint)).join(',');
    const middle = (y0 + y1) / 2;
    lines.push(
      `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}Q${x1.toFixed(1)} ${middle.toFixed(1)} ${x2.toFixed(1)} ${y1.toFixed(1)}" stroke="rgb(${colour})" stroke-width="${width.toFixed(2)}" stroke-opacity="${opacity.toFixed(2)}" fill="none" stroke-linecap="round"/>`,
    );
  };

  const light = () => 8 + 66 * throwDice() ** 2.6;
  const wide = COMBED[2] * size;
  const roots = 0.075 * size; // single strands at the hairline, so that it has no hard edge
  lines.push(`<rect y="${roots}" width="${wide}" height="${size - roots}" fill="rgb(24,20,18)"/>`);
  for (let x = 0; x < wide; x += 2.6) {
    strand(
      x,
      x,
      x + throwDice() * 4 - 2,
      throwDice() * throwDice() * roots * 1.1,
      roots * 1.3,
      1.6 + throwDice() * 1.4,
      20,
    );
  }

  for (let i = 0; i < 620; i++) {
    const x = throwDice() * wide;
    const y = Math.max(roots * 0.8, (throwDice() * 1.4 - 0.4) * size);
    const long = (0.25 + throwDice() * 0.7) * size;
    const drift = () => (throwDice() - 0.5) * 9;
    strand(x, x + drift(), x + drift(), y, y + long, 0.7 + throwDice() * 1.5, light(), 0.75);
  }

  lines.push(`<rect x="${wide}" width="${size - wide}" height="${size}" fill="none"/>`);
  for (const [left, top, right, bottom] of LOCKS) {
    const [from, to] = [left * size, right * size];
    const middle = (from + to) / 2;
    for (let i = 0; i < 95; i++) {
      const place = throwDice() * 2 - 1;
      const x = middle + place * (to - from) * 0.46;
      const end = 1 - 0.42 * Math.abs(place) ** 1.5 * throwDice() - 0.05 * throwDice();
      const gather = middle + place * (to - from) * mix(0.42, 0.2, throwDice());
      strand(
        x,
        x + (throwDice() - 0.5) * 3,
        gather,
        top * size,
        mix(top, bottom, end) * size,
        1.6 + throwDice() * 1.6,
        light(),
      );
    }
  }

  for (const [left, top, right, bottom] of WISPS) {
    const [from, to] = [left * size, right * size];
    const middle = (from + to) / 2;
    for (let i = 0; i < 11; i++) {
      const spread = () => middle + (throwDice() - 0.5) * (to - from) * 0.8;
      strand(
        middle + (throwDice() - 0.5) * (to - from) * 0.45,
        spread(),
        spread(),
        top * size,
        mix(top, bottom, 0.6 + 0.4 * throwDice()) * size,
        3.4 + throwDice() * 2.2,
        light(),
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${lines.join('')}</svg>`;
}

export { makeHair, strandsPicture };
