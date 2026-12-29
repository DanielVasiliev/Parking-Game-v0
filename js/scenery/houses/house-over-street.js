// A room built across the street between two houses, with a vault to drive under. It leans on the
// house walls at both ends. A place is [along, up, out]: from one house to the other, up from the
// street, and out from the middle of the vault. It has two fronts, 1 and -1.

import { LAMPLIGHT, LAMP_OFF, made, paint, shaded, windowGlass } from '../colors.js';
import { Skin } from '../skin.js';
import { spread } from './front.js';

const T = THREE;
const MATERIALS = ['wall', 'roof', 'trim', 'pane', 'glow'];
const HAS_NO_SHADOW = ['pane', 'glow'];
const ARCH_START = 2.45; // metres above the street
const ARCH_TOP = 4.15;
const ROOM_FLOOR = 4.75;
const WALL_TOP = 7.75;
const ROOF_TOP = WALL_TOP + 0.95;
const PIER = 0.13; // how far the stones at both ends stand out
const ARCH_STEPS = 22;
const WEDGES = 17; // stones round the opening
const HALF_WINDOW = 0.42;
const WINDOW = [ROOM_FLOOR + 0.85, ROOM_FLOOR + 0.85 + 1.25];
const GLASS = -0.2; // set back into the wall
const EAVES = 0.42;
const OVERLAP = 0.2; // metres into the houses at both ends
const TILE_WIDTH = 0.215;
const PLASTER_SIZE = 6; // metres that the picture of plaster covers
const TILES_SIZE = 3.6;

const PLASTER = paint('#c08e63');
const INSIDE = shaded(PLASTER, 0.82);
const STONE = made('stone', '#a89a80');
const WOOD = made('wood', '#5d4030');
const SHUTTER = made('wood', '#46594a');
const IRON = made('metal', '#201f1c');
const TILES = new T.Color(0.82, 0.8, 0.78);

/**
 * "options" is { city, random, isDark, lights, materials }, "place" from the town's data. Gives
 * { root, near }: "near" tells how far a point is from it.
 */
function buildHouseOverStreet(options, place) {
  const house = new HouseOverStreet(options, place);
  house.build();
  const [x, z] = house.center;
  return {
    root: house.finish(options.materials),
    near: (pointX, pointZ) => Math.hypot(pointX - x, pointZ - z),
  };
}

class HouseOverStreet {
  constructor({ city, isDark, lights, random }, { a, b, deep }) {
    this.isDark = isDark;
    this.lights = lights;
    this.random = random;
    this.start = a;
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.u = [(b[0] - a[0]) / this.length, (b[1] - a[1]) / this.length];
    this.n = [-this.u[1], this.u[0]];
    this.half = deep / 2;
    this.halfSpan = this.length / 2 - PIER;
    this.center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    this.street = city.ground(...this.center);
    this.skins = Object.fromEntries(MATERIALS.map((material) => [material, new Skin()]));
    for (const material of ['wall', 'trim', 'pane']) {
      this.skins[material].foot = this.street;
      this.skins[material].top = WALL_TOP;
    }
  }

  build() {
    this.addVault();
    this.addPiers();
    for (const front of [-1, 1]) {
      this.addFrontWall(front);
      this.addWedges(front);
      this.addRoom(front);
      this.addRoof(front);
    }

    this.addRidgeAndEnds();
    this.addLantern();
  }

  finish(materials) {
    const root = new T.Group();
    for (const material of MATERIALS) {
      const skin = this.skins[material];
      if (skin.triangles.length) {
        root.add(skin.mesh(materials[material], !HAS_NO_SHADOW.includes(material)));
      }
    }

    return root;
  }

  // ---------- tools

  at([along, up, out]) {
    const { n, start, street, u } = this;
    return [
      start[0] + u[0] * along + n[0] * out,
      street + up,
      start[1] + u[1] * along + n[1] * out,
    ];
  }

  dir([along, up, out]) {
    const { n, u } = this;
    const length = Math.hypot(along, up, out) || 1;
    return [
      (u[0] * along + n[0] * out) / length,
      up / length,
      (u[1] * along + n[1] * out) / length,
    ];
  }

  sheet(material, places, normal, color, uv) {
    const isRound = Array.isArray(normal[0]);
    const looks = isRound ? normal.map((one) => this.dir(one)) : this.dir(normal);
    this.skins[material].quadFacing(
      places.map((place) => this.at(place)),
      looks,
      color,
      uv,
    );
  }

