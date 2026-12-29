// A coarse grid over the town. It knows which things lie near a place, so that a question about a
// place costs no more in a big town than in a small one.

import { clamp } from '../numbers.js';

const SQUARE = 8; // metres

/** The smallest upright box around some points: { minX, maxX, minZ, maxZ }. */
export function boxAround(points) {
  const xs = points.map((point) => point[0]);
  const zs = points.map((point) => point[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export class PlaceGrid {
  constructor([west, north, east, south]) {
    this.west = west;
    this.north = north;
    // one more row and column on each side stand for everything outside
    this.columns = Math.ceil((east - west) / SQUARE) + 2;
    this.rows = Math.ceil((south - north) / SQUARE) + 2;
    this.squareSize = SQUARE;
  }

  columnOf(x) {
    return clamp(Math.floor((x - this.west) / SQUARE) + 1, 0, this.columns - 1);
  }

  rowOf(z) {
    return clamp(Math.floor((z - this.north) / SQUARE) + 1, 0, this.rows - 1);
  }

  /** The number of the square a place is in. */
  squareAt(x, z) {
    return this.columnOf(x) + this.rowOf(z) * this.columns;
  }

  /** For every square, the things whose box touches it. */
  sort(things, boxOf) {
    const lists = Array.from({ length: this.columns * this.rows }, () => []);
    for (const thing of things) {
      const box = boxOf(thing);
      for (let row = this.rowOf(box.minZ); row <= this.rowOf(box.maxZ); row++) {
        for (let column = this.columnOf(box.minX); column <= this.columnOf(box.maxX); column++) {
          lists[column + row * this.columns].push(thing);
        }
      }
    }

    return lists;
  }
}
