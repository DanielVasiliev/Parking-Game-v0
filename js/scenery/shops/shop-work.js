// What the people in the shops and workshops do all day, one round of tasks for each trade. How a
// task is written, and the names after "does", are explained in shop-day.js; the names after "holds"
// are in shop-tools.js. "w" is the width of the shop. The things they work on stand where the
// "rooms-" files put them. The barbers, and the shops in counter-work.js,
// have files of their own. No graphics here.

import { barbiere, salone } from './barber-work.js';
import * as counterWork from './counter-work.js';

const TO_ROOM = 0; // the ways somebody can face
const TO_STREET = Math.PI;
const TO_RIGHT = Math.PI / 2; // as seen from the street
const TO_LEFT = -Math.PI / 2;

/** Held in front of the body, wherever they are. */
const inFront = (right, up, ahead) => ({ right, up, ahead });

/** Only a corner on the way, where nobody stops. */
const passBy = (x, z) => ({ x, z, lasts: 0 });

/** The way that is a little to the right (or left, below 0) of another. */
const aside = (face, angle) => face + angle;

// ---------- where people eat and drink

/** Fetches plates, brings them to a table, and wipes another. */
function trattoria(w) {
  const tray = { right: inFront(0.16, 1.12, 0.36) };
  const fetch = { x: 0.33 * w, z: -2.1, face: TO_ROOM };
  const table = { x: 0.02 * w, z: -1.47, face: TO_STREET };
  const other = { x: -0.3 * w, z: -1.22, face: TO_STREET };
  return [
    {
      ...fetch,
      lasts: 2.6,
      right: [0.35 * w, 1.42, -2.46],
      left: [0.3 * w, 1.2, -2.42],
      does: 'shake',
    },
    { ...fetch, lasts: 0.8, ...tray, holds: ['plates'] },
    { ...passBy(0.33 * w, -1.45), ...tray, holds: ['plates'] },
    { ...table, lasts: 0.6, ...tray, holds: ['plates'] },
    { ...table, lasts: 1.8, right: [0.02 * w - 0.12, 0.9, -1.03], bend: 0.5, nod: 0.2 },
    {
      ...other,
      lasts: 5,
      right: [-0.3 * w - 0.08, 0.84, -0.92],
      does: 'rub',
      bend: 0.62,
      nod: 0.2,
      holds: ['cloth'],
    },
    { ...passBy(0.33 * w, -1.45) },
  ];
}

/** Makes a coffee, puts the cup on the counter, and wipes it. */
function bar(w) {
  const machine = { x: -0.13 * w, z: -2.05, face: aside(TO_STREET, 0.55) };
  const counter = { x: 0.02 * w, z: -2.02, face: TO_STREET };
  return [
    {
      ...machine,
      lasts: 3.2,
      right: [-0.19 * w, 1.5, -1.76],
      left: [-0.13 * w, 1.18, -1.66],
      does: 'turn',
      bend: 0.12,
      nod: 0.15,
    },
    {
      ...counter,
      lasts: 1.8,
      right: [0.03 * w, 1.13, -1.52],
      bend: 0.18,
      nod: 0.25,
      holds: ['cup'],
    },
    {
      ...counter,
      lasts: 5,
      right: [0.02 * w - 0.05, 1.1, -1.55],
      left: [0.02 * w + 0.25, 1.09, -1.68],
      does: 'rub',
      bend: 0.22,
      nod: 0.2,
      holds: ['cloth'],
    },
    {
      ...counter,
      lasts: 4.5,
      right: inFront(0.06, 1.2, 0.3),
      left: inFront(-0.08, 1.17, 0.32),
      does: 'shake',
      nod: 0.2,
      holds: ['cloth', 'glassInLeft'],
    },
  ];
}

