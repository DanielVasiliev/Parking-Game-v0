// How high the ground is, and what it is made of. Three heights, each with more in it:
//   smooth   the street with its slopes, dips and stairs, without its stones and sidewalks
//   ground   the same with the sidewalks: what people and things stand on
//   height   every stone, hole and drain: what a wheel feels

import { clamp } from '../numbers.js';
import { rubbleHeight } from './broken-kerbs.js';
import { distanceToKerb, laySidewalks } from './sidewalks.js';
import { buildStairs, findStairs, stairHeight } from './stairs.js';
import { layOutSurfaces } from './surfaces.js';
import { waves } from './unevenness.js';

const DRAIN_RADIUS = 0.36; // the iron caps; they sit a little below the stones
const DRAIN_DEPTH = 0.022;
const TRENCH_DEPTH = 0.14; // a wheel sinks in, but gets out again

// Unevenness you can see, before the town scales it with "rough": long dips and shorter waves.
const visibleWaves = (x, z) =>
  0.1 * (waves(x * 0.21 + 7, z * 0.21) - 0.5) + 0.06 * (waves(x * 0.5, z * 0.5) - 0.5);

// Unevenness a wheel feels, for each material.
const TEXTURE = {
  pavement: (x, z) => 0.006 * (waves(x * 2, z * 2) - 0.5),
  cobble: (x, z) =>
    0.021 * (waves(x * 2.3 + 40, z * 2.3) - 0.5) + 0.012 * (waves(x * 8.5, z * 8.5) - 0.5),
  gravel: (x, z) => 0.03 * (waves(x * 2.1, z * 2.1) - 0.5) + 0.012 * (waves(x * 7, z * 7) - 0.5),
  other: (x, z) => 0.008 * (waves(x * 1.4, z * 1.4) - 0.5),
};

const distanceTo = (thing, x, z) => Math.hypot(x - thing.x, z - thing.z);

// How far a patch of road that has sunk goes down here.
function sunkBy(patches, x, z) {
  let depth = 0;
  for (const patch of patches) {
    const part = Math.hypot((x - patch.x) / patch.halfWidth, (z - patch.z) / patch.halfLength);
    if (part < 1) {
      depth += patch.depth * (1 - part * part) ** 2;
    }
  }

  return depth;
}

function trenchDepth(trench, x, z) {
  if (!trench || x <= trench.x0 || x >= trench.x1 || z <= trench.z0 || z >= trench.z1) {
    return 0;
  }

  const fromEdge = Math.min(x - trench.x0, trench.x1 - x, z - trench.z0, trench.z1 - z);
  return TRENCH_DEPTH * Math.min(1, fromEdge / 0.15);
}

// Somebody lying on the road: [x0, z0, x1, z1, height, half width].
function lumpHeight([x0, z0, x1, z1, height, halfWidth], x, z) {
  const lengthSquared = (x1 - x0) ** 2 + (z1 - z0) ** 2;
  const share = lengthSquared
    ? clamp(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / lengthSquared, 0, 1)
    : 0;
  const part = Math.hypot(x - x0 - (x1 - x0) * share, z - z0 - (z1 - z0) * share) / halfWidth;
  return part < 1 ? height * (1 - part * part) ** 2 : 0;
}

