// The chances of one house. Each house has its own, so a change in one never moves the rest of the
// street. Every part of a house starts with fresh dice, so a lamp that is on at night never moves a
// door. The order of the throws matters: a new one in the middle changes all that follow.

import { dice } from '../../numbers.js';
import { MATERIAL } from '../../picture/materials.js';
import { seedOf } from '../../town/house-fronts.js';

const T = THREE;

/** The first throws of similar seeds are alike, so three are skipped. */
function freshDice(seed) {
  const random = dice(seed);
  random();
  random();
  random();
  return random;
}

class HouseDice {
  constructor(plot) {
    this.seed = seedOf(plot);
    this.throwDie = freshDice(this.seed);
  }

  startPart(number) {
    this.throwDie = freshDice(((this.seed * 31 + number * 7919) % 2147483000) + 1);
  }

  /** From 0 to 1. */
  random() {
    return this.throwDie();
  }

  chance(share) {
    return this.throwDie() < share;
  }

  pick(list) {
    return list[Math.floor(this.throwDie() * list.length)];
  }

  /** Almost this color. "range" is how much lighter or darker it may be. */
  color(color, range = 0) {
    const hue = (this.throwDie() - 0.5) * 0.014;
    const saturation = (this.throwDie() - 0.5) * 0.05;
    return new T.Color(color).offsetHSL(hue, saturation, (this.throwDie() - 0.5) * range);
  }

  /** The same for a color that says what the part is made of, see colors.js. */
  made(material, color, range) {
    const result = this.color(color, range);
    result.what = MATERIAL[material];
    return result;
  }
}

export { HouseDice };
