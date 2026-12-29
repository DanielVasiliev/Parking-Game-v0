// Courtyards: where they are, and how large. A carriage passage leads through a house into a yard
// behind it that is open to the sky. scenery/houses/courtyard.js builds them. All in metres.

import { nearestWall } from './walls.js';

const HALF_PASSAGE = 1.3; // half the width of the passage
const ARCH_START = 2.25; // how high the straight sides of its opening are
const ARCH_RISE = 0.8;
const PASSAGE_HEIGHT = ARCH_START + ARCH_RISE;
const PASSAGE_LENGTH = 5;
const HALF_YARD = 4; // half the width of the yard
const YARD_END = 13; // from the street

/** Is this place in one of the yards? (The light has to know where the sky is open.) */
function isInCourtyard(city, x, z) {
  return (city.courts || []).some((court) => {
    const dx = x - court.x;
    const dz = z - court.z;
    const sideways = Math.abs(dx * court.u[0] + dz * court.u[1]);
    const inwards = -(dx * court.n[0] + dz * court.n[1]);
    return sideways < HALF_YARD - 0.2 && inwards > PASSAGE_LENGTH + 0.2 && inwards < YARD_END - 0.2;
  });
}

/** They are written down roughly in the town, and moved to the nearest front here. */
function findCourtyards(town, walls) {
  return (town.courts || []).map((court) => {
    const { wall, along } = nearestWall(walls, court, 4.4, 2);
    return {
      ...court,
      x: wall.a[0] + wall.u[0] * along,
      z: wall.a[1] + wall.u[1] * along,
      u: wall.u,
      n: wall.n,
      w: HALF_PASSAGE * 2 + 0.7,
      kind: 'court',
    };
  });
}

export {
  ARCH_RISE,
  ARCH_START,
  HALF_PASSAGE,
  HALF_YARD,
  PASSAGE_HEIGHT,
  PASSAGE_LENGTH,
  YARD_END,
  findCourtyards,
  isInCourtyard,
};
