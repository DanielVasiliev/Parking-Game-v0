// What nobody sweeps up. The poorer the place (see "wealth" in js/town/town.js), the more lies
// along the walls: paper, cabbage leaves, rags, tins, and bricks and plaster that fell off the
// houses. All flat or small enough to drive over without noticing.

import { dice } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';

const T = THREE;
const PIECE = 36; // metres; one mesh for every bit of town, so that hidden streets cost nothing
const COLORS = {
  paper: ['#d8cfb6', '#cbbf9f', '#b9ab8c', '#c7a98a'],
  leaf: ['#6f7a45', '#8a8a52', '#5d6638'],
  tin: ['#8d8a80', '#8a6a50', '#7c7f78'],
  rag: ['#6d655a', '#7a5f50', '#5f6668'],
  brick: ['#8a6250', '#97705c', '#7b5745'],
  plaster: ['#b7a687', '#a8977c', '#c2b293'],
};

class Litter {
  constructor(city) {
    this.city = city;
    this.random = dice(6101);
    this.pieces = new Map();
  }

  colorOf(kind) {
    return COLORS[kind][Math.floor(this.random() * COLORS[kind].length)];
  }

  /** From minus half to plus half of "range". */
  tilt(range) {
    return (this.random() - 0.5) * range;
  }

  put(material, shape, color, { x, z, up, tiltX = 0, tiltZ = 0 }) {
    const id = Math.floor(x / PIECE) + ',' + Math.floor(z / PIECE);
    if (!this.pieces.has(id)) {
      this.pieces.set(id, new Shapes());
    }

    const shaded = new T.Color(color).multiplyScalar(0.8 + this.random() * 0.35);
    const turn = new T.Euler(tiltX, this.random() * 6.283, tiltZ);
    const matrix = new T.Matrix4().compose(
      new T.Vector3(x, this.city.ground(x, z) + up, z),
      new T.Quaternion().setFromEuler(turn),
      new T.Vector3(1, 1, 1),
    );
    this.pieces.get(id).madeOf(material).add(shape, shaded, matrix);
  }

  putPaper(x, z) {
    const { random } = this;
    const sheet = new T.PlaneGeometry(0.08 + random() * 0.16, 0.06 + random() * 0.14);
    this.put('paper', sheet.rotateX(-Math.PI / 2), this.colorOf('paper'), {
      x,
      z,
      up: 0.022,
      tiltX: this.tilt(0.16),
      tiltZ: this.tilt(0.16),
    });
  }

  putLeaf(x, z) {
    const leaf = new T.CircleGeometry(0.05 + this.random() * 0.07, 6);
    this.put('cloth', leaf.rotateX(-Math.PI / 2).scale(1, 1, 0.7), this.colorOf('leaf'), {
      x,
      z,
      up: 0.024,
      tiltX: this.tilt(0.3),
      tiltZ: this.tilt(0.3),
    });
  }

  putTin(x, z) {
    const tin = new T.CylinderGeometry(0.037, 0.037, 0.1, 9).rotateZ(Math.PI / 2);
    this.put('metal', tin, this.colorOf('tin'), { x, z, up: 0.036 });
  }

  putRag(x, z) {
    const rag = new T.IcosahedronGeometry(0.13, 1).scale(1.3, 0.22, 0.8);
    this.put('cloth', rag, this.colorOf('rag'), { x, z, up: 0.015 });
  }

  /** A little heap at the foot of the wall it came from: whole bricks and broken ones. */
  putRubble({ a, n, u }, middle) {
    const { city, random } = this;
    const count = 3 + Math.floor(random() * 9);
    const isBrick = random() < 0.55;
    for (let i = 0; i < count; i++) {
      const radius = random() * 0.42;
      const angle = random() * 6.283;
      const out = 0.1 + Math.abs(Math.sin(angle)) * radius * 0.8;
      const along = middle + Math.cos(angle) * radius;
      const x = a[0] + u[0] * along + n[0] * out;
      const z = a[1] + u[1] * along + n[1] * out;
      const size = isBrick && random() < 0.7 ? 1 : 0.35 + random() * 0.5;
      if (city.inside(x, z)) {
        continue;
      }

      const height = 0.055 * (size < 1 ? 0.8 : 1);
      this.put(
        'stone',
        new T.BoxGeometry(0.2 * size, height, 0.1 * size),
        this.colorOf(isBrick ? 'brick' : 'plaster'),
        { x, z, up: 0.02 + (i > 5 ? 0.05 : 0), tiltX: this.tilt(0.35), tiltZ: this.tilt(0.35) },
      );
    }
  }

  spreadAlong(wall) {
    const { city, random } = this;
    const { a, len, n, u } = wall;
    for (let along = 0.3 + random(); along < len - 0.3; along += 0.35 + random() * 1.1) {
      const wallX = a[0] + u[0] * along;
      const wallZ = a[1] + u[1] * along;
      const poverty = Math.min(1, Math.max(0, (0.44 - city.def.wealth(wallX, wallZ)) / 0.3));
      const kind = random();
      const out = 0.12 + random() * random() * 1.5;
      const x = wallX + n[0] * out;
      const z = wallZ + n[1] * out;
      if (random() > poverty * 0.8 || city.inside(x, z)) {
        continue;
      }

      if (kind < 0.4) {
        this.putPaper(x, z);
      } else if (kind < 0.54) {
        this.putLeaf(x, z);
      } else if (kind < 0.6) {
        this.putTin(x, z);
      } else if (kind < 0.68) {
        this.putRag(x, z);
      } else {
        this.putRubble(wall, along);
      }
    }
  }
}

/** A list of meshes. */
function makeLitter(city, material) {
  const litter = new Litter(city);
  for (const wall of city.walls) {
    litter.spreadAlong(wall);
  }

  return [...litter.pieces.values()].map((shapes) => {
    const mesh = new T.Mesh(shapes.geometry(), material);
    mesh.receiveShadow = true;
    return mesh;
  });
}

export { makeLitter };
