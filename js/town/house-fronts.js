// Which houses stand along every street, and what their ground floors have: doors, gates and
// windows. No graphics here, so that the tests can look at it too. js/scenery/houses builds the
// houses.
//
// A house is { wall, from, to, own, hasLamp, like }: it stands on this wall of walls.js between two
// places along it, in metres. "own" are the shops, courtyards and scaffolding that belong to it.
// "like" is the house that a bare bit of wall, or another part of a public building, belongs to. "publicKind" says that it is one of the
// "publicBuildings" of the town, "publicPart" which of its houses, and "hasBars" that its windows at
// the street are still barred.

import { dice } from '../numbers.js';
import { styleOf } from './house-styles.js';

/** A wall narrower than a door with its stone frame has no openings at all. */
const NARROW = 1.75;
const LAMP_SPACING = 13; // metres of house fronts between two lanterns
const SAME_PLACE = 0.02; // metres

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A place along a wall as [x, z]. */
const pointOn = (wall, along) => [wall.a[0] + wall.u[0] * along, wall.a[1] + wall.u[1] * along];

/** The number that all dice of a house start with. */
const seedOf = ({ wall, from }) =>
  (Math.abs(
    Math.round(wall.a[0] * 131 + wall.a[1] * 977 + from * 57 + wall.n[0] * 31 + wall.n[1] * 17),
  ) %
    99991) +
  7;

// Does this wall belong to the front of a big building, such as the church?
function isFrontOf(landmark, wall) {
  const [nx, nz] = landmark.n;
  const isThere = ([x, z]) =>
    Math.abs((x - landmark.x) * nz - (z - landmark.z) * nx) < landmark.w / 2 + 0.3 &&
    Math.abs((x - landmark.x) * nx + (z - landmark.z) * nz) < landmark.step + 0.4;
  return isThere(wall.a) && isThere(wall.b);
}

// The shops, courtyards and scaffolding on a wall from left to right: also "s", how far along the
// wall they are, and their ends "a" and "b".
function thingsOnWall(city, wall) {
  return [...(city.def.shops || []), ...city.courts, ...city.sites]
    .map((thing) => {
      const dx = thing.x - wall.a[0];
      const dz = thing.z - wall.a[1];
      const s = dx * wall.u[0] + dz * wall.u[1];
      const off = Math.abs(dx * wall.n[0] + dz * wall.n[1]);
      return { ...thing, s, off, a: s - thing.w / 2, b: s + thing.w / 2 };
    })
    .filter(({ off, s, w }) => off < 0.5 && s > w / 2 && s < wall.len - w / 2)
    .sort((one, other) => one.s - other.s);
}

// Cuts one wall into houses. "lamp" remembers how many metres ago the last lantern was.
function cutIntoHouses(city, wall, isShacks, chance, lamp) {
  const houses = [];
  const things = thingsOnWall(city, wall);
  const end = wall.len - 0.05;
  const leastRest = isShacks ? 2.6 : 3.6; // less than this isn't worth a house of its own
  let from = 0.05;
  while (end - from > 0.4) {
    let width = isShacks ? 3.3 + chance() * chance() * 6 : 4.6 + chance() * 3.4;
    for (const thing of things) {
      const isCut = thing.a - 0.35 < from + width && thing.b + 0.35 > from + width;
      if (isCut && !thing.isNew) {
        width = thing.b + 0.4 - from; // no shop is cut in two; new ones fit the houses as they are
      }
    }

    if (end - from - width < leastRest) {
      width = end - from;
    }

    const to = from + width;
    const own = things.filter(({ s }) => s > from && s < to);
    const hasLamp = lamp.metresAgo + width > LAMP_SPACING && width > 3;
    houses.push({ wall, from, to, own, hasLamp });
    lamp.metresAgo = hasLamp ? 0 : lamp.metresAgo + width;
    from = to;
  }

  return houses;
}

// A bare bit of wall that closes a corner. It belongs to the house before it, if they touch.
function cornerPiece(wall, before) {
  const piece = { wall, from: 0.05, to: wall.len - 0.05, own: [], hasLamp: false };
  if (before && distance(before.wall.b, wall.a) < SAME_PLACE) {
    piece.like = before;
  }

  return piece;
}

