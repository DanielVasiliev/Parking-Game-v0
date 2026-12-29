// What stands around a hole in the road: striped barriers, sand, stones, a barrow, a warning sign,
// a roller, pipes and tools. Each function builds one thing around its own middle, with the front
// to the north (-z). "random" is a function that throws the dice.

import { Shapes, placeAt } from '../picture/shapes.js';
import { waves } from '../town/unevenness.js';

const T = THREE;
const RED = '#a63a2e';
const PALE = '#ddd5c2';
const WOOD = '#8a6a45';
const SIDES = [-1, 1];
const FULL_TURN = 6.283;

/** A shape from ready lists: places, and three points for each triangle (or none: one after another). */
function shapeFrom(positions, triangles) {
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (triangles) {
    shape.setIndex(triangles);
  }

  shape.computeVertexNormals();
  return shape;
}

/** A striped board on two trestles. */
function barrier(shapes) {
  const length = 1.24;
  const stripes = 8;
  shapes.madeOf('wood');
  for (const z of [-0.02, 0.02]) {
    for (let i = 0; i < stripes; i++) {
      const x = -length / 2 + (length * (i + 0.5)) / stripes;
      const stripe = new T.BoxGeometry(length / stripes, 0.17, 0.022);
      shapes.add(stripe, i % 2 ? PALE : RED, placeAt(x, 0.84, z));
    }
  }

  shapes.box(0, 0.36, 0, length * 0.86, 0.05, 0.03, WOOD);
  for (const x of [-length * 0.38, length * 0.38]) {
    for (const side of SIDES) {
      const leg = new T.BoxGeometry(0.05, 0.98, 0.035);
      shapes.add(leg, WOOD, placeAt(x, 0.45, side * 0.15, side * 0.33));
    }
  }

  shapes.madeOf();
}

