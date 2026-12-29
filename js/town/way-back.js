// The way to the bay for a car that has left the marked way. The town is cut into squares of a
// metre. For each of them it is worked out once how far it is from there to the bay; after that a
// new way takes a millisecond or so to find.

import { distancesAlong, partOf, withPointEvery } from './curves.js';
import { path as streets, ways } from './street-plan.js';

const BLOCKED = 0.8; // metres from a wall or a tree: no way through for the middle of a car
const TIGHT = 2; // metres; closer than this it is better to keep away
const LIGHT = 30; // kilograms: a chair or a pot is no reason to turn back
const LAST_JOIN = 8; // metres before the bay by which one is back on the marked way
const LOOK_AHEAD = 3; // metres before the car where a new way starts
const NO_TURNING = 7; // metres around the car in which the way doesn't lead back
const HAIRPIN = 28; // metres worth going so as not to join the marked way against its direction
const WORTH_TURNING = 150; // metres a way ahead may be longer before turning round is better

// A metre of this counts as so many.
const COST = {
  lane: 1, // driving with the traffic
  street: 1.2,
  against: 1.9, // the traffic
  tight: 2,
  alley: 2.5, // for people on foot
  sidewalk: 3,
  stairs: 6,
};

const NEIGHBOURS = [-1, 0, 1].flatMap((dz) =>
  [-1, 0, 1].filter((dx) => dx || dz).map((dx) => ({ dx, dz, length: Math.hypot(dx, dz) })),
);

/** What is open, the cheapest first. */
class Queue {
  items = [];

  push(cost, square) {
    const { items } = this;
    let i = items.length;
    while (i) {
      const parent = (i - 1) >> 1;
      if (items[parent].cost <= cost) {
        break;
      }

      items[i] = items[parent];
      i = parent;
    }

    items[i] = { cost, square };
  }

  pop() {
    const { items } = this;
    const first = items[0];
    const last = items.pop();
    const { length } = items;
    if (!length) {
      return first;
    }

    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child + 1 < length && items[child + 1].cost < items[child].cost) {
        child++;
      }

      if (child >= length || items[child].cost >= last.cost) {
        break;
      }

      items[i] = items[child];
      i = child;
    }

    items[i] = last;
    return first;
  }
}

/**
 * Every point nudged towards the ones beside it, a few times over. The ends stay, and so does what
 * would end up where "isFree" says no.
 */
function soften(line, times, isFree) {
  let soft = line;
  for (let time = 0; time < times; time++) {
    const last = soft;
    soft = last.map((point, i) => {
      if (!i || i === last.length - 1) {
        return point;
      }

      const [x, z] = [0, 1].map(
        (axis) => (last[i - 1][axis] + 2 * point[axis] + last[i + 1][axis]) / 4,
      );
      return isFree(x, z) ? [x, z] : point;
    });
  }

  return soft;
}

export class WayBack {
  /** "route" is the marked way: a line of [x, z] that ends in the bay. */
  constructor(city, route) {
    const [west, north, east, south] = city.def.bounds;
    this.west = Math.floor(west);
    this.north = Math.floor(north);
    this.columns = Math.ceil(east) - this.west;
    this.rows = Math.ceil(south) - this.north;
    this.route = route;
    const size = this.columns * this.rows;
    this.cost = new Float32Array(size).fill(COST.street); // of a metre there; Infinity: no way through
    this.laneX = new Float32Array(size); // which way the traffic goes, 0, 0 where there is none
    this.laneZ = new Float32Array(size);
    this.toBay = new Float64Array(size).fill(Infinity); // what the way from there costs
    this.next = new Int32Array(size).fill(-1); // the next square on it, -1 on the marked way
    this.joins = new Map(); // squares on the marked way: metres from its start
    this.layStreets(city);
    this.routeX = new Float32Array(size); // which way the marked way goes, 0, 0 beside it
    this.routeZ = new Float32Array(size);
    this.layLanes(city.def.traffic.lines);
    this.measure();
  }

  squareAt(x, z) {
    const column = Math.floor(x) - this.west;
    const row = Math.floor(z) - this.north;
    const isInTown = column >= 0 && row >= 0 && column < this.columns && row < this.rows;
    return isInTown ? column + row * this.columns : -1;
  }

  middleOf(square) {
    const column = square % this.columns;
    return [this.west + column + 0.5, this.north + (square - column) / this.columns + 0.5];
  }

  isOpen = (square) => square >= 0 && this.cost[square] < Infinity;

