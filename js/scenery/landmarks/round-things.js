// Round things for the special buildings: columns, urns, figures.

import { arcSteps } from './masonry.js';

const FULL_TURN = Math.PI * 2;

/**
 * Something turned on a lathe, upright at "along" and "out". "outline" is a list of [radius,
 * height] from the foot up.
 */
function addTurned(house, [along, out], outline, color, facesRound = 14) {
  const last = outline.length - 1;
  const pointAt = (ring, angle) => {
    const [radius, up] = outline[ring];
    return house.at(along + Math.cos(angle) * radius, up, out + Math.sin(angle) * radius);
  };

  const normalAt = (ring, angle) => {
    const below = outline[Math.max(0, ring - 1)];
    const above = outline[Math.min(last, ring + 1)];
    const wider = above[0] - below[0];
    const higher = above[1] - below[1];
    const length = Math.hypot(wider, higher) || 1;
    return house.dir(
      (Math.cos(angle) * higher) / length,
      -wider / length,
      (Math.sin(angle) * higher) / length,
    );
  };

  for (let ring = 0; ring < last; ring++) {
    const [radius0, up0] = outline[ring];
    const [radius1, up1] = outline[ring + 1];
    const isFlat = Math.abs(up0 - up1) < 0.001;
    const upOrDown = house.dir(0, radius1 < radius0 ? 1 : -1, 0);
    for (const [from, to] of arcSteps(facesRound, FULL_TURN)) {
      const corners = [
        [ring, from],
        [ring, to],
        [ring + 1, to],
        [ring + 1, from],
      ];
      house.quad(
        'trim',
        corners.map((corner) => pointAt(...corner)),
        isFlat ? upOrDown : corners.map((corner) => normalAt(...corner)),
        color,
      );
    }
  }
}

/** A column with a round base and a plain capital. */
function addColumn(house, [along, out], radius, [foot, top], color, capitalColor) {
  const outline = (rows, from) => rows.map(([wide, up]) => [radius * wide, from + radius * up]);
  const base = [
    [1.42, 0],
    [1.42, 0.45],
    [1.2, 0.6],
    [1.28, 0.8],
    [1.02, 1],
    [1, 1.3],
  ];
  const capital = [
    [0.86, -1.5],
    [0.95, -1.4],
    [0.86, -1.3],
    [1.1, -0.8],
    [1.36, -0.4],
  ];
  const shaft = [
    [radius, foot + radius * 1.3],
    [radius * 0.99, foot + (top - foot) * 0.45],
    [radius * 0.86, top - radius * 1.5],
  ];
  addTurned(house, [along, out], outline(base, foot), capitalColor);
  addTurned(house, [along, out], shaft, color);
  addTurned(house, [along, out], outline(capital, top), capitalColor);
  const half = radius * 1.42;
  house.box(
    'trim',
    [along - half, along + half],
    [top - radius * 0.4, top],
    [out - half, out + half],
    capitalColor,
  );
}

export { addColumn, addTurned };
