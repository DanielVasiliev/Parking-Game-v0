// What the phones in an online match tell each other about the damage to their cars. Each phone only
// works out what its own car ran into, so the other one has to be told. No graphics in here.

import { LIMITS, MOST_BLOWS } from './damage.js';

const PARTS = Object.keys(LIMITS);
const SIDES = ['front', 'back', 'left', 'right'];
const FARTHEST = 3; // metres from the middle of a car
const DEEPEST = 0.25; // metres
const MOST_AT_ONCE = 6; // dents shown in one picture

const round = (value) => Math.round(value * 1000) / 1000;

/** { levels, blows } as lists of numbers. */
const reportDamage = ({ blows, levels }) => ({
  levels: PARTS.map((part) => levels[part]),
  blows: blows.map(({ depth, isLow, part, place }) => [
    SIDES.indexOf(part),
    round(place),
    isLow ? 1 : 0,
    round(depth),
  ]),
});

const isBlow = (row) =>
  Array.isArray(row) &&
  row.length === 4 &&
  row.every(Number.isFinite) &&
  SIDES[row[0]] !== undefined &&
  Math.abs(row[1]) <= FARTHEST &&
  row[3] >= 0 &&
  row[3] <= DEEPEST;

/** The damage of the other player's car, as its phone tells it. Looks like a Damage from outside. */
class ToldDamage {
  constructor() {
    this.levels = Object.fromEntries(PARTS.map((part) => [part, 0]));
    this.blows = [];
    this.waiting = [];
  }

  /** Every report tells everything so far. It comes from the internet, so nonsense is left out. */
  hear({ blows, levels } = {}) {
    if (!Array.isArray(levels) || !Array.isArray(blows) || !blows.every(isBlow)) {
      return;
    }

    PARTS.forEach((part, i) => {
      if ([1, 2, 3].includes(levels[i])) {
        this.levels[part] = Math.max(this.levels[part], levels[i]);
      }
    });
    const known = this.blows.length + this.waiting.length;
    for (const [side, place, isLow, depth] of blows.slice(known, MOST_BLOWS)) {
      this.waiting.push({ part: SIDES[side], place, isLow: isLow === 1, depth });
    }
  }

  /** Once per picture. Many dents at once would hold it up. */
  step() {
    this.blows.push(...this.waiting.splice(0, MOST_AT_ONCE));
  }
}

export { ToldDamage, reportDamage };
