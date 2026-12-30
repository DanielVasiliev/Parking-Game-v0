// Where the tenements behind the shacks stand: along the lines called "backs" in
// js/town/southern-edge.js, on their outer side, with a gap here and there. A second row, further
// back, shows in the gaps.

import { dice } from '../../numbers.js';
import { isInside, lengthOf, partOf } from '../../town/curves.js';

const MARGIN = 0.3; // metres between two of them
const NEAR_ROW = { behind: 14.6, floors: (chance) => 3 + Math.floor(chance() * chance() * 3.6) };
const FAR_ROW = { behind: 31, floors: (chance) => 5 + Math.floor(chance() * 2.4) };

/** The corners on the ground, with a margin around them. */
const cornersOf = ({ d, n, u, w, x, z }, margin) =>
  [
    [-1, 0],
    [1, 0],
    [1, -1],
    [-1, -1],
  ].map(([side, back]) => {
    const along = side * (w / 2 + margin);
    const out = back * (d + margin) + (back ? 0 : margin);
    return [x + u[0] * along + n[0] * out, z + u[1] * along + n[1] * out];
  });

/** Two boxes are apart if they are so along one of their sides. */
function areApart(one, other) {
  const [corners, otherCorners] = [one, other].map((lot) => cornersOf(lot, MARGIN));
  return [one.u, one.n, other.u, other.n].some((side) => {
    const [a, b] = [corners, otherCorners].map((list) =>
      list.map((corner) => corner[0] * side[0] + corner[1] * side[1]),
    );
    return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
  });
}

/** Behind the station are its track and tunnel, behind other big buildings their yards. */
function isBehind({ w, x, z }, landmark) {
  const [nx, nz] = landmark.n;
  const dx = x - landmark.x;
  const dz = z - landmark.z;
  const along = Math.abs(dx * nz - dz * nx);
  const out = dx * nx + dz * nz;
  return along < landmark.w / 2 + 16 + w / 2 && out < 12 && out > -48;
}

/** Where the training ground is now. */
function isInTheWay(lot, ground) {
  const corners = cornersOf(lot, 1);
  const middle = [0, 1].map((axis) => (corners[0][axis] + corners[2][axis]) / 2);
  const isTaken = ([x, z]) => isInside(ground.area, x, z);
  const isInHouse = ([x, z]) => isInside(corners, x, z);
  return [...corners, middle].some(isTaken) || ground.area.some(isInHouse);
}

/** The houses that stood there look over its far wall now. */
function moveBehind(lot, ground) {
  while (isInTheWay(lot, ground)) {
    lot.x -= Math.sin(ground.turn) * 0.5;
    lot.z -= Math.cos(ground.turn) * 0.5;
  }
}

/** One house beside a line, "from" metres along it. */
function lotBeside(city, { line, side, wide }, from, { behind, floors }, chance) {
  const length = lengthOf(line);
  const w = 9 + chance() * 7;
  const [[x, z], [nextX, nextZ]] = partOf(
    line,
    Math.min(length - 0.6, from + w / 2),
    Math.min(length - 0.1, from + w / 2 + 0.5),
  );
  const step = Math.hypot(nextX - x, nextZ - z) || 1;
  const out = [((nextZ - z) / step) * side, (-(nextX - x) / step) * side];
  const distance = wide / 2 + behind + chance() * 3.4;
  const turn = (chance() - 0.5) * 0.14; // none is quite straight
  const n = [
    out[0] * Math.cos(turn) - out[1] * Math.sin(turn),
    out[0] * Math.sin(turn) + out[1] * Math.cos(turn),
  ];
  return {
    x: x - out[0] * distance,
    z: z - out[1] * distance,
    y: city.smooth(x, z),
    n,
    u: [n[1], -n[0]],
    w,
    d: 9 + chance() * 2.5,
    floors: floors(chance),
  };
}

/**
 * All of them as { x, y, z, n, u, w, d, floors, isFar }: the middle of the front, which way it
 * looks, its width and depth, and the floors above the ground floor.
 */
function findTenementLots(city) {
  const { backs = [], landmarks = [], trainingGround } = city.def;
  const lots = [];
  const chance = dice(8111);
  for (const isFar of [false, true]) {
    for (const back of backs) {
      const length = lengthOf(back.line);
      let from = back.from * length + chance() * 4;
      while (from < back.to * length - 3) {
        const lot = lotBeside(city, back, from, isFar ? FAR_ROW : NEAR_ROW, chance);
        lot.isFar = isFar;
        if (
          lots.every((other) => areApart(lot, other)) &&
          !landmarks.some((landmark) => isBehind(lot, landmark))
        ) {
          lots.push(lot);
        }

        const gap = chance() < 0.34 ? 4 + chance() * 6 : 0.7;
        from += lot.w * 0.92 + gap + (isFar ? 7 + chance() * 12 : 0);
      }
    }
  }

  // Only now, so that all others stay as they were.
  if (trainingGround) {
    lots.forEach((lot) => moveBehind(lot, trainingGround));
  }

  return lots;
}

export { findTenementLots };