/** Taps wine at the counter, takes it to a table, and wipes the table. */
function osteria(w) {
  const behind = { x: 0.3 * w, z: -2.5, face: TO_STREET };
  const table = { x: 0.06 * w + 0.72, z: -1.35, face: TO_LEFT };
  const jug = { right: inFront(0.17, 1.12, 0.32), holds: ['jug'] };
  return [
    {
      ...behind,
      lasts: 5,
      right: inFront(0.06, 1.2, 0.3),
      left: inFront(-0.08, 1.17, 0.32),
      does: 'shake',
      nod: 0.2,
      holds: ['cloth', 'glassInLeft'],
    },
    { ...behind, lasts: 1.2, right: [0.27 * w, 1.13, -2.15], bend: 0.1, nod: 0.2, holds: ['jug'] },
    { ...passBy(0.16 * w, -2.42), ...jug },
    { ...passBy(0.18 * w, -1.75), ...jug },
    {
      ...table,
      lasts: 3,
      right: [0.06 * w + 0.27, 0.98, -1.4],
      does: 'shake',
      bend: 0.35,
      nod: 0.2,
      holds: ['jug'],
    },
    {
      ...table,
      lasts: 4,
      right: [0.06 * w + 0.34, 0.83, -1.38],
      does: 'rub',
      bend: 0.6,
      nod: 0.2,
      holds: ['cloth'],
    },
    passBy(0.18 * w, -1.75),
    passBy(0.16 * w, -2.42),
  ];
}

/** Stirs what is in the pan and lifts it over to the trays. */
function friggitoria(w) {
  const stove = { x: 0.04 * w - 0.1, z: -1.62, face: aside(TO_ROOM, 0.12) };
  const trays = { x: -0.09 * w, z: -1.1, face: TO_STREET };
  return [
    {
      ...stove,
      lasts: 6,
      right: [0.04 * w, 1.24, -2.02],
      left: inFront(-0.2, 1.05, 0.12),
      does: 'stir',
      bend: 0.18,
      nod: 0.3,
      holds: ['ladle'],
    },
    {
      ...trays,
      lasts: 1.6,
      right: [-0.12 * w, 1.28, -0.76],
      does: 'shake',
      bend: 0.15,
      nod: 0.3,
      holds: ['ladle'],
    },
    {
      ...trays,
      lasts: 4,
      right: [-0.13 * w, 1.14, -0.72],
      left: [-0.05 * w, 1.14, -0.72],
      does: 'knead',
      leftDoes: 'knead',
      bend: 0.2,
      nod: 0.25,
      holds: ['paper'],
    },
  ];
}

// ---------- food

/** Takes loaves from the shelf to the counter and dusts the crumbs off. */
function forno(w) {
  const shelf = { x: -0.08 * w, z: -2.05, face: TO_ROOM };
  const counter = { x: -0.1 * w, z: -2.0, face: TO_STREET };
  return [
    {
      ...shelf,
      lasts: 1.6,
      right: [0.02 * w, 1.46, -2.38],
      left: [-0.14 * w, 1.46, -2.38],
      holds: [],
    },
    {
      ...shelf,
      lasts: 0.5,
      right: inFront(0.1, 1.2, 0.33),
      left: inFront(-0.12, 1.2, 0.33),
      holds: ['loaf'],
    },
    {
      ...counter,
      lasts: 1.6,
      right: [-0.12 * w, 1.17, -1.58],
      left: [-0.05 * w, 1.15, -1.58],
      bend: 0.15,
      nod: 0.25,
      holds: ['loaf'],
    },
    {
      ...counter,
      lasts: 4.5,
      right: [-0.12 * w, 1.13, -1.6],
      left: [-0.05 * w, 1.13, -1.6],
      does: 'knead',
      leftDoes: 'knead',
      bend: 0.22,
      nod: 0.25,
      holds: ['paper'],
    },
  ];
}

/** Slices ham, then weighs it. */
function alimentari(w) {
  const slicer = { x: -0.24 * w, z: -2.08, face: aside(TO_STREET, 0.1) };
  const scales = { x: 0.0, z: -2.05, face: TO_STREET };
  return [
    {
      ...slicer,
      lasts: 7,
      right: [-0.28 * w, 1.42, -1.72],
      left: [-0.18 * w, 1.2, -1.72],
      does: 'slice',
      bend: 0.12,
      nod: 0.2,
    },
    {
      ...scales,
      lasts: 2.2,
      right: [0.03 * w, 1.24, -1.68],
      bend: 0.12,
      nod: 0.15,
      holds: ['paper'],
    },
    {
      ...scales,
      lasts: 4,
      right: [-0.06 * w, 1.12, -1.62],
      left: [0.04 * w, 1.16, -1.72],
      does: 'knead',
      bend: 0.2,
      nod: 0.25,
      holds: ['paper'],
    },
  ];
}

