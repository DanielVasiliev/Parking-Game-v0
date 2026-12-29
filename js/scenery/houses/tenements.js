// The tenements that look over the roofs of the shacks. Nobody can drive there, so only what shows
// above the roofs is made: walls, windows from the second floor up, balconies, roofs.

import { dice } from '../../numbers.js';
import { MATERIAL } from '../../picture/materials.js';
import { Skin } from '../skin.js';
import { findTenementLots } from './tenement-lots.js';

const T = THREE;
const PIECE = 36; // metres; houses in the same piece of town share their meshes
const PLASTER = [
  '#b99a70',
  '#a9876a',
  '#b0785c',
  '#a89a84',
  '#c0a479',
  '#98897a',
  '#b58c66',
  '#a39279',
];
const SHUTTERS = ['#4d4036', '#59584c', '#4b5148', '#6b5f50', '#3f4f46'];
const GROUND_FLOOR = 4.4; // metres
const STOREY = 3.05;
const HALF_WINDOW = 0.47;
const TILES_SIZE = 3.6; // metres that the picture of tiles covers
const PLASTER_SIZE = 6;
const EAVES = 0.5; // how far the roof stands out
const GABLE_EDGE = 0.3;

/**
 * "options" is { city, isDark, isSnowy, washing }: a list that gets the washing lines, or null.
 * "materials" are those of the houses, see house-rows.js. Gives back meshes.
 */
function buildTenements({ city, isDark, isSnowy, washing }, materials) {
  const pieces = new Map();
  findTenementLots(city).forEach((lot, i) => {
    const id = Math.floor(lot.x / PIECE) + ',' + Math.floor(lot.z / PIECE);
    if (!pieces.has(id)) {
      pieces.set(id, {
        wall: new Skin(),
        roof: new Skin(),
        trim: new Skin(),
        pane: new Skin(),
      });
    }

    new Tenement(lot, pieces.get(id), { isDark, isSnowy, number: i, washing }).build();
  });
  return [...pieces.values()].flatMap((skins) =>
    Object.entries(skins)
      .filter(([, skin]) => skin.triangles.length)
      .map(([name, skin]) => skin.mesh(materials[name], name !== 'pane')),
  );
}

class Tenement {
  constructor(lot, skins, { isDark, isSnowy, number, washing }) {
    this.lot = lot;
    this.skins = skins;
    this.isDark = isDark;
    this.isSnowy = isSnowy;
    this.washing = washing;
    this.random = dice(9001 + number * 173);
    this.lampDice = dice(1207 + number * 91);
    this.random(); // the first throws of similar seeds are alike
    this.random();
    this.lampDice();
    this.top = GROUND_FLOOR + lot.floors * STOREY + 0.5; // of the walls
    this.sides = this.listSides();
    this.chooseLook();
  }

  /**
   * The four walls. "to" turns metres along a wall, up, and out from it into metres of the house.
   */
  listSides() {
    const { d: depth, w: width } = this.lot;
    return [
      {
        length: width,
        isFront: true,
        to: (along, up, out) => this.at(along - width / 2, up, out),
        normal: this.dir(0, 0, 1),
      },
      {
        length: depth,
        to: (along, up, out) => this.at(width / 2 + out, up, -along),
        normal: this.dir(1, 0, 0),
      },
      {
        length: depth,
        to: (along, up, out) => this.at(-width / 2 - out, up, -along),
        normal: this.dir(-1, 0, 0),
      },
      {
        length: width,
        isBack: true,
        to: (along, up, out) => this.at(along - width / 2, up, -depth - out),
        normal: this.dir(0, 0, -1),
      },
    ];
  }

  chooseLook() {
    this.isFlat = this.random() < 0.5; // the roof is a terrace
    this.isRaw = this.random() < 0.22; // never plastered
    this.plaster = this.color(this.isRaw ? '#a58a72' : this.pick(PLASTER));
    this.stone = this.color('#b3a68e', 'stone');
    this.shutterWood = this.color(this.pick(SHUTTERS), 'louver');
    this.frame = this.color(this.pick(['#cfc4ac', '#8a7a62', '#6a4c36']), 'wood');
    this.iron = this.color('#3a3632', 'metal');
  }

  // ---------- tools

  pick(list) {
    return list[Math.floor(this.random() * list.length)];
  }

  /** Almost this color. "range" is how much lighter or darker it may be. */
  color(color, material, range = 0.08) {
    const { random } = this;
    const hue = (random() - 0.5) * 0.02;
    const saturation = (random() - 0.5) * 0.06;
    const result = new T.Color(color).offsetHSL(hue, saturation, (random() - 0.5) * range);
    result.what = MATERIAL[material] || 0;
    return result;
  }

