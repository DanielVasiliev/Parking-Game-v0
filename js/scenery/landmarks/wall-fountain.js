// A fountain that is a whole wall, at the east end of the main street: columns, niches and a
// tablet with an inscription. It closes the view down the street.

import { pool, streams } from '../fountain-water.js';
import { BLACK, GREY_STONE, made, paint, shaded } from '../colors.js';
import { GardenTrees } from './garden-trees.js';
import { onCircle } from './masonry.js';
import { addColumn, addTurned } from './round-things.js';
import { addName } from './stone-letters.js';

const T = THREE;
const PLASTER = paint('#c08d63');
const TRAVERTINE = made('stone', '#cfc2a2');
const WORN = made('stone', '#a89b7c');
const WET = made('stone', '#6d6a53');
const MARBLE = made('stone', '#d9d0bb');
const GRANITE = made('stone', '#8f7f74');
const FLOOR = 0.3;
const PLINTH = 3.1; // the top of the rough stone
const NICHES = PLINTH + 0.22; // the foot of the niches and columns
const BEAM = 7.9; // the top of the columns
const ATTIC = BEAM + 1.3; // the foot of the tablet
const TABLET = ATTIC + 2.05; // its top
const NICHE_DEPTH = 1.15;
const BACK = -2.6; // of the whole building
const COLUMNS = [-5.45, -2.32, 2.32, 5.45];
// The basin.
const HALF_BASIN = 5.1;
const BASIN_OUT = 3.35;
const RIM = 1.12;
const WATER = 0.98; // its height
// The bowl under the middle niche.
const BOWL = NICHES + 0.95;
const BOWL_OUT = 0.15;
const LIONS = [-3.85, 3.85]; // two lions' heads below the side niches
const FRONT = [0, 0, 1];
const SIDES = [-1, 1];

const around = (middle, half) => [middle - half, middle + half];
/** An outline for addTurned that begins at height "foot". */
const raised = (outline, foot) => outline.map(([radius, up]) => [radius, foot + up]);

function buildWallFountain(house) {
  const { half, isDark, isSnowy, place } = house;
  const trees = new GardenTrees(house);
  house.setHeights(13);
  const step = shaded(GREY_STONE, 0.94);
  house.box('trim', [-half, half], [-0.6, 0.15], [-0.4, place.step], step, 'ftlr');
  const second = [-half + 0.35, half - 0.35];
  house.box('trim', second, [0.1, FLOOR], [-0.4, place.step - 0.35], GREY_STONE, 'ftlr');
  addBasin(house);
  addPlinth(house);
  addNiches(house);
  addColumnsAndBeam(house);
  addTablet(house);
  addCrown(house);
  addSidesAndBack(house);
  addMask(house, [0, 6.55, -NICHE_DEPTH + 0.12], 0.42);
  addBowl(house);
  for (const along of LIONS) {
    addMask(house, [along, 2.35, 0.24], 0.36);
    addFigure(house, along);
  }

  const water = new T.Group();
  water.position.set(...house.at(0, 0, 0));
  water.rotation.y = house.heading;
  water.add(...(isSnowy ? makeIce() : makeWater(isDark)));
  house.group.add(water);
  for (const along of [-1.95, 1.95]) {
    house.lantern(along, PLINTH + 1.5);
  }

  trees.addIvy([-5.6, FLOOR, 0.22], 1.2, 4.6, 60);
  trees.addIvy([5.7, FLOOR, 0.22], 0.8, 3, 34);
  trees.addPine(-3.9, -7.5, 17.5, 4.4, 0.7);
  trees.addPine(5.6, -9, 16, 3.8, -0.6);
  trees.finish();
}

// ---------- the wall, from the ground up

function addBasin(house) {
  const [left, right] = [-HALF_BASIN, HALF_BASIN];
  const front = BASIN_OUT - 0.34;
  for (const [across, out, overhang] of [
    [[left, right], [front, BASIN_OUT], 0.07],
    [[left, left + 0.34], [0.3, front], 0],
    [[right - 0.34, right], [0.3, front], 0],
  ]) {
    house.box('trim', across, [FLOOR, RIM - 0.16], out, TRAVERTINE);
    const edge = [across[0] - 0.09, across[1] + 0.09];
    house.box('trim', edge, [RIM - 0.2, RIM], [out[0] - overhang, out[1] + 0.09], MARBLE);
  }

  const foot = [BASIN_OUT, BASIN_OUT + 0.13];
  house.box('trim', around(0, HALF_BASIN + 0.12), [FLOOR, FLOOR + 0.2], foot, WORN, 'ftlr');
  const panel = shaded(TRAVERTINE, 0.9);
  for (let along = -4.2; along <= 4.3; along += 1.4) {
    const up = [FLOOR + 0.32, RIM - 0.32];
    house.posts([along], 0.5, up, [BASIN_OUT, BASIN_OUT + 0.045], panel, 'ftdlr');
  }
}

