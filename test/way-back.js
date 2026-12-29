// node test/way-back.js : whoever leaves the marked way is led to the bay from every street, in
// either direction, along streets that a car really gets through.

import { CARS, WEATHER } from '../js/driving/cars.js';
import { Vehicle } from '../js/driving/vehicle.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import { lengthOf } from '../js/town/curves.js';
import { path as streets } from '../js/town/street-plan.js';
import { WayBack } from '../js/town/way-back.js';
import { Pilot } from './support/pilot.js';

const HALF_CAR = 0.5; // metres
let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const isBehind = ([x, z], [fromX, fromZ], heading) =>
  (x - fromX) * Math.sin(heading) - (z - fromZ) * Math.cos(heading) < -1;

for (const { id, city: town, path, car: carId } of SCENARIOS) {
  const city = makeCity(town, WEATHER.clear);
  const wayBack = new WayBack(city, path);
  const bay = path.at(-1);
  const count = { ways: 0, lost: 0, throughHouses: 0, astray: 0, turning: 0, slowest: 0 };
  for (const name in streets) {
    const street = streets[name];
    for (let i = 1; i < street.length - 1; i++) {
      const [x, z] = street[i];
      if (town.beyond(x, z)) {
        continue; // behind the road works or the accident
      }

      const ahead = Math.atan2(street[i + 1][0] - x, z - street[i + 1][1]);
      for (const heading of [ahead, ahead + Math.PI]) {
        const start = performance.now();
        const way = wayBack.find(x, z, heading);
        count.slowest = Math.max(count.slowest, performance.now() - start);
        count.ways++;
        if (!way) {
          count.lost++;
          continue;
        }

        const isInHouse = way.some(([wayX, wayZ]) =>
          [-HALF_CAR, HALF_CAR].some(
            (off) => city.inside(wayX + off, wayZ) || city.inside(wayX, wayZ + off),
          ),
        );
        count.throughHouses += isInHouse;
        count.astray += Math.hypot(way.at(-1)[0] - bay[0], way.at(-1)[1] - bay[1]) > 0.01;
        count.turning += isBehind(way[5], [x, z], heading);
      }
    }
  }

  const { ways, lost, throughHouses, astray, turning, slowest } = count;
  check(ways > 400 && !lost && !astray, `${id}: ${ways} ways from all over town end in the bay`);
  check(!throughHouses, `${id}: none of them leads through a house (${throughHouses})`);
  check(turning < ways * 0.2, `${id}: ${turning} of them begin by turning round`);
  check(slowest < 60, `${id}: the slowest took ${slowest.toFixed(1)} ms to find`);

  // a real car on some of them, without traffic
  for (const [startX, startZ, heading] of [
    [150, 178, Math.PI / 2],
    [128, 195, Math.PI],
    [300, 240, 0],
    [330, 178, -Math.PI / 2],
  ]) {
    const way = wayBack.find(startX, startZ, heading);
    const car = new Vehicle(CARS[carId], city, startX, startZ, heading);
    const pilot = new Pilot({ path: way });
    let time = 0;
    let isThere = false;
    while (!isThere && time < 150) {
      isThere = pilot.update(car, 1 / 300, 0.9, true);
      car.step(1 / 300);
      time += 1 / 300;
    }

    const hits = car.hits.filter((hit) => hit.kind === 'wall').length;
    const text = `${id}: from ${startX}, ${startZ} it drives ${lengthOf(way).toFixed(0)} m to the bay`;
    check(isThere && !hits, `${text} in ${time.toFixed(0)} s, ${hits} walls hit`);
  }
}

process.exit(bad ? 1 : 0);
