// The buildings that are there once and give a place its face. They stand in a gap between the
// ordinary houses ("landmarks" in the town's data) and use the same materials.

import { buildBank } from './bank.js';
import { buildChurch } from './church.js';
import { buildConvent } from './convent.js';
import { Masonry } from './masonry.js';
import { buildPalazzo } from './palazzo.js';
import { buildStateOffice } from './state-office.js';
import { buildStation } from './station-building.js';
import { buildTheatre } from './theatre.js';
import { buildWallFountain } from './wall-fountain.js';

const BUILDERS = {
  bank: buildBank,
  church: buildChurch,
  convent: buildConvent,
  mostra: buildWallFountain,
  office: buildStateOffice,
  palazzo: buildPalazzo,
  station: buildStation,
  theatre: buildTheatre,
};

/**
 * Builds one of them as a group. "options" is { city, isDark, isSnowy, lights, materials }; its
 * lamps are added to "lights".
 */
function makeLandmark(options, place) {
  const house = new Masonry(options, place);
  BUILDERS[place.kind](house);
  return house.finish();
}

export { makeLandmark };
