// What the people in the shops have in their hands. Everything is built in the space of a forearm,
// as in js/people/belongings.js, apart from what customers wear at the barber's. It hangs down along -y with the hand at HAND. While somebody works
// the forearm points ahead, so that -y is ahead and -z is up.

import { HAND } from '../../people/figure.js';
import { LIMB } from '../../people/skeleton.js';
import { drapedCloth } from './barber-shapes.js';
import { Shapes, placeAt } from '../../picture/shapes.js';

const T = THREE;
const STEEL = '#8b8d8a';
const DARK_STEEL = '#4d4e4c';
const HANDLE = '#6e4a2c';
const LINEN = '#c9c2ae';
const SLOPE = Math.PI / 4;
const AMBIENT = 0.75; // tools are as dark as the room, which is lit in advance
const SHADED = new T.Color(AMBIENT, AMBIENT, AMBIENT);

/** Along a line from the hand that points ahead and up, for whatever has a long handle. */
const onHandle = (along) => placeAt(0, HAND - along * Math.SQRT1_2, -along * Math.SQRT1_2, SLOPE);

/** A box of [width, length, thickness] so far along the handle. */
const headOf = (parts, along, [width, length, height], color) =>
  parts.add(new T.BoxGeometry(width, length, height), color, onHandle(along));

const shaft = (parts, from, to, radius, color) =>
  parts.add(new T.CylinderGeometry(radius, radius, to - from, 7), color, onHandle((from + to) / 2));

const upright = (parts, z, radius, height, color) =>
  parts.disc(0, HAND - 0.02, z, radius, height, color, 'z', 10);

