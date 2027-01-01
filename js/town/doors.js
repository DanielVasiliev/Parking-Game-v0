// Where people go in: the doors, gates and shop entrances of the whole town. Nothing may stand in
// front of one.
//
// A door is { kind, half, x, z, n, u }: the middle of the opening on the wall, half its width, the
// way out of it and the direction along the wall. A shop's door also has the "shop".

import { clamp } from '../numbers.js';
import { groundFloor, listHouses, pointOn } from './house-fronts.js';
import { HALF_SIZE } from './obstacles.js';

const CLEAR = 1.25; // metres to keep free in front of a door

// Workshops, the winery and others without a shop window, open over their whole width.
const WORKSHOPS = new Set([
  'officina',
  'gommista',
  'falegname',
  'fabbro',
  'garage',
  'cantina',
  'barbiere',
  'biciclette',
  'calzolaio',
  'tappezziere',
]);

// The ways into the big buildings: metres to the right of the middle, and half the width.
const LANDMARK_DOORS = {
  church: [[0, 1.05]],
  office: [
    [-3.35, 0.98],
    [0, 0.98],
    [3.35, 0.98],
  ],
  bank: [[0, 1.05]],
  theatre: [
    [-4.4, 1.15],
    [0, 1.15],
    [4.4, 1.15],
  ],
  palazzo: [[0, 1.2]],
  station: [
    [-18.5, 0.72],
    [-14.6, 0.72],
    [-10.7, 0.72],
  ],
  convent: [
    [-1, 0.95],
    [6.7, 1.15],
  ],
  mostra: [],
};

const doorsOfHouse = (city, house) =>
  groundFloor(city, house)
    .openings.filter((opening) => opening && opening.kind !== 'window')
    .map(({ c, half, kind }) => {
      const [x, z] = pointOn(house.wall, c);
      return { kind, half, x, z, n: house.wall.n, u: house.wall.u };
    });

function doorsOfShop(city, shop) {
  const wall = city.walls.find(({ a, len, n, u }) => {
    const dx = shop.x - a[0];
    const dz = shop.z - a[1];
    const along = dx * u[0] + dz * u[1];
    return Math.abs(dx * n[0] + dz * n[1]) < 0.5 && along > 0 && along < len;
  });
  if (!wall) {
    return [];
  }

  const { n, u } = wall;
  const isWorkshop = WORKSHOPS.has(shop.kind);
  const right = isWorkshop ? 0 : shop.w / 2 - 0.57; // the door is beside the shop window
  return [
    {
      kind: 'shop',
      half: isWorkshop ? shop.w / 2 - 0.3 : 0.45,
      x: shop.x + n[1] * right,
      z: shop.z - n[0] * right,
      n,
      u,
      shop,
    },
  ];
}

function doorsOfLandmark({ kind, n, x, z }) {
  const u = [n[1], -n[0]];
  return LANDMARK_DOORS[kind].map(([right, half]) => ({
    kind,
    half,
    x: x + u[0] * right,
    z: z + u[1] * right,
    n,
    u,
  }));
}

function listDoors(city, shops = city.def.shops ?? []) {
  const { landmarks = [] } = city.def;
  return [
    ...listHouses(city).flatMap((house) => doorsOfHouse(city, house)),
    ...shops.flatMap((shop) => doorsOfShop(city, shop)),
    ...city.courts.map(({ n, u, x, z }) => ({ kind: 'yard', half: 1.3, x, z, n, u })),
    ...landmarks.flatMap(doorsOfLandmark),
  ];
}

/**
 * Does this box stand in front of the door? hx and hz are half its size, a its heading. "margin"
 * keeps it a little further away.
 */
function blocksDoor(door, { x, z, hx, hz, a = 0 }, margin = 0) {
  const dx = x - door.x;
  const dz = z - door.z;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const reach = ([ux, uz]) =>
    Math.abs(ux * cos + uz * sin) * hx + Math.abs(-ux * sin + uz * cos) * hz;
  const along = Math.abs(dx * door.u[0] + dz * door.u[1]);
  const out = dx * door.n[0] + dz * door.n[1];
  return (
    out > -0.8 && out - reach(door.n) < CLEAR + margin && along < door.half + reach(door.u) + margin
  );
}

// ---------- moving things away from doors

/** What people put down along the walls. */
const LOOSE = new Set([
  'pot',
  'bin',
  'bench',
  'bicycle',
  'scooter',
  'crate',
  'drum',
  'tyres',
  'timber',
  'board',
  'pump',
  'table',
  'chair',
]);

const isNear = (a, b, reach) => Math.abs(a.x - b.x) < reach && Math.abs(a.z - b.z) < reach;