/** Turns the fruit so that the best side shows, and weighs some. */
function frutta(w) {
  const crates = { x: -0.03 * w, z: -1.68, face: TO_STREET };
  const scales = { x: 0.3 * w - 0.72, z: -1.85, face: TO_RIGHT };
  return [
    {
      ...crates,
      lasts: 4.5,
      right: [-0.09 * w, 1.08, -1.25],
      left: [0.03 * w, 1.06, -1.25],
      does: 'stir',
      bend: 0.3,
      nod: 0.25,
    },
    {
      ...crates,
      lasts: 3.6,
      right: inFront(0.07, 1.2, 0.3),
      left: inFront(-0.08, 1.17, 0.3),
      does: 'rub',
      nod: 0.25,
      holds: ['cloth', 'fruitInLeft'],
    },
    { ...scales, lasts: 2.4, right: [0.3 * w - 0.2, 1.38, -1.88], bend: 0.15, holds: ['fruit'] },
    {
      ...scales,
      lasts: 1.4,
      right: [0.3 * w - 0.2, 1.4, -1.88],
      does: 'shake',
      bend: 0.12,
      nod: 0.1,
    },
  ];
}

/** Scales and cuts a fish, and puts it on the scales. */
function pesce(w) {
  const board = { x: 0.2 * w, z: -2.32, face: TO_STREET };
  return [
    {
      ...board,
      lasts: 6,
      right: [0.17 * w, 1.13, -1.92],
      left: [0.25 * w, 1.09, -1.9],
      does: 'chop',
      bend: 0.2,
      nod: 0.25,
      holds: ['knife', 'fishInLeft'],
    },
    {
      ...board,
      lasts: 3.6,
      right: [0.18 * w, 1.13, -1.92],
      left: [0.25 * w, 1.09, -1.9],
      does: 'rub',
      bend: 0.2,
      nod: 0.25,
      holds: ['knife', 'fishInLeft'],
    },
    { ...board, lasts: 1.8, right: [0.13 * w, 1.47, -1.95], bend: 0.08, holds: ['fish'] },
  ];
}

/** Chops at the block, and lays the cuts on the counter. */
function macelleria(w) {
  const block = { x: 0.27 * w, z: -2.12, face: aside(TO_STREET, -0.65) };
  const counter = { x: 0.03 * w, z: -2.36, face: TO_STREET };
  return [
    {
      ...block,
      lasts: 6.2,
      right: [0.31 * w, 1.0, -1.86],
      left: [0.37 * w, 0.92, -1.88],
      does: 'chop',
      bend: 0.32,
      nod: 0.25,
      holds: ['cleaver'],
    },
    {
      ...counter,
      lasts: 1.8,
      right: [0.02 * w, 1.13, -1.95],
      left: [0.08 * w, 1.13, -1.95],
      bend: 0.15,
      nod: 0.25,
      holds: ['meat'],
    },
    {
      ...counter,
      lasts: 4.4,
      right: [0.0, 1.13, -1.93],
      left: [0.08 * w, 1.12, -1.95],
      does: 'slice',
      bend: 0.2,
      nod: 0.25,
      holds: ['knife'],
    },
  ];
}

/** The same with a block at the other end, and scales with a dial. */
function norcineria(w) {
  const right = w / 2 - 1.14;
  const left = -w / 2;
  const block = { x: right - 0.46, z: -1.93, face: TO_STREET };
  const scales = { x: left + 0.62, z: -2.2, face: aside(TO_STREET, 0.2) };
  return [
    {
      ...block,
      lasts: 6.2,
      right: [right - 0.52, 1.06, -1.63],
      left: [right - 0.3, 0.95, -1.62],
      does: 'chop',
      bend: 0.25,
      nod: 0.3,
      holds: ['cleaver'],
    },
    { ...scales, lasts: 2, right: [left + 0.36, 1.32, -1.78], bend: 0.15, holds: ['meat'] },
    {
      ...scales,
      lasts: 4,
      right: [left + 0.5, 1.13, -1.78],
      left: [left + 0.84, 1.12, -1.8],
      does: 'slice',
      bend: 0.2,
      nod: 0.25,
      holds: ['knife'],
    },
  ];
}

