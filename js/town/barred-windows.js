// The windows behind bars on the ground floor, which people grab when a car is about to hit them, see
// js/people/hanging-on.js. No graphics here: js/scenery/houses/ground-floor.js builds the bars.
//
// A window is { x, z, y, n, u }: the middle of it on the wall, the height of the street in front of
// it, the way out of the wall and the direction along it.

import { groundFloor, listHouses, pointOn } from './house-fronts.js';
import { styleOf } from './house-styles.js';

const BARBERS = new Set(['salone', 'barbiere']);
const IN_FRONT = 0.3; // metres: where the houses measure the height of the street

const hasNoBars = (city, house) =>
  (house.publicKind && !house.hasBars) ||
  styleOf(city, house).isHut ||
  house.own.some(({ kind }) => kind === 'site');

const placesIn = new WeakMap(); // by town: finding them takes a moment, and they never move

function findPlaces(city) {
  return listHouses(city)
    .filter((house) => !hasNoBars(city, house))
    .flatMap((house) => {
      const { n, u } = house.wall;
      return groundFloor(city, house)
        .openings.filter((opening) => opening?.kind === 'window')
        .map(({ c }) => {
          const [x, z] = pointOn(house.wall, c);
          return { x, z, n, u };
        });
    });
}

function listBarredWindows(city) {
  if (!placesIn.has(city.def)) {
    placesIn.set(city.def, findPlaces(city));
  }

  return withHeights(city, placesIn.get(city.def));
}

/** The same as it was before the barbers moved in, for replays of older drives. */
const listWindowsBeforeBarbers = (city) =>
  listWindowsWith(city, ({ isNew, kind }) => !isNew && !BARBERS.has(kind));

/** And before the many new shops of new-shops.js. */
const listWindowsBeforeNewShops = (city) => listWindowsWith(city, ({ isNew }) => !isNew);

function listWindowsWith(city, isThere) {
  const shops = (city.def.shops || []).filter(isThere);
  const before = Object.create(city, { def: { value: { ...city.def, shops } } });
  return withHeights(city, findPlaces(before));
}

const withHeights = (city, places) =>
  places.map((place) => {
    const { n, x, z } = place;
    return { ...place, y: city.ground(x + n[0] * IN_FRONT, z + n[1] * IN_FRONT) };
  });

export { BARBERS, listBarredWindows, listWindowsBeforeBarbers, listWindowsBeforeNewShops };
