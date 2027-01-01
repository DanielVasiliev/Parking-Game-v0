// Rooms of people who mend and make: shoes, bicycles, watches and armchairs; and where a man buys a
// suit. In each, x goes along the front with 0 in the middle, and -z into the room.
// "random" throws the dice for this shop.

import { placeAt } from '../../picture/shapes.js';
import { chair } from '../furniture.js';
import { BACK_WALL, counter, dummy, shelves } from './shop-fittings.js';
import { BRASS, bicycle, bicycleWheel, clock, displayStep, windowSpan } from './shop-goods.js';

const T = THREE;
const STEEL = '#8f918c';
const LEATHER = ['#3a2418', '#1d1a18', '#7a4424', '#8c2f28', '#54301c', '#a87a4a'];

/** The toe looks towards z. */
function shoe(shapes, x, y, z, color, turn = 0) {
  const place = (right, up, ahead) => placeAt(x, y, z, 0, turn).multiply(placeAt(right, up, ahead));
  shapes
    .add(new T.BoxGeometry(0.078, 0.045, 0.25), color, place(0, 0.03, 0))
    .add(new T.BoxGeometry(0.07, 0.07, 0.11), color, place(0, 0.08, -0.07))
    .add(new T.BoxGeometry(0.082, 0.012, 0.26), '#c9a06a', place(0, 0.006, 0));
}

/** Shoes that wait with a label on them, one on the iron foot, hides, and a stitching machine. */
function calzolaio(shapes, width, random) {
  const left = -width / 2 + 0.12;
  const end = width / 2 - 0.12;
  // the low bench with nails in compartments, and the iron foot beside it
  const bench = -0.1 * width;
  shapes.madeOf('wood').box(bench, 0.7, -1.2, 1.0, 0.05, 0.5, '#7a5836');
  for (const x of [-0.45, 0.45]) {
    for (const z of [-0.2, 0.2]) {
      shapes.box(bench + x, 0.35, -1.2 + z, 0.05, 0.68, 0.05, '#5f4428');
    }
  }

  shapes.box(bench, 0.76, -1.0, 1.0, 0.07, 0.02, '#5f4428').madeOf();
  for (let i = 0; i < 5; i++) {
    shapes.box(bench - 0.38 + i * 0.1, 0.735, -1.08, 0.085, 0.025, 0.085, '#4a3826');
    shapes.ball(bench - 0.38 + i * 0.1, 0.745, -1.08, 0.032, i % 2 ? STEEL : BRASS, [1, 0.4, 1]);
  }

  shapes
    .madeOf('metal')
    .disc(bench + 0.2, 0.84, -1.22, 0.022, 0.24, '#4a4a48', 'y', 8)
    .box(bench + 0.2, 0.96, -1.18, 0.07, 0.03, 0.22, '#4a4a48')
    .madeOf();
  shoe(shapes, bench + 0.2, 0.97, -1.18, LEATHER[2]);
  shoe(shapes, bench + 0.4, 0.725, -1.25, LEATHER[2], 0.3);
  chair(shapes, bench + 0.02, -1.86, Math.PI, '#6a4a2e');

  shelves(
    shapes,
    left,
    end,
    [0.55, 0.86, 1.17, 1.48, 1.79, 2.1],
    BACK_WALL + 0.17,
    0.3,
    '#6b4e34',
    0.25,
    (x, y, z) => {
      if (random() < 0.12) {
        return;
      }

      const color = LEATHER[Math.floor(random() * LEATHER.length)];
      shoe(shapes, x - 0.05, y, z, color);
      shoe(shapes, x + 0.05, y, z, color, 0.05);
      shapes.box(x + 0.05, y + 0.12, z + 0.02, 0.045, 0.05, 0.004, '#efe8d2');
    },
  );

  // rolled hides in the corner, soles on a string, and the machine on its iron stand
  for (let i = 0; i < 4; i++) {
    const roll = new T.CylinderGeometry(0.06, 0.06, 1.0, 10);
    const color = ['#a87a4a', '#7a4424', '#c9a06a', '#3a2418'][i];
    shapes.add(roll, color, placeAt(left + 0.16 + i * 0.1, 0.52, -2.15 + (i % 2) * 0.12, -0.1));
  }

  for (let i = 0; i < 7; i++) {
    const sole = new T.CylinderGeometry(0.045, 0.036, 0.008, 10)
      .rotateX(Math.PI / 2)
      .scale(1, 2.6, 1);
    shapes.add(
      sole,
      i % 2 ? '#c9a06a' : '#b58a54',
      placeAt(left + 0.05, 1.75, -0.65 - i * 0.17, 0, 1.4),
    );
  }

  const machine = end - 0.42;
  shapes.madeOf('metal');
  for (const side of [-0.2, 0.2]) {
    shapes.box(machine + side, 0.36, -1.5, 0.03, 0.72, 0.34, '#2b2a28');
  }

  shapes
    .madeOf('wood')
    .box(machine, 0.74, -1.5, 0.56, 0.04, 0.4, '#6b4a2e')
    .madeOf('metal')
    .box(machine + 0.14, 0.9, -1.5, 0.09, 0.28, 0.1, '#17171a')
    .box(machine - 0.02, 1.03, -1.5, 0.36, 0.07, 0.09, '#17171a')
    .box(machine - 0.17, 0.9, -1.5, 0.035, 0.24, 0.05, STEEL)
    .disc(machine + 0.22, 1.0, -1.5, 0.09, 0.02, BRASS, 'x', 16)
    .madeOf();
}

