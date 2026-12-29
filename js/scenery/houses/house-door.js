// The door of a house: two leaves with panels in a stone frame, many of them under an arch with a
// fan of glass. Beside it are the bells and the number of the house.

import { made, shaded } from '../colors.js';
import { addHouseNumber } from './house-number.js';

const T = THREE;
const DOORS = ['#4a3222', '#38473c', '#573828', '#2f3b44', '#3d2c22', '#5b4632'];
const BRASS = made('metal', '#9a7c42');
const ARCH_STEPS = 14;
const DEPTH = 0.24; // metres: how far the leaves are set back into the wall
const FRAME = 0.17; // width of the stones
const FRAME_DEPTH = 0.045;
const FAN_GLASS = new T.Color(0, 0.97, 0.4); // for the window shader: dark, without a curtain
const FULL_TURN = 6.283;

/**
 * Tells the town that this door can swing open, see moving-doors.js. The leaf reaches from the edge
 * with the handle, "opensAt", to its hinge, both along the wall. "behindWall" is where to show it: in
 * front of everything on the closed door. Gives back what the town now knows of it.
 */
function announceDoor({ foot, front, town, wall }, door) {
  const { along, behindWall, color, half, height, hingeAt, isPlanked, opensAt, street } = door;
  const toHinge = Math.sign(hingeAt - opensAt);
  const [x, z] = front.pointAt(along + half / 2);
  const entry = {
    x,
    z,
    n: wall.n,
    u: wall.u.map((value) => value * toHinge),
    edge: front.pointAt(opensAt),
    y: foot + street + 0.05,
    w: Math.abs(hingeAt - opensAt),
    h: height,
    tint: color,
    behindWall,
    isPlanked,
  };
  town.doors?.push(entry);
  return entry;
}

function addHouseDoor(house, { arch: isArch, c: along }) {
  new HouseDoor(house, along, isArch).build();
}

class HouseDoor {
  constructor(house, along, isArch) {
    this.house = house;
    this.front = house.front;
    this.along = along;
    this.isArch = isArch;
    this.street = house.streetAt(along);
    this.half = isArch ? 0.62 : 0.56;
    this.height = isArch ? 1.95 : 2.3; // of the leaves, and where the arch starts
    this.entry = null; // what the town knows of it, if it can open
    this.color = house.chances.made('wood', house.chances.pick(DOORS), 0.04);
    this.opening = house.addOpening({
      left: along - this.half,
      right: along + this.half,
      bottom: this.street - 0.35,
      top: this.street + this.height + (isArch ? this.half : 0),
    });
  }

  build() {
    const { front, house, isArch, opening, street } = this;
    const { chances, greyStone } = house;
    if (!house.isSite) {
      const { along, color, half, height, street } = this;
      const leaf = { opensAt: along + 0.006, hingeAt: along + 0.006 + half, behindWall: 0.085 };
      this.entry = announceDoor(house, { along, color, half, height, street, ...leaf });
    }

    const straight = { ...opening, isArch, top: isArch ? street + this.height : opening.top };
    front.lineOpening(straight, DEPTH, 'trim', shaded(house.stone, 0.8));
    if (isArch) {
      this.addArch();
    }

    this.addSideStones();
    if (!isArch) {
      this.addLintel();
    }

    this.addLeaves();
    this.addHandles();
    const step = [opening.left - FRAME - 0.03, opening.right + FRAME + 0.03];
    front.box('trim', step, [street - 0.4, street + 0.05], [-DEPTH, 0.17], greyStone);
    if (chances.chance(0.7)) {
      this.addBells();
    }

    if (chances.chance(0.75)) {
      const number = 1 + Math.floor(chances.random() * chances.random() * 96);
      addHouseNumber(house, opening.left - FRAME - 0.25, street + 2.0, number);
    }
  }

  // ---------- the arch

  /** A place [along, up] on a circle around the middle of the arch. */
  onArch(radius, angle) {
    return [
      this.along + Math.cos(angle) * radius,
      this.street + this.height + Math.sin(angle) * radius,
    ];
  }

