// A big plain palazzo: blocks of stone below, a portal between two columns, two rows of tall
// windows. The plaster has a past.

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
import { arcSteps, onCircle } from './masonry.js';
import { addWallPainting } from './wall-painting.js';
import { addWindowGable } from './window-gable.js';

const PLASTER = paint('#c2a273');
const BLOCKS = made('stone', '#ab9c80');
const IRON = made('metal', '#25241f');
const WOOD = made('wood', '#3a2a1e');
const SHUTTER = made('wood', '#5d5a45');
const DEPTH = 10;
const PORTAL = 2; // the opening in the middle
const HALF_PORTAL = 1.2; // of its width
const PORTAL_OUT = -0.55; // the door stands back in the wall
const COURSE = 0.52; // the height of a block
const BLOCK_LENGTH = 1.2;
const SIDES = [-1, 1];
const FRONT = [0, 0, 1];

function buildPalazzo(house) {
  const { half } = house;
  const floor = house.stairs(1.9, 2, GREY_STONE);
  const upper = floor + 5.7; // where the upper storeys begin
  const top = upper + 8.3;
  const across = [-half, half];
  const middles = [-0.8, -0.42, 0, 0.42, 0.8].map((part) => part * half);
  house.setHeights(top + 2);
  house.box('trim', across, [-0.6, floor], [-0.4, 0.16], shaded(GREY_STONE, 0.9), 'ftlr');
  const pavement = [-0.4, house.place.step + 0.02];
  house.box('trim', across, [-0.6, 0.07], pavement, shaded(GREY_STONE, 0.95), 'ftlr');
  addGroundFloor(house, middles, floor, upper);
  addPortal(house, floor + 3, floor);
  addBalcony(house, floor, upper);
  middles.forEach((middle, i) => {
    if (i !== PORTAL) {
      addLowerWindows(house, middle, floor, i);
    }
  });
  addJoints(house, middles, floor, upper);
  house.cornice(across, upper - 0.32, 0.02, 0.2, PALE_STONE);
  addUpperStoreys(house, middles, upper, top);
  addTop(house, top);
  addRoof(house, top);
  for (const along of [-2.75, 2.75]) {
    house.lantern(along, floor + 3.3);
  }

  addWallPainting(house, [-half + 0.85, half - 0.85], [upper + 0.35, top - 1]);
}

// ---------- the ground floor

function addGroundFloor(house, middles, floor, upper) {
  let left = -house.half;
  middles.forEach((middle, i) => {
    const right = i + 1 < middles.length ? (middle + middles[i + 1]) / 2 : house.half;
    const up = [floor, upper];
    if (i === PORTAL) {
      const opening = {
        across: [middle - HALF_PORTAL, middle + HALF_PORTAL],
        foot: floor,
        spring: floor + 3,
      };
      house.archedWall('trim', [left, right], up, 0, BLOCKS, opening, 0.6, null);
    } else {
      house.face('trim', [left, right], up, 0, BLOCKS);
    }

    left = right;
  });
}

/** The great door, with a fan of glass over it and wedges of stone round the arch. */
function addPortal(house, spring, floor) {
  const across = [-HALF_PORTAL, HALF_PORTAL];
  const out = PORTAL_OUT;
  house.door(across, [floor, spring], out, WOOD, 5);
  house.halfDisc('pane', { across, spring }, out, windowGlass(house.isDark, 0.7));
  house.box('trim', across, [spring - 0.05, spring + 0.09], [out, out + 0.13], WOOD);
  for (let i = 1; i < 8; i++) {
    const [along, up] = onCircle(0, spring, HALF_PORTAL, (Math.PI * i) / 8);
    const length = Math.hypot(along, up - spring);
    const a = (-(up - spring) / length) * 0.014;
    const b = (along / length) * 0.014;
    const bar = [
      [-a, spring - b, out + 0.05],
      [a, spring + b, out + 0.05],
      [along + a, up + b, out + 0.05],
      [along - a, up - b, out + 0.05],
    ];
    house.sheet('trim', bar, FRONT, IRON);
  }

  for (let i = 0; i < 9; i++) {
    const from = (Math.PI * i) / 9 + 0.02;
    const to = (Math.PI * (i + 1)) / 9 - 0.02;
    const on = (radius, angle) => [...onCircle(0, spring, radius, angle), i === 4 ? 0.2 : 0.1];
    const outer = HALF_PORTAL + 0.42;
    const wedge = [on(HALF_PORTAL, from), on(outer, from), on(outer, to), on(HALF_PORTAL, to)];
    house.sheet('trim', wedge, FRONT, shaded(BLOCKS, 0.96 + (0.08 * ((i * 5) % 3)) / 3));
  }
}

