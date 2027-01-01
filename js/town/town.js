// The town that stands on the street plan (street-plan.js): what drives, walks, stands and hangs
// where. This file puts it together from the files beside it and has the small things itself.
//
// Units are the same everywhere: metres, x to the east, z to the south, headings in radians with 0
// to the north.

import { easeBetween } from '../numbers.js';
import { howFarAlong } from './curves.js';
import * as Driving from './driving-lines.js';
import { solidPoles } from './cables.js';
import { gasStation, stationWorkers } from './gas-station.js';
import { liftTruck } from './lift-truck.js';
import { blocks, shops, walks } from './house-blocks.js';
import { newShops } from './new-shops.js';
import { parked } from './parked-cars.js';
import {
  closurePeople,
  closures,
  closureThings,
  trackBed,
  trackBedSolid,
} from './road-closures.js';
import { visits } from './comings-and-goings.js';
import { mailRounds } from './mail-rounds.js';
import { markings } from './road-markings.js';
import { islandWalks, surfaces, zebras } from './road-surface.js';
import { backs, edgePeople, edgeThings, isAtEdge } from './southern-edge.js';
import { platform } from './station-plan.js';
import {
  bounds,
  dents,
  landmarks,
  laterShops,
  path,
  placeOn,
  publicBuildings,
  stationPlot,
  steps,
  wallsOfPlot,
  ways,
} from './street-plan.js';
import * as Terrain from './terrain.js';
import { tramLine } from './tram-line.js';
import { tramLink } from './tram-link.js';
import { tramLoop } from './tram-loop.js';
import { tramRoute, tramTurn } from './tram-route.js';
import { crossings, laterSignals } from './town-lights.js';
import { clearOfWalls, leavesMouthsFree, leavesRoadFree } from './tidy-up.js';
import { people, rally } from './town-people.js';
import { things } from './town-things.js';
import { trainingGround } from './training-ground.js';

const station = landmarks.find((landmark) => landmark.kind === 'station');

const allThings = [...things.filter(leavesMouthsFree), ...edgeThings, ...closureThings];
clearOfWalls(allThings, parked);
const props = allThings.filter(leavesRoadFree);
for (const thing of props) {
  if (thing.type === 'line' && !thing.high) {
    // a shack is too low for a washing line, so a pole holds it there
    thing.posts = [isAtEdge(...thing.a), isAtEdge(...thing.b)];
  }
}

// Which kind of houses stand where, see STYLES in house-styles.js.
function district(x, z) {
  if (isAtEdge(x, z)) {
    return 'shack';
  }

  const isWorkshops = z > 188 && x < 172 && !(x > 110 && z < 222);
  if (isWorkshops) {
    return 'works';
  }

  const isMainStreet = z > 150 && z < 206;
  const isMarket = x > 262 && z > 150 && z < 225;
  if (isMainStreet || isMarket) {
    return 'main';
  }

  if (x > 172 && z >= 188) {
    return 'folk';
  }

  if (x < 142 && z < 158) {
    return 'hill';
  }

  const isFountain = x > 160 && x < 205 && z > 100 && z <= 150;
  return isFountain ? 'main' : 'upper';
}

// The outline of an alley with one more point in the middle of each side.
const withMiddles = (shape) =>
  shape.flatMap((point, i) => {
    const next = shape[(i + 1) % shape.length];
    return [point, [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]];
  });

// A room built across the winding alley, from wall to wall.
const arch = placeOn('campana', 0.42);
const archEnd = (side) => {
  const half = ways.campana.wide / 2;
  return [arch.x - arch.u[1] * half * side, arch.z + arch.u[0] * half * side];
};

