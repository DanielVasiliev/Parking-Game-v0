// The town as a walking map: what a step costs in each half metre of it. Sidewalks and house fronts
// are easy going, carriageways are not, zebra crossings are fine, and 0 is a wall. In streets without
// a sidewalk that goes for the strip along the houses and for the middle. findWay() looks for the
// cheapest way, which is not always the shortest one.

import { clamp } from '../numbers.js';
import { withPointEvery } from '../town/curves.js';

const CELL = 0.5; // metres
const EVERYWHERE = 1e9;

const COST = { sidewalk: 10, square: 13, zebra: 14, lane: 40, asphalt: 46 };
const BESIDE_WALL = 3; // extra: people keep half a step away from walls
const SIDE = 1.3; // metres from the houses that people keep to where there is no sidewalk
// Like people in the country, they rather walk towards the cars than with a car at their back. That
// many times dearer is the side where cars come from behind.
const WITH_TRAFFIC = 2.2;
const ALLEY_MIDDLE = 24; // cost: in an alley only the player drives, so it matters less there

/** Cells to look at next, the most promising first. */
class Queue {
  constructor() {
    this.cells = [];
    this.costs = [];
  }

  get length() {
    return this.cells.length;
  }

  put(at, cell, cost) {
    this.cells[at] = cell;
    this.costs[at] = cost;
  }

  add(cell, cost) {
    let at = this.cells.length;
    while (at) {
      const parent = (at - 1) >> 1;
      if (this.costs[parent] <= cost) {
        break;
      }

      this.put(at, this.cells[parent], this.costs[parent]);
      at = parent;
    }

    this.put(at, cell, cost);
  }

  takeFirst() {
    const [first] = this.cells;
    const cell = this.cells.pop();
    const cost = this.costs.pop();
    const count = this.cells.length;
    if (!count) {
      return first;
    }

    let at = 0;
    for (;;) {
      let child = at * 2 + 1;
      if (child >= count) {
        break;
      }

      if (child + 1 < count && this.costs[child + 1] < this.costs[child]) {
        child++;
      }

      if (this.costs[child] >= cost) {
        break;
      }

      this.put(at, this.cells[child], this.costs[child]);
      at = child;
    }

    this.put(at, cell, cost);
    return first;
  }
}

class WalkingMap {
  /** "keepsAside" is false only for replays of drives from when people walked in the middle. */
  constructor(city, lines, keepsAside = true) {
    const [west, north, east, south] = city.def.bounds;
    this.city = city;
    this.west = west;
    this.north = north;
    this.width = Math.ceil((east - west) / CELL);
    this.height = Math.ceil((south - north) / CELL);
    const size = this.width * this.height;
    this.cost = new Uint8Array(size);
    this.road = new Uint8Array(size); // 1 where cars drive
    this.flow = new Map(); // at the sides of streets: cell to the direction [x, z] of the cars beside it
    this.measure(this.findLanes(lines));
    if (keepsAside) {
      (city.def.streets || []).forEach((street) => this.avoidMiddle(street));
    }

    this.closeCorners(city.def.blocks);
    (city.def.zebras || []).forEach((zebra) => this.addZebra(zebra));
    this.avoidWalls();

    // For findWay(). A cell counts as seen, done or taken when it holds the number of this search,
    // so nothing has to be wiped in between.
    this.search = 1;
    this.costFromStart = new Float32Array(size);
    this.cameFrom = new Int32Array(size);
    this.seen = new Uint32Array(size);
    this.done = new Uint32Array(size);
    this.taken = new Uint32Array(size);
  }

  // ---------- drawing the map

  /** Marks the cells that cars drive over: within 1.2 metres of the middle of a traffic line. */
  findLanes(lines) {
    const { height, north, west, width } = this;
    const lanes = new Uint8Array(width * height);
    for (const line of Object.values(lines)) {
      for (let s = 0; s < line.len; s += 0.4) {
        const [x, z] = line.at(s);
        const column = Math.floor((x - west) / CELL);
        const row = Math.floor((z - north) / CELL);
        for (let j = Math.max(0, row - 2); j <= Math.min(height - 1, row + 2); j++) {
          for (let i = Math.max(0, column - 2); i <= Math.min(width - 1, column + 2); i++) {
            const cellX = west + (i + 0.5) * CELL;
            const cellZ = north + (j + 0.5) * CELL;
            if (Math.hypot(cellX - x, cellZ - z) < 1.2) {
              lanes[i + j * width] = 1;
            }
          }
        }
      }
    }

    return lanes;
  }