/** One on the stand, two under the ceiling, wheels and tyres on the wall, and a bench. */
function biciclette(shapes, width) {
  const left = -width / 2;
  const end = width / 2 - 0.2;
  const stand = 0.28;
  bicycle(shapes, placeAt(stand, 0.34, -1.05, 0, 0.12), '#a83a2e');
  shapes
    .madeOf('metal')
    .disc(stand - 0.2, 0.55, -1.12, 0.022, 1.1, '#4a5a60', 'y', 8)
    .box(stand - 0.2, 0.03, -1.12, 0.5, 0.05, 0.4, '#3a3a38')
    .madeOf();
  bicycle(shapes, placeAt(left + 0.72, 1.5, -0.62, 0, 0.1), '#3f6a5a');
  bicycle(shapes, placeAt(0.5, 1.55, -2.0, 0, -0.05), '#d8cba8');
  for (const [x, z] of [
    [left + 0.72, -0.62],
    [0.5, -2.0],
  ]) {
    for (const side of [-0.4, 0.4]) {
      shapes.box(x + side, 2.45, z, 0.008, 0.55, 0.008, '#3a3a38');
    }
  }

  // against the walls
  bicycle(shapes, placeAt(left + 0.3, 0, -1.25, 0, Math.PI / 2 - 0.08, 0), '#3f5f8a');
  for (let i = 0; i < 3; i++) {
    bicycleWheel(shapes, placeAt(end - 0.3, 0.34 + 0.02 * i, -2.3 + i * 0.13, -0.15));
  }

  shapes.madeOf('wood').box(left + 0.95, 0.86, BACK_WALL + 0.3, 1.3, 0.06, 0.5, '#6b4a2e');
  for (const x of [left + 0.36, left + 1.54]) {
    shapes.box(x, 0.42, BACK_WALL + 0.3, 0.07, 0.84, 0.44, '#5a3f28');
  }

  shapes.madeOf();
  for (let i = 0; i < 9; i++) {
    shapes.box(
      left + 0.45 + i * 0.12,
      1.24,
      BACK_WALL + 0.03,
      0.022,
      0.14 + (i % 4) * 0.03,
      0.014,
      STEEL,
    );
  }

  // saddles, a tin of patches and inner tubes
  for (let i = 0; i < 3; i++) {
    shapes.box(
      left + 0.5 + i * 0.3,
      0.92,
      BACK_WALL + 0.22,
      0.24,
      0.05,
      0.13,
      i % 2 ? '#2a2420' : '#6a3a22',
    );
  }

  for (let i = 0; i < 4; i++) {
    const tube = new T.TorusGeometry(0.16, 0.014, 5, 18);
    shapes.add(
      tube,
      i % 2 ? '#8a3a2e' : '#2a2826',
      placeAt(end - 0.1, 1.72, -1.7 - i * 0.07, 0, 1.3),
    );
  }

  // the pump
  shapes
    .madeOf('metal')
    .disc(left + 1.45, 0.3, -0.75, 0.026, 0.56, '#a83a2e', 'y', 10)
    .disc(left + 1.45, 0.66, -0.75, 0.008, 0.2, STEEL, 'y', 6)
    .box(left + 1.45, 0.77, -0.75, 0.2, 0.025, 0.025, '#3a2a1c')
    .box(left + 1.45, 0.015, -0.75, 0.2, 0.03, 0.08, '#3a3a38')
    .madeOf();
}

