// node test/ticket.js : while the parking officer writes, the tip of the pen is on the sheet of
// the pad and runs along its lines.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { JOINTS, LIMB, jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { PEN, SHEET, penTip, writeOnPad, writingPlace } from '../js/people/ticket-writing.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';
import { inverse, turnVector } from '../js/people/turns.js';
import { pointsOnLimb } from './support/figure-points.js';

const dt = 1 / 60;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
const OFFICER = 5; // the figure
const PAD_THICK = 0.014; // with its cover
const hand = pointsOnLimb(OFFICER, LIMB.rightForearm);

/** How far a place, from the joint of the left forearm, is under the sheet or in the pad. */
function depthInPad(place) {
  const [x, y, z] = place.map((value, i) => value - SHEET.middle[i]);
  const isInOutline = Math.abs(x) < SHEET.width / 2 && Math.abs(y) < SHEET.length / 2;
  return isInOutline && z < PAD_THICK + 0.03 ? Math.max(0, z) : 0;
}

/** How deep the writing hand is in the pad, in metres, and how far the pad is from the chest. */
function lookAtPad(officer) {
  const pose = standing(officer, city);
  writeOnPad(officer, pose, hand.joints);
  const places = jointPlaces(pose.root, pose.turns, 1, hand.joints);
  const back = inverse(pose.turns[LIMB.leftForearm]);
  let deep = 0;
  for (const point of hand.points) {
    const way = turnVector(pose.turns[LIMB.rightForearm], point);
    const apart = way.map(
      (value, i) => value + places[LIMB.rightForearm][i] - places[LIMB.leftForearm][i],
    );
    deep = Math.max(deep, depthInPad(turnVector(back, apart)));
  }

  const middle = turnVector(pose.turns[LIMB.leftForearm], SHEET.middle);
  const chest = places[LIMB.chest];
  const away = Math.hypot(
    middle[0] + places[LIMB.leftForearm][0] - chest[0],
    middle[2] + places[LIMB.leftForearm][2] - chest[2],
  );
  return { deep, away };
}

const holding = pointsOnLimb(OFFICER, LIMB.leftForearm);
const above = holding.points.map(([x, y, z]) => {
  const isUnder = Math.abs(x - SHEET.middle[0]) < SHEET.width / 2;
  const isAlong = Math.abs(y - SHEET.middle[1]) < SHEET.length / 2;
  return isUnder && isAlong ? SHEET.middle[2] + PAD_THICK - z : -1;
});
const highest = Math.max(...above);
check(
  highest < 0.002 && highest > -0.006,
  `the pad lies on the left hand, which comes ${(highest * 1000).toFixed(1)} mm into it`,
);

const sc = SCENARIOS[0];
const city = makeCity(sc.city, WEATHER.clear);
const traffic = new Traffic(city, CARS, dice(5));
// The player waits out of sight.
const car = new Physics.Vehicle(CARS.city65, city, 136, 215, 0);
const officer = traffic.riders.find((rider) => rider.duty).person;
let seconds = 0;
let farthest = 0;
let jump = 0;
let isFinite = true;
let last = null;
let deepest = 0;
let nearest = 9;
const places = [];
for (let time = 0; time < 90 && seconds < 5; time += dt) {
  traffic.step(dt, car, { go: true, wait: 9, green: 5, time });
  if (officer.act !== 'write') {
    last = null;
    continue;
  }

  seconds += dt;
  const pose = standing(officer, city);
  writeOnPad(officer, pose, JOINTS);
  const tip = penTip(pose, JOINTS);
  isFinite &&= pose.turns.flat().every(Number.isFinite);
  farthest = Math.max(farthest, distance(tip, writingPlace(officer.clock, pose, JOINTS)));
  if (last) {
    jump = Math.max(jump, distance(tip, last));
  }

  const { away, deep } = lookAtPad(officer);
  deepest = Math.max(deepest, deep);
  nearest = Math.min(nearest, away);
  last = tip;
  places.push(tip);
}

check(seconds > 4.9, `the officer writes, ${seconds.toFixed(1)} s`);
check(isFinite, 'no limb is lost');
check(farthest < 0.001, `the pen touches the pad, at most ${(farthest * 1000).toFixed(2)} mm off`);
check(jump < 0.02, `the pen runs smoothly, at most ${(jump * 1000).toFixed(0)} mm in a step`);
check(
  deepest < 0.002,
  `the hand stays out of the pad, at most ${(deepest * 1000).toFixed(1)} mm in it`,
);
check(nearest > 0.45, `the pad is ${(nearest * 100).toFixed(0)} cm from the middle of the body`);
const width = Math.max(...places.map((place) => distance(place, places[0])));
check(width > 0.03 && width < SHEET.length, `it writes whole lines, ${width.toFixed(3)} m`);
check(distance(PEN.tip, PEN.end) > 0.1, 'the pen is as long as a pen');
process.exit(bad ? 1 : 0);
