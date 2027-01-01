// node test/doors.js : can people get in everywhere? Nothing may stand in front of a door, a gate,
// a shop entrance or a yard, in any weather.

import { WEATHER } from '../js/driving/cars.js';
import { makeCity, SCENARIOS } from '../js/town/city.js';
import {
  BARBERS,
  listBarredWindows,
  listWindowsBeforeBarbers,
  listWindowsBeforeNewShops,
} from '../js/town/barred-windows.js';
import { newShops } from '../js/town/new-shops.js';
import { blocksDoor, listDoors, LOOSE } from '../js/town/doors.js';
import { groundFloor, listHouses } from '../js/town/house-fronts.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) {
    bad++;
  }

  console.log((ok ? 'ok   ' : 'FAIL ') + text);
};

const say = (o, d) => `${o.kind} at ${o.x.toFixed(1)}, ${o.z.toFixed(1)} before a ${d.kind}`;
const all = {};
for (const w of Object.keys(WEATHER)) {
  const city = makeCity(SCENARIOS[0].city, WEATHER[w]);
  const doors = listDoors(city);
  const list = city.obstacles.filter((o) => !['wall', 'scaffold'].includes(o.kind));
  all[w] = JSON.stringify(doors.map((d) => [d.kind, d.x, d.z])); // people walk in under a scaffold
  const wrong = list.flatMap((o) => doors.filter((d) => blocksDoor(d, o)).map((d) => say(o, d)));
  check(
    !wrong.length,
    `${w}: ${doors.length} doors, ${list.length} things in the street, ${wrong.length} in the way ${wrong.slice(0, 6).join('; ')}`,
  );
}

check(new Set(Object.values(all)).size === 1, 'the doors are the same in every weather');
{
  // what was moved still stands clear of houses and of the other things
  const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
  const loose = city.obstacles.filter(
    (o) => LOOSE.has(o.kind) && o.kind !== 'table' && o.kind !== 'chair',
  );
  const sunk = loose.filter((o) => city.inside(o.x, o.z));
  check(
    !sunk.length,
    `${loose.length} loose things, none inside a wall ${sunk.map((o) => o.kind).join(' ')}`,
  );
  const houses = listHouses(city);
  const none = houses.filter((h) => {
    const { openings } = groundFloor(city, h);
    return h.to - h.from > 4 && !h.own.length && !openings.some((q) => q && q.kind !== 'window');
  });
  check(
    none.length < houses.length * 0.02,
    `${houses.length} houses, ${none.length} without a way in`,
  );
}

{
  // shops that took over a house: their door is exactly where the house had its own
  const later = SCENARIOS[0].city.shops.filter((shop) => shop.houseDoor);
  const doors = listDoors(makeCity(SCENARIOS[0].city, WEATHER.clear));
  const fits = ({ houseDoor: [x, z], kind }) =>
    doors.some((d) => d.shop?.kind === kind && Math.hypot(d.x - x, d.z - z) < 0.05);
  check(
    later.length === 3 && later.every(fits),
    `${later.map((shop) => shop.kind).join(', ')} use the doors of their houses`,
  );
  // and those that only took windows left the house door beside them alone
  const beside = SCENARIOS[0].city.shops.filter(
    (shop) => shop.isLater && !shop.houseDoor && !shop.isNew,
  );
  const hasHouseDoor = ({ w, x, z }) =>
    doors.some((d) => d.kind === 'door' && Math.hypot(d.x - x, d.z - z) < w / 2 + 3.2);
  check(
    beside.length === 6 && beside.every(hasHouseDoor),
    `${beside.map((shop) => shop.kind).join(', ')} beside a house door that is still there`,
  );
}