  addArch() {
    const { along, color, front, half, height, house, opening, street } = this;
    const { iron, stone } = house;
    for (let i = 0; i < ARCH_STEPS; i++) {
      this.addArchStep(i);
    }

    const bars = -DEPTH + 0.06;
    for (let i = 0; i < 6; i++) {
      const from = [...this.onArch(0.13, (Math.PI * i) / 6), bars];
      const to = [...this.onArch(0.13, (Math.PI * (i + 1)) / 6), bars];
      front.tube(from, to, 0.013, iron, 4);
    }

    const start = street + height;
    const beam = [start - 0.05, start + 0.05];
    front.box('trim', [opening.left, opening.right], beam, [-DEPTH, -DEPTH + 0.12], color);
    const keystone = [start + half - 0.02, start + half + FRAME + 0.05];
    front.box('trim', [along - 0.09, along + 0.09], keystone, [0, 0.085], stone);
  }

  addArchStep(i) {
    const { front, half, house, opening } = this;
    const { hasStoneBlocks, iron, plaster, stone } = house;
    const from = (Math.PI * i) / ARCH_STEPS;
    const to = (Math.PI * (i + 1)) / ARCH_STEPS;
    const inner = [this.onArch(half, to), this.onArch(half, from)];
    const outer = [this.onArch(half + FRAME, from), this.onArch(half + FRAME, to)];
    const at = (points, out) => points.map((point) => [...point, out]);
    const outwards = [to, from, from, to].map((angle) => [Math.cos(angle), Math.sin(angle), 0]);
    const inwards = outwards.map((one) => one.map((value) => -value));

    const [[leftmost, low], [rightmost, high]] = inner;
    const above = [
      [leftmost, low, 0],
      [rightmost, high, 0],
      [rightmost, opening.top, 0],
      [leftmost, opening.top, 0],
    ];
    const uv = front.plasterAt([leftmost, rightmost], [low, opening.top]);
    front.sheet('wall', above, [0, 0, 1], plaster, uv);

    const light = hasStoneBlocks ? 0.88 + ((Math.floor(i / 2) * 37) % 5) * 0.05 : 1;
    const block = shaded(stone, light);
    const ring = [...at(inner, FRAME_DEPTH), ...at(outer, FRAME_DEPTH)];
    const top = [...at(outer.toReversed(), FRAME_DEPTH), ...at(outer, 0)];
    const under = [...at(inner, -DEPTH), ...at(inner.toReversed(), FRAME_DEPTH)];
    front.sheet('trim', ring, [0, 0, 1], block);
    front.sheet('trim', top, outwards, block);
    front.sheet('trim', under, inwards, shaded(stone, 0.72));

    const middle = [this.along, this.street + this.height, -DEPTH + 0.02];
    const glass = [middle, middle, ...at(inner.toReversed(), -DEPTH + 0.02)];
    front.sheet('pane', glass, [0, 0, 1], FAN_GLASS, [0.5, 0.5, 0.5, 0.5]);
    if (i % 2 === 0 && i) {
      const [start, end] = at([this.onArch(0.12, from), this.onArch(half, from)], -DEPTH + 0.06);
      front.tube(start, end, 0.011, iron, 4);
    }
  }

  // ---------- the stones around it

  addSideStones() {
    const { front, height, house, opening, street } = this;
    const { hasStoneBlocks, stone } = house;
    const top = street + height;
    for (const isLeft of [true, false]) {
      let up = opening.bottom;
      for (let i = 0; up < top - 0.01; i++) {
        const size = hasStoneBlocks ? Math.min(0.34, top - up) : top - up;
        const width = FRAME + (hasStoneBlocks && i % 2 ? 0.09 : 0);
        const color = shaded(stone, hasStoneBlocks ? 0.9 + ((i * 53) % 5) * 0.045 : 1);
        const joint = hasStoneBlocks ? 0.008 : 0;
        const across = isLeft
          ? [opening.left - width, opening.left]
          : [opening.right, opening.right + width];
        front.box('trim', across, [up + joint, up + size], [0, FRAME_DEPTH], color);
        up += size;
      }
    }
  }

