// The bell tower of the monastery: brick, with bands of white marble, wider openings towards the
// top, and a few colored plates let into the wall.

import { fourSides } from './church-tower.js';
import { ROOF_TILES, made, paint, shaded } from '../colors.js';
import { arcSteps, onCircle } from './masonry.js';
import { addTurned } from './round-things.js';

const ALONG = -7.05; // the middle of the tower
const HALF = 1.75; // of its width
const OUT = -HALF - 0.05;
const BASE = 7.4; // the height of the part without openings
const STOREY = 3.15;
const STOREYS = 4;
const TOP = BASE + STOREYS * STOREY;
const BACK = HALF - 0.42; // the inside of the walls
const FULL_TURN = Math.PI * 2;
const DARKNESS = paint('#14100d');
const PLATES = ['#3f6a55', '#6e3438'];
// The openings of each storey, from the lowest: [left, right].
const OPENINGS = [
  [[-0.42, 0.42]],
  [
    [-0.98, -0.12],
    [0.12, 0.98],
  ],
  [
    [-0.98, -0.12],
    [0.12, 0.98],
  ],
  [
    [-1.2, -0.5],
    [-0.35, 0.35],
    [0.5, 1.2],
  ],
];
const FRONT = [0, 0, 1];

const around = (middle, half) => [middle - half, middle + half];

/** "colors" is { brick, iron, marble, wood }. */
function addConventTower(house, colors) {
  const { brick, iron, wood } = colors;
  for (const side of fourSides(house, ALONG, OUT)) {
    new TowerSide(side, colors).build();
  }

  // The floor of the open storeys, and the ceiling over them.
  const inside = [around(ALONG, HALF - 0.1), around(OUT, HALF - 0.1)];
  const shadow = shaded(brick, 0.4);
  house.box('trim', inside[0], around(BASE + 2 * STOREY + 0.1, 0.05), inside[1], shadow, 't');
  house.box('trim', inside[0], around(TOP - 0.1, 0.05), inside[1], shadow, 'd');
  const beam = TOP - 1;
  house.box('trim', around(ALONG, HALF - 0.2), [beam, beam + 0.16], around(OUT, 0.08), wood);
  const bell = [
    [0.44, beam - 0.95],
    [0.36, beam - 0.8],
    [0.28, beam - 0.45],
    [0.24, beam - 0.15],
    [0.08, beam - 0.05],
  ];
  addTurned(house, [ALONG, OUT], bell, made('metal', '#6d5a34'), 12);
  house.box('trim', around(ALONG, 0.03), [TOP + 1.2, TOP + 2.7], around(OUT, 0.03), iron);
  house.box('trim', around(ALONG, 0.3), [TOP + 2.15, TOP + 2.22], around(OUT, 0.03), iron);
}

class TowerSide {
  constructor(side, { brick, marble }) {
    this.side = side;
    this.brick = brick;
    this.marble = marble;
    this.shadow = shaded(brick, 0.82);
  }

  /** An upright face. */
  flat([left, right], [bottom, top], out, color, looks = FRONT) {
    const places = [
      [left, bottom, out],
      [right, bottom, out],
      [right, top, out],
      [left, top, out],
    ];
    this.side.sheet('trim', places, looks, color);
  }

  /** A bar without a back. */
  bar(across, up, [back, front], color) {
    const [left, right] = across;
    const [bottom, top] = up;
    const level = (height) => [
      [left, height, back],
      [right, height, back],
      [right, height, front],
      [left, height, front],
    ];
    this.flat(across, up, front, color);
    this.side.sheet('trim', level(top), [0, 1, 0], color);
    this.side.sheet('trim', level(bottom), [0, -1, 0], shaded(color, 0.8));
    for (const [along, looks] of [
      [left, -1],
      [right, 1],
    ]) {
      const end = [
        [along, bottom, back],
        [along, bottom, front],
        [along, top, front],
        [along, top, back],
      ];
      this.side.sheet('trim', end, [looks, 0, 0], shaded(color, 0.92));
    }
  }

  build() {
    const across = [-HALF, HALF];
    this.flat(across, [-0.6, BASE], HALF, this.brick);
    for (let up = 0.35; up < BASE; up += 0.34) {
      this.flat(across, [up, up + 0.03], HALF + 0.004, this.shadow);
    }

    OPENINGS.forEach((openings, storey) => this.addStorey(openings, storey));
    this.bar(
      around(0, HALF + 0.2),
      [TOP - 0.08, TOP + 0.14],
      [HALF - 0.3, HALF + 0.24],
      this.marble,
    );
    const roof = [
      [-HALF - 0.35, TOP + 0.12, HALF + 0.35],
      [HALF + 0.35, TOP + 0.12, HALF + 0.35],
      [0, TOP + 1.35, 0],
      [0, TOP + 1.35, 0],
    ];
    this.side.sheet('roof', roof, [0, 0.85, 0.5], ROOF_TILES, [0, 0, 1.1, 0.6]);
  }

