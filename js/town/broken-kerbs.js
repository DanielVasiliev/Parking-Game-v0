// Broken kerbs: a few places in town where the edge of the sidewalk has given way. Some kerb
// stones are gone, others lean into the street, the slabs behind them have torn off along a ragged
// line, and what is left of them lies about as rubble. This file works out the shape of all that;
// js/scenery/broken-kerbs.js draws it.
//
// Everything is given in "s", metres along the kerb, and "d", metres from its outer edge towards
// the houses.

import { between as mix, clamp, dice } from '../numbers.js';
import { boxAround } from './place-grid.js';

const STONE_WIDTH = 0.17; // of a kerb stone
const EARTH_HEIGHT = 0.025; // of the earth under the slabs, above the street

// The sidewalk nearest to a place, and which point of its kerb line that is.
function nearestKerb(walks, x, z) {
  let found = null;
  let nearest = 9;
  for (const walk of walks) {
    walk.kerb.forEach(([kerbX, kerbZ], index) => {
      const distance = Math.hypot(kerbX - x, kerbZ - z);
      if (distance < nearest) {
        nearest = distance;
        found = { walk, index };
      }
    });
  }

  return found;
}

// The points of the kerb line between two of its points: { s, p } the place, n the direction from
// there to the houses, and how wide the sidewalk is.
function kerbPoints({ kerb, wall }, first, last) {
  const points = [];
  let s = 0;
  for (let i = first; i <= last; i++) {
    const p = kerb[i];
    const toWall = [wall[i][0] - p[0], wall[i][1] - p[1]];
    const width = Math.hypot(...toWall);
    if (i > first) {
      s += Math.hypot(p[0] - kerb[i - 1][0], p[1] - kerb[i - 1][1]);
    }

    points.push({ s, p, n: [toWall[0] / width, toWall[1] / width], width });
  }

  return points;
}

// Finds the two kerb points around "s", and how far between them it is.
function around(points, s) {
  let i = 1;
  while (i < points.length - 1 && s > points[i].s) {
    i++;
  }

  const [a, b] = [points[i - 1], points[i]];
  return { a, b, part: (s - a.s) / (b.s - a.s) };
}

// The torn edge of the slabs as points [s, d], deepest somewhere near the middle.
function tearSlabs(length, chance) {
  const between = (least, most) => least + (most - least) * chance();
  const deepest = between(0.5, 0.78);
  const middle = between(0.35, 0.65) * length;
  const edge = [[0, STONE_WIDTH]];
  for (let s = between(0.1, 0.2); s < length - 0.1; s += between(0.08, 0.27)) {
    const part = s < middle ? s / middle : (length - s) / (length - middle);
    const depth = (deepest - STONE_WIDTH) * Math.pow(part, 0.5) * between(0.4, 1.12);
    edge.push([s, STONE_WIDTH + depth]);
  }

  edge.push([length, STONE_WIDTH]);
  return edge;
}

// How deep the slabs have torn off at "s".
function tornDepth(edge, s) {
  let i = 1;
  while (i < edge.length - 1 && s > edge[i][0]) {
    i++;
  }

  const [s0, d0] = edge[i - 1];
  const [s1, d1] = edge[i];
  return mix(d0, d1, clamp((s - s0) / (s1 - s0), 0, 1));
}

// The kerb stones that are still there. At least one is missing ("lost") and at least one leans.
function breakStones(points, chance) {
  const count = points.length - 1;
  const lost = 1 + Math.floor(chance() * (count - 1));
  const leansBefore = (lost > 1 && chance() < 0.5) || lost === count - 1;
  const leaning = leansBefore ? lost - 1 : lost + 1;
  const stones = [];
  for (let i = 0; i < count; i++) {
    const start = points[i].s;
    const end = points[i + 1].s;
    const luck = chance();
    const [out, down, roll, turn] = [chance(), chance(), chance(), chance()];
    if (i === lost || (i !== leaning && luck < 0.2)) {
      continue;
    }

    const isLoose = i === leaning || luck < 0.75;
    const isHalf = i !== leaning && luck > 0.55 && luck < 0.75; // broken in two, one part is gone
    const missing = (end - start) * 0.45;
    stones.push({
      start: start + (isHalf && turn < 0.5 ? missing : 0.008),
      end: end - (isHalf && turn >= 0.5 ? missing : 0.008),
      out: isLoose ? 0.02 + 0.06 * out : 0,
      down: isLoose ? 0.015 + 0.05 * down : 0,
      roll: isLoose ? 0.12 + 0.36 * roll : 0,
      turn: isLoose ? (turn - 0.5) * 0.34 : 0,
      tone: out,
    });
  }

  return { stones, lost };
}

// Pieces lying about: s, d, half sizes l, w and h, turn and tilt. First the big ones: a slab in
// the hole and often a kerb stone in the gutter.
function scatterRubble(length, edge, lostAt, chance) {
  const between = (least, most) => least + (most - least) * chance();
  const pieces = [];
  const slabAt = between(0.35, 0.65) * length;
  pieces.push({
    s: slabAt,
    d: Math.max(0.2, tornDepth(edge, slabAt) * 0.55),
    l: between(0.13, 0.19),
    w: between(0.1, 0.15),
    h: 0.026,
    turn: chance() * 3,
    tilt: between(0.12, 0.3),
    isSlab: true,
  });
  if (chance() < 0.6) {
    pieces.push({
      s: lostAt + between(0.1, 0.35),
      d: -between(0.17, 0.27),
      l: between(0.13, 0.2),
      w: 0.075,
      h: 0.055,
      turn: between(-0.7, 0.7),
      tilt: between(-0.1, 0.1),
    });
  }

  const small = 13 + Math.round(length * 4);
  for (let i = 0; i < small; i++) {
    const s = between(-0.15, length + 0.15);
    const size = between(0.018, 0.06) * (chance() < 0.25 ? 1.35 : 1);
    const isInHole = chance() < 0.55 && s > 0.1 && s < length - 0.1;
    pieces.push({
      s,
      d: isInHole
        ? between(0.05, Math.max(0.1, tornDepth(edge, s) - 0.08))
        : -between(0.03, 0.2 + 0.25 * chance()),
      l: size * between(0.9, 1.5),
      w: size,
      h: size * between(0.45, 0.8),
      turn: chance() * 3,
      tilt: between(-0.35, 0.35),
      isSlab: chance() < 0.5,
    });
  }

  return pieces;
}