  box(material, [left, right], [bottom, top], [back, front], color) {
    const upright = (out) => [
      [left, bottom, out],
      [right, bottom, out],
      [right, top, out],
      [left, top, out],
    ];
    const level = (up) => [
      [left, up, back],
      [right, up, back],
      [right, up, front],
      [left, up, front],
    ];
    const side = (along) => [
      [along, bottom, back],
      [along, bottom, front],
      [along, top, front],
      [along, top, back],
    ];
    this.sheet(material, upright(front), [0, 0, 1], color);
    this.sheet(material, upright(back), [0, 0, -1], color);
    this.sheet(material, level(top), [0, 1, 0], color);
    this.sheet(material, level(bottom), [0, -1, 0], color);
    this.sheet(material, side(left), [-1, 0, 0], color);
    this.sheet(material, side(right), [1, 0, 0], color);
  }

  /** A box on one of the fronts. "from" and "to" are metres in front of its wall. */
  frontBox(front, across, up, [from, to], color) {
    const outs = [front * this.half + front * from, front * this.half + front * to];
    this.box('trim', across, up, [Math.min(...outs), Math.max(...outs)], color);
  }

  /** A place on one of the fronts, "out" metres in front of its wall. */
  onFront(front, along, up, out) {
    return [along, up, front * this.half + front * out];
  }

  // ---------- the vault

  archAngle(i) {
    return Math.PI * (1 - i / ARCH_STEPS);
  }

  /** A point [along, up] of the arch, "wider" metres outside its edge. */
  onArch(angle, wider = 0) {
    return [
      this.length / 2 + Math.cos(angle) * (this.halfSpan + wider),
      ARCH_START + Math.sin(angle) * (ARCH_TOP - ARCH_START + wider),
    ];
  }

  addVault() {
    const { half, halfSpan, skins, street } = this;
    const { foot } = skins.wall;
    skins.wall.foot = street + ARCH_START - 0.3; // it is darkest where it starts
    const normal = (angle) => [
      -Math.cos(angle) * (ARCH_TOP - ARCH_START),
      -Math.sin(angle) * halfSpan,
      0,
    ];
    for (let i = 0; i < ARCH_STEPS; i++) {
      const from = this.archAngle(i);
      const to = this.archAngle(i + 1);
      const normals = [normal(from), normal(to), normal(to), normal(from)];
      for (let j = 0; j < 4; j++) {
        const back = -half + (j * half) / 2;
        const front = back + half / 2;
        const places = [
          [...this.onArch(from), back],
          [...this.onArch(to), back],
          [...this.onArch(to), front],
          [...this.onArch(from), front],
        ];
        const uv = [
          (i / ARCH_STEPS) * 1.15,
          back / PLASTER_SIZE,
          ((i + 1) / ARCH_STEPS) * 1.15,
          front / PLASTER_SIZE,
        ];
        this.sheet('wall', places, normals, INSIDE, uv);
      }
    }

    skins.wall.foot = foot;
  }

  /** The bare stones that it stands on. */
  addPiers() {
    const { half, length, random } = this;
    for (const [left, right, isFirst] of [
      [-0.25, PIER, true],
      [length - PIER, length + 0.25, false],
    ]) {
      const ledge = [left - 0.02, right + (isFirst ? 0.06 : 0.02)];
      const ledgeUp = [ARCH_START - 0.1, ARCH_START + 0.04];
      this.box('trim', [left, right], [-1, ARCH_START], [-half, half], shaded(STONE, 0.8));
      this.box('trim', ledge, ledgeUp, [-half - 0.05, half + 0.05], STONE);
      spread(-0.6, ARCH_START - 0.5, 0.42).forEach((bottom, i) => {
        const uneven = isFirst ? (i % 2) * 0.02 : 0;
        for (const front of [-1, 1]) {
          const across = [left - 0.01, right + 0.015 + uneven];
          const color = shaded(STONE, 0.86 + random() * 0.24);
          this.frontBox(front, across, [bottom + 0.012, bottom + 0.4], [-0.3, 0.03], color);
        }
      });
    }
  }

  // ---------- the fronts

  /** Plaster on one of the fronts. */
  frontPanel(front, [left, right], [bottom, top]) {
    const places = [
      this.onFront(front, left, bottom, 0),
      this.onFront(front, right, bottom, 0),
      this.onFront(front, right, top, 0),
      this.onFront(front, left, top, 0),
    ];
    const shift = front * 0.3; // so that the two fronts differ
    const uv = [
      left / PLASTER_SIZE + shift,
      bottom / PLASTER_SIZE,
      right / PLASTER_SIZE + shift,
      top / PLASTER_SIZE,
    ];
    this.sheet('wall', places, [0, 0, front], PLASTER, uv);
  }

