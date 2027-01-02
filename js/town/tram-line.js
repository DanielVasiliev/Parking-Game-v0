// The western piece of the tram line. It comes into town along the main street and goes on through the
// road works as tram-link.js. No car gets there. What it looks like is in js/scenery/tram/, where the
// tram goes in tram-route.js, and what it did in replays of older drives in js/traffic/tram.js.
//
// Places are (s, o): metres along the track from its end at the road works, on out of town, and
// metres from the middle of the track towards the stop.

import { Line } from '../traffic/line.js';
import { beside, lengthOf, partOf, softCurve } from './curves.js';
import { ways } from './street-plan.js';

const FINE = 0.5; // metres between two points of the track
const FROM = 30.4; // metres along the street: behind the last heap of earth
const FROM_MIDDLE = 1; // metres from the middle of the street to that of the track: seen from the
// barriers it is between the roller and the pipes

const TRAM = {
  halfLength: 6.5,
  halfWidth: 1.15,
  toBogie: 3.08, // metres from its middle
  doors: [-5.45, 5.45], // front and rear, on its right side
  step: 0.38, // heights above the rails
  floor: 0.8,
};
const GAUGE = 1.445;
const STOP = 9.7; // where the middle of the tram stops
const GONE = 44; // from here on nobody in town can see it
const STOP_SIGN = [19, 5.25];
const SIDEWALK = 5.6; // metres from the middle of the track to that of the sidewalk at the stop
const WIRE = 5.55; // the height of the wire above the rails
// Where the wire hangs from a cable across the street. On the square there is a pole on one side.
const HANGERS = [
  { s: 1.5 },
  { s: 8, pole: -3.3 },
  { s: 14.5, pole: -3.8 },
  { s: 21, pole: -3.4 },
  { s: 28 },
  { s: 36 },
  { s: 45 },
  { s: 54 },
];

const street = softCurve(ways.ponente.via, FINE);
const track = new Line(beside(partOf(street, FROM, lengthOf(street)), FROM_MIDDLE));

/** The place [x, z] in the town that is s metres along a track and o metres to its left. */
function placeAlong(track, s, o = 0) {
  const heading = track.heading(s - 0.3, s + 0.3);
  const [x, z] = track.at(s);
  return [x - Math.cos(heading) * o, z - Math.sin(heading) * o];
}

const atTrack = (s, o) => placeAlong(track, s, o);

/**
 * How the tram stands when its middle is at s: both bogies are on the track, the ends swing out in
 * a bend. "heading" is where its front looks, towards the end of the track.
 */
function tramPose(s) {
  const front = track.at(s - TRAM.toBogie);
  const rear = track.at(s + TRAM.toBogie);
  return {
    x: (front[0] + rear[0]) / 2,
    z: (front[1] + rear[1]) / 2,
    heading: Math.atan2(front[0] - rear[0], rear[1] - front[1]),
    front,
    rear,
  };
}

/** A place [x, z] beside a tram: metres to its right, and back from its middle. */
function besideTram({ heading, x, z }, right, back) {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  return [x + right * cos - back * sin, z + right * sin + back * cos];
}

/** The heading of the track at the sign, where people see the tram come from. */
const headingAtSign = track.heading(STOP_SIGN[0], STOP_SIGN[0] - 1);

const tramLine = {
  track,
  stop: atTrack(STOP),
  hangers: HANGERS,
  farthestWall: 12, // metres to a house that holds the wire
  wireEnds: track.len + 8,
  signs: [{ place: atTrack(...STOP_SIGN), heading: headingAtSign, name: 'CONVENTO' }],
};

export {
  GAUGE,
  GONE,
  HANGERS,
  SIDEWALK,
  STOP,
  STOP_SIGN,
  TRAM,
  WIRE,
  atTrack,
  besideTram,
  placeAlong,
  tramLine,
  tramPose,
};
