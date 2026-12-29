// node test/recording.js : a drive on record survives being turned into text, and a car that plays
// it back goes the same way, hits the same walls and meets the same people. Broken text is refused.

import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { Playback, Recording, fromText, momentAt, toText } from '../js/game/recording.js';
import library from '../lib/rapier.mjs';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';
import { Pilot } from './support/pilot.js';

const TIME_STEP = 1 / 300;
const GREEN = 5;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Drives until "seconds", into a wall if asked to, or plays a recording back. */
function drive(scenario, weatherId, { seconds, crashAt = Infinity, recorded, heavier = 1 }) {
  const original = CARS[scenario.car];
  const spec = { ...original, mass: original.mass * heavier };
  const { start } = scenario;
  const city = makeCity(scenario.city, WEATHER[weatherId]);
  Crash.start(city);
  const car = new Vehicle(spec, city, start.x, start.z, start.heading);
  const seed = 77;
  const traffic = new Traffic(city, CARS, dice(seed));
  const pilot = new Pilot(scenario);
  const recording = new Recording({ seed, green: GREEN });
  const tape = recorded ? new Playback(recorded) : recording;
  const run = { go: false, wait: 0, green: GREEN, time: 0 };
  const steps = recorded?.steps ?? seconds * 300;
  let worst = 0;
  let controls = {};

  for (let step = 0; step < steps; step++) {
    if (!recorded) {
      Object.assign(car, controls); // before the recording rounded them
      pilot.update(car, TIME_STEP, 0.6, run.go, traffic);
      if (step > crashAt * 300) {
        Object.assign(car, { steer: 1, throttle: 1, brake: 0 });
      }

      controls = { steer: car.steer, throttle: car.throttle, brake: car.brake };
    }

    tape.before(car);
    car.step(TIME_STEP);
    if (recorded) {
      const { x, z } = momentAt(recorded, (step + 1) * TIME_STEP);
      worst = Math.max(worst, Math.hypot(x - car.position[0], z - car.position[2]));
    }

    tape.after(car);
    traffic.step(TIME_STEP, car, run);
    run.wait += TIME_STEP;
    run.go = run.wait > GREEN;
  }

  recording.finish(car);
  const people = traffic.people.map(({ x, z }) => [x, z]);
  return { recording, people, worst, place: car.position, walls: car.hits.length > 0 };
}

function testDrive(scenario, weatherId, options) {
  const name = `${scenario.id} in ${weatherId}`;
  const original = drive(scenario, weatherId, options);
  const text = toText(original.recording);
  const again = drive(scenario, weatherId, { recorded: fromText(text) });
  const perMinute = Math.round((text.length / options.seconds) * 60);
  // The robot driver moves its pedals far more often than a person, and never stands still here.
  check(perMinute < 13000, `${name}: ${perMinute} characters a minute`);
  check(original.walls === options.crashAt > 0, `${name}: ${original.walls ? 'with a' : 'no'} hit`);
  const same = (key) => JSON.stringify(original[key]) === JSON.stringify(again[key]);
  check(same('place'), `${name}: the car ends up in exactly the same place`);
  check(same('people'), `${name}: and so does everybody else`);

  // Stands in for another browser, or a car that was changed since.
  const other = drive(scenario, weatherId, { recorded: fromText(text), heavier: 1.02 });
  const centimetres = (other.worst * 100).toFixed(1);
  check(other.worst < 0.3, `${name}: a heavier car stays within ${centimetres} cm of the line`);
  return text;
}

function testBrokenText(text) {
  const isRefused = (broken) => {
    try {
      fromText(broken);
      return false;
    } catch {
      return true;
    }
  };

  const cases = {
    'no text': undefined,
    'an empty text': '',
    'other text': 'hello',
    'half a recording': text.slice(0, 400),
    'something after the end': btoa(`${atob(text)}x`),
    'a text that is too long': 'A'.repeat(200000),
    'only zeros': 'A'.repeat(400),
  };
  for (const [name, broken] of Object.entries(cases)) {
    check(isRefused(broken), `${name} is refused`);
  }
}

await library.init();
Crash.useLibrary(library);
const [home, delivery] = SCENARIOS;
const text = testDrive(home, 'clear', { seconds: 30 });
testDrive(delivery, 'rain', { seconds: 22, crashAt: 15 });
testBrokenText(text);
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
