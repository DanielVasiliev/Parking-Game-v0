// A plain parish church: two storeys of flat columns, two saints in niches, a round window, and a
// bell tower behind.

import { addOpenDoor } from './church-door.js';
import { addChurchTower } from './church-tower.js';
import { GREY_STONE, PALE_STONE, ROOF_TILES, STONE, made, paint, shaded } from '../colors.js';
import {
  SPOKES,
  addLeadedGlass,
  drawRoundWindow,
  drawSmallPanes,
  drawTallWindow,
} from './leaded-glass.js';
import { arcSteps, onCircle } from './masonry.js';
import { addSaint } from './saint.js';

const PLASTER = paint('#c9ad7c');
const SIDE_PLASTER = paint('#b99a6c');
const WOOD = made('wood', '#4a3222');
const IRON = made('metal', '#2a2722');
const DEPTH = 24;
const UPPER_HALF = 4.7; // half the width of the upper storey
const SIDES = [-1, 1];
const FRONT = [0, 0, 1];
const FULL_TURN = Math.PI * 2;
const ROUND_WINDOW = 1.05; // its radius

function buildChurch(house) {
  const floor = house.stairs(house.half, 3, GREY_STONE);
  const upper = floor + 7.3; // where the upper storey begins
  const gable = upper + 4.6;
  const top = gable + 2.3;
  house.setHeights(top + 2);
  addEntrance(house, floor, upper);
  for (const side of SIDES) {
    addNicheAndWindow(house, side, floor, upper);
  }

  addRoundWindow(house, upper, gable);
  addUpperStorey(house, upper, gable);
  addScrolls(house, upper);
  addGable(house, gable, top);
  addBody(house, { eaves: floor + 9.4, ridge: gable + 1.5, upper });
  addChurchTower(house, floor, PLASTER, SIDE_PLASTER);
  for (const along of [-3.1, 3.1]) {
    house.lantern(along, floor + 3.3);
  }
}

// ---------- the lower storey

/** A tall door between flat columns, with a fan of glass over it and a small gable. */
function addEntrance(house, floor, upper) {
  const { half } = house;
  const spring = floor + 3.35;
  const opening = { across: [-1.05, 1.05], foot: floor, spring };
  house.archedWall('wall', [-4.5, 4.5], [floor, upper], 0, PLASTER, opening, 0.55, null);
  if (house.isDark) {
    house.door([-1.05, 1.05], [floor, floor + 3.3], -0.5, WOOD, 5);
  } else {
    addOpenDoor(house, [-1.05, 1.05], [floor, floor + 3.3], WOOD);
  }

  addLeadedGlass(house, [2.1, 1.05], [0, floor + 3.875, -0.45], (context) =>
    drawSmallPanes(context, 2.1, 1.05, 5),
  );
  house.box('trim', [-1.05, 1.05], [floor + 3.28, floor + 3.42], [-0.55, -0.36], WOOD);
  for (const angle of [0.6, 1.1, 1.57, 2.04, 2.54]) {
    const [along, up] = onCircle(0, spring, 1.02, angle);
    const bar = [
      [-0.03, floor + 3.4, -0.4],
      [0.03, floor + 3.4, -0.4],
      [along + 0.03, up, -0.4],
      [along - 0.03, up, -0.4],
    ];
    house.sheet('trim', bar, FRONT, made('metal', '#26241f'));
  }

  house.archFrame(opening, 0, 0.3, 0.13, PALE_STONE);
  for (const along of [-1.9, 1.9]) {
    house.pilaster(along, 0.42, [floor, floor + 4.75], 0, 0.22, PALE_STONE);
  }

  house.box('trim', [-2.3, 2.3], [floor + 4.75, floor + 5.05], [0, 0.3], STONE);
  house.cornice([-2.3, 2.3], floor + 5.05, 0.1, 0.26, PALE_STONE);
  addDoorGable(house, floor + 5.6);
  for (const along of [-7.45, -4.15, 4.15, 7.45]) {
    house.pilaster(along, 0.72, [floor, upper - 0.75], 0, 0.2, PALE_STONE);
  }

  house.box('trim', [-half, half], [upper - 0.75, upper - 0.35], [0, 0.16], STONE);
  house.cornice([-half, half], upper - 0.35, 0.1, 0.3, PALE_STONE);
}

