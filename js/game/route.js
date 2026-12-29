// How far along the marked way the car is.

import { clamp } from '../numbers.js';
import { game } from './state.js';

/**
 * The place on a line of [x, z] that is nearest to x, z: "distance" metres from its start, "away"
 * metres from x, z, on the piece of the line that ends at corner "i". "distances" are the metres
 * driven at each corner.
 */
function nearestOn(path, distances, x, z) {
  const nearest = { away: Infinity, distance: 0, i: 1 };
  for (let i = 1; i < path.length; i++) {
    const [fromX, fromZ] = path[i - 1];
    const [toX, toZ] = path[i];
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const length = distances[i] - distances[i - 1];
    const part = clamp(((x - fromX) * dx + (z - fromZ) * dz) / (length * length), 0, 1);
    const away = Math.hypot(x - fromX - dx * part, z - fromZ - dz * part);
    if (away < nearest.away) {
      nearest.away = away;
      nearest.distance = distances[i - 1] + length * part;
      nearest.i = i;
    }
  }

  return nearest;
}

/** Metres from the start to the place on the way that is nearest to x, z. */
const distanceAlongRoute = (x, z) => nearestOn(game.path, game.pathDistances, x, z).distance;

export { distanceAlongRoute, nearestOn };