/** Weighs loose pasta, and puts tins back on the half-empty shelf. */
function spaccio(w) {
  const counter = { x: -0.09 * w, z: -2.08, face: TO_STREET };
  const shelf = { x: 0.0, z: -2.12, face: TO_ROOM };
  return [
    {
      ...counter,
      lasts: 5.5,
      right: [-0.12 * w, 1.36, -1.66],
      left: [-0.05 * w, 1.16, -1.68],
      does: 'shake',
      bend: 0.1,
      nod: 0.2,
      holds: ['scoop', 'paperBagInLeft'],
    },
    {
      ...counter,
      lasts: 1.6,
      right: [-0.14 * w, 1.13, -1.62],
      left: [-0.05 * w, 1.13, -1.62],
      bend: 0.18,
      nod: 0.25,
      holds: ['tin'],
    },
    {
      ...shelf,
      lasts: 1.8,
      right: [0.05 * w, 1.44, -2.42],
      left: inFront(-0.2, 1.0, 0.1),
      does: 'shake',
      holds: ['tin'],
    },
    {
      ...shelf,
      lasts: 2.4,
      right: [0.04 * w, 1.72, -2.42],
      left: inFront(-0.2, 1.0, 0.1),
      does: 'rub',
      nod: -0.25,
      holds: ['cloth'],
    },
  ];
}

/** Wipes the bottles one by one and puts them back. */
function vino(w) {
  const shelf = { x: 0.13 * w, z: -2.12, face: TO_ROOM };
  const counter = { x: 0.15 * w, z: -2.16, face: TO_STREET };
  return [
    {
      ...shelf,
      lasts: 1.4,
      right: [0.17 * w, 1.62, -2.45],
      left: inFront(-0.18, 1.05, 0.15),
      nod: -0.15,
    },
    {
      ...shelf,
      lasts: 0.4,
      right: inFront(0.1, 1.2, 0.3),
      left: inFront(-0.14, 1.12, 0.26),
      holds: ['bottle'],
    },
    {
      ...counter,
      lasts: 5,
      right: inFront(0.07, 1.22, 0.31),
      left: inFront(-0.09, 1.16, 0.32),
      does: 'shake',
      nod: 0.25,
      holds: ['cloth', 'bottleInLeft'],
    },
    {
      ...counter,
      lasts: 1.6,
      right: [0.14 * w, 1.13, -1.78],
      bend: 0.12,
      nod: 0.2,
      holds: ['bottle'],
    },
    {
      ...counter,
      lasts: 3.4,
      right: [0.13 * w, 1.1, -1.78],
      left: [0.21 * w, 1.09, -1.85],
      does: 'slice',
      bend: 0.18,
      nod: 0.25,
      holds: ['pencil'],
    },
  ];
}

/** Knocks the hoops of the big barrel tight, then holds a glass to the light and tastes. */
function cantina() {
  const barrel = { x: 0.36, z: -1.45, face: TO_LEFT };
  const light = { x: 0.3, z: -1.25, face: aside(TO_STREET, -0.3) };
  return [
    {
      ...barrel,
      lasts: 6.6,
      right: [0.02, 1.16, -1.5],
      left: [-0.08, 1.2, -1.24],
      does: 'hammer',
      bend: 0.15,
      nod: 0.15,
      holds: ['mallet'],
    },
    { ...light, lasts: 2.6, right: inFront(0.13, 1.6, 0.36), nod: -0.12, holds: ['wine'] },
    { ...light, lasts: 1.7, right: inFront(0.04, 1.5, 0.2), nod: -0.22, holds: ['wine'] },
    {
      ...light,
      lasts: 1.6,
      right: inFront(0.17, 1.2, 0.33),
      does: 'stir',
      nod: 0.2,
      holds: ['wine'],
    },
  ];
}

// ---------- coffee

/** Grinds coffee, serves a cup, and fills a bag with beans. */
function romazza(w) {
  const left = -w / 2;
  const machine = { x: left + 1.36, z: -2.16, face: aside(TO_STREET, 0.35) };
  const counter = { x: left + 1.52, z: -2.16, face: TO_STREET };
  return [
    {
      ...machine,
      lasts: 3.2,
      right: [left + 1.13, 1.42, -1.8],
      left: [left + 1.34, 1.16, -1.78],
      does: 'turn',
      bend: 0.14,
      nod: 0.1,
    },
    {
      ...counter,
      lasts: 1.6,
      right: [left + 1.46, 1.13, -1.66],
      bend: 0.2,
      nod: 0.25,
      holds: ['cup'],
    },
    {
      ...counter,
      lasts: 5,
      right: inFront(0.08, 1.33, 0.32),
      left: inFront(-0.09, 1.14, 0.34),
      does: 'shake',
      nod: 0.25,
      holds: ['scoop', 'redBagInLeft'],
    },
    {
      ...counter,
      lasts: 1.6,
      right: [left + 1.62, 1.16, -1.72],
      bend: 0.12,
      nod: 0.2,
      holds: ['redBag'],
    },
  ];
}

