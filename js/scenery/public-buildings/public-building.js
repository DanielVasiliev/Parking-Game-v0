// The police, the fire station, the clinic, two schools and two daycares. Each has taken over a house
// or several side by side: the walls, the roof and the front doors are where they were, and everything else on the front is its own. See "publicBuildings" in
// js/town/street-plan.js.

import { addRoofAndEaves } from '../houses/eaves.js';
import { addHouseDoor } from '../houses/house-door.js';
import { addCorners, addWall } from '../houses/wall-surface.js';
import { buildClinic } from './clinic.js';
import { buildFireStation } from './fire-station.js';
import { buildPoliceStation } from './police-station.js';
import { PublicFront } from './public-front.js';
import { buildKindergarten, buildNursery } from './daycares.js';
import { buildMiddleSchool, buildSchool } from './schools.js';

const BUILDERS = {
  clinic: buildClinic,
  fire: buildFireStation,
  kindergarten: buildKindergarten,
  middleSchool: buildMiddleSchool,
  nursery: buildNursery,
  police: buildPoliceStation,
  school: buildSchool,
};

/** Adds the building to the skins of its house, and gives back its signs as meshes. */
function buildPublicBuilding(house) {
  house.style = { ...house.style, mouldedEaves: 1 };
  const doors = house.groundFloorPlan.openings.filter((opening) => opening?.kind === 'door');
  const front = new PublicFront(house, doors[0]);
  doors.forEach((door) => addHouseDoor(house, door)); // first, so they begin house.openings
  BUILDERS[house.plot.publicKind](front);
  addWall(house);
  addCorners(house);
  addRoofAndEaves(house);
  return front.pictures;
}

export { buildPublicBuilding };
