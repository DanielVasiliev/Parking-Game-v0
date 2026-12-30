// Building blocks for the delivery trucks: rounded sheet metal, windows, wheels, lamps, crates. The
// front of a truck looks towards -z, and "along" is measured in metres from its front bumper.

import { shadeFaces } from '../../scenery/dents.js';
import { Shapes, placeAt } from '../shapes.js';

const T = THREE;
const SIDES = [-1, 1];
const RUBBER = '#1c1a18';
const CHROME = '#aaa89d';
const DARK = '#100f0e';
const LENS = '#e6e1cf';
const RED_LENS = '#7d1f17';
const ORANGE_LENS = '#b8742e';

/** A path through [along, up, radius] with round corners. */
function roundPath(path, points) {
  points.forEach(([along, up, radius = 0], i) => {
    const towards = (other) => {
      const [x, y] = other ?? [along, up];
      const length = Math.hypot(x - along, y - up) || 1;
      const part = Math.min(radius / length, 0.5);
      return [along + (x - along) * part, up + (y - up) * part];
    };

    const start = towards(points[i - 1]);
    if (i) {
      path.lineTo(...start);
    } else {
      path.moveTo(...start);
    }

    if (radius) {
      path.quadraticCurveTo(along, up, ...towards(points[i + 1]));
    }
  });
}

/** Cuts triangles in two at a height, so that a body can have two colours. */
function cutAt(height, corners) {
  const parts = [];
  for (const isAbove of [false, true]) {
    const outline = [];
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % 3];
      const isIn = corner[1] >= height === isAbove;
      const isNextIn = next[1] >= height === isAbove;
      if (isIn) {
        outline.push(corner);
      }

      if (isIn !== isNextIn) {
        const part = (height - corner[1]) / (next[1] - corner[1]);
        outline.push(corner.map((value, axis) => value + (next[axis] - value) * part));
      }
    });
    for (let i = 2; i < outline.length; i++) {
      parts.push({ isAbove, corners: [outline[0], outline[i - 1], outline[i]] });
    }
  }

  return parts;
}

class TruckShapes {
  constructor({ length, width }) {
    this.length = length;
    this.width = width;
    this.front = -length / 2;
    this.metal = { positions: [], colors: [] }; // painted, with the gloss of a car
    this.flat = []; // points of its flat sides: [number, x, up] with the way they face
    this.trim = new Shapes(); // everything else
    this.panes = []; // of glass, as four corners each
  }

  // ---------- sheet metal

  /**
   * Sheet metal with the outline "points" seen from the side, from the front bumper over the roof to
   * the back, see roundPath. "low" is its lower edge, with an arch cut out around each axle.
   *   width, x      across the truck, and where its middle is
   *   edge          radius of the edges along both sides
   *   lean          how much narrower it gets with each metre of height
   *   upper, waist  a second colour from that height on
   */
  body(points, options) {
    const { color, edge = 0.1, lean = 0, upper = color, waist = 99, width, x = 0 } = options;
    const low = points[0][1];
    const outline = new T.Shape();
    roundPath(outline, points);
    this.cutArches(outline, points, low, options);
    outline.closePath();
    const shape = new T.ExtrudeGeometry(outline, {
      depth: width - 2 * edge,
      curveSegments: 5,
      bevelSize: edge,
      bevelThickness: edge,
      bevelOffset: -edge,
      bevelSegments: 4,
    });
    const { position } = shape.attributes;
    const halfAt = (up) => (width / 2) * (1 - lean * (up - low));
    const placeOf = (i) => {
      const up = position.getY(i);
      const across = -(position.getZ(i) - width / 2 + edge) * (1 - lean * (up - low));
      return [x + across, up, this.front + position.getX(i)];
    };

    const tones = [new T.Color(color), new T.Color(upper)];
    for (let i = 0; i < position.count; i += 3) {
      for (const part of cutAt(waist, [placeOf(i), placeOf(i + 1), placeOf(i + 2)])) {
        const { r, g, b } = tones[Number(part.isAbove)];
        for (const corner of part.corners) {
          const across = corner[0] - x;
          if (Math.abs(across) > halfAt(corner[1]) - 0.001) {
            this.flat.push([
              this.metal.positions.length / 3,
              Math.sign(across),
              lean * width * 0.5,
            ]);
          }

          this.metal.positions.push(...corner);
          this.metal.colors.push(r, g, b);
        }
      }
    }

    shape.dispose();
    return halfAt; // half the width at a height
  }