function addDoorGable(house, foot) {
  const top = foot + 1.05;
  for (const side of SIDES) {
    const edge = side * 2.6;
    const front = [
      [edge, foot, 0.36],
      [0, top, 0.36],
      [0, top - 0.24, 0.36],
      [edge, foot, 0.36],
    ];
    house.sheet('trim', front, FRONT, PALE_STONE);
    const cover = [
      [edge, foot, 0],
      [edge, foot, 0.42],
      [0, top, 0.42],
      [0, top, 0],
    ];
    house.sheet('trim', cover, [side * 0.4, 1, 0], STONE);
  }

  const field = [
    [-2.5, foot, 0.12],
    [2.5, foot, 0.12],
    [0, top - 0.1, 0.12],
  ];
  house.triangle('wall', field, FRONT, shaded(PLASTER, 0.92));
}

/** On either side of the entrance: a saint in a niche, and a window over it. */
function addNicheAndWindow(house, side, floor, upper) {
  const middle = side * 5.8;
  const across = side < 0 ? [-house.half, -4.5] : [4.5, house.half];
  const between = floor + 3.85;
  const nicheFoot = floor + 1.3;
  const niche = {
    across: [middle - 0.44, middle + 0.44],
    foot: nicheFoot,
    spring: nicheFoot + 1.62,
  };
  const shadow = ['wall', shaded(PLASTER, 0.62)];
  house.archedWall('wall', across, [floor, between], 0, PLASTER, niche, 0.42, shadow);
  house.archFrame(niche, 0, 0.13, 0.06, PALE_STONE);
  const ledge = [middle - 0.66, middle + 0.66];
  house.box('trim', ledge, [nicheFoot - 0.18, nicheFoot], [-0.42, 0.16], PALE_STONE);
  addSaint(house, middle, nicheFoot, side);

  const radius = 0.47;
  const foot = floor + 4.3;
  const spring = floor + 5.45;
  const window = { across: [middle - radius, middle + radius], foot, spring };
  house.archedWall('wall', across, [between, upper], 0, PLASTER, window, 0.34, null);
  house.archFrame(window, 0, 0.16, 0.08, PALE_STONE);
  const sill = [middle - radius - 0.26, middle + radius + 0.26];
  house.box('trim', sill, [foot - 0.14, foot], [-0.34, 0.16], PALE_STONE);
  const keystone = [spring + radius - 0.03, spring + radius + 0.24];
  house.box('trim', [middle - 0.09, middle + 0.09], keystone, [0, 0.13], STONE);
  const height = spring + radius - foot;
  addLeadedGlass(house, [radius * 2, height], [middle, foot + height / 2, -0.27], (context) =>
    drawTallWindow(context, { height, radius, side, straight: spring - foot }),
  );
  for (const up of [0.36, 0.74, 1.12]) {
    const bar = [foot + up, foot + up + 0.022];
    house.box('trim', window.across, bar, [-0.25, -0.225], IRON, 'ftd');
  }
}

// ---------- the upper storey: narrower, with a round window, and a scroll on either side

