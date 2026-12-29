// node test/stats.js : the numbers under the score. A clean drive breaks nothing, a wild one gets a
// bill, and nudging or driving over the same thing twice is not paid twice.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Damage } from '../js/driving/damage.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { CityBill } from '../js/game/city-bill.js';
import { DriveStats, percentDamaged } from '../js/game/drive-stats.js';
import { dice } from '../js/numbers.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { Pilot } from './support/pilot.js';

const TIME_STEP = 1 / 300;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Drives until "control" says stop, or for so many seconds. "place" is { x, z, heading }. */
function drive(scenario, carId, control, { place = scenario.start, seconds = 150 } = {}) {
  const city = makeCity(scenario.city, WEATHER.clear);
  Crash.start(city);
  const car = new Vehicle(CARS[carId], city, place.x, place.z, place.heading);
  const traffic = new Traffic(city, CARS, dice(5));
  const damage = new Damage(car.spec);
  const stats = new DriveStats();
  const run = { time: 0, go: false };
  for (let time = 0; time < seconds; time += TIME_STEP) {
    run.go = time > 5;
    if (control(car, run, traffic)) {
      break;
    }

    const oldHits = car.hits.length;
    car.step(TIME_STEP);
    damage.step(TIME_STEP, car);
    stats.step(TIME_STEP, car);
    traffic.step(TIME_STEP, car, run);
    car.hits.slice(oldHits).forEach((hit) => stats.bill.addHit(hit));
  }

  const result = stats.read({ damage, obstacles: city.obstacles, traffic });
  city.loose?.free();
  return result;
}

const list = ({ city }) => city.items.map(({ text }) => text).join(', ');

function testCleanDrives() {
  for (const scenario of SCENARIOS) {
    const [carId] = scenario.cars;
    const pilot = new Pilot(scenario);
    const grip = WEATHER.clear.grip.cobble * CARS[carId].tyreGrip;
    const result = drive(scenario, carId, (car, run, traffic) =>
      pilot.update(car, TIME_STEP, grip, run.go, traffic),
    );
    const length = pilot.d.at(-1);
    check(
      Math.abs(result.distance - length) < length * 0.05,
      `${scenario.id}: ${result.distance.toFixed(0)} m driven on a way of ${length.toFixed(0)} m, up to ${result.topSpeed.toFixed(0)} km/h`,
    );
    check(
      result.city.total === 0 && result.carDamage === 0 && result.struck === 0,
      `a clean drive costs ${result.city.total} lire, scared: ${result.scared}`,
    );
  }
}

/** Full throttle from the lights, without steering. */
function testWildDrive() {
  const [scenario] = SCENARIOS;
  const result = drive(
    scenario,
    'city65',
    (car) => {
      Object.assign(car, { hold: false, throttle: 1 });
    },
    { seconds: 20 },
  );
  check(
    result.city.total > 0 && result.carDamage > 0,
    `straight on with full throttle: ${result.city.total} lire (${list(result)}), car damage ${result.carDamage}%`,
  );
}

/** Into a market stall: what falls against other things is on the bill as well. */
function testMarket() {
  const scenario = SCENARIOS[0];
  const stall = scenario.city.props.find(({ type }) => type === 'stall');
  const heading = stall.heading || 0;
  const place = {
    x: stall.x - Math.sin(heading) * 6,
    z: stall.z + Math.cos(heading) * 6,
    heading,
  };
  const result = drive(
    scenario,
    'city65',
    (car, run) => {
      car.hold = false;
      if (!run.isRolling) {
        run.isRolling = true;
        car.velocity = [Math.sin(heading) * 10, 0, -Math.cos(heading) * 10];
      }
    },
    { place, seconds: 4 },
  );
  check(
    /market stall/.test(list(result)) && result.city.total >= 60000,
    `into the market: ${result.city.total} lire (${list(result)})`,
  );
}

function testBill() {
  const bill = new CityBill();
  const chair = { mass: 5, gone: {} };
  const wall = {};
  bill.addHit({ kind: 'chair', obstacle: chair, speed: 1 });
  bill.addHit({ kind: 'chair', obstacle: chair, speed: 1 });
  bill.addHit({ kind: 'chair', obstacle: { mass: 5, gone: {} }, speed: 1 });
  bill.addHit({ kind: 'wall', obstacle: wall, speed: 0.3 });
  bill.addHit({ kind: 'stall', obstacle: { mass: 95, gone: null }, speed: 0.5 });
  const { items, total } = bill.read();
  check(
    total === 5000 && items.length === 1 && items[0].text === '2 chairs',
    `two chairs, one hit twice, and two soft touches: ${total} lire (${items[0].text})`,
  );
  bill.addHit({ kind: 'wall', obstacle: wall, speed: 2 });
  bill.addHit({ kind: 'wall', obstacle: wall, speed: 1 });
  check(bill.read().total === 17000, 'a wall costs what the hardest hit on it did');
}

function testFrames() {
  const stats = new DriveStats();
  for (let i = 0; i < 100; i++) {
    stats.countFrame(i % 2 ? 0.01 : 0.03);
  }

  stats.countFrame(40); // the page was hidden
  const nobody = { struck: 0, scared: new Set() };
  const { fps } = stats.read({ damage: { levels: {} }, obstacles: [], traffic: nobody });
  check(fps === 50, `100 pictures in 2 seconds and a pause: ${fps} FPS`);
}

function testCarDamage() {
  const { levels } = new Damage(CARS.city65);
  const all = (level) => Object.fromEntries(Object.keys(levels).map((part) => [part, level]));
  const percents = [levels, { ...levels, leftMirror: 1 }, all(3)].map(percentDamaged);
  check(
    percents[0] === 0 && percents[1] >= 1 && percents[2] === 100,
    `car damage: new ${percents[0]}%, one mirror ${percents[1]}%, everything ${percents[2]}%`,
  );
}

async function main() {
  const { default: library } = await import('../lib/rapier.mjs');
  await library.init();
  Crash.useLibrary(library);
  testBill();
  testFrames();
  testCarDamage();
  testCleanDrives();
  testWildDrive();
  testMarket();
  console.log(failures ? `${failures} failed` : 'all passed');
  process.exitCode = failures ? 1 : 0;
}

main();
