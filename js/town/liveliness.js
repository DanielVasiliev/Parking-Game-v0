// Makes the town livelier or quieter: the same streets with more or fewer people, cars and cats.
// Only for trying things out, see js/game/liveliness-menu.js. With today's amounts the town stays the
// very same object, so every drive goes as it always did.
//
// To take some away, a list is thinned out all over town, always in the same order. What is added
// comes from dice of its own, so the same amounts always give the same town.

import { CARS } from '../driving/cars.js';
import { dice, wrapAngle } from '../numbers.js';
import { lengthOf, partOf } from './curves.js';
import { blocksDoor, distanceToLine, listDoors } from './doors.js';
import { path, placeOn, ways } from './street-plan.js';
import { leavesMouthsFree } from './tidy-up.js';
import { Town } from './town.js';
import { walkAlong } from './town-people.js';

const { people, locals, riders, lines } = Town.traffic;

const isGuest = ({ pose }) => pose === 'sit';
const isAtWork = ({ act, day, sells }) => day || sells || ['dig', 'lean', 'trowel'].includes(act);
const isPasserBy = (person) => !isGuest(person) && !isAtWork(person);
const isCar = ({ type }) => type in CARS;
const isTwoWheeler = (rider) => !isCar(rider);
const isCat = ({ type }) => type === 'cat';
const everybody = [...people, ...locals];
const count = (list, isCounted) => list.filter(isCounted).length;

const PROTESTERS = Town.traffic.rally.stand.length + Town.traffic.rally.walk.length;

/** What can be changed, with the names of docs/STATS.md, and the most there is room for. */
const AMOUNTS = {
  people: { name: 'People in the streets', today: count(everybody, isPasserBy), most: 150 },
  cars: { name: 'Cars driving', today: count(riders, isCar), most: 40 },
  riders: { name: 'Scooters and bicycles riding', today: count(riders, isTwoWheeler), most: 24 },
  parked: { name: 'Cars parked', today: Town.parked.length, most: 50 },
  guests: {
    name: 'Guests at the tables outside',
    today: count(everybody, isGuest),
    most: count(Town.props, ({ type }) => type === 'chair'),
  },
  protesters: {
    name: 'Protesters at the bank',
    today: PROTESTERS,
    most: PROTESTERS,
    step: PROTESTERS,
  },
  cats: { name: 'Cats', today: count(Town.props, isCat), most: 40 },
};
const TODAY = Object.fromEntries(Object.entries(AMOUNTS).map(([id, { today }]) => [id, today]));

/** "wanted" with every amount there and possible. */
function tidyAmounts(wanted = {}) {
  return Object.fromEntries(
    Object.entries(AMOUNTS).map(([id, { today, most }]) => {
      const amount = Math.round(wanted[id] ?? today);
      return [id, amount >= 0 && amount <= most ? amount : today];
    }),
  );
}

// ---------- fewer

/** At most "amount" of those that count, and all the others, in their old order. */
function thinOut(list, isCounted, amount) {
  const random = dice(5081);
  const kept = new Set(
    list
      .filter(isCounted)
      .map((one) => [random(), one])
      .sort(([a], [b]) => a - b)
      .slice(0, amount)
      .map(([, one]) => one),
  );
  return list.filter((one) => !isCounted(one) || kept.has(one));
}

// ---------- more

const pick = (list, random) => list[Math.floor(random() * list.length)];
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Tries places from "propose" until "amount" of them are good, or it has tried often enough. */
function findPlaces(amount, propose) {
  const found = [];
  for (let tries = 0; found.length < amount && tries < 6000; tries++) {
    const place = propose(found);
    if (place) {
      found.push(place);
    }
  }

  return found;
}

const inTown = Object.keys(ways).filter((way) => !ways[way].out);
// Each street as often in the list as it is long, so that long ones get more.
const waysByLength = inTown.flatMap((way) => Array(Math.ceil(lengthOf(path[way]) / 20)).fill(way));

