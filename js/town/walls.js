// The outer walls of the houses that somebody in the street can see or run into.

import { isInside } from './curves.js';

const SHORT = 1.5; // metres; a wall shorter than this can close a nook too narrow to stand in
const LONGEST_PIECE = 12; // as an obstacle
const HALF_THICKNESS = 0.3;

// The way out of the house, square to one of its sides.
function wayOut(shape, middle, along, distance) {
  const out = [along[1], -along[0]];
  return isInside(shape, middle[0] + out[0] * distance, middle[1] + out[1] * distance)
    ? [-out[0], -out[1]]
    : out;
}

/**
 * All of them: { a, b } its ends, u the direction from a to b, n the way out of the house, len its
 * length, nook whether it is only the back of a narrow gap.
 */
export function findWalls(shapes, bounds, isHouse) {
  const [west, north, east, south] = bounds;
  const isOpen = (x, z) => !isHouse(x, z) && x > west && x < east && z > north && z < south;
  const walls = [];
  for (const shape of shapes) {
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const near = len < SHORT ? 0.03 : 0.2;
      const n = wayOut(shape, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u, near);
      const isOpenInFront = (distance) =>
        [0.1, 0.5, 0.9].some((part) =>
          isOpen(
            a[0] + (b[0] - a[0]) * part + n[0] * distance,
            a[1] + (b[1] - a[1]) * part + n[1] * distance,
          ),
        );
      const facesStreet = isOpenInFront(1);
      const nook = !facesStreet && len < SHORT && isOpenInFront(near);
      if (facesStreet || nook) {
        walls.push({ a, b, u, n, len, nook });
      }
    });
  }

  return walls;
}

/** The same wall as thin boxes to run into. */
export function wallObstacles({ a, u, n, len }) {
  const obstacles = [];
  for (let start = 0; start < len; start += LONGEST_PIECE) {
    const length = Math.min(LONGEST_PIECE, len - start);
    const middle = start + length / 2;
    obstacles.push({
      x: a[0] + u[0] * middle - n[0] * HALF_THICKNESS,
      z: a[1] + u[1] * middle - n[1] * HALF_THICKNESS,
      hx: length / 2,
      hz: HALF_THICKNESS,
      a: Math.atan2(u[1], u[0]),
      kind: 'wall',
    });
  }

  return obstacles;
}

/**
 * The wall something belongs to that is written down only roughly, and the place on it: { wall,
 * along } in metres from the start of the wall. "room" is how much wall it needs, "margin" how far
 * its middle stays from both ends.
 */
export function nearestWall(walls, { x, z }, room, margin) {
  let best = null;
  for (const wall of walls) {
    if (wall.len <= room) {
      continue;
    }

    const [startX, startZ] = wall.a;
    const [ux, uz] = wall.u;
    const straight = (x - startX) * ux + (z - startZ) * uz;
    const along = Math.min(wall.len - margin, Math.max(margin, straight));
    const distance = Math.hypot(x - startX - ux * along, z - startZ - uz * along);
    if (!best || distance < best.distance) {
      best = { wall, along, distance };
    }
  }

  return best;
}
