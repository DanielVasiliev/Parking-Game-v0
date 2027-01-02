// The way of the tram that drives through the whole town, as one closed line: in from the west, along
// the main street past the market, down to the station with the tram of the loop, up again to the
// market, and back along the main street out of town. Out there, where nobody sees it, it turns
// round: it has a cab at one end only.
//
// "switches" are the places where two trams could meet, see gapAtSwitch in js/traffic/loop-tram.js.

import { Line } from '../traffic/line.js';
import { partOf } from './curves.js';
import { STOP_LINES } from './driving-lines.js';
import { GONE, STOP, placeAlong, tramLine } from './tram-line.js';
import { tramLink } from './tram-link.js';
import { tramLoop } from './tram-loop.js';
import { hangersAlong, roundCorner } from './tram-tracks.js';

const LEAVES_LOOP = [311.3, 196]; // at the stop at the market
// The corners [x, z, radius] from there to the main street, round the end of the island.
const TO_MAIN_STREET = [
  [311.3, 192.6, 10],
  [319, 181.3, 10],
];
const LINK_STRAIGHT = [309, 171.3]; // where the track of the main street is straight
const TURN = 12; // metres, the radius out of town
const OUT = 14; // metres from the end of the western track to where the turn begins
const APART = 3.4; // metres between the middles of two tracks with a tram on each
const BEHIND = 3; // metres behind a switch

const WAITING = [
  [14.2, 5.95, -0.4, -1],
  [15.7, 5.85, 1, 0.1],
  [16.7, 5.9, -1, 0],
  [18.2, 5.9, -1, -0.7],
]; // (s, o) along the western track, and which way they look

const { track: west } = tramLine;
const { track: link } = tramLink;
const { track: loop } = tramLoop;

/** A loop like a drop, from the end of a line back to the same place. */
function turnRound(line) {
  const [x, z] = line.at(line.len);
  const ahead = line.heading(line.len - 1, line.len);
  const at = (forward, right) => [
    x + Math.sin(ahead) * forward + Math.cos(ahead) * right,
    z - Math.cos(ahead) * forward + Math.sin(ahead) * right,
  ];
  const arc = (forward, right, from, to) => {
    const pieces = Math.ceil((Math.abs(to - from) * TURN) / 0.5);
    return Array.from({ length: pieces + 1 }, (_, i) => {
      const angle = from + ((to - from) * i) / pieces;
      return at(forward + TURN * Math.sin(angle), right + TURN * Math.cos(angle));
    });
  };

  const third = Math.PI / 3;
  const far = OUT + 2 * TURN * Math.sin(third);
  return [
    ...arc(OUT, -TURN, 0, third),
    ...arc(far, 0, Math.PI + third, -third),
    ...arc(OUT, TURN, Math.PI - third, Math.PI),
  ];
}

const isNew = ([x, z], i, points) =>
  !i || Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) > 0.05;

const joins = loop.nearest(link.at(link.len));
const leaves = loop.nearest(LEAVES_LOOP);
const toWest = link.nearest(LINK_STRAIGHT);
const leaving = loop.at(leaves);
const [first, second] = TO_MAIN_STREET;
const turn = [
  ...roundCorner(leaving, first, second),
  ...roundCorner(first, second, link.at(toWest)),
];

const inbound = [...west.points.toReversed(), ...link.points];
const shared = [...partOf(loop.points, joins, loop.len), ...partOf(loop.points, 0, leaves)];
const outbound = [...partOf(link.points, 0, toWest).toReversed(), ...west.points];
const places = [...inbound, ...shared, ...turn, ...outbound, ...turnRound(west)].filter(isNew);
const track = new Line([...places, places[0].slice()]);

const lengthOf = (points) => new Line(points.filter(isNew)).len;
const entersLoop = lengthOf(inbound);
const leavesLoop = entersLoop + lengthOf(shared);
const backInWest = track.len - lengthOf([...west.points, ...turnRound(west)]);

/** Where on a part of the way it comes closest to a place: it passes most of them twice. */
function alongNear([x, z], from, to) {
  let best = { distance: Infinity };
  for (let s = from; s < to; s += 0.25) {
    const [lineX, lineZ] = track.at(s);
    const distance = Math.hypot(lineX - x, lineZ - z);
    if (distance < best.distance) {
      best = { distance, s };
    }
  }

  return best.s;
}

const stops = [
  {
    name: 'CONVENTO',
    along: alongNear(west.at(STOP), 0, entersLoop),
    waiting: WAITING.map(([s, o, lookS, lookO]) => {
      const [x, z] = placeAlong(west, s, o);
      const [toX, toZ] = placeAlong(west, s + lookS, o + lookO);
      return [x, z, Math.atan2(toX - x, z - toZ)];
    }),
  },
  // the three of the loop, where the people wait for either tram
  ...tramLoop.stops.map(({ along, name }, sharedStop) => ({
    name,
    along: alongNear(loop.at(along), entersLoop, leavesLoop + 1),
    sharedStop,
  })),
];

const [fromWest, fromEast] = STOP_LINES;
const atStart = (at, place) => ({ at, place });
const lights = [
  atStart([fromWest.x, fromWest.z], alongNear([fromWest.x, fromWest.z], 0, entersLoop)),
  atStart([fromEast.x, fromEast.z], alongNear([fromEast.x, fromEast.z], leavesLoop, backInWest)),
  ...tramLoop.lights.map((light) => ({
    ...light,
    place: alongNear(light.at, entersLoop - 5, leavesLoop),
  })),
];

/** From where on the two tracks come so close that only one tram has room. */
function closeFrom(line, to, other) {
  let s = to;
  const isClose = (place) => {
    const [x, z] = other.at(other.nearest(place));
    return Math.hypot(x - place[0], z - place[1]) < APART;
  };

  while (isClose(line.at(s))) {
    s -= 0.5;
  }

  return s;
}

const switches = {
  route: { from: closeFrom(track, entersLoop, loop), to: entersLoop + BEHIND },
  loop: { from: closeFrom(loop, joins, link), to: joins + BEHIND },
};

/** The piece of track from the market to the main street, for the picture. */
const turnTrack = new Line([leaving, ...turn.filter(isNew)]);
const tramTurn = {
  track: turnTrack,
  hangers: hangersAlong(turnTrack),
  farthestWall: 16.5,
  signs: [],
};

/** Whether nobody in town can see a tram whose middle is there. */
const isOutOfTown = (along) => along > backInWest + GONE || along < west.len - GONE;

const tramRoute = { track, stops, lights, switches };

export { entersLoop, isOutOfTown, leavesLoop, tramRoute, tramTurn };
