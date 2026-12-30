// The rooms of the two kinds of barber. The one in the better streets has marble, mirrors in gold
// frames and a real barber's chair. The one between the shacks has a kitchen chair and a broken
// mirror. x goes along the front with 0 in the middle, and -z into the room. Who works and who waits
// there is in barber-work.js and shop-customers.js, and their places have to fit those here.

import { placeAt } from '../../picture/shapes.js';
import { bottle, chair } from '../furniture.js';
import { barberChair } from './barber-shapes.js';
import { BACK_WALL, picture } from './shop-fittings.js';

const T = THREE;
const TO_LEFT = -Math.PI / 2;
const TO_STREET = Math.PI;
const GOLD = '#b8924a';
const MARBLE = '#e6e2d8';
const WALNUT = '#5a3a26';
const GLASS = '#aebdc0';
const SHINE = '#d3dedd';
const SCENTS = ['#c9973c', '#6f8f5a', '#4f7f96', '#a8503c', '#d8c48a'];

/** Small bottles of cologne and hair lotion, "step" apart along "way" ("x" or "z"). */
function scents(shapes, [x, y, z], count, step, way) {
  for (let i = 0; i < count; i++) {
    const height = 0.13 + (i % 3) * 0.035;
    const [atX, atZ] = way === 'x' ? [x + i * step, z] : [x, z + i * step];
    shapes
      .disc(atX, y + height / 2, atZ, 0.03, height, SCENTS[(i * 3) % SCENTS.length], 'y', 10)
      .disc(atX, y + height + 0.018, atZ, 0.014, 0.036, i % 2 ? GOLD : '#2f2a26', 'y', 8);
  }
}

/** A mirror on the left wall, with a streak of light across it. */
function mirrorOnLeftWall(shapes, wall, z, width, [bottom, top]) {
  const middle = (bottom + top) / 2;
  const height = top - bottom;
  shapes
    .madeOf('metal')
    .box(wall + 0.02, middle, z, 0.04, height + 0.12, width + 0.12, GOLD)
    .madeOf()
    .box(wall + 0.043, middle, z, 0.006, height, width, GLASS);
  for (const [apart, wide] of [
    [-0.16, 0.12],
    [0.02, 0.05],
  ]) {
    const streak = new T.BoxGeometry(0.004, height * 0.92, wide);
    shapes.add(streak, SHINE, placeAt(wall + 0.047, middle, z + apart, 0.25));
  }
}

/** Black and white marble, laid as a chessboard. */
function chessboardFloor(shapes, width) {
  const columns = Math.round(width / 0.37);
  const rows = Math.round(-BACK_WALL / 0.37);
  const wide = width / columns;
  const deep = -BACK_WALL / rows;
  shapes.madeOf('stone');
  for (let i = 0; i < columns; i++) {
    for (let j = i % 2; j < rows; j += 2) {
      const x = (i + 0.5 - columns / 2) * wide;
      shapes.box(x, 0.006, -deep * (j + 0.5), wide, 0.008, deep, '#3a3634');
    }
  }

  shapes.madeOf();
}

function hatStand(shapes, x, z) {
  shapes.madeOf('wood').disc(x, 0.9, z, 0.022, 1.8, WALNUT, 'y', 10);
  shapes.disc(x, 0.03, z, 0.19, 0.05, WALNUT, 'y', 16);
  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + (i * Math.PI) / 2;
    const [outX, outZ] = [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1];
    shapes.box(x + outX, 1.72, z + outZ, 0.2, 0.022, 0.022, WALNUT, -angle);
  }

  shapes
    .madeOf('cloth')
    .disc(x + 0.12, 1.76, z + 0.08, 0.15, 0.014, '#4d4a45', 'y', 18) // somebody's hat
    .disc(x + 0.12, 1.81, z + 0.08, 0.09, 0.1, '#4d4a45', 'y', 16)
    .box(x - 0.1, 1.35, z + 0.07, 0.24, 0.66, 0.12, '#6a5a48') // and coat
    .madeOf();
}

