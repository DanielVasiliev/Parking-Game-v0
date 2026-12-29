// Raised sidewalks: strips between a line along the houses ("wall") and a line along the street
// ("kerb"). In a few places the kerb has broken away, see broken-kerbs.js.

import { clamp } from '../numbers.js';
import { breakKerb, heightInBrokenPlace } from './broken-kerbs.js';
import { isInside } from './curves.js';
import { boxAround } from './place-grid.js';

/** How far a place is from the edge of its sidewalk, in metres. */
function distanceToKerb({ kerb }, x, z) {
  let nearest = 9;
  for (let i = 1; i < kerb.length; i++) {
    const [x1, z1] = kerb[i - 1];
    const [x2, z2] = kerb[i];
    const lengthSquared = (x2 - x1) ** 2 + (z2 - z1) ** 2;
    const share = clamp(((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / lengthSquared, 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - x1 - (x2 - x1) * share, z - z1 - (z2 - z1) * share));
  }

  return nearest;
}

function laySidewalks(town, grid) {
  const walks = town.walks.map((walk) => {
    const poly = [...walk.wall, ...walk.kerb.slice().reverse()];
    return { ...walk, poly, ...boxAround(poly) };
  });
  const walksNear = grid.sort(walks, (walk) => walk);
  const walkAt = (x, z) => {
    for (const walk of walksNear[grid.squareAt(x, z)]) {
      if (
        x > walk.minX &&
        x < walk.maxX &&
        z > walk.minZ &&
        z < walk.maxZ &&
        isInside(walk.poly, x, z)
      ) {
        return walk;
      }
    }

    return null;
  };

  const broken = (town.broken || []).map((spot) => breakKerb(walks, spot));
  const brokenNear = grid.sort(broken, (place) => place.box);
  const brokenAt = (x, z) => {
    for (const place of brokenNear[grid.squareAt(x, z)]) {
      const { box } = place;
      if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ) {
        return place;
      }
    }

    return null;
  };

  /** How far this sidewalk is raised above the street here. */
  const raisedBy = (walk, x, z) => {
    const place = brokenAt(x, z);
    return place?.walk === walk ? heightInBrokenPlace(place, x, z, walk.height) : walk.height;
  };

  return { walks, broken, walkAt, brokenAt, raisedBy };
}

export { distanceToKerb, laySidewalks };
