// node test/ticket.js : while the parking officer writes, the tip of the pen is on the sheet of
// the pad and runs along its lines.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Physics from '../js/driving/vehicle.js';
import { JOINTS } from '../js/people/skeleton.js';
import { standing } from '../js/people/standing.js';
import { PEN, SHEET, penTip, writeOnPad, writingPlace } from '../js/people/ticket-writing.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

const dt = 1 / 60;
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const distance = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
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

  last = tip;
  places.push(tip);
}

check(seconds > 4.9, `the officer writes, ${seconds.toFixed(1)} s`);
check(isFinite, 'no limb is lost');
check(farthest < 0.001, `the pen touches the pad, at most ${(farthest * 1000).toFixed(2)} mm off`);
check(jump < 0.02, `the pen runs smoothly, at most ${(jump * 1000).toFixed(0)} mm in a step`);
const width = Math.max(...places.map((place) => distance(place, places[0])));
check(width > 0.03 && width < SHEET.length, `it writes whole lines, ${width.toFixed(3)} m`);
check(distance(PEN.tip, PEN.end) > 0.1, 'the pen is as long as a pen');
process.exit(bad ? 1 : 0);
