// Round traffic signs on the walls: no trucks and carts at the mouth of narrow lanes, and a speed
// limit on the main street. Only the streets are chosen by hand. Nobody in town minds the signs.

import { isFlat, isHiddenBy, meetingPoint, wallToTheRight } from './direction-signs.js';
import { streetNet } from './street-net.js';

// Going into this street (1 as it is drawn in street-plan.js, -1 against that) from the corner with
// that one, and the sign there. The pickup's way must stay free of "noCarts".
const PLACES = [
  ['campana', 1, 'corso', 'noCarts'],
  ['monte', 1, 'corso', 'noCarts'],
  ['forno', -1, 'nord', 'noCarts'],
  ['corso', 1, 'campana', 'limit'],
  ['corso', -1, 'fontana', 'limit'],
];
const NEAREST = 3; // points of the street behind the corner, 2 metres apart
const FARTHEST = 26;
const APART = 5; // metres from a direction sign

function placeSign(city, lamps, taken, [way, direction, other, kind]) {
  const { streets } = streetNet();
  const street = streets[way];
  const corner = meetingPoint(street, streets[other]);
  const isTaken = ({ x, z }) =>
    taken.some((thing) => Math.hypot(thing.x - x, thing.z - z) < (thing.w ?? 0) / 2 + thing.apart);
  for (let on = NEAREST; on < FARTHEST; on++) {
    const point = street[corner + direction * on];
    const before = street[corner + direction * (on - 1)];
    const after = street[corner + direction * (on + 1)];
    if (!point || !after) {
      break;
    }

    const length = Math.hypot(after.x - before.x, after.z - before.z);
    const to = [(after.x - before.x) / length, (after.z - before.z) / length];
    const right = [-to[1], to[0]];
    const place = wallToTheRight(city, point, right);
    const isGood =
      place &&
      isFlat(city, place, to, right) &&
      !isTaken(place) &&
      !lamps.some((lamp) => isHiddenBy(lamp, place, to));
    if (isGood) {
      return { ...place, n: [-right[0], -right[1]], to, way, kind };
    }
  }

  return { way, kind, isLost: true };
}

/**
 * Every round sign with its place on the wall: x, z, the direction n out of the wall and "to", the
 * way its readers drive. "lamps" are the lanterns on the walls, "boards" the direction signs.
 */
function placeRoundSigns(city, lamps = [], boards = []) {
  const { courts = [], def, sites = [] } = city;
  const taken = [
    ...[...(def.shops || []), ...sites, ...(def.landmarks || [])].map(({ w, x, z }) => ({
      ...{ w, x, z },
      apart: 0.6,
    })),
    ...courts.map(({ x, z }) => ({ x, z, w: 4, apart: 0.6 })),
    ...boards.filter(({ isLost }) => !isLost).map(({ x, z }) => ({ x, z, apart: APART })),
  ];
  return PLACES.map((place) => placeSign(city, lamps, taken, place)).filter(
    ({ isLost }) => !isLost,
  );
}

export { PLACES, placeRoundSigns };
