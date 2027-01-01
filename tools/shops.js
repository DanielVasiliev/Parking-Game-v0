// Finds room for the many small shops in the ground floors along the streets, says what is sold in
// each, and writes them to js/town/new-shops.js. Run it again when streets, houses or what stands in
// front of them have changed.
//
//     node tools/shops.js
//
// A shop only takes windows or the gate of a workshop. Every house keeps its door, so people go in
// and out where they always did, and replays of older drives still fit.

import fs from 'node:fs';
import { WEATHER } from '../js/driving/cars.js';
import { dice } from '../js/numbers.js';
import { makeCity } from '../js/town/city.js';
import { places as truckPlaces, truckObstacle } from '../js/town/deliveries.js';
import { blocksDoor, distanceToLine } from '../js/town/doors.js';
import { groundFloor, listHouses, pointOn } from '../js/town/house-fronts.js';
import { styleOf, wealthOf } from '../js/town/house-styles.js';
import { VAN, mailRounds } from '../js/town/mail-rounds.js';
import { addStreetServices } from '../js/town/street-services.js';
import { Town } from '../js/town/town.js';
import { Line } from '../js/traffic/line.js';

const STEP = 0.1; // metres along a wall between two tries
const WIDTHS = [4.4, 4.2, 4, 3.8, 3.6, 3.4, 3.2];
const STEEPEST = 0.42; // metres that the street may rise from one end of the shop to the other
const SEEN = 16; // metres from a marked route, where most people drive past
const TOO_CLOSE = 22; // metres: never two shops of one trade as close as this
const NEIGHBOURS = 42; // metres: no two shops of one trade as close as this, if it can be helped
const SQUEEZE_PAST = -0.45; // metres of a door that a mail van may cover, see test/mail-vans.js
const COLUMN_TAKEN = 1.05; // metres to each side, see groundFloor in house-fronts.js
// Walls for others: [x, z, metres to each side]. Schools, and houses that may become something.
const KEEP_FREE = [
  [2, 199, 15], // round the gas station
  [98, 161, 13],
  [258.4, 167.2, 5.5],
  [19.3, 170.6, 6],
  [224.6, 53.2, 5],
];
// The tram passes so close here that nothing may hang out over the street.
const isBesideTram = (x, z) => x > 345 && x < 351 && z > 188 && z < 223;

