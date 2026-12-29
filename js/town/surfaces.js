// What the ground is made of: cobbles, unless the town says tar, gravel or something else.

import { beside, isInside } from './curves.js';
import { boxAround } from './place-grid.js';

const isInBox = (box, x, z) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;

// A tarred street is a strip along a line, cut into pieces with four corners.
function tarPiecesOf({ path, wide }) {
  const left = beside(path, -wide / 2);
  const right = beside(path, wide / 2);
  return left.slice(1).map((nextLeft, i) => {
    const poly = [left[i], nextLeft, right[i + 1], right[i]];
    return { poly, ...boxAround(poly) };
  });
}

const isInRectangle = (area, x, z) => x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;

const isInEllipse = (area, x, z) =>
  Math.hypot((x - area.x) / area.r[0], (z - area.z) / area.r[1]) < 1;

/**
 * "materialAt" is what a wheel touches, "floorAt" the same without tar and without the loose gravel
 * lying on top (the round heaps), "tarPieces" the tarred streets for whoever draws them.
 */
export function layOutSurfaces(surfaces, grid) {
  const tarPieces = surfaces.filter((area) => area.path).flatMap(tarPiecesOf);
  const tarNear = grid.sort(tarPieces, (piece) => piece);
  const areas = surfaces.filter((area) => !area.path);
  const rectangles = areas.filter((area) => !area.r);

  const isTarred = (x, z) =>
    tarNear[grid.squareAt(x, z)].some(
      (piece) => isInBox(piece, x, z) && isInside(piece.poly, x, z),
    );
  const floorAt = (x, z) => rectangles.find((area) => isInRectangle(area, x, z))?.type ?? 'cobble';
  const materialAt = (x, z) => {
    if (isTarred(x, z)) {
      return 'asphalt';
    }

    const area = areas.find((area) => (area.r ? isInEllipse : isInRectangle)(area, x, z));
    return area?.type ?? 'cobble';
  };

  return { tarPieces, isTarred, floorAt, materialAt };
}
