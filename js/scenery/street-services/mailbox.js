// A red mailbox on the wall with two slots, one for letters within the town and one for everywhere
// else, as Italian mailboxes have had since 1961. The front is z, the wall is at z = -DEPTH / 2.

import { placeAt } from '../../picture/shapes.js';
import { SIZES } from '../../town/street-services.js';
import { roundedBox, sign, write } from '../gas-station/station-parts.js';

const WIDTH = SIZES.mailbox.halfWidth * 2;
const DEPTH = SIZES.mailbox.halfDepth * 2;
const HEIGHT = 0.62;
const MIDDLE = 1.3; // metres above the ground
const RED = '#9c2418';
const DARK_RED = '#74190f';
const IRON = '#23201e';
const CREAM = '#e3d8bd';
const SLOTS = ['PER LA CITTÀ', 'PER TUTTE LE ALTRE DESTINAZIONI'];
const SLOT = { up: 0.14, aside: 0.115, width: 0.18 }; // from the middle of the box

function drawFront(context, width, height) {
  const at = (x, y) => [width * (0.5 + x / WIDTH), height * (0.5 - y / HEIGHT)];
  const size = height / HEIGHT; // pixels for each metre
  write(context, 'POSTE', at(0, 0.245), size * 0.062, CREAM);
  // on two or three lines below the slots
  const lines = [SLOTS[0].split(/ (?=CITTÀ)/), ['PER TUTTE', 'LE ALTRE', 'DESTINAZIONI']];
  lines.forEach((words, i) => {
    const x = i ? SLOT.aside : -SLOT.aside;
    words.forEach((word, row) =>
      write(context, word, at(x, 0.072 - row * 0.03), size * 0.024, CREAM, size * 0.19),
    );
  });
  // the card with the hours when it is emptied
  const [left, top] = at(-0.085, -0.075);
  context.fillStyle = '#d9d0b8';
  context.fillRect(left, top, size * 0.17, size * 0.13);
  write(context, 'ORA DELLA LEVATA', at(0, -0.097), size * 0.016, '#3a332b', size * 0.15);
  ['9.30', '13.00', '18.30'].forEach((hour, row) =>
    write(context, hour, at(0, -0.127 - row * 0.027), size * 0.024, '#3a332b'),
  );
}

function buildMailbox(shapes) {
  const back = -DEPTH / 2;
  shapes.madeOf('none');
  shapes.add(roundedBox(WIDTH, HEIGHT, DEPTH - 0.02, 0.035), RED, placeAt(0, MIDDLE, 0.01));
  shapes.madeOf('metal');
  shapes.box(0, MIDDLE, back + 0.01, WIDTH - 0.06, HEIGHT + 0.09, 0.02, DARK_RED); // the wall plate
  // a lid that keeps the rain off, tilted to the street
  const lid = placeAt(0, MIDDLE + HEIGHT / 2 + 0.012, 0.015, 0.14);
  shapes.add(new THREE.BoxGeometry(WIDTH + 0.035, 0.022, DEPTH + 0.02), DARK_RED, lid);
  const front = DEPTH / 2;
  for (const side of [-1, 1]) {
    const x = side * SLOT.aside;
    const up = MIDDLE + SLOT.up;
    shapes.box(x, up, front + 0.001, SLOT.width, 0.03, 0.006, IRON);
    const flap = placeAt(x, up + 0.03, front + 0.014, 0.55);
    shapes.add(new THREE.BoxGeometry(SLOT.width + 0.02, 0.035, 0.008), DARK_RED, flap);
  }

  shapes.box(0, MIDDLE - 0.05, front + 0.001, WIDTH - 0.05, 0.006, 0.004, DARK_RED); // the door
  shapes.disc(0.19, MIDDLE - 0.14, front + 0.002, 0.013, 0.012, '#a08a4c', 'z', 10); // its lock
}

/** The writing on the front. */
const mailboxSign = (isDark) =>
  sign([0, MIDDLE, DEPTH / 2 + 0.0015], [WIDTH, HEIGHT], drawFront, { isDark });

export { buildMailbox, mailboxSign };
