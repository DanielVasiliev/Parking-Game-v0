// Where a house is being repaired. scenery/scaffolding.js builds what stands there.

import { nearestWall } from './walls.js';

const DEPTH = 1.3; // how far it stands out from the wall, in metres
const DECK_HEIGHT = 2; // metres from deck to deck

/** They are written down roughly in the town, and moved to the nearest wall here. */
function findScaffolding(town, walls) {
  return (town.sites || []).map((site) => {
    const { wall, along } = nearestWall(walls, site, site.w + 0.8, site.w / 2 + 0.4);
    return {
      ...site,
      x: wall.a[0] + wall.u[0] * along,
      z: wall.a[1] + wall.u[1] * along,
      u: wall.u,
      n: wall.n,
      kind: 'site',
    };
  });
}

export { DECK_HEIGHT, DEPTH, findScaffolding };
