// A small station of the state railways: a plain house with a clock, a platform behind an iron
// fence, and one track along a wall that goes into the hill on both sides. The train is in
// railcar.js, and what it does in js/traffic/railway.js.

import { PLAN } from '../../town/station-plan.js';
import {
  GREY_STONE,
  LAMPLIGHT,
  LAMP_OFF,
  PALE_STONE,
  ROOF_TILES,
  STONE,
  made,
  paint,
  shaded,
  windowGlass,
} from '../colors.js';
import { ARCH_STEPS, arcSteps, onCircle } from './masonry.js';
import { addStationHouse } from './station-house.js';
import { addStationSign } from './station-signs.js';

const ROUGH_STONE = made('stone', '#8f8570');
const IRON = made('metal', '#2c332e');
const ROOF_IRON = made('metal', '#39453d');
const WOOD = made('wood', '#4a3423');
const GREEN = made('metal', '#4c5a4b');
const GRASS = paint('#767550');
const DARKNESS = paint('#070605');
const SLEEPERS = ['#3f342a', '#4a3d30', '#372e26'];
const SIDES = [-1, 1];
const {
  edge: EDGE,
  end: END,
  platformHeight: PLATFORM,
  railHeight: RAILS,
  track: TRACK,
  wall: WALL,
} = PLAN;
// The glass roof on the platform.
const ROOF = { left: -8.1, right: 1.6, middle: -4.7, up: 3.7 };
// The houses beyond the wall: [left, right, height, out, color].
const BACK_HOUSES = [
  [-41, -33, 10.4, -20.6, '#c7a77c'],
  [-33, -25, 8.4, -21, '#b77f55'],
  [-25, -16.5, 11.2, -20.4, '#c49a6b'],
  [-16.5, -8, 8.8, -21.2, '#c08d74'],
  [-3.5, 4.5, 10.2, -20.8, '#cbb084'],
  [4.5, 13, 12.3, -20.3, '#b98a62'],
  [13, 21.5, 9, -21, '#c9a176'],
  [26, 34, 11, -20.6, '#bd8f6c'],
  [34, 42, 9.2, -21, '#cbb084'],
];

const around = (middle, half) => [middle - half, middle + half];
const lampColor = (house) => paint(house.isDark ? LAMPLIGHT : LAMP_OFF);

function buildStation(house) {
  house.setHeights(9);
  addTrack(house);
  addWallBehind(house);
  for (const side of SIDES) {
    addTunnel(house, side);
  }

  addFence(house);
  addStationHouse(house);
  addPlatformRoof(house);
  addPlatformThings(house);
  for (const row of BACK_HOUSES) {
    addBackHouse(house, row);
  }
}

// ---------- the track, the wall and the hill

/** Two rails on sleepers in a bed of broken stone. */
function addTrack(house) {
  const across = [-END - 1, END + 1];
  const bed = made('stone', '#6b6152');
  house.box('trim', across, [-1.4, RAILS - 0.17], [WALL, EDGE + 0.05], bed, 't');
  const rim = around(EDGE, 0.02);
  house.box('trim', across, [-1.4, PLATFORM - 0.17], rim, shaded(ROUGH_STONE, 0.8), 'bf');
  for (let along = -END; along < END; along += 0.62) {
    const color = made('wood', SLEEPERS[Math.round(Math.abs(along * 7)) % 3]);
    house.posts([along], 0.12, [RAILS - 0.2, RAILS - 0.13], around(TRACK, 1.25), color, 'tlrf');
  }

  const rust = made('metal', '#5b4232');
  const steel = made('metal', '#8d8a84');
  for (const side of [-0.75, 0.75]) {
    const rail = TRACK + side;
    house.box('trim', across, [RAILS - 0.14, RAILS - 0.02], around(rail, 0.05), rust, 'fbt');
    house.box('trim', across, [RAILS - 0.03, RAILS], around(rail, 0.033), steel, 'fbt');
  }
}

/** The wall behind the track, with piers, a worn coping, and the grass of the hill above it. */
function addWallBehind(house) {
  const top = 3.4;
  const across = [-END, END];
  house.face('trim', across, [-1.2, top], WALL, ROUGH_STONE);
  const pier = shaded(ROUGH_STONE, 1.06);
  for (let along = -END + 1.8; along < END; along += 5.1) {
    house.posts([along], 0.32, [-1.2, top - 0.1], [WALL, WALL + 0.16], pier, 'flr');
  }

  house.box('trim', across, [top, top + 0.2], [WALL - 0.35, WALL + 0.2], STONE);
  for (let up = -0.1; up < top - 0.3; up += 0.47) {
    house.bars(across, [up], 0.025, [WALL, WALL + 0.004], shaded(ROUGH_STONE, 0.6), 'f');
  }

  const hill = [
    [-END - 8, top + 0.12, WALL - 0.3],
    [END + 8, top + 0.12, WALL - 0.3],
    [END + 8, top + 1.6, WALL - 9],
    [-END - 8, top + 1.6, WALL - 9],
  ];
  house.sheet('trim', hill, [0, 1, 0.2], GRASS);
}

