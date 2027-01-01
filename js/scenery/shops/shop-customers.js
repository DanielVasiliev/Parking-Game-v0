// The customers in the shops. Those who sit are here: under the barber's hands, waiting for their
// turn, or at a table. Those who stand are in counter-customers.js. They belong to the picture, like the people who work there, so the town knows nothing
// of them. Places are in the shop's own space, see shop-day.js.

import { putHand } from '../../people/hands.js';
import { LIMB } from '../../people/skeleton.js';
import { sitting } from '../../people/sitting.js';
import { combine, turnBy } from '../../people/turns.js';
import { counterCustomers } from './counter-customers.js';

const TO_STREET = Math.PI;
const TO_LEFT = -Math.PI / 2; // as seen from the street
const TO_RIGHT = Math.PI / 2;
const TURN_PAGE = 9; // seconds
const MEALS = new Set(['trattoria', 'osteria']); // nobody sits there at sunrise

/**
 * Somebody on a chair, with the same methods as a ShopDay. "lift" is how high the soles are above
 * the floor. "headBack" is an angle: with it the head is held still. "reads" says that they hold a
 * newspaper in both hands, and "atTable" that the hands are on a table.
 */
class Sitting {
  constructor({ x, z, face, lift = 0, headBack, reads, atTable, holds = [] }) {
    Object.assign(this, { x, z, face, lift, headBack, reads, atTable });
    this.now = { holds };
  }

  at() {
    return this.now;
  }

  pose(time) {
    const { face, headBack, lift, reads, x, z } = this;
    const person = { x, z, face, phase: x * 5, clock: time };
    const pose = sitting(person, null, () => lift);
    const { turns } = pose;
    if (headBack !== undefined) {
      const breath = 0.012 * Math.sin(time * 1.3);
      turns[LIMB.head] = combine(turns[LIMB.chest], turnBy(headBack + breath));
    }

    if (this.atTable) {
      this.placeHands(pose, 0.16, 0.81, 0.36);
    } else if (!reads) {
      this.placeHands(pose, 0.12, 0.64, 0.3); // on the legs
    } else {
      turns[LIMB.head] = combine(turns[LIMB.chest], turnBy(-0.2, 0.12 * Math.sin(time * 0.9)));
      const since = time % TURN_PAGE; // now and then the paper is shaken out
      const shake = since < 0.8 ? 0.025 * Math.sin((since / 0.8) * 6 * Math.PI) : 0;
      this.placeHands(pose, 0.2, 0.98, 0.36, shake);
    }

    return pose;
  }

  /** Both hands as far apart, above the soles and ahead. "tilt" lifts the right and lowers the left. */
  placeHands(pose, apart, up, ahead, tilt = 0) {
    const [sin, cos] = [Math.sin(this.face), Math.cos(this.face)];
    for (const side of [1, -1]) {
      const right = side * apart;
      const x = this.x + right * cos + ahead * sin;
      const z = this.z + right * sin - ahead * cos;
      putHand(pose, [x, this.lift + up + side * tilt, z], 1, this.face, side);
    }
  }
}

const atTable = (x, z, face) => new Sitting({ x, z, face, atTable: true });

// For each kind of shop where people sit: { look, day }, see LOOKS in js/people/looks.js.
const SHOP_CUSTOMERS = {
  // at the table at the back on the left, across from each other
  trattoria: (width) => [
    { look: 2, day: atTable(-0.2 * width - 0.62, -1.95, TO_RIGHT) },
    { look: 8, day: atTable(-0.2 * width + 0.62, -1.95, TO_LEFT) },
  ],
  // side by side on the bench behind the cards
  osteria: (width) => [
    { look: 3, day: atTable(-0.26 * width - 0.27, -1.47, TO_STREET) },
    { look: 6, day: atTable(-0.26 * width + 0.27, -1.47, TO_STREET) },
  ],
  salone: (width) => [
    {
      look: 7,
      day: new Sitting({
        x: 0.95 - width / 2,
        z: -1.45,
        face: TO_LEFT,
        lift: 0.17,
        headBack: -0.12,
        holds: ['cape'],
      }),
    },
    {
      look: 0,
      day: new Sitting({
        x: 0.72,
        z: -1.5,
        face: TO_STREET - 0.35,
        reads: true,
        holds: ['newspaper'],
      }),
    },
  ],
  barbiere: (width) => [
    {
      look: 3,
      day: new Sitting({
        x: -0.15,
        z: -1.3,
        face: TO_STREET,
        headBack: 0.3,
        holds: ['towel', 'foam'],
      }),
    },
    { look: 8, day: new Sitting({ x: 0.3 - width / 2, z: -2, face: TO_RIGHT }) },
  ],
};

/** Everybody in a shop. "place" is where it is, as [x, z], and "isEarly" says that it is sunrise. */
function customersOf({ isEarly = false, kind, place: [x, z], width }) {
  const number = Math.abs(Math.round(x) * 31 + Math.round(z) * 17);
  const standing = counterCustomers({ isEarly, kind, number, width });
  const isBeforeMeals = isEarly && MEALS.has(kind);
  const sitting = isBeforeMeals ? [] : (SHOP_CUSTOMERS[kind]?.(width) ?? []);
  return [...sitting, ...standing];
}

export { customersOf };