const boxOf = (thing, x = thing.x, z = thing.z) => {
  const [hx, hz] = HALF_SIZE[thing.type];
  return { x, z, hx, hz, a: thing.heading || 0 };
};

function distanceToLine(line, x, z) {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [x1, z1] = line[i - 1];
    const [dx, dz] = [line[i][0] - x1, line[i][1] - z1];
    const lengthSquared = dx ** 2 + dz ** 2 || 1;
    const part = clamp(((x - x1) * dx + (z - z1) * dz) / lengthSquared, 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - x1 - dx * part, z - z1 - dz * part));
  }

  return nearest;
}

function overlap(box, other) {
  const cos = Math.cos(box.a);
  const sin = Math.sin(box.a);
  const dx = box.x - other.x;
  const dz = box.z - other.z;
  const turn = other.a - box.a;
  const c = Math.abs(Math.cos(turn));
  const s = Math.abs(Math.sin(turn));
  return (
    Math.abs(dx * cos + dz * sin) < box.hx + other.hx * c + other.hz * s + 0.04 &&
    Math.abs(dz * cos - dx * sin) < box.hz + other.hx * s + other.hz * c + 0.04
  );
}

// The middle and the corners of a box.
function pointsOf({ x, z, hx, hz, a }) {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, 0],
  ].map(([i, j]) => [x + i * hx * cos - j * hz * sin, z + i * hx * sin + j * hz * cos]);
}

// Says whether "thing" can stand at x, z, on the same wall as the door it is in front of now.
function placeFinder(city, thing, door, doors, driven) {
  const { def, inside } = city;
  const neighbours = [
    ...def.props
      .filter((other) => other !== thing && HALF_SIZE[other.type] && isNear(other, thing, 9))
      .map((other) => boxOf(other)),
    ...def.parked
      .filter((car) => isNear(car, thing, 9))
      .map((car) => ({ x: car.x, z: car.z, hx: 0.8, hz: 2.1, a: car.heading })),
  ];
  const doorsNear = doors.filter((other) => isNear(other, thing, 9));
  const mayHideShop = thing.type === 'crate' || thing.type === 'pot';
  return (x, z) => {
    const box = boxOf(thing, x, z);
    const out = (x - door.x) * door.n[0] + (z - door.z) * door.n[1];
    const hasWallBehind = inside(x - door.n[0] * (out + 0.25), z - door.n[1] * (out + 0.25));
    return (
      hasWallBehind &&
      !pointsOf(box).some((point) => inside(...point)) &&
      !doorsNear.some((other) => blocksDoor(other, box, 0.06)) &&
      !driven.some((line) => distanceToLine(line, x, z) < 1.75) &&
      !neighbours.some((other) => overlap(box, other)) &&
      (mayHideShop ||
        !shopsBeforeNew(def).some((shop) => Math.hypot(shop.x - x, shop.z - z) < shop.w / 2 + 0.3))
    );
  };
}

// The nearest free place to either side along the wall, or null.
function freePlaceAlong(door, thing, isFree) {
  for (let step = 1; step <= 80; step++) {
    for (const along of [step * 0.1, -step * 0.1]) {
      const x = thing.x + door.u[0] * along;
      const z = thing.z + door.u[1] * along;
      if (isFree(x, z)) {
        return { x: +x.toFixed(2), z: +z.toFixed(2) };
      }
    }
  }

  return null;
}

/** Nothing moves for the shops of new-shops.js: they stand where nothing was in the way. */
const shopsBeforeNew = ({ shops = [] }) => shops.filter(({ isNew }) => !isNew);

const cleared = new WeakSet();

/**
 * Whatever people put down in front of a door goes along the wall to the nearest free place, or
 * away if there is none. Changes the town itself, so once is enough.
 */
function clearDoors(city) {
  const { def } = city;
  if (cleared.has(def)) {
    return;
  }

  cleared.add(def);
  const doors = listDoors(city, shopsBeforeNew(def));
  const driven = [...Object.values(def.traffic.lines), def.home, def.delivery];
  for (let i = def.props.length - 1; i >= 0; i--) {
    const thing = def.props[i];
    if (!LOOSE.has(thing.type)) {
      continue;
    }

    const box = boxOf(thing);
    const door = doors.find((other) => isNear(other, thing, 6) && blocksDoor(other, box));
    if (!door) {
      continue;
    }

    const place = freePlaceAlong(door, thing, placeFinder(city, thing, door, doors, driven));
    if (place) {
      Object.assign(thing, place);
    } else {
      def.props.splice(i, 1);
    }
  }
}

export { LOOSE, blocksDoor, clearDoors, distanceToLine, listDoors };
