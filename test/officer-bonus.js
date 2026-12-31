// node test/officer-bonus.js : whoever parks at home before the parking officer arrives gets points
// on top. Not afterwards, not without parking, and not at the shop, where no officer comes.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { score } from '../js/game/score.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { hasOfficerArrived } from '../js/traffic/officer.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';

const STEP = 1 / 60;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

const [home, delivery] = SCENARIOS;

/** The result of a perfect drive that ends in the bay after "time" seconds. */
function resultOf(scenario, { time, isBeforeOfficer, finished = true }) {
  const { x, z, heading } = scenario.bay;
  const car = { heading, corners: () => Array(4).fill([x, z]) };
  const run = { finished, hits: [], rough: 0, walkTime: 0, time, isBeforeOfficer };
  return score(run, car, scenario);
}

function testArrival() {
  const city = makeCity(home.city, WEATHER.clear);
  const traffic = new Traffic(city, CARS, dice(5));
  const car = new Vehicle(CARS.city65, city, 136, 215, 0); // waits out of sight
  const { obstacle } = traffic.riders.find((rider) => rider.duty);
  const distance = () => Math.hypot(obstacle.x - home.bay.x, obstacle.z - home.bay.z);
  let arrival = null;
  let changes = 0;
  let had = hasOfficerArrived(traffic);
  check(!had, 'at green the officer has not arrived');
  for (let time = 0; time < 80; time += STEP) {
    traffic.step(STEP, car, { go: true, wait: 9, green: 5, time });
    if (hasOfficerArrived(traffic) !== had) {
      had = !had;
      changes++;
      arrival ??= { time, distance: distance() };
    }

    if (time > 50) {
      [car.position[0], car.position[2]] = [home.bay.x, home.bay.z]; // the officer rides on
    }
  }

  const { time, distance: metres } = arrival;
  check(time > 28 && time < 45, `the officer arrives after ${time.toFixed(1)} s`);
  check(metres < 12, `${metres.toFixed(0)} m from the bay`);
  check(changes === 1, 'and has still arrived after riding on');
}

testArrival();
const early = resultOf(home, { time: 34, isBeforeOfficer: true });
check(early.parts.bonus === 5 && early.total === 105, 'parked before that: 5 points on top');
check(resultOf(home, { time: 34, isBeforeOfficer: false }).total === 100, 'after that: none');
check(
  resultOf(home, { time: 46, isBeforeOfficer: true }).total === 100,
  'none for holding the officer up',
);
check(
  resultOf(home, { time: 30, isBeforeOfficer: true, finished: false }).total === 0,
  'none without parking',
);
check(resultOf(delivery, { time: 34, isBeforeOfficer: true }).total === 100, 'none at the shop');
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