/** Puts a coffee machine together at the workbench, and polishes the finished one. */
function daggia(w) {
  const right = w / 2 - 1.14;
  const left = -w / 2;
  const parts = { x: right - 0.66, z: -2.2, face: TO_STREET };
  const machine = { x: left + 1.4, z: -2.2, face: aside(TO_STREET, 0.6) };
  return [
    {
      ...parts,
      lasts: 6,
      right: [right - 0.72, 1.18, -1.8],
      left: [right - 0.5, 1.12, -1.8],
      does: 'turn',
      bend: 0.18,
      nod: 0.3,
      holds: ['screwdriver'],
    },
    {
      ...parts,
      lasts: 2.6,
      right: inFront(0.08, 1.25, 0.3),
      left: inFront(-0.08, 1.2, 0.3),
      does: 'rub',
      nod: 0.25,
      holds: ['cloth', 'partInLeft'],
    },
    {
      ...machine,
      lasts: 4.6,
      right: [left + 1.12, 1.5, -1.92],
      left: [left + 1.3, 1.12, -1.8],
      does: 'rub',
      bend: 0.12,
      nod: 0.1,
      holds: ['cloth'],
    },
  ];
}

// ---------- goods

/** Ties a bunch at the table and fetches more flowers from the buckets. */
function fiori(w) {
  const table = { x: 0.12 * w - 0.95, z: -2.1, face: TO_RIGHT };
  const buckets = { x: -0.13 * w, z: -1.72, face: TO_STREET };
  return [
    {
      ...table,
      lasts: 6,
      right: [0.12 * w - 0.55, 1.18, -1.98],
      left: [0.12 * w - 0.58, 1.14, -2.18],
      does: 'chop',
      bend: 0.12,
      nod: 0.25,
      holds: ['scissors', 'flowersInLeft'],
    },
    {
      ...buckets,
      lasts: 2.6,
      right: [-0.18 * w, 1.24, -1.3],
      left: [-0.08 * w, 1.2, -1.32],
      does: 'shake',
      bend: 0.22,
      nod: 0.25,
    },
    {
      ...buckets,
      lasts: 1.6,
      right: inFront(0.12, 1.3, 0.3),
      does: 'shake',
      nod: 0.15,
      holds: ['flowers'],
    },
  ];
}

/** Cuts cloth at the table, and pins the jacket on a dummy. */
function sartoria(w) {
  const table = { x: 0.1 * w - 1.02, z: -1.75, face: TO_RIGHT };
  const dummy = { x: -0.13 * w - 0.02, z: -1.1, face: TO_STREET };
  return [
    {
      ...table,
      lasts: 6,
      right: [0.1 * w - 0.55, 0.92, -1.62],
      left: [0.1 * w - 0.55, 0.9, -1.88],
      does: 'chop',
      bend: 0.38,
      nod: 0.2,
      holds: ['scissors'],
    },
    {
      ...dummy,
      lasts: 5.5,
      right: [-0.13 * w - 0.18, 1.46, -0.82],
      left: [-0.13 * w + 0.17, 1.4, -0.82],
      does: 'tap',
      leftDoes: 'turn',
      bend: 0.05,
      nod: 0.15,
    },
    {
      ...dummy,
      lasts: 3,
      right: [-0.13 * w - 0.15, 1.12, -0.84],
      left: [-0.13 * w + 0.16, 1.12, -0.84],
      does: 'rub',
      bend: 0.25,
      nod: 0.25,
    },
  ];
}