  /** A place in the town. "along" starts in the middle of the front, "out" is towards the line. */
  at(along, up, out) {
    const { n, u, x, y, z } = this.lot;
    return [x + u[0] * along + n[0] * out, y + up, z + u[1] * along + n[1] * out];
  }

  dir(along, up, out) {
    const { n, u } = this.lot;
    return [u[0] * along + n[0] * out, up, u[1] * along + n[1] * out];
  }

  /** An upright face on one side of the house. */
  panel(material, { normal, to }, [left, right], [bottom, top], out, color, uv) {
    const corners = [
      to(left, bottom, out),
      to(right, bottom, out),
      to(right, top, out),
      to(left, top, out),
    ];
    this.skins[material].quadFacing(corners, normal, color, uv);
  }

  /** Without a back, since that never shows. */
  box(side, [left, right], [bottom, top], [back, front], color) {
    const { to } = side;
    const { trim } = this.skins;
    const level = (up) => [
      to(left, up, front),
      to(right, up, front),
      to(right, up, back),
      to(left, up, back),
    ];
    this.panel('trim', side, [left, right], [bottom, top], front, color);
    trim.quadFacing(level(top), [0, 1, 0], color);
    trim.quadFacing(level(bottom), [0, -1, 0], color);
    const origin = to(0, 0, 0);
    const alongWall = to(1, 0, 0).map((value, i) => value - origin[i]);
    for (const [along, way] of [
      [left, -1],
      [right, 1],
    ]) {
      const corners = [
        to(along, bottom, back),
        to(along, bottom, front),
        to(along, top, front),
        to(along, top, back),
      ];
      const normal = alongWall.map((value) => value * way);
      trim.quadFacing(corners, normal, color);
    }
  }

  // ----------

  build() {
    const { isFlat, isRaw, iron, lot, random, sides, top } = this;
    this.addWalls();
    if (isFlat) {
      this.addTerrace();
    } else {
      this.addGableRoof();
    }

    this.addChimneys();
    this.addWindows();
    if (isRaw || random() < 0.5) {
      const pipe = [lot.w - 0.35, lot.w - 0.25];
      this.box(sides[0], pipe, [0, top - 0.1], [0.02, 0.12], iron);
    }

    this.skins.wall.wear = undefined;
  }

  addWalls() {
    const { isFlat, isRaw, lot, plaster, random, sides, skins } = this;
    const top = isFlat ? this.top + 0.75 : this.top;
    for (const skin of [skins.wall, skins.trim, skins.pane]) {
      skin.foot = lot.y - 1;
      skin.top = lot.y + top + (isFlat ? 1.5 : 0.4);
    }

    skins.wall.wear = 100 + Math.round(100 * (isRaw ? 1 : 0.6 + random() * 0.36));
    const shift = random() * 7; // so that no two walls look the same
    for (const side of sides) {
      const uv = [shift, 0, shift + side.length / PLASTER_SIZE, top / PLASTER_SIZE];
      this.panel('wall', side, [0, side.length], [-1.5, top], 0, plaster, uv);
    }
  }

  // ---------- roofs

  /** With a wall round it, the hut over the stairs, a water tank and washing. */
  addTerrace() {
    const { isSnowy, iron, lot, random, sides, skins, stone, top, washing } = this;
    const { d: depth, n, w: width } = lot;
    const floor = [
      this.at(-width / 2, top, 0),
      this.at(width / 2, top, 0),
      this.at(width / 2, top, -depth),
      this.at(-width / 2, top, -depth),
    ];
    skins.trim.quadFacing(floor, [0, 1, 0], isSnowy ? this.color('#dfe3e6', 'stone', 0) : stone);
    for (const side of sides) {
      const edge = [top + 0.75, top + 0.75 + 0.09];
      this.box(side, [-0.05, side.length + 0.05], edge, [-0.22, 0.06], stone);
    }

    const hut = width * (0.15 + random() * 0.4);
    const onRoof = this.standingAt(2.6);
    const grey = this.color('#a89a84', 'stone');
    this.box(onRoof, [hut, hut + 2.6], [top, top + 2.5], [-2.8, 0], grey);
    if (random() < 0.6) {
      const tank = hut > width * 0.35 ? width * 0.16 : width * 0.8;
      const zinc = this.color('#8d8a80', 'metal');
      this.box(onRoof, [tank - 0.55, tank + 0.55], [top + 0.9, top + 2], [-1.1, 0], zinc);
      for (const leg of [tank - 0.45, tank + 0.45]) {
        this.box(onRoof, [leg - 0.05, leg + 0.05], [top, top + 0.9], [-0.6, -0.5], iron);
      }
    }

    if (washing && random() < 0.7) {
      const end = Math.min(width / 2 - 0.6, -width / 2 + 5);
      const a = this.at(-width / 2 + 0.6, top + 1.95, -1);
      washing.push({ a, b: this.at(end, top + 1.95, -1), n, cord: true });
    }
  }

