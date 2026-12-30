// The five kinds of delivery trucks, as Italian firms drove them in the 1960s. Sizes and names are
// those of TRUCKS in js/town/deliveries.js. All places along a truck are metres from its front
// bumper, "up" is from the road.

import { CHROME, DARK, SIDES, TruckShapes } from './truck-parts.js';
import { placeAt } from '../shapes.js';

const T = THREE;
const CREAM = '#ddd3b8';
const FRAME = '#2b2826';
const WOOD = '#9a7a4e';
const OLD_WOOD = '#8a7250';
const WICKER = '#a98d58';

// ---------- fronts that several share

/** A cabin over the front axle, with a flat face. Gives half its width at a height. */
function addFlatCab(truck, { axle, color, length, top, width }) {
  const half = truck.body(
    [
      [0.1, 0.4, 0.04],
      [0.06, 0.62, 0.1],
      [0.08, 1.12, 0.12],
      [0.24, top - 0.13, 0.16],
      [0.5, top, 0.2],
      [length, top - 0.02, 0.14],
      [length, 0.4, 0.03],
    ],
    { width, color, upper: CREAM, waist: 1.16, edge: 0.13, lean: 0.05, axles: [axle], arch: 0.41 },
  );
  const across = width / 2 - 0.2;
  truck.windscreen(
    [
      [0.095, 1.22],
      [0.215, top - 0.25],
    ],
    [-across, 0, across],
  );
  truck.sideWindow(half, [0.36, length - 0.2], [1.24, top - 0.27], 0.1);
  truck.door(half, [0.3, length - 0.1], [0.84, top - 0.19], 0.14);
  truck.mirrors(half, 0.3, 1.36);
  truck.headlamps(width / 2 - 0.27, 0.82, 0.06);
  for (let i = 0; i < 6; i++) {
    truck.box([-0.34, 0.34], [0.7 + i * 0.055, 0.722 + i * 0.055], [0.03, 0.1], CHROME);
  }

  truck.box([-0.37, 0.37], [0.67, 1.04], [0.05, 0.1], DARK);
  truck.box([-width / 2 + 0.06, width / 2 - 0.06], [0.44, 0.57], [0, 0.09], CREAM);
  truck.boxes([width / 2 - 0.012, width / 2 + 0.004], [1.145, 1.17], [0.16, length - 0.04], CHROME);
  return half;
}

/** A long nose with separate mudguards, and the cabin behind it. */
function addNoseCab(truck, { axle, color, end, top, width }) {
  const cabStart = 1.12;
  truck.body(
    [
      [0.16, 0.5, 0.03],
      [0.13, 0.98, 0.14],
      [0.42, 1.14, 0.2],
      [cabStart + 0.1, 1.2],
      [cabStart + 0.1, 0.5],
    ],
    { width: 0.98, color, edge: 0.16, lean: 0.1 },
  );
  const half = truck.body(
    [
      [cabStart, 0.45, 0.02],
      [cabStart, 1.2, 0.04],
      [cabStart + 0.2, top - 0.1, 0.12],
      [cabStart + 0.4, top, 0.16],
      [end, top - 0.02, 0.16],
      [end, 0.45, 0.03],
    ],
    { width: width - 0.14, color, edge: 0.12, lean: 0.07 },
  );
  for (const side of SIDES) {
    truck.body(
      [
        [0.1, 0.46, 0.04],
        [0.16, 0.86, 0.26],
        [axle, 0.93, 0.3],
        [axle + 0.46, 0.78, 0.2],
        [axle + 0.62, 0.42, 0.06],
        [axle + 0.62, 0.36],
        [axle + 0.4, 0.36],
      ].map(([along, up, radius]) => [along, up, radius]),
      { width: 0.38, x: side * (width / 2 - 0.19), color, edge: 0.12, axles: [axle], arch: 0.38 },
    );
    truck.box(
      [Math.min(side * 0.55, (side * width) / 2), Math.max(side * 0.55, (side * width) / 2)],
      [0.36, 0.41],
      [axle + 0.55, end],
      FRAME,
    );
  }

  const across = width / 2 - 0.27;
  truck.windscreen(
    [
      [cabStart + 0.025, 1.28],
      [cabStart + 0.17, top - 0.19],
    ],
    [-across, 0, across],
  );
  truck.sideWindow(half, [cabStart + 0.26, end - 0.14], [1.26, top - 0.2], 0.08);
  truck.door(half, [cabStart + 0.15, end - 0.08], [0.52, top - 0.14], 0.16);
  truck.mirrors(half, cabStart + 0.18, 1.34);
  truck.headlamps(width / 2 - 0.2, 0.86, 0.12, 0.11);
  truck.box([-0.31, 0.31], [0.56, 0.97], [0.12, 0.18], DARK);
  for (let i = 0; i < 9; i++) {
    const x = -0.28 + i * 0.07;
    truck.box([x - 0.012, x + 0.012], [0.56, 0.98], [0.1, 0.16], CHROME);
  }

  truck.box([-width / 2 + 0.03, width / 2 - 0.03], [0.42, 0.53], [0, 0.07], CHROME);
  truck.box([-0.012, 0.012], [1.18, 1.2], [0.4, cabStart], CHROME);
  return half;
}

