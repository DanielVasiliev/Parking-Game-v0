// A wooden board with papers behind glass, beside the door of an office or a school.

import { made, shaded } from '../colors.js';

const PAPERS = [
  [-0.24, 0.17, 0.3, 0.42, '#e3dcc6'],
  [0.12, 0.2, 0.26, 0.36, '#d8cfb4'],
  [-0.2, -0.24, 0.34, 0.3, '#e8e2d0'],
  [0.2, -0.22, 0.3, 0.4, '#dcd2b8'],
];

/** "middle" is its place along the wall. */
function addNoticeBoard(front, middle) {
  const wood = made('wood', '#3f2a1e');
  const up = 1.95;
  front.box([middle - 0.52, middle + 0.52], [up - 0.55, up + 0.55], [0, 0.07], wood);
  const cloth = made('cloth', '#4c5a48');
  front.box([middle - 0.46, middle + 0.46], [up - 0.49, up + 0.49], [0.07, 0.072], cloth, 'f');
  for (const [along, higher, width, height, color] of PAPERS) {
    const across = [middle + along - width / 2, middle + along + width / 2];
    const paper = made('paper', color);
    const heights = [up + higher - height / 2, up + higher + height / 2];
    front.box(across, heights, [0.072, 0.075], paper, 'f');
    const line = [up + higher + height * 0.22, up + higher + height * 0.32];
    front.box([across[0] + 0.05, across[1] - 0.05], line, [0.075, 0.076], shaded(paper, 0.3), 'f');
  }
}

export { addNoticeBoard };
