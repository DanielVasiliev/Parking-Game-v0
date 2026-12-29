// A small old monastery at the west end of the main street, where it bends away out of town: a
// plain church with a porch, the house of the monks beside it, and a brick bell tower.

import { GREY_STONE, LAMPLIGHT, ROOF_TILES, made, paint, shaded, windowGlass } from '../colors.js';
import { addConventTower } from './convent-tower.js';
import { GardenTrees } from './garden-trees.js';
import { arcSteps, onCircle } from './masonry.js';
import { addColumn, addTurned } from './round-things.js';
import { addName } from './stone-letters.js';

const PLASTER = paint('#c4ab80');
const SIDE_PLASTER = paint('#b39a70');
const BRICK = made('stone', '#a26a4b');
const MARBLE = made('stone', '#d8ceb8');
const WOOD = made('wood', '#4b3423');
const IRON = made('metal', '#2a2722');
const FLOOR = 0.3;
const DEPTH = 17;
// The church.
const LEFT = -5.1;
const RIGHT = 3.1;
const MIDDLE = (LEFT + RIGHT) / 2;
const EAVES = 8.4;
const RIDGE = 10.7;
const PORCH = 2.3; // how far it reaches out
// The house of the monks, from the church to the end of the front.
const HOUSE_TOP = 6.3;
const HOUSE_RIDGE = HOUSE_TOP + 1.9;
const HOUSE_DEPTH = 9.5;
const FRONT = [0, 0, 1];
const SIDES = [-1, 1];

const around = (middle, half) => [middle - half, middle + half];

function buildConvent(house) {
  const { half, isDark, place } = house;
  const trees = new GardenTrees(house);
  house.setHeights(24);
  const pavement = shaded(GREY_STONE, 0.9);
  house.box(
    'trim',
    [-half - 1.6, half + 0.3],
    [-0.6, 0.1],
    [-0.6, place.step + 0.1],
    pavement,
    'ftlr',
  );
  const step = [LEFT + 0.05, RIGHT - 0.05];
  house.box('trim', step, [0.1, FLOOR], [-0.4, place.step - 0.32], GREY_STONE, 'ftlr');
  addChurchFront(house);
  for (const side of SIDES) {
    addChurchSide(house, side);
  }

  addRoundWindow(house, 7.35, 0.78);
  if (isDark) {
    house.addLight([MIDDLE, 7.35, 0.6], [MIDDLE, 7.35, 0.02]);
  }

  house.box('trim', around(MIDDLE, 0.06), [RIDGE + 0.1, RIDGE + 1.4], [-0.2, -0.08], IRON);
  house.box('trim', around(MIDDLE, 0.4), [RIDGE + 0.92, RIDGE + 1.02], [-0.2, -0.08], IRON);
  addPorch(house);
  addMonksHouse(house);
  house.lantern(5.05, 3.1);
  trees.addIvy([8.6, 0, 0], 1.6, 5.6, 80);
  addConventTower(house, { brick: BRICK, iron: IRON, marble: MARBLE, wood: WOOD });
  house.box('wall', [-half - 1.6, LEFT], [-0.6, 3.4], [-0.5, -0.02], SIDE_PLASTER, 'ft');
  house.box('wall', [half, half + 1.6], [-0.6, 2.9], [-0.5, -0.02], SIDE_PLASTER, 'ft');
  trees.addCypress(4.6, -11.5, 13.5, 1.05);
  trees.addCypress(7, -12.6, 15, 1.15);
  trees.addCypress(9.3, -11.2, 12.4, 1);
  trees.finish();
}

// ---------- the church

/** A plain gable over the door. */
function addChurchFront(house) {
  const opening = { across: around(MIDDLE, 0.95), foot: FLOOR, spring: FLOOR + 2.5 };
  const { across, foot, spring } = opening;
  house.archedWall('wall', [LEFT, RIGHT], [FLOOR, EAVES], 0, PLASTER, opening, 0.5, null);
  house.door(across, [foot, spring], -0.44, WOOD, 5);
  house.halfDisc('trim', opening, -0.4, shaded(MARBLE, 0.62));
  house.archFrame(opening, 0, 0.26, 0.1, MARBLE);
  const gable = [
    [LEFT, EAVES, 0],
    [RIGHT, EAVES, 0],
    [MIDDLE, RIDGE, 0],
  ];
  house.triangle('wall', gable, FRONT, PLASTER);
}