/** Clocks all over the wall, each with a time of its own, and watches on velvet. */
function orologeria(shapes, width, random) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.14;
  shapes
    .madeOf('wood')
    .box((left + end) / 2, 0.5, BACK_WALL + 0.02, end - left, 1, 0.04, '#4a3020')
    .madeOf();
  const RIMS = [BRASS, '#5a3a26', '#3a2a1c', '#8f918c'];
  const columns = Math.floor((end - left) / 0.42);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < columns; i++) {
      const x = left + ((end - left) * (i + 0.5 + (row % 2 ? 0.16 : -0.1))) / columns;
      const y = 1.32 + row * 0.42;
      const hour = 1 + random() * 11;
      const radius = 0.1 + ((i * 2 + row) % 3) * 0.028;
      if ((i + row) % 3 === 1) {
        pendulumClock(shapes, x, y, BACK_WALL + 0.06, hour);
      } else {
        clock(shapes, [x, y, BACK_WALL + 0.05], radius, { hour, rim: RIMS[(i + row) % 4] });
      }
    }
  }

  // the long-case clock in the corner
  const tall = end - 0.24;
  shapes
    .madeOf('wood')
    .box(tall, 0.16, -2.44, 0.46, 0.32, 0.3, '#5a3520')
    .box(tall, 0.78, -2.45, 0.32, 0.95, 0.24, '#6a4028')
    .box(tall, 1.02, -2.44, 0.42, 0.06, 0.28, '#5a3520')
    .madeOf();

  counter(shapes, left, right, -1.5, '#4a3020', '#6a4a32');
  // his lamp, tools and the watch on the counter
  const lamp = right - 0.2;
  shapes
    .madeOf('metal')
    .disc(lamp, 1.06, -1.55, 0.07, 0.025, '#2f4a3a', 'y', 14)
    .disc(lamp, 1.2, -1.55, 0.009, 0.28, BRASS, 'y', 7)
    .box(lamp - 0.08, 1.34, -1.55, 0.2, 0.012, 0.012, BRASS)
    .madeOf()
    .disc(lamp - 0.16, 1.32, -1.55, 0.045, 0.2, '#2f6a4a', 'x', 12);
  for (let i = 0; i < 5; i++) {
    shapes.disc(left + 0.16 + i * 0.1, 1.05, -1.38, 0.032, 0.014, i % 2 ? BRASS : STEEL, 'y', 12);
  }

  // rows of watches on dark velvet, and two alarm clocks
  displayStep(shapes, width, 0.56, -0.5, 0.5, '#4a3020');
  shapes
    .madeOf('cloth')
    .add(
      new T.BoxGeometry(right - left - 0.08, 0.02, 0.46).rotateX(Math.PI / 2),
      '#4a1f2a',
      placeAt((left + right) / 2, 0.72, -0.5, -0.75),
    )
    .madeOf();
  const count = Math.floor((right - left - 0.1) / 0.13);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < count; i++) {
      const up = -0.14 + row * 0.14;
      const place = placeAt((left + right) / 2, 0.72, -0.5, -0.75).multiply(
        placeAt((i - (count - 1) / 2) * 0.13, up, 0.016),
      );
      const strap = new T.BoxGeometry(0.02, 0.11, 0.006);
      const watch = new T.CylinderGeometry(0.02, 0.02, 0.012, 12).rotateX(Math.PI / 2);
      const face = new T.CylinderGeometry(0.016, 0.016, 0.016, 12).rotateX(Math.PI / 2);
      shapes
        .add(strap, i % 3 ? '#3a2418' : '#1d1a18', place)
        .add(watch, row % 2 ? STEEL : BRASS, place)
        .add(face, '#f2ecdc', place);
    }
  }

  for (const [x, color] of [
    [left + 0.16, '#a83a2e'],
    [right - 0.16, '#3f6a6a'],
  ]) {
    clock(shapes, [x, 1.0, -0.66], 0.085, { rim: color, hour: 7.05 });
    shapes.box(x, 0.77, -0.7, 0.2, 0.28, 0.1, '#5a3a26');
  }
}

function pendulumClock(shapes, x, y, z, hour) {
  shapes
    .madeOf('wood')
    .box(x, y - 0.03, z, 0.19, 0.4, 0.08, '#5a3520')
    .add(
      new T.ConeGeometry(0.15, 0.08, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5),
      '#6a4028',
      placeAt(x, y + 0.2, z),
    )
    .madeOf()
    .box(x, y - 0.13, z + 0.042, 0.11, 0.15, 0.004, '#2a211a')
    .box(x, y - 0.11, z + 0.046, 0.006, 0.12, 0.004, BRASS)
    .disc(x, y - 0.17, z + 0.048, 0.022, 0.008, BRASS, 'z', 12);
  clock(shapes, [x, y + 0.08, z + 0.03], 0.075, { hour });
}

