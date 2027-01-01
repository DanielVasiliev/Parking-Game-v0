// The overhead electric cables: from house to house across the main street in a few places, and on two
// poles to the gas station. Each run is a list of what holds it, from one end to the other. On a wall
// that is the seam between two houses nearest to the place given here, where there are no windows.
//
// Poles are solid. Nobody on foot and no driver comes by where they stand, see test/cables.js.

import { gasStation, placeAtStation } from './gas-station.js';
import { pointOn } from './house-fronts.js';

// Metres above the ground, of the highest cable at a wall: all of them run over the wire of the tram.
const HEIGHT = 7.5;
const POLE_HEIGHT = 7.9; // and at a pole
const OFF_WALL = 0.42; // metres
const APART = 0.28; // metres between two cables, one above the other
const CABLES = 3;
const SAG = 0.011; // of the length, in the middle

const wall = (x, z) => ({ x, z });
const pole = (place) => {
  const [x, z] = placeAtStation(place);
  return { x, z, isPole: true };
};

const besideStreet = pole([-8.9, 12.2]);
const behindKiosk = pole([-8.9, -2.8]);
const poles = [besideStreet, behindKiosk];

const cableRuns = [
  // across the western square to the gas station
  [wall(29.7, 180.4), besideStreet, behindKiosk],
  // from the west along the square in front of the bank and on towards the lights
  [
    wall(29.7, 180.4),
    wall(45.5, 195.2),
    wall(63.6, 193.7),
    wall(75.1, 191.4),
    wall(92.8, 186.7),
    wall(101.6, 173.2),
    wall(112.4, 181.5),
  ],
  // from the theatre to the bakery on the corner
  [
    wall(151.7, 170.5),
    wall(167.6, 183.9),
    wall(184, 174.8),
    wall(199.2, 184),
    wall(208.9, 171.9),
    wall(224, 178),
  ],
  // before and behind the market
  [wall(247.3, 165.5), wall(258.9, 177.8)],
  [wall(326, 185), wall(337.4, 172.1)],
];

/** The seam between two houses that is nearest to a place, and the houses there. */
function seamNear(houses, { x, z }) {
  let best = { distance: Infinity };
  for (const house of houses) {
    const [seamX, seamZ] = pointOn(house.wall, house.to);
    const distance = Math.hypot(seamX - x, seamZ - z);
    if (distance < best.distance) {
      best = { distance, house, x: seamX, z: seamZ };
    }
  }

  return best;
}

/** What holds the cables: { x, z, height } and, on a wall, "n", the direction away from it. */
function holdCables(support, houses) {
  if (support.isPole) {
    return { ...support, height: POLE_HEIGHT - 0.25 };
  }

  const { distance, house, x, z } = seamNear(houses, support);
  const { n } = house.wall;
  return {
    ...{ x: x + n[0] * OFF_WALL, z: z + n[1] * OFF_WALL },
    ...{ n, house, distance, height: HEIGHT },
  };
}

const solidPoles = poles.map(({ x, z }) => ({ x, z, hx: 0.13, hz: 0.13, a: -gasStation.turn }));

export {
  APART,
  CABLES,
  OFF_WALL,
  POLE_HEIGHT,
  SAG,
  behindKiosk,
  cableRuns,
  holdCables,
  poles,
  solidPoles,
};
