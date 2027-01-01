// The tracks along the main street. They join the end of the western line at the road works to the
// loop between the station and the market. No tram drives here yet: only rails and a wire.

import { Line } from '../traffic/line.js';
import { tramLine } from './tram-line.js';
import { tramLoop } from './tram-loop.js';
import { hangersAlong, roundCorner } from './tram-tracks.js';

// The corners between straight pieces of track: [x, z, radius].
const CORNERS = [
  [-14.2, 184.95, 60], // between the roller and the pipes
  [20, 184.6, 60],
  [46, 189.9, 45],
  [79, 185, 90],
  [108, 177.2, 60],
  [127, 175, 90],
  [146, 175.2, 90],
  [180, 180, 60],
  [210, 177, 60],
  [236, 170.4, 35],
  [267, 173.6, 24], // round the market
  [281, 167.6, 26],
  [304, 166.4, 16],
];
const INTO_LOOP = { place: [319.2, 181.5], radius: 12 }; // the bend to the track of the loop
// Houses hold the wire here, and there are none a little further on, where other streets begin.
const AT_HOUSES = [
  [76, 185.4],
  [122.3, 175.5],
  [304.3, 168.1],
  [310, 172.4],
];
const FARTHEST_WALL = 16.5; // metres
const BESIDE = 1.2; // metres from the middle of the track

const { hangers: loopHangers, track: loop } = tramLoop;
const joins = loop.nearest(INTO_LOOP.place);
// The wire goes on to where that of the loop is held next.
const wireMeets = loop.at(loopHangers.find(({ s }) => s > joins + INTO_LOOP.radius).s);

const start = tramLine.track.at(0);
const places = [start, ...CORNERS, [...loop.at(joins), INTO_LOOP.radius], wireMeets];
const bends = places
  .slice(1, -1)
  .flatMap((corner, i) => roundCorner(places[i], corner, places[i + 2]));
const track = new Line([start, ...bends]);
const [endX, endZ] = track.at(track.len);

const tramLink = {
  track,
  hangers: hangersAlong(
    track,
    AT_HOUSES.map((place) => track.nearest(place)),
  ).slice(1),
  farthestWall: FARTHEST_WALL,
  wireStarts: -tramLine.hangers[0].s,
  wireEnds: track.len + Math.hypot(wireMeets[0] - endX, wireMeets[1] - endZ),
  signs: [],
};

/** Is this place in the main street on the rails or right beside them? */
const isOnRails = (place) =>
  [track, loop].some((line) => {
    const [x, z] = line.at(line.nearest(place));
    return Math.hypot(x - place[0], z - place[1]) < BESIDE;
  });

export { isOnRails, tramLink };
