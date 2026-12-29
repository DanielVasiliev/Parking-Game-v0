// The trees behind the monastery and the wall fountain, and the ivy on their walls. Each plant has
// dice of its own, made from its place.

import { dice } from '../../numbers.js';
import { Leaves } from '../plants.js';
import { made } from '../colors.js';

const T = THREE;
const FULL_TURN = Math.PI * 2;
const PINE_LEAVES = ['#7f9a58', '#8ca661', '#728c4e', '#98b06c'];
const CYPRESS_LEAVES = ['#465c3b', '#4f6742', '#3f5436'];
const IVY_LEAVES = ['#4d6237', '#5b6f3f', '#42562f'];
const PINE_TUFTS = 95;
const GOLDEN_ANGLE = 2.39996; // spreads the tufts evenly, like the seeds of a sunflower

class GardenTrees {
  constructor(house) {
    this.house = house;
    this.leaves = new Leaves(dice(1911), !!house.isSnowy);
  }

  /** An umbrella pine: a bare trunk that leans, forks high up, and carries one wide flat crown. */
  addPine(along, out, height, radius, lean) {
    const { house, leaves } = this;
    const bark = made('bark', '#75523f');
    const random = dice(Math.round(1000 + along * 37 + out * 11));
    const top = along + lean;
    const trunk = [
      [along, -1, out],
      [along + lean * 0.25, height * 0.3, out + 0.1],
      [along + lean * 0.8, height * 0.55, out - 0.05],
      [top, height - radius * 0.62, out],
    ];
    this.addBranch(trunk, [0.34, 0.2], bark, 10);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4;
      const reach = radius * (0.45 + (0.35 * (i % 3)) / 2);
      const x = Math.cos(angle) * reach;
      const z = Math.sin(angle) * reach;
      const branch = [
        [top - lean * 0.15, height - radius * 0.95 + (i % 3) * 0.3, out],
        [top + x * 0.45, height - radius * 0.62, out + z * 0.45],
        [top + x, height - radius * 0.3, out + z],
      ];
      this.addBranch(branch, [0.11, 0.04], bark, 5);
    }

    const core = new T.Vector3(...house.at(top, height - radius * 0.35, out));
    for (let i = 0; i < PINE_TUFTS; i++) {
      const angle = i * GOLDEN_ANGLE;
      const part = Math.sqrt((i + 0.5) / PINE_TUFTS);
      const reach = radius * part * (0.93 + 0.14 * random());
      const bulge = radius * 0.34 * (1 - part * part) * (i % 3 === 0 ? 0.1 : 1);
      const up = height - radius * 0.3 + bulge + (random() - 0.5) * 0.35;
      const place = house.at(top + Math.cos(angle) * reach, up, out + Math.sin(angle) * reach);
      const size = 0.62 + random() * 0.3;
      leaves.add(...place, size, PINE_LEAVES[i % 4], 'tree', 4, null, core);
    }
  }

  addCypress(along, out, height, radius) {
    const { house, leaves } = this;
    const random = dice(Math.round(2000 + along * 31 + out * 17));
    const trunk = [
      [along, -0.5, out],
      [along, height * 0.6, out],
    ];
    this.addBranch(trunk, [0.16, 0.06], made('bark', '#5d4a3a'), 6);
    for (let up = 0.9, ring = 0; up < height; up += 0.27, ring++) {
      const part = up / height;
      const wide = radius * Math.min(1, 0.55 + part * 2.2) * Math.pow(1 - part, 0.55);
      const core = new T.Vector3(...house.at(along, up - 0.5, out));
      for (let i = 0; i < 4; i++) {
        const angle = ring * 1.1 + (i * FULL_TURN) / 4 + random() * 0.5;
        const place = house.at(
          along + Math.cos(angle) * wide * 0.72,
          up + (random() - 0.5) * 0.2,
          out + Math.sin(angle) * wide * 0.72,
        );
        const color = CYPRESS_LEAVES[(ring + i) % 3];
        leaves.add(...place, 0.3 + wide * 0.3, color, 'small', 3, null, core);
      }
    }
  }

  /** Ivy that climbs up the front and gets narrower towards the top. */
  addIvy([along, up, out], width, height, count) {
    const { house, leaves } = this;
    const random = dice(Math.round(3000 + along * 13 + up * 7));
    const forward = new T.Vector3(...house.dir(0, 0, 1));
    for (let i = 0; i < count; i++) {
      const high = random();
      const aside = (random() - 0.5) * (1 - high * 0.6);
      const place = house.at(along + aside * width, up + high * height, out + 0.05);
      leaves.add(...place, 0.2 + random() * 0.14, IVY_LEAVES[i % 3], 'ivy', 3, forward);
    }
  }

  /** A bent branch through "places" that gets thinner and is not quite round. */
  addBranch(places, [startRadius, endRadius], color, facesRound) {
    const { house } = this;
    const line = new T.CatmullRomCurve3(places.map((p) => new T.Vector3(...house.at(...p))));
    const pieces = Math.max(3, Math.round(line.getLength() * 1.2));
    const { normal, position } = new T.TubeGeometry(line, pieces, 1, facesRound).attributes;
    const row = facesRound + 1;
    const pointAt = (i) => {
      const part = Math.floor(i / row) / pieces;
      const middle = line.getPointAt(part);
      const angle = ((i % row) / facesRound) * FULL_TURN;
      const radius =
        (startRadius + (endRadius - startRadius) * part) *
        (1 + 0.1 * Math.sin(angle * 3 + part * 11));
      const point = new T.Vector3().fromBufferAttribute(position, i);
      return middle.clone().add(point.sub(middle).multiplyScalar(radius)).toArray();
    };

    const normalAt = (i) => [normal.getX(i), normal.getY(i), normal.getZ(i)];
    for (let piece = 0; piece < pieces; piece++) {
      for (let i = 0; i < facesRound; i++) {
        const first = piece * row + i;
        const corners = [first, first + 1, first + row + 1, first + row];
        house.quad('trim', corners.map(pointAt), corners.map(normalAt), color);
      }
    }
  }

  finish() {
    const mesh = this.leaves.mesh();
    if (mesh) {
      this.house.group.add(mesh);
    }
  }
}

export { GardenTrees };