/** Tipped off a cart: steep on one side, spread at the foot. */
function sand(shapes) {
  const radius = 0.92;
  const height = 0.58;
  const slices = 34;
  const rings = 13;
  const pointAt = (out, angle) => {
    const x = Math.cos(angle) * out;
    const z = Math.sin(angle) * out;
    const spread = 1 + 0.16 * Math.sin(angle * 2 + 1) + 0.09 * Math.sin(angle * 5);
    const heap =
      height * Math.max(0, 1 - Math.pow(out, 1.15)) * (1 + 0.12 * Math.sin(angle * 3) * out);
    const lumps = (waves(x * 5 + 40, z * 5 + 9) - 0.5) * 0.09 * Math.min(1, (1 - out) * 4);
    return [x * radius * spread, heap + lumps - 0.045, z * radius * spread * 0.86];
  };

  const positions = [];
  const triangles = [];
  for (let ring = 0; ring <= rings; ring++) {
    for (let i = 0; i <= slices; i++) {
      positions.push(...pointAt(ring / rings, (i / slices) * Math.PI * 2));
      if (ring < rings && i < slices) {
        const a = ring * (slices + 1) + i;
        const b = a + slices + 1;
        triangles.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  shapes.madeOf('stone').add(shapeFrom(positions, triangles), '#b8986a').madeOf();
}

/** The cobbles that came out, waiting to go back in. */
function stones(shapes, { random }) {
  const COBBLES = ['#55534e', '#625e56', '#4a4945', '#6d675c'];
  const HEAP = 74;
  const cobble = () => new T.BoxGeometry(0.105, 0.095, 0.105);
  shapes.madeOf('stone');
  for (let i = 0; i < HEAP; i++) {
    const up = i / HEAP;
    const angle = random() * FULL_TURN;
    const out = Math.sqrt(random()) * 0.46 * (1 - up * 0.72);
    const x = Math.cos(angle) * out;
    const z = Math.sin(angle) * out * 0.85;
    const turn = [random() * 2, random() * 3, random() * 2];
    shapes.add(cobble(), COBBLES[i % 4], placeAt(x, 0.045 + up * 0.24, z, ...turn));
  }

  for (let i = 0; i < 9; i++) {
    const angle = random() * FULL_TURN;
    const out = 0.55 + random() * 0.3; // rolled away
    const place = placeAt(Math.cos(angle) * out, 0.045, Math.sin(angle) * out, 0, random() * 3);
    shapes.add(cobble(), '#5b5851', place);
  }

  shapes.madeOf();
}

/** The dented tray of the barrow: four sides and a bottom, each seen from both sides. */
function barrowTray() {
  const rim = [
    [-0.31, 0.62, -0.5],
    [0.31, 0.62, -0.5],
    [0.27, 0.62, 0.36],
    [-0.27, 0.62, 0.36],
  ];
  const bottom = [
    [-0.17, 0.34, -0.3],
    [0.17, 0.34, -0.3],
    [0.18, 0.34, 0.22],
    [-0.18, 0.34, 0.22],
  ];
  const positions = [];
  const addFace = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  const inwards = ([x, y, z]) => [x * 0.97, y + 0.006, z * 0.97];
  const higher = ([x, y, z]) => [x, y + 0.012, z];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const side = [bottom[i], rim[i], rim[next], bottom[next]];
    addFace(...side);
    addFace(...side.map(inwards).reverse());
  }

  addFace(...bottom);
  addFace(...bottom.map(higher).reverse());
  return shapeFrom(positions);
}

/** One iron wheel in front, a dented tray full of sand, two handles. */
function barrow(shapes) {
  const IRON = '#4a4844';
  const wheel = [0, 0.19, -0.62];
  const tyre = new T.TorusGeometry(0.17, 0.022, 6, 20).rotateY(Math.PI / 2);
  shapes.madeOf('metal').add(tyre, '#2b2926', placeAt(...wheel));
  shapes.disc(...wheel, 0.035, 0.09, IRON, 'x', 8);
  for (let i = 0; i < 3; i++) {
    const spokes = new T.BoxGeometry(0.012, 0.32, 0.02);
    shapes.add(spokes, IRON, placeAt(...wheel, (i * Math.PI) / 3));
  }

  const load = new T.SphereGeometry(0.26, 14, 6, 0, 6.3, 0, 1.5).scale(0.95, 0.5, 1.35);
  shapes.add(barrowTray(), '#6a6d66').add(load, '#a98b60', placeAt(0, 0.5, -0.05));
  shapes.madeOf('wood');
  for (const side of SIDES) {
    const handle = new T.CylinderGeometry(0.017, 0.02, 1.42, 7);
    const leg = new T.BoxGeometry(0.03, 0.36, 0.03);
    shapes.add(handle, WOOD, placeAt(side * 0.22, 0.43, 0.12, Math.PI / 2 - 0.17));
    shapes.add(leg, IRON, placeAt(side * 0.22, 0.18, 0.34, -0.1));
  }

  shapes.madeOf();
}

/** Men at work: a red-edged triangle on a stand. */
function warning(shapes) {
  const INK = '#24211e';
  const triangle = (radius, z, color) => {
    const plate = new T.CylinderGeometry(radius, radius, 0.014, 3);
    shapes.add(plate.rotateX(Math.PI / 2).rotateZ(Math.PI), color, placeAt(0, 0.92, z));
  };

  const limb = (x, y, width, height, turn) =>
    shapes.add(new T.BoxGeometry(width, height, 0.006), INK, placeAt(x, y, 0.02, 0, 0, turn));

  shapes.madeOf('metal');
  triangle(0.36, 0, '#a5382c');
  triangle(0.235, 0.009, '#e5ddc8');
  triangle(0.33, -0.009, '#77736a');
  const head = new T.SphereGeometry(0.022, 10, 6).scale(1, 1, 0.3);
  const heap = new T.SphereGeometry(0.045, 10, 5, 0, 6.3, 0, 1.57).scale(1, 0.8, 0.15);
  shapes.add(head, INK, placeAt(0.005, 1.035, 0.02));
  limb(-0.012, 0.965, 0.032, 0.1, -0.35); // the body
  limb(-0.055, 0.895, 0.02, 0.09, -0.5); // the legs
  limb(0.012, 0.89, 0.02, 0.09, 0.3);
  limb(0.035, 0.955, 0.08, 0.014, -0.6); // the arms
  limb(0.07, 0.895, 0.012, 0.1, 0.5); // the shovel
  shapes.add(heap, INK, placeAt(0.09, 0.845, 0.02));
  for (const [x, z, forwards, aside] of [
    [-0.2, 0.02, 0, 0.1],
    [0.2, 0.02, 0, -0.1],
    [0, -0.2, 0.3, 0],
  ]) {
    const leg = new T.BoxGeometry(0.028, 0.92, 0.028);
    shapes.add(leg, '#55524b', placeAt(x, 0.45, z, forwards, 0, aside));
  }

  shapes.madeOf();
}

const PAINT = '#b07a2c';
const DULL_PAINT = '#8f6426';
const IRON = '#4b4844';
const DARK = '#26231f';

/** One of the iron rolls: hollow, with a crossed plate at each end. */
function addRoll(shapes, x, z, radius, width) {
  const roll = new T.CylinderGeometry(radius, radius, width, 36, 1, true).rotateZ(Math.PI / 2);
  shapes.add(roll, '#7b766d', placeAt(x, radius, z));
  for (const side of SIDES) {
    const outwards = (side * Math.PI) / 2;
    const at = (inside, turn = 0) => placeAt(x + side * (width / 2 - inside), radius, z, turn);
    const rim = new T.RingGeometry(radius * 0.84, radius, 36).rotateY(outwards);
    const plate = new T.CircleGeometry(radius * 0.84, 32).rotateY(outwards);
    shapes.add(rim, IRON, placeAt(x + (side * width) / 2, radius, z));
    shapes.add(plate, DULL_PAINT, at(0.05));
    for (let i = 0; i < 6; i++) {
      const spoke = new T.BoxGeometry(0.03, radius * 1.5, 0.06);
      shapes.add(spoke, DULL_PAINT, at(0.035, (i * Math.PI) / 6));
    }

    shapes.disc(x + side * (width / 2 + 0.01), radius, z, 0.1, 0.07, IRON, 'x', 14);
  }
}

/** A road roller with a diesel under the bonnet and a tin roof. */
function roller(shapes) {
  shapes.madeOf('metal');
  addRoll(shapes, 0, -1.62, 0.56, 1.1);
  for (const side of SIDES) {
    addRoll(shapes, side * 0.76, 1.05, 0.74, 0.44);
  }

  shapes.disc(0, 0.74, 1.05, 0.07, 1.9, IRON, 'x', 12);
  addSteeringFork(shapes);
  addRollerEngine(shapes);
  addRollerSeat(shapes);
  addTinRoof(shapes);
  for (const side of SIDES) {
    const x = side * 0.33;
    shapes
      .disc(x, 1.5, -1.23, 0.085, 0.08, IRON, 'z', 16)
      .disc(x, 1.5, -1.275, 0.07, 0.02, '#d8d2bc', 'z', 16); // lamps
  }

  shapes.box(0, 0.3, 1.9, 0.3, 0.16, 0.12, IRON).madeOf();
}

function addSteeringFork(shapes) {
  for (const side of SIDES) {
    shapes.box(side * 0.66, 0.72, -1.62, 0.07, 0.5, 0.22, PAINT);
  }

  shapes.box(0, 1.23, -1.62, 1.4, 0.1, 0.3, PAINT).disc(0, 1.35, -1.55, 0.12, 0.3, IRON, 'y', 14);
}

function addRollerEngine(shapes) {
  const bonnet = new T.CylinderGeometry(0.41, 0.41, 1.55, 20, 1, false, 0, Math.PI);
  bonnet.rotateZ(Math.PI / 2).rotateY(Math.PI / 2);
  shapes
    .box(0, 0.98, -0.2, 0.5, 0.22, 2.9, DULL_PAINT)
    .box(0, 1.32, -0.42, 0.82, 0.62, 1.55, PAINT)
    .add(bonnet, PAINT, placeAt(0, 1.6, -0.42));
  for (let i = 0; i < 9; i++) {
    shapes.box(0, 1.12 + i * 0.055, -1.205, 0.6, 0.022, 0.03, DARK); // the grille
  }

  for (const side of SIDES) {
    for (let i = 0; i < 6; i++) {
      shapes.box(side * 0.415, 1.32, -0.95 + i * 0.13, 0.012, 0.34, 0.05, DARK);
    }
  }

  shapes // the exhaust and the filler cap
    .disc(0.2, 2.25, -0.55, 0.035, 0.75, IRON, 'y', 10)
    .disc(0.2, 2.66, -0.55, 0.05, 0.1, DARK, 'y', 10)
    .disc(-0.12, 2.05, -0.8, 0.06, 0.1, IRON, 'y', 12);
}

/** The platform, the seat, the wheel and two levers. */
function addRollerSeat(shapes) {
  const LEATHER = '#3a2b20';
  const column = new T.CylinderGeometry(0.018, 0.018, 0.7, 8);
  const wheel = new T.TorusGeometry(0.2, 0.014, 8, 26).rotateX(Math.PI / 2);
  shapes
    .box(0, 0.86, 1.15, 1.02, 0.06, 1.35, IRON)
    .box(0, 1.22, 1.5, 0.5, 0.08, 0.42, LEATHER)
    .box(0, 1.45, 1.72, 0.5, 0.42, 0.06, LEATHER)
    .box(0, 1.03, 1.5, 0.12, 0.34, 0.2, IRON)
    .add(column, IRON, placeAt(0, 1.5, 0.72, 0.45))
    .add(wheel, DARK, placeAt(0, 1.82, 0.87, 0.45));
  for (const x of [-0.24, 0.27]) {
    const lever = new T.CylinderGeometry(0.011, 0.011, 0.6, 6);
    shapes.add(lever, IRON, placeAt(x, 1.2, 0.62, -0.2));
    shapes.add(new T.SphereGeometry(0.028, 8, 6), DARK, placeAt(x, 1.5, 0.56));
  }
}

function addTinRoof(shapes) {
  const RIDGES = 14;
  for (const x of [-0.6, 0.6]) {
    for (const z of [0.15, 1.95]) {
      shapes.box(x, 1.75, z, 0.04, 1.8, 0.04, IRON);
    }
  }

  for (let i = 0; i < RIDGES; i++) {
    const x = -0.8 + (1.6 * (i + 0.5)) / RIDGES;
    const y = 2.68 + (i % 2) * 0.018;
    const tone = i % 2 ? '#8d8a7c' : '#807c6e';
    shapes.box(x, y, 1.05, 1.6 / RIDGES + 0.004, 0.02, 2.2, tone);
  }

  shapes.box(0, 2.64, -0.04, 1.6, 0.05, 0.03, IRON).box(0, 2.64, 2.14, 1.6, 0.05, 0.03, IRON);
}

/** A pipe with a wall, lying along x. */
const thickPipe = (inner, outer, length) =>
  new T.LatheGeometry(
    [
      [outer, -length / 2],
      [outer, length / 2],
      [inner, length / 2],
      [inner, -length / 2],
      [outer, -length / 2],
    ].map(([x, y]) => new T.Vector2(x, y)),
    28,
  )
    .toNonIndexed()
    .rotateZ(Math.PI / 2);

/** Drains of cement, two on the ground and one on top, held by wedges. */
function pipes(shapes) {
  shapes.madeOf('stone');
  for (const [x, y, z, color] of [
    [0, 0.5, -0.52, '#a29b8d'],
    [0.06, 0.5, 0.52, '#979082'],
    [-0.05, 1.4, 0, '#aaa394'],
  ]) {
    shapes.add(thickPipe(0.39, 0.5, 2.5), color, placeAt(x, y, z));
    shapes.add(thickPipe(0.5, 0.565, 0.22), color, placeAt(x + 1.14, y, z)); // the collar
  }

  shapes.madeOf('wood');
  for (const x of [-0.8, 0.8]) {
    for (const side of SIDES) {
      shapes.box(x, 0.07, side * 1.08, 0.16, 0.14, 0.22, '#7a5a36');
    }
  }

  shapes.madeOf();
}

/** A brazier for the tar. */
function tools(shapes) {
  const basket = new T.CylinderGeometry(0.26, 0.2, 0.5, 14, 1, true);
  shapes
    .madeOf('metal')
    .add(basket, '#3a332c', placeAt(0, 0.5, 0))
    .disc(0, 0.3, 0, 0.2, 0.04, '#241d18', 'y', 14)
    .disc(0, 0.72, 0, 0.23, 0.03, '#17130f', 'y', 14);
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.1;
    const x = Math.cos(angle) * 0.17;
    shapes.box(x, 0.15, Math.sin(angle) * 0.17, 0.03, 0.32, 0.03, '#3a332c');
  }

  shapes.madeOf();
}

/** A lantern with red glass that hangs on the trestles at the corners. It is lit in the dark. */
function warningLamp(isDark) {
  const TIN = '#2f2c28';
  const z = 0.07;
  const shapes = new Shapes()
    .disc(0, 0.72, z, 0.05, 0.02, TIN, 'y', 10)
    .disc(0, 0.87, z, 0.045, 0.03, TIN, 'y', 10);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + 0.4;
    const out = [Math.cos(angle) * 0.045, Math.sin(angle) * 0.045];
    shapes.box(out[0], 0.795, z + out[1], 0.006, 0.14, 0.006, TIN);
  }

  const frame = new T.Mesh(
    shapes.geometry(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  );
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.036, 0.036, 0.125, 10).translate(0, 0.795, z),
    new T.MeshStandardMaterial({
      color: '#8c1f16',
      roughness: 0.25,
      emissive: '#ff3a1c',
      emissiveIntensity: isDark ? 2.6 : 0.12,
    }),
  );
  return new T.Group().add(frame, glass);
}

export { barrier, barrow, pipes, roller, sand, stones, tools, warning, warningLamp };