/** The frame under the load, mud flaps and the rear bumper. */
function addFrame(truck, start, floor) {
  const { length, width } = truck;
  truck.boxes([0.32, 0.42], [floor - 0.24, floor - 0.08], [start - 0.5, length - 0.06], FRAME);
  truck.box([-width / 2 + 0.02, width / 2 - 0.02], [floor - 0.08, floor], [start, length], FRAME);
  truck.boxes(
    [width / 2 - 0.27, width / 2 - 0.05],
    [0.24, floor - 0.08],
    [length - 0.36, length - 0.34],
    DARK,
  );
  truck.box([-0.62, 0.62], [0.42, 0.5], [length - 0.05, length], FRAME);
  truck.boxes([0.5, 0.58], [0.42, floor - 0.05], [length - 0.05, length], FRAME);
}

/** A side or tail of boards between two heights. */
function addBoards(truck, across, [low, high], along, count, color = WOOD) {
  truck.trim.madeOf('wood');
  const step = (high - low) / count;
  for (let i = 0; i < count; i++) {
    truck.box(across, [low + i * step + 0.008, low + (i + 1) * step - 0.008], along, color);
  }

  truck.trim.madeOf();
}

// ---------- the kinds

function breadVan(truck, color) {
  const { length, width } = truck;
  const axles = [0.68, 2.84];
  const half = truck.body(
    [
      [0.1, 0.34, 0.05],
      [0.02, 0.6, 0.16],
      [0.07, 1.06, 0.16],
      [0.42, 1.74, 0.16],
      [0.78, 1.93, 0.3],
      [length - 0.3, 1.94, 0.3],
      [length - 0.04, 1.5, 0.3],
      [length - 0.02, 0.6, 0.12],
      [length - 0.06, 0.34, 0.05],
    ],
    { width, color, upper: CREAM, waist: 1.03, edge: 0.17, lean: 0.07, axles, arch: 0.35 },
  );
  truck.wheels(axles, 0.28, width / 2 - 0.05, CREAM);
  truck.windscreen(
    [
      [0.1, 1.12],
      [0.37, 1.65],
    ],
    [-0.6, 0, 0.6],
  );
  truck.sideWindow(half, [0.46, 1.16], [1.14, 1.62], 0.2);
  truck.door(half, [0.26, 1.24], [0.68, 1.69], 0.28);
  truck.door(half, [1.34, 2.44], [0.44, 1.72]);
  truck.mirrors(half, 0.42, 1.24);
  truck.headlamps(0.55, 0.76, 0.045);
  truck.tailLamps(0.62, 0.66, length - 0.02);
  truck.boxes(
    [width / 2 - 0.02, width / 2 - 0.024 + 0.006],
    [1.02, 1.045],
    [0.24, length - 0.2],
    CHROME,
  );
  truck.box([-0.66, 0.66], [0.4, 0.5], [0, 0.08], CHROME);
  truck.box([-0.66, 0.66], [0.4, 0.5], [length - 0.07, length], CHROME);
  // the badge, and two doors at the back with small windows
  truck.trim.disc(0, 0.86, truck.front + 0.035, 0.07, 0.03, CHROME, 'z', 18);
  const rear = length - 0.028;
  for (const x of [-0.6, 0, 0.6]) {
    truck.box([x - 0.005, x + 0.005], [0.56, 1.5], [rear, rear + 0.014], DARK);
  }

  for (const side of SIDES) {
    const [near, far] = [side * 0.1, side * 0.46];
    const z = truck.front + length - 0.018;
    truck.pane([
      [near, 1.18, z],
      [far, 1.18, z],
      [far, 1.48, z],
      [near, 1.48, z],
    ]);
  }

  truck.box([0.03, 0.05], [0.9, 1.04], [rear, rear + 0.035], CHROME);
  // a rack on the roof with empty bread baskets
  for (const side of SIDES) {
    truck.bar(
      [side * 0.5, 2.0, truck.front + 0.98],
      [side * 0.5, 2.0, truck.front + 3.2],
      0.014,
      CHROME,
    );
    for (const along of [1.1, 2.1, 3.1]) {
      truck.bar(
        [side * 0.5, 1.9, truck.front + along],
        [side * 0.5, 2.0, truck.front + along],
        0.012,
        CHROME,
      );
    }
  }

  for (const along of [1.1, 1.6, 2.1, 2.6, 3.1]) {
    truck.bar([-0.5, 2.0, truck.front + along], [0.5, 2.0, truck.front + along], 0.012, CHROME);
  }

  truck.crate([-0.02, 2.01, 1.62], WICKER, [0.8, 0.2, 0.5]);
  truck.crate([0.03, 2.01, 2.24], '#9c8050', [0.8, 0.2, 0.5]);
  return {
    plates: { low: 0.56, front: 0 },
    words: { up: 0.79, along: 2.0, wide: 1.3, x: width / 2 - 0.02, style: 'script' },
  };
}