/** Where the track goes into the hill: a stone front with a round arch, and darkness behind it. */
function addTunnel(house, side) {
  const along = side * END;
  const deep = along + side * 34;
  const radius = 2.35;
  const spring = 2.5;
  const top = 6.2;
  const looks = [-side, 0, 0];
  const addPart = (from, to, bottom) => {
    const part = house.upright([along, from], [along, to], bottom, top);
    house.sheet('trim', part, looks, ROUGH_STONE);
  };

  addPart(TRACK + radius, 0.4, -1.2);
  addPart(WALL - 0.4, TRACK - radius, -1.2);
  arcSteps(ARCH_STEPS).forEach(([from, to], i) => {
    const on = (at, size, angle) => {
      const [out, up] = onCircle(TRACK, spring, size, angle);
      return [at, up, out];
    };

    const start = on(along, radius, from);
    const end = on(along, radius, to);
    const above = [start, end, [along, top, end[2]], [along, top, start[2]]];
    house.sheet('trim', above, looks, ROUGH_STONE);
    const front = along - side * 0.07;
    const wedge = [
      on(front, radius, from),
      on(front, radius, to),
      on(front, radius + 0.5, to),
      on(front, radius + 0.5, from),
    ];
    house.sheet('trim', wedge, looks, shaded(STONE, 0.9 + 0.16 * (i % 2)));
    const middle = (Math.PI * (i + 0.5)) / ARCH_STEPS;
    const vault = [start, end, on(deep, radius, to), on(deep, radius, from)];
    house.sheet('glow', vault, [0, -Math.sin(middle), -Math.cos(middle)], DARKNESS);
  });
  for (const edge of [-radius, radius]) {
    const out = TRACK + edge;
    const wall = [
      [along, -1.2, out],
      [along, spring, out],
      [deep, spring, out],
      [deep, -1.2, out],
    ];
    house.sheet('glow', wall, [0, 0, -Math.sign(edge)], DARKNESS);
  }

  const back = along + side * 30;
  const end = house.upright([back, TRACK - radius - 1], [back, TRACK + radius + 1], -1.2, 6);
  house.sheet('glow', end, looks, DARKNESS);
  const front = along - side * 0.18;
  const coping = [Math.min(along, front), Math.max(along, front)];
  house.box('trim', coping, [top, top + 0.24], [WALL - 0.6, 0.4], STONE);
  const hill = [
    [along, top + 0.2, WALL - 0.6],
    [along, top + 0.2, 0.4],
    [along + side * 9, top + 1.4, 0.4],
    [along + side * 9, top + 1.4, WALL - 0.6],
  ];
  house.sheet('trim', hill, [0, 1, 0], GRASS);
}

/** Along the square, beside the house: a low wall, and iron bars between stone posts. */
function addFence(house) {
  const left = -7.8;
  const right = house.half;
  const across = [left, right];
  house.box('trim', across, [-0.6, 0.5], [-0.2, 0.06], ROUGH_STONE, 'fbt');
  house.box('trim', across, [0.5, 0.58], [-0.24, 0.1], STONE);
  house.bars(across, [0.72, 1.52], 0.035, [-0.09, -0.05], IRON);
  for (let along = left + 0.06; along < right; along += 0.125) {
    house.posts([along], 0.009, [0.58, 1.62], [-0.079, -0.061], IRON, 'flrb');
  }

  const post = shaded(STONE, 0.94);
  for (let along = left; along <= right + 0.01; along += (right - left) / 6) {
    house.posts([along], 0.21, [-0.6, 1.72], [-0.28, 0.14], post, 'flrb');
    house.posts([along], 0.27, [1.72, 1.82], [-0.34, 0.2], STONE);
  }
}

// ---------- on the platform

/** A glass and iron roof on two rows of brackets. */
function addPlatformRoof(house) {
  for (let along = ROOF.left + 1.4; along < ROOF.right; along += 3.45) {
    addRoofColumn(house, along);
  }

  for (const side of SIDES) {
    addRoofSlope(house, side);
  }
}

