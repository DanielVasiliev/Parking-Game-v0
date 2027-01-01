// The wall itself: plaster, or whatever a hut is nailed over with, around all openings; and what
// belongs to the wall near the street.

import { HALF_PASSAGE, PASSAGE_HEIGHT } from '../../town/courtyards.js';
import { isOpenAtNight } from '../../town/opening-hours.js';
import { waves } from '../../town/unevenness.js';
import { made } from '../colors.js';
import { ROOM_HEIGHT } from '../shops/shop-fittings.js';
import { spread } from './front.js';

const RAW_WALL = made('stone', '#a39a89');
const FRESH_PLASTER = made('stone', '#d9c8a4');

/** The holes for shops and for the passages into courtyards. */
function addOwnOpenings(house) {
  house.courtyards = [];
  for (const thing of house.own) {
    if (thing.kind === 'court') {
      const floor = passageFloor(house, thing.s);
      house.courtyards.push({ along: thing.s, floor, gate: thing.gate });
      house.addOpening({
        left: thing.s - HALF_PASSAGE,
        right: thing.s + HALF_PASSAGE,
        bottom: floor - 0.35,
        top: floor + PASSAGE_HEIGHT,
      });
    } else if (thing.kind !== 'site') {
      addShopOpening(house, thing);
    }
  }
}

/** The passage is level, so it lies as high as the highest bit of ground in it. */
function passageFloor({ foot, front, town, wall }, along) {
  const heights = [-1, 0, 1].flatMap((side) =>
    [0.2, -0.4, -1.2, -2].map((out) => {
      const [x, z] = front.pointAt(along + side * HALF_PASSAGE);
      return town.city.smooth(x + wall.n[0] * out, z + wall.n[1] * out);
    }),
  );
  return Math.max(...heights) - foot + 0.02;
}

/** The shop itself is built later, see shops.js. */
function addShopOpening(house, shop) {
  const { a: left, b: right, houseDoor, isNew, kind, s: along, w } = shop;
  const { foot, front, town, wall } = house;
  const floor = Math.max(house.streetAt(left), house.streetAt(right)) + 0.05;
  const [x, z] = front.pointAt(along);
  const y = floor + foot;
  const place = [shop.x, shop.z]; // as in the town's data
  town.shops.push({ kind, isNew, w, place, p: [x, y, z], n: wall.n });
  if (houseDoor) {
    const [doorX, doorZ] = houseDoor;
    town.doors?.push({ x: doorX, z: doorZ, n: wall.n, y, isShop: true });
  }

  if (!town.isDark || isOpenAtNight(kind)) {
    town.lights.push({
      p: [x + wall.n[0] * 1.1, y + 1.9, z + wall.n[1] * 1.1],
      wall: front.at(along, 2, 0.02),
      n: front.dir(0, 0, 1),
      shop: true,
    });
  }

  house.addOpening({ left, right, bottom: floor, top: floor + ROOM_HEIGHT, isShop: true });
}

/** Where the house is under repair, old plaster is knocked away and some of it is new. */
function addRepairs(house) {
  const { front, groundFloor, left, openings, storey, width } = house;
  for (const [floor, color, from, to] of [
    [0, RAW_WALL, 0.04, 0.7],
    [1, RAW_WALL, 0.35, 0.93],
    [1, FRESH_PLASTER, 0.04, 0.3],
  ]) {
    const end = left + width * to;
    for (const start of spread(left + width * from, end, 0.3)) {
      const stop = Math.min(start + 0.3, end);
      const foot = groundFloor + floor * storey;
      const ragged = (waves(start * 0.8, floor * 7 + 3) - 0.5) * 0.9;
      const bottom = foot - 0.55 + ragged * 0.8;
      let top = foot + 0.66;
      const isAtWindow = openings.some(
        (hole) =>
          start < hole.right + 0.06 &&
          stop > hole.left - 0.06 &&
          hole.bottom < top &&
          hole.top > bottom,
      );
      if (isAtWindow) {
        top = bottom + 0.3;
      }

      front.panel('trim', [start, stop], [bottom, top], 0.008, color);
    }
  }
}

const inOrder = (values) =>
  [...new Set(values.map((value) => +value.toFixed(4)))].sort((a, b) => a - b);

/**
 * The wall in rows of faces between the openings. There are more rows than the openings need, so
 * that the shade can change with the height.
 */
function addWall(house) {
  const { bottom, groundFloor, openings, storey, top } = house;
  const alongs = inOrder([
    house.left,
    house.right,
    ...openings.flatMap((hole) => [hole.left, hole.right]),
  ]);
  const heights = inOrder([
    ...[bottom, 0, 0.5, 1.5, groundFloor, groundFloor + storey, top - 1.3, top - 0.5, top],
    ...openings.flatMap((hole) => [hole.bottom, hole.top]),
  ]).filter((height) => height >= bottom - 0.001 && height <= top + 0.001);
  for (let row = 0; row + 1 < heights.length; row++) {
    const up = [heights[row], heights[row + 1]];
    const middle = (up[0] + up[1]) / 2;
    const isWall = (left, right) => {
      const along = (left + right) / 2;
      return !openings.some(
        (hole) =>
          along > hole.left && along < hole.right && middle > hole.bottom && middle < hole.top,
      );
    };

    let start = null;
    alongs.forEach((along, i) => {
      const isSolid = i + 1 < alongs.length && isWall(along, alongs[i + 1]);
      if (isSolid) {
        start ??= along;
      } else if (start !== null) {
        addWallFace(house, [start, along], up);
        start = null;
      }
    });
  }
}

function addWallFace({ coat, front, plaster, seed }, across, up) {
  if (coat) {
    front.clad(across, up, 0, coat.color, coat.width, seed);
  } else {
    front.panel('wall', across, up, 0, plaster);
  }
}

/** A darker band along the street, of plaster or of stone. */
function addPlinth(house) {
  const { bottom, chances, front, greyStone, openings, plinth } = house;
  const top = 0.5 + chances.random() * 0.6;
  const [material, color] = chances.chance(0.45) ? ['trim', greyStone] : ['wall', plinth];
  const gaps = openings
    .filter((hole) => hole.bottom < top)
    .sort((one, other) => one.left - other.left)
    .map(({ isShop, left, right }) => (isShop ? [left, right] : [left - 0.18, right + 0.18]));
  let from = house.left + 0.01;
  for (const [left, right] of [...gaps, [house.right - 0.01, house.right]]) {
    if (left - from > 0.05) {
      front.box(material, [from, left], [bottom, top], [0, 0.035], color, 'lrtf');
    }

    from = Math.max(from, right);
  }
}

/** Closes the very ends of a row, so that no daylight shows between the fronts at a corner. */
function addCorners({ bottom, front, left, plaster, right, top, wall }) {
  const ends = [];
  if (left < 0.1) {
    ends.push(left);
  }

  if (right > wall.len - 0.1) {
    ends.push(right);
  }

  for (const along of ends) {
    for (const up of [
      [bottom, 0],
      [0, 1.5],
      [1.5, top - 1.3],
      [top - 1.3, top],
    ]) {
      front.box('wall', [along - 0.058, along + 0.058], up, [-0.1, 0.003], plaster, 'lrf');
    }
  }
}

export { addCorners, addOwnOpenings, addPlinth, addRepairs, addWall };