/** Two round columns carry a balcony over the door. */
function addBalcony(house, floor, upper) {
  for (const along of [-1.98, 1.98]) {
    addColumn(house, along, floor, upper - 1.02);
  }

  house.box('trim', [-2.45, 2.45], [upper - 0.76, upper - 0.42], [0, 0.84], PALE_STONE);
  house.box('trim', [-2.6, 2.6], [upper - 0.42, upper - 0.28], [0, 1], STONE);
  for (const [across, out] of [
    [
      [-2.5, 2.5],
      [0.86, 0.92],
    ],
    [
      [-2.5, -2.44],
      [0, 0.92],
    ],
    [
      [2.44, 2.5],
      [0, 0.92],
    ],
  ]) {
    house.box('trim', across, [upper + 0.62, upper + 0.67], out, IRON);
    house.box('trim', across, [upper - 0.2, upper - 0.16], out, IRON);
  }

  const height = [upper - 0.28, upper + 0.62];
  for (let along = -2.47; along < 2.5; along += 0.13) {
    house.posts([along], 0.011, height, [0.88, 0.9], IRON, 'flr');
  }

  for (const along of [-2.47, 2.47]) {
    for (let out = 0.1; out < 0.9; out += 0.13) {
      house.posts([along], 0.011, height, [out - 0.011, out + 0.011], IRON, 'flrb');
    }
  }
}

function addColumn(house, along, floor, top) {
  const out = 0.42;
  const foot = floor + 0.42;
  const around = (half) => [along - half, along + half];
  house.box('trim', around(0.36), [floor - 0.3, foot], [0.02, 0.8], PALE_STONE);
  for (const [from, to] of arcSteps(14, Math.PI * 2)) {
    const on = (angle, radius, up) =>
      house.at(along + Math.cos(angle) * radius, up, out + Math.sin(angle) * radius);
    const looks = [from, to, to, from].map((angle) =>
      house.dir(Math.cos(angle), 0, Math.sin(angle)),
    );
    const thin = 0.25 - 0.035;
    const corners = [
      on(from, 0.25, foot),
      on(to, 0.25, foot),
      on(to, thin, top),
      on(from, thin, top),
    ];
    house.quad('trim', corners, looks, PALE_STONE);
  }

  house.box('trim', around(0.31), [top, top + 0.14], [0.1, 0.74], PALE_STONE);
  house.box('trim', around(0.36), [top + 0.14, top + 0.26], [0.02, 0.8], PALE_STONE);
}

/** A barred window, and a small square one above it. */
function addLowerWindows(house, middle, floor, number) {
  const isLit = house.isDark && number === 3;
  addLowerWindow(house, middle, [floor + 1.2, floor + 3], 0.56, windowGlass(false, 0.5));
  addLowerWindow(house, middle, [floor + 4, floor + 4.85], 0.5, windowGlass(isLit, 0.62));
  for (let along = middle - 0.42; along < middle + 0.5; along += 0.14) {
    house.posts([along], 0.013, [floor + 1.2, floor + 3], [0.12, 0.146], IRON, 'flr');
  }

  const bars = [floor + 1.5, floor + 2.1, floor + 2.7];
  house.bars([middle - 0.56, middle + 0.56], bars, 0.035, [0.11, 0.15], IRON, 'ftd');
}