/** Rough stone, dark and wet behind the basin. */
function addPlinth(house) {
  const { half } = house;
  const across = [-half, half];
  const joint = [0.22, 0.224];
  house.box('trim', across, [FLOOR - 0.4, PLINTH], [-0.6, 0.22], WORN, 'ftlr');
  for (let up = FLOOR + 0.5, row = 0; up < PLINTH - 0.2; up += 0.46, row++) {
    house.bars(across, [up], 0.03, joint, shaded(WORN, 0.55), 'f');
    for (let along = -half + (row % 2 ? 0.5 : 1); along < half; along += 1) {
      house.posts([along], 0.014, [up + 0.03, up + 0.46], joint, shaded(WORN, 0.6), 'f');
    }
  }

  const ledge = around(0, half + 0.05);
  house.box('trim', ledge, [PLINTH - 0.05, NICHES], [-0.6, 0.34], TRAVERTINE);
  house.box('trim', around(0, 4.6), [FLOOR, WATER + 0.35], [0.22, 0.23], WET, 'f');
}

/** Three niches, each with a shell in its head. */
function addNiches(house) {
  const { half } = house;
  const back = shaded(TRAVERTINE, 0.5);
  for (const [across, middle, radius, spring] of [
    [[-half, -2.3], -3.85, 0.92, 5.35],
    [[-2.3, 2.3], 0, 1.5, 5.9],
    [[2.3, half], 3.85, 0.92, 5.35],
  ]) {
    const niche = { across: around(middle, radius), foot: NICHES, spring };
    const up = [NICHES, BEAM];
    house.archedWall('wall', across, up, 0, PLASTER, niche, NICHE_DEPTH, ['trim', back]);
    house.archFrame(niche, 0, 0.24, 0.1, TRAVERTINE);
    const keystone = [spring + radius - 0.02, spring + radius + 0.42];
    house.box('trim', around(middle, 0.17), keystone, [0, 0.2], MARBLE);
    const [left, right] = niche.across;
    const floor = [
      [left, NICHES + 0.005, 0],
      [right, NICHES + 0.005, 0],
      [right, NICHES + 0.005, -NICHE_DEPTH],
      [left, NICHES + 0.005, -NICHE_DEPTH],
    ];
    house.sheet('trim', floor, [0, 1, 0], WORN);
    for (let i = 0; i < 9; i++) {
      const from = (Math.PI * (i + 0.12)) / 9;
      const to = (Math.PI * (i + 0.88)) / 9;
      const on = (part, angle) => [
        ...onCircle(middle, spring, radius * part, angle),
        -NICHE_DEPTH + 0.03,
      ];
      const rib = [on(0.22, from), on(0.22, to), on(0.95, to), on(0.95, from)];
      house.sheet('trim', rib, FRONT, shaded(TRAVERTINE, 0.72));
    }
  }
}

function addColumnsAndBeam(house) {
  const across = [-house.half, house.half];
  for (const along of COLUMNS) {
    const base = around(along, 0.46);
    house.box('trim', base, [FLOOR, NICHES], [0.2, 0.84], TRAVERTINE, 'flrt');
    addColumn(house, [along, 0.46], 0.29, [NICHES, BEAM], GRANITE, MARBLE);
  }

  house.box('trim', across, [BEAM, BEAM + 0.34], [-0.4, 0.12], TRAVERTINE, 'fdlr');
  const frieze = shaded(TRAVERTINE, 0.9);
  house.box('trim', across, [BEAM + 0.34, BEAM + 0.66], [-0.4, 0.06], frieze, 'flr');
  for (const along of COLUMNS) {
    house.box('trim', around(along, 0.42), [BEAM, BEAM + 0.66], [0, 0.84], TRAVERTINE);
  }

  house.cornice(across, BEAM + 0.64, 0.16, 0.3, MARBLE);
  house.cornice([-5.9, -1.9], BEAM + 0.64, 0.62, 0.22, MARBLE);
  house.cornice([1.9, 5.9], BEAM + 0.64, 0.62, 0.22, MARBLE);
  house.box('trim', across, [BEAM + 1.2, ATTIC], [-0.7, 0.2], TRAVERTINE);
}

