// The gas station on the square in front of the bank: where it stands and what of it is solid. What
// it looks like is in js/scenery/gas-station/. It lies beside both scored routes and off every way
// that people and cars take in the town.
//
// Places are [to the right, out to the street] in metres, for somebody who stands on the main street
// and looks at it. The middle of the kiosk's front is [0, 0].

const PLACE = { x: 82.6, z: 163 };
const TURN = 0.19; // from looking south, towards the east: the main street runs at this angle

const KIOSK = { width: 5.2, depth: 3 };
const ISLAND = { out: 3.55, width: 4.4, depth: 0.74 }; // the kerb with the pumps
const POSTS = [-1.95, 1.95]; // of the roof, on the island
const AIR = [3.4, -1.1]; // the column with air and water, beside the kiosk
const SIGN = [-1.5, 12.7]; // the tall sign, beside the main street

/** From a place at the station to [x, z] in the town. */
function placeAtStation([right, out]) {
  const cos = Math.cos(TURN);
  const sin = Math.sin(TURN);
  return [PLACE.x + right * cos + out * sin, PLACE.z - right * sin + out * cos];
}

const solid = (place, width, depth) => {
  const [x, z] = placeAtStation(place);
  return { x, z, hx: width / 2, hz: depth / 2, a: -TURN };
};

const gasStation = {
  ...PLACE,
  turn: TURN,
  /** What stops a car, as boxes like those in obstacles.js. */
  solids: [
    solid([0, -KIOSK.depth / 2], KIOSK.width, KIOSK.depth),
    solid([0, ISLAND.out], ISLAND.width, ISLAND.depth),
    solid(AIR, 0.36, 0.36),
    solid(SIGN, 0.24, 0.24),
  ],
};

export { AIR, ISLAND, KIOSK, POSTS, SIGN, gasStation, placeAtStation };
