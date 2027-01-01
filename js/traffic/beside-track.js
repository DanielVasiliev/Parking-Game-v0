// Room for a tram that drives in the middle of a street: the lines of the other drivers are moved
// further to the side where they run along its track. Where they cross it they stay as they are.

import { clamp } from '../numbers.js';
import { Line } from './line.js';

const ROOM = 2.2; // metres from the middle of the track to that of a car
const LEAST_ROOM = 1.95; // where somebody pulls over at the kerb
const PARKED_ROOM = 1.6; // metres from the middle of a car there to that of one that passes
const PARKED_NEAR = 7; // metres
const ACROSS = 0.6; // metres: closer than that, a line is crossing the track
const SAME_WAY = 0.9; // or the opposite one: the cosine of the angle between the two
const SIDEWAYS = 0.25; // metres for each metre on the way, at most
const PIECE = 1; // metres

/** Spots along the track, to look up what is near. */
function spotsOf(track) {
  const count = Math.floor(track.len / (PIECE / 2));
  return Array.from({ length: count }, (_, i) => {
    const s = (i * PIECE) / 2;
    const heading = track.heading(s - 0.5, s + 0.5);
    const [x, z] = track.at(s);
    return { x, z, heading };
  });
}

function nearestOf(spots, x, z) {
  let best = null;
  let least = ROOM ** 2;
  for (const spot of spots) {
    const distance = (spot.x - x) ** 2 + (spot.z - z) ** 2;
    if (distance < least) {
      least = distance;
      best = spot;
    }
  }

  return best;
}

/** The places at the kerb where somebody stops now and then: [x, z] and the metres to the track. */
const stopsBeside = ({ riders }, track) =>
  riders
    .filter(({ onRails, stops }) => stops && !onRails)
    .flatMap(({ line, stops }) => stops.map(({ along }) => line.at(along)))
    .map(([x, z]) => {
      const [trackX, trackZ] = track.at(track.nearest([x, z]));
      return { x, z, apart: Math.hypot(trackX - x, trackZ - z) };
    });

/** How far from the track a car should pass here. */
function roomAt(x, z, kerbStops) {
  const rooms = kerbStops
    .filter((stop) => Math.hypot(stop.x - x, stop.z - z) < PARKED_NEAR)
    .map(({ apart }) => Math.max(LEAST_ROOM, apart - PARKED_ROOM));
  return Math.min(ROOM, ...rooms);
}

/** How far a place on a line has to move, and which way: { x, z, far }. */
function moveAt(line, s, spots, kerbStops) {
  const [x, z] = line.at(s);
  const spot = nearestOf(spots, x, z);
  if (!spot) {
    return { far: 0 };
  }

  const right = (x - spot.x) * Math.cos(spot.heading) + (z - spot.z) * Math.sin(spot.heading);
  const isAlong = Math.abs(Math.cos(line.heading(s - 1, s + 1) - spot.heading)) > SAME_WAY;
  if (!isAlong || Math.abs(right) < ACROSS) {
    return { far: 0 };
  }

  const side = Math.sign(right);
  return {
    far: Math.max(0, roomAt(x, z, kerbStops) - Math.abs(right)),
    x: Math.cos(spot.heading) * side,
    z: Math.sin(spot.heading) * side,
  };
}

/**
 * The line with room beside the track: { line, placeOf }, or null if it has enough. "placeOf" says
 * how far along the new line a place is that was so far along the old one.
 */
function moveBeside(line, spots, kerbStops) {
  const count = Math.ceil(line.len / PIECE);
  const moves = Array.from({ length: count + 1 }, (_, i) =>
    moveAt(line, Math.min(line.len, i * PIECE), spots, kerbStops),
  );
  if (moves.every(({ far }) => far === 0)) {
    return null;
  }

  if (line.closed) {
    // its end is its start
    moves[0].far = moves[count].far = Math.min(moves[0].far, moves[count].far);
  }

  // softly to the side and back
  for (let i = 1; i <= count; i++) {
    moves[i].far = Math.min(moves[i].far, moves[i - 1].far + SIDEWAYS * PIECE);
  }

  for (let i = count - 1; i >= 0; i--) {
    moves[i].far = Math.min(moves[i].far, moves[i + 1].far + SIDEWAYS * PIECE);
  }

  if (line.closed) {
    Object.assign(moves[count], moves[0]);
  }

  const moved = moves.flatMap(({ far, x, z }, i) => (far > 0 ? [{ s: i * PIECE, far, x, z }] : []));
  const isMoved = (s) => moves[clamp(Math.round(s / PIECE), 0, count)].far > 0;
  const kept = line.distances.flatMap((s) => (isMoved(s) ? [] : [{ s, far: 0, x: 0, z: 0 }]));
  const places = [...kept, ...moved].sort((a, b) => a.s - b.s);
  const points = places.map(({ far, s, x, z }) => {
    const [lineX, lineZ] = line.at(s);
    return [lineX + x * far, lineZ + z * far];
  });
  if (line.closed) {
    points[points.length - 1] = points[0].slice();
  }

  const newLine = new Line(points);
  const placeOf = (s) => {
    const next = clamp(
      places.findIndex((place) => place.s >= s),
      1,
      places.length - 1,
    );
    const [from, to] = [places[next - 1], places[next]];
    const part = (s - from.s) / (to.s - from.s);
    const [start, end] = [newLine.distances[next - 1], newLine.distances[next]];
    return start + (end - start) * part;
  };

  return { line: newLine, placeOf };
}

/** Moves all lines of the town and whoever is on them. */
function makeRoomBeside(traffic, track) {
  const spots = spotsOf(track);
  const kerbStops = stopsBeside(traffic, track);
  for (const name in traffic.lines) {
    const before = traffic.lines[name];
    const moved = moveBeside(before, spots, kerbStops);
    if (!moved) {
      continue;
    }

    const { line, placeOf } = moved;
    line.meets = before.meets;
    traffic.lines[name] = line;
    for (const light of traffic.lights[name] ?? []) {
      light.place = placeOf(light.place);
    }

    for (const rider of traffic.riders) {
      if (rider.line === before) {
        rider.line = line;
        rider.along = placeOf(rider.along);
        rider.stops?.forEach((stop) => {
          stop.along = placeOf(stop.along);
        });
      }
    }
  }
}

export { makeRoomBeside };
