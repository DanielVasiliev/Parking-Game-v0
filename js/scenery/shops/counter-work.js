// What people do all day in the shops that sell or mend small things. Written like the tasks in
// shop-work.js, and the things they reach for stand where the "rooms-" files put them. "w" is the
// width of the shop. No graphics here.

const TO_ROOM = 0; // the ways somebody can face
const TO_STREET = Math.PI;
const TO_LEFT = -Math.PI / 2; // as seen from the street
const TO_RIGHT = Math.PI / 2;
const DOOR = 1.2; // metres on the right that belong to the door

const inFront = (right, up, ahead) => ({ right, up, ahead });
/** Of the shop window: the same for every width, because only the door takes something away. */
const MIDDLE = 0.04 - DOOR / 2 - 0.03;

/** Somebody behind a counter with its top at 1.05 and its middle at z = -1.5. */
const behindCounter = (x, z = -2.03) => ({ x, z, face: TO_STREET });
const atShelf = (x, z = -2.02) => ({ x, z, face: TO_ROOM });

/** Works on something on the counter with both hands. */
const handsOnCounter = (x, up = 1.13, z = -1.6) => ({
  right: [x - 0.09, up, z],
  left: [x + 0.13, up, z],
  bend: 0.18,
  nod: 0.25,
});

/** Holds a thing in the left hand and does something to it with the right one. */
const inBothHands = {
  right: inFront(0.07, 1.22, 0.31),
  left: inFront(-0.09, 1.16, 0.32),
  nod: 0.25,
};

const reachFor = (x, up, holds = []) => ({
  ...atShelf(x),
  lasts: 1.5,
  right: [x + 0.08, up, -2.4],
  left: inFront(-0.2, 1.0, 0.1),
  holds,
});

/** Scrapes ice cream out of a tub, puts it on a cone and hands it over. */
function gelateria() {
  const x = MIDDLE;
  const counter = { x, z: -1.72, face: TO_STREET };
  return [
    {
      ...counter,
      lasts: 3.6,
      right: [x - 0.16, 1.16, -1.3],
      left: inFront(-0.12, 1.22, 0.28),
      does: 'stir',
      bend: 0.24,
      nod: 0.25,
      holds: ['scoop', 'coneInLeft'],
    },
    { ...counter, lasts: 1.8, ...inBothHands, does: 'tap', holds: ['scoop', 'coneInLeft'] },
    { ...counter, lasts: 2, right: inFront(0.08, 1.4, 0.42), bend: 0.12, holds: ['cone'] },
    {
      ...counter,
      lasts: 3.4,
      right: [x - 0.05, 1.07, -1.38],
      does: 'rub',
      bend: 0.22,
      nod: 0.2,
      holds: ['cloth'],
    },
  ];
}

/** Stamps letters one after the other, and sorts them into the pigeonholes. */
function posta() {
  const x = MIDDLE - 0.42; // at the left one of two windows
  const counter = behindCounter(x, -1.92);
  const sorts = (right, up) => ({
    ...atShelf(right - 0.08),
    lasts: 1.5,
    right: [right, up, -2.34],
    left: inFront(-0.12, 1.14, 0.3),
    nod: up > 1.5 ? -0.1 : 0.1,
    holds: ['letter', 'letterInLeft'],
  });
  return [
    {
      ...counter,
      lasts: 7,
      ...handsOnCounter(x, 1.12, -1.5),
      does: 'tap',
      holds: ['stamp', 'letterInLeft'],
    },
    sorts(x - 0.05, 1.5),
    sorts(x + 0.3, 1.68),
    sorts(x + 0.12, 1.3),
  ];
}

/** Takes a jar from the shelf, weighs some of what is in it, and folds the paper. */
function drogheria(w) {
  const at = 0.04 * w;
  const counter = behindCounter(at - 0.1);
  return [
    reachFor(at - 0.15, 1.5),
    {
      ...counter,
      lasts: 4.5,
      right: [at - 0.2, 1.34, -1.62],
      left: [at + 0.02, 1.16, -1.66],
      does: 'shake',
      bend: 0.1,
      nod: 0.2,
      holds: ['scoop', 'paperBagInLeft'],
    },
    {
      ...counter,
      lasts: 3.4,
      ...handsOnCounter(at - 0.14),
      does: 'knead',
      leftDoes: 'knead',
      holds: ['paper'],
    },
  ];
}