/** One half of the roof with its marble edge, and the wall under it. */
function addChurchSide(house, side) {
  const wall = side < 0 ? LEFT : RIGHT;
  const edge = wall + side * 0.35;
  const front = 0.35;
  const inner = wall - side * 0.45;
  const corner = [Math.min(wall, inner), Math.max(wall, inner)];
  house.box('trim', corner, [FLOOR, EAVES], [0, 0.07], BRICK, 'flr');
  const roof = [
    [edge, EAVES - 0.12, front],
    [edge, EAVES - 0.12, -DEPTH],
    [MIDDLE, RIDGE + 0.12, -DEPTH],
    [MIDDLE, RIDGE + 0.12, front],
  ];
  house.sheet('roof', roof, [side * 0.5, 0.86, 0], ROOF_TILES, [0, 0, DEPTH / 3.6, 1.6]);
  const rim = [
    [edge, EAVES - 0.12, front],
    [MIDDLE, RIDGE + 0.12, front],
    [MIDDLE, RIDGE - 0.14, front],
    [edge, EAVES - 0.38, front],
  ];
  house.sheet('trim', rim, FRONT, MARBLE);
  const underside = [
    [edge, EAVES - 0.38, front],
    [MIDDLE, RIDGE - 0.14, front],
    [MIDDLE, RIDGE - 0.14, 0],
    [edge, EAVES - 0.38, 0],
  ];
  house.sheet('trim', underside, [0, -1, 0], shaded(BRICK, 0.82));
  const flank = house.upright([wall, 0], [wall, -DEPTH], -0.6, EAVES);
  house.sheet('wall', flank, [side, 0, 0], SIDE_PLASTER);
  // small brackets that climb with the roof
  for (let i = 0; i < 12; i++) {
    const part = (i + 0.5) / 12;
    const along = edge + (MIDDLE - edge) * part;
    const up = EAVES - 0.38 + (RIDGE - EAVES + 0.24) * part;
    house.box('trim', around(along, 0.09), [up - 0.22, up - 0.02], [0, 0.24], MARBLE, 'flrd');
  }
}

/** A round window in a marble ring, with a cross of marble in it. */
function addRoundWindow(house, up, radius) {
  const glass = windowGlass(house.isDark, 0.8);
  const outer = radius + 0.24;
  const on = (size, angle, out) => [...onCircle(MIDDLE, up, size, angle), out];
  for (const [from, to] of arcSteps(24, Math.PI * 2)) {
    const slice = [[MIDDLE, up, 0.015], on(radius, from, 0.015), on(radius, to, 0.015)];
    house.triangle('pane', slice, FRONT, glass);
    const ring = (inner, innerOut, wide, wideOut) => [
      on(inner, from, innerOut),
      on(inner, to, innerOut),
      on(wide, to, wideOut),
      on(wide, from, wideOut),
    ];
    const outwards = [Math.cos(from), Math.sin(from), 0];
    const inwards = [-Math.cos(from), -Math.sin(from), 0];
    house.sheet('trim', ring(radius, 0.14, outer, 0.14), FRONT, MARBLE);
    house.sheet('trim', ring(radius, 0.01, radius, 0.14), inwards, shaded(MARBLE, 0.7));
    house.sheet('trim', ring(outer, 0, outer, 0.14), outwards, MARBLE);
  }

  house.box('trim', around(MIDDLE, 0.045), around(up, radius), [0.015, 0.09], MARBLE, 'flr');
  house.box('trim', around(MIDDLE, radius), around(up, 0.045), [0.015, 0.09], MARBLE, 'ftd');
}

