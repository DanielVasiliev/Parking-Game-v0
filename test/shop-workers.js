// node test/shop-workers.js : the people who work in the shops. Every trade has work of its own,
// hands get to what they work on, nobody jumps or walks through a wall, and it is the same round
// each time.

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
function watch(kind, width) {
  const day = new ShopDay(SHOP_WORK[kind](width));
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

const kinds = Object.keys(SHOPS);
check(
  kinds.sort().join() === Object.keys(SHOP_WORK).sort().join(),
  `all ${kinds.length} trades have work of their own`,
);
for (const kind of kinds) {
  const widths = new Set(
    [...shops, ...laterShops, ...newShops].filter((s) => s.kind === kind).map((s) => s.w),
  );
  for (const width of widths) {
    const { length, problems, speed } = watch(kind, width);
    const text = `${kind}, ${width} m wide: a round of ${length.toFixed(0)} s, hands at ${speed.toFixed(2)} m/s`;
    check(!problems.length && speed > 0.1, [text, ...problems].join('; '));
  }
}

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
