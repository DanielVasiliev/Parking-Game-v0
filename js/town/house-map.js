// What is house and what is open to the sky, for every place in the town. The game asks this
// thousands of times a second, so the answers are found in three steps: most squares of the grid
// are all street or all houses; the others are looked up metre by metre; only where a wall runs
// through does it take the exact shape of the houses.

import { isInside } from './curves.js';
import { boxAround } from './place-grid.js';

const STREET = 1;
const HOUSE = 2;
const WALL = 3; // a wall runs through, so ask the exact shape

const metresOfTown = new WeakMap(); // kept for the next time the same town is made

// Does the line from one point to the other touch the square with this corner and size?
function touchesSquare(from, to, x, z, size) {
  let start = 0;
  let end = 1;
  for (const [origin, change, corner] of [
    [from[0], to[0] - from[0], x],
    [from[1], to[1] - from[1], z],
  ]) {
    const least = corner - 0.01;
    const most = corner + size + 0.01;
    if (Math.abs(change) < 1e-9) {
      if (origin < least || origin > most) {
        return false;
      }

      continue;
    }

    const one = (least - origin) / change;
    const other = (most - origin) / change;
    start = Math.max(start, Math.min(one, other));
    end = Math.min(end, Math.max(one, other));
  }

  return start <= end;
}

const hasWallIn = (houses, x, z, size) =>
  houses.some(({ shape }) =>
    shape.some((corner, i) => touchesSquare(corner, shape[(i + 1) % shape.length], x, z, size)),
  );

/** Gives a function (x, z) that says whether a house stands there. */
export function mapHouses(shapes, grid) {
  const houses = shapes.map((shape) => ({ shape, ...boxAround(shape) }));
  const housesNear = grid.sort(houses, (house) => house);
  const { west, north, columns, rows, squareSize } = grid;

  const isInHouse = (square, x, z) => {
    for (const house of housesNear[square]) {
      if (
        x >= house.minX &&
        x <= house.maxX &&
        z >= house.minZ &&
        z <= house.maxZ &&
        isInside(house.shape, x, z)
      ) {
        return true;
      }
    }

    return false;
  };

  const squares = housesNear.map((near, square) => {
    const column = square % columns;
    const row = Math.floor(square / columns);
    if (!column || !row || column === columns - 1 || row === rows - 1) {
      return WALL;
    }

    const x = west + (column - 1) * squareSize;
    const z = north + (row - 1) * squareSize;
    if (hasWallIn(near, x, z, squareSize)) {
      return WALL;
    }

    const middle = [x + squareSize / 2, z + squareSize / 2];
    return near.some((house) => isInside(house.shape, ...middle)) ? HOUSE : STREET;
  });

  const width = columns * squareSize;
  const depth = rows * squareSize;
  const metres = metresOfTown.get(shapes) ?? new Uint8Array(width * depth); // 0: not asked yet
  metresOfTown.set(shapes, metres);
  const lookUp = (square, column, row) => {
    if (hasWallIn(housesNear[square], west + column, north + row, 1)) {
      return WALL;
    }

    return isInHouse(square, west + column + 0.5, north + row + 0.5) ? HOUSE : STREET;
  };

  return (x, z) => {
    const square = grid.squareAt(x, z);
    if (squares[square] !== WALL) {
      return squares[square] === HOUSE;
    }

    const column = Math.floor(x - west);
    const row = Math.floor(z - north);
    if (column < 0 || row < 0 || column >= width || row >= depth) {
      return isInHouse(square, x, z);
    }

    const metre = column + row * width;
    metres[metre] ||= lookUp(square, column, row);
    return metres[metre] === WALL ? isInHouse(square, x, z) : metres[metre] === HOUSE;
  };
}