/** Four old columns, none quite like the next, a beam and a low tiled roof. */
function addPorch(house) {
  const left = LEFT + 0.35;
  const right = RIGHT - 0.35;
  const beam = FLOOR + 3;
  ['#a99f8e', '#b9a58c', '#9b9a92', '#b3a390'].forEach((color, i) => {
    const along = left + 0.25 + ((right - left - 0.5) * i) / 3;
    const radius = i === 2 ? 0.17 : 0.185;
    addColumn(house, [along, PORCH - 0.32], radius, [FLOOR, beam], made('stone', color), MARBLE);
  });
  const deep = [PORCH - 0.52, PORCH - 0.12];
  house.box('trim', [left, right], [beam, beam + 0.42], deep, MARBLE, 'fbdlr');
  const ledge = [left - 0.06, right + 0.06];
  const ledgeOut = [PORCH - 0.58, PORCH - 0.02];
  house.box('trim', ledge, [beam + 0.42, beam + 0.54], ledgeOut, shaded(MARBLE, 0.94));
  for (let along = left + 0.2; along < right; along += 0.42) {
    const rafter = [PORCH - 0.5, PORCH + 0.12];
    house.posts([along], 0.06, [beam + 0.54, beam + 0.68], rafter, WOOD, 'flrd');
  }

  addPorchRoof(house, [left - 0.25, right + 0.25], beam);
  addPorchEnd(house, left, [left, left + 0.4], -1, beam);
  addPorchEnd(house, right, [right - 0.4, right], 1, beam);
  if (house.isDark) {
    const lamp = [beam - 0.5, beam - 0.22];
    house.box('glow', around(MIDDLE, 0.1), lamp, [0.95, 1.15], paint(LAMPLIGHT));
    house.addLight([MIDDLE, beam - 0.35, 1.05], [MIDDLE, beam - 0.35, 0]);
  }

  house.box('trim', around(MIDDLE, 0.012), [beam - 0.2, beam + 0.9], [1.04, 1.06], IRON);
  addName(house, 'PAX', [0.9, 0.3], [MIDDLE, FLOOR + 3.72, 0.13], { back: '#d8ceb8' });
}

function addPorchRoof(house, [left, right], beam) {
  const tiles = [
    [left, beam + 0.66, PORCH + 0.22],
    [right, beam + 0.66, PORCH + 0.22],
    [right, beam + 1.62, 0],
    [left, beam + 1.62, 0],
  ];
  house.sheet('roof', tiles, [0, 0.92, 0.38], ROOF_TILES, [0, 0, 2.3, 0.8]);
  const underside = [
    [left, beam + 0.6, PORCH + 0.2],
    [right, beam + 0.6, PORCH + 0.2],
    [right, beam + 1.5, 0],
    [left, beam + 1.5, 0],
  ];
  house.sheet('trim', underside, [0, -1, 0], shaded(WOOD, 0.6));
  const edge = [PORCH + 0.1, PORCH + 0.22];
  house.box('roof', [left, right], [beam + 0.6, beam + 0.67], edge, ROOF_TILES, 'f');
}

/** The wall and the beam that close the porch at one end. */
function addPorchEnd(house, along, beamAcross, side, beam) {
  const wall = [
    [along, beam + 0.54, PORCH - 0.15],
    [along, beam + 0.54, 0],
    [along, beam + 1.5, 0],
  ];
  house.triangle('wall', wall, [side, 0, 0], SIDE_PLASTER);
  house.box('trim', beamAcross, [beam, beam + 0.54], [0, PORCH - 0.5], MARBLE, 'lrd');
}

// ---------- the house of the monks: a wide gate below, a row of small cells above

function addMonksHouse(house) {
  const across = [RIGHT, house.half];
  const gate = { across: around(6.7, 1.15), foot: -0.3, spring: FLOOR + 2.05 };
  house.archedWall('wall', across, [-0.3, HOUSE_TOP], 0, SIDE_PLASTER, gate, 0.45, null);
  house.door(gate.across, [0, gate.spring], -0.4, shaded(WOOD, 1.15), 4);
  house.halfDisc('trim', gate, -0.38, shaded(WOOD, 0.8));
  house.archFrame({ ...gate, foot: 0 }, 0, 0.28, 0.08, BRICK);
  for (let i = 0; i < 4; i++) {
    addCellWindow(house, RIGHT + 0.95 + i * 1.38, house.isDark && i === 2);
  }

  house.box('trim', across, [HOUSE_TOP - 0.2, HOUSE_TOP], [0, 0.18], MARBLE);
  addMonksRoof(house, across);
  addShrine(house, 4.25, 2.1);
}