export const Town = {
  ...Terrain,
  bounds,
  blocks,
  landmarks,
  station,
  shops: [...shops, ...laterShops, ...newShops],
  publicBuildings,
  gasStation,
  stationPlot,
  mailRounds,
  visits,
  poles: solidPoles,
  tramLine,
  tramLoop,
  tramLink,
  tramRoute,
  tramTracks: [tramLine, tramLoop, tramLink, tramTurn], // for the picture and the map
  trainingGround,
  liftTruck,
  parked,
  props,
  surfaces,
  zebras,
  markings,
  backs,
  streets: Object.keys(ways).map((name) => ({ line: path[name], ...ways[name] })), // for people on foot
  walks: [platform(station), ...islandWalks, ...walks],
  stairs: [steps],

  // the two scenarios: where to park, and the way there
  bay: Driving.bay,
  home: Driving.home,
  shop: Driving.shop,
  delivery: Driving.delivery,

  traffic: {
    lines: Driving.lines,
    lights: Driving.lights,
    riders: Driving.riders,
    moreCars: Driving.moreCars,
    rally,
    people,
    locals: [...edgePeople, ...closurePeople],
    workers: stationWorkers,
    meets: Object.values(path).flatMap((line) => [line[0], line.at(-1)]),
  },
  // Someone in uniform rides in from the market, stops by the parked cars and writes them up.
  // With at least one ticket given they wait at the "post" until the player is within "near"
  // metres, then ride on to the next stop and work there.
  officer: {
    line: 'patrol',
    type: 'scooter',
    paint: '#46525c',
    arrive: 28,
    near: 13,
    stops: [
      {
        cars: [
          [252, 81.5],
          [249.4, 67],
        ],
        post: [251.4, 78.4, -2.2],
      },
      {
        line: 'beat',
        cars: [
          [167.2, 129.3],
          [170.2, 132.7],
        ],
        beat: [
          [173.4, 128, 2.6],
          [181, 117, 0.4],
          [186, 131, -2],
        ],
      },
    ],
  },

  /** How well off a place is, from 0 to 1: the north is rich, the south is poor. */
  wealth: (x, z) => 1 - easeBetween(z + 9 * Math.sin(x * 0.05), 88, 282),
  district,

  // The dice that cut every street front into houses, see house-fronts.js. The shacks have their
  // own, so after each stretch of them the others go on from here: [x, z, dice, metres since the
  // last lantern].
  rows: {
    start: 168498247,
    again: [
      [11, 192, 433321714, 0],
      [350.87, 167.71, 899380844, 0],
      [319.71, 168.86, 376479008, 1.8028],
      [342.6, 186.01, 989653252, 12.211],
      [22.62, 249.31, 111698072, 11.3418],
      [143.76, 299.97, 1244543890, 12.9595],
      [281, 289.94, 1310043840, 0],
      [253.85, 201.95, 1689493387, 6.7358],
    ],
  },
  // no doors here: something that cannot move stands in front
  walled: [
    [-16.3, 181.5],
    [-14.6, 191.8],
    [362.1, 178.7],
    [364.9, 178.4],
    [367.6, 178.1],
    [366.5, 167.8],
    [361, 168.4],
    [363.8, 168.1],
    [253, 82.6],
    [168.2, 132.2],
    [132.3, 182.7],
    [176.9, 84.9],
    [176.6, 93.5],
    [76.2, 79.6],
    [192.2, 109.4],
    [170.1, 134.3],
    [176.9, 96.6],
    [176.7, 87.7],
    [172, 136.4],
    [77.9, 68.7],
    [22.4, 171.5],
    [165.9, 184.1],
    [121.1, 183],
    [87.1, 245.2],
    ...wallsOfPlot,
  ],

  // Courtyards: roughly where, and what stands in the archway.
  courts: [
    [123.1, 131, 'iron'],
    [152.3, 26.2, 'iron'],
    [202.9, 26.6, 'wood'],
    [231.6, 52.8, 'iron'],
    [37.8, 84.4, 'wood'],
    [322.8, 85.6, 'iron'],
    [234, 134.3, 'none'],
    [189.8, 226, 'wood'],
    [224.3, 230.5, 'iron'],
    [347.6, 197, 'wood'],
    [31.4, 228.2, 'none'],
    [47.1, 143.7, 'iron'],
    [286.7, 146.7, 'wood'],
  ].map(([x, z, gate]) => ({ x, z, gate })),
  sites: [{ x: 109.6, z: 59.3, w: 8 }], // houses behind scaffolding, see js/scenery/scaffolding.js
  gaps: dents.filter((dent) => dent.kind === 'alley').map(({ shape }) => withMiddles(shape)),
  arches: [{ a: archEnd(-1), b: archEnd(1), deep: 3.3 }],
  // where a kerb has broken away: x, z, how many pieces of it, see broken-kerbs.js
  broken: [
    [138.5, 178.4, 5],
    [333.6, 281.8, 6],
    [277.6, 119.8, 5],
    [142.5, 292.4, 5],
    [26.5, 188.8, 4],
    [343.9, 186.5, 5],
    [204.2, 121, 4],
    [242.4, 166.4, 5],
    [191.7, 183.4, 4],
    [151.3, 235.3, 5],
  ],
  // a point on a wall and the height of the bracket
  flags: [
    { x: 66.6, z: 147, y: 7.3, kind: 'country', n: [0, 1] },
    { x: 75.4, z: 147, y: 7.3, kind: 'town', n: [0, 1] },
    { x: 143.6, z: 196, y: 4.6, kind: 'country' },
    { x: 164.8, z: 196, y: 4.6, kind: 'town' },
    { x: 127.71523, z: 85.76901, y: 4.5, kind: 'country' },
    { x: 189.6, z: 108.2, y: 4.5, kind: 'country' },
    { x: 199.8, z: 115.2, y: 4.5, kind: 'town' },
    { x: 321.7, z: 191.6, y: 4.6, kind: 'town' },
  ],

  // The lights: posts, each with a head for every street it serves. "facing" is the way a head looks;
  // those with "isCross" are for the main street, the others for the player. Those of the other
  // crossings are in town-lights.js. Then the z of the player's crossing, and its middle.
  signals: [
    {
      x: 131.6,
      z: 182.7,
      heads: [{ facing: [-0.12, 1] }, { facing: [-1, -0.35], isCross: true }],
    },
    {
      x: 131.2,
      z: 170.7,
      heads: [{ facing: [-0.12, 1] }, { facing: [1, 0.12], isCross: true }],
      isLater: true,
    },
    ...laterSignals,
  ],
  through: 171,
  cross: [129.6, 176],
  crossings, // the others with lights

  // what closes the main street at both ends, and whether a place lies behind that: no errands
  // there
  shut: closures,
  trackBed: { ...trackBed, solid: trackBedSolid },
  beyond: (x, z) =>
    (x < 2 && z > 160 && howFarAlong(path.ponente, [x, z]) > 16) || (x > 361 && z > 150 && z < 240),

  tongue: 'it', // the language people call out in, see sounds/
  seed: 77,
  straight: { x: 180, z: 284 }, // a level, straight stretch to the north from here, for the tests
};
