// Direction signs: small enamel boards on the walls just before a corner that say which way the
// church, the bank and the station are. Only the corners are chosen by hand. The way itself is
// looked up in the street plan, so an arrow cannot point the wrong way.

import { wrapAngle } from '../numbers.js';
import { nearestPoint, streetNet, waysTo } from './street-net.js';

const TEXT = { church: 'CHIESA', bank: 'BANCO DEI COMMERCI', station: 'STAZIONE' };
const GOAL = { church: [96, 68], bank: [87, 156], station: [312, 292] };
// Coming along this way (1 as it is drawn in street-plan.js, -1 against that) up to the corner
// with that one, and what is on the boards. The last one says that a lantern nearby is not in the
// way.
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
const FARTHEST_WALL = 9; // metres to the right of the middle of the street

const routes = {}; // looked up once
const routeTo = (goal) => (routes[goal] ??= waysTo(GOAL[goal]));

// The point of a street where it meets another one.
function meetingPoint(street, other) {
  const gap = (point) => {
    const nearest = nearestPoint(other, point);
    return Math.hypot(nearest.x - point.x, nearest.z - point.z);
  };

  const gaps = street.map(gap);
  return gaps.indexOf(Math.min(...gaps));
}

// The wall to the right of a point in the street: { x, z }, or null if there is none near.
function wallToTheRight(city, point, right) {
  let distance = 1.5;
  while (
    distance < FARTHEST_WALL &&
    !city.inside(point.x + right[0] * distance, point.z + right[1] * distance)
  ) {
    distance += 0.05;
  }

  return distance < FARTHEST_WALL
    ? { x: point.x + right[0] * distance, z: point.z + right[1] * distance }
    : null;
}

// Is the wall there flat and wide enough for a board?
const isFlat = (city, { x, z }, to, right) =>
  [-1, -0.5, 0.5, 1].every(
    (s) =>
      city.inside(x + right[0] * 0.5 + to[0] * s, z + right[1] * 0.5 + to[1] * s) &&
      !city.inside(x - right[0] * 0.6 + to[0] * s, z - right[1] * 0.6 + to[1] * s),
  );

// Does a lantern hang in front of a board there, for somebody who comes along?
const isHiddenBy = (lamp, { x, z }, to) => {
  const dx = lamp.p[0] - x;
  const dz = lamp.p[2] - z;
  return Math.hypot(dx, dz) < 5.5 && dx * to[0] + dz * to[1] < 0.8;
};

/**
 * What a board for "goal" says to somebody at "point" who drives in the direction "to" and has
 * "toCorner" metres to go to the corner.
 */
function boardFor(goal, point, to, toCorner) {
  const { next, distance } = routeTo(goal);
  const ahead = []; // [metres from here, point] on the way there
  let at = point;
  let driven = 0;
  while (driven < toCorner + 16 && next.has(at)) {
    const following = next.get(at);
    driven += Math.hypot(following.x - at.x, following.z - at.z);
    if (driven > 0) {
      ahead.push([driven, following]);
    }

    at = following;
  }

  const first = ahead[0]?.[1] || point;
  const last = ahead.at(-1)?.[1] || point;
  const behindCorner = ahead.find(([metres]) => metres >= toCorner + 3)?.[1] || point;
  const wayOn = [last.x - behindCorner.x, last.z - behindCorner.z];
  const turn = wrapAngle(Math.atan2(wayOn[0], -wayOn[1]) - Math.atan2(to[0], -to[1]));
  const side = turn < 0 ? 'left' : 'right';
  return {
    goal,
    text: TEXT[goal],
    turn,
    arrow: Math.abs(turn) < 0.6 ? 'on' : side,
    isBehind: (first.x - point.x) * to[0] + (first.z - point.z) * to[1] < 0,
    distance: distance.get(point),
  };
}

function placeSign(city, lamps, busy, [way, direction, other, goals, isLampFine]) {
  const { streets } = streetNet();
  const street = streets[way];
  const corner = meetingPoint(street, streets[other]);
  // from close to the corner backwards, until there is a good piece of wall
  for (let back = 3; back < 14; back++) {
    const i = corner - direction * back;
    const point = street[i];
    const before = street[i - direction];
    const after = street[i + direction];
    if (!point || !before || !after) {
      break;
    }

    const length = Math.hypot(after.x - before.x, after.z - before.z);
    const to = [(after.x - before.x) / length, (after.z - before.z) / length];
    const right = [-to[1], to[0]];
    const place = wallToTheRight(city, point, right);
    const isGood =
      place &&
      isFlat(city, place, to, right) &&
      !busy.some((q) => Math.hypot(q.x - place.x, q.z - place.z) < q.w / 2 + 1) &&
      (isLampFine || !lamps.some((lamp) => isHiddenBy(lamp, place, to)));
    if (isGood) {
      const boards = goals
        .map((goal) => boardFor(goal, point, to, back * 2))
        .filter((board) => !board.isBehind && Math.abs(board.turn) < 2.5); // nobody turns round
      return {
        ...place,
        corner: street[corner],
        n: [-right[0], -right[1]],
        to,
        way,
        other,
        boards,
      };
    }
  }

  return { way, other, isLost: true, boards: [] };
}

/**
 * Every sign with its place on the wall: x, z, the direction n out of the wall, "to" the way its
 * readers drive, and the boards from top to bottom. "lamps" are the lanterns on the walls, which
 * should not hang in front of one.
 */
function placeSigns(city, lamps = []) {
  const busy = [
    ...(city.def.shops || []),
    ...(city.courts || []).map((court) => ({ ...court, w: 4 })),
    ...(city.sites || []),
    ...(city.def.landmarks || []),
  ];
  return CORNERS.map((corner) => placeSign(city, lamps, busy, corner));
}

export { TEXT, isFlat, isHiddenBy, meetingPoint, placeSigns, routeTo, wallToTheRight };
