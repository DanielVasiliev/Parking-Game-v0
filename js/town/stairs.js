// A street of low, deep steps, in flights with landings between them.

import { easeBetween } from '../numbers.js';

const END = 3.4; // metres without steps at the foot and at the top
const EDGE = 0.06; // metres over which the ground goes up to the next step

/**
 * "place" is an entry of the town's stairs: a is the foot and b the top. Adds the direction u from
 * foot to top, the length, the height of the foot, how much each step rises, and how far from the
 * foot each step begins.
 */
export function buildStairs(place, heightAt) {
  const { a, b, tread, flights } = place;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const bottom = heightAt(...a);
  const climb = heightAt(...b) - bottom;
  const count = Math.round(climb / place.rise);
  const landing = (length - END * 2 - (count - flights) * tread) / (flights - 1);
  const stepsInFlight = Math.ceil(count / flights);
  const starts = [];
  let along = END;
  for (let step = 1; step <= count; step++) {
    starts.push(along);
    along += step % stepsInFlight ? tread : landing;
  }

  const reach = place.wide / 2 + 0.5;
  return {
    ...place,
    u: [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
    length,
    bottom,
    rise: climb / count,
    starts,
    minX: Math.min(a[0], b[0]) - reach,
    maxX: Math.max(a[0], b[0]) + reach,
    minZ: Math.min(a[1], b[1]) - reach,
    maxZ: Math.max(a[1], b[1]) + reach,
  };
}

/** The stairs at a place and how far up them it is, in metres: { stairs, along }, or null. */
export function findStairs(allStairs, x, z) {
  for (const stairs of allStairs) {
    if (x < stairs.minX || x > stairs.maxX || z < stairs.minZ || z > stairs.maxZ) {
      continue;
    }

    const dx = x - stairs.a[0];
    const dz = z - stairs.a[1];
    const along = dx * stairs.u[0] + dz * stairs.u[1];
    const sideways = Math.abs(dx * stairs.u[1] - dz * stairs.u[0]);
    if (along >= 0 && along <= stairs.length && sideways <= stairs.wide / 2 + 0.4) {
      return { stairs, along };
    }
  }

  return null;
}

/** How high the steps are there. At both ends they go over into the street gently. */
export function stairHeight({ stairs, along }, streetHeight) {
  let height = stairs.bottom;
  for (const start of stairs.starts) {
    if (along < start) {
      break;
    }

    height += stairs.rise * Math.min(1, (along - start) / EDGE);
  }

  const fromEnd = Math.min(along, stairs.length - along);
  return streetHeight + (height - streetHeight) * easeBetween(fromEnd, 0.3, 2);
}
