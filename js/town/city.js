// The town a drive takes place in. The town itself is written down in town.js; "makeCity" works out
// from it what the driving, the traffic, the people and the pictures need to know. No graphics here.

import { dice } from '../numbers.js';
import { findCourtyards } from './courtyards.js';
import { layGround } from './ground.js';
import { clearDoors } from './doors.js';
import { mapHouses } from './house-map.js';
import { listObstacles } from './obstacles.js';
import { PlaceGrid } from './place-grid.js';
import { findScaffolding } from './scaffolding.js';
import { Town } from './town.js';
import { waves } from './unevenness.js';
import { findWalls } from './walls.js';

/**
 * "def" is the town as it is written down, "weather" one of WEATHER in js/driving/cars.js.
 *
 * The result: "inside" says whether a house stands at a place, "walls" and "obstacles" are what
 * can be seen and hit (see walls.js and obstacles.js), "courts" the courtyards and "sites" the
 * scaffolding. The heights and materials of the ground are explained in ground.js.
 */
function makeCity(def, weather) {
  const grid = new PlaceGrid(def.bounds);
  const inside = mapHouses(def.blocks, grid);
  const walls = findWalls(def.blocks, def.bounds, inside);
  const courts = findCourtyards(def, walls);
  const sites = findScaffolding(def, walls);
  clearDoors({ def, walls, courts, sites, inside });
  return {
    def,
    weather: weather.name,
    inside,
    ...layGround(def, weather, grid),
    walls,
    courts,
    sites,
    obstacles: listObstacles(def, walls, sites),
    deliveries: [], // trucks beside shops, see deliveries.js
    services: [], // hydrants, mailboxes and phone booths, see street-services.js
    random: dice,
    noise: waves,
  };
}

const SCENARIOS = [
  {
    id: 'home',
    title: 'Home from work',
    brief:
      'Wait for green, follow the line up the winding alley and past the church, and park by the wall on the small square at home.',
    cars: ['city65'],
    car: 'city65',
    weather: 'clear',
    time: 'sunset',
    city: Town,
    start: { x: 129.55, z: 185.2, heading: 0 },
    stopLine: 182.2,
    bay: Town.bay,
    isOnOfficersRound: true, // the parking officer comes to this bay
    path: Town.home,
    par: 60,
    limit: 300, // seconds: not parked by then is lost
  },
  {
    id: 'delivery',
    title: 'Morning round',
    brief:
      'Wait for green, follow the line along the main street and round by the wine shop to the market, and pull in at the kerb in front of the grocer.',
    cars: ['truck64'],
    car: 'truck64',
    weather: 'clear',
    time: 'sunrise',
    city: Town,
    start: { x: 129.55, z: 185.2, heading: 0 },
    stopLine: 182.2,
    bay: Town.shop,
    path: Town.delivery,
    par: 60,
    limit: 300, // seconds: not parked by then is lost
  },
];

export { makeCity, SCENARIOS };
