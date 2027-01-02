// Drives every scenario in every weather with fixed dice and compares each drive with the one on
// record. A change that should not affect driving, traffic or people must leave these drives
// exactly as they are.
//
//     node test/recorded-drives.js            compare with test/recorded/drives.json
//     node test/recorded-drives.js --record   write a new record, after a change that is meant to alter the drives

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { score } from '../js/game/score.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { townBeforeTramway } from '../js/town/town-before-tramway.js';
import { Traffic } from '../js/traffic/traffic.js';
import { dice } from '../js/numbers.js';
import { Pilot } from './support/pilot.js';

const RECORD_FILE = path.join(import.meta.dirname, 'recorded', 'drives.json');
const TIME_STEP = 1 / 300;
const LONGEST_DRIVE = 150; // seconds
const SECONDS_BETWEEN_SAMPLES = 5;
const DICE = 5;

const round = (value) => Number(value.toFixed(6));
const sum = (list, valueOf) => round(list.reduce((total, item) => total + valueOf(item), 0));

/** Where the car, the other drivers and the people are. One number for each group is enough to notice a change. */
function sample(car, traffic) {
  return {
    car: car.position.map(round),
    speed: round(car.speed),
    drivers: sum(traffic.riders, (rider) => rider.obstacle.x + rider.obstacle.z * 3),
    people: sum(traffic.people, (person) => person.x + person.z * 3),
  };
}

function drive(scenarioId, carId, weatherId) {
  const scenario = SCENARIOS.find((candidate) => candidate.id === scenarioId);
  const weather = WEATHER[weatherId];
  const { start } = scenario;
  const city = makeCity(townBeforeTramway, weather); // recorded before the tram drove across town
  const car = new Vehicle(CARS[carId], city, start.x, start.z, start.heading);
  const traffic = new Traffic(city, CARS, dice(DICE));
  const pilot = new Pilot(scenario);
  const grip = weather.grip.cobble * CARS[carId].tyreGrip;
  const run = { hits: [], rough: 0, walkTime: 0, time: 0, wait: 0, go: false, green: 5 };
  const samples = [];
  let parked = false;

  for (let step = 0; !parked && run.time < LONGEST_DRIVE; step++) {
    parked = pilot.update(car, TIME_STEP, grip, run.go, traffic);
    car.step(TIME_STEP);
    traffic.step(TIME_STEP, car, run);
    if (run.go) {
      run.time += TIME_STEP;
    } else if ((run.wait += TIME_STEP) > run.green) {
      run.go = true;
    }

    if (step % (SECONDS_BETWEEN_SAMPLES * 300) === 0) {
      samples.push(sample(car, traffic));
    }
  }

  run.finished = parked;
  run.struck = traffic.struck;
  run.hits = car.hits;
  samples.push(sample(car, traffic));
  const { total, parts, notes } = score(run, car, scenario);
  return { time: round(run.time), total, parts, notes, samples };
}

/** Each drive runs in a process of its own, a few at a time. */
async function driveAll(names) {
  const drives = {};
  const waiting = [...names];
  const worker = async () => {
    while (waiting.length) {
      const name = waiting.shift();
      drives[name] = await new Promise((resolve, reject) => {
        const args = [import.meta.filename, '--drive', ...name.split(' ')];
        execFile(process.execPath, args, (error, output) =>
          error ? reject(error) : resolve(JSON.parse(output)),
        );
      });
    }
  };

  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, worker));
  return Object.fromEntries(names.map((name) => [name, drives[name]]));
}

function firstDifference(expected, actual) {
  if (!expected) {
    return 'not on record';
  }

  const last = Math.max(expected.samples.length, actual.samples.length);
  for (let i = 0; i < last; i++) {
    if (JSON.stringify(expected.samples[i]) === JSON.stringify(actual.samples[i])) {
      continue;
    }

    const show = (value) => JSON.stringify(value) ?? 'nothing';
    return `differs from second ${i * SECONDS_BETWEEN_SAMPLES} on: ${show(expected.samples[i])} became ${show(actual.samples[i])}`;
  }

  return JSON.stringify(expected) === JSON.stringify(actual)
    ? null
    : `scored ${actual.total} instead of ${expected.total}`;
}

async function main() {
  const [option, ...rest] = process.argv.slice(2);
  if (option === '--drive') {
    console.log(JSON.stringify(drive(...rest)));
    return;
  }

  const names = SCENARIOS.flatMap((scenario) =>
    scenario.cars.flatMap((car) =>
      Object.keys(WEATHER).map((weather) => `${scenario.id} ${car} ${weather}`),
    ),
  );
  const drives = await driveAll(names);
  if (option === '--record') {
    fs.writeFileSync(RECORD_FILE, `${JSON.stringify(drives, null, 1)}\n`);
    console.log(`${names.length} drives recorded`);
    return;
  }

  const record = JSON.parse(fs.readFileSync(RECORD_FILE, 'utf8'));
  let changed = 0;
  for (const name of names) {
    const difference = firstDifference(record[name], drives[name]);
    if (difference) {
      changed++;
    }

    console.log(
      difference
        ? `FAIL ${name}: ${difference}`
        : `ok   ${name}: ${drives[name].total}/100, exactly as recorded`,
    );
  }

  console.log(changed ? `${changed} drives changed` : 'all passed');
  process.exitCode = changed ? 1 : 0;
}

main();
