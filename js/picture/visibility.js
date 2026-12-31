// What can be seen from a place in the streets. Houses hide most of the town, so whatever stands
// behind them is not drawn.

import { isOnTrainingGround } from '../town/training-ground.js';

const T = THREE;
const CELL = 8; // metres; the town is divided into squares of this size
const MARGIN = 3; // cells around the town
const DIRECTIONS = 480;
const FARTHEST = 260; // metres
const OVER_ROOF = 44; // metres that a view runs on over the first roof
const NEAR = 50; // everything in this circle is always drawn
const STEP = 1.5; // metres to go before looking again
const TALL_SEEN = 170; // metres; what rises above the roofs is drawn up to here
const BIG = 60; // metres; bigger things, spread over the town, are always drawn

class Visibility {
  constructor(city) {
    const [left, top, right, bottom] = city.def.bounds;
    this.left = left;
    this.top = top;
    this.width = Math.ceil(right - left);
    this.height = Math.ceil(bottom - top);
    this.houses = this.findHouses(city);
    this.columns = Math.ceil(this.width / CELL) + 2 * MARGIN;
    this.rows = Math.ceil(this.height / CELL) + 2 * MARGIN;
    this.seen = new Uint8Array(this.columns * this.rows);
    this.things = [];
    this.lastX = Infinity;
    this.lastZ = Infinity;
    this.sees = (x, z) => !!this.seen[this.cellAt(x, z)];
  }

  /** One number for each square metre: whether a house stands there. */
  findHouses(city) {
    const houses = new Uint8Array(this.width * this.height);
    for (let z = 0; z < this.height; z++) {
      for (let x = 0; x < this.width; x++) {
        const place = [this.left + x + 0.5, this.top + z + 0.5];
        const isHouse = city.inside(...place) && !isOnTrainingGround(city, ...place);
        houses[x + z * this.width] = isHouse ? 1 : 0;
      }
    }

    return houses;
  }

  cellAt(x, z) {
    const column = Math.floor((x - this.left) / CELL) + MARGIN;
    const row = Math.floor((z - this.top) / CELL) + MARGIN;
    return (
      Math.min(this.columns - 1, Math.max(0, column)) +
      Math.min(this.rows - 1, Math.max(0, row)) * this.columns
    );
  }

  /** Takes charge of things that never move far: they are shown only when they are in view. */
  add(things) {
    const box = new T.Box3();
    for (const thing of things) {
      if (!thing.isLight && !box.setFromObject(thing).isEmpty() && !isBig(box)) {
        const middle = box.getCenter(new T.Vector3());
        this.things.push({ thing, middle, cells: this.cellsOf(box) });
      }
    }
  }

  cellsOf({ max, min }) {
    const cells = new Set();
    for (const x of stepsBetween(min.x, max.x)) {
      for (const z of stepsBetween(min.z, max.z)) {
        cells.add(this.cellAt(x, z));
      }
    }

    return [...cells];
  }

  /** Looks around from a place and shows or hides everything. */
  look(x, z) {
    if (Math.hypot(x - this.lastX, z - this.lastZ) < STEP) {
      return;
    }

    this.lastX = x;
    this.lastZ = z;
    this.seen.fill(0);
    this.seeNear(x, z);
    for (let i = 0; i < DIRECTIONS; i++) {
      this.lookAlong(x, z, (i / DIRECTIONS) * Math.PI * 2);
    }

    for (const { cells, middle, thing } of this.things) {
      thing.visible = thing.userData.isTall
        ? Math.hypot(middle.x - x, middle.z - z) < TALL_SEEN
        : cells.some((cell) => this.seen[cell]);
    }
  }

  seeNear(x, z) {
    const distance = (cell, start, place) => {
      const middle = (cell - MARGIN + 0.5) * CELL + start;
      return Math.max(0, Math.abs(middle - place) - CELL / 2);
    };

    for (let row = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++) {
        if (Math.hypot(distance(column, this.left, x), distance(row, this.top, z)) < NEAR) {
          this.seen[column + row * this.columns] = 1;
        }
      }
    }
  }

  lookAlong(x, z, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let end = FARTHEST;
    let isOverRoofs = false;
    for (let distance = 1; distance < end; distance++) {
      const placeX = x + cos * distance;
      const placeZ = z + sin * distance;
      const column = Math.floor(placeX - this.left);
      const row = Math.floor(placeZ - this.top);
      const isOutside = column < 0 || row < 0 || column >= this.width || row >= this.height;
      if (!isOutside || isOverRoofs) {
        this.seen[this.cellAt(placeX, placeZ)] = 1;
      }

      if (!isOverRoofs && (isOutside || this.houses[column + row * this.width])) {
        isOverRoofs = true;
        end = Math.min(FARTHEST, distance + OVER_ROOF);
      }
    }
  }
}

const isBig = ({ max, min }) => Math.max(max.x - min.x, max.z - min.z) > BIG;

/** From start to end in steps of a cell, always with the end itself. */
function stepsBetween(start, end) {
  const steps = [];
  for (let place = start; place < end; place += CELL) {
    steps.push(place);
  }

  return [...steps, end];
}

export { Visibility };