  /** Calls "visit" with each square around a place and how far its middle is from there. */
  around([x, z], reach, visit) {
    for (let dz = -Math.ceil(reach); dz <= reach + 1; dz++) {
      for (let dx = -Math.ceil(reach); dx <= reach + 1; dx++) {
        const square = this.squareAt(x + dx, z + dz);
        if (square >= 0) {
          const [middleX, middleZ] = this.middleOf(square);
          visit(square, Math.hypot(middleX - x, middleZ - z));
        }
      }
    }
  }

  layStreets(city) {
    const { cost } = this;
    const makeDearer = (line, halfWidth, price) => {
      for (const place of withPointEvery(line, 1)) {
        this.around(place, halfWidth, (square, distance) => {
          if (distance < halfWidth) {
            cost[square] = Math.max(cost[square], price);
          }
        });
      }
    };

    for (const name in ways) {
      if (ways[name].foot) {
        makeDearer(streets[name], ways[name].wide / 2, COST.alley);
      }
    }

    for (const { a, b, wide } of city.def.stairs) {
      makeDearer([a, b], wide / 2 + 0.5, COST.stairs);
    }

    city.obstacles.forEach((obstacle) => this.keepAwayFrom(obstacle));
    this.closeHouses(city);
  }

  /**
   * Shuts whatever can't be reached from the marked way, without asking about each square of a
   * house, and keeps to the road where there is a sidewalk.
   */
  closeHouses(city) {
    const { columns } = this;
    const reached = new Set(this.route.map((place) => this.squareAt(...place)).filter(this.isOpen));
    for (const square of reached) {
      for (const other of [square - 1, square + 1, square - columns, square + columns]) {
        if (!reached.has(other) && this.isOpen(other) && !city.inside(...this.middleOf(other))) {
          reached.add(other);
        }
      }
    }

    for (let square = 0; square < this.cost.length; square++) {
      if (!reached.has(square)) {
        this.cost[square] = Infinity;
      } else if (city.walkAt(...this.middleOf(square))) {
        this.cost[square] = Math.max(this.cost[square], COST.sidewalk);
      }
    }
  }