const FRUIT = ['#c8432f', '#d98a2c', '#7a9a3c', '#d9b63f', '#5f8a46', '#8a3a4c'];

function produceTruck(truck, color) {
  const { length, width } = truck;
  const axles = [0.72, 3.55];
  const [start, floor] = [2.14, 0.86];
  addNoseCab(truck, { axle: axles[0], color, end: 2.06, top: 1.92, width });
  addFrame(truck, start, floor);
  truck.wheels(axles, 0.34, width / 2 - 0.03, color);
  const edge = width / 2;
  // sides of slats between posts, the tail is down
  for (const side of SIDES) {
    const across = [side * edge - 0.02, side * edge + 0.004].sort((a, b) => a - b);
    addBoards(truck, across, [floor, floor + 0.72], [start, length], 4);
    for (const along of [start + 0.05, 2.9, 3.7, length - 0.05]) {
      const post = [side * (edge + 0.012) - 0.02, side * (edge + 0.012) + 0.02];
      truck.box(post, [floor - 0.06, floor + 0.78], [along - 0.03, along + 0.03], FRAME);
    }
  }

  addBoards(truck, [-edge, edge], [floor, floor + 0.95], [start, start + 0.025], 5);
  addBoards(
    truck,
    [-edge + 0.03, edge - 0.03],
    [floor - 0.34, floor - 0.02],
    [length - 0.02, length + 0.004],
    2,
  );
  truck.tailLamps(0.66, 0.46);
  // crates full of fruit; the back row is half unloaded
  let number = 0;
  for (const along of [2.42, 2.82, 3.22, 3.62, 4.02]) {
    for (const x of [-0.54, 0, 0.54]) {
      const levels = along > 4 ? (x > 0 ? 0 : 1) : along > 3.5 ? 2 : 3;
      for (let level = 0; level < levels; level++) {
        const up = floor + level * 0.25;
        truck.crate([x, up, along], level % 2 ? WOOD : '#b3955f');
        if (level === levels - 1) {
          addFruit(truck, [x, up + 0.17, along], number);
        }
      }

      number++;
    }
  }

  return {
    plates: { low: 0.52, front: 0, frontUp: 0.55 },
    words: { up: 0.72, along: 1.63, wide: 0.62, x: width / 2 - 0.068, style: 'door' },
  };
}

function addFruit(truck, [x, up, along], number) {
  const color = FRUIT[(number * 5) % FRUIT.length];
  for (let i = 0; i < 12; i++) {
    const [column, row] = [i % 4, Math.floor(i / 4)];
    const shift = ((i * 7 + number) % 5) * 0.004;
    truck.trim.ball(
      x + (column - 1.5) * 0.115 + shift,
      up + ((i * 3 + number) % 4) * 0.012,
      truck.front + along + (row - 1) * 0.11,
      0.062,
      color,
    );
  }
}

