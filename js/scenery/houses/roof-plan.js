// Decides what each roof covers before anything is built. Every house covers the ground behind its
// own front. Where two fronts meet at a corner, their roofs are cut along the line halfway between
// them, so that they join in a hip or a valley.

import { headOf, lookOf } from './house-look.js';
import { REAR_OVERHANG } from './roof-shape.js';

const RIDGE = 5; // metres behind the wall
const BACK_WALL = 9.4;
const SHORT_WALL = 3.2;
const FARTHEST = 60; // metres that are looked at behind a house

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/** Which way the row turns from one wall to the next: above 0 the corner sticks out. */
function turnBetween(wall, next) {
  const turn = dot(wall.u, next.n);
  return Math.abs(turn) < 0.02 && dot(wall.n, next.n) > 0 ? 0 : turn;
}

/** How far in front of "other" a point of "wall" is: [p, q, r] for p * along + q * out + r. */
const distanceBefore = (wall, other) => [
  dot(wall.u, other.n),
  dot(wall.n, other.n),
  (wall.a[0] - other.a[0]) * other.n[0] + (wall.a[1] - other.a[1]) * other.n[1],
];

/** Where no roof may be: over the courtyards and the special buildings. */
function openPlaces(city) {
  const courtyards = city.courts.map(({ n, u, x, z }) => {
    return { x, z, u, n, half: 4.3, from: 4.7, to: 13.3 };
  });
  const landmarks = (city.def.landmarks || []).map(({ n, w, x, z }) => {
    return { x, z, u: [n[1], -n[0]], n, half: w / 2 + 0.4, from: 0, to: 24 };
  });
  return [...courtyards, ...landmarks];
}

class RoofPlanner {
  constructor(city, houses) {
    this.city = city;
    this.houses = houses;
    this.rows = new Map(); // the houses on each wall
    for (const house of houses) {
      if (!this.rows.has(house.wall)) {
        this.rows.set(house.wall, []);
      }

      this.rows.get(house.wall).push(house);
    }

    this.wallFrom = new Map(); // by the corner it starts at
    this.wallTo = new Map();
    for (const wall of this.rows.keys()) {
      this.wallFrom.set(wall.a, wall);
      this.wallTo.set(wall.b, wall);
    }

    this.blockOf = new Map(); // which block of houses a corner belongs to
    (city.def.blocks || []).forEach((block, i) =>
      block.forEach((corner) => this.blockOf.set(corner, i)),
    );
    this.openPlaces = openPlaces(city);
  }

