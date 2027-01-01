// node test/tram-link.js : the tracks along the main street join the line at the road works to the
// loop at the market without a kink, a tram would fit, the wire is held and hangs over the track,
// and the electric cables pass above it.

import { WEATHER } from '../js/driving/cars.js';
import { SAG, cableRuns, holdCables } from '../js/town/cables.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { listHouses } from '../js/town/house-fronts.js';
import { TRAM, WIRE, besideTram, placeAlong, tramLine } from '../js/town/tram-line.js';
import { tramLink } from '../js/town/tram-link.js';
import { tramLoop } from '../js/town/tram-loop.js';

const CLOSED_BEFORE = -4; // x: further west the road works are in the way, on purpose
const { farthestWall, hangers, track, wireEnds, wireStarts } = tramLink;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turnBetween = (a, b) =>
  (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180) / Math.PI;
const nearestOn = (line, place) => line.at(line.nearest(place));

// ---------- both ends

const { len } = track;
const west = tramLine.track;
check(distance(track.at(0), west.at(0)) < 0.01, 'it starts where the western line ends');
const kinkInWest = turnBetween(track.heading(0, 1), west.heading(1, 0));
check(kinkInWest < 3, `and goes straight on there (${kinkInWest.toFixed(1)} degrees)`);

const loop = tramLoop.track;
const joins = loop.nearest(track.at(len));
check(distance(track.at(len), loop.at(joins)) < 0.3, 'it ends on the track of the loop');
const kinkInEast = turnBetween(track.heading(len - 0.5, len), loop.heading(joins, joins + 0.5));
check(kinkInEast < 4, `in the direction the tram drives there (${kinkInEast.toFixed(1)} degrees)`);

let sharpest = 0;
for (let s = 1; s < len - 1; s += 0.5) {
  sharpest = Math.max(sharpest, turnBetween(track.heading(s - 1, s), track.heading(s, s + 1)));
}

check(sharpest < 7, `no bend turns more than ${sharpest.toFixed(1)} degrees in a metre`);

// ---------- room for a tram

const standing = city.obstacles.filter(
  ({ kind, onlyPeople }) => !onlyPeople && !['car', 'truck', 'scooter', 'bike'].includes(kind),
);
const isBlocked = ([x, z]) =>
  city.inside(x, z) ||
  city.walkAt(x, z) ||
  standing.some(({ a = 0, hx, hz, x: thingX, z: thingZ }) => {
    const [dx, dz] = [x - thingX, z - thingZ];
    return (
      Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < hx &&
      Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) < hz
    );
  });
const tight = [];
for (let s = TRAM.halfLength; s < len - TRAM.toBogie; s += 0.5) {
  const front = track.at(s + TRAM.toBogie);
  const rear = track.at(s - TRAM.toBogie);
  const heading = Math.atan2(front[0] - rear[0], rear[1] - front[1]);
  const pose = { x: (front[0] + rear[0]) / 2, z: (front[1] + rear[1]) / 2, heading };
  for (let back = -TRAM.halfLength; back <= TRAM.halfLength; back += 0.5) {
    const places = [-1, 1].map((side) => besideTram(pose, side * (TRAM.halfWidth + 0.15), back));
    if (places.some((place) => place[0] > CLOSED_BEFORE && isBlocked(place))) {
      tight.push(s);
      break;
    }
  }
}

check(!tight.length, `houses, sidewalks and things leave room for a tram ${tight.join(' ')}`);

// ---------- the wire

const held = [wireStarts, ...hangers.map(({ s }) => s), wireEnds];
let farthest = 0;
for (let i = 1; i < held.length; i++) {
  const [a, b] = [track.at(held[i - 1]), track.at(held[i])];
  for (let s = Math.max(0, held[i - 1]); s < Math.min(held[i], len); s += 0.5) {
    const [x, z] = track.at(s);
    const off = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / distance(a, b);
    farthest = Math.max(farthest, Math.abs(off));
  }
}

check(farthest < 0.45, `the wire hangs over the track, ${farthest.toFixed(2)} m off at most`);
const hasWall = ({ s }) =>
  [1, -1].some((side) => {
    for (let o = 1; o < farthestWall; o += 0.1) {
      if (city.inside(...placeAlong(track, s, o * side))) {
        return true;
      }
    }

    return false;
  });
check(hangers.every(hasWall), `there is a house for each of its ${hangers.length} cables`);
const meetsHanger = (place, line) =>
  Math.min(...line.hangers.map(({ s }) => distance(place, line.track.at(s))));
check(
  meetsHanger(track.at(wireStarts), tramLine) < 0.2 &&
    meetsHanger(track.at(wireEnds), tramLoop) < 0.2,
  'it meets the wires of both other lines where they are held',
);

const houses = listHouses(city);
let lowest = Infinity;
for (const run of cableRuns) {
  const supports = run.map((support) => holdCables(support, houses));
  for (let i = 1; i < supports.length; i++) {
    const [from, to] = [supports[i - 1], supports[i]];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const top = ({ height, x, z }) => city.smooth(x, z) + height - 0.56; // of the lowest cable
    for (let part = 0; part <= 1; part += 0.01) {
      const x = from.x + (to.x - from.x) * part;
      const z = from.z + (to.z - from.z) * part;
      const isOverTrack = [track, loop].some(
        (line) => distance([x, z], nearestOn(line, [x, z])) < 0.5,
      );
      if (isOverTrack) {
        const hanging = 4 * part * (1 - part) * SAG * length;
        const height = top(from) + (top(to) - top(from)) * part - hanging;
        lowest = Math.min(lowest, height - city.smooth(x, z));
      }
    }
  }
}

check(lowest > WIRE + 0.8, `electric cables cross ${(lowest - WIRE).toFixed(1)} m above the wire`);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