function addRoundWindow(house, upper, gable) {
  const up = upper + 2.2;
  const radius = ROUND_WINDOW;
  // Where a line from the middle of the window meets the edge of the wall.
  const wallEdge = (angle) => {
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    const reach = Math.min(
      UPPER_HALF / Math.max(1e-6, Math.abs(x)),
      (y > 0 ? gable - up : up - upper) / Math.max(1e-6, Math.abs(y)),
    );
    return [x * reach, up + y * reach, 0];
  };

  for (const [from, to] of arcSteps(28, FULL_TURN)) {
    const on = (size, angle, out) => [...onCircle(0, up, size, angle), out];
    const rim = [on(radius, from, 0), on(radius, to, 0)];
    house.sheet('wall', [...rim, wallEdge(to), wallEdge(from)], FRONT, PLASTER);
    const inwards = [-Math.cos(from), -Math.sin(from), 0];
    const depth = [...rim, on(radius, to, -0.45), on(radius, from, -0.45)];
    house.sheet('trim', depth, inwards, shaded(PALE_STONE, 0.75));
    const outer = radius + 0.26;
    const frame = [
      on(radius, from, 0.1),
      on(radius, to, 0.1),
      on(outer, to, 0.1),
      on(outer, from, 0.1),
    ];
    house.sheet('trim', frame, FRONT, PALE_STONE);
    const edge = [on(outer, from, 0), on(outer, to, 0), on(outer, to, 0.1), on(outer, from, 0.1)];
    house.sheet('trim', edge, [Math.cos(from), Math.sin(from), 0], PALE_STONE);
  }

  addSpokes(house, up);
  addLeadedGlass(house, [radius * 2, radius * 2], [0, up, -0.4], drawRoundWindow);
}

/** A wheel of twelve slender stone spokes joined by small arches. */
function addSpokes(house, up) {
  const wide = FULL_TURN / SPOKES;
  for (let i = 0; i < SPOKES; i++) {
    const angle = (FULL_TURN * i) / SPOKES;
    addSpoke(house, up, [0.3, angle], [0.8, angle], 0.024);
    addSpoke(house, up, [0.76, angle], [0.82, angle], 0.042);
    for (const [from, to] of arcSteps(2, wide)) {
      addSpoke(house, up, [0.265, angle + from], [0.265, angle + to], 0.036);
    }

    // the arch to the next spoke
    const x = Math.cos(angle + wide / 2);
    const y = Math.sin(angle + wide / 2);
    const archPoint = (turn) => {
      const across = 0.8 * Math.sin(wide / 2) * Math.cos(turn);
      const outwards = 0.8 * Math.cos(wide / 2) + Math.sin(turn) * 0.19;
      const place = [x * outwards - y * across, y * outwards + x * across];
      return [Math.hypot(...place), Math.atan2(place[1], place[0])];
    };

    for (const [from, to] of arcSteps(8)) {
      addSpoke(house, up, archPoint(from), archPoint(to), 0.021);
    }
  }
}

/** A thin bar of stone between two points, given as [distance from the middle, angle]. */
function addSpoke(house, up, [radius0, angle0], [radius1, angle1], halfWidth) {
  const back = -0.36;
  const front = -0.2;
  const start = onCircle(0, up, radius0, angle0);
  const end = onCircle(0, up, radius1, angle1);
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const aside = [
    (-(end[1] - start[1]) / length) * halfWidth,
    ((end[0] - start[0]) / length) * halfWidth,
  ];
  const plus = ([a, b]) => [a + aside[0], b + aside[1]];
  const minus = ([a, b]) => [a - aside[0], b - aside[1]];
  const strip = (points, outs) => points.map((point, i) => [...point, outs[i]]);
  const face = strip(
    [plus(start), plus(end), minus(end), minus(start)],
    [front, front, front, front],
  );
  house.sheet('trim', face, FRONT, PALE_STONE);
  for (const [side, move] of [
    [1, plus],
    [-1, minus],
  ]) {
    const places = strip(
      [move(start), move(end), move(end), move(start)],
      [back, back, front, front],
    );
    const looks = [(side * aside[0]) / halfWidth, (side * aside[1]) / halfWidth, 0];
    house.sheet('trim', places, looks, shaded(PALE_STONE, 0.86));
  }
}

function addUpperStorey(house, upper, gable) {
  for (const along of [-UPPER_HALF + 0.4, -2.2, 2.2, UPPER_HALF - 0.4]) {
    house.pilaster(along, 0.56, [upper + 0.3, gable - 0.5], 0, 0.16, PALE_STONE);
  }

  const across = [-UPPER_HALF, UPPER_HALF];
  house.box('trim', across, [gable - 0.5, gable - 0.1], [0, 0.14], STONE);
  house.cornice(across, gable - 0.1, 0.08, 0.28, PALE_STONE);
}