function addTablet(house) {
  const across = [-3.05, 3.05];
  house.box('trim', across, [ATTIC, TABLET], [-0.7, 0.1], TRAVERTINE, 'fbtlr');
  house.posts([-2.8, 2.8], 0.25, [ATTIC, TABLET], [0.1, 0.24], MARBLE);
  house.cornice(across, TABLET, 0.1, 0.2, MARBLE);
  const stone = made('stone', '#e2dac6');
  house.face('trim', [-2.45, 2.45], [ATTIC + 0.2, TABLET - 0.15], 0.115, stone);
  [
    ['AQVAM · SALVBREM', 4.3],
    ['CIVIVM · COMMODITATI', 4.5],
    ['RESTITVIT · MDCCXLIV', 4.3],
  ].forEach(([text, width], line) => {
    const place = [0, TABLET - 0.5 - line * 0.52, 0.125];
    addName(house, text, [width, 0.42], place, { back: '#e2dac6' });
  });
}

/** The gable over the tablet with a big urn, and four small ones beside it. */
function addCrown(house) {
  const foot = TABLET + 0.42;
  for (const side of SIDES) {
    const front = [
      [side * 3.2, foot, 0.32],
      [0, foot + 1, 0.32],
      [0, foot + 0.76, 0.32],
      [side * 2.5, foot, 0.32],
    ];
    house.sheet('trim', front, FRONT, MARBLE);
    const cover = [
      [side * 3.25, foot, -0.5],
      [side * 3.25, foot, 0.34],
      [0, foot + 1.02, 0.34],
      [0, foot + 1.02, -0.5],
    ];
    house.sheet('trim', cover, [side * 0.3, 1, 0], TRAVERTINE);
  }

  const field = [
    [-2.8, foot, 0.12],
    [2.8, foot, 0.12],
    [0, foot + 0.85, 0.12],
  ];
  house.triangle('trim', field, FRONT, shaded(TRAVERTINE, 0.88));
  const urn = [
    [0.3, 0.95],
    [0.3, 1.1],
    [0.12, 1.2],
    [0.16, 1.3],
    [0.34, 1.5],
    [0.36, 1.68],
    [0.26, 1.86],
    [0.02, 1.95],
  ];
  addTurned(house, [0, -0.1], raised(urn, foot), MARBLE);
}

function addSidesAndBack(house) {
  const { half } = house;
  const urn = [
    [0.13, 0.5],
    [0.1, 0.6],
    [0.27, 0.76],
    [0.33, 0.95],
    [0.27, 1.14],
    [0.1, 1.26],
    [0.02, 1.3],
  ];
  for (const side of SIDES) {
    for (const along of [side * 5.45, side * 3.75]) {
      house.box('trim', around(along, 0.28), [ATTIC, ATTIC + 0.5], [-0.45, 0.11], TRAVERTINE);
      addTurned(house, [along, -0.17], raised(urn, ATTIC), MARBLE);
    }

    const flank = house.upright([side * half, 0.2], [side * half, BACK], -0.6, BEAM + 1.2);
    house.sheet('wall', flank, [side, 0, 0], PLASTER);
  }

  const roof = [
    [-half, ATTIC, -0.6],
    [half, ATTIC, -0.6],
    [half, ATTIC - 0.2, BACK],
    [-half, ATTIC - 0.2, BACK],
  ];
  house.sheet('trim', roof, [0, 1, 0], WORN);
  house.backWall([-0.6, ATTIC - 0.2], -BACK, PLASTER);
  house.box('trim', [-3.05, 3.05], [ATTIC - 0.1, TABLET], [-0.75, -0.7], TRAVERTINE, 'b');
}

// ---------- where the water comes from

