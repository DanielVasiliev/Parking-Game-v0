// node test/shop-workers.js : the people who work in the shops, and the customers. Every trade has work of its own,
// hands get to what they work on, nobody jumps or walks through a wall, and it is the same round
// each time.

import { PLACES, counterCustomers } from '../js/scenery/shops/counter-customers.js';
import { HAND_REACH, ShopDay, placeOf } from '../js/scenery/shops/shop-day.js';
import { SHOPS } from '../js/scenery/shops/shop-kinds.js';
import { SHOP_WORK } from '../js/scenery/shops/shop-work.js';
import { LIMB, jointPlaces } from '../js/people/skeleton.js';
import { turnVector } from '../js/people/turns.js';
import { shops } from '../js/town/house-blocks.js';
import { newShops } from '../js/town/new-shops.js';
import { laterShops } from '../js/town/street-plan.js';

const STEP = 1 / 30; // seconds
const FASTEST = 5; // metres per second; a hammer comes down at about 4
const MISSES = 0.05; // metres that a hand may stay away from its work
const ROOM = { back: -2.7, front: -0.25 };
const BODY = 0.15; // metres from the middle of somebody to a wall
const PERSONAL = 0.5; // metres between two people
const MOST_WITH_CUSTOMERS = 0.55; // of the shops, apart from the bars

let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

function handOf(pose, forearm) {
  const elbow = jointPlaces(pose.root, pose.turns, 1)[forearm];
  return turnVector(pose.turns[forearm], [0, -HAND_REACH, 0]).map((value, i) => value + elbow[i]);
}

const apart = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));

/** What goes wrong in one round of a day, as texts, and how far the hands go altogether. */
function watch(day, width) {
  const problems = new Set();
  let last = null;
  let moved = 0;
  for (let time = 0; time < day.length + 1; time += STEP) {
    const now = day.at(time);
    const pose = day.pose(time);
    const hands = { right: LIMB.rightForearm, left: LIMB.leftForearm };
    const places = Object.values(hands).map((forearm) => handOf(pose, forearm));
    if (last) {
      const ways = places.map((place, i) => apart(place, last[i]));
      moved += ways[0] + ways[1];
      if (Math.max(...ways) > FASTEST * STEP) {
        const speed = (Math.max(...ways) / STEP).toFixed(1);
        problems.add(`a hand jumps after ${time.toFixed(0)} s (${speed} m/s)`);
      }
    }

    last = places;
    Object.keys(hands).forEach((side, i) => {
      if (now[side] && now.lasts) {
        const miss = apart(places[i], placeOf(now, now[side]));
        if (miss > MISSES) {
          problems.add(`the ${side} hand does not reach task ${now.number + 1}`);
        }
      }
    });
    const isInside =
      Math.abs(now.x) < width / 2 - BODY && now.z > ROOM.back + BODY && now.z < ROOM.front - BODY;
    if (!isInside) {
      problems.add('walks into a wall');
    }
  }

  return { problems: [...problems], speed: moved / day.length, length: day.length };
}

/** What is wrong with the customers of a shop, as texts. */
function watchCustomers(customers, kind, width) {
  const problems = customers.flatMap(({ day }) => watch(day, width).problems);
  const keeper = new ShopDay(SHOP_WORK[kind](width));
  const places = customers.map(({ day }) => day.at(0));
  places.forEach((place, i) => {
    const isClose = ({ x, z }) => Math.hypot(x - place.x, z - place.z) < PERSONAL;
    if (places.slice(0, i).some(isClose)) {
      problems.push('two stand in the same place');
    }

    for (let time = 0; time < keeper.length; time += 0.1) {
      if (isClose(keeper.at(time))) {
        problems.push(`in the way of whoever works there after ${time.toFixed(0)} s`);
        break;
      }
    }
  });
  return [...new Set(problems)];
}

const allShops = [...shops, ...laterShops, ...newShops];
const kinds = Object.keys(SHOPS);
check(
  kinds.sort().join() === Object.keys(SHOP_WORK).sort().join(),
  `all ${kinds.length} trades have work of their own`,
);
for (const kind of kinds) {
  const widths = new Set(allShops.filter((s) => s.kind === kind).map((s) => s.w));
  for (const width of widths) {
    const { length, problems, speed } = watch(new ShopDay(SHOP_WORK[kind](width)), width);
    const text = `${kind}, ${width} m wide: a round of ${length.toFixed(0)} s, hands at ${speed.toFixed(2)} m/s`;
    check(!problems.length && speed > 0.1, [text, ...problems].join('; '));
  }
}

for (const kind of Object.keys(PLACES)) {
  const problems = new Set();
  for (const { w: width, x, z } of allShops.filter((s) => s.kind === kind)) {
    const number = Math.abs(Math.round(x) * 31 + Math.round(z) * 17);
    for (const isEarly of kind === 'bar' ? [true, false] : [false]) {
      const customers = counterCustomers({ isEarly, kind, number, width });
      watchCustomers(customers, kind, width).forEach((problem) => problems.add(problem));
    }
  }

  check(!problems.size, [`customers at the counter: ${kind}`, ...problems].join('; '));
}

const atCounters = (isEarly) =>
  allShops
    .filter(({ kind }) => kind !== 'bar')
    .map(({ kind, w: width, x, z }) => {
      const number = Math.abs(Math.round(x) * 31 + Math.round(z) * 17);
      return counterCustomers({ isEarly, kind, number, width }).length;
    });
const amounts = atCounters(false);
const part = amounts.filter((amount) => amount).length / amounts.length;
check(
  part > 0.25 && part < MOST_WITH_CUSTOMERS,
  `customers stand in ${Math.round(part * 100)}% of the shops, and ${amounts.filter((amount) => amount === 2).length} have two`,
);
check(atCounters(true).join() === amounts.join(), 'only the bars are busier at sunrise');

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