  keepAwayFrom({ x, z, hx, hz, a: angle = 0, mass = Infinity }) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.around([x, z], Math.hypot(hx, hz) + TIGHT, (square) => {
      const [middleX, middleZ] = this.middleOf(square);
      const dx = middleX - x;
      const dz = middleZ - z;
      const distance = Math.hypot(
        Math.max(0, Math.abs(dx * cos + dz * sin) - hx),
        Math.max(0, Math.abs(dz * cos - dx * sin) - hz),
      );
      if (distance < BLOCKED && mass > LIGHT) {
        this.cost[square] = Infinity;
      } else if (distance < TIGHT) {
        this.cost[square] = Math.max(this.cost[square], COST.tight);
      }
    });
  }

  layLanes(lines) {
    const nearest = new Float32Array(this.cost.length).fill(1.2);
    for (const name in lines) {
      const line = withPointEvery(lines[name], 1);
      for (let i = 1; i < line.length; i++) {
        const [x, z] = line[i - 1];
        const length = Math.hypot(line[i][0] - x, line[i][1] - z) || 1;
        this.around([x, z], 1.2, (square, distance) => {
          if (distance < nearest[square]) {
            nearest[square] = distance;
            this.laneX[square] = (line[i][0] - x) / length;
            this.laneZ[square] = (line[i][1] - z) / length;
          }
        });
      }
    }
  }

  /** The squares beside this one that a car gets to, and what the step there costs. */
  forEachStep(square, isBackwards, visit) {
    const { columns, cost, laneX, laneZ } = this;
    const column = square % columns;
    for (const { dx, dz, length } of NEIGHBOURS) {
      const other = square + dx + dz * columns;
      if (column + dx < 0 || column + dx >= columns || !this.isOpen(other)) {
        continue;
      }

      if (dx && dz && !(this.isOpen(square + dx) && this.isOpen(square + dz * columns))) {
        continue; // not across the corner of a house
      }

      const to = isBackwards ? square : other;
      const way = isBackwards ? -1 : 1;
      const along = ((dx * laneX[to] + dz * laneZ[to]) / length) * way;
      const isLane = laneX[to] || laneZ[to];
      const traffic =
        !isLane || Math.abs(along) < 0.35 ? COST.street : along > 0 ? COST.lane : COST.against;
      const metres = (length * cost[to] * traffic) / COST.street;
      visit(other, metres + this.joining(to, dx * way, dz * way, length));
    }
  }

  /** Coming onto the marked way against its direction costs extra. */
  joining(to, dx, dz, length) {
    const x = this.routeX[to];
    const z = this.routeZ[to];
    return HAIRPIN * Math.max(0, -(dx * x + dz * z) / length);
  }

  /** From the marked way outwards to every place in town (Dijkstra's algorithm). */
  measure() {
    const { route, toBay, next, joins } = this;
    const queue = new Queue();
    const line = withPointEvery(route, 0.5);
    const distances = distancesAlong(line);
    const length = distances.at(-1);
    line.forEach((place, i) => {
      const square = this.squareAt(...place);
      const rest = length - distances[i];
      if (rest >= LAST_JOIN && this.isOpen(square) && rest < toBay[square]) {
        toBay[square] = rest;
        joins.set(square, distances[i]);
        const [nextX, nextZ] = line[i + 1];
        const step = distances[i + 1] - distances[i];
        this.routeX[square] = (nextX - place[0]) / step;
        this.routeZ[square] = (nextZ - place[1]) / step;
      }
    });
    joins.forEach((_, square) => queue.push(toBay[square], square));
    while (queue.items.length) {
      const { cost, square } = queue.pop();
      if (cost > toBay[square]) {
        continue;
      }

      this.forEachStep(square, true, (other, step) => {
        if (cost + step < toBay[other]) {
          toBay[other] = cost + step;
          next[other] = square;
          joins.delete(other);
          queue.push(cost + step, other);
        }
      });
    }
  }

  /**
   * A line of [x, z] from the car to the bay, or null where there is none. It leads on ahead
   * unless turning round is much shorter.
   */
  find(x, z, heading) {
    const forward = [Math.sin(heading), -Math.cos(heading)];
    const squares = this.findAhead(x, z, forward) ?? this.findShortest(x, z);
    if (!squares) {
      return null;
    }

    const joinsAt = this.joins.get(squares.at(-1));
    const way = [[x, z], ...squares.map((square) => this.middleOf(square))];
    const { route } = this;
    const length = distancesAlong(route).at(-1);
    return soften(
      [...way, ...withPointEvery(partOf(route, joinsAt + 2, length), 1)],
      8,
      (wayX, wayZ) => this.isOpen(this.squareAt(wayX, wayZ)),
    );
  }

  findShortest(x, z) {
    let square = this.squareAt(x, z);
    if (!this.reachesBay(square)) {
      let nearest = 4;
      this.around([x, z], 3, (other, distance) => {
        if (distance < nearest && this.reachesBay(other)) {
          nearest = distance;
          square = other;
        }
      });
    }

    if (!this.reachesBay(square)) {
      return null;
    }

    const squares = [square];
    while (this.next[square] >= 0) {
      square = this.next[square];
      squares.push(square);
    }

    return squares;
  }

  reachesBay = (square) => square >= 0 && this.toBay[square] < Infinity;

  /** The shortest way that doesn't begin by turning round (A*, guided by "toBay"). */
  findAhead(x, z, [forwardX, forwardZ]) {
    let start = -1;
    for (let ahead = 0; ahead <= LOOK_AHEAD; ahead++) {
      const square = this.squareAt(x + forwardX * ahead, z + forwardZ * ahead);
      if (!this.reachesBay(square)) {
        break;
      }

      start = square;
    }

    if (start < 0) {
      return null;
    }

    const isBehind = (square) => {
      const [middleX, middleZ] = this.middleOf(square);
      const dx = middleX - x;
      const dz = middleZ - z;
      return dx * forwardX + dz * forwardZ < 0 && Math.hypot(dx, dz) < NO_TURNING;
    };

    const { joins, toBay } = this;
    const longest = toBay[start] + WORTH_TURNING;
    const costs = new Map([[start, 0]]);
    const cameFrom = new Map();
    const queue = new Queue();
    queue.push(toBay[start], start);
    while (queue.items.length) {
      const { cost: total, square } = queue.pop();
      if (joins.has(square)) {
        const squares = [square];
        while (cameFrom.has(squares[0])) {
          squares.unshift(cameFrom.get(squares[0]));
        }

        return squares;
      }

      const cost = costs.get(square);
      if (total > cost + toBay[square] + 1e-6) {
        continue;
      }

      this.forEachStep(square, false, (other, step) => {
        const through = cost + step;
        const isWorthIt =
          through + toBay[other] < longest && through < (costs.get(other) ?? Infinity);
        if (isWorthIt && !isBehind(other)) {
          costs.set(other, through);
          cameFrom.set(other, square);
          queue.push(through + toBay[other], other);
        }
      });
    }

    return null;
  }
}