/** The curved shoulders between the narrow storey and the wide one. */
function addScrolls(house, upper) {
  for (const side of SIDES) {
    const curve = (step) => {
      const angle = ((step / 10) * Math.PI) / 2;
      const reach = (house.half - UPPER_HALF - 0.2) * (1 - Math.cos(angle)) ** 0.8;
      return [side * (UPPER_HALF + reach), upper + 0.3 + 3.6 * (1 - Math.sin(angle))];
    };

    for (let step = 0; step < 10; step++) {
      const [along0, up0] = curve(step);
      const [along1, up1] = curve(step + 1);
      const strip = (out0, out1, drop) => [
        [along0, up0, out0],
        [along1, up1, out0],
        [along1, up1 - drop, out1],
        [along0, up0 - drop, out1],
      ];
      const wall = [
        [along0, upper, -0.02],
        [along1, upper, -0.02],
        [along1, up1, -0.02],
        [along0, up0, -0.02],
      ];
      house.sheet('wall', wall, FRONT, PLASTER);
      house.sheet('trim', strip(-0.5, 0.16, 0), [side * 0.6, 0.8, 0], PALE_STONE);
      house.sheet('trim', strip(0.16, 0.16, 0.2), FRONT, PALE_STONE);
    }
  }
}

function addGable(house, gable, top) {
  const eaves = gable + 0.5;
  const edge = UPPER_HALF + 0.3;
  house.face('wall', [-edge + 0.3, edge - 0.3], [gable, eaves], -0.02, PLASTER);
  const field = [
    [-edge + 0.3, eaves, -0.02],
    [edge - 0.3, eaves, -0.02],
    [0, top + 0.15, -0.02],
  ];
  house.triangle('wall', field, FRONT, PLASTER);
  for (const side of SIDES) {
    const front = [
      [side * edge, eaves, 0.3],
      [0, top + 0.3, 0.3],
      [0, top - 0.08, 0.3],
      [side * (edge - 0.9), eaves, 0.3],
    ];
    house.sheet('trim', front, FRONT, PALE_STONE);
    const cover = [
      [side * (edge + 0.05), eaves, -0.5],
      [side * (edge + 0.05), eaves, 0.36],
      [0, top + 0.34, 0.36],
      [0, top + 0.34, -0.5],
    ];
    house.sheet('trim', cover, [side * 0.45, 1, 0], STONE);
  }

  // the cross
  house.box('trim', [-0.2, 0.2], [top + 0.2, top + 0.65], [-0.25, 0.15], STONE);
  house.box('trim', [-0.035, 0.035], [top + 0.6, top + 2], [-0.09, -0.02], IRON);
  house.box('trim', [-0.36, 0.36], [top + 1.45, top + 1.52], [-0.09, -0.02], IRON);
}

/** The body of the church behind the front, under a tiled roof. */
function addBody(house, { eaves, ridge, upper }) {
  const { half } = house;
  for (const side of SIDES) {
    house.sideWall(side, [-0.6, eaves], DEPTH, SIDE_PLASTER);
    const edge = side * (half + 0.4);
    const slope = [
      [edge, eaves - 0.1, -0.4],
      [edge, eaves - 0.1, -DEPTH],
      [0, ridge, -DEPTH],
      [0, ridge, -0.4],
    ];
    const uv = [0, 0, DEPTH / 3.6, 2.4];
    house.sheet('roof', slope, [side * 0.5, 0.85, 0], ROOF_TILES, uv);
  }

  house.face('wall', [-half, half], [upper - 0.3, eaves], -0.6, SIDE_PLASTER);
  for (const [out, looks] of [
    [-0.6, 1],
    [-DEPTH, -1],
  ]) {
    const gable = [
      [-half, eaves, out],
      [half, eaves, out],
      [0, ridge, out],
    ];
    house.triangle('wall', gable, [0, 0, looks], SIDE_PLASTER);
  }
}

export { buildChurch };
