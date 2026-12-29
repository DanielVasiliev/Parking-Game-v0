// Flags: the pole leans out from the wall, the cloth hangs from it in folds and stirs with the
// washing.

import { Shapes, placeAt } from '../picture/shapes.js';
import { nearestWall } from '../town/walls.js';
import { clothFrom } from './washing.js';

const T = THREE;
const IRON = '#3a3733';
const POLE = 2.15; // metres
const HOIST = 1.12; // how much of the pole the cloth takes
const HANG = 1.55; // how far it hangs down
const COLUMNS = 20;
const ROWS = 24;
const WHITE = new T.Color('#fff');
const STRIPES = { country: ['#4c7a58', '#e6dfcd', '#ad4a40'], town: ['#7a2f30', '#cf9f42'] };

/**
 * Where on which wall the pole is fixed. A flag with a direction of its own ("n") needs no wall:
 * it is on a tower or a gate.
 */
function fixingOf(flag, walls) {
  if (flag.n) {
    return { x: flag.x, z: flag.z, normal: flag.n };
  }

  const found = nearestWall(walls, flag, 0, 0);
  if (!found) {
    return null;
  }

  const { a, n, u } = found.wall;
  return { x: a[0] + u[0] * found.along, z: a[1] + u[1] * found.along, normal: n };
}

/** "tilt" is [x, y] of the direction in which the pole points. */
function poleShape(lean, [tiltX, tiltY]) {
  const alongPole = (distance) => placeAt(tiltX * distance, tiltY * distance, 0, 0, 0, -lean);
  return new Shapes()
    .madeOf('metal')
    .box(0.02, 0, 0, 0.04, 0.3, 0.12, IRON)
    .add(new T.CylinderGeometry(0.032, 0.032, 0.2, 10), IRON, alongPole(0.1))
    .madeOf('wood')
    .add(new T.CylinderGeometry(0.017, 0.024, POLE, 9), '#7d6242', alongPole(POLE / 2))
    .madeOf()
    .add(new T.SphereGeometry(0.038, 12, 9), '#b8954a', placeAt(tiltX * POLE, tiltY * POLE, 0))
    .geometry();
}

class FlagCloth {
  constructor(kind, [tiltX, tiltY], shift) {
    this.stripes = STRIPES[kind].map((color) => new T.Color(color));
    this.tilt = { x: tiltX, y: tiltY };
    this.shift = shift; // so that no two flags fall in the same folds
    this.positions = [];
    this.uvs = [];
    this.colors = [];
    this.triangles = [];
    this.addPoints();
    this.addTriangles();
  }

  addPoints() {
    const { shift, tilt } = this;
    const start = POLE - HOIST - 0.06;
    const middle = start + HOIST * 0.5;
    for (let row = 0; row <= ROWS; row++) {
      for (let column = 0; column <= COLUMNS; column++) {
        const across = column / COLUMNS;
        const down = row / ROWS;
        const onPole = start + across * HOIST;
        const loose = Math.min(1, down * 2.2);
        const gathered = 1 - 0.24 * loose * (1 - 0.35 * down);
        const fold =
          Math.sin(across * 15.5 + shift + down * 0.8) * 0.62 +
          Math.sin(across * 27 + shift * 2 - down * 1.1) * 0.3;
        this.positions.push(
          tilt.x * (middle + (onPole - middle) * gathered),
          tilt.y * onPole - down * HANG - 0.05 * loose * Math.sin(across * Math.PI),
          fold * (0.012 + 0.075 * loose) + 0.02 * Math.sin(down * 4 + shift),
        );
        this.uvs.push(across, down * HANG * 0.95);
        const color = row === 0 ? WHITE : this.stripes[this.stripeAt(row)]; // white at the pole
        this.addColor(color, 0.9 + 0.16 * fold);
      }
    }
  }

  /** A row on a seam belongs to the stripe above it. */
  stripeAt(row) {
    const { length } = this.stripes;
    return Math.max(0, Math.min(length - 1, Math.floor((row / ROWS) * length - 1e-6)));
  }

  addColor({ b, g, r }, light) {
    this.colors.push(r * light, g * light, b * light);
  }

  addTriangles() {
    for (let row = 0; row < ROWS; row++) {
      const stripe = Math.floor(((row + 0.5) / ROWS) * this.stripes.length);
      for (let column = 0; column < COLUMNS; column++) {
        const [a, b, c, d] = [
          [row, column],
          [row + 1, column],
          [row + 1, column + 1],
          [row, column + 1],
        ].map((point) => this.pointInStripe(...point, stripe));
        this.triangles.push(a, b, c, a, c, d);
      }
    }
  }

  /** The number of a point. On a seam there is a second one with the color of the next stripe. */
  pointInStripe(row, column, stripe) {
    const { positions, uvs } = this;
    const point = row * (COLUMNS + 1) + column;
    if (this.stripeAt(row) === stripe) {
      return point;
    }

    const copy = positions.length / 3;
    positions.push(...positions.slice(point * 3, point * 3 + 3));
    uvs.push(...uvs.slice(point * 2, point * 2 + 2));
    this.addColor(this.stripes[stripe], 0.97);
    return copy;
  }
}

/** "flag" is one of "flags" in js/town/town.js. Gives null when there is no wall for it. */
function makeFlag(city, flag, material, random) {
  const fixing = fixingOf(flag, city.walls);
  if (!fixing) {
    return null;
  }

  const { normal, x, z } = fixing;
  const lean = flag.lean || 0.92;
  const tilt = [Math.sin(lean), Math.cos(lean)];
  const pole = new T.Mesh(poleShape(lean, tilt), material);
  pole.castShadow = true;
  const cloth = clothFrom(new FlagCloth(flag.kind, tilt, random() * 6));
  const ground = city.ground(x + normal[0] * 0.4, z + normal[1] * 0.4);
  const group = new T.Group().add(pole, cloth);
  group.position.set(x, ground + (flag.y || 4.4), z);
  group.rotation.y = Math.atan2(-normal[1], normal[0]);
  return group;
}

export { makeFlag };