  measure(lanes) {
    const { city, height, north, west, width } = this;
    const inWall = this.findWalls();
    for (let j = 1; j < height - 1; j++) {
      for (let i = 1; i < width - 1; i++) {
        if (inWall(i, j)) {
          continue;
        }

        const cell = i + j * width;
        const x = west + (i + 0.5) * CELL;
        const z = north + (j + 0.5) * CELL;
        if (city.walkAt(x, z)) {
          this.cost[cell] = COST.sidewalk;
        } else if (city.isTarredStreet(x, z)) {
          this.cost[cell] = COST.asphalt;
          this.road[cell] = 1;
        } else {
          this.cost[cell] = lanes[cell] ? COST.lane : COST.square;
          this.road[cell] = lanes[cell];
        }
      }
    }
  }

  /** All of a street but a strip along the houses is for cars, also what is between two lanes. */
  avoidMiddle({ line, wide, foot: isAlley }) {
    const { cost, road } = this;
    const reach = wide / 2 - SIDE;
    const cells = Math.ceil(wide / 2 / CELL);
    const spots = withPointEvery(line, CELL);
    spots.forEach(([x, z], place) => {
      const [toX, toZ] = spots[Math.min(place + 1, spots.length - 1)];
      const [fromX, fromZ] = spots[Math.max(place - 1, 0)];
      const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
      const onward = [(toX - fromX) / length, (toZ - fromZ) / length];
      for (let j = -cells; j <= cells; j++) {
        for (let i = -cells; i <= cells; i++) {
          const cell = this.cellAt(x + i * CELL, z + j * CELL);
          const [cellX, cellZ] = this.spotOf(cell);
          const distance = Math.hypot(cellX - x, cellZ - z);
          if (cost[cell] !== COST.square || distance >= wide / 2) {
            continue;
          }

          if (distance < reach) {
            cost[cell] = isAlley ? ALLEY_MIDDLE : COST.lane;
            road[cell] = isAlley ? 0 : 1;
          } else if (!isAlley) {
            // cars drive on the right
            const isRight = (cellZ - z) * onward[0] - (cellX - x) * onward[1] > 0;
            this.flow.set(cell, isRight ? onward : [-onward[0], -onward[1]]);
          }
        }
      }
    });
    for (const cell of this.flow.keys()) {
      if (road[cell]) {
        this.flow.delete(cell);
      }
    }
  }

  /** What a cell costs somebody who walks in the direction [x, z], of length 1. */
  costTowards(cell, x, z) {
    const flow = this.flow.get(cell);
    const isWithTraffic = flow && flow[0] * x + flow[1] * z > 0.5;
    return this.cost[cell] * (isWithTraffic ? WITH_TRAFFIC : 1);
  }

  /** Looks for walls at the middle of each cell and of its four edges. */
  findWalls() {
    const { city, height, north, west, width } = this;
    const columns = width * 2 + 1; // of points half a cell apart
    const walls = new Uint8Array(columns * (height * 2 + 1));
    for (let j = 0; j <= height * 2; j++) {
      for (let i = 0; i < columns; i++) {
        const isCorner = i % 2 === 0 && j % 2 === 0;
        if (!isCorner && city.inside(west + (i * CELL) / 2, north + (j * CELL) / 2)) {
          walls[i + j * columns] = 1;
        }
      }
    }

    const middleAndEdges = [0, -1, 1, -columns, columns];
    return (column, row) => {
      const middle = 2 * column + 1 + (2 * row + 1) * columns;
      return middleAndEdges.some((step) => walls[middle + step]);
    };
  }

  /** The tip of a house's corner can hide between the points looked at. */
  closeCorners(blocks) {
    const [west, north, east, south] = this.city.def.bounds;
    for (const [x, z] of blocks.flat()) {
      if (x > west && z > north && x < east && z < south) {
        this.cost[this.cellAt(x, z)] = 0;
      }
    }
  }

