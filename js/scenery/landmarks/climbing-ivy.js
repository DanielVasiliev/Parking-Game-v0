// The ivy on the walls of the monastery and the wall fountain. Each plant has dice of its own, made
// from its place.

import { dice } from '../../numbers.js';
import { Leaves } from '../plants.js';

const T = THREE;
const GREENS = ['#4d6237', '#5b6f3f', '#42562f'];

class ClimbingIvy {
  constructor(house) {
    this.house = house;
    this.leaves = new Leaves(dice(1911), !!house.isSnowy);
  }

  /** It climbs up the front and gets narrower towards the top. */
  add([along, up, out], width, height, count) {
    const { house, leaves } = this;
    const random = dice(Math.round(3000 + along * 13 + up * 7));
    const forward = new T.Vector3(...house.dir(0, 0, 1));
    for (let i = 0; i < count; i++) {
      const high = random();
      const aside = (random() - 0.5) * (1 - high * 0.6);
      const place = house.at(along + aside * width, up + high * height, out + 0.05);
      leaves.add(...place, 0.2 + random() * 0.14, GREENS[i % 3], 'ivy', 3, forward);
    }
  }

  finish() {
    const mesh = this.leaves.mesh();
    if (mesh) {
      this.house.group.add(mesh);
    }
  }
}

export { ClimbingIvy };