  /** Like a side, but for something that stands on the roof this far behind the front. */
  standingAt(behind) {
    const half = this.lot.w / 2;
    return {
      to: (along, up, out) => this.at(along - half, up, out - behind),
      normal: this.dir(0, 0, 1),
    };
  }

  addGableRoof() {
    const { lot, random, skins, top } = this;
    const { d: depth, w: width } = lot;
    const height = 1.5 + random() * 0.5;
    const slope = height / (depth / 2);
    const tiles = new T.Color().setScalar(0.62 + random() * 0.3);
    const length = Math.hypot(depth / 2 + EAVES, height);
    const edge = top - EAVES * slope;
    const left = -width / 2 - GABLE_EDGE;
    const right = width / 2 + GABLE_EDGE;
    const steep = Math.hypot(1, slope);
    for (const [out, way] of [
      [EAVES, 1],
      [-depth - EAVES, -1],
    ]) {
      const corners = [
        this.at(left, edge, out),
        this.at(right, edge, out),
        this.at(right, top + height, -depth / 2),
        this.at(left, top + height, -depth / 2),
      ];
      const normal = this.dir(0, 1 / steep, (way * slope) / steep);
      const uv = [0, 0, (width + 0.6) / TILES_SIZE, length / TILES_SIZE];
      skins.roof.quadFacing(corners, normal, tiles, uv);
    }

    const underside = [
      this.at(left, edge - 0.02, EAVES),
      this.at(right, edge - 0.02, EAVES),
      this.at(right, top - 0.02, -0.05),
      this.at(left, top - 0.02, -0.05),
    ];
    skins.trim.quadFacing(underside, [0, -1, 0], this.color('#5a4636', 'wood'));
    this.addGables(height);
  }

  /** The triangles at both ends. */
  addGables(height) {
    const { lot, plaster, skins, top } = this;
    const { d: depth, w: width } = lot;
    for (const side of [-1, 1]) {
      const along = (side * width) / 2;
      const corners = [
        this.at(along, top, 0),
        this.at(along, top, -depth),
        this.at(along, top + height - 0.03, -depth / 2),
      ];
      const uvs = [
        [0, top / PLASTER_SIZE],
        [depth / PLASTER_SIZE, top / PLASTER_SIZE],
        [depth / PLASTER_SIZE / 2, (top + height) / PLASTER_SIZE],
      ];
      if (side < 0) {
        corners.reverse();
        uvs.reverse();
      }

      skins.wall.fan(corners, this.dir(side, 0, 0), plaster, uvs);
    }
  }

  /** And an aerial, for the few television sets there are. */
  addChimneys() {
    const { iron, lot, random, top } = this;
    const { d: depth, w: width } = lot;
    const onRoof = this.standingAt(depth * 0.62);
    for (let i = 0; i < 1 + Math.floor(random() * 2.5); i++) {
      const along = width * (0.12 + random() * 0.76);
      const up = [top, top + 2 + random() * 0.7];
      const color = this.color(this.pick(['#9a6a52', '#a89a84']), 'stone');
      this.box(onRoof, [along - 0.28, along + 0.28], up, [-0.5, 0], color);
    }

    if (random() >= 0.5) {
      return;
    }

    const along = width * (0.2 + random() * 0.6);
    const tip = top + 3.6 + random();
    this.box(onRoof, [along - 0.022, along + 0.022], [top, tip], [-0.04, 0], iron);
    for (const [below, half] of [
      [0, 0.62],
      [0.24, 0.5],
      [0.46, 0.4],
    ]) {
      const up = [tip - 0.1 - below, tip - 0.075 - below];
      this.box(onRoof, [along - half, along + half], up, [-0.03, 0], iron);
    }
  }

  // ---------- windows

