// node test/lights.js : the traffic lights show yellow beside green before every red, and the two
// streets never have green together.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 50;
const GREEN_AFTER = 5; // seconds
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** What both streets see for 70 seconds: lists of [light, seconds]. The player drives through or stays. */
function watch(isDriving) {
  const { city, start } = SCENARIOS[0];
  const traffic = new Traffic(makeCity(city, WEATHER.clear), CARS, dice(7));
  const player = { position: [start.x, 0, start.z], speed: 0, heading: 0, spec: CARS.city65 };
  const run = { time: 0, wait: 0, green: GREEN_AFTER, go: false };
  const seen = { own: [], cross: [] };
  let clashes = 0;
  const note = (list, light) => {
    if (list.at(-1)?.[0] !== light) {
      list.push([light, 0]);
    }

    list.at(-1)[1] += STEP;
  };

  for (let i = 0; i < 70 / STEP; i++) {
    traffic.switchLights(player, run);
    note(seen.own, traffic.ownLight);
    note(seen.cross, traffic.crossLight);
    clashes += traffic.ownLight !== 'red' && traffic.crossLight !== 'red' ? 1 : 0;
    if (run.go) {
      run.time += STEP;
      player.position[2] -= isDriving ? 5 * STEP : 0;
    } else {
      run.wait += STEP;
      run.go = run.wait > run.green;
    }
  }

  return { ...seen, clashes };
}

for (const isDriving of [true, false]) {
  const { clashes, cross, own } = watch(isDriving);
  const who = isDriving ? 'driving off' : 'standing still';
  check(clashes === 0, `${who}: the two streets never go together`);
  for (const [street, lights] of Object.entries({ own, cross })) {
    const isRight = lights.every(
      ([light], i) =>
        i === 0 || { red: 'yellow', yellow: 'green', green: 'red' }[light] === lights[i - 1][0],
    );
    const yellows = lights.slice(0, -1).filter(([light]) => light === 'yellow');
    check(
      isRight && yellows.length > 1 && yellows.every(([, seconds]) => seconds > 1 && seconds < 4),
      `${who}, ${street}: ${lights.map(([light, seconds]) => `${light} ${seconds.toFixed(1)}`).join(', ')}`,
    );
  }
}

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
