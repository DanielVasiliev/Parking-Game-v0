// The small stone gable over a grand window.

import { PALE_STONE, shaded } from '../colors.js';

/** "up" is its foot, "height" and "half" (of its width) are those of the field and the cover. */
function addWindowGable(house, middle, [left, right], up, { half, height }) {
  const field = [
    [left - 0.3, up, 0.16],
    [right + 0.3, up, 0.16],
    [middle, up + height, 0.16],
  ];
  house.triangle('trim', field, [0, 0, 1], shaded(PALE_STONE, 0.9));
  const ridge = up + (height + 0.06);
  for (const side of [-1, 1]) {
    const cover = [
      [middle + side * half, up, 0],
      [middle + side * half, up, 0.26],
      [middle, ridge, 0.26],
      [middle, ridge, 0],
    ];
    house.sheet('trim', cover, [side * 0.5, 1, 0], PALE_STONE);
  }

  house.box('trim', [left - 0.32, right + 0.32], [up - 0.02, up + 0.07], [0, 0.26], PALE_STONE);
}

export { addWindowGable };