/** Puts books away, dusts the shelf, and leafs through one. */
function libri(w) {
  const shelf = { x: 0.03 * w, z: -2.08, face: TO_ROOM };
  const table = { x: -0.1 * w, z: -2.1, face: TO_STREET };
  const farShelf = { x: -0.25 * w, z: -2.08, face: TO_ROOM };
  return [
    {
      ...table,
      lasts: 5,
      right: inFront(0.12, 1.14, 0.3),
      left: inFront(-0.1, 1.14, 0.32),
      does: 'slice',
      nod: 0.35,
      holds: ['openBookInLeft'],
    },
    {
      ...table,
      lasts: 1.2,
      right: [-0.13 * w, 0.98, -1.75],
      bend: 0.25,
      nod: 0.25,
      holds: ['book'],
    },
    {
      ...shelf,
      lasts: 1.8,
      right: [0.06 * w, 1.75, -2.44],
      does: 'shake',
      nod: -0.15,
      holds: ['book'],
    },
    {
      ...farShelf,
      lasts: 4,
      right: [-0.22 * w, 1.38, -2.4],
      left: inFront(-0.2, 1.0, 0.1),
      does: 'slice',
      holds: ['cloth'],
    },
  ];
}

/** Brushes a shoe, puts it in the window, and tidies the boxes. */
function scarpe(w) {
  const display = { x: -0.03 * w, z: -1.65, face: TO_STREET };
  const boxes = { x: 0.04 * w, z: -2.0, face: TO_ROOM };
  return [
    {
      ...display,
      lasts: 5.5,
      right: inFront(0.08, 1.24, 0.31),
      left: inFront(-0.09, 1.16, 0.32),
      does: 'slice',
      nod: 0.25,
      holds: ['brush', 'shoeInLeft'],
    },
    {
      ...display,
      lasts: 1.7,
      right: [-0.08 * w, 1.22, -1.2],
      bend: 0.22,
      nod: 0.25,
      holds: ['shoe'],
    },
    { ...boxes, lasts: 1.4, right: [0.1 * w, 1.3, -2.38], left: [-0.0, 1.3, -2.38] },
    {
      ...boxes,
      lasts: 1.6,
      right: inFront(0.13, 1.18, 0.33),
      left: inFront(-0.15, 1.18, 0.33),
      nod: 0.25,
      holds: ['shoebox'],
    },
    {
      ...boxes,
      lasts: 1.4,
      right: [0.1 * w, 1.68, -2.38],
      left: [-0.0, 1.68, -2.38],
      nod: -0.1,
      holds: ['shoebox'],
    },
  ];
}

// ---------- workshops

/** Tightens bolts on the engine, files a part in the vice, and looks for a tool. */
function officina(w) {
  const engine = { x: 0.2 * w - 0.62, z: -1.0, face: aside(TO_RIGHT, -0.15) };
  const vice = { x: -0.3 * w + 0.12, z: -1.72, face: aside(TO_ROOM, -0.12) };
  const tools = { x: -0.12 * w, z: -1.75, face: TO_ROOM };
  return [
    {
      ...engine,
      lasts: 7,
      right: [0.2 * w - 0.17, 1.1, -0.92],
      left: [0.2 * w - 0.2, 1.06, -1.2],
      does: 'turn',
      bend: 0.3,
      nod: 0.2,
      holds: ['wrench'],
    },
    passBy(0.02 * w, -1.7),
    {
      ...tools,
      lasts: 1.6,
      right: [-0.1 * w, 1.55, -2.2],
      left: inFront(-0.2, 1.0, 0.1),
      bend: 0.12,
    },
    {
      ...vice,
      lasts: 6,
      right: [-0.3 * w + 0.08, 1.2, -2.08],
      left: [-0.3 * w - 0.12, 1.14, -2.12],
      does: 'file',
      bend: 0.2,
      nod: 0.25,
      holds: ['file'],
    },
    passBy(0.02 * w, -1.7),
  ];
}

/** Under the car on the lift: tightens the wheel, then to the trolley, then to the vice. */
function garage(w) {
  const wheel = { x: -0.36, z: -0.62, face: aside(TO_RIGHT, -0.55) };
  const trolley = { x: -w / 2 + 0.98, z: -0.82, face: TO_LEFT };
  const vice = { x: -w / 2 + 0.48, z: -1.72, face: aside(TO_ROOM, -0.1) };
  return [
    {
      ...wheel,
      lasts: 7.5,
      right: [-0.03, 1.24, -0.78],
      left: [-0.2, 1.34, -1.02],
      does: 'turn',
      bend: 0.08,
      nod: -0.05,
      holds: ['wrench'],
    },
    {
      ...trolley,
      lasts: 3,
      right: [-w / 2 + 0.58, 0.96, -0.86],
      left: [-w / 2 + 0.6, 0.92, -0.64],
      does: 'stir',
      bend: 0.35,
      nod: 0.2,
    },
    {
      ...vice,
      lasts: 6,
      right: [-w / 2 + 0.42, 1.2, -2.06],
      left: [-w / 2 + 0.2, 1.15, -2.1],
      does: 'file',
      bend: 0.2,
      nod: 0.25,
      holds: ['file'],
    },
    passBy(-w / 2 + 1.1, -1.35),
  ];
}

