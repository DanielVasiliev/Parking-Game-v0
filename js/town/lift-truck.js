// The truck of the electricity company on the open space in front of the theatre. Its arm lifts two
// workers up to the cables over the main street, see js/scenery/lift-truck.js. It never moves. Nobody
// in town comes by where it stands, and both scored routes pass it at a distance: test/lift-truck.js.

import { SAG, cableRuns, holdCables } from './cables.js';

const LIFT_TRUCK = { length: 4.7, width: 1.76 };
const FEET = 1.08; // metres from the middle to the outside of the legs it stands on
const PLACE = { x: 157.4, z: 187.6, heading: Math.PI / 2 - 0.1 };
const SPAN = [cableRuns[2][0], cableRuns[2][1]]; // the cables they work on
const PART = 0.8; // how far along them
const BESIDE = 0.8; // metres from the cables to the middle of the basket
const BELOW = 1.42; // metres from the highest cable down to the floor of the basket

const liftTruck = {
  ...PLACE,
  ...LIFT_TRUCK,
  crew: 3, // by day
  solid: {
    x: PLACE.x,
    z: PLACE.z,
    hx: FEET,
    hz: LIFT_TRUCK.length / 2,
    a: PLACE.heading,
  },
};

/**
 * Where the basket hangs: { x, y, z, turn, cableUp }. "turn" makes its long side run along the cables,
 * which are then ahead of it (-z), the highest one "cableUp" metres above its floor.
 */
function placeOfBasket(city, houses) {
  const [from, to] = SPAN.map((support) => {
    const { height, x, z } = holdCables(support, houses);
    return { x, y: city.smooth(x, z) + height, z };
  });
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const length = Math.hypot(dx, dz);
  const cableAt = from.y + (to.y - from.y) * PART - 4 * PART * (1 - PART) * SAG * length;
  return {
    x: from.x + dx * PART - (dz / length) * BESIDE,
    y: cableAt - BELOW,
    z: from.z + dz * PART + (dx / length) * BESIDE,
    turn: -Math.atan2(dz, dx),
    cableUp: BELOW,
  };
}

export { BESIDE, LIFT_TRUCK, liftTruck, placeOfBasket };
