// The house of the station: three round-headed doors below, shuttered windows above, on the side
// of the square and on the side of the platform. Between them hang the clocks.

import {
  GREY_STONE,
  PALE_STONE,
  ROOF_TILES,
  STONE,
  made,
  paint,
  shaded,
  windowGlass,
} from '../colors.js';
import { ARCH_STEPS, arcSteps, onCircle } from './masonry.js';
import { addClock, addStationSign, addTrainBoard } from './station-signs.js';
import { addName } from './stone-letters.js';

const PLASTER = paint('#cda478');
const WOOD = made('wood', '#4a3423');
const GREEN = made('metal', '#4c5a4b');
const HALL = paint('#1d1813'); // dark, seen from the square
const LEFT = -21;
const RIGHT = -8.2;
const MIDDLE = (LEFT + RIGHT) / 2;
const DEPTH = 4.7;
const FLOOR = 0.3;
const UPPER = FLOOR + 4; // where the upper storey begins
const TOP = FLOOR + 7.7;
const ACROSS = [LEFT, RIGHT];
const BAYS = [-3.9, 0, 3.9].map((x) => MIDDLE + x);
const HALF_DOOR = 0.72;
const SPRING = FLOOR + 2.35; // where the arches of the doors begin

const around = (middle, half) => [middle - half, middle + half];

function addStationHouse(house) {
  for (const front of [new Front(house, 0, 1), new Front(house, -DEPTH, -1)]) {
    front.build();
  }

  for (const [along, looks] of [
    [LEFT, -1],
    [RIGHT, 1],
  ]) {
    const side = house.upright([along, 0], [along, -DEPTH], -0.6, TOP);
    house.sheet('wall', side, [looks, 0, 0], PLASTER);
  }

  addClock(house, [MIDDLE, UPPER + 1.95, 0.13], 0.62, 1);
  addClock(house, [MIDDLE, UPPER + 1.95, -DEPTH - 0.13], 0.5, -1);
  addName(house, 'PORTA VECCHIA', [5.6, 0.46], [MIDDLE, UPPER + 0.62, 0.024], { back: '#cbb793' });
  addRoof(house);
  for (const along of around(MIDDLE, 1.95)) {
    house.lantern(along, FLOOR + 2.6);
  }

  addSmallThings(house);
}

/** One of the two long sides. "side" is 1 for the square and -1 for the platform. */
class Front {
  constructor(house, out, side) {
    this.house = house;
    this.out = out;
    this.side = side;
  }

  /** A flat face, a little in front of the wall. */
  face(material, [left, right], [bottom, top], lift, color) {
    const out = this.out + this.side * lift;
    const places = this.house.upright([left, out], [right, out], bottom, top);
    this.house.sheet(material, places, [0, 0, this.side], color);
  }

  /** Something that stands out from the wall. */
  slab(across, up, depth, color) {
    const front = this.out + this.side * depth;
    const out = [Math.min(this.out, front), Math.max(this.out, front)];
    this.house.box('trim', across, up, out, color);
  }

  build() {
    this.face('wall', ACROSS, [-0.6, TOP], 0, PLASTER);
    this.slab([LEFT - 0.04, RIGHT + 0.04], [-0.6, FLOOR + 0.75], 0.06, GREY_STONE);
    this.slab([LEFT - 0.03, RIGHT + 0.03], [UPPER, UPPER + 0.2], 0.1, PALE_STONE);
    this.slab([LEFT - 0.03, RIGHT + 0.03], [TOP - 0.42, TOP - 0.12], 0.1, PALE_STONE);
    this.addCorner((length) => [LEFT - 0.03, LEFT + length]);
    this.addCorner((length) => [RIGHT - length, RIGHT + 0.03]);
    BAYS.forEach((middle, i) => {
      if (i === 1 && this.side > 0 && !this.house.isDark) {
        this.addOpenDoor(middle);
      } else {
        this.addDoor(middle);
      }

      this.addWindow(middle, i);
    });
  }

  /** Stones up a corner, long and short in turn, with room for the band between the storeys. */
  addCorner(acrossOf) {
    for (let up = FLOOR + 0.75, i = 0; up < TOP - 0.5; up += 0.42, i++) {
      if (Math.abs(up + 0.2 - UPPER - 0.1) > 0.28) {
        this.slab(acrossOf(i % 2 ? 0.34 : 0.56), [up, up + 0.39], 0.05, PALE_STONE);
      }
    }
  }

