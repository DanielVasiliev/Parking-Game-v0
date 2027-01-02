// The tracks along the main street. They join the end of the western line at the road works to the
// loop between the station and the market. The tram on them goes both ways, see tram-route.js.

import { Line } from '../traffic/line.js';
import { tramLine } from './tram-line.js';
import { tramLoop } from './tram-loop.js';
import { hangersAlong, roundCorner } from './tram-tracks.js';

// The corners between straight pieces of track: [x, z, radius].
const CORNERS = [
  [-14.2, 184.9, 60], // through the road works
  [26, 184.7, 40], // past the small square, where the street is narrow
  [47.5, 190.4, 30], // from here on in the middle of the street, so that cars fit past on both sides
  [61.8, 188.9, 75],
  [79.8, 185, 300],
  [106.7, 177.2, 30],
  [122.5, 174.5, 160],
  [146.5, 174.8, 80],
  [180.6, 181, 90],
  [209.2, 177.6, 85],
  [235.2, 168.7, 45],
  [268, 174.2, 18], // round the market
  [281.1, 167.3, 35],
  [302.5, 165.5, 17],
];
const INTO_LOOP = { place: [319.2, 181.5], radius: 12 }; // the bend to the track of the loop
// Houses hold the wire here, and there are none a little further on, where other streets begin.
const AT_HOUSES = [
  [76, 185.4],
  [122.3, 175.5],
  [287, 166.9],
  [299, 166.1],
  [304, 167.6],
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
