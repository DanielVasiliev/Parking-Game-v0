// How open the sky is above each half metre of street, and how close the nearest wall is. The
// shaders make narrow streets darker with it, and wet stones mirror the houses.

import { isInCourtyard } from '../town/courtyards.js';
import { isOnTrainingGround } from '../town/training-ground.js';
import { shaderValues } from './shader-values.js';

const T = THREE;
const CELL = 0.5; // metres
const HOUSE_HEIGHT = 8; // metres
const FAR = 40; // cells; further away a wall doesn't matter
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => [
  Math.cos((i * Math.PI) / 8),
  Math.sin((i * Math.PI) / 8),
]);

const surveyed = new WeakMap(); // it takes a while and is the same at any hour

// A map of the town with one pixel for each cell: red how open the sky is, green how far the
// nearest wall within arm's reach is, blue the same up to 20 metres.
class SkyMap {
  constructor(city) {
    const [west, north, east, south] = city.def.bounds;
    this.west = west;
    this.north = north;
    this.columns = Math.ceil((east - west) / CELL);
    this.rows = Math.ceil((south - north) / CELL);
    this.pixels = new Uint8Array(this.columns * this.rows * 4);
    this.isHouse = new Uint8Array(this.columns * this.rows);
    this.forEachCell((column, row, cell) => {
      const x = west + (column + 0.5) * CELL;
      const z = north + (row + 0.5) * CELL;
      this.isHouse[cell] =
        city.inside(x, z) && !isInCourtyard(city, x, z) && !isOnTrainingGround(city, x, z);
    });
  }

  forEachCell(visit) {
    for (let row = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++) {
        visit(column, row, column + row * this.columns);
      }
    }
  }

  // How many cells away the first house in a direction is, or FAR.
  distanceToHouse(column, row, [right, down]) {
    for (let distance = 1; distance < FAR; distance++) {
      const x = Math.round(column + right * distance);
      const y = Math.round(row + down * distance);
      if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) {
        return FAR;
      }

      if (this.isHouse[x + y * this.columns]) {
        return distance;
      }
    }

    return FAR;
  }

  lookAround() {
    this.forEachCell((column, row, cell) => {
      if (this.isHouse[cell]) {
        return;
      }

      let sky = 0;
      let nearest = FAR;
      for (const direction of DIRECTIONS) {
        const distance = this.distanceToHouse(column, row, direction);
        const metres = distance * CELL;
        nearest = Math.min(nearest, distance);
        sky += distance >= FAR ? 1 : (metres * metres) / (metres * metres + HOUSE_HEIGHT ** 2);
      }

      const pixel = cell * 4;
      this.pixels[pixel] = Math.sqrt(sky / DIRECTIONS.length) * 255;
      this.pixels[pixel + 1] = Math.min(1, ((nearest - 0.5) * CELL) / 1.6) * 255;
      this.pixels[pixel + 2] = (nearest / FAR) * 255;
      this.pixels[pixel + 3] = 255;
    });
  }

  // The walls get the light of the street before them.
  spreadIntoWalls() {
    const { columns } = this;
    const around = [-1, 1, -columns, columns, -columns - 1, columns + 1, columns - 1, 1 - columns];
    this.forEachCell((column, row, cell) => {
      const isAtEnd = !column || !row || column === this.columns - 1 || row === this.rows - 1;
      if (isAtEnd || !this.isHouse[cell]) {
        return;
      }

      const open = around.map((step) => cell + step).filter((other) => !this.isHouse[other]);
      if (open.length) {
        const total = open.reduce((sum, other) => sum + this.pixels[other * 4], 0);
        this.pixels[cell * 4] = total / open.length;
      }
    });
  }

  // Under an arch only the light from its two ends arrives.
  darkenUnder({ a, b, deep }) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    this.forEachCell((column, row, cell) => {
      const x = this.west + (column + 0.5) * CELL - a[0];
      const z = this.north + (row + 0.5) * CELL - a[1];
      const along = x * u[0] + z * u[1];
      const beyondEdge = Math.abs(z * u[0] - x * u[1]) - deep / 2;
      if (along > -1 && along < length + 1 && beyondEdge < 1) {
        this.pixels[cell * 4] *= beyondEdge < -0.5 ? 0.4 : 0.4 + (0.6 * (beyondEdge + 0.5)) / 1.5;
      }
    });
  }

  texture() {
    const texture = new T.DataTexture(this.pixels, this.columns, this.rows);
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}

function survey(city) {
  const map = new SkyMap(city);
  map.lookAround();
  map.spreadIntoWalls();
  (city.def.arches || []).forEach((arch) => map.darkenUnder(arch));
  const area = new T.Vector4(map.west, map.north, map.columns * CELL, map.rows * CELL);
  return { texture: map.texture(), area };
}

/** Works it out for a town, once, and gives it to the shaders. */
export function surveySky(city) {
  if (!surveyed.has(city.def)) {
    surveyed.set(city.def, survey(city));
  }

  const { texture, area } = surveyed.get(city.def);
  shaderValues.uSky.value = texture;
  shaderValues.uArea.value.copy(area);
}