function addLowerWindow(house, middle, up, half, glass) {
  const [foot, top] = up;
  const across = [middle - half, middle + half];
  const [left, right] = across;
  house.face('pane', across, up, 0.008, glass);
  house.posts([left + 0.04, middle, right - 0.04], 0.03, up, [0.008, 0.04], WOOD, 'flr');
  const sides = [foot - 0.1, top + 0.17];
  house.box('trim', [left - 0.17, left], sides, [0, 0.11], PALE_STONE);
  house.box('trim', [right, right + 0.17], sides, [0, 0.11], PALE_STONE);
  house.box('trim', [left - 0.17, right + 0.17], [top, top + 0.17], [0, 0.13], PALE_STONE);
  house.box('trim', [left - 0.25, right + 0.25], [foot - 0.17, foot], [0, 0.19], PALE_STONE);
}

/** The dark lines between the blocks, which stop at the openings. */
function addJoints(house, middles, floor, upper) {
  const { half } = house;
  const addLine = (across, up) =>
    house.box('trim', across, [up, up + 0.03], [0, 0.004], shaded(BLOCKS, 0.48), 'f');
  for (let row = 0, up = floor + COURSE; up < upper - 0.45; up += COURSE, row++) {
    const gaps = middles
      .map((middle, i) => gapAt(up - floor, middle, i === PORTAL))
      .filter(([, , from, to]) => up > floor + from && up < floor + to);
    let left = -half;
    for (const [from, to] of gaps) {
      addLine([left, from], up);
      left = to;
    }

    addLine([left, half], up);
    const first = -half + (row % 2 ? BLOCK_LENGTH / 2 : BLOCK_LENGTH);
    for (let along = first; along < half; along += BLOCK_LENGTH) {
      if (!gaps.some(([from, to]) => along > from - 0.05 && along < to + 0.05)) {
        const height = [up + 0.03, Math.min(upper - 0.4, up + COURSE)];
        house.posts([along], 0.013, height, [0, 0.004], shaded(BLOCKS, 0.55), 'f');
      }
    }
  }
}

/** Where the joints leave room: [left, right, from which height, to which height]. */
function gapAt(height, middle, isPortal) {
  if (isPortal) {
    return [-HALF_PORTAL - 0.44, HALF_PORTAL + 0.44, 0, 3 + HALF_PORTAL + 0.45];
  }

  return height < 3.4
    ? [middle - 0.82, middle + 0.82, 0.9, 3.2]
    : [middle - 0.76, middle + 0.76, 3.75, 5.05];
}

// ---------- the two upper storeys

function addUpperStoreys(house, middles, upper, top) {
  const { half } = house;
  house.face('wall', [-half, half], [upper, top], 0, PLASTER);
  middles.forEach((middle, i) => {
    const up = [upper + 0.75, upper + 0.75 + 2.45];
    const across = addUpperWindow(house, middle, up, (i * 3) % 5, i === 1);
    addWindowGable(house, middle, across, up[1] + 0.22, { height: 0.42, half: 0.88 });
  });
  middles.forEach((middle, i) => {
    const up = [upper + 4.75, upper + 4.75 + 2.05];
    const [left, right] = addUpperWindow(house, middle, up, (i * 3 + 2) % 5, i === 0);
    const cover = [up[1] + 0.18, up[1] + 0.27];
    house.box('trim', [left - 0.27, right + 0.27], cover, [0, 0.22], PALE_STONE);
  });

  // a thin string of stone between the storeys, and blocks up both corners
  house.box('trim', [-half, half], [upper + 4.12, upper + 4.24], [0, 0.08], PALE_STONE);
  for (const side of SIDES) {
    for (let up = upper + 0.1, i = 0; up < top - 1; up += 0.5, i++) {
      const length = i % 2 ? 0.5 : 0.8;
      const across = side > 0 ? [half - length, half] : [-half, -half + length];
      const color = shaded(BLOCKS, 1.03 - 0.05 * (i % 3));
      house.box('trim', across, [up, up + 0.46], [0, 0.07], color, 'ftdlr');
    }
  }
}

