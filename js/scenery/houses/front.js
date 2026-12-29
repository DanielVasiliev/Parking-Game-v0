// The tools that build the front of a house on one wall of a street, out of flat faces. A place is
// [along, up, out]: metres along the wall, up from the foot of the house, and out towards the
// street. A material is one of 'wall' (plaster), 'roof', 'trim' (stone, wood, iron), 'pane' (window
// glass) and 'glow' (lamps).

import { shaded } from '../colors.js';

const T = THREE;
const PLASTER_SIZE = 6; // metres that the picture of plaster covers
const FULL_TURN = Math.PI * 2;

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

class Front {
  /**
   * "wall" is from js/town/walls.js, "skins" has one for each material, "foot" is the height of the
   * street, and "plasterShift" moves the picture of the plaster.
   */
  constructor(wall, skins, foot, plasterShift) {
    this.wall = wall;
    this.skins = skins;
    this.foot = foot;
    this.plasterShift = plasterShift;
    // On some walls "along" runs to the left as one looks at them. There all corners go the other
    // way round.
    this.isMirrored = Math.sign(wall.u[0] * wall.n[1] - wall.u[1] * wall.n[0]) < 0;
  }

  /** A place in the town as [x, z]. */
  pointAt(along) {
    const { a, u } = this.wall;
    return [a[0] + u[0] * along, a[1] + u[1] * along];
  }

  at(along, up, out) {
    const { a, n, u } = this.wall;
    return [a[0] + u[0] * along + n[0] * out, this.foot + up, a[1] + u[1] * along + n[1] * out];
  }

  /** A direction in the town, with length 1. */
  dir(along, up, out) {
    const { n, u } = this.wall;
    const length = Math.sqrt(along * along + up * up + out * out) || 1; // faster than hypot
    return [
      (u[0] * along + n[0] * out) / length,
      up / length,
      (u[1] * along + n[1] * out) / length,
    ];
  }

  // ---------- faces

  /**
   * A face with four corners: left to right below, then right to left above, as seen from where it
   * looks. "normal" is one direction, or one for each corner of a round shape.
   */
  sheet(material, places, normal, color, uv) {
    const corners = places.map(([along, up, out]) => this.at(along, up, out));
    const isRound = Array.isArray(normal[0]);
    const looks = isRound
      ? normal.map(([along, up, out]) => this.dir(along, up, out))
      : this.dir(normal[0], normal[1], normal[2]);
    this.quad(material, corners, looks, color, uv);
  }

  /** The same with places and directions in the town. */
  quad(material, [a, b, c, d], looks, color, uv) {
    const skin = this.skins[material];
    if (!this.isMirrored) {
      skin.quad(a, b, c, d, looks, color, uv);
      return;
    }

    const isRound = Array.isArray(looks[0]);
    const mirrored = isRound ? [looks[1], looks[0], looks[3], looks[2]] : looks;
    skin.quad(b, a, d, c, mirrored, color, uv && [uv[2], uv[1], uv[0], uv[3]]);
  }

  /** The part of the picture of plaster for this place, so that it runs on over the whole wall. */
  plasterAt([left, right], [bottom, top]) {
    const [shiftAlong, shiftUp] = this.plasterShift;
    const start = this.wall.a[0];
    return [
      (left + start) / PLASTER_SIZE + shiftAlong,
      bottom / PLASTER_SIZE + shiftUp,
      (right + start) / PLASTER_SIZE + shiftAlong,
      top / PLASTER_SIZE + shiftUp,
    ];
  }

  /** An upright face that looks at the street. */
  panel(material, across, up, out, color, uv = this.plasterAt(across, up)) {
    const [left, right] = across;
    const [bottom, top] = up;
    const places = [
      [left, bottom, out],
      [right, bottom, out],
      [right, top, out],
      [left, top, out],
    ];
    this.sheet(material, places, [0, 0, 1], color, uv);
  }

  /** "sides" names the faces to make: left, right, top, bottom, front. The back never shows. */
  box(material, across, up, [back, front], color, sides = 'lrtbf') {
    const [left, right] = across;
    const [bottom, top] = up;
    if (sides.includes('f')) {
      this.panel(material, across, up, front, color);
    }

    if (sides.includes('t')) {
      const places = [
        [left, top, front],
        [right, top, front],
        [right, top, back],
        [left, top, back],
      ];
      this.sheet(material, places, [0, 1, 0], color);
    }

    if (sides.includes('b')) {
      const places = [
        [left, bottom, back],
        [right, bottom, back],
        [right, bottom, front],
        [left, bottom, front],
      ];
      this.sheet(material, places, [0, -1, 0], color);
    }

    if (sides.includes('r')) {
      this.sheet(material, upright(right, up, front, back), [1, 0, 0], color);
    }

    if (sides.includes('l')) {
      this.sheet(material, upright(left, up, back, front), [-1, 0, 0], color);
    }
  }