// Up to three cracks that run from the torn edge into the slabs, as lines of [s, d].
function crackSlabs(edge, widthAt, chance) {
  const between = (least, most) => least + (most - least) * chance();
  const PIECES = 4;
  return edge
    .slice(1, -1)
    .filter((_, i) => i % 3 === 1)
    .slice(0, 3)
    .map(([s, d]) => {
      const line = [[s, d]];
      const far = between(0.3, 0.75);
      const side = between(-0.35, 0.35);
      for (let i = 1; i <= PIECES; i++) {
        line.push([
          s + (side * i) / PIECES + between(-0.05, 0.05),
          Math.min(widthAt(s) - 0.1, d + (far * i) / PIECES),
        ]);
      }

      return line;
    });
}

/**
 * One broken place. "spot" is [x, z, how many pieces of the kerb line are broken]. The same spot
 * always breaks the same way.
 */
function breakKerb(walks, [x, z, count]) {
  const { walk, index } = nearestKerb(walks, x, z);
  const first = clamp(index - (count >> 1), 1, walk.kerb.length - 2 - count);
  const chance = dice((Math.round(x * 131 + z * 977) % 99991) + 7);
  for (let i = 0; i < 9; i++) {
    chance(); // the first throws of similar seeds are alike
  }

  const points = kerbPoints(walk, first, first + count);
  const length = points.at(-1).s;
  /** Turns [s, d] into [x, z]. */
  const spotAt = (s, d) => {
    const { a, b, part } = around(points, s);
    const inside = clamp(part, 0, 1);
    return [
      mix(a.p[0], b.p[0], part) + mix(a.n[0], b.n[0], inside) * d,
      mix(a.p[1], b.p[1], part) + mix(a.n[1], b.n[1], inside) * d,
    ];
  };

  /** How wide the sidewalk is at "s". */
  const widthAt = (s) => {
    const { a, b, part } = around(points, s);
    return mix(a.width, b.width, clamp(part, 0, 1));
  };

  const edge = tearSlabs(length, chance);
  const { stones, lost } = breakStones(points, chance);
  const rubble = scatterRubble(length, edge, points[lost].s, chance);
  for (const piece of rubble) {
    [piece.x, piece.z] = spotAt(piece.s, piece.d);
    piece.radius = Math.sqrt(piece.l * piece.w) * 1.15;
    piece.top = piece.h * 1.9;
  }

  const cracks = crackSlabs(edge, widthAt, chance);
  const box = boxAround(
    points.flatMap(({ p, n }) => [-0.6, 1].map((d) => [p[0] + n[0] * d, p[1] + n[1] * d])),
  );
  box.minX -= 0.3;
  box.maxX += 0.3;
  box.minZ -= 0.3;
  box.maxZ += 0.3;
  return {
    walk,
    firstPoint: first,
    lastPoint: first + count,
    length,
    points,
    edge,
    stones,
    rubble,
    cracks,
    widthAt,
    spotAt,
    box,
    x,
    z,
  };
}

// Turns x and z into { s, d } of a broken place.
function measure({ points }, x, z) {
  let nearest = null;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const length = to.s - from.s;
    const along = [(to.p[0] - from.p[0]) / length, (to.p[1] - from.p[1]) / length];
    const dx = x - from.p[0];
    const dz = z - from.p[1];
    const s = dx * along[0] + dz * along[1];
    const onPiece = clamp(s, 0, length);
    const distance = Math.hypot(dx - along[0] * onPiece, dz - along[1] * onPiece);
    if (!nearest || distance < nearest.distance) {
      const side = Math.sign(dx * from.n[0] + dz * from.n[1]);
      nearest = { distance, s: from.s + s, d: side * distance };
    }
  }

  return nearest;
}

/**
 * How high the sidewalk still is at a point on it that lies in a broken place. "whole" is its
 * height elsewhere.
 */
function heightInBrokenPlace(place, x, z, whole) {
  const { s, d } = measure(place, x, z);
  if (s < 0 || s > place.length) {
    return whole;
  }

  const beyondEdge = tornDepth(place.edge, s) - d;
  if (beyondEdge <= 0) {
    return whole;
  }

  let height = mix(whole, EARTH_HEIGHT, Math.min(1, beyondEdge / 0.04));
  if (d < STONE_WIDTH) {
    for (const stone of place.stones) {
      if (s > stone.start && s < stone.end) {
        height = Math.max(height, whole - stone.down);
      }
    }
  }

  return height;
}

/** What the rubble adds, in the street and in the hole. */
function rubbleHeight(place, x, z) {
  let highest = 0;
  for (const piece of place.rubble) {
    const part = ((x - piece.x) ** 2 + (z - piece.z) ** 2) / (piece.radius * piece.radius);
    if (part < 1) {
      highest = Math.max(highest, piece.top * (1 - part * part));
    }
  }

  return highest;
}

export { EARTH_HEIGHT, STONE_WIDTH, breakKerb, heightInBrokenPlace, rubbleHeight };
