// Builds all houses along the streets. One piece of town is finished before the next is begun, so
// that the long lists behind it can go.

import { listDoors } from '../../town/doors.js';
import { buildPublicBuilding } from '../public-buildings/public-building.js';
import { Skin } from '../skin.js';
import { addClimbingPlant } from './climbing-plant.js';
import { addCourtyard } from './courtyard.js';
import { addRoofAndEaves } from './eaves.js';
import { addGroundFloor } from './ground-floor.js';
import { House } from './house.js';
import { addSignsOfPoverty } from './poverty.js';
import { planRoofs } from './roof-plan.js';
import { addLantern } from './street-lantern.js';
import { addUpperFloors } from './upper-windows.js';
import { addWallClutter } from './wall-clutter.js';
import { addCorners, addOwnOpenings, addPlinth, addRepairs, addWall } from './wall-surface.js';

const PIECE = 36; // metres; houses in the same piece of town share their meshes
const MATERIALS = ['wall', 'roof', 'trim', 'pane', 'glow'];
const HAS_NO_SHADOW = ['pane', 'glow'];

/**
 * Builds the houses of js/town/house-fronts.js. Gives back meshes, and between them how far it has
 * come, from 0 to 1.
 *
 * "town" is { city, isDark, plants, … } and these lists, which the houses fill: "lights", "shops",
 * "doors" that can open, "washing" lines (null in rain and snow) and "windowPlaces" where somebody
 * can appear. "materials" has one for each of MATERIALS.
 */
function* buildHouses(town, houses, materials) {
  planRoofs(town.city, houses);
  const surroundings = { ...town, doorsInTown: listDoors(town.city) };
  let done = 0;
  for (const neighbours of piecesOfTown(houses)) {
    const skins = Object.fromEntries(MATERIALS.map((material) => [material, new Skin()]));
    for (const plot of neighbours) {
      const house = new House(surroundings, plot, skins);
      if (town.city.def.trainingGround?.isFence(plot.wall)) {
        addLanternOnly(house);
      } else if (plot.publicKind) {
        yield* buildPublicBuilding(house);
      } else {
        buildHouse(house);
      }

      done++;
      if (done % 4 === 0) {
        yield done / houses.length;
      }
    }

    yield* meshesOf(skins, materials);
  }
}

function piecesOfTown(houses) {
  const pieces = new Map();
  for (const house of houses) {
    const { from, to, wall } = house;
    const along = (from + to) / 2;
    const id = [0, 1].map((i) => Math.floor((wall.a[i] + wall.u[i] * along) / PIECE)).join();
    if (!pieces.has(id)) {
      pieces.set(id, []);
    }

    pieces.get(id).push(house);
  }

  return pieces.values();
}

/** The order matters: the wall needs all openings, and the dice go from one part to the next. */
function buildHouse(house) {
  addOwnOpenings(house);
  addUpperFloors(house);
  addGroundFloor(house);
  house.chances.startPart(300);
  if (house.isSite) {
    addRepairs(house);
  }

  for (const courtyard of house.courtyards) {
    addCourtyard(house, courtyard);
  }

  addWall(house);
  if (!house.isHut) {
    addPlinth(house);
  }

  addCorners(house);
  addRoofAndEaves(house);
  addWallClutter(house);
  addSignsOfPoverty(house);
  addClimbingPlant(house);
  if (house.plot.hasLamp) {
    addLantern(house);
  }
}

/** The training ground took the place of this house: only the lantern still stands. */
function addLanternOnly(house) {
  if (house.plot.hasLamp) {
    addLantern(house);
  }
}

const meshesOf = (skins, materials) =>
  MATERIALS.filter((material) => skins[material].triangles.length).map((material) =>
    skins[material].mesh(materials[material], !HAS_NO_SHADOW.includes(material)),
  );

export { buildHouses };
