// Soft random patches in one texture, used for wear, puddles, snow and dirt. Red, green and blue
// are three independent layers.

import { dice, ease } from '../numbers.js';

const T = THREE;
const SIZE = 128;

// One layer: large soft patches with smaller ones on top. It can be repeated without a seam.
function makeLayer(chance) {
  const values = new Float32Array(SIZE * SIZE);
  let strength = 1;
  for (let cell = 32; cell >= 4; cell /= 2) {
    const count = SIZE / cell;
    const corners = Float32Array.from({ length: count * count }, chance);
    const cornerAt = (column, row) => corners[(column % count) + (row % count) * count];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const column = Math.floor(x / cell);
        const row = Math.floor(y / cell);
        const right = ease(x / cell - column);
        const down = ease(y / cell - row);
        const top = cornerAt(column, row) * (1 - right) + cornerAt(column + 1, row) * right;
        const bottom =
          cornerAt(column, row + 1) * (1 - right) + cornerAt(column + 1, row + 1) * right;
        values[x + y * SIZE] += strength * (top * (1 - down) + bottom * down);
      }
    }

    strength *= 0.55;
  }

  return values;
}

function makeSoftPatches() {
  const pixels = new Uint8Array(SIZE * SIZE * 4).fill(255);
  const chance = dice(7);
  for (let layer = 0; layer < 3; layer++) {
    const values = makeLayer(chance);
    const least = values.reduce((a, b) => Math.min(a, b));
    const most = values.reduce((a, b) => Math.max(a, b));
    values.forEach((value, i) => {
      pixels[i * 4 + layer] = ((value - least) / (most - least)) * 255;
    });
  }

  const texture = new T.DataTexture(pixels, SIZE, SIZE);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const softPatches = makeSoftPatches();