/** A jacket on a hanger, seen from the side as on a rail. */
function jacketOnRail(shapes, x, y, z, color) {
  const body = new T.CylinderGeometry(0.16, 0.19, 0.72, 10).scale(0.3, 1, 1);
  const shoulders = new T.SphereGeometry(0.17, 10, 5, 0, 6.29, 0, 1.57).scale(0.34, 0.6, 1);
  shapes
    .madeOf('cloth')
    .add(body, color, placeAt(x, y - 0.5, z))
    .add(shoulders, color, placeAt(x, y - 0.15, z))
    .madeOf()
    .box(x, y - 0.03, z, 0.008, 0.07, 0.008, STEEL);
}

/** For men: three suits in the window, rails full of jackets, shirts in boxes, hats and ties. */
function abiti(shapes, width) {
  const { left, right } = windowSpan(width);
  const end = width / 2 - 0.14;
  const SUITS = ['#5f6f8c', '#8a7a5c', '#4a4c56', '#96948a', '#a8824e', '#5f7062', '#a3937a'];
  const TIES = ['#7a2a28', '#2f4a6a', '#a8884c', '#3f5a42', '#5a2f4a'];
  shapes
    .madeOf('cloth')
    .box((left + right) / 2, 0.06, -0.6, right - left, 0.1, 0.72, '#7a2f2a')
    .madeOf();
  const count = right - left > 1.9 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const x = left + 0.28 + (i * (right - left - 0.56)) / (count - 1);
    dummy(shapes, x, -0.52 - (i % 2) * 0.16, SUITS[i * 2], ['#ece6d8', '#d9e0e4', '#efe6d0'][i]);
  }

  // jackets on a rail at the back, hats above, shirts below
  shapes
    .madeOf('metal')
    .disc((left + end) / 2, 1.72, BACK_WALL + 0.3, 0.014, end - left, BRASS, 'x', 8)
    .madeOf();
  const jackets = Math.floor((end - left - 0.1) / 0.115);
  for (let i = 0; i < jackets; i++) {
    const x = left + 0.08 + i * 0.115;
    jacketOnRail(
      shapes,
      x,
      1.72,
      BACK_WALL + 0.28,
      SUITS[(i * 3 + Math.floor(i / 5)) % SUITS.length],
    );
  }

  shapes
    .madeOf('wood')
    .box((left + end) / 2, 1.86, BACK_WALL + 0.2, end - left, 0.03, 0.36, '#4a3020');
  shapes.box((left + end) / 2, 0.3, BACK_WALL + 0.24, end - left, 0.58, 0.4, '#4a3020').madeOf();
  for (let i = 0; i * 0.34 < end - left - 0.3; i++) {
    const x = left + 0.2 + i * 0.34;
    const color = ['#4d4a45', '#8a7a5c', '#2b2826', '#6a5a48'][i % 4];
    shapes
      .madeOf('cloth')
      .disc(x, 1.885, BACK_WALL + 0.2, 0.145, 0.014, color, 'y', 18)
      .disc(x, 1.94, BACK_WALL + 0.2, 0.088, 0.1, color, 'y', 16)
      .disc(x, 1.91, BACK_WALL + 0.2, 0.09, 0.025, '#1d1a18', 'y', 16)
      .madeOf();
    shapes.box(x, 0.3, BACK_WALL + 0.45, 0.3, 0.44, 0.012, '#63432c');
  }

  // the table with folded shirts and ties over a bar
  const table = (left + right) / 2;
  shapes
    .madeOf('wood')
    .box(table, 0.45, -1.42, 1.1, 0.88, 0.46, '#5a3a26')
    .box(table, 0.9, -1.42, 1.18, 0.035, 0.54, '#7a5236')
    .madeOf();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const color = ['#ece8dc', '#c9d6de', '#e2d6bc'][(i + j) % 3];
      shapes.box(table - 0.36 + i * 0.26, 0.94 + j * 0.04, -1.44, 0.22, 0.036, 0.3, color);
    }
  }

  shapes
    .madeOf('metal')
    .disc(table + 0.42, 1.1, -1.42, 0.01, 0.36, BRASS, 'y', 7)
    .disc(table + 0.42, 1.28, -1.42, 0.008, 0.3, BRASS, 'x', 7)
    .madeOf('cloth');
  TIES.forEach((color, i) => {
    shapes.box(table + 0.31 + i * 0.055, 1.13, -1.4, 0.042, 0.3, 0.008, color);
  });
  shapes.madeOf();
}