  addDoor(middle) {
    const { house } = this;
    const { isDark } = house;
    this.addDoorway(middle, isDark ? paint('#c99a55') : paint('#2b2a26'));
    const [left, right] = around(middle, HALF_DOOR);
    const up = [FLOOR, SPRING];
    this.slab([left, right], [FLOOR, FLOOR + 0.75], 0.05, WOOD);
    this.face('pane', [left, right], [FLOOR + 0.75, SPRING], 0.03, windowGlass(isDark, 0.35));
    for (const along of [left + 0.05, middle - 0.045, middle + 0.045, right - 0.05]) {
      this.slab(around(along, 0.045), up, 0.062, WOOD);
    }

    for (const bar of [FLOOR + 1.5, SPRING - 0.05]) {
      this.slab([left, right], [bar, bar + 0.08], 0.058, WOOD);
    }
  }

  /** By day the middle door to the square stands open, with both leaves against the wall. */
  addOpenDoor(middle) {
    this.addDoorway(middle, paint('#2b2a26'));
    const [left, right] = around(middle, HALF_DOOR);
    this.face('glow', [left, right], [FLOOR, SPRING], 0.064, HALL);
    this.slab([left, right], [SPRING - 0.05, SPRING + 0.03], 0.075, WOOD);
    for (const hinge of [left - 0.05, right - 0.03]) {
      const leaf = [hinge, hinge + 0.08];
      this.slab(leaf, [FLOOR + 0.03, SPRING - 0.06], 0.66, WOOD);
    }
  }

  /** The arch over a door, its frame and its step. */
  addDoorway(middle, glass) {
    const { house, out, side } = this;
    const { isDark } = house;
    for (const [from, to] of arcSteps(ARCH_STEPS)) {
      const strip = (inner, outer, lift) =>
        [
          [inner, from],
          [outer, from],
          [outer, to],
          [inner, to],
        ].map(([radius, angle]) => [...onCircle(middle, SPRING, radius, angle), out + side * lift]);
      const looks = [0, 0, side];
      house.sheet('trim', strip(HALF_DOOR, HALF_DOOR + 0.24, 0.075), looks, PALE_STONE);
      house.sheet(isDark ? 'glow' : 'trim', strip(0, HALF_DOOR, 0.03), looks, glass);
    }

    const [left, right] = around(middle, HALF_DOOR);
    const up = [FLOOR, SPRING];
    this.slab([left - 0.24, left], up, 0.075, PALE_STONE);
    this.slab([right, right + 0.24], up, 0.075, PALE_STONE);
    this.slab([left, right], [-0.6, FLOOR], 0.5, STONE);
  }

  addWindow(middle, number) {
    const isBack = this.side < 0;
    const across = around(middle, 0.5);
    const [left, right] = across;
    const foot = UPPER + 0.85;
    const top = foot + 1.65;
    const up = [foot, top];
    this.slab([left - 0.16, right + 0.16], [foot - 0.16, foot], 0.16, PALE_STONE);
    this.slab([left - 0.14, right + 0.14], [top, top + 0.16], 0.1, PALE_STONE);
    this.slab([left - 0.14, left], up, 0.06, PALE_STONE);
    this.slab([right, right + 0.14], up, 0.06, PALE_STONE);
    if (number === 1 && !isBack) {
      return; // the clock hangs there
    }

    if ((number + (isBack ? 1 : 0)) % 2) {
      this.addClosedShutters(middle, across, up);
    } else {
      this.addOpenWindow(middle, across, up, isBack);
    }
  }

  addClosedShutters(middle, across, up) {
    const [left, right] = across;
    const [foot, top] = up;
    this.face('trim', across, up, 0.015, shaded(GREEN, 0.7));
    for (let slat = foot + 0.05; slat < top - 0.05; slat += 0.085) {
      this.slab([left + 0.05, right - 0.05], [slat, slat + 0.055], 0.045, GREEN);
    }

    for (const along of [left + 0.03, middle, right - 0.03]) {
      this.slab(around(along, 0.035), up, 0.055, GREEN);
    }
  }