  /** Only as low as anybody can see, and none at the back. */
  addWindows() {
    const { lot, random, sides } = this;
    const lowest = lot.isFar ? lot.floors - 3 : 0;
    const spacing = 2.5 + random() * 0.6;
    const balconies = random() < 0.5 ? Math.floor(random() * 3) : -1; // every third column
    for (const side of sides) {
      if (side.isBack || (!side.isFront && random() < 0.3)) {
        continue;
      }

      const columns = Math.max(1, Math.floor((side.length - 0.8) / spacing));
      const step = side.length / columns;
      for (let floor = lowest; floor < lot.floors; floor++) {
        for (let column = 0; column < columns; column++) {
          const hasBalcony = side.isFront && column % 3 === balconies;
          this.addWindow(side, step * (column + 0.5), { column, floor, hasBalcony });
        }
      }
    }
  }

  addWindow(side, middle, { column, floor, hasBalcony }) {
    const { isDark, lampDice, lot, random, shutterWood, stone, washing } = this;
    const foot = GROUND_FLOOR + floor * STOREY;
    const bottom = foot + (hasBalcony ? 0.08 : 0.9);
    const top = foot + 2.32;
    const left = middle - HALF_WINDOW;
    const right = middle + HALF_WINDOW;
    const luck = random();
    const isShut = random() < 0.16;
    const isLit = isDark && lampDice() < 0.2;
    const shutterLuck = random();
    if (!side.isFront && (column + floor) % 2 && luck < 0.5) {
      return; // the sides have fewer
    }

    this.box(side, [left - 0.1, right + 0.1], [top, top + 0.1], [0, 0.06], stone);
    if (!hasBalcony) {
      this.box(side, [left - 0.14, right + 0.14], [bottom - 0.09, bottom], [0, 0.13], stone);
    }

    if (isShut) {
      this.box(side, [left, right], [bottom, top], [0, 0.035], shutterWood);
    } else {
      this.addGlass(side, middle, [bottom, top], isLit);
      this.addShutters(side, middle, [bottom, top], shutterLuck);
    }

    if (hasBalcony) {
      this.addBalcony(side, middle, bottom);
    } else if (side.isFront && washing && !lot.isFar && floor && luck < 0.2) {
      const [a, b] = [-0.75, 0.75].map((end) =>
        this.at(middle - lot.w / 2 + end, bottom - 0.2, 0.5),
      );
      washing.push({ a, b, n: lot.n });
    }
  }

  addGlass(side, middle, [bottom, top], isLit) {
    const { frame, random } = this;
    const left = middle - HALF_WINDOW;
    const right = middle + HALF_WINDOW;
    const half = (bottom + top) / 2;
    const glass = new T.Color(isLit ? 1 : 0, random(), random()); // for the window shader
    this.panel('pane', side, [left, right], [bottom, top], 0.012, glass);
    for (const [from, to, low, high] of [
      [middle - 0.04, middle + 0.04, bottom, top],
      [left, left + 0.06, bottom, top],
      [right - 0.06, right, bottom, top],
      [left, right, bottom, bottom + 0.07],
      [left, right, top - 0.06, top],
      [left, right, half - 0.018, half + 0.018],
    ]) {
      this.panel('trim', side, [from, to], [low, high], 0.03, frame);
    }
  }

  /** Some have lost one, and some both. */
  addShutters(side, middle, up, luck) {
    const near = HALF_WINDOW + 0.02;
    const far = HALF_WINDOW * 2 + 0.02;
    const out = [0.01, 0.05];
    if (luck > 0.3) {
      this.box(side, [middle - far, middle - near], up, out, this.shutterWood);
    }

    if (luck > 0.12) {
      this.box(side, [middle + near, middle + far], up, out, this.shutterWood);
    }
  }

  addBalcony(side, middle, bottom) {
    const { iron, random, stone } = this;
    const across = [middle - 1.05, middle + 1.05];
    this.box(side, across, [bottom - 0.16, bottom - 0.02], [0, 0.95], stone);
    for (let i = 0; i <= 8; i++) {
      const bar = middle - 1.02 + i * 0.255;
      const up = [bottom - 0.02, bottom + 0.92];
      this.box(side, [bar - 0.011, bar + 0.011], up, [0.88, 0.902], iron);
    }

    this.box(side, across, [bottom + 0.9, bottom + 0.94], [0.87, 0.915], iron);
    if (random() < 0.35) {
      // a rug or a blanket in the sun
      const rug = [middle - 1, middle - 0.1 - random() * 0.5];
      const cloths = ['#e4dcc8', '#a7665a', '#8796a0', '#c9b27c'];
      const color = this.color(this.pick(cloths), 'cloth');
      this.box(side, rug, [bottom + 0.12, bottom + 0.96], [0.9, 0.93], color);
    }
  }
}

export { buildTenements };
