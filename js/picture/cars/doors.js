// The front doors of the cars, for when a crash bends them: where they are on each model, and how to
// take one out of the bodywork together with its window, handle and mirror.

import { isInside, trianglesInside } from './cutting.js';
import { takeOut } from './pieces.js';

const MARGIN = 0.03; // metres around the outline: handles and frames stick out a little

// Seen from the side: [z, y] around the door, in the car's own space. "isLoose": the model already
// has the door as a piece of its own.
const OUTLINES = {
  fiat500: {
    isLoose: true,
    outline: [
      [-0.75, 0.55],
      [-0.73, 0.35],
      [-0.6, 0.28],
      [0.14, 0.28],
      [0.185, 0.33],
      [0.185, 0.87],
      [0.165, 1.225],
      [-0.29, 1.225],
      [-0.49, 1.17],
      [-0.63, 1.01],
      [-0.75, 0.78],
    ],
  },
  saloon: {
    outline: [
      [-0.55, 0.31],
      [0.195, 0.31],
      [0.195, 1.355],
      [-0.06, 1.345],
      [-0.44, 1.03],
      [-0.55, 0.9],
    ],
  },
  truck: {
    outline: [
      [-1.35, 0.74],
      [-1.32, 0.55],
      [-1.28, 0.48],
      [-1.15, 0.43],
      [-0.91, 0.4],
      [-0.66, 0.4],
      [-0.58, 0.46],
      [-0.57, 0.51],
      [-0.575, 1.43],
      [-1.19, 1.43],
      [-1.35, 1.03],
    ],
  },
};

const LONG_STRIP = 1; // metres

/** Along the side of the car, over both doors. */
const isLongStrip = ({ max, min }) => max[2] - min[2] > LONG_STRIP && max[1] - min[1] < 0.3;

const cutOut = ({ attributes }, { triangles }, outline, side, halfWidth) =>
  trianglesInside({ attributes, index: { array: triangles } }, outline, side, halfWidth);

/** For a car whose doors are part of its skin: where to cut it. */
const cutOf = ({ look }) => {
  const door = OUTLINES[look.model];
  return door && !door.isLoose ? door.outline : null;
};

/**
 * Which triangles of each part of the car, such as paint or glass, belong to the door of a side.
 * "pieces" holds those of each part, see pieces.js, and "shapes" the whole parts.
 */
function doorOf(pieces, shapes, { look, width }, side) {
  const door = OUTLINES[look.model];
  if (!door) {
    return null;
  }

  const { isLoose, outline } = door;
  const isPartOfDoor = ({ max, min }) =>
    (min[0] + max[0]) * side > width * 0.5 &&
    [min[2], max[2]].every((z) => isInside(outline, z, (min[1] + max[1]) / 2, MARGIN)) &&
    [min[1], max[1]].every((y) => isInside(outline, (min[2] + max[2]) / 2, y, MARGIN));
  return Object.fromEntries(
    Object.entries(pieces).map(([name, list]) => [
      name,
      name === 'paint' && !isLoose
        ? trianglesInside(shapes.paint, outline, side, width / 2)
        : list.flatMap((piece) => {
            if (isPartOfDoor(piece)) {
              return piece.triangles;
            }

            const isStrip = !isLoose && name === 'chrome' && isLongStrip(piece);
            return isStrip ? cutOut(shapes[name], piece, outline, side, width / 2) : [];
          }),
    ]),
  );
}

/** Whether something at that place, such as a mirror, is fixed to the door. */
const isOnDoor = ({ look }, [, y, z]) =>
  !!OUTLINES[look.model] && isInside(OUTLINES[look.model].outline, z, y, MARGIN);

/** Takes the door out of the car. Returns its meshes. */
const takeOutDoor = (meshes, door) =>
  Object.entries(door)
    .filter(([, triangles]) => triangles.length)
    .map(([name, triangles]) => takeOut(meshes[name], triangles));

export { cutOf, doorOf, isOnDoor, takeOutDoor };
