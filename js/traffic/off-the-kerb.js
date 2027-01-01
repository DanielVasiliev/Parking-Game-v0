// The lines of the traffic lead over the kerb in a few places: round the market they crossed the
// end of the long island, and in some sharp bends the wheels on the inside went up. Here they are
// led past. Not for replays of drives from before this.
//
// Only the points of a line move. The places on it, counted in metres, stay what they were, so the
// stops, the lights and whoever drives there still fit.

import { easeBetween } from '../numbers.js';
import { followLine } from './detour.js';

// Where a line comes by "at" with this heading, it is led "right" metres aside (left is minus),
// softly from "reach" metres before that to as many after it.
const BENDS = [
  { at: [311.2, 181], heading: 0, right: 4, reach: 16 }, // the end of the island at the market
  { at: [311.8, 110], heading: 2.1, right: -0.7, reach: 8 },
  { at: [332.8, 137.5], heading: 2.5, right: -0.7, reach: 9 },
  { at: [141.5, 293.7], heading: -2, right: -0.7, reach: 8 },
  { at: [175.8, 172.5], heading: 3.1, right: -0.4, reach: 6 },
];
const NEAR = 1.5; // metres from "at" that a line may be when it comes by
const STEP = 0.5; // metres between the new points

/** Leads every line of the traffic past the kerbs. Call it once everybody has been added. */
function keepOffKerbs(traffic) {
  const moved = new Set(Object.values(traffic.lines).filter((line) => line.closed && bend(line)));
  for (const rider of traffic.riders) {
    if (moved.has(rider.line) && !rider.onRails) {
      followLine(rider);
    }
  }
}

/** Moves the points of a line where it comes by one of the bends. True if it does. */
function bend(line) {
  const bends = BENDS.map((known) => ({ ...known, along: line.nearest(known.at) })).filter(
    ({ along, at, heading }) => {
      const [x, z] = line.at(along);
      const isSameWay = Math.cos(line.heading(along - 1, along + 1) - heading) > 0.5;
      return isSameWay && Math.hypot(x - at[0], z - at[1]) < NEAR;
    },
  );
  if (!bends.length) {
    return false;
  }

  const { len } = line;
  const isNearBend = (place) => bends.some(({ along, reach }) => apart(place, along, len) < reach);
  const between = Array.from({ length: Math.floor(len / STEP) }, (_, i) => i * STEP);
  const places = [...new Set([...line.distances, ...between.filter(isNearBend)])];
  places.sort((one, other) => one - other);
  const points = places.map((place) => {
    const [x, z] = line.at(place);
    let [movedX, movedZ] = [x, z];
    for (const { along, heading, reach, right } of bends) {
      const aside = right * easeBetween(-apart(place, along, len), -reach, 0);
      movedX += Math.cos(heading) * aside;
      movedZ += Math.sin(heading) * aside;
    }

    return [movedX, movedZ];
  });
  // A closed line ends exactly where it begins.
  points[points.length - 1] = [...points[0]];
  Object.assign(line, { points, distances: places });
  return true;
}

/** Metres between two places on a closed line, the shorter way round. */
function apart(one, other, length) {
  const between = Math.abs(one - other) % length;
  return Math.min(between, length - between);
}

export { keepOffKerbs };