  /** Between the arch and the floor of the room. */
  addFrontWall(front) {
    const { length } = this;
    for (let i = 0; i < ARCH_STEPS; i++) {
      const [left, leftUp] = this.onArch(this.archAngle(i));
      const [right, rightUp] = this.onArch(this.archAngle(i + 1));
      const [first, second] = [
        [left, leftUp],
        [right, rightUp],
      ].map(([along, up]) => [
        this.onFront(front, along, up, 0),
        this.onFront(front, along, ROOM_FLOOR, 0),
      ]);
      const [from, to] = front > 0 ? [first, second] : [second, first];
      const places = [from[0], to[0], to[1], from[1]];
      const uv = [left, leftUp, right, ROOM_FLOOR].map((value) => value / PLASTER_SIZE);
      this.sheet('wall', places, [0, 0, front], PLASTER, uv);
    }

    this.frontPanel(front, [-OVERLAP, PIER], [ARCH_START, ROOM_FLOOR]);
    this.frontPanel(front, [length - PIER, length + OVERLAP], [ARCH_START, ROOM_FLOOR]);
  }

  /** Wedge stones round the opening, with a longer one at the top. */
  addWedges(front) {
    const { random } = this;
    for (let i = 0; i < WEDGES; i++) {
      const isKeystone = i === (WEDGES - 1) / 2;
      const from = (Math.PI * i) / WEDGES + 0.012;
      const to = (Math.PI * (i + 1)) / WEDGES - 0.012;
      const middle = (from + to) / 2;
      const size = isKeystone ? 0.46 : 0.27 + (i % 2) * 0.05;
      const depth = isKeystone ? 0.075 : 0.045;
      const color = shaded(STONE, 0.84 + random() * 0.3);
      const place = (angle, wider, out) => this.onFront(front, ...this.onArch(angle, wider), out);
      const edge = (wider, out) => [place(from, wider, out), place(to, wider, out)];
      const outwards = [Math.cos(middle), Math.sin(middle), 0];
      const inwards = outwards.map((value) => -value);
      const face = [...edge(0, depth), ...edge(size, depth).toReversed()];
      const outside = [...edge(size, 0), ...edge(size, depth).toReversed()];
      const inside = [...edge(0, -0.12), ...edge(0, depth).toReversed()];
      this.sheet('trim', face, [0, 0, front], color);
      this.sheet('trim', outside, outwards, color);
      this.sheet('trim', inside, inwards, shaded(color, 0.85));
      for (const [angle, way] of [
        [from, 1],
        [to, -1],
      ]) {
        const joint = [
          place(angle, 0, 0),
          place(angle, size, 0),
          place(angle, size, depth),
          place(angle, 0, depth),
        ];
        const normal = [Math.sin(angle) * way, -Math.cos(angle) * way, 0];
        this.sheet('trim', joint, normal, shaded(color, 0.8));
      }
    }
  }

  // ---------- the room

  addRoom(front) {
    const { length } = this;
    const [bottom, top] = WINDOW;
    const middles = [length * 0.29, length * 0.71];
    this.frontBox(front, [0, length], [ROOM_FLOOR - 0.02, ROOM_FLOOR + 0.1], [-0.02, 0.09], STONE);
    this.frontBox(front, [0, length], [ROOM_FLOOR - 0.1, ROOM_FLOOR - 0.02], [-0.02, 0.05], STONE);
    let from = -OVERLAP;
    for (const middle of middles) {
      const left = middle - HALF_WINDOW;
      const right = middle + HALF_WINDOW;
      this.frontPanel(front, [from, left], [ROOM_FLOOR, WALL_TOP]);
      this.frontPanel(front, [left, right], [ROOM_FLOOR, bottom]);
      this.frontPanel(front, [left, right], [top, WALL_TOP]);
      from = right;
    }

    this.frontPanel(front, [from, length + OVERLAP], [ROOM_FLOOR, WALL_TOP]);
    middles.forEach((middle, i) => {
      const isLit = this.isDark && (i + (front > 0)) % 2 === 1;
      const isShut = !isLit && i === (front > 0 ? 1 : 0);
      this.addWindow(front, middle, isLit);
      this.addShutters(front, middle, isShut);
    });
  }