/** An armchair without its cloth on trestles, a finished one, bolts of cloth and sacks of wool. */
function tappezziere(shapes, width) {
  const left = -width / 2;
  const end = width / 2 - 0.2;
  const work = 0.1;
  shapes.madeOf('wood');
  for (const side of [-0.28, 0.28]) {
    shapes.box(work + side, 0.48, -1.2, 0.06, 0.05, 0.6, '#8a6840');
    for (const z of [-0.22, 0.22]) {
      shapes.box(work + side, 0.23, -1.2 + z, 0.045, 0.46, 0.045, '#8a6840');
    }
  }

  armchair(shapes, work, 0.5, -1.2, { cloth: '#cdbb90', isBare: true });
  armchair(shapes, left + 0.72, 0, -0.75, { cloth: '#6a2f34', turn: 0.35 });
  chair(shapes, end - 0.25, -0.85, 2.6, '#6a4a2e');
  shapes
    .madeOf('cloth')
    .box(end - 0.25, 0.495, -0.85, 0.37, 0.06, 0.37, '#5f7a6a', 0.5)
    .madeOf();

  // bolts of cloth lie on a rack
  shelves(
    shapes,
    left + 0.16,
    end + 0.04,
    [0.95, 1.3, 1.65, 2.0],
    BACK_WALL + 0.24,
    0.44,
    '#6b4e34',
    0.19,
    (x, y, z, row, i) => {
      const color = ['#6a2f34', '#4a5f52', '#a8884c', '#3f4f6a', '#b9a88a', '#8a4a34', '#5a4a5c'][
        (i * 3 + row) % 7
      ];
      shapes
        .madeOf('cloth')
        .disc(x, y + 0.085, z, 0.078, 0.44, color, 'z', 11)
        .madeOf();
      shapes.disc(x, y + 0.085, z + 0.222, 0.022, 0.008, '#b99f70', 'z', 8);
    },
  );
  for (let i = 0; i < 2; i++) {
    const x = end - 0.28 - i * 0.55;
    shapes.madeOf('cloth').ball(x, 0.3, -2.25, 0.27, i ? '#b8a680' : '#c4b48e', [1, 1.15, 0.9], 2);
    shapes.ball(x, 0.6, -2.25, 0.16, '#e6e0d0', [1.2, 0.6, 1], 1).madeOf();
  }
}

/** With "isBare" the springs and the sacking still show. */
function armchair(shapes, x, y, z, { cloth, isBare = false, turn = 0 }) {
  const at = (right, up, ahead) => placeAt(x, y, z, 0, turn).multiply(placeAt(right, up, ahead));
  const part = (size, color, ...place) =>
    shapes.add(new T.BoxGeometry(...size), color, at(...place));
  const wood = '#6a4428';
  shapes.madeOf('wood');
  for (const side of [-1, 1]) {
    for (const ahead of [-1, 1]) {
      part([0.05, 0.16, 0.05], wood, side * 0.28, 0.08, ahead * 0.24);
    }
  }

  part([0.64, 0.07, 0.58], wood, 0, 0.19, 0);
  shapes.madeOf('cloth');
  part([0.13, 0.3, 0.56], cloth, -0.29, 0.38, 0);
  part([0.13, 0.3, 0.56], cloth, 0.29, 0.38, 0);
  part([0.62, 0.62, 0.13], cloth, 0, 0.52, -0.25);
  for (const side of [-1, 1]) {
    const roll = new T.CylinderGeometry(0.075, 0.075, 0.56, 10).rotateX(Math.PI / 2);
    shapes.add(roll, cloth, at(side * 0.29, 0.53, 0));
  }

  shapes.add(
    new T.CylinderGeometry(0.08, 0.08, 0.62, 10).rotateZ(Math.PI / 2),
    cloth,
    at(0, 0.83, -0.25),
  );
  if (!isBare) {
    part([0.44, 0.15, 0.46], cloth, 0, 0.36, 0.04);
    shapes.madeOf();
    return;
  }

  shapes.madeOf('metal');
  for (let i = 0; i < 6; i++) {
    for (let coil = 0; coil < 3; coil++) {
      const ring = new T.TorusGeometry(0.05 - coil * 0.008, 0.006, 4, 10).rotateX(Math.PI / 2);
      shapes.add(
        ring,
        '#8b8d8a',
        at(((i % 3) - 1) * 0.14, 0.25 + coil * 0.05, i < 3 ? -0.06 : 0.12),
      );
    }
  }

  shapes.madeOf();
}

export { abiti, biciclette, calzolaio, orologeria, tappezziere };
