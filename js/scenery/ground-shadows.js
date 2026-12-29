// It is dark where things stand on the ground, so that nothing seems to float.

import { contactShadows } from '../picture/contact-shadows.js';

const STRENGTH = 0.62;
const ABOVE_GROUND = 0.012;
const OUT_OF_SIGHT = -50; // metres; where the shadow of a thing goes once it is knocked over
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
// Where each kind of thing darkens the ground: [x, z, width, length], seen from its middle.
const FEET = {
  stall: [[0, 0, 2.8, 1.9]],
  tyres: [[0, 0, 0.85, 0.85]],
  drum: [[0, 0, 0.8, 0.8]],
  timber: [[0, 0, 1.1, 2.8]],
  cart: [
    [0, 0.2, 1.3, 1],
    [0, -0.5, 0.9, 0.3],
  ],
  pump: [[0, 0, 0.75, 0.65]],
  barrier: [
    [-0.47, 0, 0.12, 0.5],
    [0.47, 0, 0.12, 0.5],
    [0, 0, 1.4, 0.5],
  ],
  warning: [[0, 0, 0.6, 0.5]],
  barrow: [
    [0, -0.6, 0.12, 0.3],
    [0, 0, 0.7, 1.3],
  ],
  sand: [[0, 0, 2.3, 2]],
  stones: [[0, 0, 1.3, 1.2]],
  pot: [[0, 0, 0.62, 0.62]],
  table: [
    [0, 0, 0.55, 0.55],
    [0, 0, 1.1, 1.1],
  ],
  chair: [
    [-0.2, -0.2, 0.16, 0.16],
    [0.2, -0.2, 0.16, 0.16],
    [-0.2, 0.2, 0.16, 0.16],
    [0.2, 0.2, 0.16, 0.16],
    [0, 0, 0.7, 0.7],
  ],
  fountain: [[0, 0, 4.3, 4.3]],
  tree: [[0, 0, 1.5, 1.5]],
  bed: [[0, 0, 4.5, 4.5]],
  bollard: [[0, 0, 0.5, 0.5]],
  bin: [[0, 0, 0.66, 0.66]],
  basin: [[0, 0, 0.62, 0.62]],
  bicycle: [
    [0, -0.54, 0.14, 0.5],
    [0, 0.54, 0.14, 0.5],
    [0, 0, 0.4, 1.9],
  ],
  scooter: [
    [0, -0.62, 0.2, 0.5],
    [0, 0.6, 0.2, 0.5],
    [0, 0, 0.75, 1.9],
  ],
  crate: [[0, 0, 0.85, 0.68]],
  board: [[0, 0, 0.75, 0.6]],
  bench: [
    [-0.62, 0, 0.3, 0.6],
    [0.62, 0, 0.3, 0.6],
    [0, 0, 1.8, 0.8],
  ],
  pole: [[0, 0, 0.4, 0.4]],
};

/** The four corners of a dark patch follow the slope. Small ones stay at the height of the thing. */
function patchOf(city, { heading, x, z }, [footX, footZ, width, length]) {
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const middleX = x + footX * cos - footZ * sin;
  const middleZ = z + footX * sin + footZ * cos;
  const ground = city.ground(middleX, middleZ);
  const smooth = city.smooth(middleX, middleZ);
  const isLarge = Math.hypot(width, length) > 1.2;
  const heights = CORNERS.map(([sideX, sideZ]) => {
    const right = (sideX * width) / 2;
    const back = (sideZ * length) / 2;
    const cornerX = middleX + right * cos - back * sin;
    const cornerZ = middleZ + right * sin + back * cos;
    const corner = city.smooth(cornerX, cornerZ);
    const height = isLarge ? corner + Math.max(0, ground - smooth) : ground + (corner - smooth);
    return height + ABOVE_GROUND;
  });
  return [middleX, heights, middleZ, width, length, heading];
}

class GroundShadows {
  constructor(city, props) {
    this.ranges = new Map(); // the first and the last patch of each prop
    const patches = [];
    for (const prop of props) {
      const place = { x: prop.x, z: prop.z, heading: prop.heading || 0 };
      const first = patches.length;
      patches.push(...(FEET[prop.type] || []).map((foot) => patchOf(city, place, foot)));
      this.ranges.set(prop, [first, patches.length]);
    }

    this.mesh = contactShadows(patches, STRENGTH);
    this.position = this.mesh.geometry.attributes.position;
    this.original = this.position.array.slice();
    this.hidden = new Set();
  }

  hide(prop) {
    if (!this.hidden.has(prop)) {
      this.hidden.add(prop);
      this.setHeights(prop, () => OUT_OF_SIGHT);
    }
  }

  show(prop) {
    if (this.hidden.delete(prop)) {
      this.setHeights(prop, (point) => this.original[point * 3 + 1]);
    }
  }

  setHeights(prop, heightOf) {
    const [first, last] = this.ranges.get(prop);
    for (let point = first * 4; point < last * 4; point++) {
      this.position.setY(point, heightOf(point));
    }

    this.position.needsUpdate = true;
  }
}

export { GroundShadows };