/** Tries a screw at the counter, and hangs a tool back in its place. */
function ferramenta() {
  const x = MIDDLE - 0.1;
  const counter = behindCounter(x);
  return [
    {
      ...counter,
      lasts: 5,
      ...inBothHands,
      does: 'turn',
      holds: ['screwdriver', 'partInLeft'],
    },
    { ...counter, lasts: 3.5, ...handsOnCounter(x), does: 'stir', holds: ['paper'] },
    reachFor(x, 1.56, ['hammer']),
    { ...reachFor(x + 0.3, 1.58), does: 'tap' },
  ];
}

/** Solders inside the open television, and turns the knob of the meter. */
function elettrodomestici() {
  const open = MIDDLE - 0.2;
  const bench = behindCounter(open + 0.44, -2.02);
  return [
    {
      ...bench,
      lasts: 7,
      right: [open + 0.26, 1.16, -1.64],
      left: [open + 0.56, 1.02, -1.66],
      does: 'dab',
      bend: 0.24,
      nod: 0.3,
      holds: ['screwdriver'],
    },
    { ...bench, lasts: 3.4, ...inBothHands, does: 'rub', holds: ['cloth', 'partInLeft'] },
    { ...reachFor(open + 0.2, 1.34), lasts: 2.6, does: 'turn' },
  ];
}

/** Nails a sole on, looks at it, and brushes the shoe until it shines. */
function calzolaio(w) {
  const bench = -0.1 * w;
  const work = { x: bench + 0.2, z: -1.76, face: TO_STREET };
  return [
    {
      ...work,
      lasts: 7.6,
      right: [bench + 0.14, 1.14, -1.32],
      left: [bench + 0.32, 1.08, -1.34],
      does: 'hammer',
      bend: 0.28,
      nod: 0.25,
      holds: ['hammer'],
    },
    { ...work, lasts: 5, ...inBothHands, does: 'slice', holds: ['brush', 'shoeInLeft'] },
    { ...reachFor(bench + 0.1, 1.56, ['shoe']), x: bench + 0.1 },
  ];
}

/** Brushes a jacket on the rail, and folds shirts at the table. */
function abiti() {
  const x = MIDDLE;
  const table = { x, z: -1.92, face: TO_STREET };
  return [
    {
      ...atShelf(x - 0.1, -1.98),
      lasts: 4.6,
      right: [x - 0.05, 1.3, -2.3],
      left: [x - 0.28, 1.46, -2.26],
      does: 'comb',
      holds: ['brush'],
    },
    {
      ...table,
      lasts: 5,
      right: [x - 0.14, 1.1, -1.5],
      left: [x + 0.16, 1.1, -1.5],
      does: 'rub',
      leftDoes: 'rub',
      bend: 0.3,
      nod: 0.2,
    },
    {
      ...atShelf(x + 0.3, -2.0),
      lasts: 2,
      right: [x + 0.4, 1.5, -2.32],
      left: [x + 0.16, 1.5, -2.32],
      does: 'show',
    },
  ];
}

/** Trues the wheel of the bicycle on the stand, oils the chain, and files at the bench. */
function biciclette(w) {
  const stand = { x: -0.02, z: -1.56, face: TO_STREET };
  const bench = { x: -w / 2 + 0.95, z: -1.88, face: TO_ROOM };
  return [
    {
      ...stand,
      lasts: 6,
      right: [-0.2, 0.92, -1.18],
      left: [0.04, 0.9, -1.2],
      does: 'turn',
      bend: 0.42,
      nod: 0.15,
      holds: ['wrench'],
    },
    {
      ...stand,
      lasts: 4,
      right: [-0.06, 0.98, -1.2],
      left: [0.16, 1.1, -1.2],
      does: 'rub',
      bend: 0.36,
      nod: 0.2,
      holds: ['cloth'],
    },
    {
      ...bench,
      lasts: 5,
      right: [-w / 2 + 1.0, 1.06, -2.3],
      left: [-w / 2 + 0.8, 1.04, -2.3],
      does: 'file',
      bend: 0.22,
      nod: 0.25,
      holds: ['file'],
    },
  ];
}

/** Grinds something in the mortar, and looks for the right bottle. */
function farmacia(w) {
  const mortar = 0.04 * w;
  const counter = behindCounter(mortar + 0.06);
  return [
    {
      ...counter,
      lasts: 6,
      right: [mortar + 0.05, 1.33, -1.55],
      left: [mortar + 0.14, 1.14, -1.56],
      does: 'dab',
      bend: 0.14,
      nod: 0.25,
    },
    reachFor(mortar - 0.3, 1.78),
    { ...atShelf(mortar - 0.3), lasts: 3, ...inBothHands, does: 'show', holds: ['bottleInLeft'] },
    {
      ...counter,
      lasts: 3.4,
      ...handsOnCounter(mortar),
      does: 'slice',
      holds: ['pencil'],
    },
  ];
}