/** All houses that face a street. */
function listHouses(city) {
  const { def } = city;
  const houses = [];
  const lamp = { metresAgo: 9 };
  let streetDice = dice(def.rows.start);
  for (const wall of city.walls) {
    if ((def.landmarks || []).some((landmark) => isFrontOf(landmark, wall))) {
      continue;
    }

    if (wall.nook || wall.len <= 0.5) {
      if (wall.len > 0.11) {
        houses.push(cornerPiece(wall, houses.at(-1)));
      }

      continue;
    }

    for (const [x, z, seed, metresAgo] of def.rows.again) {
      if (distance(wall.a, [x, z]) < SAME_PLACE) {
        streetDice = dice(seed);
        lamp.metresAgo = metresAgo;
      }
    }

    const isShacks = def.district?.(...pointOn(wall, wall.len / 2)) === 'shack';
    houses.push(
      ...cutIntoHouses(city, wall, isShacks, isShacks ? shackDice(wall) : streetDice, lamp),
    );
  }

  markPublicBuildings(def.publicBuildings || [], houses);
  return houses;
}

function markPublicBuildings(buildings, houses) {
  for (const { hasBars, houses: places, kind, x, z } of buildings) {
    const parts = (places || [[x, z]]).map((place) => houseAt(houses, place));
    const head = parts[1] || parts[0];
    parts.forEach((house, i) => {
      house.publicKind = kind;
      house.publicPart = i;
      house.hasBars = hasBars;
      if (house !== head) {
        house.like = head;
      }
    });
  }
}

/** The house with this place on its wall. */
const houseAt = (houses, [x, z]) =>
  houses.find(({ from, to, wall: { a, n, u } }) => {
    const along = (x - a[0]) * u[0] + (z - a[1]) * u[1];
    const off = (x - a[0]) * n[0] + (z - a[1]) * n[1];
    return Math.abs(off) < 0.5 && along > from && along < to;
  });

// The first throws of similar seeds are alike.
function skipThree(chance) {
  chance();
  chance();
  chance();
  return chance;
}

const shackDice = (wall) => skipThree(dice(seedOf({ wall, from: 0 }) * 29 + 11));

/**
 * The ground floor of one house, divided into columns of equal width. "openings" has one entry
 * for each: { c, kind, arch, half } with its middle along the wall, door, gate or window, whether
 * it is round at the top, and half its width. It is null where a shop or a yard is.
 */
function groundFloor(city, house) {
  const { wall, from, to, own } = house;
  const chance = dice(seedOf(house) * 17 + 5);
  const width = to - from;
  const { isHut, gates } = styleOf(city, house);
  skipThree(chance);
  if (width < (isHut ? 2.2 : NARROW)) {
    return { columns: 1, step: width, openings: [null] }; // a bit of wall
  }

  const columns = Math.max(1, Math.floor(width / (2.25 + chance() * 0.35)));
  const step = width / columns;
  const openings = [];
  let hasDoor = false;
  for (let i = 0; i < columns; i++) {
    const c = from + step * (i + 0.5);
    const luck = chance();
    const arch = chance() < 0.62 && !isHut;
    const isTaken = own.some(
      (thing) => thing.kind !== 'site' && c + 1.05 > thing.a && c - 1.05 < thing.b,
    );
    if (isTaken) {
      openings.push(null);
      continue;
    }

    const isBlocked = (city.def.walled || []).some(
      (place) => distance(place, pointOn(wall, c)) < 1.3,
    );
    const isDoor = !isBlocked && (!hasDoor || luck < 0.22);
    const isGate = !isBlocked && !isDoor && luck < 0.22 + gates && width > 5 && step > 2.2;
    if (isDoor) {
      openings.push({ c, kind: 'door', arch, half: arch ? 0.62 : 0.56 });
      hasDoor = true;
    } else if (isGate) {
      openings.push({ c, kind: 'gate', arch, half: 0.95 });
    } else {
      openings.push({ c, kind: 'window', arch, half: arch ? 0.62 : 0.56 });
    }
  }

  return { columns, step, openings };
}

export { NARROW, groundFloor, listHouses, pointOn, seedOf };