/** The barber in the better streets, who also sells cologne. */
function salone(shapes, width) {
  const left = -width / 2;
  chessboardFloor(shapes, width);

  // dark panels up to the elbows, with a rail on top
  shapes.madeOf('wood').box(0, 0.5, BACK_WALL + 0.02, width, 1, 0.04, WALNUT);
  shapes.box(0, 1.02, BACK_WALL + 0.035, width, 0.05, 0.07, '#7a5236');
  shapes.box(left + 0.02, 0.5, BACK_WALL / 2, 0.04, 1, -BACK_WALL, WALNUT);
  for (let x = left + 0.35; x < width / 2; x += 0.55) {
    shapes.box(x, 0.5, BACK_WALL + 0.045, 0.42, 0.72, 0.015, '#6d472e');
  }

  // the place where he works: a marble shelf with a basin under the large mirror
  shapes
    .madeOf('stone')
    .box(left + 0.2, 0.86, -1.45, 0.36, 0.05, 1.7, MARBLE)
    .box(left + 0.17, 0.72, -1.45, 0.3, 0.24, 0.5, MARBLE)
    .madeOf('metal')
    .disc(left + 0.12, 0.98, -1.45, 0.014, 0.2, '#c9ccc8', 'y', 8)
    .box(left + 0.17, 1.07, -1.45, 0.12, 0.022, 0.03, '#c9ccc8')
    .madeOf();
  mirrorOnLeftWall(shapes, left, -1.45, 1.3, [1.12, 2.02]);
  scents(shapes, [left + 0.16, 0.885, -2.22], 5, 0.09, 'z');
  scents(shapes, [left + 0.16, 0.885, -1.0], 4, 0.09, 'z');
  barberChair(shapes, left + 0.95, -1.45, TO_LEFT, 0.17, { leather: '#7d2b26', enamel: '#ebe6d8' });

  // the cabinet at the back, with more cologne in front of a mirror
  shapes
    .madeOf('wood')
    .box(-0.25, 0.46, BACK_WALL + 0.22, 1.5, 0.92, 0.36, '#6d472e')
    .madeOf('stone')
    .box(-0.25, 0.94, BACK_WALL + 0.22, 1.56, 0.04, 0.4, MARBLE)
    .madeOf('metal')
    .box(-0.25, 1.62, BACK_WALL + 0.02, 1.3, 1.06, 0.04, GOLD)
    .madeOf()
    .box(-0.25, 1.62, BACK_WALL + 0.045, 1.2, 0.96, 0.006, GLASS);
  shapes.box(-0.25, 1.5, BACK_WALL + 0.12, 1.2, 0.02, 0.14, SHINE);
  scents(shapes, [-0.78, 1.51, BACK_WALL + 0.12], 12, 0.096, 'x');
  scents(shapes, [-0.9, 0.96, BACK_WALL + 0.2], 4, 0.1, 'x');
  shapes
    .madeOf('cloth')
    .box(0.3, 1.0, BACK_WALL + 0.22, 0.26, 0.08, 0.2, '#f0ece0') // folded towels
    .box(0.3, 1.07, BACK_WALL + 0.22, 0.25, 0.05, 0.19, '#e2ddcf')
    .madeOf();

  // where the next one waits
  chair(shapes, 0.72, -1.5, TO_STREET - 0.35, WALNUT);
  chair(shapes, 1.35, -1.75, TO_STREET, WALNUT);
  picture(shapes, 1.15, 1.68, 0.5, 0.66, '#8fa08c');
  hatStand(shapes, width / 2 - 0.3, -2.3);
}

/** What is left of a mirror: a corner is gone and a strip of paper holds the crack. */
function brokenMirror(shapes, x, y) {
  const outline = new T.Shape(
    [
      [-0.2, -0.27],
      [0.2, -0.27],
      [0.2, 0.09],
      [0.11, 0.15],
      [0.07, 0.27],
      [-0.2, 0.27],
    ].map((point) => new T.Vector2(...point)),
  );
  const pane = new T.ShapeGeometry(outline);
  pane.deleteAttribute('uv');
  shapes
    .box(x, y, BACK_WALL + 0.02, 0.46, 0.6, 0.025, '#6b5138')
    .add(pane, GLASS, placeAt(x, y, BACK_WALL + 0.036));
  for (const [apartX, apartY, length, turn] of [
    [-0.02, 0.02, 0.44, 0.7],
    [0.06, -0.08, 0.26, -0.5],
    [-0.09, -0.12, 0.2, 2.1],
  ]) {
    const crack = new T.BoxGeometry(length, 0.005, 0.003);
    shapes.add(crack, '#4c5654', placeAt(x + apartX, y + apartY, BACK_WALL + 0.038, 0, 0, turn));
  }

  const paper = new T.BoxGeometry(0.17, 0.04, 0.003);
  shapes.add(paper, '#c8b88e', placeAt(x - 0.03, y + 0.04, BACK_WALL + 0.04, 0, 0, -0.75));
}