  addZebra({ x, z, a: heading = 0, hx, hz }) {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const reach = Math.ceil(Math.hypot(hx, hz) / CELL) + 1;
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const cell = this.cellAt(x + i * CELL, z + j * CELL);
        const [cellX, cellZ] = this.spotOf(cell);
        const apartX = cellX - x;
        const apartZ = cellZ - z;
        const isInside =
          Math.abs(apartX * cos + apartZ * sin) < hx && Math.abs(apartX * sin - apartZ * cos) < hz;
        if (isInside && this.cost[cell] > COST.zebra) {
          this.cost[cell] = COST.zebra;
        }
      }
    }
  }

  avoidWalls() {
    const { cost, height, width } = this;
    const besides = [-1, 1, -width, width];
    for (let j = 1; j < height - 1; j++) {
      for (let i = 1; i < width - 1; i++) {
        const cell = i + j * width;
        if (cost[cell] && besides.some((step) => !cost[cell + step])) {
          cost[cell] += BESIDE_WALL;
        }
      }
    }
  }

  // ---------- reading it

  cellAt(x, z) {
    const column = clamp(Math.floor((x - this.west) / CELL), 0, this.width - 1);
    const row = clamp(Math.floor((z - this.north) / CELL), 0, this.height - 1);
    return column + row * this.width;
  }

  /** The middle of a cell. */
  spotOf(cell) {
    return [
      this.west + ((cell % this.width) + 0.5) * CELL,
      this.north + (Math.floor(cell / this.width) + 0.5) * CELL,
    ];
  }

  isFree(x, z) {
    return this.cost[this.cellAt(x, z)] > 0;
  }

  isRoad(x, z) {
    return this.road[this.cellAt(x, z)] === 1;
  }

  /** Not a wall, and nothing stands there in this search. */
  isOpen(cell) {
    return this.cost[cell] && this.taken[cell] !== this.search;
  }

  /** The nearest spot where somebody can stand, preferably not on the road. Null if none is near. */
  nearestSpot(x, z, reach) {
    const cell = this.nearestOpenCell(x, z, reach);
    return cell < 0 ? null : this.spotOf(cell);
  }

  nearestOpenCell(x, z, reach) {
    const cell = this.cellAt(x, z);
    if (this.isOpen(cell)) {
      return cell;
    }

    return this.nearestCell(x, z, Math.ceil(reach / CELL), (other, distance) =>
      this.isOpen(other) ? distance + this.road[other] * 0.8 : EVERYWHERE,
    );
  }

  /** The nearest spot with no wall right beside it. */
  roomySpot(x, z) {
    const { cost, width } = this;
    const around = [0, 1, -1, width, -width, width + 1, width - 1, 1 - width, -width - 1];
    const cell = this.nearestCell(x, z, 4, (other, distance) =>
      around.every((step) => cost[other + step]) ? distance : EVERYWHERE,
    );
    return cell < 0 ? this.nearestSpot(x, z, 1.5) : this.spotOf(cell);
  }

  /** The best cell within some cells of a spot, or -1. "rate" gives how bad one is. */
  nearestCell(x, z, reach, rate) {
    let least = EVERYWHERE;
    let best = -1;
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const cell = this.cellAt(x + i * CELL, z + j * CELL);
        const [cellX, cellZ] = this.spotOf(cell);
        const badness = rate(cell, Math.hypot(cellX - x, cellZ - z));
        if (badness < least) {
          least = badness;
          best = cell;
        }
      }
    }

    return best;
  }

  // ---------- finding a way

  /**
   * Finds the way from one spot to another, a little at a time: call the iterator until it is
   * done. Its value is a list of spots, or null when there is no way. "circles" lists what stands
   * around now: [x, z, reach].
   */
  *findWay(from, to, circles) {
    this.search++;
    this.markTaken(circles);
    const start = this.nearestOpenCell(...from, 3);
    const goal = this.nearestOpenCell(...to, 3);
    if (start < 0 || goal < 0 || !(yield* this.explore(start, goal))) {
      return null;
    }

    const cells = [];
    for (let cell = goal; cell >= 0; cell = this.cameFrom[cell]) {
      cells.push(cell);
    }

    cells.reverse();
    yield;
    return yield* this.straighten(cells);
  }

  /** What stood around in the last search no longer counts, so every drive begins with the same map. */
  forgetCircles() {
    this.search++;
  }

  markTaken(circles) {
    for (const [x, z, radius] of circles) {
      const reach = Math.ceil(radius / CELL);
      for (let j = -reach; j <= reach; j++) {
        for (let i = -reach; i <= reach; i++) {
          const cell = this.cellAt(x + i * CELL, z + j * CELL);
          const [cellX, cellZ] = this.spotOf(cell);
          if (Math.hypot(cellX - x, cellZ - z) < radius) {
            this.taken[cell] = this.search;
          }
        }
      }
    }
  }

  /** Spreads out from the start, towards the goal first (this is known as A*). True if it gets there. */
  *explore(start, goal) {
    const { cameFrom, costFromStart, done, search, seen, width } = this;
    const goalColumn = goal % width;
    const goalRow = Math.floor(goal / width);
    const guessLeft = (cell) => {
      const columns = Math.abs((cell % width) - goalColumn);
      const rows = Math.abs(Math.floor(cell / width) - goalRow);
      return 10.5 * (columns + rows - 0.586 * Math.min(columns, rows));
    };

    const queue = new Queue();
    costFromStart[start] = 0;
    seen[start] = search;
    cameFrom[start] = -1;
    queue.add(start, guessLeft(start));
    let count = 0;
    while (queue.length) {
      const cell = queue.takeFirst();
      if (done[cell] === search) {
        continue;
      }

      done[cell] = search;
      if (cell === goal) {
        return true;
      }

      if (++count % 160 === 0) {
        yield;
      }

      this.lookAround(cell, (next, cost) => {
        // the small margin keeps rounding errors from counting as a better way
        if (seen[next] !== search || cost < costFromStart[next] - 0.01) {
          costFromStart[next] = cost;
          seen[next] = search;
          cameFrom[next] = cell;
          queue.add(next, cost + guessLeft(next));
        }
      });
    }

    return false;
  }

  /** Calls "visit" for each neighbour that can be reached, with the cost to get there. */
  lookAround(cell, visit) {
    const { cost, costFromStart, done, search, taken, width } = this;
    const column = cell % width;
    const isClosed = (other) => !cost[other] || taken[other] === search;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const next = cell + i + j * width;
        if (
          (!i && !j) ||
          column + i < 0 ||
          column + i >= width ||
          next < 0 ||
          next >= cost.length ||
          isClosed(next) ||
          done[next] === search
        ) {
          continue;
        }

        const isDiagonal = i && j;
        if (isDiagonal && (isClosed(cell + i) || isClosed(cell + j * width))) {
          continue; // not through the corner of something
        }

        const length = isDiagonal ? 1.414 : 1;
        const here = this.costTowards(cell, i / length, j / length);
        const there = this.costTowards(next, i / length, j / length);
        visit(next, costFromStart[cell] + ((here + there) / 2) * length);
      }
    }
  }

  /** Pulls the string tight wherever the straight line is no dearer than the way round. */
  *straighten(cells) {
    const { costFromStart } = this;
    const spots = [this.spotOf(cells[0])];
    let at = 0;
    let count = 0;
    while (at < cells.length - 1) {
      let next = at + 1;
      for (let far = Math.min(cells.length - 1, at + 48); far > at + 1;) {
        const wayRound = costFromStart[cells[far]] - costFromStart[cells[at]];
        if (this.costOfLine(cells[at], cells[far]) <= wayRound * 1.02 + 1) {
          next = far;
          break;
        }

        far -= far - at > 12 ? 4 : 1;
      }

      spots.push(this.spotOf(cells[next]));
      at = next;
      if (++count % 2 === 0) {
        yield;
      }
    }

    return spots;
  }

  /** What a straight walk costs, with room for the shoulders. */
  costOfLine(from, to) {
    const [fromX, fromZ] = this.spotOf(from);
    const [toX, toZ] = this.spotOf(to);
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    const steps = Math.ceil(length / 0.3);
    let sum = 0;
    for (let i = 0; i <= steps; i++) {
      const x = fromX + ((toX - fromX) * i) / steps;
      const z = fromZ + ((toZ - fromZ) * i) / steps;
      const cell = this.cellAt(x, z);
      const hasRoom =
        this.isOpen(cell) &&
        this.isFree(x - 0.2, z - 0.2) &&
        this.isFree(x + 0.2, z - 0.2) &&
        this.isFree(x - 0.2, z + 0.2) &&
        this.isFree(x + 0.2, z + 0.2);
      if (!hasRoom) {
        return EVERYWHERE;
      }

      const cost = this.costTowards(cell, (toX - fromX) / length, (toZ - fromZ) / length);
      sum += cost * (i && i < steps ? 1 : 0.5);
    }

    return ((sum / steps) * length) / CELL;
  }
}

export { WalkingMap };