/** Takes packs from the wall, puts one on the counter, and types at the till. */
function tabacchi() {
  const x = MIDDLE;
  const counter = behindCounter(x + 0.1);
  return [
    { ...reachFor(x - 0.1, 1.62), does: 'shake' },
    { ...reachFor(x + 0.25, 1.44), does: 'shake' },
    { ...counter, lasts: 2, right: [x + 0.05, 1.13, -1.55], bend: 0.18, nod: 0.2 },
    {
      ...counter,
      lasts: 3,
      right: [x + 0.24, 1.3, -1.72],
      left: [x + 0.4, 1.28, -1.72],
      does: 'tap',
      nod: 0.25,
    },
  ];
}

/** Wraps a parcel, writes the price on it, and tidies the exercise books. */
function cartoleria() {
  const x = MIDDLE + 0.1;
  const counter = behindCounter(x);
  return [
    {
      ...counter,
      lasts: 4.5,
      ...handsOnCounter(x),
      does: 'knead',
      leftDoes: 'knead',
      holds: ['paper'],
    },
    { ...counter, lasts: 3.4, ...handsOnCounter(x), does: 'slice', holds: ['pencil'] },
    reachFor(x - 0.1, 1.42, ['book']),
    { ...reachFor(x + 0.2, 1.7), lasts: 2.4, does: 'rub', nod: -0.1, holds: ['cloth'] },
  ];
}

/** Bends over a clockwork with a fine screwdriver, holds it to his ear, and winds a wall clock. */
function orologeria() {
  const x = MIDDLE;
  const counter = behindCounter(x);
  return [
    {
      ...counter,
      lasts: 7,
      right: [x - 0.06, 1.2, -1.66],
      left: [x + 0.1, 1.16, -1.66],
      does: 'dab',
      bend: 0.26,
      nod: 0.35,
      holds: ['screwdriver', 'clockworkInLeft'],
    },
    {
      ...counter,
      lasts: 2.6,
      right: inFront(0.2, 1.5, 0.12),
      nod: 0.1,
      holds: ['clockwork'],
    },
    { ...reachFor(x - 0.1, 1.62), lasts: 3, does: 'turn' },
  ];
}

/** Winds up a tin car and lets it run over the counter, and dusts the dolls. */
function giocattoli() {
  const x = MIDDLE + 0.1;
  const counter = behindCounter(x);
  return [
    { ...counter, lasts: 3, ...inBothHands, does: 'turn', holds: ['toyCarInLeft'] },
    {
      ...counter,
      lasts: 3.6,
      right: [x, 1.12, -1.58],
      does: 'plane',
      bend: 0.2,
      nod: 0.25,
      holds: ['toyCar'],
    },
    { ...reachFor(x - 0.2, 1.46), lasts: 3, does: 'slice', holds: ['cloth'] },
  ];
}

/** Tacks the sacking on, smooths it down, and fetches a bolt of cloth. */
function tappezziere() {
  const chair = { x: 0.1 - 0.74, z: -1.22, face: TO_RIGHT };
  const other = { x: 0.1 + 0.76, z: -1.25, face: TO_LEFT };
  return [
    {
      ...chair,
      lasts: 7,
      right: [-0.24, 1.18, -1.1],
      left: [-0.24, 1.12, -1.36],
      does: 'hammer',
      bend: 0.24,
      nod: 0.2,
      holds: ['hammer'],
    },
    { x: -0.64, z: -1.9, lasts: 0 },
    {
      ...atShelf(0.1, -1.94),
      lasts: 2,
      right: [0.22, 1.42, -2.28],
      left: [-0.02, 1.42, -2.28],
      does: 'shake',
    },
    { x: 0.86, z: -1.9, lasts: 0 },
    {
      ...other,
      lasts: 5,
      right: [0.44, 1.14, -1.38],
      left: [0.44, 1.14, -1.12],
      does: 'rub',
      leftDoes: 'rub',
      bend: 0.26,
      nod: 0.2,
    },
    { x: 0.86, z: -1.9, lasts: 0 },
    { x: -0.64, z: -1.9, lasts: 0 },
  ];
}

export {
  abiti,
  biciclette,
  calzolaio,
  cartoleria,
  drogheria,
  elettrodomestici,
  farmacia,
  ferramenta,
  gelateria,
  giocattoli,
  orologeria,
  posta,
  tabacchi,
  tappezziere,
};
