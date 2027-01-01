// Customers who stand in a shop: they wait for their turn, look at the goods, point at what they
// want and hold what they have bought. Who stands where, and for how long, follows from the place of
// the shop alone, so a shop always has the same customers. Most shops have none and a few have two.
// The bars are full at sunrise, before people go to work. No graphics here.

import { clamp, dice } from '../../numbers.js';
import { ShopDay } from './shop-day.js';
import { SHOP_WORK } from './shop-work.js';

const ONE = 0.34; // the part of the shops with one customer
const TWO = 0.08; // and with two
const COUNTER_LOOKS = 10; // of LOOKS in js/people/looks.js: the officer, who comes last, buys nothing
const MOST_ASIDE = 1; // how far somebody turns from the back of the room, as an angle

// Free places in front of the counter, as [part of the width to the right of the middle, z]. At
// every width they are clear of the furniture, of whoever works there, and of the places where those
// stop who come in from the street.
const PLACES = {
  abiti: [
    [-0.41, -1.45],
    [0.22, -1.45],
  ],
  alimentari: [
    [0.22, -1.45],
    [-0.42, -1.05],
  ],
  bar: [
    [-0.06, -0.85],
    [0.09, -0.65],
    [-0.33, -0.6],
    [-0.18, -0.6],
  ],
  biciclette: [
    [0, -0.7],
    [0.37, -1.3],
  ],
  calzolaio: [
    [-0.05, -0.7],
    [0.14, -0.65],
  ],
  cartoleria: [[0.26, -1.45]],
  daggia: [
    [-0.02, -1.2],
    [-0.39, -1.2],
  ],
  drogheria: [[0.28, -1.45]],
  elettrodomestici: [[0.27, -1.45]],
  fabbro: [
    [-0.03, -0.7],
    [-0.21, -0.65],
  ],
  falegname: [
    [-0.07, -0.75],
    [-0.35, -1.45],
  ],
  farmacia: [
    [0.25, -1.45],
    [-0.04, -0.95],
  ],
  ferramenta: [[0.28, -1.45]],
  fiori: [[0.25, -1.45]],
  forno: [
    [0.24, -1.45],
    [0.42, -1.45],
  ],
  frutta: [[0.37, -1.35]],
  gelateria: [
    [0.01, -0.5],
    [0.28, -1.35],
  ],
  giocattoli: [[0.28, -1.45]],
  gommista: [
    [-0.19, -0.6],
    [0, -0.9],
  ],
  libri: [
    [-0.41, -1.45],
    [0.21, -1.45],
  ],
  macelleria: [
    [0.22, -1.35],
    [-0.02, -1.35],
  ],
  norcineria: [
    [-0.12, -1.15],
    [-0.4, -1.15],
  ],
  officina: [
    [-0.07, -1.05],
    [-0.21, -0.7],
  ],
  orologeria: [[0.25, -1.45]],
  osteria: [
    [0.34, -1.45],
    [0.26, -0.8],
  ],
  pesce: [
    [0.23, -1.35],
    [0.41, -1.35],
  ],
  posta: [
    [-0.16, -0.8],
    [0.29, -1.45],
  ],
  romazza: [
    [-0.15, -1.15],
    [-0.4, -1],
  ],
  scarpe: [
    [-0.19, -1.45],
    [-0.37, -1.45],
  ],
  spaccio: [
    [-0.05, -1.05],
    [0.4, -1.45],
  ],
  tabacchi: [
    [-0.13, -0.95],
    [0.26, -1.45],
  ],
  tappezziere: [[0.01, -0.65]],
  vino: [
    [-0.03, -1.15],
    [-0.41, -1.15],
  ],
};

const inFront = (right, up, ahead) => ({ right, up, ahead });

/** The middle of where somebody works: customers look there. */
function counterOf(kind, width) {
  const tasks = SHOP_WORK[kind](width).filter(({ lasts }) => lasts);
  const middle = (name) => tasks.reduce((sum, task) => sum + task[name], 0) / tasks.length;
  return { x: middle('x'), z: middle('z') };
}

/** One round of somebody who stands at a place. "random" throws the dice. */
function waiting({ x, z, face }, random) {
  const aside = random() < 0.5 ? 1 : -1;
  const seconds = (least) => least * (1 + 0.6 * random());
  const bag = random() < 0.5 && { left: inFront(-0.14, 1, 0.27), holds: ['paperBagInLeft'] };
  const stand = { x, z, face, ...bag };
  return [
    { ...stand, lasts: seconds(7) },
    { ...stand, lasts: seconds(4), turn: 0.3 * aside, nod: 0.18 }, // at the goods
    { ...stand, lasts: seconds(5), nod: 0.05 },
    { ...stand, lasts: seconds(2.5), right: inFront(0.12, 1.22, 0.42), does: 'show' },
    { ...stand, lasts: seconds(8) },
    { ...stand, lasts: seconds(3), turn: -0.35 * aside },
  ];
}

/** At the bar before work: a small coffee, and somebody reads the paper. */
function breakfast({ x, z, face }, random) {
  const stand = { x, z, face };
  const seconds = (least) => least * (1 + 0.6 * random());
  if (random() < 0.35) {
    const paper = { right: inFront(0.17, 1.17, 0.36), left: inFront(-0.17, 1.17, 0.36) };
    return [
      { ...stand, ...paper, lasts: seconds(9), nod: 0.2, turn: 0.06, holds: ['newspaper'] },
      { ...stand, ...paper, lasts: seconds(7), nod: 0.2, turn: -0.06, holds: ['newspaper'] },
    ];
  }

  const cup = { ...stand, holds: ['cup'] };
  return [
    { ...cup, lasts: seconds(4), right: inFront(0.13, 1.12, 0.3) },
    { ...cup, lasts: 1.2, right: inFront(0.04, 1.44, 0.2), nod: -0.08 },
    { ...cup, lasts: seconds(5), right: inFront(0.13, 1.12, 0.3), turn: 0.3 },
  ];
}

function amountOf(kind, isEarly, chance) {
  if (kind === 'bar') {
    return isEarly ? PLACES.bar.length : chance < 0.5 ? 1 : 2;
  }

  return chance < TWO ? 2 : chance < TWO + ONE ? 1 : 0;
}

/**
 * Those who stand in a shop, as { look, day }. "number" is that of the shop, "isEarly" says that it
 * is sunrise.
 */
function counterCustomers({ isEarly, kind, number, width }) {
  const places = PLACES[kind];
  if (!places) {
    return [];
  }

  const random = dice(number * 977 + 41);
  random(); // the first throw follows the number too closely
  const counter = counterOf(kind, width);
  const firstLook = Math.floor(random() * COUNTER_LOOKS);
  const amount = amountOf(kind, isEarly, random());
  return places.slice(0, amount).map(([part, z], i) => {
    const x = part * width;
    const toCounter = Math.atan2(counter.x - x, z - counter.z);
    const place = { x, z, face: clamp(toCounter, -MOST_ASIDE, MOST_ASIDE) };
    const round = kind === 'bar' && isEarly ? breakfast : waiting;
    return { look: (firstLook + 3 * i) % COUNTER_LOOKS, day: new ShopDay(round(place, random)) };
  });
}

export { PLACES, counterCustomers };
