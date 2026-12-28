// How far along the marked way the car is.

import { clamp } from '../driving/vehicle.js';
import { game } from './state.js';

/** Metres from the start to the place on the way that is nearest to x, z. */
function distanceAlongRoute(x, z) {
  const { path, pathDistances } = game;
  let nearest = Infinity;
  let distance = 0;
  for (let i = 1; i < path.length; i++) {
    const [fromX, fromZ] = path[i - 1];
    const [toX, toZ] = path[i];
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const length = pathDistances[i] - pathDistances[i - 1];
    const part = clamp(((x - fromX) * dx + (z - fromZ) * dz) / (length * length), 0, 1);
    const away = Math.hypot(x - fromX - dx * part, z - fromZ - dz * part);
    if (away < nearest) {
      nearest = away;
      distance = pathDistances[i - 1] + length * part;
    }
  }

  return distance;
}

export { distanceAlongRoute };