function meatTruck(truck, color) {
  const { length, width } = truck;
  const axles = [0.78, 3.52];
  const [start, floor, top] = [1.44, 0.72, 2.24];
  const white = '#dedace';
  addFlatCab(truck, { axle: axles[0], color, length: 1.36, top: 1.94, width: width - 0.08 });
  addFrame(truck, start, floor);
  truck.wheels(axles, 0.34, width / 2 - 0.04, CREAM);
  truck.body(
    [
      [start, floor, 0.05],
      [start, top, 0.12],
      [length - 0.02, top, 0.1],
      [length - 0.02, floor, 0.05],
    ],
    { width, color: white, edge: 0.07 },
  );
  // ribs that hold the insulation, a skirt, the cooler over the cabin
  const edge = width / 2;
  for (const up of [floor + 0.1, top - 0.14]) {
    truck.boxes(
      [edge - 0.01, edge + 0.008],
      [up, up + 0.035],
      [start + 0.08, length - 0.1],
      '#b9b6aa',
    );
  }

  for (const along of [start + 0.1, length - 0.13]) {
    truck.boxes(
      [edge - 0.01, edge + 0.008],
      [floor + 0.1, top - 0.11],
      [along, along + 0.03],
      '#b9b6aa',
    );
  }

  truck.box([-0.5, 0.5], [1.98, 2.2], [start - 0.3, start + 0.05], '#bdbab0');
  for (let i = 0; i < 5; i++) {
    truck.box(
      [-0.44, 0.44],
      [2.005 + i * 0.036, 2.02 + i * 0.036],
      [start - 0.312, start - 0.29],
      DARK,
    );
  }

  // the back: two thick doors, one of them open a hand's width, with long hinges and a bolt
  const rear = length - 0.025;
  truck.box([-0.008, 0.008], [floor + 0.08, top - 0.1], [rear, rear + 0.018], DARK);
  for (const side of SIDES) {
    const outer = [side * 0.79 - 0.006, side * 0.79 + 0.006];
    truck.box(outer, [floor + 0.08, top - 0.1], [rear, rear + 0.014], DARK);
    for (const up of [floor + 0.22, 1.46, top - 0.26]) {
      const hinge = [Math.min(side * 0.84, side * 0.52), Math.max(side * 0.84, side * 0.52)];
      truck.box(hinge, [up, up + 0.05], [rear, rear + 0.024], '#8f8d84');
    }
  }

  for (const up of [floor + 0.08, top - 0.1]) {
    truck.box([-0.79, 0.79], [up - 0.006, up + 0.006], [rear, rear + 0.014], DARK);
  }

  truck.bar(
    [0.09, floor + 0.12, truck.front + rear + 0.03],
    [0.09, top - 0.14, truck.front + rear + 0.03],
    0.013,
    CHROME,
  );
  truck.box([0.03, 0.2], [1.3, 1.34], [rear + 0.01, rear + 0.045], CHROME);
  truck.box([-0.5, 0.5], [0.42, 0.45], [length - 0.2, length], '#8f8d84');
  truck.tailLamps(0.72, 0.52, length - 0.02);
  return {
    plates: { low: 0.55, front: 0, frontUp: 0.505 },
    words: { up: 1.5, along: 3.0, wide: 2.3, x: width / 2 + 0.002, style: 'block' },
  };
}

function wineTruck(truck, color) {
  const { length, width } = truck;
  const axles = [0.78, 3.42];
  const [start, floor] = [1.46, 0.84];
  addFlatCab(truck, { axle: axles[0], color, length: 1.36, top: 1.94, width: width - 0.06 });
  addFrame(truck, start, floor);
  truck.wheels(axles, 0.34, width / 2 - 0.03, color);
  const edge = width / 2;
  for (const side of SIDES) {
    const across = [side * edge - 0.026, side * edge].sort((a, b) => a - b);
    addBoards(truck, across, [floor - 0.04, floor + 0.3], [start, length], 1, color);
    for (const along of [start + 0.03, 2.45, 3.45, length - 0.03]) {
      const post = [side * (edge + 0.006) - 0.012, side * (edge + 0.006) + 0.012];
      truck.box(post, [floor - 0.06, floor + 0.33], [along - 0.025, along + 0.025], FRAME);
    }
  }

  // a rack behind the cabin
  for (const x of [-0.75, -0.25, 0.25, 0.75]) {
    truck.box([x - 0.02, x + 0.02], [floor, 1.86], [start, start + 0.04], FRAME);
  }

  for (const up of [1.3, 1.84]) {
    truck.box([-0.77, 0.77], [up, up + 0.04], [start, start + 0.04], FRAME);
  }

  for (const along of [2.06, 3.04]) {
    for (const x of [-0.4, 0.4]) {
      addBarrel(truck, [x, floor + 0.39, along]);
    }

    addBarrel(truck, [0, floor + 0.94, along]);
  }

  // demijohns in straw at the back, one place is empty already
  for (const [x, along] of [
    [-0.56, 3.84],
    [0, 3.84],
    [0.56, 3.84],
    [-0.56, 4.24],
    [0.02, 4.26],
  ]) {
    addDemijohn(truck, [x, floor, along]);
  }

  truck.tailLamps(0.66, 0.5);
  return {
    plates: { low: 0.56, front: 0, frontUp: 0.505 },
    words: { up: floor + 0.13, along: 2.95, wide: 2.1, x: edge + 0.003, style: 'board' },
  };
}