{
  // the barbers came later: replays of older drives need the same house doors and, for those, all
  // windows that people could hold on to
  const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
  const older = city.def.shops.filter(({ isNew }) => !isNew);
  const shops = older.filter(({ kind }) => !BARBERS.has(kind));
  const before = Object.create(city, { def: { value: { ...city.def, shops } } });
  const withBarbers = Object.create(city, { def: { value: { ...city.def, shops: older } } });
  const houseDoors = (town) =>
    JSON.stringify(
      listDoors(town)
        .filter(({ shop }) => !shop)
        .map(({ kind, x, z }) => [kind, x, z]),
    );
  check(
    older.length - shops.length === 4 && houseDoors(withBarbers) === houseDoors(before),
    'four barbers moved in, and every house door is where it was',
  );
  const [now, then] = [listBarredWindows(city), listWindowsBeforeBarbers(city)];
  const isAmong = (list, { x, z }) => list.some((other) => other.x === x && other.z === z);
  check(
    now.length < then.length && now.every((window) => isAmong(then, window)),
    `${then.length - now.length} windows with bars made room, and older drives still have them`,
  );
}

{
  // the many small shops of tools/shops.js: each found a wall, and took no door from anybody
  const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
  const shops = city.def.shops.filter(({ isNew }) => !isNew);
  const before = Object.create(city, { def: { value: { ...city.def, shops } } });
  const doorsOf = (town) =>
    JSON.stringify(
      listDoors(town)
        .filter(({ kind }) => kind === 'door')
        .map(({ x, z }) => [x, z]),
    );
  check(doorsOf(city) === doorsOf(before), 'every house kept its door when the new shops moved in');
  const housesWith = listHouses(city).flatMap(({ own }) => own.filter(({ isNew }) => isNew));
  check(
    newShops.length === 192 && housesWith.length === newShops.length,
    `${newShops.length} new shops, each in a house of its own`,
  );
  const apart = ({ kind, x, z }) =>
    Math.min(
      ...city.def.shops
        .filter((shop) => shop.kind === kind && Math.hypot(shop.x - x, shop.z - z) > 0.01)
        .map((shop) => Math.hypot(shop.x - x, shop.z - z)),
    );
  const close = newShops.filter((shop) => apart(shop) < 20);
  check(!close.length, `no two of a trade stand side by side ${close.map(({ kind }) => kind)}`);
  const [now, then] = [listBarredWindows(city), listWindowsBeforeNewShops(city)];
  check(
    now.length > 200 && now.length < then.length,
    `${now.length} of ${then.length} windows with bars are left`,
  );
}

{
  // public buildings that took over a house: people still go in where the house had its door
  const city = makeCity(SCENARIOS[0].city, WEATHER.clear);
  const doors = listDoors(city);
  const houses = listHouses(city).filter((house) => house.publicKind);
  const fits = Object.entries({
    police: [165.4, 194.53],
    fire: [318.88, 161.63],
    clinic: [251.56, 69.16],
    middleSchool: [261.34, 167.67],
    nursery: [19.29, 170.58],
    kindergarten: [224.62, 53.23],
  }).every(
    ([kind, [x, z]]) =>
      houses.some(
        (h) => h.publicKind === kind && !h.own.length && h.to - h.from > h.wall.len - 0.2,
      ) && doors.some((d) => Math.hypot(d.x - x, d.z - z) < 0.05),
  );
  check(
    houses.length === 9 && fits,
    'police, fire station, clinic, middle school and daycares use the doors of their houses',
  );

  const school = houses.filter((house) => house.publicKind === 'school');
  const [first, , last] = school;
  check(
    school.length === 3 &&
      last.to - first.from > first.wall.len - 0.2 &&
      school.every(({ own }) => !own.length),
    'the elementary school has three houses, from one end of their wall to the other',
  );

  const buildings = city.def.publicBuildings.filter(({ hasBars }) => !hasBars);
  const before = Object.create(city, {
    def: { value: { ...city.def, publicBuildings: buildings } },
  });
  const placesOf = (list) => list.map(({ x, z }) => [x, z]).join(' ');
  check(
    placesOf(doors) === placesOf(listDoors(before)) &&
      placesOf(listBarredWindows(city)) === placesOf(listBarredWindows(before)),
    'schools and daycares left every door and barred window as it was, so older drives still fit',
  );
}

if (bad) {
  console.log(bad + ' problems');
  process.exit(1);
}

console.log('all fine');
