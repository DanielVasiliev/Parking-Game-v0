// node test/ticket.js : while the parking officer writes, the tip of the pen is on the sheet of
// the pad and runs along its lines. The left hand holds the pad between the thumb on the sheet and
// the fingers below it, and no part of either hand is in the pad.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { bendSkin } from '../js/people/bent-hand.js';
import { JOINTS, LIMB, jointPlaces } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import {
  PAD_TURN,
  PEN,
  SHEET,
  penTip,
  writeOnPad,
  writingPlace,
} from '../js/people/ticket-writing.js';
import { ON_PAD, ON_PEN } from '../js/people/ticket-hands.js';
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

/** Places all over the skin of a hand with bent fingers, from the joint of its forearm. */
function skinOfHand(limb, fingers) {
  const { joints, points, triangles } = pointsOnLimb(OFFICER, limb);
  const bent = points.map((point) => bendSkin(fingers, point).place);
  const between = triangles
    .map((corners) => corners.map((point) => bent[point]))
    .flatMap(([a, b, c]) =>
      [
        [1, 1, 1],
        [1, 1, 0],
        [1, 0, 1],
        [0, 1, 1],
      ].map((parts) => {
        const sum = parts[0] + parts[1] + parts[2];
        return a.map((value, i) => (value * parts[0] + b[i] * parts[1] + c[i] * parts[2]) / sum);
      }),
    );
  return { joints, places: [...bent, ...between] };
}

const holding = skinOfHand(LIMB.leftForearm, ON_PAD);
const hand = skinOfHand(LIMB.rightForearm, ON_PEN);

/** A place from the joint of the left forearm: to the right on the sheet, up it, and above it. */
function onPad(place) {
  const [above, y, z] = place.map((value, i) => value - SHEET.middle[i]);
  const [cos, sin] = [Math.cos(PAD_TURN), Math.sin(PAD_TURN)];
  return [z * cos - y * sin, -y * cos - z * sin, above];
}

const isOverOutline = ([right, up]) =>
  Math.abs(right) < SHEET.width / 2 && Math.abs(up) < SHEET.length / 2;

/** How deep a place is in the pad, in metres; below 0 it is outside of it. */
function depthInPad(place) {
  const [right, up, above] = onPad(place);
  const { length, thick, width } = SHEET;
  return Math.min(
    width / 2 - Math.abs(right),
    length / 2 - Math.abs(up),
    Math.min(-above, above + thick),
  );
}

/** How deep the writing hand is in the pad, in metres, and how far the pad is from the chest. */
function lookAtPad(officer) {
  const pose = standing(officer, city);
  writeOnPad(officer, pose, hand.joints);
  const places = jointPlaces(pose.root, pose.turns, 1, hand.joints);
  const back = inverse(pose.turns[LIMB.leftForearm]);
  let deep = -1;
  for (const point of hand.places) {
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

const mm = (value) => `${(value * 1000).toFixed(1)} mm`;
const inPad = Math.max(...holding.places.map(depthInPad));
check(inPad < 0.0005, `the left hand stays out of the pad, at most ${mm(inPad)} in it`);
const thumb = onPad(ON_PAD.at(-1).tip);
const fingers = ON_PAD.slice(0, -1).map(({ bones }) => onPad(bones.at(-1).place));
check(isOverOutline(thumb) && thumb[2] > 0, `the thumb is on top, ${mm(thumb[2])} over the sheet`);
check(
  fingers.every((joint) => isOverOutline(joint) && joint[2] < -SHEET.thick),
  'the four fingers are under it',
);
const over = holding.places.map(onPad).filter(isOverOutline);
const gapAbove = Math.min(...over.map(([, , above]) => above).filter((above) => above > 0));
const gapBelow = Math.min(
  ...over.map(([, , above]) => -SHEET.thick - above).filter((gap) => gap > 0),
);
check(
  Math.max(gapAbove, gapBelow) < 0.003,
  `they touch it, ${mm(gapAbove)} above and ${mm(gapBelow)} below`,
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
let deepest = -1;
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
check(deepest < 0.0005, `the writing hand stays out of the pad, at most ${mm(deepest)} in it`);
check(nearest > 0.45, `the pad is ${(nearest * 100).toFixed(0)} cm from the middle of the body`);
const width = Math.max(...places.map((place) => distance(place, places[0])));
check(width > 0.03 && width < SHEET.length, `it writes whole lines, ${width.toFixed(3)} m`);
check(distance(PEN.tip, PEN.end) > 0.1, 'the pen is as long as a pen');
process.exit(bad ? 1 : 0);
