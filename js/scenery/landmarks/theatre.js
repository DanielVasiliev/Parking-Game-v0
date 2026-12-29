// A small theatre: three glazed doors with the lights on behind them, a glass roof over the way in,
// and five tall windows between flat columns.

import { GREY_STONE, PALE_STONE, ROOF_TILES, made, paint, shaded, windowGlass } from '../colors.js';
import { onCircle } from './masonry.js';

const PLASTER = paint('#b98a63');
const BASE = made('stone', '#b7a88a');
const WOOD = made('wood', '#4e2f22');
const IRON = made('metal', '#2b2f2c');
const DEPTH = 14;
const DOORS = [-4.4, 0, 4.4];
const HALF_DOOR = 1.15;
const DOOR_OUT = -0.44; // the doors stand back in the wall
const WINDOWS = [-6.9, -3.45, 0, 3.45, 6.9];
const COURSE = 0.62; // the height of a row of stones
const SIDES = [-1, 1];
const FRONT = [0, 0, 1];

function buildTheatre(house) {
  const floor = house.stairs(house.half, 2, GREY_STONE);
  const upper = floor + 4.7; // where the main storey begins
  const top = upper + 6.3;
  house.setHeights(top + 2);
  addGroundFloor(house, floor, upper);
  addPosters(house, floor);
  addGlassRoof(house, upper - 0.72);
  addMainStorey(house, upper, top);
  addTop(house, top);
  addNameOfTheatre(house, top);
  for (const along of [-2.2, 2.2]) {
    house.lantern(along, floor + 3);
  }

  if (house.isDark) {
    for (const along of DOORS) {
      house.addLight([along, floor + 2.6, 0.9], [along, floor + 2.6, 0], { shop: true });
    }
  }
}

// ---------- the ground floor

function addGroundFloor(house, floor, upper) {
  const { half } = house;
  const spring = floor + 2.6;
  let left = -half;
  for (const middle of DOORS) {
    const right = middle + 2.2;
    const opening = { across: [middle - HALF_DOOR, middle + HALF_DOOR], foot: floor, spring };
    house.archedWall('trim', [left, right], [floor, upper], 0, BASE, opening, 0.5, null);
    house.archFrame(opening, 0, 0.22, 0.08, PALE_STONE);
    addGlazedDoor(house, middle, opening);
    left = right;
  }

  house.face('trim', [left, half], [floor, upper], 0, BASE);
  const edges = DOORS.flatMap((along) => [along - HALF_DOOR - 0.24, along + HALF_DOOR + 0.24]);
  const walls = [-half, ...edges, half];
  for (let up = floor + COURSE; up < upper - 0.5; up += COURSE) {
    for (let i = 0; i < walls.length && up < spring; i += 2) {
      const across = [walls[i], walls[i + 1]];
      house.box('trim', across, [up, up + 0.03], [0, 0.004], shaded(BASE, 0.55), 'f');
    }
  }

  house.cornice([-half, half], upper - 0.3, 0.05, 0.22, PALE_STONE);
}

function addGlazedDoor(house, middle, opening) {
  const { across, foot, spring } = opening;
  const [left, right] = across;
  const out = DOOR_OUT;
  const glass = windowGlass(true, 0.3);
  house.halfDisc('pane', opening, out, glass);
  house.face('pane', across, [foot + 0.85, spring], out, glass);
  const posts = [left + 0.05, middle - 0.06, middle + 0.06, right - 0.05];
  house.posts(posts, 0.05, [foot, spring], [out, out + 0.09], WOOD);
  house.box('trim', across, [foot, foot + 0.85], [out, out + 0.05], WOOD);
  house.bars(across, [foot + 0.8, spring - 0.08], 0.1, [out, out + 0.08], WOOD);
  const handles = [middle - 0.17, middle + 0.17];
  const brass = made('metal', '#b08d4a');
  house.posts(handles, 0.02, [foot + 1.05, foot + 1.75], [out + 0.09, out + 0.14], brass);
  for (let i = 1; i < 6; i++) {
    const [along, up] = onCircle(middle, spring, HALF_DOOR - 0.03, (Math.PI * i) / 6);
    const bar = [
      [middle - 0.02, spring, out + 0.05],
      [middle + 0.02, spring, out + 0.05],
      [along + 0.02, up, out + 0.05],
      [along - 0.02, up, out + 0.05],
    ];
    house.sheet('trim', bar, FRONT, WOOD);
  }
}

function addPosters(house, floor) {
  for (const [along, color] of [
    [-7.6, '#d9c79a'],
    [-6.5, '#a8584a'],
    [6.5, '#7f9293'],
    [7.6, '#cdbb8c'],
  ]) {
    const frame = [along - 0.46, along + 0.46];
    house.box('trim', frame, [floor + 0.95, floor + 2.45], [0, 0.05], WOOD);
    const paper = [along - 0.4, along + 0.4];
    house.face('trim', paper, [floor + 1.01, floor + 2.39], 0.055, made('paper', color));
  }
}

