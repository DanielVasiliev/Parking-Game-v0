// Washing hung out to dry: at the windows, across the courtyards and across the alleys.

import { anyOf } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';
import { washing } from './washing.js';

const T = THREE;
const ROPE = '#cfc8b8';
const POST = '#5e4c3a';
const PEG = '#a88a5c';
const SAG = 0.16; // metres in the middle of a long line
const WHITE_SHEETS = ['#f0ebdf', '#e8e2d2', '#ece4d0'];
const ALLEY_COLORS = ['#e9e2d2', '#b9685a', '#8398a4', '#d3b77e', '#efe9db', '#7d8c74', '#c9a09a'];
const WINDOW_COLORS = [
  '#f0ebdf',
  '#e8e2d2',
  '#b9685a',
  '#8398a4',
  '#d3b77e',
  '#efe9db',
  '#7d8c74',
  '#c9a09a',
];
const ON_ALLEY_LINE = ['sheet', 'sheet', 'shirt', 'towel', 'towel', 'socks'];
const ON_YARD_LINE = ['sheet', 'sheet', 'shirt', 'towel'];
const AT_WINDOW = ['shirt', 'towel', 'towel', 'socks', 'shirt'];

/** How wide a piece is, in metres. Only sheets and towels differ from each other. */
function widthOf(kind, random, { sheet, shirt, socks, towel }) {
  const [width, more] = { sheet, shirt, socks, towel }[kind];
  return more ? width + random() * more : width;
}

/**
 * In front of a window, or on a "cord" across a courtyard. "line" comes from the houses: "a" and
 * "b" are its ends, "n" points away from the wall. Its "group" is where people take pieces off.
 */
function hangAtHouse(line, random, material) {
  const { a, b, cord, n } = line;
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const along = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
  const isTurned = along[0] * n[1] - along[1] * n[0] < 0; // it has to face the street
  const group = new T.Group();
  group.position.set(...(isTurned ? b : a));
  group.rotation.y = -Math.atan2(isTurned ? -along[1] : along[1], isTurned ? -along[0] : along[0]);
  if (cord) {
    const rope = new Shapes().box(length / 2, 0, 0, length, 0.012, 0.012, ROPE);
    group.add(new T.Mesh(rope.geometry(), material));
  }

  const widths = { sheet: [1.1, 0.4], shirt: [0.56], socks: [0.3], towel: [0.36, 0.16] };
  let start = cord ? 0.9 : 0.06 + random() * 0.15;
  while (start < length - 0.3) {
    const kind = anyOf(cord ? ON_YARD_LINE : AT_WINDOW, random);
    const width = Math.min(length - start - 0.04, widthOf(kind, random, widths));
    if (width < 0.25) {
      break;
    }

    const cloth = washing(kind, width, random, anyOf(WINDOW_COLORS, random));
    cloth.position.x = start;
    group.add(cloth);
    start += width + 0.03 + random() * (cord ? 0.5 : 0.1);
  }

  line.group = group;
  return group;
}

/** The rope in short straight pieces, and the posts that hold it where there is no wall. */
function addRope(shapes, { height, length, posts, sagAt }) {
  const PIECES = 14;
  for (let i = 0; i < PIECES; i++) {
    const from = (length * i) / PIECES;
    const to = (length * (i + 1)) / PIECES;
    const rise = sagAt(to) - sagAt(from);
    const piece = new T.CylinderGeometry(0.006, 0.006, Math.hypot(to - from, rise), 5);
    const matrix = new T.Matrix4()
      .makeRotationZ(-Math.PI / 2 + Math.atan2(rise, to - from))
      .setPosition((from + to) / 2, (sagAt(from) + sagAt(to)) / 2, 0);
    shapes.add(piece, ROPE, matrix);
  }

  posts?.forEach((hasPost, i) => {
    if (hasPost) {
      const post = new T.CylinderGeometry(0.045, 0.06, height + 0.5, 7);
      const matrix = new T.Matrix4().makeTranslation(i ? length : 0, -height / 2 - 0.15, 0);
      shapes.madeOf('wood').add(post, POST, matrix).madeOf();
    }
  });
}

/** The upper edge of a piece of cloth hangs down with the rope. */
function sagWithRope(cloth, start, sagAt) {
  const { array } = cloth.geometry.attributes.position;
  for (let i = 0; i < array.length; i += 3) {
    array[i + 1] += sagAt(start + array[i]);
  }
}

/** Across an alley: "prop" has the ends "a" and "b" as [x, z]. In bad weather the line is empty. */
function hangAcrossAlley(prop, { city, isDry, material, random }) {
  const { a, b, posts } = prop;
  const height = prop.high || 5.4;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const sagAt = (along) => -SAG * (1 - ((2 * along) / length - 1) ** 2);
  const group = new T.Group();
  group.position.set(a[0], city.smooth(a[0], a[1]) + height, a[1]);
  group.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const shapes = new Shapes();
  addRope(shapes, { height, length, posts, sagAt });
  const widths = { sheet: [0.95, 0.5], shirt: [0.62], socks: [0.34], towel: [0.42, 0.14] };
  let start = 0.45;
  while (isDry && start < length - 0.75) {
    const kind = anyOf(ON_ALLEY_LINE, random);
    const width = widthOf(kind, random, widths);
    if (start + width > length - 0.3) {
      break;
    }

    const color = anyOf(kind === 'sheet' ? WHITE_SHEETS : ALLEY_COLORS, random);
    const cloth = washing(kind, width, random, color);
    cloth.position.set(start, 0, 0);
    sagWithRope(cloth, start, sagAt);
    group.add(cloth);
    for (const peg of [0.04, width - 0.04]) {
      shapes.box(start + peg, sagAt(start + peg) - 0.012, 0, 0.014, 0.06, 0.02, PEG);
    }

    start += width + 0.07 + random() * 0.2;
  }

  group.add(new T.Mesh(shapes.geometry(), material));
  return group;
}

export { hangAcrossAlley, hangAtHouse };