// Each adds its parts to a Shapes. A name that ends in "InLeft" is the same thing in the left hand.
const TOOLS = {
  book(parts) {
    parts
      .box(0, HAND - 0.05, -0.05, 0.035, 0.17, 0.24, '#7a2f28')
      .box(0.004, HAND - 0.053, -0.05, 0.03, 0.17, 0.23, '#d9d0b8');
  },

  bottle(parts) {
    upright(parts, -0.03, 0.04, 0.2, '#3f5a34');
    upright(parts, -0.18, 0.014, 0.12, '#3f5a34');
    upright(parts, -0.03, 0.041, 0.08, '#d8cba4');
  },

  brush(parts) {
    parts
      .madeOf('wood')
      .box(0, HAND - 0.04, 0.02, 0.05, 0.16, 0.025, HANDLE)
      .madeOf()
      .box(0, HAND - 0.04, 0.045, 0.045, 0.15, 0.03, '#2a2420');
  },

  /** The sheet over somebody whose hair is cut. This one and the towel are built from the pelvis. */
  cape(parts) {
    const RINGS = [
      [0.56, 0, 0.075, 0.075],
      [0.51, 0, 0.14, 0.115],
      [0.45, 0.01, 0.255, 0.165],
      [0.32, 0.05, 0.31, 0.21],
      [0.18, 0.13, 0.32, 0.3],
      [0.1, 0.2, 0.33, 0.38],
      [-0.06, 0.23, 0.33, 0.41],
      [-0.26, 0.24, 0.34, 0.42],
    ];
    parts.madeOf('cloth').add(drapedCloth(RINGS), '#f2efe6').madeOf();
  },

  clockwork(parts) {
    upright(parts.madeOf('metal'), -0.03, 0.045, 0.025, '#b8924a').madeOf();
    upright(parts, -0.045, 0.038, 0.01, '#f2ecdc');
  },

  cleaver(parts) {
    shaft(parts, -0.05, 0.08, 0.014, HANDLE);
    parts.madeOf('metal');
    headOf(parts, 0.18, [0.006, 0.2, 0.1], '#b9bbb6').madeOf();
  },

  cloth(parts) {
    parts
      .madeOf('cloth')
      .box(0, HAND - 0.05, 0.03, 0.15, 0.13, 0.025, LINEN)
      .box(0.05, HAND - 0.02, 0.05, 0.06, 0.09, 0.05, '#b9b29c', 0.3)
      .madeOf();
  },

  comb(parts) {
    parts.box(0, HAND - 0.1, 0, 0.006, 0.17, 0.03, '#2a2420');
  },

  cone(parts) {
    const wafer = new T.ConeGeometry(0.03, 0.13, 10).rotateX(Math.PI / 2);
    parts
      .add(wafer, '#c9924c', placeAt(0, HAND - 0.03, -0.03))
      .ball(0, HAND - 0.03, -0.12, 0.036, '#d9566a')
      .ball(0.01, HAND - 0.035, -0.165, 0.031, '#f1e6c6');
  },

  cup(parts) {
    upright(parts, 0.015, 0.062, 0.012, '#efe9da');
    upright(parts, -0.02, 0.034, 0.055, '#efe9da');
  },

  file(parts) {
    parts
      .madeOf('wood')
      .disc(0, HAND - 0.02, -0.01, 0.016, 0.1, HANDLE, 'y', 8)
      .madeOf('metal')
      .box(0, HAND - 0.2, -0.01, 0.026, 0.27, 0.01, STEEL)
      .madeOf();
  },

  fish(parts) {
    const body = new T.IcosahedronGeometry(0.055, 1).scale(0.75, 2.9, 1);
    const tail = new T.ConeGeometry(0.045, 0.08, 4);
    parts
      .add(body, '#8d9a9c', placeAt(0, HAND - 0.12, 0.02))
      .add(tail, '#77858a', placeAt(0, HAND - 0.3, 0.02));
  },

  flowers(parts) {
    const LEAVES = 9;
    const paper = new T.ConeGeometry(0.075, 0.26, 10, 1, true).rotateX(-Math.PI / 2);
    parts.add(paper, '#e0d6bc', placeAt(0, HAND - 0.02, -0.06, Math.PI));
    for (let i = 0; i < LEAVES; i++) {
      const out = 0.075 * Math.sqrt(i / LEAVES);
      const color = ['#c8485a', '#e8e0d0', '#e0b83a', '#5f7d45'][i % 4];
      const [x, y] = [Math.cos(i * 2.4) * out, Math.sin(i * 2.4) * out];
      parts.ball(x, HAND - 0.02 + y, -0.2 - 0.03 * (i % 2), 0.032, color, [1, 1, 1], 0);
    }
  },

  /** On cheeks and chin, built from the neck. */
  foam(parts) {
    for (const [x, y, z, size] of [
      [0, 0.045, -0.125, 0.032],
      [0.03, 0.05, -0.11, 0.032],
      [-0.03, 0.05, -0.11, 0.032],
      [0.052, 0.08, -0.06, 0.028],
      [-0.052, 0.08, -0.06, 0.028],
      [0.022, 0.1, -0.105, 0.016],
      [-0.022, 0.1, -0.105, 0.016],
    ]) {
      parts.ball(x, y, z, size, '#f6f4ec');
    }
  },

  fruit(parts) {
    parts.ball(0, HAND - 0.05, -0.05, 0.043, '#b8402c');
  },

  glass(parts) {
    upright(parts, -0.04, 0.03, 0.1, '#b9c6bf');
  },

  hammer(parts) {
    shaft(parts, -0.06, 0.3, 0.013, HANDLE);
    parts.madeOf('metal');
    headOf(parts, 0.29, [0.045, 0.045, 0.13], DARK_STEEL).madeOf();
  },

  handMirror(parts) {
    parts
      .disc(0, HAND - 0.02, 0, 0.012, 0.12, HANDLE, 'y', 8)
      .disc(0, HAND - 0.19, 0, 0.1, 0.014, HANDLE, 'z', 20)
      .disc(0, HAND - 0.19, 0, 0.088, 0.02, '#b9c8ca', 'z', 20);
  },

  /** An iron bar in tongs, red at the end. */
  hotBar(parts) {
    parts
      .madeOf('metal')
      .box(0.01, HAND - 0.1, 0, 0.012, 0.3, 0.014, DARK_STEEL)
      .box(-0.01, HAND - 0.1, 0, 0.012, 0.3, 0.014, DARK_STEEL)
      .box(0, HAND - 0.3, 0, 0.026, 0.14, 0.02, '#5c4038')
      .madeOf()
      .box(0, HAND - 0.41, 0, 0.028, 0.1, 0.022, '#ff7a2e');
  },

  jug(parts) {
    upright(parts, -0.01, 0.06, 0.15, '#6a1d26');
    upright(parts, -0.12, 0.033, 0.08, '#b9c6bf');
  },

  knife(parts) {
    parts
      .disc(0, HAND - 0.02, 0, 0.013, 0.1, HANDLE, 'y', 7)
      .madeOf('metal')
      .box(0, HAND - 0.16, 0.008, 0.005, 0.2, 0.035, '#b9bbb6')
      .madeOf();
  },

  ladle(parts) {
    parts
      .madeOf('metal')
      .add(
        new T.CylinderGeometry(0.008, 0.008, 0.36, 6),
        STEEL,
        placeAt(0, HAND - 0.12, 0.08, -0.6),
      )
      .disc(0, HAND - 0.27, 0.185, 0.065, 0.02, STEEL, 'z', 12)
      .madeOf();
  },

  letter(parts) {
    parts
      .box(-0.05, HAND - 0.07, 0, 0.16, 0.11, 0.006, '#ece6d4')
      .box(0.005, HAND - 0.1, -0.004, 0.025, 0.03, 0.006, '#a83a2e');
  },

  loaf(parts) {
    parts.ball(-0.12, HAND - 0.03, -0.02, 0.1, '#b5793c', [1.6, 1, 0.75]);
  },

  mallet(parts) {
    shaft(parts, -0.06, 0.28, 0.014, '#8a6840');
    parts.madeOf('wood');
    headOf(parts, 0.27, [0.085, 0.085, 0.15], '#7a5636').madeOf();
  },

  meat(parts) {
    parts
      .box(-0.05, HAND - 0.05, 0, 0.2, 0.14, 0.055, '#a8483c')
      .box(-0.05, HAND - 0.12, 0, 0.2, 0.016, 0.057, '#ead2b8');
  },

  mug(parts) {
    upright(parts, -0.03, 0.042, 0.08, '#e4e0d2');
    upright(parts, -0.075, 0.036, 0.02, '#f6f4ec');
  },

  neckBrush(parts) {
    parts
      .madeOf('wood')
      .disc(0, HAND - 0.02, 0, 0.018, 0.09, HANDLE, 'y', 8)
      .madeOf()
      .disc(0, HAND - 0.11, 0, 0.034, 0.1, '#d9cdb0', 'y', 12);
  },

  /** Open, between both hands: this is the right one, and the left one holds the other edge. */
  newspaper(parts) {
    const PRINT = '#8d897e';
    parts.madeOf('paper');
    for (const [side, turn] of [
      [-0.1, 0.16],
      [-0.3, -0.16],
    ]) {
      const sheet = placeAt(side, HAND - 0.03, -0.06, 0, 0, turn);
      parts.add(new T.BoxGeometry(0.21, 0.004, 0.5), '#d6d0bd', sheet);
      for (let row = 0; row < 9; row++) {
        const height = row === 0 ? 0.045 : 0.016;
        const line = new T.BoxGeometry(0.17, 0.0075, height);
        const place = sheet.clone().multiply(placeAt(0, 0, -0.2 + row * 0.05));
        parts.add(line, row === 0 ? '#3a3833' : PRINT, place);
      }
    }

    parts.madeOf();
  },

  openBook(parts) {
    for (const side of [-1, 1]) {
      const page = new T.BoxGeometry(0.15, 0.2, 0.016);
      const place = placeAt(0.075 * side, HAND - 0.07, -0.035, 0, side * 0.22);
      parts.add(page.clone(), '#ddd4bc', place);
      parts.add(page, '#7a2f28', place.clone().multiply(placeAt(0, 0, 0.012)));
    }
  },

  paper(parts) {
    parts
      .madeOf('paper')
      .box(-0.08, HAND - 0.07, 0.03, 0.26, 0.2, 0.008, '#cdbb90')
      .madeOf();
  },

  paperBag(parts) {
    parts.box(0, HAND - 0.04, 0, 0.11, 0.08, 0.2, '#b99f70');
  },

  /** Of a coffee machine. */
  part(parts) {
    upright(parts.madeOf('metal'), -0.03, 0.045, 0.09, STEEL).madeOf();
  },

  pencil(parts) {
    parts.box(0, HAND - 0.05, 0.02, 0.009, 0.009, 0.14, '#c29a3c');
  },

  plane(parts) {
    parts
      .madeOf('wood')
      .box(0.02, HAND - 0.02, 0.06, 0.26, 0.07, 0.06, HANDLE)
      .disc(-0.07, HAND - 0.02, 0.015, 0.018, 0.06, '#8a6840', 'z', 8)
      .madeOf();
  },

  plates(parts) {
    upright(parts, -0.06, 0.125, 0.014, '#f0eadb');
    upright(parts, -0.078, 0.075, 0.025, '#b0502f');
    upright(parts, -0.045, 0.13, 0.012, '#dcd5c2');
  },

  /** Open, with the blade across the hand's direction. */
  razor(parts) {
    parts
      .box(0.0, HAND - 0.03, 0.03, 0.012, 0.03, 0.13, '#2a2420')
      .madeOf('metal')
      .box(0, HAND - 0.1, -0.02, 0.004, 0.13, 0.024, '#c9ccc8')
      .madeOf();
  },

  redBag(parts) {
    parts
      .box(0, HAND - 0.03, -0.03, 0.14, 0.085, 0.22, '#c8141a')
      .box(0, HAND - 0.03, -0.03, 0.143, 0.088, 0.07, '#f0e2c8');
  },

  saw(parts) {
    parts
      .madeOf('wood')
      .box(0, HAND - 0.02, 0, 0.022, 0.1, 0.11, HANDLE)
      .madeOf('metal')
      .box(0, HAND - 0.28, 0.02, 0.004, 0.44, 0.085, STEEL)
      .madeOf();
  },

  scissors(parts) {
    parts
      .madeOf('metal')
      .box(0.008, HAND - 0.12, 0, 0.012, 0.18, 0.008, STEEL, 0.1)
      .box(-0.008, HAND - 0.12, 0, 0.012, 0.18, 0.008, STEEL, -0.1)
      .madeOf();
  },

  scoop(parts) {
    parts
      .madeOf('metal')
      .disc(0, HAND - 0.03, 0, 0.011, 0.1, STEEL, 'y', 7)
      .disc(0, HAND - 0.13, 0.01, 0.04, 0.12, STEEL, 'y', 10)
      .madeOf();
  },

  screwdriver(parts) {
    parts
      .disc(0, HAND - 0.02, 0.0, 0.016, 0.1, '#a83a2e', 'y', 8)
      .madeOf('metal')
      .disc(0, HAND - 0.13, 0.0, 0.005, 0.14, STEEL, 'y', 6)
      .madeOf();
  },

  shavingBrush(parts) {
    parts
      .disc(0, HAND - 0.02, 0, 0.015, 0.07, '#7a4a24', 'y', 10)
      .disc(0, HAND - 0.08, 0, 0.02, 0.06, '#d9cdb0', 'y', 10)
      .ball(0, HAND - 0.115, 0, 0.024, '#f6f4ec');
  },

  shoe(parts) {
    parts
      .box(0, HAND - 0.09, 0, 0.08, 0.26, 0.05, '#3a2418')
      .box(0, HAND - 0.01, -0.045, 0.075, 0.11, 0.07, '#3a2418');
  },

  shoebox(parts) {
    parts
      .box(-0.14, HAND - 0.02, -0.02, 0.3, 0.2, 0.12, '#d8caa8')
      .box(-0.14, HAND - 0.02, -0.075, 0.31, 0.21, 0.025, '#b8664c');
  },

  /** With its wooden handle up. */
  stamp(parts) {
    upright(parts.madeOf('wood'), -0.01, 0.014, 0.09, HANDLE).madeOf();
    upright(parts, 0.05, 0.026, 0.03, '#2a2420');
  },

  tin(parts) {
    upright(parts, -0.03, 0.05, 0.14, '#a83a2c');
  },

  toyCar(parts) {
    parts
      .box(0, HAND - 0.06, -0.01, 0.07, 0.17, 0.04, '#c8403a')
      .box(0, HAND - 0.07, -0.045, 0.06, 0.08, 0.035, '#cfd8d6');
  },

  /** Round the neck of somebody who is shaved. */
  towel(parts) {
    const RINGS = [
      [0.55, 0, 0.08, 0.08],
      [0.5, 0, 0.14, 0.11],
      [0.44, 0.01, 0.2, 0.16],
      [0.34, 0.02, 0.19, 0.175],
      [0.22, 0.03, 0.17, 0.185],
    ];
    parts.madeOf('cloth').add(drapedCloth(RINGS), '#d8d2bf').madeOf();
  },

  wine(parts) {
    upright(parts, -0.045, 0.03, 0.1, '#6a1d26');
    upright(parts, -0.11, 0.031, 0.035, '#b9c6bf');
  },

  wrench(parts) {
    parts
      .madeOf('metal')
      .box(0, HAND - 0.09, 0, 0.022, 0.24, 0.012, STEEL)
      .disc(0, HAND - 0.22, 0, 0.028, 0.014, STEEL, 'z', 8)
      .madeOf();
  },
};