  addWindow(front, middle, isLit) {
    const [bottom, top] = WINDOW;
    const left = middle - HALF_WINDOW;
    const right = middle + HALF_WINDOW;
    this.lineWindow(front, left, right);
    const [from, to] = front > 0 ? [left, right] : [right, left];
    const glass = [
      this.onFront(front, from, bottom, GLASS),
      this.onFront(front, to, bottom, GLASS),
      this.onFront(front, to, top, GLASS),
      this.onFront(front, from, top, GLASS),
    ];
    this.sheet('pane', glass, [0, 0, front], windowGlass(isLit, 0.3, this.random()));
    for (const [barLeft, barRight, low, high] of [
      [left, left + 0.05, bottom, top],
      [right - 0.05, right, bottom, top],
      [middle - 0.025, middle + 0.025, bottom, top],
      [left, right, bottom, bottom + 0.05],
      [left, right, top - 0.05, top],
      [left, right, bottom + 0.78, bottom + 0.81],
    ]) {
      this.frontBox(front, [barLeft, barRight], [low, high], [GLASS, GLASS + 0.045], WOOD);
    }

    const frame = [-0.02, 0.035];
    this.frontBox(front, [left - 0.1, right + 0.1], [bottom - 0.09, bottom], [-0.02, 0.1], STONE);
    this.frontBox(front, [left - 0.09, left], [bottom, top + 0.09], frame, STONE);
    this.frontBox(front, [right, right + 0.09], [bottom, top + 0.09], frame, STONE);
    this.frontBox(front, [left, right], [top, top + 0.09], frame, STONE);
  }

  /** The four sides of the hole in the wall. */
  lineWindow(front, left, right) {
    const [bottom, top] = WINDOW;
    const deep = (along, up) => this.onFront(front, along, up, GLASS);
    const near = (along, up) => this.onFront(front, along, up, 0);
    for (const [along, way] of [
      [left, 1],
      [right, -1],
    ]) {
      const side = [deep(along, bottom), near(along, bottom), near(along, top), deep(along, top)];
      this.sheet('wall', side, [way, 0, 0], INSIDE);
    }

    for (const [up, way] of [
      [top, -1],
      [bottom, 1],
    ]) {
      const level = [deep(left, up), deep(right, up), near(right, up), near(left, up)];
      this.sheet('wall', level, [0, way, 0], INSIDE);
    }
  }

  addShutters(front, middle, isShut) {
    const width = HALF_WINDOW;
    const bottom = WINDOW[0] + 0.01;
    const top = WINDOW[1] - 0.01;
    const depth = isShut ? -0.06 : 0.045;
    for (const side of [-1, 1]) {
      const along = isShut
        ? middle + (side * width) / 2
        : middle + side * (width + 0.1 + width / 2);
      const left = along - width / 2;
      const right = along + width / 2;
      const board = [left + 0.01, right - 0.01];
      const boardOut = [depth, depth + 0.022];
      this.frontBox(front, board, [bottom, top], boardOut, shaded(SHUTTER, 0.7));
      for (const post of [left + 0.03, right - 0.03]) {
        const across = [post - 0.03, post + 0.03];
        this.frontBox(front, across, [bottom, top], [depth, depth + 0.045], SHUTTER);
      }

      for (const slat of spread(WINDOW[0] + 0.04, WINDOW[1] - 0.04, 0.062)) {
        const across = [left + 0.05, right - 0.05];
        const out = [depth + 0.012, depth + 0.04];
        this.frontBox(front, across, [slat, slat + 0.038], out, SHUTTER);
      }
    }
  }

  // ---------- the roof

  /** The height of the roof, "out" metres in front of the wall. */
  roofAt(out) {
    const { half } = this;
    const edge = WALL_TOP + 0.03;
    return edge + (ROOF_TOP - WALL_TOP - 0.03) * (1 - (half + out) / (half + EAVES));
  }