/** An enamel basin and a jug on three iron legs, and the bucket below. */
function washstand(shapes, x, z) {
  shapes.madeOf('metal');
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.1 + 0.4;
    const [outX, outZ] = [Math.cos(angle) * 0.16, Math.sin(angle) * 0.16];
    shapes.disc(x + outX, 0.38, z + outZ, 0.011, 0.76, '#3c3a37', 'y', 6);
  }

  const bowl = new T.CylinderGeometry(0.21, 0.12, 0.12, 20);
  shapes
    .add(bowl, '#e4e0d2', placeAt(x, 0.8, z))
    .disc(x, 0.862, z, 0.215, 0.012, '#3f5a80', 'y', 20)
    .disc(x, 0.866, z, 0.18, 0.012, '#9fb0b0', 'y', 20)
    .add(new T.CylinderGeometry(0.13, 0.1, 0.26, 16), '#8f9490', placeAt(x + 0.05, 0.13, z + 0.1))
    .madeOf();
}

/** A barber between the shacks. His room is open to the street for the light. */
function barbiere(shapes, width, random) {
  const left = -width / 2;
  // plaster has come off here and there, and the damp has got in
  shapes.madeOf('stone');
  for (let i = 0; i < 9; i++) {
    const x = left + 0.3 + random() * (width - 0.6);
    const y = 0.15 + random() ** 2 * 2.2;
    const patch = new T.CircleGeometry(0.08 + random() * 0.16, 9).scale(1.3, 0.9, 1);
    const color = i % 3 ? '#b0a48a' : '#ab9a7e';
    shapes.add(patch, color, placeAt(x, y, BACK_WALL + 0.006 + i * 0.0006, 0, 0, random() * 3));
  }

  shapes.madeOf();
  chair(shapes, -0.15, -1.3, TO_STREET, '#6e5236');

  // the mirror over a plank with all he has
  brokenMirror(shapes, 0.05, 1.62);
  shapes.madeOf('wood').box(0.1, 1.2, BACK_WALL + 0.11, 0.95, 0.03, 0.2, '#7a5c3c');
  for (const x of [-0.28, 0.48]) {
    shapes.box(x, 1.12, BACK_WALL + 0.07, 0.03, 0.14, 0.12, '#5d452c');
  }

  shapes.madeOf();
  bottle(shapes, -0.25, 1.215, BACK_WALL + 0.12, '#7f9a6a', 0.24);
  bottle(shapes, -0.13, 1.215, BACK_WALL + 0.12, '#b98a3a', 0.19);
  shapes
    .disc(0.3, 1.27, BACK_WALL + 0.12, 0.04, 0.11, '#c4c9c0', 'y', 12) // a glass with combs
    .box(0.29, 1.36, BACK_WALL + 0.12, 0.012, 0.15, 0.035, '#2a2420', 0.3)
    .box(0.32, 1.35, BACK_WALL + 0.12, 0.012, 0.14, 0.03, '#7a4a24', -0.4)
    .box(0.46, 1.235, BACK_WALL + 0.12, 0.09, 0.04, 0.06, '#d8c78c'); // soap

  // the strap he sharpens the razor on
  shapes
    .madeOf('metal')
    .disc(0.8, 1.62, BACK_WALL + 0.05, 0.012, 0.1, '#3c3a37', 'z', 6)
    .madeOf()
    .box(0.8, 1.35, BACK_WALL + 0.09, 0.055, 0.54, 0.01, '#4a2c1c');

  washstand(shapes, 1.25, -2.3);

  // towels on a string from wall to wall
  shapes.box(0, 2.16, -2.35, width, 0.006, 0.006, '#8a7f68');
  shapes.madeOf('cloth');
  for (const [x, long, color] of [
    [-1.25, 0.42, '#d4ccb6'],
    [-0.88, 0.5, '#b9c0bb'],
    [1.0, 0.36, '#cfc3a4'],
  ]) {
    shapes.box(x, 2.16 - long / 2, -2.35, 0.3, long, 0.018, color);
    shapes.box(x, 2.2 - long, -2.35, 0.302, 0.03, 0.02, '#8f4a3c');
  }

  // a plank on two crates, for those who wait
  shapes.madeOf('wood');
  for (const z of [-1.62, -2.35]) {
    shapes.box(left + 0.28, 0.21, z, 0.34, 0.42, 0.3, '#8a6c46');
    for (const y of [0.1, 0.24, 0.36]) {
      shapes.box(left + 0.455, y, z, 0.012, 0.09, 0.31, '#a08256');
    }
  }

  shapes.box(left + 0.28, 0.445, -1.98, 0.32, 0.04, 1.2, '#75583a').madeOf();
  // a saint's day calendar
  shapes.box(-0.75, 1.62, BACK_WALL + 0.02, 0.28, 0.42, 0.012, '#d9cfb0');
  shapes.box(-0.75, 1.71, BACK_WALL + 0.028, 0.23, 0.2, 0.006, '#7f8fa0');
}

export { barbiere, salone };