// For each trade: how many, the narrowest and the widest front, and how much it likes each part of
// town (see "district" in town.js) and rich or poor houses. "gate" says that it stands open to the
// street and may take the place of a gate. "isOut" says that something hangs out over the street.
const trade = (count, narrow, wide, likes, options = {}) => ({
  count,
  narrow,
  wide,
  likes,
  ...options,
});
const TRADES = {
  // new ones
  posta: trade(4, 3.6, 4.4, { main: 3, upper: 2, folk: 1, works: 1 }, { apart: 110 }),
  orologeria: trade(6, 3.2, 3.8, { main: 3, hill: 2, upper: 2, rich: 2 }, { isOut: true }),
  giocattoli: trade(7, 3.2, 4.2, { main: 3, upper: 2, folk: 2, rich: 1 }, { isOut: true }),
  farmacia: trade(7, 3.2, 4.2, { main: 3, upper: 2, folk: 2, hill: 1 }, { isOut: true }),
  abiti: trade(10, 3.4, 4.4, { main: 3, upper: 2, hill: 1, rich: 2 }),
  gelateria: trade(11, 3.2, 4.2, { main: 3, hill: 2, upper: 2, folk: 2 }, { isOut: true }),
  tabacchi: trade(11, 3.2, 3.8, { main: 2, hill: 2, upper: 2, folk: 2, works: 2 }, { isOut: true }),
  cartoleria: trade(9, 3.2, 3.8, { main: 2, hill: 1, upper: 2, folk: 2 }, { isOut: true }),
  elettrodomestici: trade(10, 3.4, 4.4, { main: 2, folk: 3, works: 2, upper: 1, poor: 1 }),
  ferramenta: trade(
    11,
    3.2,
    4.2,
    { works: 3, folk: 2, main: 1, hill: 1, poor: 1 },
    { isOut: true },
  ),
  drogheria: trade(14, 3.2, 4.2, { folk: 2, hill: 2, upper: 2, main: 1, works: 1, shack: 1 }),
  calzolaio: trade(
    13,
    3.2,
    4,
    { folk: 2, hill: 2, works: 2, upper: 1, poor: 1 },
    { gate: true, isOut: true },
  ),
  biciclette: trade(
    9,
    3.6,
    4.4,
    { works: 3, folk: 3, upper: 1, poor: 1 },
    { gate: true, isOut: true },
  ),
  tappezziere: trade(9, 3.6, 4.4, { works: 3, folk: 2, hill: 1, poor: 1 }, { gate: true }),
  // more of those that were there
  bar: trade(6, 3.8, 4.4, { main: 1, hill: 2, upper: 2, folk: 2, works: 2 }),
  forno: trade(4, 3.8, 4.4, { hill: 2, upper: 2, folk: 2, works: 2 }, { isOut: true }),
  alimentari: trade(5, 3.8, 4.4, { hill: 2, upper: 2, folk: 2, works: 2 }, { isOut: true }),
  frutta: trade(6, 3.6, 4.4, { upper: 2, folk: 3, hill: 2, works: 1, poor: 1 }, { isOut: true }),
  macelleria: trade(4, 3.8, 4.4, { upper: 2, folk: 2, hill: 1, main: 1 }, { isOut: true }),
  pesce: trade(2, 3.8, 4.4, { folk: 2, upper: 2, main: 1 }, { isOut: true }),
  scarpe: trade(8, 3.4, 4.4, { main: 3, upper: 2, folk: 1, hill: 1, rich: 1 }),
  sartoria: trade(6, 3.6, 4.4, { upper: 2, hill: 2, main: 1, folk: 1, rich: 1 }),
  vino: trade(6, 3.6, 4.4, { works: 2, folk: 2, hill: 2, upper: 1 }),
  libri: trade(3, 3.6, 4.4, { main: 2, hill: 2, upper: 2, rich: 1 }),
  fiori: trade(3, 3.6, 4.4, { upper: 2, main: 2, folk: 1, rich: 1 }),
  spaccio: trade(3, 3.4, 4.4, { shack: 4, works: 1, poor: 2 }),
  friggitoria: trade(2, 3.4, 4.4, { shack: 4, folk: 1, poor: 2 }, { isOut: true }),
  falegname: trade(2, 4, 4.4, { works: 3, folk: 1 }, { gate: true }),
  fabbro: trade(1, 4, 4.4, { works: 3 }, { gate: true }),
};

const city = makeCity({ ...Town, shops: Town.shops.filter((shop) => !shop.isNew) }, WEATHER.clear);
addStreetServices(city);
const standing = [
  ...city.obstacles,
  ...truckPlaces.map((place) => truckObstacle({ ...place, type: 'canvas' })),
].filter(({ kind, isLater }) => !['wall', 'scaffold'].includes(kind) || isLater);

const mailVans = mailRounds.flatMap(({ line, stops }) => {
  const way = new Line(line);
  return stops.map(({ along }) => {
    const [x, z] = way.at(along);
    const a = way.heading(along - 0.5, along + 0.5);
    return { x, z, a, hx: VAN.width / 2, hz: VAN.length / 2 };
  });
});

/** What must stay as it is for everybody in the street: houses, lanterns, doors and what blocks them. */
function mainThings(shops) {
  const def = { ...city.def, shops };
  const town = { ...city, def };
  return JSON.stringify(
    listHouses(town).map((house) => [
      house.from,
      house.to,
      house.hasLamp,
      house.publicKind,
      !!styleOf(town, house).isHut,
      groundFloor(town, house).openings.filter((opening) => opening?.kind === 'door'),
    ]),
  );
}

