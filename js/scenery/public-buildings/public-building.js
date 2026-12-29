// The police, the fire station and the clinic. Each has taken over a house: its wall, its roof and its
// front door are where they were, and everything else on the front is its own. See "publicBuildings" in
// js/town/street-plan.js.

import { addRoofAndEaves } from '../houses/eaves.js';
import { addHouseDoor } from '../houses/house-door.js';
import { addCorners, addWall } from '../houses/wall-surface.js';
import { buildClinic } from './clinic.js';
import { buildFireStation } from './fire-station.js';
import { buildPoliceStation } from './police-station.js';
import { PublicFront } from './public-front.js';

const BUILDERS = { clinic: buildClinic, fire: buildFireStation, police: buildPoliceStation };

/** Adds the building to the skins of its house, and gives back its signs as meshes. */
function buildPublicBuilding(house) {
  house.style = { ...house.style, mouldedEaves: 1 };
  const door = house.groundFloorPlan.openings.find((opening) => opening?.kind === 'door');
  const front = new PublicFront(house, door);
  addHouseDoor(house, door);
  BUILDERS[house.plot.publicKind](front);
  addWall(house);
  addCorners(house);
  addRoofAndEaves(house);
  return front.pictures;
}

export { buildPublicBuilding };
