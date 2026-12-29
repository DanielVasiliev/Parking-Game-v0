// What one sees of a roof from the street: round tiles over the edge, mouldings or beams under it,
// and the gutter with its pipe. A hut has metal sheets instead, weighed down with stones.

import { made, shaded } from '../colors.js';
import { spread } from './front.js';
import { ROOF_SHEETS } from './house.js';
import { OVERHANG } from './roof-shape.js';
import { addRoof } from './roof.js';

const T = THREE;
const SHEET_WIDTH = 0.86;
const TILE_WIDTH = 0.215;
const TILE_STEPS = 4; // faces round half a tile
const TILES_SIZE = 3.6; // metres that the picture of tiles covers
const ROW_LENGTH = 1.15; // metres of round tiles; behind them the picture has to do
const EDGE_STONE = made('stone', '#8f8573');
const HIDDEN_EDGE = 0.03;

function addRoofAndEaves(house) {
  const { chances, isHut, shellDice, style } = house;
  const tiles = new T.Color().setScalar(0.78 + shellDice() * 0.3);
  const timber = made('wood', '#6f5540');
  const luck = shellDice();
  addRoof(house, tiles, timber);
  if (isHut) {
    addRoofSheets(house);
    addStovePipe(house);
    chances.random(); // houses decide here about a chimney
    return;
  }

  addRoundTiles(house, tiles);
  if (luck < style.mouldedEaves) {
    addMouldings(house);
  } else {
    addBeams(house);
  }

  addGutter(house);
  if (chances.chance(0.45)) {
    addChimney(house);
  }
}

// ---------- huts

function addRoofSheets(house) {
  const { left, right } = house;
  const count = Math.max(1, Math.round((right - left + 0.06) / SHEET_WIDTH));
  const width = (right - left + 0.06) / count;
  for (let i = 0; i < count; i++) {
    addRoofSheet(house, left - 0.03 + width * i, width, 0.05 + (i % 2) * 0.02);
  }
}

/** "lift" is how high it lies above the roof. */
function addRoofSheet({ front, roof, shellDice }, left, width, lift) {
  const right = left + width + 0.05;
  const [leftBack, leftFront] = roof.depthAt(left + 0.04);
  const [rightBack, rightFront] = roof.depthAt(right - 0.08);
  const back = Math.max(-(roof.ridge || 5), leftBack, rightBack);
  const nearest = Math.min(leftFront, rightFront);
  const isAtStreet = nearest > OVERHANG - HIDDEN_EDGE;
  const edge = Math.min(nearest, OVERHANG) + (isAtStreet ? shellDice() * 0.16 - 0.1 : 0);
  if (edge - back < 0.1) {
    return;
  }

  const sheet = ROOF_SHEETS[Math.floor(shellDice() * ROOF_SHEETS.length)];
  const color = shaded(made('ribs', sheet), 0.75 + shellDice() * 0.5);
  const place = (along, out, lower = 0) => [along, roof.heightAt(out) + lift - lower, out];
  const above = [place(right, edge), place(right, back), place(left, back), place(left, edge)];
  const below = [
    place(left, edge, 0.012),
    place(left, back, 0.012),
    place(right, back, 0.012),
    place(right, edge, 0.012),
  ];
  front.sheet('trim', above, [0, 0.96, 0.27], color, [0, 0, 1, 1]);
  front.sheet('trim', below, [0, -0.96, -0.27], shaded(color, 0.6), [0, 0, 1, 1]);
  if (shellDice() < 0.55) {
    const along = left + width * (0.25 + shellDice() * 0.5);
    const out = edge - 0.3 - shellDice() * 1.2;
    if (out > back) {
      const height = roof.heightAt(out) + lift;
      const up = [height - 0.03, height + 0.12];
      front.box('trim', [along - 0.12, along + 0.12], up, [out - 0.1, out + 0.1], EDGE_STONE);
    }
  }
}

