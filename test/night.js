// node test/night.js : at night nobody goes into a shop that has shut, and the people behind the
// market stalls are gone. A drive from before the shops shut is still replayed with the shops open.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { Recording, fromText, toText } from '../js/game/recording.js';
import { dice } from '../js/numbers.js';
import { SCENARIOS, makeCity } from '../js/town/city.js';
import { isOpenAtNight } from '../js/town/opening-hours.js';
import { Traffic } from '../js/traffic/traffic.js';

const TIME_STEP = 1 / 300;
const SECONDS = 45;
const [HOME] = SCENARIOS;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Lets the town live for a while, with the car standing at the start, and notes who went where. */
function spendNight(seed, areShopsShut) {
  const { start } = HOME;
  const city = makeCity(HOME.city, WEATHER.clear);
  const car = new Vehicle(CARS[HOME.car], city, start.x, start.z, start.heading);
  const traffic = new Traffic(city, CARS, dice(seed));
  traffic.startNight(areShopsShut);
  const run = { go: false, wait: 0, green: 5, time: 0 };
  const visited = new Set();
  for (let step = 0; step < SECONDS / TIME_STEP; step++) {
    car.step(TIME_STEP);
    traffic.step(TIME_STEP, car, run);
    run.wait += TIME_STEP;
    run.go = run.wait > run.green;
    if (step % 30 === 0) {
      traffic.errands.places.filter(({ user }) => user).forEach((place) => visited.add(place));
    }
  }

  const visits = [...visited];
  return {
    traffic,
    shut: visits.filter(({ type, kind }) => type === 'shop' && !isOpenAtNight(kind)).length,
    open: visits.filter(({ type, kind }) => type === 'shop' && isOpenAtNight(kind)).length,
    total: visits.length,
    vendors: traffic.people.filter(({ sells }) => sells).length,
    masons: traffic.people.filter(({ day }) => day).length,
  };
}

function testVisits() {
  const nights = [3, 5].map((seed) => spendNight(seed, true));
  const total = nights.reduce((sum, night) => sum + night.total, 0);
  check(
    total > 10,
    `people still have somewhere to go: ${total} places in ${nights.length} nights`,
  );
  check(
    nights.every(({ shut }) => !shut),
    'nobody goes into a shop that has shut',
  );
  check(
    nights.every(({ vendors, masons }) => !vendors && !masons),
    'nobody sells at the market and nobody works at the scaffolding',
  );

  const before = spendNight(3, false);
  check(before.shut > 0, `with the shops open, ${before.shut} of them had visitors`);
  check(before.vendors === 3 && !before.masons, 'and the three sellers were at the market');
}

function testPlaces() {
  const { traffic } = spendNight(3, true);
  const isRight = ({ type, kind, isShut }) => type !== 'shop' || !!isShut === !isOpenAtNight(kind);
  check(traffic.errands.places.every(isRight), 'bars, osterie and trattorie stay open');
}

function testRecordings() {
  const { start } = HOME;
  const city = makeCity(HOME.city, WEATHER.clear);
  const car = new Vehicle(CARS[HOME.car], city, start.x, start.z, start.heading);
  const recording = new Recording({ seed: 7, green: 5 });
  for (let step = 0; step < 300; step++) {
    recording.before(car);
    car.step(TIME_STEP);
    recording.after(car);
  }

  recording.finish(car);
  const text = toText(recording);
  check(fromText(text).shopsShutAtNight, 'a new recording says that the shops are shut at night');

  const bytes = atob(text); // the first byte is twice the format
  const old = btoa(String.fromCharCode(2) + bytes.slice(1));
  check(!fromText(old).shopsShutAtNight, 'an older one is replayed with the shops open');

  const before = fromText(btoa(String.fromCharCode(4) + bytes.slice(1)));
  check(
    fromText(text).canHangOn && !before.canHangOn && before.shopsShutAtNight,
    'and one from before people hung on to window bars is replayed without that',
  );

  const middle = fromText(btoa(String.fromCharCode(8) + bytes.slice(1)));
  check(
    fromText(text).peopleKeepAside && !middle.peopleKeepAside && middle.areCrashesMinded,
    'and one from before people kept to the side has them in the middle of the street',
  );
}

testVisits();
testPlaces();
testRecordings();
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