  /** Back along the lower edge, over the wheels. */
  cutArches(outline, points, low, { arch = 0, axles = [] }) {
    const isInside = (along) => along > points[0][0] && along < points.at(-1)[0];
    for (const along of axles.filter(isInside).reverse()) {
      outline.lineTo(along + arch, low);
      outline.absarc(along, low, arch, 0, Math.PI, false);
    }
  }

  /** A skin over cross-sections from front to back; each is a list of [x, up]. */
  skin(sections, color) {
    const positions = [];
    const triangles = [];
    const row = sections[0].points.length;
    sections.forEach(({ along, points }, i) => {
      points.forEach(([x, up], j) => {
        positions.push(x, up, this.front + along);
        if (i && j) {
          const at = i * row + j;
          triangles.push(at, at - row, at - 1, at - 1, at - row, at - row - 1);
        }
      });
    });
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.setIndex(triangles);
    shape.computeVertexNormals();
    this.trim.add(shape, color);
  }

  // ---------- glass

  /** A window in the side, narrower towards the top by "slant" at its front edge. */
  sideWindow(halfAt, [from, to], [low, high], slant = 0) {
    for (const side of SIDES) {
      const at = (along, up, out) => [side * (halfAt(up) + out), up, this.front + along];
      this.pane([
        at(from, low, 0.008),
        at(to, low, 0.008),
        at(to, high, 0.008),
        at(from + slant, high, 0.008),
      ]);
    }
  }

  /** In the front: "foot" and "head" are [along, up]. */
  windscreen([foot, head], xs) {
    const [forwards, upwards] = [head[1] - foot[1], head[0] - foot[0]];
    const length = Math.hypot(forwards, upwards);
    const at = (x, [along, up]) => [
      x,
      up + (upwards / length) * 0.012,
      this.front + along - (forwards / length) * 0.012,
    ];
    for (let i = 1; i < xs.length; i++) {
      const [left, right] = [xs[i - 1] + 0.025, xs[i] - 0.025];
      const narrow = (x) => x * 0.95;
      this.pane([at(right, foot), at(left, foot), at(narrow(left), head), at(narrow(right), head)]);
    }

    this.addWipers(foot, head, xs);
  }

  addWipers(foot, head, xs) {
    const tilt = Math.atan2(head[0] - foot[0], head[1] - foot[1]);
    for (const x of [xs[0] * 0.45, xs.at(-1) * 0.55]) {
      const blade = new T.BoxGeometry(0.012, 0.36, 0.012).translate(0, 0.18, 0);
      const place = [x, foot[1] + 0.02, this.front + foot[0] - 0.028];
      this.trim.add(blade, RUBBER, placeAt(...place, tilt, 0, 0.35));
    }
  }

  /** Four corners in a row around a pane, with a rubber seal. */
  pane(corners) {
    this.panes.push(corners);
    corners.forEach((corner, i) => {
      this.bar(corner, corners[(i + 1) % 4], 0.016, RUBBER);
    });
  }

  // ---------- small parts

