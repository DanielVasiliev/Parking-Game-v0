// Customers who sit in a shop for as long as it is open: under the barber's hands, or waiting for
// their turn. They belong to the picture, like the people who work there, so the town knows nothing
// of them. Places are in the shop's own space, see shop-day.js.

import { putHand } from '../../people/hands.js';
import { LIMB } from '../../people/skeleton.js';
import { sitting } from '../../people/sitting.js';
import { combine, turnBy } from '../../people/turns.js';

const TO_STREET = Math.PI;
const TO_LEFT = -Math.PI / 2; // as seen from the street
const TO_RIGHT = Math.PI / 2;
const TURN_PAGE = 9; // seconds

/**
 * Somebody on a chair, with the same methods as a ShopDay. "lift" is how high the soles are above
 * the floor. "headBack" is an angle: with it the head is held still. "reads" says that they hold a
 * newspaper in both hands.
 */
class Sitting {
  constructor({ x, z, face, lift = 0, headBack, reads, holds = [] }) {
    Object.assign(this, { x, z, face, lift, headBack, reads });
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

    if (!reads) {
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

// For each kind of shop with customers: { look, day }, see LOOKS in js/people/looks.js.
const SHOP_CUSTOMERS = {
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

/** Those who sit in a shop of this kind and width. Most kinds have none. */
const customersOf = (kind, width) => SHOP_CUSTOMERS[kind]?.(width) ?? [];

export { customersOf };
