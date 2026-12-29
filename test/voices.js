// node test/voices.js : the voices in the street: every occasion has men and women to speak, nobody
// repeats themselves, and walls and distance change what you hear.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { WEATHER } from '../js/driving/cars.js';
import { hearing, housesBetween, openness } from '../js/sound/hearing.js';
import { choosePiece } from '../js/sound/voices.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const root = new URL('../', import.meta.url);
const listOf = (who) => JSON.parse(readFileSync(new URL(`sounds/it-${who}.json`, root)));
const sets = { drivers: listOf('drivers'), people: listOf('people') };

// The moods the code asks for.
const code = readdirSync(new URL('js/', root), { recursive: true })
  .filter((name) => /^(traffic|people)\/.*\.js$/.test(name.replaceAll('\\', '/')))
  .map((name) => readFileSync(new URL(`js/${name}`, root), 'utf8'))
  .join('\n');
const moods = Object.keys(
  Object.fromEntries(
    [...code.matchAll(/mood: '(\w+)'|yell\([^;]*?'(\w+)'/g)].map((m) => [m[1] || m[2], 1]),
  ),
);
const speakers = { angry: 'drivers' };
for (const mood of moods) {
  const list = sets[speakers[mood] || 'people'].filter((w) => w.mood.includes(mood));
  const voices = ['m', 'f'].map((sex) => list.filter((w) => w.sex === sex).length);
  check(Math.min(...voices) >= 2, `${mood}: ${voices[0]} men, ${voices[1]} women`);
}

for (const who of Object.keys(sets)) {
  const file = new URL(`sounds/it-${who}.mp3`, root).pathname;
  let long = Infinity;
  try {
    const probe = ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file];
    long = Number(execFileSync('ffprobe', probe));
  } catch {
    console.log('     (no ffprobe here, so the length of the recordings is not checked)');
  }

  const last = sets[who].at(-1);
  check(last.at + last.long <= long + 0.3, `${who}: the list ends where the recording does`);
}

const set = { list: sets.people, past: [] };
let repeats = 0;
let wrongVoice = 0;
for (let i = 0; i < 300; i++) {
  const piece = choosePiece(set, 'talk', i % 2 ? 'm' : 'f');
  repeats += set.past.slice(0, 3).includes(piece.word) ? 1 : 0;
  wrongVoice += piece.sex === (i % 2 ? 'm' : 'f') ? 0 : 1;
  set.past = [piece.word, ...set.past].slice(0, 6);
}

check(!repeats, 'in a chat nobody says what was just said');
check(!wrongVoice, "women speak with women's voices, men with men's");

// In the real town: the start is an open street, so walk around until a house is in between.
const [scenario] = SCENARIOS;
const city = makeCity(scenario.city, WEATHER.clear);
const ear = { x: scenario.start.x, z: scenario.start.z, a: 0 };
const around = Array.from({ length: 72 }, (_, i) => ({
  x: ear.x + Math.sin((i * Math.PI) / 36) * 20,
  z: ear.z + Math.cos((i * Math.PI) / 36) * 20,
})).filter((p) => !city.inside(p.x, p.z));
const seen = around.find((p) => housesBetween(city, ear, p) === 0);
const hidden = around.find((p) => housesBetween(city, ear, p) >= 4);
check(seen && hidden, 'there are places with and without a house in between');
const clear = hearing(ear, seen, city);
const muffled = hearing(ear, hidden, city);
check(
  muffled.treble < clear.treble / 3 && muffled.direct < clear.direct / 2,
  `behind a house: treble up to ${muffled.treble.toFixed(0)} Hz instead of ${clear.treble.toFixed(0)}`,
);
const near = hearing(ear, { x: ear.x, z: ear.z - 2 }, null);
const far = hearing(ear, { x: ear.x, z: ear.z - 40 }, null);
check(
  near.direct > near.echo * 1.5 && far.echo > far.direct,
  'close by you hear the person, far away mostly the echo',
);
const places = Array.from({ length: 4000 }, (_, i) => ({ x: (i % 80) * 3, z: ((i / 80) | 0) * 4 }))
  .filter((p) => !city.inside(p.x, p.z))
  .map((p) => openness(city, p.x, p.z));
check(
  Math.min(...places) < 0.15 && Math.max(...places) > 0.9,
  'the town has narrow alleys and wide squares to echo in',
);
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