// Most things are in a hand, these are worn.
const WORN_ON = { cape: LIMB.pelvis, foam: LIMB.head, towel: LIMB.pelvis };

const shapes = new Map(); // of the tools that were needed so far

/** Lamps don't light these things, so folds only show when they are painted on. */
function shadeFolds({ attributes: { color, normal } }) {
  for (let i = 0; i < color.count; i++) {
    const towardsLight = 0.75 * normal.getY(i) - 0.5 * normal.getZ(i) + 0.4 * normal.getX(i);
    const light = 0.72 + 0.33 * towardsLight;
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light);
  }
}

/** One thing for Figure.carry. */
const shopTool = (name, material) => ({
  name,
  limb: WORN_ON[name] ?? (name.endsWith('InLeft') ? LIMB.leftForearm : LIMB.rightForearm),
  make() {
    const kind = name.replace('InLeft', '');
    if (!shapes.has(kind)) {
      const parts = new Shapes();
      TOOLS[kind](parts);
      const shape = parts.geometry();
      if (kind in WORN_ON) {
        shadeFolds(shape);
      }

      shapes.set(kind, new Shapes().join(shape, SHADED).geometry());
    }

    const mesh = new T.Mesh(shapes.get(kind), material);
    mesh.userData.shared = true;
    return mesh;
  },
});

export { TOOLS, shopTool };
