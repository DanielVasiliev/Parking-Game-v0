// node test/ambience.js : the background of the city: right for the hour and the weather, and the
// market, the trattorias, the workshops and the fountain are heard where they are.

import { existsSync } from 'node:fs';
import { TIMES, WEATHER } from '../js/driving/cars.js';
import { backgroundLevels, findPlaces, nearestSound } from '../js/sound/ambience.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const names = new Set(['market', 'tavern', 'workshop', 'fountain']);
let silent = 0;
for (const time in TIMES) {
  for (const weather in WEATHER) {
    const levels = backgroundLevels(time, weather, 0.5);
    Object.keys(levels).forEach((name) => names.add(name));
    silent += Object.values(levels).some((level) => level > 0.05) ? 0 : 1;
    if (!Object.values(levels).every((level) => level >= 0 && level <= 1)) {
      check(false, `${time}, ${weather}: the levels are numbers from 0 to 1`);
    }
  }
}

check(!silent, 'the city is never silent, at any hour and in any weather');
const missing = [...names].filter(
  (name) => !existsSync(new URL(`../sounds/street-${name}.mp3`, import.meta.url)),
);
check(!missing.length, `all ${names.size} recordings are there ${missing}`);
const night = backgroundLevels('night', 'clear', 0.5);
check(night.night > 0 && !night.swifts && !night.day, 'at night crickets, no birds');
check(!backgroundLevels('sunset', 'rain', 0.5).swifts, 'no swifts in the rain');
check(
  backgroundLevels('noon', 'clear', 1).day > backgroundLevels('noon', 'clear', 0).day,
  'more of the city reaches a square than an alley',
);

const [scenario] = SCENARIOS;
const city = makeCity(scenario.city, WEATHER.clear);
const places = findPlaces(city.def);
for (const name in places) {
  check(places[name].length > 0, `${name}: ${places[name].length} in the town`);
  const [{ x, z }] = places[name];
  // Somewhere free, 6 metres from it, as in a car that passes.
  const angle = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).find(
    (a) => !city.inside(x + Math.sin(a) * 6, z + Math.cos(a) * 6),
  );
  const levelFrom = (metres, time) => {
    const ear = { x: x + Math.sin(angle) * metres, z: z + Math.cos(angle) * metres, a: 0 };
    return nearestSound(name, [places[name][0]], ear, time, 'clear', city)?.level || 0;
  };

  const near = levelFrom(6, 'noon');
  const far = levelFrom(45, 'noon');
  check(
    near > 0.05 && far < near / 3,
    `${name}: ${near.toFixed(2)} close by, ${far.toFixed(2)} far`,
  );
  check(levelFrom(90, 'noon') === 0, `${name}: nothing from the other end of town`);
}

const market = places.market[0];
check(
  !nearestSound('market', places.market, { ...market, a: 0 }, 'night', 'clear', city),
  'the market is closed at night',
);
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
