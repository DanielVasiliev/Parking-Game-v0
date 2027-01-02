// node test/curbs.js : the traffic stays on the road. Nobody's line leads a wheel over a raised
// sidewalk, except where a mail van or a visitor stops half on it, and the line still fits everybody
// on it. Live as well, with all the traffic: only who steers round something may touch a kerb.

import rapier from '../lib/rapier.mjs';
import { CARS, WEATHER } from '../js/driving/cars.js';
import * as Crash from '../js/driving/crash.js';
import { dice } from '../js/numbers.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { addMoreParkedCars } from '../js/town/more-parked-cars.js';
import { keepOffKerbs } from '../js/traffic/off-the-kerb.js';
import { Traffic } from '../js/traffic/traffic.js';

const STEP = 1 / 60;
const WHEEL = 0.88; // how far out the wheels are, as a part of half the car's width
const NEAR_STOP = 16; // metres before and after a stop in which the line leads to the kerb and back
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

await rapier.init();
Crash.useLibrary(rapier);

function newTraffic() {
  const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
  addMoreParkedCars(city);
  Crash.start(city);
  const traffic = new Traffic(city, CARS, dice(5));
  traffic.addMoreCars();
  traffic.addMail();
  traffic.addLoopTram();
  traffic.addVisitors();
  return traffic;
}

/** True if a wheel is up on a sidewalk with the car's middle there, heading that way. */
function isOnKerb({ city }, { hx, hz }, toAxle, [x, z], heading) {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return [-1, 1].some((side) =>
    [-toAxle, toAxle].some((ahead) => {
      const across = hx * WHEEL * side;
      return city.walkAt(x + cos * across + sin * ahead, z + sin * across - cos * ahead);
    }),
  );
}

const axleOf = ({ obstacle, toAxle }) => toAxle ?? obstacle.hz * 0.62;
const drives = (rider) => !rider.onRails && rider.line.closed;

/** Every place where somebody's line leads over a kerb, away from their stops. */
function placesOnKerbs(traffic) {
  const places = [];
  for (const rider of traffic.riders.filter(drives)) {
    const { line, obstacle, stops = [] } = rider;
    const toAxle = axleOf(rider);
    for (let along = 0; along < line.len; along += 0.25) {
      const isNearStop = stops.some((stop) => {
        const between = Math.abs(stop.along - along);
        return Math.min(between, line.len - between) < NEAR_STOP;
      });
      const [front, back] = [line.at(along + toAxle), line.at(along - toAxle)];
      const middle = [(front[0] + back[0]) / 2, (front[1] + back[1]) / 2];
      const heading = Math.atan2(front[0] - back[0], back[1] - front[1]);
      if (!isNearStop && isOnKerb(traffic, obstacle, toAxle, middle, heading)) {
        places.push(`${rider.lineName} ${middle.map(Math.round).join(', ')}`);
      }
    }
  }

  return [...new Set(places)];
}

const former = newTraffic();
const now = newTraffic();
keepOffKerbs(now);

const isAtMarket = (place) => / 31[01], 1(7[5-9]|8[0-4])$/.test(place);
check(placesOnKerbs(former).some(isAtMarket), 'the former lines led over the island at the market');
const places = placesOnKerbs(now);
check(places.length === 0, `no line leads over a kerb any more ${places.join('; ')}`);

const names = Object.keys(now.lines);
const isSameLength = names.every((name) => {
  const { distances, len, points } = now.lines[name];
  return len === former.lines[name].len && distances.length === points.length;
});
check(isSameLength, 'the places on each line stay what they were');
const isInOrder = names.every((name) =>
  now.lines[name].distances.every((place, i, all) => !i || place > all[i - 1]),
);
check(isInOrder, 'and their points lie in order');
const farthest = Math.max(
  ...now.riders.filter(drives).map(({ along, line, obstacle }) => {
    const [x, z] = line.at(along);
    return Math.hypot(obstacle.x - x, obstacle.z - z);
  }),
);
check(farthest < 0.6, `everybody starts on their line, at most ${farthest.toFixed(2)} m beside it`);

// The lines make room for the tram across town.
now.addTownTram();
const besideTrack = placesOnKerbs(now);
check(
  besideTrack.length === 0,
  `nor does one that makes room for the tram ${besideTrack.join('; ')}`,
);

// ---------- four minutes with everybody, while the player waits

const { bay } = now.city.def;
const player = {
  position: [bay.x, 0, bay.z],
  velocity: [0, 0, 0],
  angularVelocity: [0, 0, 0],
  rotation: [0, 0, 0, 1],
  wheels: [],
  throttle: 0,
  speed: 0,
  heading: 0,
  steer: 0,
  spec: CARS.city65,
  hits: [],
  corners: () =>
    [
      [-1.5, -0.6],
      [1.5, -0.6],
      [1.5, 0.6],
      [-1.5, 0.6],
    ].map(([x, z]) => [bay.x + x, bay.z + z]),
};
let onKerb = 0;
let roundMarket = 0;
const calm = now.riders.filter((rider) => drives(rider) && !rider.stops);
for (let i = 0; i < 240 / STEP; i++) {
  now.step(STEP, player, { go: true, time: i * STEP, wait: 9, green: 5 });
  if (i % 15) {
    continue;
  }

  for (const rider of calm) {
    const { a, x, z } = rider.obstacle;
    const isPassing = Math.hypot(x - 314, z - 181) < 4;
    roundMarket += isPassing ? 0.25 : 0;
    if (!rider.detour && isOnKerb(now, rider.obstacle, axleOf(rider), [x, z], a)) {
      onKerb += 0.25;
    }
  }
}

check(roundMarket > 10, `cars pass the end of the island for ${roundMarket} s in four minutes`);
check(onKerb < 2, `and whoever steers round nothing is on a kerb for ${onKerb} s in all`);

console.log(failures ? `${failures} failed` : 'all good');
process.exit(failures ? 1 : 0);