/** A glass roof on iron brackets over the doors. "up" is the height of its outer edge. */
function addGlassRoof(house, up) {
  const reach = 2.1;
  const atWall = up + 0.42;
  for (let along = -6; along <= 6.01; along += 1.5) {
    const rib = [
      [along - 0.025, atWall, 0],
      [along + 0.025, atWall, 0],
      [along + 0.025, up, reach],
      [along - 0.025, up, reach],
    ];
    house.sheet('trim', rib, [0, 1, 0], IRON);
    house.posts([along], 0.03, [up - 0.03, up + 0.03], [reach - 1.9, reach], IRON);
  }

  house.box('trim', [-6.05, 6.05], [up - 0.13, up + 0.09], [reach - 0.04, reach + 0.03], IRON);
  const glass = (lift) => [
    [-6, atWall - 0.02 + lift, 0.02],
    [6, atWall - 0.02 + lift, 0.02],
    [6, up + lift, reach],
    [-6, up + lift, reach],
  ];
  house.sheet('trim', glass(0.02), [0, 1, 0.2], paint('#8fa09a'));
  house.sheet('trim', glass(0), [0, -1, 0], paint(house.isDark ? '#e8c890' : '#7c8a84'));
  for (const side of SIDES) {
    const bracket = [
      [side * 6, atWall, 0],
      [side * 6, up, reach],
      [side * 6, up - 0.1, reach],
      [side * 6, up - 0.9, 0],
    ];
    house.sheet('trim', bracket, [side, 0, 0], IRON);
  }
}

// ---------- the main storey

function addMainStorey(house, upper, top) {
  const { half } = house;
  const foot = upper + 0.95;
  const head = foot + 2.9;
  let left = -half;
  for (const middle of WINDOWS) {
    const across = [middle - 0.62, middle + 0.62];
    house.face('wall', [left, across[0]], [upper, top], 0, PLASTER);
    house.face('wall', across, [upper, foot], 0, PLASTER);
    house.face('wall', across, [head, top], 0, PLASTER);
    addTallWindow(house, middle, across, [foot, head]);
    left = across[1];
  }

  house.face('wall', [left, half], [upper, top], 0, PLASTER);
  for (const along of [-8.65, -5.17, -1.72, 1.72, 5.17, 8.65]) {
    house.pilaster(along, 0.5, [upper + 0.35, top - 1.15], 0, 0.2, PALE_STONE);
  }
}

function addTallWindow(house, middle, across, up) {
  const [left, right] = across;
  const [foot, head] = up;
  const back = -0.3;
  for (const [along, looks] of [
    [left, 1],
    [right, -1],
  ]) {
    const depth = house.upright([along, 0], [along, back], foot, head);
    house.sheet('wall', depth, [looks, 0, 0], shaded(PLASTER, 0.85));
  }

  house.face('pane', across, up, -0.28, windowGlass(house.isDark, 0.6));
  house.posts([left + 0.04, middle, right - 0.04], 0.04, up, [-0.28, -0.2], PALE_STONE);
  const bars = [foot, foot + 0.95, foot + 1.9, head - 0.06];
  house.bars(across, bars, 0.06, [-0.28, -0.21], PALE_STONE);
  const sides = [foot - 0.05, head + 0.12];
  house.box('trim', [left - 0.16, left], sides, [0, 0.07], PALE_STONE);
  house.box('trim', [right, right + 0.16], sides, [0, 0.07], PALE_STONE);
  house.box('trim', [left - 0.16, right + 0.16], [head, head + 0.18], [0, 0.08], PALE_STONE);
  house.cornice([left - 0.12, right + 0.12], head + 0.18, 0.02, 0.13, PALE_STONE);
  const sill = [left - 0.22, right + 0.22];
  house.box('trim', sill, [foot - 0.18, foot - 0.05], [0, 0.16], PALE_STONE);
}

// ---------- the top: a band for the name, a low gable and the roof

function addTop(house, top) {
  const across = [-house.half, house.half];
  house.box('trim', across, [top - 1.15, top - 0.35], [0, 0.17], BASE);
  house.cornice(across, top - 0.35, 0.12, 0.34, PALE_STONE);
  house.box('trim', across, [top - 0.1, top + 0.95], [-0.42, 0], BASE);
  house.backWall([0, top + 0.3], DEPTH, PLASTER);
  addLowGable(house, top + 0.95);
  house.roofAlong(top + 0.3, top + 3, [-0.4, -DEPTH], ROOF_TILES, [0, 0, 5, 2]);
  for (const side of SIDES) {
    house.sideWall(side, [3, top + 0.4], DEPTH, PLASTER);
    house.sideGable(side, top + 0.3, top + 3, [-0.2, -DEPTH], PLASTER);
  }
}

function addLowGable(house, foot) {
  const half = 5.2;
  const ridge = foot + 1.25;
  const field = [
    [-half + 0.2, foot, -0.1],
    [half - 0.2, foot, -0.1],
    [0, ridge - 0.1, -0.1],
  ];
  house.triangle('wall', field, FRONT, PLASTER);
  for (const side of SIDES) {
    const front = [
      [side * half, foot, 0.06],
      [0, ridge + 0.08, 0.06],
      [0, ridge - 0.2, 0.06],
      [side * (half - 1), foot, 0.06],
    ];
    house.sheet('trim', front, FRONT, PALE_STONE);
    const cover = [
      [side * half, foot, -0.4],
      [side * half, foot, 0.12],
      [0, ridge + 0.12, 0.12],
      [0, ridge + 0.12, -0.4],
    ];
    house.sheet('trim', cover, [side * 0.25, 1, 0], BASE);
  }
}

function addNameOfTheatre(house, top) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  context.fillStyle = '#b7a88a';
  context.fillRect(0, 0, 512, 64);
  context.font = '600 50px Georgia, "Noto Serif", "Times New Roman", serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  [...'TEATRO'].forEach((letter, i) => {
    context.fillStyle = '#e0d5ba';
    context.fillText(letter, 82 + i * 70, 37);
    context.fillStyle = '#4a3a2a';
    context.fillText(letter, 81 + i * 70, 35);
  });
  const look = { roughness: 0.85, emissiveIntensity: house.isDark ? 0.12 : 0 };
  const name = house.hangPicture(canvas, [5.4, 0.675], [0, top - 0.75, 0.185], look);
  name.receiveShadow = true;
}

export { buildTheatre };
