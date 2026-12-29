// Bends the bodywork of a car where it was hit. A blow pushes in everything near it by a rule that
// only depends on the place, so paint, chrome, lamps and number plate stay together.

import { clamp, ease } from '../../numbers.js';

const LOADED = 0.05; // metres that the side of a full truck bed gives way
const BELT = 0.8; // metres above the road: below are doors, above windows

/** One blow, see driving/damage.js, ready to push points of a car. */
class Dent {
  /** "bounds" is { start, end, halfWidth } of the bodywork, and "bed", where that of a truck begins. */
  constructor({ depth, isLow, part, place }, bounds) {
    this.bounds = bounds;
    this.part = part;
    this.isSide = part === 'left' || part === 'right';
    this.sign = part === 'front' || part === 'left' ? 1 : -1; // which way the metal goes
    this.place = place;
    this.width = 0.34 + depth * 1.6; // metres
    this.isLow = isLow;
    this.depth = depth;
    this.reach = 0.2 + 2.3 * depth; // how far in the car still gives way
    this.skin = 0;
  }

  /** How far a point lies behind the outermost point of that side of the car. */
  inside(x, z) {
    const { end, halfWidth, start } = this.bounds;
    switch (this.part) {
      case 'front':
        return z - start;
      case 'back':
        return end - z;
      default:
        return halfWidth + x * this.sign;
    }
  }

  /** Bodywork is round: looks for the metal that is really there in the place that was hit. */
  findSkin({ array, count }) {
    let nearest = 9;
    for (let i = 0; i < count; i++) {
      const y = array[i * 3 + 1];
      const away = array[i * 3 + (this.isSide ? 2 : 0)] - this.place;
      if (y > 0.3 && y < BELT && Math.abs(away) < 0.12) {
        nearest = Math.min(nearest, this.inside(array[i * 3], array[i * 3 + 2]));
      }
    }

    this.skin = nearest < 9 ? nearest : 0;
  }

  /** How much of the blow arrives at a place along that side, and at a height. */
  strengthAt(along, y) {
    const away = (along - this.place) / this.width;
    const above = clamp((y - BELT) / 0.25, 0, 1);
    const height = this.isLow ? Math.exp(-(((y - 0.5) / 0.3) ** 2)) : 1 - 0.85 * ease(above);
    return Math.exp(-away * away) * height;
  }

  /** Moves a point [x, y, z] and says whether it did. */
  push(point, share = 1) {
    const [x, y, z] = point;
    const under = this.inside(x, z) - this.skin;
    if (!this.depth || under > this.reach * 1.3) {
      return false;
    }

    const strength = this.strengthAt(this.isSide ? z : x, y);
    if (strength < 0.02) {
      return false;
    }

    // not by how far in the point is: what lies in front has to stay in front
    const along = this.isSide ? z : x;
    const folds = Math.sin(along * 19 + y * 6 + this.place * 9) * Math.sin(y * 21 - along * 8);
    const part = clamp(1 - under / this.reach, 0, 1);
    const most = z > this.bounds.bed ? LOADED : 1;
    const pushed = Math.min(most, this.depth * strength * part * part * (1 + 0.34 * folds));
    point[this.isSide ? 0 : 2] += this.sign * pushed * share;
    if (!this.isSide && y > 0.5) {
      // the bonnet buckles upwards
      const wave = Math.sin(Math.PI * clamp(under / (this.reach * 1.3), 0, 1)) ** 2;
      point[1] += this.depth * strength * 0.5 * wave * clamp((y - 0.5) / 0.2, 0, 1);
    }

    return true;
  }

  /** How much paint is lost at a point whose normal is "facing", 0 to 1. */
  wearAt([x, y, z], facing) {
    const under = this.inside(x, z) - this.skin;
    if (under > 0.16 || facing[this.isSide ? 0 : 2] * this.sign > -0.1) {
      return 0;
    }

    const strength = this.strengthAt(this.isSide ? z : x, y);
    return strength * strength * (1 - ease(clamp(under / 0.16, 0, 1))) * (0.55 + this.depth * 4);
  }
}

/** The mean direction of the faces that meet in each point, not yet of length 1. */
function facings({ array, count }, triangles, sums = new Float32Array(count * 3)) {
  sums.fill(0);
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i] * 3;
    const b = triangles[i + 1] * 3;
    const c = triangles[i + 2] * 3;
    const x1 = array[b] - array[a];
    const y1 = array[b + 1] - array[a + 1];
    const z1 = array[b + 2] - array[a + 2];
    const x2 = array[c] - array[a];
    const y2 = array[c + 1] - array[a + 1];
    const z2 = array[c + 2] - array[a + 2];
    const x = y1 * z2 - z1 * y2;
    const y = z1 * x2 - x1 * z2;
    const z = x1 * y2 - y1 * x2;
    for (const corner of [a, b, c]) {
      sums[corner] += x;
      sums[corner + 1] += y;
      sums[corner + 2] += z;
    }
  }

  return sums;
}

/**
 * Bends the points of one or more shapes that share them. "triangles" are those of all these shapes.
 * "share" is less than 1 for what must not come through the paint in a fold.
 * The light follows the bend: each normal turns as far as the faces round it have turned.
 */
function bend({ normal, position, wear }, triangles, dent, share = 1) {
  const { array } = position;
  const moved = [];
  const point = [0, 0, 0];
  const facing = [0, 0, 0];
  const places = array.slice();
  for (let i = 0; i < position.count; i++) {
    const k = i * 3;
    point[0] = array[k];
    point[1] = array[k + 1];
    point[2] = array[k + 2];
    if (wear) {
      facing[0] = normal.array[k];
      facing[2] = normal.array[k + 2];
      const lost = dent.wearAt(point, facing);
      if (lost > 0.01) {
        wear.array[i] = Math.min(1, wear.array[i] + lost);
        wear.needsUpdate = true;
      }
    }

    if (dent.push(point, share)) {
      moved.push(i);
      places[k] = point[0];
      places[k + 1] = point[1];
      places[k + 2] = point[2];
    }
  }

  if (!moved.length) {
    return;
  }

  const isMoved = new Uint8Array(position.count);
  for (const i of moved) {
    isMoved[i] = 1;
  }

  const near = [];
  for (let i = 0; i < triangles.length; i += 3) {
    if (isMoved[triangles[i]] || isMoved[triangles[i + 1]] || isMoved[triangles[i + 2]]) {
      near.push(triangles[i], triangles[i + 1], triangles[i + 2]);
    }
  }

  const before = facings(position, near);
  array.set(places);
  const after = facings(position, near);
  for (const i of moved) {
    turnNormal(normal.array, before, after, i * 3);
  }

  position.needsUpdate = normal.needsUpdate = true;
}

function turnNormal(normals, before, after, k) {
  const lengthBefore = Math.hypot(before[k], before[k + 1], before[k + 2]) || 1;
  const lengthAfter = Math.hypot(after[k], after[k + 1], after[k + 2]) || 1;
  const turned = [0, 1, 2].map(
    (axis) => normals[k + axis] + after[k + axis] / lengthAfter - before[k + axis] / lengthBefore,
  );
  const length = Math.hypot(...turned) || 1;
  turned.forEach((value, axis) => {
    normals[k + axis] = value / length;
  });
}

export { Dent, bend };
