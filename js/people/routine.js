// People who work at one place all day, such as those at the gas station: from one thing to do to the
// next and round again. If the player's car scares them away or knocks them over, they come back to it.
//
// person.routine:
//   stops       what they do, one after the other: { x, z, face, act, lasts } (seconds)
//   around      boxes they have to walk round, as in js/town/obstacles.js
//   next        the number of the stop they are at or on their way to
//   left        seconds until they go on, once they are there
//   way         the places they still walk past, or null when they stand where they should

import { clamp } from '../numbers.js';
import { stride } from './gait.js';
import { turnTowards } from './walking.js';

const PACE = 1.15; // metres per second
const THERE = 0.12; // metres
const PASSED = 0.35; // metres from a corner on the way
const ASTRAY = 0.4; // metres from their place at which they walk back to it
const ROOM = 0.32; // metres they keep from the boxes

/** The routine of somebody new. They begin at their first stop. */
const startRoutine = ({ around, stops }) => ({
  ...{ around, stops, next: 0, left: stops[0].lasts, way: null },
});

/** After a fall, or anything else that took them elsewhere. */
function resumeRoutine(person) {
  person.routine.way = null;
  person.state = 'stay';
  person.pose = '';
}

function stepRoutine(person, dt) {
  const { routine } = person;
  const { around, stops } = routine;
  const stop = stops[routine.next];
  const isAstray = Math.hypot(stop.x - person.x, stop.z - person.z) > ASTRAY;
  if (!routine.way && isAstray) {
    routine.way = wayAround([person.x, person.z], [stop.x, stop.z], around);
  }

  person.turnRate ??= 0;
  if (routine.way) {
    person.act = '';
    walkOn(person, dt);
    return;
  }

  person.pace = Math.max(0, person.pace - 4 * dt);
  moveFeet(person, dt);
  if (turnTowards(person, stop.face, dt, 2.5) > 0.12) {
    return;
  }

  person.act = stop.act;
  routine.left -= dt;
  if (routine.left <= 0) {
    routine.next = (routine.next + 1) % stops.length;
    routine.left = stops[routine.next].lasts;
  }
}

function walkOn(person, dt) {
  const { routine } = person;
  const [[x, z]] = routine.way;
  const distance = Math.hypot(x - person.x, z - person.z);
  const isLast = routine.way.length === 1;
  if (distance < (isLast ? THERE : PASSED)) {
    routine.way = isLast ? null : routine.way.slice(1);
    return;
  }

  const off = turnTowards(person, Math.atan2(x - person.x, person.z - z), dt);
  const wanted =
    PACE *
    clamp(1.2 - off, 0, 1) *
    (isLast ? clamp(distance / 0.6, 0.25, 1) : 1) *
    (1 - 0.45 * (person.sore || 0));
  person.sore = Math.max(0, (person.sore || 0) - dt * 0.05);
  person.pace += clamp(wanted - person.pace, -3 * dt, 2 * dt);
  person.x += Math.sin(person.face) * person.pace * dt;
  person.z -= Math.cos(person.face) * person.pace * dt;
  moveFeet(person, dt);
}

function moveFeet(person, dt) {
  person.step = person.pace;
  person.phase += (person.pace * dt * 2 * Math.PI) / stride(person.pace, person.size);
}

// ---------- the way round the boxes

/** The shortest way as a list of places, the last one the goal. */
function wayAround(from, to, boxes) {
  const places = [to, ...boxes.flatMap(cornersOf)];
  const isOpen = (a, b) => !boxes.some((box) => crosses(box, a, b));
  const best = new Map([[from, { length: 0, way: [] }]]);
  const open = new Set([from]);
  while (open.size) {
    const place = [...open].reduce((a, b) => (best.get(a).length <= best.get(b).length ? a : b));
    open.delete(place);
    const { length, way } = best.get(place);
    if (place === to) {
      return way;
    }

    for (const next of places) {
      const total = length + Math.hypot(next[0] - place[0], next[1] - place[1]);
      if (next !== place && total < (best.get(next)?.length ?? Infinity) && isOpen(place, next)) {
        best.set(next, { length: total, way: [...way, next] });
        open.add(next);
      }
    }
  }

  return [to]; // somebody fell right onto the island: straight on
}

const cornersOf = ({ a, hx, hz, x, z }) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const right = i * (hx + ROOM + 0.05);
    const back = j * (hz + ROOM + 0.05);
    return [
      x + right * Math.cos(a) - back * Math.sin(a),
      z + right * Math.sin(a) + back * Math.cos(a),
    ];
  });

/** Does the straight line from one place to another come too close to a box? */
function crosses({ a, hx, hz, x, z }, from, to) {
  const [start, end] = [from, to].map(([placeX, placeZ]) => {
    const [dx, dz] = [placeX - x, placeZ - z];
    return [dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)];
  });
  let first = 0;
  let last = 1;
  for (const [axis, half] of [hx + ROOM, hz + ROOM].entries()) {
    const step = end[axis] - start[axis];
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(start[axis]) >= half) {
        return false;
      }

      continue;
    }

    const parts = [-half, half].map((edge) => (edge - start[axis]) / step);
    first = Math.max(first, Math.min(...parts));
    last = Math.min(last, Math.max(...parts));
  }

  return first < last;
}

export { resumeRoutine, startRoutine, stepRoutine, wayAround };