function shopAt(house, width, along) {
  const [x, z] = pointOn(house.wall, along);
  return { x: +x.toFixed(2), z: +z.toFixed(2), w: width };
}

function doorOf({ n, u }, { w, x, z }, isOpen) {
  const right = isOpen ? 0 : w / 2 - 0.57;
  return { x: x + n[1] * right, z: z - n[0] * right, n, u, half: isOpen ? w / 2 - 0.3 : 0.45 };
}

function rise({ n, u }, { w, x, z }) {
  const heights = [-1, 0, 1].map((side) =>
    city.ground(x + (u[0] * side * w) / 2 + n[0] * 0.3, z + (u[1] * side * w) / 2 + n[1] * 0.3),
  );
  return Math.max(...heights) - Math.min(...heights);
}

/** The middle one of all places for a front this wide, or null. "isGate" is for one in place of a gate. */
function placeFor(house, width, isOpen, isGate) {
  const { openings } = groundFloor(city, house);
  const found = [];
  for (
    let along = house.from + width / 2 + 0.12;
    along < house.to - width / 2 - 0.1;
    along += STEP
  ) {
    const touched = openings.filter(
      (opening) =>
        opening &&
        opening.c + COLUMN_TAKEN > along - width / 2 &&
        opening.c - COLUMN_TAKEN < along + width / 2,
    );
    const gates = touched.filter(({ kind }) => kind === 'gate');
    const coversGates = gates.every(({ c, half }) => Math.abs(c - along) + half < width / 2);
    if (touched.some(({ kind }) => kind === 'door') || !!gates.length !== isGate || !coversGates) {
      continue;
    }

    const shop = shopAt(house, width, along);
    const door = doorOf(house.wall, shop, isOpen);
    const isBlocked =
      standing.some((thing) => blocksDoor(door, thing)) ||
      mailVans.some((van) => blocksDoor(door, van, SQUEEZE_PAST));
    if (!isBlocked && rise(house.wall, shop) < STEEPEST) {
      found.push(shop);
    }
  }

  return found[Math.floor(found.length / 2)] ?? null;
}

function isFreeWall({ x, z }) {
  return (
    !KEEP_FREE.some(([atX, atZ, reach]) => Math.hypot(atX - x, atZ - z) < reach) &&
    !Town.beyond(x, z)
  );
}

/** Houses with room for a shop: { house, like, spots }, where "spots" are for every way to build one. */
function findRoom() {
  const rooms = [];
  for (const house of listHouses(city)) {
    const isTaken =
      house.own.length ||
      house.publicKind ||
      house.wall.nook ||
      city.def.trainingGround.isFence(house.wall);
    if (isTaken || house.to - house.from < WIDTHS.at(-1)) {
      continue;
    }

    const spots = [];
    for (const width of WIDTHS) {
      const behindGlass = placeFor(house, width, false, false);
      const open = placeFor(house, width, true, true) ?? placeFor(house, width, true, false);
      if (behindGlass && isFreeWall(behindGlass)) {
        spots.push({ ...behindGlass, isOpen: false });
      }

      if (open && isFreeWall(open)) {
        spots.push({ ...open, isOpen: true });
      }
    }

    const [x, z] = pointOn(house.wall, (house.from + house.to) / 2);
    const part = city.def.district(x, z);
    const isHut = !!styleOf(city, house).isHut;
    if (spots.length && isHut === (part === 'shack')) {
      const { poor, rich } = wealthOf(city, house);
      const route = Math.min(distanceToLine(Town.home, x, z), distanceToLine(Town.delivery, x, z));
      rooms.push({ house, isHut, part, poor, rich, route, spots, x, z });
    }
  }

  return rooms;
}

const random = dice(1960);

