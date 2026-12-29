// What the market sells, as it lies on the stalls in trays.

import { placeAt } from '../picture/shapes.js';

const T = THREE;
const COLORS = {
  frutta: ['#c8432f', '#d98a2c', '#7a9a3c', '#e0c04a', '#6a2f4c'],
  verdura: ['#6f8f4c', '#5f7a4a', '#8a9a5c', '#a8663a', '#d8cfae'],
  formaggi: ['#d8b45e', '#e2cf98', '#c89a48'],
  pane: ['#b5793c', '#c48a48', '#a86a32'],
  pesce: ['#8d9a9c', '#a8786a', '#77858a'],
  fiori: ['#c8485a', '#e8e0d0', '#e0b83a', '#b45a9a', '#d8743c'],
  panni: ['#8398a4', '#b9685a', '#d3b77e', '#7d8c74', '#e9e2d2'],
};
const POT_COLORS = ['#b0623f', '#c9b58c', '#7f8f86'];
const RIM_COLORS = ['#b86a46', '#d6c49c', '#8c9c92'];
const HAS_NO_TRAY = new Set(['panni', 'fiori']);

/** Tray number "variety" is different from its neighbours. */
const colorOf = (goods, variety) => COLORS[goods][variety % COLORS[goods].length];

// Each function heaps up goods with x, y, z as the middle of a tray of 0.5 by 0.4 m. "options" are
// { variety, leaves, random, isSpilt }; after a spill a part of it has rolled away.
const HEAPS = {
  frutta(shapes, x, y, z, { isSpilt, variety }) {
    for (let i = 0; i < 9; i++) {
      if (!isSpilt || i % 2) {
        const column = (i % 3) - 1;
        const row = Math.floor(i / 3) - 1;
        const height = y + 0.06 + (i === 4 ? 0.06 : 0);
        shapes.ball(x + column * 0.13, height, z + row * 0.11, 0.068, colorOf('frutta', variety));
      }
    }
  },

  verdura(shapes, x, y, z, { isSpilt, leaves, variety }) {
    const color = colorOf('verdura', variety);
    for (let i = isSpilt ? 2 : 0; i < 5; i++) {
      const ballZ = z + (i > 2 ? 0.09 : -0.08);
      shapes.ball(x + ((i % 3) - 1) * 0.14, y + 0.06, ballZ, 0.085, color, [1.1, 0.8, 1]);
    }

    if (variety % 2) {
      for (const column of [-1, 0, 1]) {
        leaves.add(x + column * 0.14, y + 0.16, z, 0.11, '#6d8a52', 'broad', 2);
      }
    }
  },

  /** Wheels of cheese on top of each other, or three round ones. */
  formaggi(shapes, x, y, z, { isSpilt, variety }) {
    if (variety % 2) {
      for (let i = 0; i < (isSpilt ? 2 : 3); i++) {
        const color = colorOf('formaggi', i);
        shapes.disc(x, y + 0.05 + i * 0.1, z, 0.17 - i * 0.02, 0.095, color, 'y', 12);
      }

      return;
    }

    for (let i = 0; i < 3; i++) {
      const ballZ = z + (i % 2) * 0.08;
      shapes.ball(x + (i - 1) * 0.15, y + 0.07, ballZ, 0.075, '#e8e0c8', [1, 1.1, 1]);
    }
  },

  pane(shapes, x, y, z, { isSpilt, variety }) {
    for (let i = isSpilt ? 2 : 0; i < 4; i++) {
      const loafX = x + ((i % 2) - 0.5) * 0.22;
      const loafZ = z + (i > 1 ? 0.1 : -0.09);
      shapes.ball(loafX, y + 0.05, loafZ, 0.1, colorOf('pane', variety + i), [1.2, 0.7, 0.8]);
    }
  },

  /** On ice. */
  pesce(shapes, x, y, z, { isSpilt, variety }) {
    shapes.box(x, y + 0.02, z, 0.48, 0.05, 0.38, '#c9d0ce');
    for (let i = isSpilt ? 2 : 0; i < 4; i++) {
      const fishZ = z + (i - 1.5) * 0.09;
      const color = colorOf('pesce', variety);
      shapes.ball(x + (i % 2) * 0.04, y + 0.065, fishZ, 0.05, color, [3.1, 0.7, 0.8]);
    }
  },

  /** A bucket of flowers. */
  fiori(shapes, x, y, z, { leaves, random, variety }) {
    const bucket = new T.CylinderGeometry(0.12, 0.09, 0.22, 10);
    shapes.add(bucket, variety % 2 ? '#a0583c' : '#8b8f8a', placeAt(x, y + 0.11, z));
    leaves.add(x, y + 0.3, z, 0.18, '#6d8a52', 'broad', 3);
    for (let i = 0; i < 6; i++) {
      leaves.add(
        x + (random() - 0.5) * 0.26,
        y + 0.34 + random() * 0.2,
        z + (random() - 0.5) * 0.26,
        0.08 + random() * 0.03,
        colorOf('fiori', variety),
        i % 2 ? 'posy' : 'bloom',
        2,
      );
    }
  },

  /** Folded cloth. */
  panni(shapes, x, y, z, { variety }) {
    shapes.madeOf('cloth');
    for (let i = 0; i < 4; i++) {
      const color = colorOf('panni', variety + i * 2);
      shapes.box(x, y + 0.03 + i * 0.05, z, 0.42, 0.046, 0.32, color);
    }

    shapes.madeOf();
  },

  /** Two pots. */
  vasi(shapes, x, y, z, { variety }) {
    shapes.madeOf('stone');
    for (let i = 0; i < 2; i++) {
      const kind = (variety + i) % 3;
      const potX = x + (i - 0.5) * 0.22;
      const height = 0.2 + kind * 0.05;
      const pot = new T.CylinderGeometry(0.09, 0.06, height, 10);
      shapes
        .add(pot, POT_COLORS[kind], placeAt(potX, y + height / 2, z))
        .disc(potX, y + height, z, 0.1, 0.025, RIM_COLORS[kind], 'y', 10);
    }

    shapes.madeOf();
  },
};

/**
 * One tray around the place x, y, z. "options" are those of the heaps and "goods", what lies in it;
 * "isBack": it stands in the row behind, on a step.
 */
function addTray(shapes, x, y, z, options) {
  const { goods, isBack } = options;
  shapes.madeOf('wood');
  if (!HAS_NO_TRAY.has(goods)) {
    shapes.box(x, y - 0.01, z, 0.55, isBack ? 0.16 : 0.05, 0.42, '#a8834f');
  }

  const heapUp = HEAPS[goods] || HEAPS.frutta;
  heapUp(shapes, x, y + (isBack ? 0.06 : 0.015), z, options);
}

/** How far the middle of a tray lies above what one can take hold of: the tray, or the goods. */
function trayLift(goods, isBack) {
  if (HAS_NO_TRAY.has(goods)) {
    return isBack ? -0.06 : -0.015;
  }

  return isBack ? 0.09 : 0.035;
}

export { addTray, colorOf, trayLift };