/** More people on foot, along the houses of all streets. */
function morePeople(amount) {
  const random = dice(31337);
  return findPlaces(amount, () => {
    const way = pick(waysByLength, random);
    const { foot, wide } = ways[way];
    const from = 0.05 + random() * 0.6;
    const to = from + 0.15 + random() * 0.15;
    const offset = foot ? 0 : (wide / 2 - 0.9) * (random() < 0.5 ? 1 : -1);
    const walk = walkAlong(way, from, to, offset);
    return {
      path: random() < 0.5 ? walk : walk.reverse(),
      look: Math.floor(random() * 10),
    };
  });
}

const PAINTS = [...new Set(riders.filter(isCar).map(({ paint }) => paint))];
const SCOOTER_PAINTS = riders.filter(({ type }) => type === 'scooter').map(({ paint }) => paint);
const loops = [...new Set(riders.map(({ line }) => line))].flatMap((name) =>
  Array(Math.ceil(lengthOf(lines[name]) / 100)).fill(name),
);
const FROM_START = 25; // metres between the player's start and the nearest new rider
const START = { x: 129.55, z: 185.2 };

/** More drivers on the loops of today, not too close to each other. */
function moreRiders(amount, seed, gap, others, newOne) {
  const random = dice(seed);
  const placeOf = ({ at: [x, z] }) => ({ x, z });
  return findPlaces(amount, (found) => {
    const line = pick(loops, random);
    const length = lengthOf(lines[line]);
    const at = partOf(lines[line], random() * length * 0.999, length)[0];
    const place = placeOf({ at });
    const isFree =
      apart(place, START) > FROM_START &&
      [...others, ...found].every((other) => apart(placeOf(other), place) > gap);
    return isFree && { line, at, ...newOne(random) };
  });
}

const moreCars = (amount, others) =>
  moreRiders(amount, 7741, 11, others, (random) => ({
    type: random() < 0.67 ? 'city65' : 'saloon66',
    paint: pick(PAINTS, random),
    speed: 5.6 + random() * 1.4,
  }));

const moreTwoWheelers = (amount, others) =>
  moreRiders(amount, 9203, 7, others, (random) => {
    const isScooter = random() < 0.67;
    return {
      type: isScooter ? 'scooter' : 'bike',
      paint: isScooter ? pick(SCOOTER_PAINTS, random) : '#39453f',
      speed: isScooter ? 5.8 : 3.7,
      look: Math.floor(random() * 8),
    };
  });

const doorsOf = (city) => listDoors(city);
const FROM_WALL = 1.05; // metres from the houses, or the kerb, to the middle of a parked car
const FROM_TRAFFIC = 1.95; // metres from its middle to where cars drive
const FROM_PLAYER = 2.5; // and to the way of the player's two drives

/** More parked cars at the side of the streets, out of everybody's way. */
function moreParkedCars(amount, city) {
  const random = dice(1203);
  const doors = doorsOf(city);
  const solid = city.def.props.filter(({ type, x }) => x !== undefined && type !== 'cat');
  const driven = Object.values(lines);
  const own = [city.def.home, city.def.delivery];
  const streets = waysByLength.filter((way) => !ways[way].foot);
  return findPlaces(amount, (found) => {
    const way = pick(streets, random);
    const { walk = '', wide } = ways[way];
    const isRight = random() < 0.5;
    const kerb = walk.includes(isRight ? 'r' : 'l') ? 1.5 : 0;
    const offset = (wide / 2 - kerb - FROM_WALL) * (isRight ? 1 : -1);
    const { x, z, heading } = placeOn(way, 0.05 + random() * 0.9, offset);
    const type = random() < 0.6 ? 'city65' : 'saloon66';
    const { length, width } = CARS[type];
    const box = { x, z, hx: width / 2, hz: length / 2, a: heading };
    const isFree =
      driven.every((line) => distanceToLine(line, x, z) > FROM_TRAFFIC) &&
      own.every((line) => distanceToLine(line, x, z) > FROM_PLAYER) &&
      [Town.bay, Town.shop, START].every((place) => apart(place, box) > 9) &&
      [...city.def.parked, ...found].every((other) => apart(other, box) > 5.2) &&
      solid.every((thing) => apart(thing, box) > 2.6) &&
      Town.traffic.meets.every(([mx, mz]) => Math.hypot(mx - x, mz - z) > 9) &&
      isOnTheStreet(city, box) &&
      !doors.some((door) => Math.hypot(door.x - x, door.z - z) < 6 && blocksDoor(door, box, -0.6));
    return (
      isFree && {
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        heading: wrapAngle(heading + (isRight ? 0 : Math.PI) + (random() - 0.5) * 0.06),
        type,
        paint: pick(PAINTS, random),
      }
    );
  });
}

