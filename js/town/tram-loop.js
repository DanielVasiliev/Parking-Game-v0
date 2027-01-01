// The tram line between the railway station and the market, with a stop halfway: a loop, because these trams have a cab at
// one end only. From the station up the street to the market, east along the end of the main street,
// and back down the street beside the railway, everywhere the way the cars drive too. The tram on it
// is in js/traffic/loop-tram.js, what it looks like in js/scenery/tram/.
//
// Places are (s, o): metres along the track as the tram drives, and metres to the left of it.

import { Line } from '../traffic/line.js';
import { laterStops } from './town-lights.js';
import { placeAlong } from './tram-line.js';
import { hangersAlong, roundCorner } from './tram-tracks.js';

// The corners between straight pieces of track: [x, z, radius].
const CORNERS = [
  [309.4, 291.8, 11], // out of the square at the station
  [296.6, 260.5, 32],
  [305.2, 234, 34],
  [300.3, 212.5, 12], // on to the market
  [311.3, 200.5, 13],
  [311.3, 183.6, 13],
  [351, 173, 10], // at the traffic lights
  [342, 211, 34],
  [351, 247, 36],
  [332, 291.8, 12],
];
const FARTHEST_WALL = 16.5; // metres

/** A closed line through corners, each rounded with a piece of a circle. */
function roundLoop(corners) {
  const line = corners.flatMap((corner, i) =>
    roundCorner(corners.at(i - 1), corner, corners[(i + 1) % corners.length]),
  );
  return [...line, line[0].slice()];
}

const track = new Line(roundLoop(CORNERS));

/** People who wait on the sidewalk, looking at the track: [x, z, heading]. */
const waitingBeside = (...places) =>
  places.map(([s, o]) => [...placeAlong(track, s, o), track.heading(s - 1, s + 1) - Math.PI / 2]);

/**
 * The stops, in the order the tram calls at them: where the middle of the tram stands, and where people wait, [x, z] and the heading they
 * look in. "sign" is the place of the post. The one that "isLater" came after the first drives with this
 * tram were recorded.
 */
const stops = [
  {
    name: 'STAZIONE',
    along: track.nearest([322, 291.8]),
    sign: [321.2, 285.3],
    waiting: [
      [322.6, 285.5, 2.6],
      [323.9, 285.2, 3.3],
      [325.3, 285.6, 3.6],
      [326.8, 285.3, 3.1],
    ],
  },
  {
    name: 'VIA DELLA STAZIONE',
    isLater: true,
    along: 63,
    sign: placeAlong(track, 59.1, -3),
    waiting: waitingBeside([56.4, -3.75], [57.6, -3.8], [58.7, -3.85], [64.1, -3.95]),
  },
  {
    name: 'MERCATO',
    along: track.nearest([311.2, 195.6]),
    sign: [315.6, 204.3],
    waiting: [
      [315, 202.9, -1.3],
      [315.3, 201.5, -1.8],
      [315, 200.1, -1.5],
      [316.5, 202.2, -1.2],
    ],
  },
];

/** The traffic lights it passes: it waits beside the cars, whose line is a little further right. */
const lights = laterStops
  .filter(({ crossing, isMain }) => crossing === 1 && isMain)
  .map(({ across, crossing, isMain, x, z }) => ({
    at: track.at(track.nearest([x, z])),
    across,
    crossing,
    isMain,
  }));

const tramLoop = {
  track,
  stops,
  lights,
  hangers: hangersAlong(track),
  farthestWall: FARTHEST_WALL,
  signs: stops.map(({ along, name, sign }) => {
    const [aheadX, aheadZ] = track.at(along + 1);
    const [x, z] = track.at(along);
    return { place: sign, heading: Math.atan2(aheadX - x, z - aheadZ), name };
  }),
  solids: stops.map(({ sign: [x, z] }) => ({ x, z, hx: 0.05, hz: 0.05, a: 0 })),
};

const atLoop = (s, o = 0) => placeAlong(track, s, o);

export { atLoop, tramLoop };
