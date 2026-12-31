// node test/ambience.js : the background of the city: right for the hour and the weather, and the
// market, the trattorias, the workshops and the fountain are heard where they are.

import { existsSync } from 'node:fs';
import { TIMES, WEATHER } from '../js/driving/cars.js';
import {
  Ambience,
  BACKGROUND,
  backgroundLevels,
  findPlaces,
  nearestSound,
  PLACES,
  SWITCHED_ON,
} from '../js/sound/ambience.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const names = [...Object.keys({ ...BACKGROUND, ...PLACES }), 'roof'];
let silent = 0;
for (const time in TIMES) {
  for (const weather in WEATHER) {
    const levels = backgroundLevels(time, weather, 0.5);
    silent += Object.values(levels).some((level) => level > 0.05) ? 0 : 1;
    if (!Object.values(levels).every((level) => level >= 0 && level <= 1)) {
      check(false, `${time}, ${weather}: the levels are numbers from 0 to 1`);
    }
  }
}

check(!silent, 'the city is never silent, at any hour and in any weather');
const missing = names.filter(
  (name) => !existsSync(new URL(`../sounds/street-${name}.mp3`, import.meta.url)),
);
check(!missing.length, `all ${names.length} recordings are there ${missing}`);
check(SWITCHED_ON.join() === 'hum,rain', `heard in the game: ${SWITCHED_ON.join(', ')}`);
const everything = (time, weather) => backgroundLevels(time, weather, 0.5, names);
check(
  everything('night', 'clear').crickets > 0 && !everything('night', 'clear').swifts,
  'crickets, not birds, belong to the night',
);
const hum = (time, weather, open) => backgroundLevels(time, weather, open).hum;
check(hum('night', 'clear', 0.5) < hum('noon', 'clear', 0.5), 'the hum is softer at night');
check(
  backgroundLevels('noon', 'rain', 0.5).rain > 0 && !backgroundLevels('noon', 'clear', 0.5).rain,
  'rain is heard only when it rains',
);
check(hum('noon', 'clear', 1) > hum('noon', 'clear', 0), 'more of it on a square than in an alley');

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
  const far = levelFrom(30, 'noon');
  check(
    near > 0.05 && far < near / 3,
    `${name}: ${near.toFixed(2)} close by, ${far.toFixed(2)} far`,
  );
  check(levelFrom(41, 'noon') === 0, `${name}: nothing from more than 40 metres away`);
}

/** What plays after a look at the street, by name. No sound is made, so any node will do. */
function playing(weather, isInside) {
  const setting = { setTargetAtTime() {} };
  const node = { gain: setting, frequency: setting, Q: {}, pan: setting, connect: (to) => to };
  const create = () => ({ ...node });
  const context = {
    currentTime: 1,
    createGain: create,
    createBiquadFilter: create,
    createStereoPanner: create,
  };
  const ambience = new Ambience(context, node, node);
  ambience.fill = () => {}; // nothing to load here
  ambience.listen({ x: scenario.start.x, z: scenario.start.z }, city, 'noon', weather, isInside);
  return Object.keys(ambience.loops).join();
}

check(playing('rain', false) === 'hum,rain', 'rain from outside: only the street');
check(playing('rain', true) === 'hum,rain,roof', "rain from the driver's seat: the roof too");
check(playing('clear', true) === 'hum', 'no drops on the roof when it is dry');

const market = places.market[0];
check(
  !nearestSound('market', places.market, { ...market, a: 0 }, 'night', 'clear', city),
  'the market is closed at night',
);
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
