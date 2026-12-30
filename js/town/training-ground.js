// The small football ground among the shacks in the south, at the end of the street that runs down
// from the start. It came later than the first replays, and it took the place of a row of shacks:
// their front walls (see walls.js) still stop a car and turn people back, exactly where they were.
// Only the picture shows a low wall with a wire fence there instead, and the pitch behind it. So
// nothing that anybody in town does has changed, and older replays still fit. What it looks like is
// in js/scenery/training-ground/.
//
// Places are [to the right, out to the street] in metres, for somebody who stands in the street and
// looks at it. [0, 0] is halfway between both ends of the fence.

import { isInside } from './curves.js';

const PLACE = { x: 148.45, z: 297.78 };
const TURN = Math.atan2(-0.2385, -0.9711); // which way the ground looks out, to the north here
const COS = Math.cos(TURN);
const SIN = Math.sin(TURN);

/** The foot of the old walls, corner by corner, from west to east. */
const FRONT = [
  [135.56, 302.61],
  [142.26, 300.94],
  [141.9, 299.4],
  [142.75, 299.21],
  [143.76, 299.97],
  [146.13, 300.45],
  [148.48, 299.85],
  [150, 298.58],
  [150.68, 299.77],
  [152.88, 296.87],
  [155.54, 296.09],
  [161.33, 294.49],
];
const SAME_PLACE = 0.02; // metres

const PITCH = { left: -11.6, right: 11.6, near: -4.6, far: -17.4 }; // the lines
const GOAL = { width: 3.6, height: 2, depth: 1, out: (PITCH.near + PITCH.far) / 2 };
const BACK = -20.4; // the wall at the far end
const SIDE = 13.2; // how far the walls at both sides are from the middle

/** From a place on the ground to [x, z] in the town. */
function placeOnGround([right, out]) {
  return [PLACE.x + right * COS + out * SIN, PLACE.z - right * SIN + out * COS];
}

/** The other way round. */
function groundPlaceOf([x, z]) {
  const [dx, dz] = [x - PLACE.x, z - PLACE.z];
  return [dx * COS - dz * SIN, dx * SIN + dz * COS];
}

/** Everything inside the fence and the walls. */
const area = [...FRONT, placeOnGround([-SIDE, BACK]), placeOnGround([SIDE, BACK])];

const isCorner = (point) =>
  FRONT.some(([x, z]) => Math.hypot(point[0] - x, point[1] - z) < SAME_PLACE);

const trainingGround = {
  ...PLACE,
  turn: TURN,
  front: FRONT,
  area,
  middle: placeOnGround([0, GOAL.out]),
  /** Is this one of the walls that the fence stands for? */
  isFence: ({ a, b }) => isCorner(a) && isCorner(b),
};

/** Is this place on the ground? The sky is open there, though "city.inside" says it is a house. */
const isOnTrainingGround = ({ def }, x, z) =>
  !!def.trainingGround && isInside(def.trainingGround.area, x, z);

export {
  BACK,
  FRONT,
  GOAL,
  PITCH,
  SIDE,
  groundPlaceOf,
  isOnTrainingGround,
  placeOnGround,
  trainingGround,
};