function addRoofColumn(house, along) {
  const { middle, up } = ROOF;
  for (const [from, to] of arcSteps(8, Math.PI * 2)) {
    const on = (angle, height) =>
      house.at(along + Math.cos(angle) * 0.085, height, middle + Math.sin(angle) * 0.085);
    const corners = [on(from, PLATFORM), on(to, PLATFORM), on(to, up + 0.1), on(from, up + 0.1)];
    const looks = [from, to, to, from].map((angle) =>
      house.dir(Math.cos(angle), 0, Math.sin(angle)),
    );
    house.quad('trim', corners, looks, ROOF_IRON);
  }

  house.posts([along], 0.17, [PLATFORM, PLATFORM + 0.32], around(middle, 0.17), ROOF_IRON);
  house.posts([along], 0.13, [up - 0.95, up - 0.85], around(middle, 0.13), ROOF_IRON);
  for (const side of SIDES) {
    addRoofBracket(house, along, side);
  }
}

/** A quarter circle of iron from the column out to the edge, and the straight beam over it. */
function addRoofBracket(house, along, side) {
  const { middle, up } = ROOF;
  const bend = (step) => {
    const angle = ((step / 8) * Math.PI) / 2;
    return [middle + side * (2.1 - 2.1 * Math.cos(angle)), up - 0.9 + Math.sin(angle) * 0.92];
  };

  for (let i = 0; i < 8; i++) {
    const [out0, up0] = bend(i);
    const [out1, up1] = bend(i + 1);
    const height = [Math.min(up0, up1) - 0.03, Math.max(up0, up1) + 0.03];
    const out = [Math.min(out0, out1) - 0.02, Math.max(out0, out1) + 0.02];
    house.posts([along], 0.025, height, out, ROOF_IRON, 'lrd');
  }

  const beam = [
    [along - 0.03, up, middle],
    [along + 0.03, up, middle],
    [along + 0.03, up + 0.34, middle + side * 2.6],
    [along - 0.03, up + 0.34, middle + side * 2.6],
  ];
  house.sheet('trim', beam, [0, -1, 0], ROOF_IRON);
}

/** One half of the roof, which rises towards its edge, with a row of iron teeth there. */
function addRoofSlope(house, side) {
  const { left, middle, right, up } = ROOF;
  const edge = middle + side * 2.7;
  const glass = paint(house.isDark ? '#3b3f3a' : '#8d9a90');
  const addSheet = (from, to, lift, looks, color) => {
    const sheet = [
      [from, up + lift, middle],
      [to, up + lift, middle],
      [to, up + 0.34 + lift, edge],
      [from, up + 0.34 + lift, edge],
    ];
    house.sheet('trim', sheet, [0, looks, 0], color);
  };

  addSheet(left, right, 0.11, 1, glass);
  addSheet(left, right, 0.06, -1, shaded(glass, 0.8));
  for (let along = left; along <= right + 0.01; along += (right - left) / 14) {
    addSheet(along - 0.02, along + 0.02, 0.05, -1, ROOF_IRON);
  }

  const rim = [Math.min(edge, edge + side * 0.05), Math.max(edge, edge + side * 0.05)];
  house.box('trim', [left, right], [up + 0.36, up + 0.5], rim, ROOF_IRON);
  for (const looks of [1, -1]) {
    for (let along = left; along < right - 0.05; along += 0.2) {
      const tooth = [
        [along, up + 0.37, edge + side * 0.02],
        [along + 0.2, up + 0.37, edge + side * 0.02],
        [along + 0.1, up + 0.2, edge + side * 0.02],
      ];
      house.triangle('trim', tooth, [0, 0, looks], ROOF_IRON);
    }
  }
}

function addPlatformThings(house) {
  for (const along of [4.6, 20.4]) {
    addPlatformBench(house, along);
  }

  for (const along of [9.2, 17.6]) {
    addPlatformLamp(house, along);
  }

  // the lamp under the roof
  if (house.isDark) {
    house.addLight([-3.3, 3.2, -4.7], [-3.3, 3.2, -4.7]);
  }

  house.box('glow', [-3.42, -3.18], [3.28, 3.5], [-4.42, -4.18], lampColor(house));
  addPlatformName(house, 13.4);
}

function addPlatformBench(house, along) {
  const out = -2.1;
  const seat = PLATFORM + 0.45;
  for (const leg of around(along, 0.75)) {
    house.posts([leg], 0.03, [PLATFORM, seat], around(out, 0.2), IRON);
    house.posts([leg], 0.03, [seat, PLATFORM + 0.95], [out + 0.16, out + 0.21], IRON);
  }

  const across = around(along, 0.95);
  for (const slat of [-0.15, 0, 0.15]) {
    house.box('trim', across, [seat, PLATFORM + 0.485], around(out + slat, 0.06), WOOD);
  }

  const back = [PLATFORM + 0.62, PLATFORM + 0.8];
  house.bars(across, back, 0.12, [out + 0.14, out + 0.165], WOOD);
}