  addRoof(front) {
    const { half, length } = this;
    const left = -OVERLAP;
    const right = length + OVERLAP;
    const moulding = [WALL_TOP - 0.16, WALL_TOP - 0.06];
    this.frontBox(front, [-0.1, length + 0.1], moulding, [-0.02, 0.07], STONE);
    for (const beam of spread(0.15, length, 0.42)) {
      const up = [WALL_TOP - 0.08, WALL_TOP + 0.02];
      this.frontBox(front, [beam - 0.035, beam + 0.035], up, [0, 0.36], WOOD);
    }

    const edge = this.roofAt(EAVES);
    const slope = [
      this.onFront(front, left, edge, EAVES),
      this.onFront(front, right, edge, EAVES),
      this.onFront(front, right, ROOF_TOP, -half),
      this.onFront(front, left, ROOF_TOP, -half),
    ];
    const normal = [0, half + EAVES, front * (ROOF_TOP - WALL_TOP)];
    this.sheet('roof', slope, normal, TILES, [0, 0, length / TILES_SIZE, 0.6]);
    const underside = [
      this.onFront(front, left, edge - 0.03, EAVES),
      this.onFront(front, right, edge - 0.03, EAVES),
      this.onFront(front, right, WALL_TOP, 0),
      this.onFront(front, left, WALL_TOP, 0),
    ];
    this.sheet('trim', underside, [0, -1, 0], shaded(WOOD, 1.2));
    const count = Math.round((right - left) / TILE_WIDTH);
    const width = (length + 0.4) / count;
    for (let i = 0; i < count; i++) {
      this.addTile(front, left + width * (i + 0.5), width * 0.43);
    }
  }

  /** One row of tiles that lie behind each other, as half a tube. */
  addTile(front, along, radius) {
    const { half, random } = this;
    const color = shaded(TILES, 0.78 + random() * 0.4);
    const edge = 0.44 + random() * 0.03;
    const place = (angle, out, size) =>
      this.onFront(
        front,
        along + Math.cos(angle) * radius * size,
        this.roofAt(out) + Math.sin(angle) * radius * 0.9 * size,
        out,
      );
    const normal = (angle) => [Math.cos(angle), Math.sin(angle), front * 0.25];
    const u = along / TILES_SIZE;
    for (let i = 0; i < 4; i++) {
      const from = (Math.PI * i) / 4;
      const to = from + Math.PI / 4;
      const outside = [
        place(from, edge, 1.05),
        place(to, edge, 1.05),
        place(to, -half, 0.9),
        place(from, -half, 0.9),
      ];
      const end = [
        place(from, edge, 0.72),
        place(to, edge, 0.72),
        place(to, edge, 1.05),
        place(from, edge, 1.05),
      ];
      const normals = [normal(from), normal(to), normal(to), normal(from)];
      this.sheet('roof', outside, normals, color, [u + i * 0.03, 0, u + i * 0.03 + 0.03, 0.5]);
      this.sheet('roof', end, [0, 0, front], shaded(color, 0.7), [u, 0.1, u + 0.02, 0.12]);
    }
  }

  addRidgeAndEnds() {
    const { half, length } = this;
    const ends = [-OVERLAP, length + OVERLAP];
    const ridge = new T.Color(0.7, 0.66, 0.62);
    this.box('roof', ends, [WALL_TOP + 0.9, WALL_TOP + 1.03], [-0.12, 0.12], ridge);
    ends.forEach((along, i) => {
      const wall = [
        [along, 3, -half],
        [along, 3, half],
        [along, WALL_TOP, half],
        [along, WALL_TOP, -half],
      ];
      this.sheet('wall', wall, [i ? 1 : -1, 0, 0], PLASTER);
    });
    for (const rod of [length * 0.3, length * 0.75]) {
      const up = [ROOM_FLOOR - 0.42, ROOM_FLOOR - 0.32]; // iron rods hold the walls together
      this.box('trim', [rod - 0.05, rod + 0.05], up, [-half - 0.05, half + 0.05], IRON);
    }
  }

  /** It hangs from the top of the vault. */
  addLantern() {
    const along = this.length / 2;
    const foot = ARCH_TOP - 0.95;
    const plate = (half, from, to, color = IRON, material = 'trim') => {
      const across = [along - half, along + half];
      this.box(material, across, [foot + from, foot + to], [-half, half], color);
    };

    this.box('trim', [along - 0.008, along + 0.008], [foot + 0.4, ARCH_TOP], [-0.008, 0.008], IRON);
    plate(0.13, 0.36, 0.4);
    plate(0.08, 0.4, 0.46);
    plate(0.09, -0.03, 0);
    for (const [side, out] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const post = along + side * 0.1;
      const depth = [out * 0.1 - 0.009, out * 0.1 + 0.009];
      this.box('trim', [post - 0.009, post + 0.009], [foot, foot + 0.36], depth, IRON);
    }

    plate(0.085, 0.01, 0.35, paint(this.isDark ? LAMPLIGHT : LAMP_OFF), 'glow');
    this.lights.push({
      p: this.at([along, foot + 0.15, 0]),
      wall: this.at([along, ARCH_TOP, 0]),
      n: [0, 0, 0],
    });
  }
}

export { buildHouseOverStreet };