/** No corner or side of it in a house. */
function isOnTheStreet(city, { a, hx, hz, x, z }) {
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return [-1, 0, 1].every((i) =>
    [-1, 0, 1].every((j) => {
      const [across, along] = [i * (hx + 0.1), j * (hz + 0.1)];
      return !city.inside(x + across * cos - along * sin, z + across * sin + along * cos);
    }),
  );
}

/** Guests on chairs that are free today. */
function moreGuests(amount, guests) {
  const random = dice(8819);
  const free = Town.props.filter(
    (prop) => prop.type === 'chair' && guests.every((guest) => apart(guest, prop) > 0.3),
  );
  return free.slice(0, amount).map(({ heading, local, x, z }) => ({
    x,
    z,
    face: heading,
    pose: 'sit',
    look: Math.floor(random() * 10),
    isLocal: !!local,
  }));
}

/** Cats along the walls. */
function moreCats(amount, city) {
  const random = dice(2609);
  const doors = doorsOf(city);
  const things = [...city.def.props, ...city.def.parked].filter(({ x }) => x !== undefined);
  return findPlaces(amount, (found) => {
    const way = pick(waysByLength, random);
    const isRight = random() < 0.5;
    const offset = (ways[way].wide / 2 - 0.4) * (isRight ? 1 : -1);
    const { x, z } = placeOn(way, 0.05 + random() * 0.9, offset);
    const cat = { type: 'cat', x, z, heading: random() * 6.28 };
    const isFree =
      leavesMouthsFree(cat) &&
      !city.inside(x, z) &&
      [...things, ...found].every((other) => apart(other, cat) > 1.6) &&
      doors.every((door) => Math.hypot(door.x - x, door.z - z) > 1.4);
    return isFree && cat;
  });
}

// ---------- the town

/** Town with these amounts. "city" is what makeCity makes of today's Town. */
function changeTown(amounts, city) {
  const more = (id) => Math.max(0, amounts[id] - TODAY[id]);
  const cars = [...riders.filter(isCar), ...moreCars(more('cars'), riders)];
  const newCars = cars.slice(TODAY.cars);
  const newTwoWheelers = moreTwoWheelers(more('riders'), [...riders, ...newCars]);
  const guests = moreGuests(more('guests'), everybody.filter(isGuest));

  // one list, so that the shacks lose as many as the rest of town
  const kept = new Set(
    thinOut(thinOut(everybody, isPasserBy, amounts.people), isGuest, amounts.guests),
  );
  const isKept = (person) => kept.has(person);
  const parked = [...Town.parked, ...moreParkedCars(more('parked'), city)];
  const props = thinOut(Town.props, isCat, amounts.cats);
  return {
    ...Town,
    parked: amounts.parked < TODAY.parked ? Town.parked.slice(0, amounts.parked) : parked,
    props: [...props, ...moreCats(more('cats'), { ...city, def: { ...Town, parked } })],
    traffic: {
      ...Town.traffic,
      riders: [
        ...thinOut(thinOut(riders, isCar, amounts.cars), isTwoWheeler, amounts.riders),
        ...newCars,
        ...newTwoWheelers,
      ],
      people: [
        ...people.filter(isKept),
        ...guests.filter(({ isLocal }) => !isLocal),
        ...morePeople(more('people')),
      ],
      locals: [...locals.filter(isKept), ...guests.filter(({ isLocal }) => isLocal)],
      rally: amounts.protesters ? Town.traffic.rally : null,
    },
  };
}

let latest = { key: '', town: Town };

/** Town with other amounts, see AMOUNTS. "makeToday" makes the city of today's Town, for its doors. */
function livelyTown(wanted, makeToday) {
  const amounts = tidyAmounts(wanted);
  const key = JSON.stringify(amounts);
  if (key === JSON.stringify(TODAY)) {
    return Town;
  }

  if (key !== latest.key) {
    latest = { key, town: changeTown(amounts, makeToday()) };
  }

  return latest.town;
}

export { AMOUNTS, TODAY, livelyTown, tidyAmounts };
