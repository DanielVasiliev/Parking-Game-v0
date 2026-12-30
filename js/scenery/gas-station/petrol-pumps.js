// The pumps on their kerb: two for petrol, and a small one that mixes petrol with oil for scooters.

import { placeAt } from '../../picture/shapes.js';
import {
  BLUE,
  CHROME,
  CREAM,
  IRON,
  RED,
  RUBBER,
  YELLOW,
  roundedBox,
  sign,
  tube,
  write,
} from './station-parts.js';

const PUMP = { width: 0.62, height: 1.5, depth: 0.42 };
const TOPPER = { width: 0.56, height: 0.2, depth: 0.16 }; // the lit box with the kind of petrol
const DIAL = { width: 0.42, height: 0.34, up: 1.18 };
const PETROL = [
  { along: -1.05, name: 'SUPER', price: 120, paint: RED },
  { along: 0.45, name: 'NORMALE', price: 110, paint: BLUE },
];
const MIXER = 1.42; // where the one for scooters stands

/** What has been sold, how many litres that is, and the price of one. */
function drawDial(price, litres) {
  return (context, width, height) => {
    context.fillStyle = '#e9e4d2';
    context.fillRect(0, 0, width, height);
    const rows = [
      ['LIRE', price * litres],
      ['LITRI', litres],
      ['PREZZO', price],
    ];
    rows.forEach(([name, value], i) => {
      const y = height * (0.2 + i * 0.3);
      const size = height * 0.2;
      context.textAlign = 'left';
      write(context, name, [width * 0.2, y], size * 0.6, '#3a3630', width * 0.34);
      context.fillStyle = '#16150f';
      context.fillRect(width * 0.4, y - size * 0.62, width * 0.54, size * 1.24);
      write(context, String(value), [width * 0.67, y], size, '#efe9d4', width * 0.5);
    });
  };
}

function drawName(name, ink) {
  return (context, width, height) => {
    context.fillStyle = '#f3ead0';
    context.fillRect(0, 0, width, height);
    write(context, name, [width / 2, height / 2], height * 0.66, ink, width * 0.86);
  };
}

/** The nozzle in its holder on the right side of a pump, and its hose in a loop. */
function addHose(shapes, [x, foot, z], half) {
  const side = x + half;
  shapes.madeOf('none');
  shapes.box(side + 0.03, foot + 0.98, z, 0.06, 0.2, 0.14, IRON);
  shapes.madeOf('metal');
  shapes.add(
    tube(
      [
        [side + 0.08, foot + 1.12, z + 0.04],
        [side + 0.1, foot + 1.02, z + 0.02],
        [side + 0.09, foot + 0.9, z - 0.02],
      ],
      0.024,
    ),
    CHROME,
  );
  shapes.madeOf('none');
  shapes.add(
    tube(
      [
        [side + 0.09, foot + 0.9, z - 0.02],
        [side + 0.13, foot + 0.5, z - 0.03],
        [side + 0.12, foot + 0.24, z + 0.05],
        [side + 0.09, foot + 0.24, z + 0.15],
        [side + 0.03, foot + 0.5, z + 0.17],
        [side - 0.01, foot + 0.62, z + 0.15],
      ],
      0.017,
    ),
    RUBBER,
  );
}

function addPump({ isDark, shapes, signs }, { along, name, paint, price }, foot, out) {
  const { depth, height, width } = PUMP;
  const middle = foot + 0.08 + height / 2;
  shapes.madeOf('none');
  shapes.box(along, foot + 0.05, out, width - 0.06, 0.1, depth - 0.06, IRON);
  shapes.add(roundedBox(width, height, depth, 0.09), paint, placeAt(along, middle, out));
  // a pale belly, a chrome strip under the dial
  for (const side of [-1, 1]) {
    const face = out + side * (depth / 2);
    shapes.madeOf('none').box(along, foot + 0.48, face, width - 0.12, 0.62, 0.014, CREAM);
    shapes.madeOf('metal').box(along, foot + 0.86, face, width - 0.04, 0.03, 0.02, CHROME);
    shapes.box(along, foot + DIAL.up, face, DIAL.width + 0.05, DIAL.height + 0.05, 0.018, CHROME);
    const turn = side < 0 ? Math.PI : 0;
    const litres = name === 'SUPER' ? 15 : 10;
    const place = [along, foot + DIAL.up, face + side * 0.011];
    const size = [DIAL.width, DIAL.height];
    signs.push(sign(place, size, drawDial(price, litres), { glow: 0.55, isDark, turn }));
  }

  addHose(shapes, [along, foot, out], width / 2);
  const up = foot + 0.08 + height + TOPPER.height / 2 + 0.03;
  shapes.madeOf('metal').box(along, up - 0.12, out, 0.2, 0.05, 0.1, CHROME);
  const box = roundedBox(TOPPER.width, TOPPER.height, TOPPER.depth, 0.06);
  shapes.madeOf('none').add(box, CREAM, placeAt(along, up, out));
  for (const side of [-1, 1]) {
    const place = [along, up, out + side * (TOPPER.depth / 2 + 0.003)];
    const size = [TOPPER.width - 0.08, TOPPER.height - 0.07];
    const turn = side < 0 ? Math.PI : 0;
    signs.push(sign(place, size, drawName(name, paint), { glow: 0.95, isDark, turn }));
  }
}

/** Worked by hand: a post with a glass for the oil, and a lever. */
function addMixer({ isDark, shapes, signs }, foot, out) {
  shapes.madeOf('none');
  shapes.add(roundedBox(0.36, 0.78, 0.32, 0.05), YELLOW, placeAt(MIXER, foot + 0.42, out));
  shapes.disc(MIXER, foot + 1.0, out, 0.085, 0.34, '#8a5a1c', 'y', 16);
  shapes.madeOf('metal');
  shapes.disc(MIXER, foot + 0.83, out, 0.12, 0.04, CHROME, 'y', 16);
  shapes.disc(MIXER, foot + 1.19, out, 0.12, 0.05, CHROME, 'y', 16);
  for (const [x, z] of [
    [-0.1, 0],
    [0.1, 0],
    [0, 0.1],
    [0, -0.1],
  ]) {
    shapes.disc(MIXER + x, foot + 1.0, out + z, 0.008, 0.36, CHROME, 'y', 6);
  }

  shapes.add(
    tube(
      [
        [MIXER + 0.18, foot + 0.6, out],
        [MIXER + 0.25, foot + 0.72, out],
        [MIXER + 0.26, foot + 0.95, out + 0.02],
      ],
      0.012,
    ),
    IRON,
  );
  for (const side of [-1, 1]) {
    const place = [MIXER, foot + 0.58, out + side * 0.163];
    const turn = side < 0 ? Math.PI : 0;
    signs.push(sign(place, [0.3, 0.12], drawName('MISCELA', '#7c2a18'), { isDark, turn }));
  }
}

/** "station" collects { isDark, shapes, signs }; "foot" is the top of the kerb. */
function addPumps(station, foot, out) {
  PETROL.forEach((pump) => addPump(station, pump, foot, out));
  addMixer(station, foot, out);
}

export { PETROL, addPumps };