  /** A round rod between two places [x, y, z]. */
  bar(from, to, radius, color, sides = 6) {
    const start = new T.Vector3(...from);
    const way = new T.Vector3(...to).sub(start);
    const length = way.length();
    const turn = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      way.divideScalar(length),
    );
    const rod = new T.CylinderGeometry(radius, radius, length, sides);
    const middle = start.addScaledVector(way, length / 2);
    this.trim.add(rod, color, new T.Matrix4().compose(middle, turn, new T.Vector3(1, 1, 1)));
    return this;
  }

  /** A box from one end to the other: [from, to] across, up and along. */
  box([x1, x2], [y1, y2], [z1, z2], color) {
    const middle = [(x1 + x2) / 2, (y1 + y2) / 2, this.front + (z1 + z2) / 2];
    this.trim.box(...middle, x2 - x1, y2 - y1, z2 - z1, color);
    return this;
  }

  /** The same on both sides, "x1" and "x2" counted outwards from the middle. */
  boxes([x1, x2], ...rest) {
    this.box([x1, x2], ...rest);
    return this.box([-x2, -x1], ...rest);
  }

  wheels(axles, radius, half, cap) {
    const { trim } = this;
    const WIDE = 0.17;
    for (const along of axles) {
      const z = this.front + along;
      this.box(
        [-half + 0.05, half - 0.05],
        [radius - 0.05, radius + 0.05],
        [along - 0.05, along + 0.05],
        DARK,
      );
      for (const side of SIDES) {
        const x = side * (half - WIDE / 2);
        const tyre = new T.TorusGeometry(radius - 0.062, 0.062, 8, 22).scale(1, 1, 1.35);
        trim
          .add(tyre, RUBBER, placeAt(x, radius, z, 0, Math.PI / 2))
          .disc(x, radius, z, radius - 0.05, WIDE * 0.75, RUBBER, 'x', 22)
          .disc(x + side * 0.03, radius, z, radius * 0.62, WIDE * 0.72, cap, 'x', 20)
          .disc(x + side * 0.05, radius, z, radius * 0.5, WIDE * 0.68, '#4c4a45', 'x', 20)
          .disc(x + side * 0.06, radius, z, radius * 0.27, WIDE * 0.75, CHROME, 'x', 14);
      }
    }
  }

  /** Round lamps at the front, at x and height up. */
  headlamps(x, up, along, radius = 0.105) {
    const z = this.front + along;
    this.trim.madeOf();
    for (const side of SIDES) {
      this.trim
        .disc(side * x, up, z, radius + 0.018, 0.1, CHROME, 'z', 20)
        .ball(side * x, up, z - 0.035, radius, LENS, [1, 1, 0.42], 2);
    }
  }

  tailLamps(x, up, along = this.length) {
    const z = this.front + along;
    for (const side of SIDES) {
      this.trim
        .disc(side * x, up, z, 0.045, 0.04, RED_LENS, 'z', 12)
        .disc(side * x, up + 0.1, z, 0.034, 0.04, ORANGE_LENS, 'z', 12);
    }
  }

  mirrors(halfAt, along, up) {
    for (const side of SIDES) {
      const x = side * halfAt(up);
      const z = this.front + along;
      const end = [x + side * 0.17, up + 0.1, z - 0.06];
      this.bar([x, up, z], end, 0.008, CHROME);
      this.trim.box(end[0], end[1] + 0.05, end[2], 0.1, 0.17, 0.022, RUBBER, side * 0.2);
    }
  }

  /** Dark lines around a door in the side, and its handle. "slant" as in sideWindow. */
  door(halfAt, [from, to], [low, high], slant = 0) {
    for (const side of SIDES) {
      const at = (along, up) => [side * (halfAt(up) + 0.001), up, this.front + along];
      const corners = [at(from, low), at(to, low), at(to, high), at(from + slant, high)];
      corners.forEach((corner, i) => this.bar(corner, corners[(i + 1) % 4], 0.005, DARK, 4));
      const [x, y, z] = at(to - 0.13, (low + high) / 2 + 0.02);
      this.trim.box(x + side * 0.02, y, z, 0.02, 0.022, 0.12, CHROME);
    }
  }

  // ---------- loads

  /** A wooden crate of slats, "at" is [x, up, along] of the middle of its floor. */
  crate([x, up, along], color = '#a98a5c', [width, height, depth] = [0.5, 0.24, 0.36]) {
    const z = this.front + along;
    const { trim } = this;
    trim.madeOf('wood').box(x, up + 0.015, z, width, 0.02, depth, color);
    for (const level of [0.28, 0.78]) {
      for (const side of SIDES) {
        const y = up + height * level;
        trim
          .box(x, y, z + (side * depth) / 2, width, height * 0.34, 0.014, color)
          .box(x + (side * width) / 2, y, z, 0.014, height * 0.34, depth, color);
      }
    }

    for (const i of SIDES) {
      for (const j of SIDES) {
        const corner = [x + i * (width / 2 - 0.02), z + j * (depth / 2 - 0.02)];
        trim.box(corner[0], up + height / 2, corner[1], 0.03, height, 0.03, color);
      }
    }

    trim.madeOf();
  }

  // ---------- the result

  metalGeometry() {
    const { colors, positions } = this.metal;
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    shape.setAttribute(
      'normal',
      new T.Float32BufferAttribute(new Float32Array(positions.length), 3),
    );
    const faces = Array.from({ length: positions.length / 9 }, (_, i) => i);
    shadeFaces(shape.attributes, faces, { precision: 500, sharpest: 0.72 });
    // Otherwise the round edges would throw shadows far across the large triangles of the sides.
    for (const [i, x, up] of this.flat) {
      const length = Math.hypot(x, up);
      shape.attributes.normal.setXYZ(i, x / length, up / length, 0);
    }

    return shape;
  }

  glassGeometry() {
    const positions = this.panes.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flat());
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.computeVertexNormals();
    return shape;
  }
}

export { CHROME, DARK, RUBBER, SIDES, TruckShapes };