/** Loosens a tyre with a mallet, then turns the valve of the compressor. */
function gommista(w) {
  const pile = { x: -0.32 * w + 0.1, z: -1.42, face: TO_STREET };
  const compressor = { x: 0.12 * w - 0.5, z: -1.55, face: TO_RIGHT };
  const rack = { x: -0.18 * w, z: -1.86, face: TO_ROOM };
  return [
    {
      ...pile,
      lasts: 6.6,
      right: [-0.32 * w, 0.93, -1.12],
      left: [-0.32 * w + 0.22, 0.84, -1.12],
      does: 'hammer',
      bend: 0.55,
      nod: 0.1,
      holds: ['mallet'],
    },
    {
      ...rack,
      lasts: 3.4,
      right: [-0.15 * w, 1.62, -2.2],
      left: [-0.21 * w, 1.5, -2.2],
      does: 'rub',
      bend: 0.1,
      holds: ['cloth'],
    },
    {
      ...compressor,
      lasts: 4,
      right: [0.12 * w - 0.1, 0.94, -1.48],
      left: [0.12 * w - 0.12, 0.88, -1.62],
      does: 'turn',
      bend: 0.5,
      nod: 0.2,
    },
  ];
}

/** Planes a board on the bench, saws the end off, and looks along it. */
function falegname(w) {
  const middle = -0.05 * w;
  const bench = { x: middle - 0.3, z: -1.9, face: TO_STREET };
  const end = { x: middle + 0.3, z: -1.88, face: TO_STREET };
  return [
    {
      ...bench,
      lasts: 7,
      right: [middle - 0.36, 1.05, -1.4],
      left: [middle - 0.22, 1.05, -1.44],
      does: 'plane',
      leftDoes: 'plane',
      bend: 0.46,
      nod: 0.15,
      holds: ['plane'],
    },
    {
      ...bench,
      lasts: 2.4,
      right: [middle - 0.4, 0.97, -1.38],
      left: [middle - 0.1, 0.96, -1.42],
      does: 'rub',
      bend: 0.42,
      nod: 0.15,
      holds: ['cloth'],
    },
    {
      ...end,
      lasts: 5.5,
      right: [middle + 0.12, 1.08, -1.52],
      left: [middle + 0.4, 0.96, -1.46],
      does: 'saw',
      bend: 0.38,
      nod: 0.15,
      holds: ['saw'],
    },
  ];
}

/** Heats a bar in the fire and beats it on the anvil. */
function fabbro(w) {
  const anvil = { x: 0.02 * w - 0.6, z: -1.18, face: TO_RIGHT };
  const fire = { x: -0.3 * w + 0.86, z: -1.95, face: TO_LEFT };
  return [
    {
      ...anvil,
      lasts: 7.6,
      right: [0.02 * w - 0.27, 0.93, -1.06],
      left: [0.02 * w - 0.32, 0.92, -1.36],
      does: 'hammer',
      bend: 0.38,
      nod: 0.15,
      holds: ['hammer', 'hotBarInLeft'],
    },
    {
      ...fire,
      lasts: 5,
      right: inFront(0.2, 1.0, 0.1),
      left: [-0.3 * w + 0.46, 1.14, -1.9],
      leftDoes: 'file',
      bend: 0.22,
      nod: 0.2,
      holds: ['hotBarInLeft'],
    },
  ];
}

const SHOP_WORK = {
  ...counterWork,
  alimentari,
  bar,
  barbiere,
  cantina,
  daggia,
  fabbro,
  falegname,
  fiori,
  forno,
  friggitoria,
  frutta,
  garage,
  gommista,
  libri,
  macelleria,
  norcineria,
  officina,
  osteria,
  pesce,
  romazza,
  salone,
  sartoria,
  scarpe,
  spaccio,
  trattoria,
  vino,
};

export { SHOP_WORK };