export function layGround(town, weather, grid) {
  const { rough } = town;
  const drains = town.drains.map(([x, z]) => ({ x, z }));
  const holes = town.holes.map(([x, z, radius, depth, isWet]) => ({ x, z, radius, depth, isWet }));
  const sunken = town.sunk.map(([x, z, halfWidth, halfLength, depth]) => ({
    x,
    z,
    halfWidth,
    halfLength,
    depth,
    minX: x - halfWidth,
    maxX: x + halfWidth,
    minZ: z - halfLength,
    maxZ: z + halfLength,
  }));
  const isSnowy = weather.name === 'Snow';
  const isRainy = weather.name === 'Rain';
  const { tarPieces, isTarred, isTarredStreet, floorAt, materialAt } = layOutSurfaces(
    town.surfaces,
    grid,
  );
  const { walks, broken, walkAt, brokenAt, raisedBy } = laySidewalks(town, grid);
  const sunkenNear = grid.sort(sunken, (patch) => patch);
  const lumps = []; // people lying on the road, kept up to date by js/driving/crash.js

  const slope = (x, z) =>
    town.base(x, z) +
    rough * town.calm(x, z) * visibleWaves(x, z) -
    rough * sunkBy(sunkenNear[grid.squareAt(x, z)], x, z);

  const stairs = (town.stairs || []).map((place) => buildStairs(place, slope));
  const stairsAt = (x, z) => findStairs(stairs, x, z);

  const smooth = (x, z) => {
    const height = slope(x, z);
    const found = stairsAt(x, z);
    return found ? stairHeight(found, height) : height;
  };

  const ground = (x, z) => {
    const walk = walkAt(x, z);
    return walk ? smooth(x, z) + raisedBy(walk, x, z) : smooth(x, z);
  };

  // From the smooth street up or down to the stones.
  const streetTexture = (x, z) => {
    const material = materialAt(x, z);
    if (material === 'cobble') {
      return rough * TEXTURE.cobble(x, z);
    }

    return (TEXTURE[material] ?? TEXTURE.other)(x, z);
  };

  function height(x, z) {
    const walk = walkAt(x, z);
    const place = brokenAt(x, z);
    let total = smooth(x, z);
    total += walk
      ? raisedBy(walk, x, z) * Math.min(1, distanceToKerb(walk, x, z) / 0.07) +
        TEXTURE.pavement(x, z)
      : streetTexture(x, z);
    if (place) {
      total += rubbleHeight(place, x, z);
    }

    if (!walk) {
      for (const hole of holes) {
        const distance = distanceTo(hole, x, z);
        if (distance < hole.radius) {
          total -= hole.depth * (1 - (distance / hole.radius) ** 2);
        }
      }

      for (const drain of drains) {
        const distance = distanceTo(drain, x, z);
        if (distance < DRAIN_RADIUS) {
          total -= DRAIN_DEPTH * Math.min(1, (DRAIN_RADIUS - distance) / 0.04);
        }
      }
    }

    total -= trenchDepth(town.trench, x, z);
    let highest = 0;
    for (const lump of lumps) {
      highest = Math.max(highest, lumpHeight(lump, x, z));
    }

    return total + highest;
  }

  /** What a wheel hits here: 2 a hole, 1 a drain, 0 nothing. */
  function bump(x, z) {
    if (holes.some((hole) => distanceTo(hole, x, z) < hole.radius * 0.8)) {
      return 2;
    }

    return drains.some((drain) => distanceTo(drain, x, z) < 0.34) ? 1 : 0;
  }

  /** Is there water under a wheel? Some holes are always wet, the others only in the rain. */
  const puddle = (x, z) =>
    !isSnowy &&
    holes.some((hole) => (hole.isWet || isRainy) && distanceTo(hole, x, z) < hole.radius * 0.85);

  /** What a tyre rolls on: its grip "mu", the material, and how much it holds the car back. */
  function surface(x, z) {
    const snowDrag = isSnowy ? 0.02 : 0;
    if (walkAt(x, z)) {
      return { mu: weather.grip.pavement, type: 'pavement', drag: snowDrag };
    }

    const isOnDrain = drains.some((drain) => distanceTo(drain, x, z) < 0.33);
    const type = isOnDrain ? 'iron' : materialAt(x, z);
    return { mu: weather.grip[type], type, drag: (type === 'gravel' ? 0.035 : 0) + snowDrag };
  }

  return {
    smooth,
    ground,
    height,
    surface,
    bump,
    puddle,
    lumps,
    materialAt,
    floorAt,
    isTarred,
    isTarredStreet,
    tarPieces,
    stairs,
    stairsAt,
    walks,
    walkAt,
    broken,
  };
}