  addOpenWindow(middle, across, up, isBack) {
    const [left, right] = across;
    const [foot, top] = up;
    const glass = windowGlass(this.house.isDark && !isBack, 0.55);
    this.face('pane', across, up, 0.014, glass);
    for (const along of [left + 0.035, middle, right - 0.035]) {
      this.slab(around(along, 0.03), up, 0.05, PALE_STONE);
    }

    for (const bar of [foot, foot + 1.65 * 0.62, top - 0.05]) {
      this.slab(across, [bar, bar + 0.05], 0.048, PALE_STONE);
    }

    // the shutters lie open against the wall
    for (const shutter of [
      [middle - 1.05, middle - 0.55],
      [middle + 0.55, middle + 1.05],
    ]) {
      this.slab(shutter, up, 0.1, GREEN);
      const inside = [shutter[0] + 0.05, shutter[1] - 0.05];
      for (let slat = foot + 0.08; slat < top - 0.05; slat += 0.11) {
        this.slab(inside, [slat, slat + 0.02], 0.106, shaded(GREEN, 0.7));
      }
    }
  }
}

/** A hipped roof on brackets, with two chimneys. */
function addRoof(house) {
  const reach = 0.55;
  const ridge = TOP + 1.75;
  const corners = [
    [LEFT - reach, TOP, reach],
    [RIGHT + reach, TOP, reach],
    [RIGHT + reach, TOP, -DEPTH - reach],
    [LEFT - reach, TOP, -DEPTH - reach],
  ];
  const [a, b, c, d] = corners;
  const left = [LEFT + 2.6, ridge, -DEPTH / 2];
  const right = [RIGHT - 2.6, ridge, -DEPTH / 2];
  for (const [places, looks, width] of [
    [[a, b, right, left], [0, 0.85, 0.5], 4],
    [[d, c, right, left], [0, 0.85, -0.5], 4],
    [[a, d, left, left], [-0.5, 0.85, 0], 1.6],
    [[b, c, right, right], [0.5, 0.85, 0], 1.6],
  ]) {
    house.sheet('roof', places, looks, ROOF_TILES, [0, 0, width, 1]);
  }

  const eaves = [LEFT - reach, RIGHT + reach];
  house.box('trim', eaves, [TOP - 0.09, TOP], [-DEPTH - reach, reach], WOOD);
  for (let along = LEFT; along <= RIGHT + 0.01; along += 0.8) {
    const up = [TOP - 0.24, TOP - 0.09];
    house.posts([along], 0.05, up, [0, reach - 0.05], WOOD);
    house.posts([along], 0.05, up, [-DEPTH - reach + 0.05, -DEPTH], WOOD);
  }

  const brick = shaded(PLASTER, 0.85);
  for (const along of [LEFT + 1.5, RIGHT - 2]) {
    const out = [-DEPTH / 2 - 1, -DEPTH / 2 - 0.5];
    house.box('wall', [along, along + 0.55], [TOP + 0.4, TOP + 2.3], out, brick, 'fbtlr');
    const cap = [out[0] - 0.06, out[1] + 0.06];
    house.box('trim', [along - 0.06, along + 0.61], [TOP + 2.3, TOP + 2.38], cap, GREY_STONE);
  }
}

/** Signs over the doors, the boards with the trains and a post box. */
function addSmallThings(house) {
  for (const [along, text] of [
    [BAYS[0], 'BIGLIETTI'],
    [BAYS[2], "SALA D'ATTESA"],
  ]) {
    addStationSign(house, text, [text.length * 0.115 + 0.16, 0.25], [along, FLOOR + 3.42, 0.1]);
  }

  const [, x] = BAYS;
  house.box('trim', [x + 1.5, x + 2.36], [FLOOR + 1.1, FLOOR + 2.25], [0, 0.05], WOOD);
  const paper = made('paper', '#e6dcc0');
  house.face('trim', around(x + 1.93, 0.31), around(FLOOR + 1.68, 0.43), 0.055, paper);
  const ink = paint('#5b5247');
  for (let line = 0; line < 9; line++) {
    const across = [x + 1.68, x + (line ? 2.18 : 2)];
    const up = FLOOR + 1.35 + line * 0.085;
    house.box('trim', across, [up, up + 0.013], [0.055, 0.058], ink, 'f');
  }

  addTrainBoard(house, [BAYS[1] - 1.95, FLOOR + 3.44, 0.07]); // above the lamp
  const box = MIDDLE - 2.7;
  const red = made('metal', '#7d2f26');
  house.box('trim', around(box, 0.22), [FLOOR + 1, FLOOR + 1.75], [0, 0.22], red);
  const slot = [FLOOR + 1.55, FLOOR + 1.59];
  house.box('trim', around(box, 0.15), slot, [0.22, 0.226], paint('#140d0b'));
}

export { addStationHouse };