  isShack({ a, b }) {
    return this.city.def.district?.((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) === 'shack';
  }

  /** A short bit of wall round the corner of a shack. The shack beside it simply ends there. */
  isStub(wall) {
    return wall.len < SHORT_WALL && this.isShack(wall);
  }

  planAll() {
    for (const [wall, row] of this.rows) {
      const corners = this.cornersOf(wall);
      const others = this.wallsBehind(wall, corners.near);
      row.forEach((house, i) => {
        house.roof = this.planRoof(house, corners, others, {
          isFirst: i === 0,
          isLast: i === row.length - 1,
        });
      });
    }

    this.joinAtCorners();
  }

  // ---------- where it is cut

  /**
   * Follows the row to both sides for as long as it keeps turning the same way. "near" are the
   * walls it met, "mitre" says for the left and the right which way the first corner turns.
   */
  cornersOf(wall) {
    const cuts = [];
    const near = new Set([wall]);
    const mitre = [0, 0];
    for (const side of [0, 1]) {
      let from = wall;
      let turn = 0;
      let metres = 0;
      for (let step = 0; step < 6; step++) {
        const next = side ? this.wallFrom.get(from.b) : this.wallTo.get(from.a);
        if (!next || near.has(next) || this.isStub(wall) || this.isStub(next)) {
          break;
        }

        const bend = side ? turnBetween(from, next) : turnBetween(next, from);
        near.add(next);
        if (!bend || (turn && Math.sign(bend) !== turn)) {
          break;
        }

        turn = Math.sign(bend);
        if (!step) {
          mitre[side] = turn;
        }

        const [p, q, r] = distanceBefore(wall, next);
        if (q < -0.97) {
          break; // it runs back the other way
        }

        cuts.push(turn > 0 ? [p, q - 1, r] : [-p, 1 - q, -r]);
        metres += next.len;
        if (metres > 12) {
          break;
        }

        from = next;
      }
    }

    return { cuts, mitre, near };
  }

  planRoof(house, { cuts, mitre }, others, { isFirst, isLast }) {
    const { from, own, to } = house;
    const ownCuts = [...cuts];
    if (!isFirst || !mitre[0]) {
      ownCuts.push([-1, 0, from - 0.03]);
    }

    if (!isLast || !mitre[1]) {
      ownCuts.push([1, 0, -to - 0.03]);
    }

    return {
      ...this.depthOf(house, others),
      cuts: ownCuts,
      mitre: [isFirst ? mitre[0] : 0, isLast ? mitre[1] : 0],
      isCourtyard: own.some((thing) => thing.kind === 'court'),
    };
  }

  // ---------- how far back it goes

  /** Shacks stand close together, so for them the walls round the corner count too. */
  wallsBehind(wall, near) {
    const isShack = this.isShack(wall);
    const block = this.blockOf.get(wall.a);
    return this.city.walls.filter(
      (other) =>
        (isShack ? other !== wall : !near.has(other)) && this.blockOf.get(other.a) === block,
    );
  }

  /** Half the way to the houses behind it, but not more than a house needs. */
  depthOf(house, others) {
    const { from, to, wall } = house;
    const isShack = this.isShack(wall);
    if (this.isStub(wall)) {
      return { ridge: 0.7, back: 0.7 };
    }

    const depths = [from + 0.1, (from + to) / 2, to - 0.1].map((along) =>
      freeBehind(wall, along, others, isShack ? 0.1 : 0.05),
    );
    const free = Math.min(...depths);
    if (free < 2.4 * RIDGE) {
      const farthest = Math.max(...depths.filter((depth) => depth < FARTHEST));
      const ridge = Math.min(RIDGE, farthest / 2);
      return { ridge, back: ridge };
    }

    const back = Math.min(isShack ? 7 : BACK_WALL, free / 2);
    return { ridge: RIDGE, back: this.isBackFree(house, back) ? back : RIDGE };
  }

  isBackFree({ from, to, wall }, back) {
    for (let depth = RIDGE + 0.4; depth < back + REAR_OVERHANG + 0.4; depth += 0.8) {
      for (let along = from - 0.4; along < to + 0.8; along += 0.8) {
        const x = wall.a[0] + wall.u[0] * along - wall.n[0] * depth;
        const z = wall.a[1] + wall.u[1] * along - wall.n[1] * depth;
        if (this.isOpenPlace(x, z)) {
          return false;
        }
      }
    }

    return true;
  }

  isOpenPlace(x, z) {
    return this.openPlaces.some((place) => {
      const toPoint = [x - place.x, z - place.z];
      const depth = -dot(toPoint, place.n);
      const isInWidth = Math.abs(dot(toPoint, place.u)) < place.half;
      return isInWidth && depth > place.from && depth < place.to;
    });
  }

  // ---------- one house round a corner

  /**
   * Around a real corner the house is one house: with the same height, floors and color on every
   * side of it. "like" says which one it follows.
   */
  joinAtCorners() {
    const isFixed = ({ own, publicKind }) =>
      publicKind || own.some(({ kind }) => kind === 'court' || kind === 'site');
    for (const [wall, row] of this.rows) {
      const next = this.wallFrom.get(wall.b);
      if (!next || turnBetween(wall, next) < 0.3) {
        continue;
      }

      const before = row.at(-1);
      const after = this.rows.get(next)[0];
      const leader = headOf(before);
      const follower = headOf(after);
      if (leader === follower || [before, after, leader, follower].some(isFixed)) {
        continue;
      }

      if (this.canFollow(follower, leader)) {
        follower.like = leader;
      }
    }
  }

  /** Not where the street is so steep that the ground floor would be too low or too high. */
  canFollow(follower, leader) {
    const { foot, groundFloor } = lookOf(this.city, leader);
    return this.houses
      .filter((house) => headOf(house) === follower)
      .every((house) => {
        const height = groundFloor + foot - lookOf(this.city, house).foot;
        return height > 3.4 && height < 4.4;
      });
  }
}

/** Metres from the wall straight back to the next one that looks the other way. */
function freeBehind(wall, along, others, leastFacing) {
  let nearest = FARTHEST;
  const x = wall.a[0] + wall.u[0] * along - wall.n[0] * 0.05;
  const z = wall.a[1] + wall.u[1] * along - wall.n[1] * 0.05;
  for (const { a, len, n, u } of others) {
    const facing = -dot(wall.n, n); // 1 when they stand back to back
    if (facing < leastFacing) {
      continue;
    }

    const distance = ((a[0] - x) * n[0] + (a[1] - z) * n[1]) / facing;
    if (distance < 0.5 || distance > nearest) {
      continue;
    }

    const hitX = x - wall.n[0] * distance - a[0];
    const hitZ = z - wall.n[1] * distance - a[1];
    const hitAlong = hitX * u[0] + hitZ * u[1];
    if (hitAlong > 0 && hitAlong < len) {
      nearest = distance;
    }
  }

  return nearest;
}

/** Gives every house of js/town/house-fronts.js a "roof", and some of them a "like". */
function planRoofs(city, houses) {
  new RoofPlanner(city, houses).planAll();
}

export { planRoofs };
