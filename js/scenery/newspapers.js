// The newspapers in the street as one mesh. flying-sheets.js says where each one is.

import { clamp } from '../numbers.js';
import { Sheets } from './flying-sheets.js';
import { newspaperPrint } from './newspaper-print.js';

const T = THREE;
// A sheet is a grid of points that can bend, once for each side.
const COLUMNS = 6;
const ROWS = 4;
const POINTS = (COLUMNS + 1) * (ROWS + 1);
const WIDTH = 0.78;
const LENGTH = 0.55;
const SIDES = [
  { light: 1, down: 0 },
  { light: -1, down: 0.003 },
];

const pointAt = (column, row) => row * (COLUMNS + 1) + column;

class Newspapers {
  constructor(city, main, others, weather) {
    this.city = city;
    this.sheets = new Sheets(city, main, others, weather);
    this.bent = new Float32Array(POINTS * 3); // one sheet while it is being bent
    this.shape = this.makeShape();
    this.material = new T.MeshStandardMaterial({
      map: newspaperPrint(),
      roughness: this.sheets.isWet ? 0.45 : 0.95,
      color: this.sheets.isWet ? '#8f8a7e' : '#ffffff',
    });
    this.mesh = new T.Mesh(this.shape, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = this.sheets.list.length > 0;
    this.update(0, []);
  }

  makeShape() {
    const { list } = this.sheets;
    const points = list.length * POINTS * 2;
    const uvs = new T.BufferAttribute(new Float32Array(points * 2), 2);
    const triangles = [];
    list.forEach((sheet, number) => {
      for (const side of [0, 1]) {
        addSide(uvs, triangles, (number * 2 + side) * POINTS, side, sheet.page);
      }
    });
    const shape = new T.BufferGeometry();
    const changing = () =>
      new T.BufferAttribute(new Float32Array(points * 3), 3).setUsage(T.DynamicDrawUsage);
    shape.setAttribute('position', changing());
    shape.setAttribute('normal', changing());
    shape.setAttribute('uv', uvs);
    shape.setIndex(triangles);
    return shape;
  }

  /** "cars" is as for Sheets.step. */
  update(dt, cars) {
    const { position, normal } = this.shape.attributes;
    this.sheets.step(dt, cars);
    this.sheets.list.forEach((sheet, number) => {
      if (sheet.hasMoved) {
        sheet.hasMoved = false;
        position.needsUpdate = normal.needsUpdate = true;
        this.bend(sheet);
        this.copyBent(number);
      }
    });
  }

  /** How high a point of the sheet stands over the rest. */
  curlAt(sheet, across, along) {
    const { time } = this.sheets;
    const { air, beat, fold, stir } = sheet;
    // one corner stands up a little and trembles first
    const corner = Math.max(0, across * 1.6 + along * fold * 1.8 - 0.5);
    return (
      0.012 +
      0.02 * fold * Math.abs(across) * 2 * Math.abs(Math.sin(across * 5 + beat)) +
      corner * (0.1 * fold + stir * (0.16 + 0.1 * Math.sin(time * 23 + across * 4 + beat))) +
      air *
        (0.1 * Math.sin(across * 5.2 + time * 8 + beat) +
          0.055 * Math.sin(along * 6 - time * 6.4) +
          0.14 * (Math.abs(across) * 2) ** 2 * Math.sin(time * 5.1 + beat))
    );
  }

  bend(sheet) {
    const { bent, city } = this;
    const { time } = this.sheets;
    const { air, beat, turn } = sheet;
    const cosTurn = Math.cos(turn);
    const sinTurn = Math.sin(turn);
    const nod = air * 0.85 * Math.sin(time * 4.3 + beat);
    const roll = air * 0.95 * Math.sin(time * 3.4 + beat * 1.7);
    const cosNod = Math.cos(nod);
    const sinNod = Math.sin(nod);
    const cosRoll = Math.cos(roll);
    const sinRoll = Math.sin(roll);
    for (let row = 0; row <= ROWS; row++) {
      for (let column = 0; column <= COLUMNS; column++) {
        const across = column / COLUMNS - 0.5;
        const along = row / ROWS - 0.5;
        const curl = this.curlAt(sheet, across, along);
        const flatX = across * WIDTH;
        const flatZ = along * LENGTH;
        const nodY = curl * cosNod - flatZ * sinNod;
        const right = flatX * cosRoll - nodY * sinRoll;
        const up = flatX * sinRoll + nodY * cosRoll;
        const back = curl * sinNod + flatZ * cosNod;
        const x = sheet.x + right * cosTurn - back * sinTurn;
        const z = sheet.z + right * sinTurn + back * cosTurn;
        const ground = city.ground(x, z);
        const lowest = ground + 0.012 + curl * 0.4 * (1 - air);
        const middle = air > 0.02 ? sheet.y + air * 0.12 : ground;
        bent.set([x, Math.max(lowest, middle + up), z], pointAt(column, row) * 3);
      }
    }
  }

  /** Writes both sides of the bent sheet, lit from its neighbouring points. */
  copyBent(number) {
    const { bent, shape } = this;
    const { position, normal } = shape.attributes;
    const across = [0, 0, 0];
    const along = [0, 0, 0];
    for (let row = 0; row <= ROWS; row++) {
      for (let column = 0; column <= COLUMNS; column++) {
        const point = pointAt(column, row);
        const left = pointAt(clamp(column - 1, 0, COLUMNS), row) * 3;
        const right = pointAt(clamp(column + 1, 0, COLUMNS), row) * 3;
        const before = pointAt(column, clamp(row - 1, 0, ROWS)) * 3;
        const after = pointAt(column, clamp(row + 1, 0, ROWS)) * 3;
        for (const axis of [0, 1, 2]) {
          across[axis] = bent[right + axis] - bent[left + axis];
          along[axis] = bent[after + axis] - bent[before + axis];
        }

        const x = across[2] * along[1] - across[1] * along[2];
        const y = across[0] * along[2] - across[2] * along[0];
        const z = across[1] * along[0] - across[0] * along[1];
        const length = Math.hypot(x, y, z) || 1;
        SIDES.forEach(({ down, light }, side) => {
          const i = (number * 2 + side) * POINTS + point;
          const k = point * 3;
          position.setXYZ(i, bent[k], bent[k + 1] - down, bent[k + 2]);
          normal.setXYZ(i, (x / length) * light, (y / length) * light, (z / length) * light);
        });
      }
    }
  }

  dispose() {
    this.shape.dispose();
    this.material.dispose();
  }
}

/** The grid of one side. The "page" that lies up is the outside (0) or the inside (1). */
function addSide(uvs, triangles, first, side, page) {
  const printed = page ? 1 - side : side;
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      const across = column / COLUMNS;
      const a = first + pointAt(column, row);
      uvs.setXY(a, side ? 1 - across : across, 1 - (printed + row / ROWS) / 2);
      if (column < COLUMNS && row < ROWS) {
        const b = a + 1;
        const c = a + COLUMNS + 1;
        const d = c + 1;
        triangles.push(...(side ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
      }
    }
  }
}

export { Newspapers };