/** A stone face that spits water. */
function addMask(house, [along, up, out], size) {
  const head = [
    [0.02, -0.9],
    [0.62, -0.72],
    [1, -0.1],
    [0.94, 0.45],
    [0.5, 0.9],
    [0.02, 1],
  ].map(([radius, height], i, { length }) => {
    const isEnd = i === 0 || i === length - 1; // closed to a point
    return [isEnd ? radius : size * radius, up + size * height];
  });
  addTurned(house, [along, out], head, MARBLE, 12);
  const box = (middle, half, [bottom, top], [back, front], color) =>
    house.box(
      'trim',
      [along + middle * size - half * size, along + middle * size + half * size],
      [up + bottom * size, up + top * size],
      [out + back * size, out + front * size],
      color,
    );
  box(0, 0.3, [-0.55, -0.28], [0.6, 1.05], BLACK); // the mouth
  box(-0.38, 0.13, [0.12, 0.3], [0.75, 0.93], BLACK); // the eyes
  box(0.38, 0.13, [0.12, 0.3], [0.75, 0.93], BLACK);
  box(0, 0.12, [-0.2, 0.3], [0.8, 1.14], MARBLE); // the nose
}

function addBowl(house) {
  const outline = [
    [0.5, NICHES],
    [0.5, NICHES + 0.12],
    [0.22, NICHES + 0.26],
    [0.2, NICHES + 0.45],
    [0.5, NICHES + 0.6],
    [0.98, NICHES + 0.78],
    [1.22, BOWL],
    [1.24, BOWL + 0.05],
    [1.13, BOWL + 0.05],
    [0.9, BOWL - 0.1],
  ];
  addTurned(house, [0, BOWL_OUT], outline, MARBLE, 24);
}

/** An old figure in a side niche. */
function addFigure(house, along) {
  const outline = [
    [0.36, 0],
    [0.3, 0.2],
    [0.17, 0.55],
    [0.2, 1],
    [0.24, 1.35],
    [0.1, 1.5],
    [0.13, 1.68],
    [0.02, 1.82],
  ];
  addTurned(house, [along, -0.62], raised(outline, NICHES), shaded(MARBLE, 0.85), 12);
}

// ---------- the water. From the mask high in the middle niche into the bowl, over its edge into the
// basin, and from the lions' heads. Here x goes along the front and z out from it.

const basinSurface = () =>
  new T.PlaneGeometry(HALF_BASIN * 2 - 0.5, BASIN_OUT - 0.4)
    .rotateX(-Math.PI / 2)
    .translate(0, WATER, (BASIN_OUT + 0.02) / 2);

const bowlSurface = () =>
  new T.CircleGeometry(1.12, 30).rotateX(-Math.PI / 2).translate(0, BOWL, BOWL_OUT);

function makeIce() {
  const ice = new T.MeshStandardMaterial({ color: '#c9d3d8', roughness: 0.35 });
  return [new T.Mesh(basinSurface(), ice), new T.Mesh(bowlSurface(), ice)];
}

function makeWater(isDark) {
  const jets = [fallingPath([0, 6.33, -0.62], BOWL + 0.02, [0, 1.05], [0.05, 0.09])];
  for (const x of LIONS) {
    jets.push(fallingPath([x, 2.16, 0.62], WATER, [0, 1.5], [0.035, 0.06]));
  }

  // round the front of the bowl
  for (let i = 0; i < 15; i++) {
    const angle = 0.18 + ((Math.PI - 0.36) * i) / 14;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    const start = [x * 1.22, BOWL + 0.05, BOWL_OUT + z * 1.22];
    jets.push(fallingPath(start, WATER, [x * 0.35, z * 0.35], [0.075, 0.1]));
  }

  return [
    pool(HALF_BASIN, WATER, [1.45, 0, 30], basinSurface()),
    pool(1.12, 0, [0.3, 0, 44], bowlSurface()),
    streams(jets, isDark),
  ];
}

/** "speed" is how fast the water leaves, along x and z. It gets wider on the way down. */
function fallingPath([x, y, z], bottom, speed, [startWidth, endWidth]) {
  const path = [];
  for (let i = 0; i <= 12; i++) {
    const time = (Math.sqrt((y - bottom) / 4.9) * i) / 12;
    path.push([
      x + speed[0] * time,
      y - 4.9 * time * time,
      z + speed[1] * time,
      startWidth + ((endWidth - startWidth) * i) / 12,
    ]);
  }

  return path;
}

export { buildWallFountain };