/** "habit" (0 to 4) says how the people there leave their window. Gives its left and right. */
function addUpperWindow(house, middle, up, habit, isLamp) {
  const [foot, top] = up;
  const across = [middle - 0.56, middle + 0.56];
  const [left, right] = across;
  const sides = [foot - 0.02, top + 0.15];
  house.box('trim', [left - 0.17, left], sides, [0, 0.1], PALE_STONE);
  house.box('trim', [right, right + 0.17], sides, [0, 0.1], PALE_STONE);
  house.box('trim', [left - 0.17, right + 0.17], [top, top + 0.18], [0, 0.12], PALE_STONE);
  house.box('trim', [left - 0.27, right + 0.27], [foot - 0.19, foot - 0.02], [0, 0.2], PALE_STONE);
  if (habit === 2 || habit === 4) {
    addClosedShutters(house, middle, across, up);
    return across;
  }

  const height = top - foot;
  house.face('pane', across, up, 0.014, windowGlass(house.isDark && isLamp, 0.6));
  const posts = [left + 0.04, middle, right - 0.04];
  house.posts(posts, 0.035, up, [0.014, 0.06], PALE_STONE, 'flr');
  const bars = [foot, foot + height * 0.36, foot + height * 0.7, top - 0.06];
  house.bars(across, bars, 0.05, [0.014, 0.055], PALE_STONE, 'ftd');
  return across;
}

function addClosedShutters(house, middle, across, up) {
  const [foot, top] = up;
  house.face('trim', across, up, 0.02, shaded(SHUTTER, 0.7));
  for (const [left, right] of [
    [across[0] + 0.02, middle - 0.012],
    [middle + 0.012, across[1] - 0.02],
  ]) {
    house.box('trim', [left, left + 0.07], up, [0.02, 0.07], SHUTTER, 'flr');
    house.box('trim', [right - 0.07, right], up, [0.02, 0.07], SHUTTER, 'flr');
    for (let slat = foot + 0.06; slat < top - 0.05; slat += 0.085) {
      const inside = [left + 0.07, right - 0.07];
      house.box('trim', inside, [slat, slat + 0.055], [0.02, 0.05], SHUTTER, 'ftd');
    }
  }
}

// ---------- the top

/** Small brackets, a heavy cornice, a low wall and an obelisk on either corner. */
function addTop(house, top) {
  const { half } = house;
  const across = [-half, half];
  house.box('trim', across, [top - 0.95, top - 0.5], [0, 0.1], PALE_STONE);
  for (let along = -half + 0.3; along < half; along += 0.62) {
    house.posts([along], 0.09, [top - 0.5, top - 0.24], [0.02, 0.42], STONE, 'fdlr');
  }

  house.cornice(across, top - 0.24, 0.16, 0.46, PALE_STONE);
  house.box('trim', across, [top + 0.1, top + 1.15], [-0.5, -0.06], STONE, 'fbt');
  for (const side of SIDES) {
    addObelisk(house, side * (half - 0.55), top);
  }
}

function addObelisk(house, along, top) {
  const out = -0.4;
  const foot = top + 1.75;
  const neck = foot + 1.35;
  const block = [along - 0.5, along + 0.5];
  house.box('trim', block, [top + 0.1, foot], [out - 0.5, out + 0.5], STONE);
  for (const [looks, from, to] of [
    [
      [0, 0, 1],
      [-1, 1],
      [1, 1],
    ],
    [
      [0, 0, -1],
      [1, -1],
      [-1, -1],
    ],
    [
      [1, 0, 0],
      [1, 1],
      [1, -1],
    ],
    [
      [-1, 0, 0],
      [-1, -1],
      [-1, 1],
    ],
  ]) {
    const corner = ([a, b], half, up) => [along + a * half, up, out + b * half];
    const start = corner(from, 0.17, neck);
    const end = corner(to, 0.17, neck);
    const side = [corner(from, 0.4, foot), corner(to, 0.4, foot), end, start];
    house.sheet('trim', side, looks, PALE_STONE);
    house.triangle('trim', [start, end, [along, neck + 0.22, out]], looks, PALE_STONE);
  }
}

function addRoof(house, top) {
  house.roofAlong(top + 0.6, top + 2.6, [-0.6, -DEPTH], ROOF_TILES, [0, 0, 4, 2]);
  house.backWall([2, top + 0.6], DEPTH, PLASTER);
  for (const side of SIDES) {
    house.sideWall(side, [-0.6, top + 0.6], DEPTH, PLASTER);
    house.sideGable(side, top + 0.5, top + 2.6, [-0.4, -DEPTH], PLASTER);
  }
}

export { buildPalazzo };
