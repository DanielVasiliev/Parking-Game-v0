// node test/lights.js : the traffic lights show yellow beside green before every red, and the two
// streets never have green together. At the two other crossings drivers stop for red and get across,
// and a drive from before those had lights is replayed without them.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { fromText, Recording, toText } from '../js/game/recording.js';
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

// ---------- the other crossings

const SECONDS = 150;
const DT = 1 / 100;

/** Lets the town live with the player standing at the start, and notes who passes which light, and when. */
function watchTown({ isOld }) {
  const { city: town, start } = SCENARIOS[0];
  const city = makeCity(town, WEATHER.clear);
  const player = new Vehicle(CARS.city65, city, start.x, start.z, start.heading);
  const traffic = new Traffic(city, CARS, dice(11));
  if (isOld) {
    traffic.leaveOutTownLights();
  }

  const run = { time: 0, wait: 9, green: GREEN_AFTER, go: true };
  const seen = { passed: [0, 0], onRed: 0, waited: 0, clashes: 0 };
  const before = new Map();
  for (let i = 0; i < SECONDS / DT; i++) {
    run.time += DT;
    traffic.step(DT, player, run);
    seen.clashes += traffic.townLights.filter(
      ({ own, cross }) => own !== 'red' && cross !== 'red',
    ).length;
    for (const rider of traffic.riders) {
      const { along, held, lightAt, lightCrossing, obstacle } = rider;
      const last = before.get(rider);
      const isAcross = lightCrossing && along + obstacle.hz > lightAt + 0.3;
      if (isAcross && last && !last.isAcross && last.lightCrossing === lightCrossing) {
        seen.passed[lightCrossing - 1]++;
        seen.onRed += traffic.isGreen(rider) ? 0 : 1;
      }

      seen.waited += held && lightCrossing && !last?.held ? 1 : 0;
      before.set(rider, { held, isAcross, lightCrossing });
    }
  }

  return { ...seen, posts: city.obstacles.filter(({ crossing }) => crossing).length, traffic };
}

const now = watchTown({ isOld: false });
check(!now.clashes, 'other crossings: the two streets never have green together');
check(
  now.passed.every((count) => count > 4) && now.waited > 4,
  `${now.passed.join(' and ')} drivers got across in ${SECONDS} s, ${now.waited} waited for red`,
);
check(!now.onRed, `${now.onRed} of them went on red`);
check(now.traffic.allLights.length === 3 && now.posts === 4, 'three crossings have lights');

const old = watchTown({ isOld: true });
check(
  old.traffic.allLights.length === 1 && !old.posts && !old.waited,
  'without them nobody waits there and the posts are gone',
);

const recording = new Recording({ seed: 7, green: 5 });
const still = { steer: 0, throttle: 0, brake: 1, hold: true, direction: 1, heading: 0 };
Object.assign(still, { position: [0, 0, 0] });
for (let step = 0; step < 100; step++) {
  recording.before(still);
  recording.after(still);
}

recording.finish(still);
const text = toText(recording);
const asFormat = (format) => btoa(String.fromCharCode(format * 2) + atob(text).slice(1));
check(fromText(text).hasTownLights, 'a new drive is replayed with the lights');
check(
  !fromText(asFormat(5)).hasTownLights && fromText(asFormat(5)).peopleKeepAside,
  'one from before is replayed without them',
);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