  addStorey(openings, storey) {
    const bottom = BASE + storey * STOREY;
    const top = bottom + STOREY;
    this.addBand(bottom);
    openings.forEach((across, i) => {
      const before = openings[i - 1];
      const after = openings[i + 1];
      const wall = [
        before ? (before[1] + across[0]) / 2 : -HALF,
        after ? (across[1] + after[0]) / 2 : HALF,
      ];
      const radius = (openings[0][1] - openings[0][0]) / 2;
      const opening = { across, foot: bottom + 0.75, radius, spring: top - 0.75 - radius };
      this.addOpening(opening, wall, [bottom, top], storey > 1);
      if (before) {
        this.addPillar((before[1] + across[0]) / 2, opening);
      }
    });
    if (storey === 0) {
      this.addPlate(-1.12, bottom + 1.6, 0.27, PLATES[0]);
      this.addPlate(1.12, bottom + 1.6, 0.27, PLATES[1]);
    } else if (storey < 3) {
      this.addPlate(0, top - 0.55, 0.17, PLATES[this.side.quarter % 2]);
    }
  }

  /** A band of marble on small brackets. */
  addBand(up) {
    const band = [up - 0.06, up + 0.1];
    this.bar(around(0, HALF + 0.12), band, [HALF - 0.3, HALF + 0.16], this.marble);
    for (let along = -HALF + 0.1; along < HALF; along += 0.3) {
      const bracket = [up - 0.2, up - 0.06];
      this.bar(around(along, 0.05), bracket, [HALF - 0.05, HALF + 0.12], this.marble);
    }
  }

  /** The wall around an arch, and the arch itself. An open storey has walls on the inside too. */
  addOpening(opening, wall, up, isOpen) {
    const { across, foot, radius, spring } = opening;
    const [left, right] = across;
    this.addWall(opening, wall, up, HALF, FRONT);
    if (isOpen) {
      this.addWall(opening, wall, up, BACK, [0, 0, -1]);
    }

    this.addArch(opening);
    const sill = [
      [left, foot, HALF],
      [right, foot, HALF],
      [right, foot, BACK],
      [left, foot, BACK],
    ];
    this.side.sheet('trim', sill, [0, 1, 0], this.marble);
    for (const [along, looks] of [
      [left, 1],
      [right, -1],
    ]) {
      const jamb = [
        [along, foot, HALF],
        [along, spring, HALF],
        [along, spring, BACK],
        [along, foot, BACK],
      ];
      this.side.sheet('trim', jamb, [looks, 0, 0], this.shadow);
    }

    if (!isOpen) {
      this.flat(across, [foot, spring + radius], BACK, DARKNESS);
    }
  }

  addWall({ across, foot, radius, spring }, wall, [bottom, top], out, looks) {
    const [left, right] = across;
    this.flat([wall[0], left], [bottom, top], out, this.brick, looks);
    this.flat([right, wall[1]], [bottom, top], out, this.brick, looks);
    this.flat(across, [bottom, foot], out, this.brick, looks);
    const middle = (left + right) / 2;
    for (const [from, to] of arcSteps(8)) {
      const start = onCircle(middle, spring, radius, from);
      const end = onCircle(middle, spring, radius, to);
      const above = [
        [...end, out],
        [...start, out],
        [start[0], top, out],
        [end[0], top, out],
      ];
      this.side.sheet('trim', above, looks, this.brick);
    }
  }

  addArch({ across, radius, spring }) {
    const middle = (across[0] + across[1]) / 2;
    const on = (size, angle, out) => [...onCircle(middle, spring, size, angle), out];
    for (const [from, to] of arcSteps(8)) {
      const under = [
        on(radius, from, HALF),
        on(radius, to, HALF),
        on(radius, to, BACK),
        on(radius, from, BACK),
      ];
      this.side.sheet('trim', under, [-Math.cos(from), -Math.sin(from), 0], this.shadow);
      const front = HALF + 0.03;
      const outer = radius + 0.13;
      const frame = [
        on(radius, from, front),
        on(radius, to, front),
        on(outer, to, front),
        on(outer, from, front),
      ];
      this.side.sheet('trim', frame, FRONT, shaded(this.brick, 1.16));
    }
  }

  /** A little white pillar between two arches. */
  addPillar(along, { foot, spring }) {
    const back = HALF - 0.08;
    this.bar(around(along, 0.07), [foot, spring - 0.12], [back, HALF + 0.07], this.marble);
    this.bar(around(along, 0.13), [spring - 0.14, spring + 0.02], [back, HALF + 0.11], this.marble);
  }

  /** A round colored plate in a marble ring. */
  addPlate(along, up, radius, color) {
    const on = (size, angle, out) => [...onCircle(along, up, size, angle), out];
    for (const [from, to] of arcSteps(12, FULL_TURN)) {
      const front = HALF + 0.012;
      const slice = [
        on(0, from, front),
        on(radius, from, front),
        on(radius, to, front),
        on(0, to, front),
      ];
      this.side.sheet('trim', slice, FRONT, made('metal', color));
      const ring = HALF + 0.02;
      const outer = radius + 0.05;
      const edge = [
        on(radius, from, ring),
        on(radius, to, ring),
        on(outer, to, ring),
        on(outer, from, ring),
      ];
      this.side.sheet('trim', edge, FRONT, this.marble);
    }
  }
}

export { addConventTower };