/** How well a trade would do in a house: below 0 it can't be there. */
function fitness(kind, room, chosen) {
  const { apart = NEIGHBOURS, gate = false, isOut, likes, narrow, wide } = TRADES[kind];
  const spot = room.spots.find(({ isOpen, w }) => isOpen === gate && w >= narrow && w <= wide);
  const hangsOut = isOut && (room.isHut || room.house.hasLamp || isBesideTram(room.x, room.z));
  const isPainted = ['spaccio', 'friggitoria', 'drogheria'].includes(kind);
  if (!spot || (hangsOut && !(room.isHut && isPainted)) || (room.isHut && !isPainted)) {
    return { value: -1 };
  }

  const same = chosen.filter((shop) => shop.kind === kind);
  const nearest = Math.min(300, ...same.map(({ x, z }) => Math.hypot(x - spot.x, z - spot.z)));
  if (nearest < TOO_CLOSE) {
    return { value: -1 };
  }

  const value =
    (likes[room.part] ?? 0.1) +
    (likes.rich ?? 0) * room.rich +
    (likes.poor ?? 0) * room.poor +
    (room.route < SEEN ? 1.2 : 0) +
    Math.min(1.5, nearest / 100) +
    0.6 * random() -
    (nearest < apart ? 6 * (1 - nearest / apart) + 2 : 0);
  return { value: Math.max(0, value + 10), spot };
}

/**
 * First those that hang something out, as they fit fewer houses, and among them always the trade with
 * the most shops to come. Each shop takes the house that it likes best.
 */
function shareOut(rooms) {
  const chosen = Town.shops.filter((shop) => !shop.isNew).map(({ kind, x, z }) => ({ kind, x, z }));
  const result = [];
  const left = Object.fromEntries(Object.entries(TRADES).map(([kind, { count }]) => [kind, count]));
  while (Object.values(left).some(Boolean)) {
    const urgency = (kind) => left[kind] && left[kind] + (TRADES[kind].isOut ? 100 : 0);
    const kind = Object.keys(left).reduce((most, other) =>
      urgency(other) > urgency(most) ? other : most,
    );
    const best = rooms
      .map((room) => ({ room, ...fitness(kind, room, chosen) }))
      .reduce((one, other) => (other.value > one.value ? other : one));
    if (best.value < 0) {
      throw new Error(`No room for another ${kind}, ${result.length} have one`);
    }

    const { w, x, z } = best.spot;
    const shop = { kind, x, z, w };
    result.push(shop);
    chosen.push(shop);
    rooms.splice(rooms.indexOf(best.room), 1);
    left[kind]--;
  }

  return result;
}

const rooms = findRoom();
const count = rooms.length;
const shops = shareOut(rooms);
const withNew = shops.map((shop) => ({ ...shop, isNew: true, isLater: true }));
if (mainThings([...city.def.shops, ...withNew]) !== mainThings(city.def.shops)) {
  throw new Error('A house or a door is not what it was');
}

const lines = Object.keys(TRADES).map((kind) => {
  const own = shops.filter((shop) => shop.kind === kind);
  return `  ${kind}: [\n${own.map(({ w, x, z }) => `    [${x}, ${z}, ${w}],\n`).join('')}  ],\n`;
});
fs.writeFileSync(
  new URL('../js/town/new-shops.js', import.meta.url),
  `// Written by tools/shops.js: run that instead of changing anything here. The small shops in the ground
// floors of ordinary houses: for each trade the places [x, z, width in metres] on the walls.

const PLACES = {
${lines.join('')}};

/** Every house kept its door and people only use that one, see laterShops in street-plan.js. */
const newShops = Object.entries(PLACES).flatMap(([kind, places]) =>
  places.map(([x, z, w]) => ({ kind, x, z, w, isLater: true, isNew: true })),
);

export { newShops };
`,
);
console.log(`${shops.length} shops in ${count} houses with room`);
