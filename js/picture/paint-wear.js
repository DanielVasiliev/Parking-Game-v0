// How old paint breaks up, in one texture that repeats without a seam. Red is the distance to the
// nearest crack, green a number for each chip between the cracks (the lowest fall off first), blue
// the grain of small stones that wear through.

import { clamp, dice } from '../numbers.js';

const T = THREE;
const SIZE = 256;
const CHIPS = 22; // in a row
const GRAINS = 64;

/** Points scattered over a grid, one in each cell, each with a number of its own. */
function scatter(count, chance) {
  return Array.from({ length: count * count }, (_, i) => ({
    x: (i % count) + chance(),
    y: Math.floor(i / count) + chance(),
    value: chance(),
  }));
}

/** The nearest two points to a place on the grid: how far they are, and the number of the nearest. */
function nearestTwo(points, count, x, y) {
  let first = 9;
  let second = 9;
  let value = 0;
  for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row++) {
    for (let column = Math.floor(x) - 1; column <= Math.floor(x) + 1; column++) {
      const [wrappedRow, wrappedColumn] = [(row + count) % count, (column + count) % count];
      const point = points[wrappedColumn + wrappedRow * count];
      const dx = point.x + column - wrappedColumn - x;
      const dy = point.y + row - wrappedRow - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < first) {
        second = first;
        first = distance;
        value = point.value;
      } else if (distance < second) {
        second = distance;
      }
    }
  }

  return { first, second, value };
}

let texture = null;

/** Drawn once, when the first town is built. */
export function paintWear() {
  if (texture) {
    return texture;
  }

  const chance = dice(1959);
  const chips = scatter(CHIPS, chance);
  const grains = scatter(GRAINS, chance);
  const pixels = new Uint8Array(SIZE * SIZE * 4).fill(255);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const chip = nearestTwo(chips, CHIPS, (x / SIZE) * CHIPS, (y / SIZE) * CHIPS);
      const grain = nearestTwo(grains, GRAINS, (x / SIZE) * GRAINS, (y / SIZE) * GRAINS);
      const pixel = (x + y * SIZE) * 4;
      pixels[pixel] = clamp(chip.second - chip.first, 0, 1) * 255;
      pixels[pixel + 1] = chip.value * 255;
      pixels[pixel + 2] = clamp(grain.first * 0.8 + grain.value * 0.35, 0, 1) * 255;
    }
  }

  texture = new T.DataTexture(pixels, SIZE, SIZE);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