/** A barrel on its side, along the truck: thicker in the middle, with iron hoops. */
function addBarrel(truck, [x, up, along]) {
  const [LONG, THICK, THIN] = [0.88, 0.345, 0.275];
  const outline = [];
  for (let i = 0; i <= 10; i++) {
    const part = i / 5 - 1;
    outline.push(new T.Vector2(THICK - (THICK - THIN) * part * part, (part * LONG) / 2));
  }

  const z = truck.front + along;
  const place = placeAt(x, up, z, Math.PI / 2);
  truck.trim.madeOf('wood').add(new T.LatheGeometry(outline, 20), '#80582f', place);
  for (const end of SIDES) {
    truck.trim.disc(x, up, z + end * (LONG / 2 - 0.03), THIN - 0.004, 0.02, '#957046', 'z', 20);
  }

  truck.trim.madeOf('metal');
  for (const part of [-0.86, -0.5, 0.5, 0.86]) {
    const radius = THICK - (THICK - THIN) * part * part + 0.004;
    const hoop = new T.CylinderGeometry(radius, radius, 0.045, 20, 1, true);
    truck.trim.add(hoop, '#4a4743', placeAt(x, up, z + (part * LONG) / 2, Math.PI / 2));
  }

  truck.trim.madeOf();
}

/** A fat green bottle in a basket, with a cork. */
function addDemijohn(truck, [x, up, along]) {
  const z = truck.front + along;
  const lathe = (points) =>
    new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      16,
    );
  const basket = lathe([
    [0.13, 0],
    [0.19, 0.06],
    [0.22, 0.2],
    [0.205, 0.32],
    [0.21, 0.33],
  ]);
  const bottle = lathe([
    [0.205, 0.3],
    [0.17, 0.4],
    [0.09, 0.47],
    [0.045, 0.51],
    [0.04, 0.58],
    [0.05, 0.6],
  ]);
  const { trim } = truck;
  trim.madeOf('cloth').add(basket, WICKER, placeAt(x, up, z));
  for (const y of [0.1, 0.2, 0.31]) {
    const rope = new T.TorusGeometry(y === 0.1 ? 0.2 : 0.217, 0.012, 5, 18);
    trim.add(rope, '#8d7344', placeAt(x, up + y, z, Math.PI / 2));
  }

  trim
    .madeOf()
    .add(bottle, '#2f4a35', placeAt(x, up, z))
    .disc(x, up + 0.61, z, 0.034, 0.05, '#b89a66', 'y', 10);
}

function canvasTruck(truck, color) {
  const { length, width } = truck;
  const axles = [0.72, 3.62];
  const [start, floor] = [2.16, 0.86];
  addNoseCab(truck, { axle: axles[0], color, end: 2.06, top: 1.9, width });
  addFrame(truck, start, floor);
  truck.wheels(axles, 0.34, width / 2 - 0.03, '#c9bfa4');
  const edge = width / 2;
  for (const side of SIDES) {
    const across = [side * edge - 0.026, side * edge].sort((a, b) => a - b);
    addBoards(truck, across, [floor - 0.04, floor + 0.38], [start, length], 2, OLD_WOOD);
  }

  addBoards(
    truck,
    [-edge + 0.03, edge - 0.03],
    [floor - 0.36, floor - 0.02],
    [length - 0.02, length + 0.004],
    2,
    OLD_WOOD,
  );
  addCover(truck, [start, length - 0.03], [floor + 0.34, 2.28]);
  truck.tailLamps(0.66, 0.46);
  addMixedLoad(truck, floor);
  return {
    plates: { low: 0.52, front: 0, frontUp: 0.475 },
    words: { up: 0.72, along: 1.63, wide: 0.62, x: width / 2 - 0.068, style: 'door' },
  };
}