function addPlatformLamp(house, along) {
  const out = -1.1;
  const box = (half, up, outs, color, material = 'trim') =>
    house.box(material, around(along, half), up, outs, color);
  box(0.045, [PLATFORM, 3.9], around(out, 0.045), IRON);
  box(0.13, [PLATFORM, PLATFORM + 0.5], around(out, 0.13), IRON);
  box(0.02, [3.75, 3.8], [out - 0.9, out], IRON);
  box(0.16, [3.66, 3.75], [out - 1.06, out - 0.74], GREEN);
  box(0.08, [3.5, 3.66], [out - 0.98, out - 0.82], lampColor(house), 'glow');
  if (house.isDark) {
    house.addLight([along, 3.5, out - 0.9], [along, 3.5, WALL + 0.05]);
  }
}

/** The name in white on blue, to be read from both sides. */
function addPlatformName(house, along) {
  const out = -1.7;
  house.posts([along - 1.15, along + 1.15], 0.04, [PLATFORM, 2.75], around(out, 0.04), IRON);
  for (const side of [1, -1]) {
    const place = [along, 2.42, out + side * 0.03];
    const look = { back: '#24406b', ink: '#eee6d2', isTurned: side < 0 };
    addStationSign(house, 'PORTA VECCHIA', [2.6, 0.5], place, look);
  }

  house.box('trim', around(along, 1.32), [2.15, 2.69], around(out, 0.025), IRON, 'tdlr');
}

// ---------- houses beyond the wall, seen from behind, with a gap or two for trees

function addBackHouse(house, [left, right, height, out, tone]) {
  const depth = 8;
  const plaster = paint(tone);
  const ridge = height + 1.5;
  const middle = out - depth / 2;
  house.face('wall', [left, right], [2, height], out, plaster);
  for (const [along, looks] of [
    [left, -1],
    [right, 1],
  ]) {
    const side = house.upright([along, out], [along, out - depth], 2, height);
    house.sheet('wall', side, [looks, 0, 0], plaster);
    const gable = [
      [along, height, out],
      [along, height, out - depth],
      [along, ridge, middle],
    ];
    house.triangle('wall', gable, [looks, 0, 0], plaster);
  }

  for (const [eaves, slope] of [
    [out + 0.55, 0.4],
    [out - depth - 0.55, -0.4],
  ]) {
    const roof = [
      [left - 0.12, height - 0.2, eaves],
      [right + 0.12, height - 0.2, eaves],
      [right + 0.12, ridge + 0.06, middle],
      [left - 0.12, ridge + 0.06, middle],
    ];
    house.sheet('roof', roof, [0, 0.9, slope], ROOF_TILES, [0, 0, 3, 1.4]);
  }

  const gutter = [left - 0.12, right + 0.12];
  house.box('trim', gutter, [height - 0.32, height - 0.16], [out, out + 0.56], WOOD);
  const x = left + 1.6 + ((height * 7) % 3);
  const chimney = [ridge - 1.1, ridge + 0.9];
  const brick = shaded(plaster, 0.85);
  house.box('wall', [x, x + 0.7], chimney, [middle + 0.7, middle + 1.4], brick, 'fbtlr');
  const cap = [ridge + 0.9, ridge + 0.98];
  house.box('trim', [x - 0.07, x + 0.77], cap, [middle + 0.63, middle + 1.47], GREY_STONE);
  addBackWindows(house, [left, right], height, out);
}

function addBackWindows(house, [left, right], height, out) {
  const count = Math.floor((right - left) / 2.5);
  for (let foot = height - 2.3; foot > 3.6; foot -= 2.9) {
    for (let i = 0; i < count; i++) {
      const along = left + ((right - left) * (i + 0.5)) / count;
      const chance = (Math.abs(Math.sin(along * 12.9 + foot * 7)) * 9) % 1;
      const across = around(along, 0.45);
      const up = [foot, foot + 1.4];
      house.box('trim', around(along, 0.55), [foot - 0.1, foot], [out, out + 0.12], PALE_STONE);
      if (chance < 0.45) {
        house.face('trim', across, up, out + 0.03, shaded(GREEN, 0.85));
        for (let slat = foot + 0.08; slat < foot + 1.35; slat += 0.12) {
          house.bars(around(along, 0.42), [slat], 0.05, [out + 0.03, out + 0.05], GREEN, 'ft');
        }
      } else {
        const glass = windowGlass(house.isDark && chance > 0.8, 0.6);
        house.face('pane', across, up, out + 0.02, glass);
        const posts = [along - 0.42, along, along + 0.42];
        house.posts(posts, 0.03, up, [out + 0.02, out + 0.05], PALE_STONE, 'flr');
      }
    }
  }
}

export { buildStation };