function addStovePipe({ front, middle, roof, shellDice, width }) {
  if (shellDice() >= 0.7) {
    return;
  }

  const along = middle + (shellDice() - 0.5) * width * 0.4;
  const out = -1.2;
  if (roof.covers(along, out)) {
    const rust = made('metal', '#5a4c40');
    const foot = roof.heightAt(out);
    front.tube([along, foot, out], [along, foot + 0.9, out], 0.055, rust, 7);
    front.tube([along, foot + 0.98, out], [along, foot + 1.02, out], 0.12, rust, 7);
  }
}

// ---------- tiles

function addRoundTiles(house, tiles) {
  const { left, right, roof } = house;
  const count = Math.round((right - left + 0.06) / TILE_WIDTH);
  const width = (right - left + 0.06) / count;
  const [frontLeft, frontRight] = roof.rangeAt(OVERHANG);
  const [backLeft, backRight] = roof.rangeAt(-ROW_LENGTH);
  const first = Math.floor((Math.min(frontLeft, backLeft) - left) / width);
  const last = Math.ceil((Math.max(frontRight, backRight) - left) / width);
  for (let i = first; i <= last; i++) {
    addTile(house, left - 0.03 + width * (i + 0.5), width * 0.43, tiles);
  }
}

/** One row of tiles that lie behind each other, as half a tube. */
function addTile({ front, roof, shellDice }, along, radius, tiles) {
  const color = shaded(tiles, 0.82 + shellDice() * 0.36);
  const [farthest, nearest] = roof.depthAt(along);
  const isAtStreet = nearest > OVERHANG - HIDDEN_EDGE;
  const edge = isAtStreet ? OVERHANG + 0.02 + shellDice() * 0.035 : nearest;
  const back = Math.max(-ROW_LENGTH, farthest);
  if (edge - back < 0.06) {
    return;
  }

  const place = (angle, out, size) => [
    along + Math.cos(angle) * radius * size,
    roof.heightAt(out) + Math.sin(angle) * radius * 0.9 * size,
    out,
  ];
  const normal = (angle) => [Math.cos(angle), Math.sin(angle), 0.2];
  const u = along / TILES_SIZE;
  for (let i = 0; i < TILE_STEPS; i++) {
    const from = (Math.PI * i) / TILE_STEPS;
    const to = (Math.PI * (i + 1)) / TILE_STEPS;
    const outside = [
      place(to, edge, 1.05),
      place(from, edge, 1.05),
      place(from, back, 0.9),
      place(to, back, 0.9),
    ];
    const normals = [normal(to), normal(from), normal(from), normal(to)];
    front.sheet('roof', outside, normals, color, [u + i * 0.03, 0, u + i * 0.03 + 0.03, 0.45]);
    if (isAtStreet) {
      const end = [
        place(to, edge, 0.72),
        place(from, edge, 0.72),
        place(from, edge, 1.05),
        place(to, edge, 1.05),
      ];
      front.sheet('roof', end, [0, 0, 1], shaded(color, 0.7), [u, 0.1, u + 0.02, 0.12]);
    }
  }
}

// ---------- under the edge

function addMouldings(house) {
  const { top } = house;
  addMoulding(house, [top - 0.5, top - 0.41], 0.07);
  addMoulding(house, [top - 0.41, top - 0.27], 0.15);
  addMoulding(house, [top - 0.27, top - 0.16], 0.26);
  addMoulding(house, [top - 0.16, top - 0.06], 0.3);
}

/** A band along the wall that is cut at the corners like the roof above it. */
function addMoulding({ front, left, right, roof, stone }, [bottom, top], depth) {
  const [wallLeft, wallRight] = roof.rangeAt(0);
  const from = Math.min(wallLeft, left);
  const to = Math.max(wallRight, right);
  const [frontFrom, frontTo] = roof.rangeAt(depth);
  const level = (up) => ({
    back: [
      [from, up, 0],
      [to, up, 0],
    ],
    front: [
      [frontFrom, up, depth],
      [frontTo, up, depth],
    ],
  });
  const low = level(bottom);
  const high = level(top);
  const add = (places, normal) => front.sheet('trim', places, normal, stone);
  add([...low.front, ...high.front.toReversed()], [0, 0, 1]);
  add([...high.front, ...high.back.toReversed()], [0, 1, 0]);
  add([...low.back, ...low.front.toReversed()], [0, -1, 0]);
  add([low.front[1], low.back[1], high.back[1], high.front[1]], [1, 0, 0]);
  add([low.back[0], low.front[0], high.front[0], high.back[0]], [-1, 0, 0]);
}

