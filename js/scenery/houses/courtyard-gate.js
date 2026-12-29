// The gate in a carriage passage, set back a little. One half is shut, the other stands open just
// enough to look in.

import { ARCH_RISE, ARCH_START, HALF_PASSAGE } from '../../town/courtyards.js';
import { made, shaded } from '../colors.js';

const SET_BACK = -0.5; // metres
const WIDTH = HALF_PASSAGE - 0.03; // of one half
const BARS = 9;
const PLANKS = 7;
const BRASS = made('metal', '#9a7c42');

/** "kind" is iron or wood. */
function addGateLeaves(yard, kind) {
  const { chances } = yard.house;
  const shutSide = chances.chance(0.5) ? -1 : 1;
  const metal = chances.made('metal', chances.pick(['#2a2b28', '#33413a', '#3a332b']), 0.03);
  const paints = ['#5a3f2b', '#4a3a2c', '#46543f', '#6a4c34'];
  const wood = chances.made('wood', chances.pick(paints), 0.05);
  for (const side of [-1, 1]) {
    const angle = side === shutSide ? 0.04 : 1.05 + chances.random() * 0.25;
    const leaf = new GateLeaf(yard, side, angle);
    if (kind === 'iron') {
      leaf.addIronBars(metal);
    } else {
      leaf.addPlanks(wood);
    }
  }
}

class GateLeaf {
  /** "side" is -1 for the left half, "angle" how far it is open in radians. */
  constructor({ floor, house, middle }, side, angle) {
    this.floor = floor;
    this.front = house.front;
    this.house = house;
    this.hinge = middle + side * (HALF_PASSAGE - 0.02);
    this.side = side;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
  }

  /** A place on the leaf: metres from its hinge, above the floor, and behind its front. */
  place(fromHinge, up, behind = 0) {
    const { cos, floor, hinge, side, sin } = this;
    return [
      hinge - side * (fromHinge * cos - behind * sin),
      floor + up,
      SET_BACK - fromHinge * sin - behind * cos,
    ];
  }

  /** It is round at the top, like the passage. */
  heightAt(fromHinge) {
    const part = (HALF_PASSAGE - fromHinge) / HALF_PASSAGE;
    return ARCH_START - 0.12 + ARCH_RISE * Math.sqrt(Math.max(0, 1 - part ** 2)) * 0.93;
  }

  addIronBars(metal) {
    const bar = (from, to, radius) =>
      this.front.tube(this.place(...from), this.place(...to), radius, metal, 5);
    const inside = WIDTH - 0.06;
    for (let i = 0; i <= BARS; i++) {
      const isEdge = i % BARS === 0;
      const at = 0.03 + (inside * i) / BARS;
      const top = this.heightAt(at);
      bar([at, 0.08], [at, top], isEdge ? 0.022 : 0.011);
      if (!isEdge) {
        bar([at, top], [at, top + 0.09], 0.005); // the point
      }
    }

    for (const up of [0.12, 0.95, 1.1, 2.05]) {
      bar([0.03, up], [WIDTH - 0.03, up], 0.016);
    }

    for (let i = 0; i < BARS; i++) {
      const at = 0.03 + (inside * (i + 0.5)) / BARS;
      const onRing = (step) => {
        const angle = (step / 8) * 6.283;
        return [at + Math.cos(angle) * 0.055, 1.025 + Math.sin(angle) * 0.06];
      };

      for (let step = 0; step < 8; step++) {
        bar(onRing(step), onRing(step + 1), 0.006);
      }
    }
  }

  addPlanks(wood) {
    const { front, house, side, sin, cos } = this;
    const forwards = front.dir(-side * sin, 0, cos);
    const backwards = forwards.map((value) => -value);
    for (let i = 0; i < PLANKS; i++) {
      const across = [(WIDTH * i) / PLANKS + 0.004, (WIDTH * (i + 1)) / PLANKS - 0.004];
      const color = shaded(wood, 0.86 + house.chances.random() * 0.2);
      this.addPlank(across, 0, forwards, color);
      this.addPlank(across, 0.05, backwards, color);
    }

    for (const up of [0.3, 1.2, 2]) {
      const from = this.place(0.02, up, -0.02);
      front.tube(from, this.place(WIDTH - 0.03, up, -0.02), 0.022, house.iron, 5);
    }

    const lock = WIDTH - 0.12;
    front.tube(this.place(lock, 1.05, -0.06), this.place(lock, 1.05), 0.03, BRASS, 6);
  }

  /** It can be seen from both sides. */
  addPlank([from, to], behind, normal, color) {
    const { trim } = this.front.skins;
    const [a, b, c, d] = [
      [from, 0.05],
      [to, 0.05],
      [to, this.heightAt(to)],
      [from, this.heightAt(from)],
    ].map(([fromHinge, up]) => this.front.at(...this.place(fromHinge, up, behind)));
    trim.quad(a, b, c, d, normal, color);
    trim.quad(b, a, d, c, normal, color, [1, 0, 0, 1]);
  }
}

export { addGateLeaves };
