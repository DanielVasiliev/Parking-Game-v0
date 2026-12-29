// What the people in the shops have in their hands. Everything is built in the space of a forearm,
// as in js/people/belongings.js: it hangs down along -y with the hand at HAND. While somebody works
// the forearm points ahead, so that -y is ahead and -z is up.

import { HAND } from '../../people/figure.js';
import { LIMB } from '../../people/skeleton.js';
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

  tin(parts) {
    upright(parts, -0.03, 0.05, 0.14, '#a83a2c');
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

const shapes = new Map(); // of the tools that were needed so far

/** One thing for Figure.carry. */
const shopTool = (name, material) => ({
  name,
  limb: name.endsWith('InLeft') ? LIMB.leftForearm : LIMB.rightForearm,
  make() {
    const kind = name.replace('InLeft', '');
    if (!shapes.has(kind)) {
      const parts = new Shapes();
      TOOLS[kind](parts);
      shapes.set(kind, new Shapes().join(parts.geometry(), SHADED).geometry());
    }

    const mesh = new T.Mesh(shapes.get(kind), material);
    mesh.userData.shared = true;
    return mesh;
  },
});

export { TOOLS, shopTool };