  addLintel() {
    const { front, house, opening } = this;
    const left = opening.left - FRAME;
    const right = opening.right + FRAME;
    const { top } = opening;
    front.box('trim', [left, right], [top, top + 0.2], [0, 0.05], house.stone);
    front.box('trim', [left - 0.06, right + 0.06], [top + 0.2, top + 0.28], [0, 0.15], house.stone);
  }

  // ---------- the leaves

  addLeaves() {
    const { along, color, front, height, opening, street } = this;
    const { left, right } = opening;
    const behind = -DEPTH + 0.03;
    const up = [street - 0.35, street + height];
    front.panel('trim', [left, right], up, behind, shaded(color, 0.78));
    for (const [from, to] of [
      [left + 0.03, along - 0.012],
      [along + 0.012, right - 0.03],
    ]) {
      const leaf = [street + 0.03, street + height - 0.06];
      front.box('trim', [from, to], leaf, [behind, -DEPTH + 0.055], color);
      for (const [start, end] of [
        [0.08, 0.3],
        [0.35, 0.62],
        [0.67, 0.94],
      ]) {
        const low = street + (height - 0.06) * start;
        const high = street + (height - 0.06) * end;
        const groove = [-DEPTH + 0.055, -DEPTH + 0.062];
        const panel = [-DEPTH + 0.06, -DEPTH + 0.082];
        const inside = [low + 0.035, high - 0.035];
        front.box('trim', [from + 0.075, to - 0.075], [low, high], groove, shaded(color, 0.55));
        front.box('trim', [from + 0.105, to - 0.105], inside, panel, shaded(color, 1.12));
      }
    }
  }

  addHandles() {
    const { along, front, house, street } = this;
    const out = -DEPTH;
    const knob = [along + 0.075, street + 1.05];
    const plate = [street + 0.93, street + 1.12];
    front.knob([...knob, out + 0.115], 0.032, BRASS);
    front.tube([...knob, out + 0.055], [...knob, out + 0.1], 0.014, BRASS, 6);
    const across = [along + 0.055, along + 0.095];
    front.box('trim', across, plate, [out + 0.055, out + 0.06], shaded(BRASS, 0.7), 'f');
    if (house.chances.chance(0.6)) {
      this.addKnockers();
      if (this.entry) {
        this.entry.hasKnocker = true;
      }
    } else {
      const slot = [street + 1.0, street + 1.045]; // for letters
      front.box('trim', [along - 0.38, along - 0.16], slot, [out + 0.08, out + 0.088], BRASS);
    }
  }

  /** An iron ring on each leaf. */
  addKnockers() {
    const { along, front, house, street } = this;
    const radius = 0.045;
    for (const side of [-1, 1]) {
      const middle = along + side * 0.29;
      const place = (i) => {
        const angle = (i / 8) * FULL_TURN;
        const up = street + 1.4 + Math.cos(angle) * radius;
        return [middle + Math.sin(angle) * radius, up, -DEPTH + 0.105];
      };

      front.knob([middle, street + 1.45, -DEPTH + 0.1], 0.022, house.iron);
      for (let i = 0; i < 8; i++) {
        front.tube(place(i), place(i + 1), 0.008, house.iron, 4);
      }
    }
  }

  addBells() {
    const { front, opening, street } = this;
    const left = opening.right + FRAME + 0.16;
    const plate = [street + 1.35, street + 1.55];
    front.box('trim', [left, left + 0.13], plate, [0, 0.02], made('metal', '#8f7746'));
    for (let i = 0; i < 3; i++) {
      const place = [left + 0.065, street + 1.39 + i * 0.06, 0.022];
      front.knob(place, 0.011, made('metal', '#d8cfae'));
    }
  }
}

export { addHouseDoor, announceDoor };
