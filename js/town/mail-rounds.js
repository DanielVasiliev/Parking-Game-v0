// The rounds of the mail vans: closed lines through the town, and the stops on them. At a stop the
// line leaves the lane and runs along the kerb, so that everybody else can pass. No graphics here:
// js/traffic/mail-van.js drives them, js/picture/cars/mail-van.js draws them.
//
// Every stop leaves the traffic and both scored routes free, see test/mail-vans.js. The rounds
// follow the scored routes nowhere: where they share a street, the vans come the other way.

import { easeBetween } from '../numbers.js';
import {
  beside,
  distancesAlong,
  howFarAlong,
  joinLines,
  partOf,
  withPointEvery,
} from './curves.js';
import { lane, lines, stopsOn } from './driving-lines.js';
import { junctions } from './street-plan.js';

const PULL_OVER = 9; // metres from the lane to the kerb, and the same back
const LEVEL = 2.2; // metres before and after the middle of a stop that are straight

// Metres, kilograms. "radius" is that of the wheels.
const VAN = {
  name: 'Mail van',
  length: 3.44,
  width: 1.42,
  height: 1.66,
  mass: 890,
  wheelbase: 2,
  track: 1.17,
  radius: 0.27,
  frontWeight: 0.5,
  // "pipe" is where the exhaust smokes; the rest says where the driver sits, see CARS in cars.js.
  look: {
    pipe: [-0.42, 0.24, 1.74],
    hood: 0.93,
    windscreen: [-1.62, -1.5],
    rearWindow: [1.6, 1.68],
    roof: 1.5,
    sill: [0.6, 1],
  },
};

/**
 * Where a van stops, [x, z] of its middle, and the door or mailbox that the mail goes to: its place
 * on the wall and the heading that the wall looks in.
 */
const stop = (van, x, z, heading) => ({
  van,
  letterbox: { x, z, n: [Math.sin(heading), -Math.cos(heading)] },
});

const westernLoop = joinLines(
  [
    lane('corso', junctions.corner, junctions.largo, 8, 15),
    lane('porta', junctions.largo, junctions.gate, 12, 5.5),
    lane('officine', junctions.gate, junctions.south, 5.5, 6.5),
    lane('scalo', junctions.south, junctions.dock, 7.5, 7),
    lane('ponte', junctions.dock, junctions.corner, 7, 7),
  ],
  true,
);

// A van begins at the first stop of its round, where the postman gets out after "wait" seconds.
// "keepsOff" are spots that the van drives through, a little left of the lane, to pass a thing that
// stands close to it.
const ROUNDS = [
  {
    name: 'mail-west',
    way: westernLoop,
    wait: 1.6, // while the player waits at the red light and can see it
    keepsOff: [
      [32.33, 232.1],
      [40.24, 278.8],
      [121.8, 300.4],
    ],
    stops: [
      stop([142.8, 171.2], 145.2, 169.7, -3.082),
      stop([49.9, 186.5], 47.38, 184.82, -3.13),
      stop([90.7, 296.3], 91.3, 300.3, 0.384),
      stop([146.5, 297.1], 144.9, 300.2, 0.2),
      stop([165.2, 174.6], 167.5, 173.3, -2.97),
    ],
  },
  {
    name: 'mail-south',
    way: lines.tintori,
    wait: 9,
    keepsOff: [[179.05, 289.46]],
    stops: [
      stop([150.1, 257.9], 147.58, 263.43, 1.571),
      stop([304.3, 272.7], 304.2, 269.1, -1.926),
      stop([305.8, 224.9], 305.9, 220, -1.875),
      stop([288.2, 163.6], 284.2, 157.4, 2.944),
    ],
  },
  {
    name: 'mail-east',
    way: lines.giro,
    wait: 5,
    keepsOff: [],
    stops: [
      stop([300.7, 112.4], 304.4, 112.8, -0.279),
      stop([341.1, 158.6], 340.7, 161.8, 1.221),
      stop([342.4, 191.5], 339.94, 194.8, 1.864),
      stop([343.1, 228.4], 342.9, 231.6, 1.216),
      stop([333, 283], 330.6, 283.5, 2.569),
    ],
  },
];

/** The way of a round, with a bay for each stop. */
function withBays({ keepsOff, stops, way }) {
  const points = withPointEvery(way, 1);
  const distances = distancesAlong(points);
  const length = distances.at(-1);
  const bays = [...stops.map(({ van }) => van), ...keepsOff].map(([x, z]) => {
    const along = howFarAlong(points, [x, z]);
    const [from, to] = [
      partOf(points, along, along + 0.1)[0],
      partOf(points, along, along + 1).at(-1),
    ];
    const apart = [to[0] - from[0], to[1] - from[1]];
    const right = (z - from[1]) * apart[0] - (x - from[0]) * apart[1];
    return { along, right: right / Math.hypot(...apart) };
  });
  const offsetAt = (along) =>
    bays.reduce((sum, bay) => {
      const direct = Math.abs(along - bay.along);
      const apart = Math.min(direct, length - direct); // it is a closed line
      return sum + bay.right * easeBetween(-apart, -LEVEL - PULL_OVER, -LEVEL);
    }, 0);
  // Each point moves by its own offset, square to the way.
  const shifted = beside(points, 1).map(([x, z], i) => {
    const offset = offsetAt(distances[i]);
    return [points[i][0] + (x - points[i][0]) * offset, points[i][1] + (z - points[i][1]) * offset];
  });
  shifted[shifted.length - 1] = shifted[0];
  return shifted;
}

const mailRounds = ROUNDS.map(({ keepsOff, name, stops, wait, way }) => {
  const line = withBays({ keepsOff, stops, way });
  return {
    name,
    line,
    wait,
    lights: stopsOn(line),
    stops: stops.map(({ letterbox, van }) => ({ letterbox, along: howFarAlong(line, van) })),
  };
});

export { VAN, mailRounds, withBays };
