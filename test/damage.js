// node test/damage.js : what crashes do to a car. Harder hits do more, several add up, a long
// scrape is one hit, and nothing of it changes how the car drives.

import { CARS } from '../js/driving/cars.js';
import { ToldDamage, reportDamage } from '../js/driving/damage-report.js';
import { Damage } from '../js/driving/damage.js';
import { Vehicle } from '../js/driving/vehicle.js';

const TIME_STEP = 1 / 300;
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** A flat street with one wall across it, "distance" metres ahead of a car that looks north. */
const streetWithWall = (distance, wall = {}) => ({
  height: () => 0,
  smooth: () => 0,
  ground: () => 0,
  surface: () => ({ mu: 0.9, type: 'asphalt', drag: 0 }),
  obstacles: [{ x: 0, z: -distance, hx: 6, hz: 0.5, a: 0, ...wall }],
});

/** Rolls at a speed in km/h, minus is backwards, and brakes after the hit. */
function roll(
  kmh,
  { car: id = 'city65', heading = 0, seconds = 1.5, damage = true, isSliding, wall } = {},
) {
  const spec = CARS[id];
  const gap = isSliding ? spec.width / 2 + 0.53 : 3;
  const world = streetWithWall(kmh > 0 ? gap : -gap, wall);
  const car = new Vehicle(spec, world, 0, 0, heading);
  const speed = kmh / 3.6;
  car.hold = false;
  const way = isSliding ? 0 : heading;
  car.velocity = [Math.sin(way) * speed, 0, -Math.cos(way) * speed];
  for (const wheel of car.wheels) {
    wheel.spin = isSliding ? 0 : speed / spec.radius;
  }

  const listener = new Damage(spec);
  for (let time = 0; time < seconds; time += TIME_STEP) {
    car.brake = car.hits.length ? 1 : 0;
    car.step(TIME_STEP);
    if (damage) {
      listener.step(TIME_STEP, car);
    }
  }

  return { car, ...listener };
}

for (const id of ['city65', 'saloon66', 'truck64']) {
  const levels = [0, 5, 12, 30].map((kmh) => (kmh ? roll(kmh, { car: id }).levels.front : 0));
  check(levels.join() === '0,1,2,3', `${id} into a wall at 5, 12 and 30 km/h: level ${levels}`);
}

{
  const { blows, levels } = roll(-12);
  check(levels.back === 2 && !levels.front, `backwards at 12 km/h: level ${levels.back} behind`);
  check(blows[0].part === 'back', `and it is dented ${blows[0].part}`);
}

{
  const wall = { x: 3.2, hx: 3 };
  const { blows } = roll(20, { wall });
  check(
    blows[0].place > 0.2,
    `a wall on the right dents the right, ${blows[0].place.toFixed(2)} m over`,
  );
}

/** Slides sideways into the wall, which then is on the right. */
function slide(kmh, id, wall) {
  const { levels } = roll(kmh, { car: id, heading: -Math.PI / 2, isSliding: true, wall });
  return [levels.right, levels.rightDoor];
}

for (const id of ['city65', 'saloon66', 'truck64']) {
  const [light, medium, hard] = [4, 9, 20].map((kmh) => slide(kmh, id));
  const text = [light, medium, hard].map((levels) => levels.join('/')).join(', ');
  check(text === '1/1, 2/2, 3/3', `${id} sideways at 4, 9 and 20 km/h, side/door: ${text}`);
}

{
  const mirrors = [3, 7, 15].map((kmh) => {
    const { levels } = roll(kmh, { heading: -Math.PI / 2, isSliding: true });
    return [levels.leftMirror, levels.rightMirror].join('/');
  });
  check(mirrors.join() === '0/1,0/2,0/3', `mirrors, left/right, at 3, 7 and 15 km/h: ${mirrors}`);
}

{
  const { spec } = roll(5);
  const damage = new Damage(spec);
  const hit = { x: 0, z: -1.5, speed: 3 };
  const levels = [1, 2, 3].map(() => {
    damage.time += 2;
    damage.strike('front', hit);
    return damage.levels.front;
  });
  check(levels.join() === '2,2,3', `three medium hits make a hard one: ${levels}`);
}

{
  const levels = [8, 13, 18, 28].map((kmh) => roll(kmh).levels.windscreen);
  check(levels.join() === '0,1,2,3', `windscreen at 8, 13, 18 and 28 km/h: ${levels}`);
}

{
  const lampsOf = ({ leftHead, rightHead, leftTail }) => [leftHead, rightHead, leftTail].join();
  const damage = new Damage(CARS.city65);
  damage.strike('front', { x: -0.6, z: -1.5, speed: 4.5 });
  const lamps = lampsOf(damage.levels);
  const { leftFrontSignal: left, rightFrontSignal: right } = damage.levels;
  check(left === 3 && !right, `and only the left turn signal: ${left}, ${right}`);
  check(lamps === '3,0,0', `a hit on the left: left lamp, right lamp, tail light: ${lamps}`);
}

{
  const damage = new Damage(CARS.city65);
  for (let i = 0; i < 600; i++) {
    damage.time += TIME_STEP;
    damage.strike('front', { x: 0.3, z: -1.5, speed: 0.4 });
  }

  const { blows, levels } = damage;
  check(blows.length === 1 && levels.front === 1, `two seconds along a wall: ${blows.length} mark`);
}

{
  const places = [true, false].map((damage) => roll(25, { damage }).car.position.join());
  check(places[0] === places[1], 'the car drives the same with and without damage');
}

/** Drives straight ahead over a sidewalk that is 3 metres wide. */
function overKerb(kmh) {
  const isWalk = (z) => z < -4 && z > -7;
  const height = (x, z) => (isWalk(z) ? 0.12 : 0);
  const world = {
    ...streetWithWall(90),
    height,
    ground: height,
    surface: (x, z) => ({ mu: 0.9, type: isWalk(z) ? 'pavement' : 'asphalt', drag: 0 }),
  };
  const car = new Vehicle(CARS.city65, world, 0, 0, 0);
  const damage = new Damage(CARS.city65);
  car.hold = false;
  car.velocity = [0, 0, -kmh / 3.6];
  for (const wheel of car.wheels) {
    wheel.spin = kmh / 3.6 / car.spec.radius;
  }

  for (let time = 0; time < 5 && car.position[2] > -12; time += TIME_STEP) {
    car.throttle = 0.1;
    car.step(TIME_STEP);
    damage.step(TIME_STEP, car);
  }

  return damage.levels.exhaust;
}

{
  const levels = [7, 13, 20, 30].map(overKerb);
  check(levels.join() === '0,1,2,3', `exhaust over a sidewalk at 7, 13, 20, 30 km/h: ${levels}`);
}

{
  const { blows, levels } = roll(25);
  const told = new ToldDamage();
  const news = JSON.parse(JSON.stringify(reportDamage({ blows, levels })));
  told.hear(news);
  told.hear(news); // telling it twice changes nothing
  told.step();
  const isSame = JSON.stringify(told.levels) === JSON.stringify(levels);
  check(isSame && told.blows.length === blows.length, 'the other phone in a match shows the same');
  for (const nonsense of [
    null,
    {},
    { levels: 3, blows: [] },
    { levels: [9, -1, 'x'], blows: [] },
  ]) {
    told.hear(nonsense ?? undefined);
  }

  told.hear({ levels: [], blows: [[0, 1e9, 0, 5], ['a']] });
  told.step();
  const isStill = JSON.stringify(told.levels) === JSON.stringify(levels);
  check(isStill && told.blows.length === blows.length, 'and leaves nonsense out');
}

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
