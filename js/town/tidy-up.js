// Moves things that were put down roughly: out of the walls of the houses, out of the way of the
// cars, and out of the mouths of yards and alleys.

import { clamp } from '../numbers.js';
import { howFarAlong, isInside, partOf } from './curves.js';
import { delivery, home, lines } from './driving-lines.js';
import { blocks } from './house-blocks.js';
import { dents, landmarks } from './street-plan.js';

const station = landmarks.find((landmark) => landmark.kind === 'station');

// These would close a yard or an alley.
const BLOCKS_MOUTH = new Set([
  'drum',
  'timber',
  'crate',
  'tyres',
  'cart',
  'bin',
  'bench',
  'bicycle',
  'pot',
  'cat',
]);

/** Does nothing of it stand in the mouth of a yard or an alley? */
function leavesMouthsFree(thing) {
  const isLine = thing.type === 'line';
  if (!isLine && !BLOCKS_MOUTH.has(thing.type)) {
    return true;
  }

  const places = isLine ? [thing.a, thing.b] : [[thing.x, thing.z]];
  const reach = thing.type === 'timber' ? 2.8 : 1.6;
  const mouths = dents.filter((dent) => dent.kind !== 'back');
  return !places.some(([x, z]) =>
    mouths.some(
      ({ shape, mid }) => isInside(shape, x, z) || Math.hypot(x - mid[0], z - mid[1]) < reach,
    ),
  );
}

// How far the middle of a thing stays from a wall, in metres.
const ROOM = {
  pot: 0.36,
  scooter: 0.5,
  bicycle: 0.3,
  bench: 0.42,
  bin: 0.34,
  crate: 0.34,
  tyres: 0.46,
  drum: 0.4,
  timber: 0.6,
  cart: 0.75,
  basin: 0.3,
  pump: 0.35,
};
const ROOM_FOR_CAR = 0.95;

// The nearest place on a wall, and the way n out of the house there.
function nearestWallPlace({ x, z }) {
  let nearest = null;
  for (const block of blocks) {
    block.forEach(([x1, z1], i) => {
      const [x2, z2] = block[(i + 1) % block.length];
      const [dx, dz] = [x2 - x1, z2 - z1];
      const length = Math.hypot(dx, dz);
      const part = clamp(((x - x1) * dx + (z - z1) * dz) / length / length, 0, 1);
      const place = { x: x1 + dx * part, z: z1 + dz * part };
      const distance = Math.hypot(x - place.x, z - place.z);
      if (!nearest || distance < nearest.distance) {
        const n = [dz / length, -dx / length];
        const isInwards = isInside(block, x1 + dx * 0.5 + n[0] * 0.2, z1 + dz * 0.5 + n[1] * 0.2);
        nearest = { ...place, distance, n: isInwards ? [-n[0], -n[1]] : n };
      }
    });
  }

  return nearest;
}

function moveOutOfWall(thing, room) {
  if (!room || thing.x === undefined || thing.z > station.z) {
    return;
  }

  const wall = nearestWallPlace(thing);
  if (wall.distance < room || blocks.some((block) => isInside(block, thing.x, thing.z))) {
    thing.x = +(wall.x + wall.n[0] * room).toFixed(2);
    thing.z = +(wall.z + wall.n[1] * room).toFixed(2);
  }
}

/** Moves each one out until it stands clear of the houses. */
function clearOfWalls(things, parkedCars) {
  things.forEach((thing) => moveOutOfWall(thing, ROOM[thing.type]));
  parkedCars.forEach((car) => moveOutOfWall(car, ROOM_FOR_CAR));
}

const MOVABLE = new Set([
  'pot',
  'bin',
  'bench',
  'bicycle',
  'scooter',
  'crate',
  'drum',
  'tyres',
  'timber',
  'board',
]);
// Every line that cars drive on, and how much room they need to each side.
const DRIVEN = [...Object.values(lines).map((line) => [line, 0.7]), [home, 1.05], [delivery, 1.05]];

/** Does it stand clear of everywhere people drive? */
function leavesRoadFree({ type, x, z }) {
  return (
    !MOVABLE.has(type) ||
    !DRIVEN.some(([line, room]) => {
      const along = howFarAlong(line, [x, z]);
      const [lineX, lineZ] = partOf(line, along, along + 0.01)[0];
      return Math.hypot(lineX - x, lineZ - z) < room + 0.7;
    })
  );
}

export { clearOfWalls, leavesMouthsFree, leavesRoadFree };