function addCellWindow(house, along, isLit) {
  const across = around(along, 0.27);
  const [left, right] = across;
  const foot = 4.35;
  const top = foot + 0.78;
  house.box('trim', [left - 0.12, right + 0.12], [foot - 0.12, foot], [0, 0.12], MARBLE);
  house.box('trim', [left - 0.1, left], [foot, top + 0.1], [0, 0.06], MARBLE, 'flrt');
  house.box('trim', [right, right + 0.1], [foot, top + 0.1], [0, 0.06], MARBLE, 'flrt');
  house.box('trim', across, [top, top + 0.1], [0, 0.06], MARBLE, 'fdt');
  house.face('pane', across, [foot, top], 0.012, windowGlass(isLit, 0.7));
  house.posts(around(along, 0.09), 0.012, [foot, top], [0.03, 0.055], IRON, 'flr');
  house.bars(across, [foot + 0.25, foot + 0.52], 0.024, [0.03, 0.055], IRON, 'ftd');
}

function addMonksRoof(house, [left, right]) {
  const eaves = HOUSE_TOP - 0.05;
  const middle = -4.5;
  const slope = (out) => [
    [left, eaves, out],
    [right, eaves, out],
    [right, HOUSE_RIDGE, middle],
    [left, HOUSE_RIDGE, middle],
  ];
  const uv = [0, 0, 1.7, 1.5];
  house.sheet('roof', slope(0.5), [0, 0.93, 0.36], ROOF_TILES, uv);
  const underside = [
    [left, HOUSE_TOP - 0.08, 0.5],
    [right, HOUSE_TOP - 0.08, 0.5],
    [right, HOUSE_TOP, 0],
    [left, HOUSE_TOP, 0],
  ];
  house.sheet('trim', underside, [0, -1, 0], shaded(WOOD, 0.7));
  house.sheet('roof', slope(-HOUSE_DEPTH), [0, 0.93, -0.36], ROOF_TILES, uv);
  const flank = house.upright([right, 0], [right, -HOUSE_DEPTH], -0.6, HOUSE_TOP);
  house.sheet('wall', flank, [1, 0, 0], SIDE_PLASTER);
  const gable = [
    [right, HOUSE_TOP, 0],
    [right, HOUSE_TOP, -HOUSE_DEPTH],
    [right, HOUSE_RIDGE, middle],
  ];
  house.triangle('wall', gable, [1, 0, 0], SIDE_PLASTER);
  const back = house.upright([left, -HOUSE_DEPTH], [right, -HOUSE_DEPTH], -0.6, HOUSE_TOP);
  house.sheet('wall', back, [0, 0, -1], SIDE_PLASTER);
}

/** A street shrine: a small figure in a blue niche under a marble gable. */
function addShrine(house, along, foot) {
  const top = foot + 0.85;
  house.box('trim', around(along, 0.4), [foot - 0.14, foot], [0, 0.24], MARBLE);
  house.box('trim', [along - 0.34, along - 0.25], [foot, top], [0, 0.14], MARBLE, 'flr');
  house.box('trim', [along + 0.25, along + 0.34], [foot, top], [0, 0.14], MARBLE, 'flr');
  house.face('trim', around(along, 0.25), [foot, top], 0.02, made('paper', '#4f6a86'));
  const figure = [
    [0.13, 0.02],
    [0.11, 0.3],
    [0.12, 0.46],
    [0.05, 0.55],
    [0.07, 0.62],
    [0.06, 0.7],
    [0.005, 0.74],
  ].map(([radius, up]) => [radius, foot + up]);
  addTurned(house, [along, 0.06], figure, MARBLE, 10);
  for (const side of SIDES) {
    const gable = [
      [along + side * 0.44, top, 0.22],
      [along, foot + 1.15, 0.22],
      [along, foot + 1.02, 0.22],
      [along + side * 0.44, foot + 0.78, 0.22],
    ];
    house.sheet('trim', gable, FRONT, MARBLE);
  }

  house.box('trim', around(along, 0.44), [top, foot + 0.9], [0, 0.22], MARBLE);
}

export { buildConvent };
