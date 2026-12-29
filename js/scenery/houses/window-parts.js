// What windows of every kind have: the wooden frame with its glass, a stone frame around it, and
// shutters. An opening is { left, right, bottom, top } on the front of a house.

import { made, shaded } from '../colors.js';

const FRAME = 0.05; // metres
const SHUTTER_THICKNESS = 0.035;

/**
 * Glass in a wooden frame with a post in the middle, "depth" behind the front of the wall. "rows"
 * is how many panes there are above each other, "curtain" is from 0 to 1.
 */
function addCasement(house, opening, depth, { curtain, isLit, rows }) {
  const { chances, frame, front } = house;
  const { bottom, left, right, top } = opening;
  const out = -depth + 0.035;
  const up = [bottom, top];
  const across = [left, right];
  const bar = (along, height, outTo, sides) =>
    front.box('trim', along, height, [-depth, outTo], frame, sides);
  front.glass(across, up, -depth, isLit, curtain, chances.random());
  bar([left, left + FRAME], up, out, 'rf');
  bar([right - FRAME, right], up, out, 'lf');
  bar(across, [bottom, bottom + FRAME + 0.02], out, 'tf');
  bar(across, [top - FRAME, top], out, 'bf');
  const middle = (left + right) / 2;
  bar([middle - 0.04, middle + 0.04], up, out + 0.012, 'lrf');
  for (let i = 1; i < rows; i++) {
    const height = bottom + ((top - bottom) * i) / rows;
    bar(across, [height - 0.014, height + 0.014], out - 0.008, 'tbf');
  }
}

function addStoneFrame(
  { front, stone },
  { bottom, left, right, top },
  width,
  depth,
  hasSill = true,
) {
  const out = [0, depth];
  front.box('trim', [left - width, left], [bottom, top], out, stone);
  front.box('trim', [right, right + width], [bottom, top], out, stone);
  front.box('trim', [left - width, right + width], [top, top + width], out, stone);
  if (hasSill) {
    const across = [left - width - 0.04, right + width + 0.04];
    front.box('trim', across, [bottom - 0.09, bottom], [0, 0.13], stone);
  }
}

/** A line of boxes and bars in front of a window, in the way of thieves. */
function addBars({ front, iron }, { bottom, left, right, top }) {
  for (let i = 0; i < 7; i++) {
    const along = left + 0.06 + (i * (right - left - 0.12)) / 6;
    front.posts([along], 0.008, [bottom - 0.03, top + 0.03], [0.05, 0.066], iron, 'lrf');
  }

  for (const part of [0.12, 0.5, 0.88]) {
    const height = bottom + (top - bottom) * part;
    const up = [height - 0.012, height + 0.012];
    front.box('trim', [left - 0.03, right + 0.03], up, [0.035, 0.05], iron, 'tbf');
  }
}

/**
 * One shutter on its hinges. "angle" is 0 when it is closed and almost half a turn when it lies
 * back against the wall.
 */
function addShutter(house, opening, isLeft, angle) {
  const { front, hasFramedWindows, iron, shutterWood } = house;
  const width = (opening.right - opening.left) / 2 - 0.006;
  const hinge = isLeft ? opening.left + 0.004 : opening.right - 0.004;
  const bottom = opening.bottom + 0.015;
  const top = opening.top - 0.01;
  const toEdge = isLeft ? 1 : -1; // from the hinge to the other edge, when it is closed
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The further it is open, the further it stands off the wall, or off the stones on it.
  const standOff = hasFramedWindows ? 0.1 : 0.062;
  const rest = -0.045 + (standOff * (1 - cos)) / 2 + (SHUTTER_THICKNESS * (1 - cos)) / 2;
  const point = (along, thick) => [
    hinge + toEdge * (along * cos - thick * sin),
    rest + along * sin + thick * cos,
  ];
  const corners = [
    point(0, 0),
    point(width, 0),
    point(width, SHUTTER_THICKNESS),
    point(0, SHUTTER_THICKNESS),
  ];
  const place = (corner, up) => [corners[corner][0], up, corners[corner][1]];
  // "isTurned" when the picture has to run the other way for the face to look outwards.
  const side = (from, to, normal, color, isTurned) => {
    const [first, second] = isTurned ? [to, from] : [from, to];
    const places = [
      place(first, bottom),
      place(second, bottom),
      place(second, top),
      place(first, top),
    ];
    front.sheet('trim', places, normal, color, isTurned ? [1, 0, 0, 1] : [0, 0, 1, 1]);
  };

  const edge = made('wood', shaded(shutterWood, 0.8));
  side(3, 2, [-toEdge * sin, 0, cos], shutterWood, !isLeft);
  side(0, 1, [toEdge * sin, 0, -cos], shutterWood, isLeft);
  side(1, 2, [toEdge * cos, 0, sin], edge, isLeft);
  const topEdge = isLeft ? [1, 0, 3, 2] : [0, 1, 2, 3];
  front.sheet(
    'trim',
    topEdge.map((corner) => place(corner, top)),
    [0, 1, 0],
    edge,
  );
  for (const up of [bottom + 0.16, top - 0.2]) {
    front.box('trim', [hinge - 0.03, hinge + 0.03], [up, up + 0.035], [0, 0.03], iron, 'tf');
  }
}

export { addBars, addCasement, addShutter, addStoneFrame };