function addBeams(house) {
  const { chances, front, left, right, roof, top } = house;
  addMoulding(house, [top - 0.3, top - 0.2], 0.05);
  const color = chances.made('wood', '#54402f', 0.04);
  const depth = OVERHANG - 0.06;
  const [from, to] = roof.rangeAt(depth);
  for (const along of spread(left + 0.18, right - 0.05, 0.44)) {
    if (along - 0.04 > from && along + 0.04 < to) {
      const up = [top - 0.19, top - 0.07];
      front.box('trim', [along - 0.04, along + 0.04], up, [0, depth], color, 'lrbf');
    }
  }
}

// ---------- rain water and smoke

function addGutter(house) {
  const { chances, front, roof, shellDice, width } = house;
  const zinc = made('metal', ['#6f6656', '#7a6a52', '#59584f'][Math.floor(shellDice() * 3)]);
  const out = OVERHANG + 0.075;
  const radius = 0.065;
  const height = roof.heightAt(OVERHANG) - 0.02;
  const [from, to] = roof.rangeAt(out);
  const place = (along, angle) => [
    along,
    height + Math.sin(angle) * radius,
    out + Math.cos(angle) * radius,
  ];
  const normal = (angle) => [0, Math.sin(angle), Math.cos(angle)];
  if (to - from > 0.1) {
    for (let i = 0; i < 4; i++) {
      const start = Math.PI + (Math.PI * i) / 4;
      const end = Math.PI + (Math.PI * (i + 1)) / 4;
      const places = [place(from, start), place(to, start), place(to, end), place(from, end)];
      const normals = [normal(start), normal(start), normal(end), normal(end)];
      front.sheet('trim', places, normals, zinc);
    }
  }

  if (chances.chance(0.75) && width > 2.4) {
    addRainPipe(house, Math.min(house.right, to) - 0.16, [height, out], zinc);
  }
}

/** From the gutter back to the wall, and down it. */
function addRainPipe(house, along, [height, out], zinc) {
  const { front, groundFloor, iron, own } = house;
  const atWall = [along, height - 0.78, 0.075];
  const pipe = (from, to) => front.tube(from, to, 0.042, zinc, 8);
  pipe([along, height - 0.05, out], [along, height - 0.3, out]);
  pipe([along, height - 0.3, out], atWall);
  if (own.some((thing) => thing.kind !== 'site' && thing.b > along - 0.12)) {
    pipe(atWall, [along, groundFloor - 0.1, 0.075]); // a shop is below it
    return;
  }

  const street = house.streetAt(along);
  pipe(atWall, [along, street + 1.6, 0.075]);
  front.tube([along, street + 1.6, 0.078], [along, street - 0.1, 0.078], 0.052, iron, 8);
  for (const up of spread(street + 1.6, height - 1, 1.9)) {
    const across = [along - 0.065, along + 0.065];
    front.box('trim', across, [up - 0.02, up + 0.02], [0, 0.13], iron);
  }
}

function addChimney({ chances, front, greyStone, middle, plaster, roof, top, width }) {
  const along = middle + (chances.random() - 0.5) * width * 0.4;
  const height = top + 1.6 + chances.random() * 0.7;
  const isOnRoof = [-0.45, 0.45].every(
    (side) => roof.covers(along + side, -2.2) && roof.covers(along + side, -3),
  );
  if (!isOnRoof || roof.ridge <= 3) {
    return;
  }

  const bricks = made('stone', shaded(plaster, 0.8));
  const cap = [height, height + 0.09];
  front.box('trim', [along - 0.32, along + 0.32], [top + 0.4, height], [-2.9, -2.3], bricks);
  front.box('trim', [along - 0.38, along + 0.38], cap, [-2.96, -2.24], greyStone);
  const pots = [along - 0.17, along + 0.17];
  front.posts(pots, 0.09, [height + 0.09, height + 0.33], [-2.7, -2.5], made('stone', '#a8664a'));
}

export { addRoofAndEaves };