  /** Boxes that stand side by side, with their middle at each of "alongs". */
  posts(alongs, halfWidth, up, out, color, sides) {
    for (const along of alongs) {
      this.box('trim', [along - halfWidth, along + halfWidth], up, out, color, sides);
    }
  }

  // ---------- round things

  /** A round bar between two places. */
  tube(from, to, radius, color, facesRound = 6, material = 'trim') {
    const reach = to.map((value, i) => value - from[i]);
    const length = Math.hypot(...reach);
    const forward = reach.map((value) => value / length);
    const side = cross(Math.abs(forward[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], forward);
    const sideLength = Math.hypot(...side);
    const x = side.map((value) => value / sideLength);
    const y = cross(forward, x);
    const around = (i) => {
      const angle = (i / facesRound) * FULL_TURN;
      return [0, 1, 2].map((axis) => x[axis] * Math.cos(angle) + y[axis] * Math.sin(angle));
    };

    const beside = (place, offset) => place.map((value, i) => value + offset[i] * radius);
    const edgeAt = (i) => {
      const looks = around(i);
      return { looks, start: beside(from, looks), end: beside(to, looks) };
    };

    let a = edgeAt(0);
    for (let i = 1; i <= facesRound; i++) {
      const b = edgeAt(i);
      const places = [a.start, b.start, b.end, a.end];
      this.sheet(material, places, [a.looks, b.looks, b.looks, a.looks], color);
      a = b;
    }
  }

  /** Half a ball, such as a door knob or a bell push. */
  knob([along, up, out], radius, color) {
    for (let i = 0; i < 8; i++) {
      for (const [size0, high0, size1, high1] of [
        [1, 0, 0.72, 0.7],
        [0.72, 0.7, 0, 1],
      ]) {
        const from = (i / 8) * 6.283;
        const to = ((i + 1) / 8) * 6.283;
        const place = (angle, size, high) => [
          along + Math.cos(angle) * radius * size,
          up + Math.sin(angle) * radius * size,
          out + high * radius,
        ];
        const looks = (angle, size, high) => [Math.cos(angle) * size, Math.sin(angle) * size, high];
        this.sheet(
          'trim',
          [
            place(from, size0, high0),
            place(to, size0, high0),
            place(to, size1, high1),
            place(from, size1, high1),
          ],
          [
            looks(from, size0, high0),
            looks(to, size0, high0),
            looks(to, size1, high1 + 0.01),
            looks(from, size1, high1 + 0.01),
          ],
          color,
        );
      }
    }
  }

  // ---------- openings: { left, right, bottom, top }

  /** The sides and the floor of an opening in the wall, down to "depth". */
  lineOpening({ bottom, left, right, top, isArch }, depth, material, color) {
    const up = [bottom, top];
    const sideUv = this.plasterAt([0, depth], up);
    const levelUv = this.plasterAt([left, right], [0, depth]);
    this.sheet(material, upright(left, up, 0, -depth), [1, 0, 0], color, sideUv);
    this.sheet(material, upright(right, up, -depth, 0), [-1, 0, 0], color, sideUv);
    const floor = [
      [left, bottom, 0],
      [right, bottom, 0],
      [right, bottom, -depth],
      [left, bottom, -depth],
    ];
    this.sheet(material, floor, [0, 1, 0], color, levelUv);
    if (!isArch) {
      const ceiling = [
        [left, top, -depth],
        [right, top, -depth],
        [right, top, 0],
        [left, top, 0],
      ];
      this.sheet(material, ceiling, [0, -1, 0], shaded(color, 0.7), levelUv);
    }
  }

  /**
   * Boards or metal sheets that run up and down, "width" metres wide, each with a shade of its own.
   */
  clad([left, right], [bottom, top], out, color, width, seed) {
    for (let i = Math.floor(left / width); i * width < right; i++) {
      const from = Math.max(left, i * width);
      const to = Math.min(right, (i + 1) * width);
      const number = Math.sin(i * 91.7 + seed) * 43.7;
      const shade = shaded(color, 0.78 + 0.4 * (number - Math.floor(number)));
      if (to - from > 0.004) {
        const places = [
          [to, bottom, out],
          [to, top, out],
          [from, top, out],
          [from, bottom, out],
        ];
        this.sheet('trim', places, [0, 0, 1], shade, [0, 0, 1, (to - from) / 0.82]);
      }
    }
  }

  /** Glass for the window shader: is a lamp on behind it, which curtain, and its own chance. */
  glass(across, up, out, isLit, curtain, chance) {
    const color = new T.Color(isLit ? 1 : 0, curtain, chance);
    this.panel('pane', across, up, out, color, [0, 0, 1, 1]);
  }
}

/** A list of numbers from "from" up to, but not including, "to". */
function spread(from, to, step) {
  const list = [];
  for (let value = from; value < to; value += step) {
    list.push(value);
  }

  return list;
}

/** The corners of an upright face across the wall, from one distance to the other. */
const upright = (along, [bottom, top], from, to) => [
  [along, bottom, from],
  [along, bottom, to],
  [along, top, to],
  [along, top, from],
];

export { Front, spread, upright };