/** Canvas over hoops: it sags between them, is tied down at the sides and rolled up at the back. */
function addCover(truck, [from, to], [low, high]) {
  const CLOTH = '#7d775c';
  const HOOPS = 4;
  const half = truck.width / 2 + 0.012;
  const arc = (sag, shift = 0) => {
    const points = [];
    for (let i = 0; i <= 22; i++) {
      // a box with very round upper corners
      const angle = Math.PI * (i / 22);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const x = Math.sign(c) * Math.abs(c) ** 0.42 * (half - sag * 0.7 * s);
      const up = low + (high - low - sag) * Math.abs(s) ** 0.55;
      points.push([x + shift * s, up]);
    }

    return points;
  };

  const sections = [];
  const COUNT = 28;
  for (let i = 0; i <= COUNT; i++) {
    const part = i / COUNT;
    const between = Math.abs(Math.sin(part * Math.PI * (HOOPS - 1)));
    const along = from + (to - from) * part;
    sections.push({ along, points: arc(0.05 * between, 0.008 * Math.sin(part * 19)) });
  }

  truck.trim.madeOf('cloth');
  truck.skin(sections, CLOTH);
  const inside = arc(0.08).map(([x, up]) => [x * 0.985, up]);
  truck.skin(
    [
      { along: to - 0.02, points: inside },
      { along: from + 0.04, points: inside },
    ],
    '#4b4736',
  );
  // the front is shut
  const closing = arc(0);
  truck.skin(
    [
      { along: from, points: closing.map(([x]) => [x, low]) },
      { along: from, points: closing },
    ],
    CLOTH,
  );
  const z = truck.front + to;
  const roll = [
    [-half + 0.12, high - 0.13, z],
    [half - 0.12, high - 0.13, z],
  ];
  truck.bar(...roll, 0.065, '#726c52', 10);
  for (const x of [-0.5, 0, 0.5]) {
    truck.trim.madeOf().box(x, high - 0.13, z, 0.03, 0.15, 0.145, '#4a3a28');
  }

  // ropes from the edge of the canvas to the hooks
  for (const side of SIDES) {
    for (let i = 0; i < 9; i++) {
      const along = truck.front + from + 0.14 + i * 0.28;
      const x = side * (half + 0.006);
      truck.bar(
        [x, low + 0.03, along],
        [x, low - 0.2, along + (i % 2 ? 0.06 : -0.06)],
        0.006,
        '#c2b48c',
        4,
      );
    }
  }
}

/** Seen through the open back: crates, sacks and a pair of tyres. */
function addMixedLoad(truck, floor) {
  const { trim } = truck;
  for (const [x, up, along] of [
    [-0.55, 0, 4.1],
    [-0.55, 0.32, 4.1],
    [-0.5, 0, 3.6],
    [0.05, 0, 3.7],
    [0.06, 0.32, 3.72],
    [0.55, 0.0, 3.4],
    [0.5, 0.32, 3.4],
  ]) {
    truck.crate([x, floor + up, along], OLD_WOOD, [0.52, 0.31, 0.46]);
    trim
      .madeOf('cloth')
      .box(x, floor + up + 0.17, truck.front + along, 0.48, 0.26, 0.42, '#6f6450')
      .madeOf();
  }

  trim.madeOf('cloth');
  for (const [x, up, along, turn] of [
    [0.5, 0.11, 4.2, 0.2],
    [0.52, 0.3, 4.17, -0.15],
  ]) {
    const sack = new T.IcosahedronGeometry(0.3, 2).scale(1, 0.38, 0.72);
    trim.add(sack, '#a89672', placeAt(x, floor + up, truck.front + along, 0, turn));
  }

  trim.madeOf();
  for (const level of [0.07, 0.21]) {
    const tyre = new T.TorusGeometry(0.2, 0.075, 8, 18);
    trim.add(tyre, '#1d1b19', placeAt(0.0, floor + level, truck.front + 4.25, Math.PI / 2));
  }
}

const BUILDERS = {
  bread: breadVan,
  canvas: canvasTruck,
  meat: meatTruck,
  produce: produceTruck,
  wine: wineTruck,
};

/** The shapes of a truck and where its words and number plates go. "spec" is one of TRUCKS. */
function buildTruck(type, spec, color) {
  const truck = new TruckShapes(spec);
  const { plates, words } = BUILDERS[type](truck, color);
  return {
    metal: truck.metalGeometry(),
    trim: truck.trim.geometry(),
    glass: truck.glassGeometry(),
    plates,
    words: { ...words, z: truck.front + words.along },
  };
}

export { addBoards, addFlatCab, addFrame, buildTruck };
