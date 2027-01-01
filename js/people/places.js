// The places in town where people have something to do. Each is { type, x, z, face, ... }:
//
//   shop       "kind" is what it sells, "spots" where customers stand inside
//   window     the shop window next to it
//   home       a house door, "door" is its entry in the list of doors
//   church     its door, open by day
//   seat, bench, fountain
//   ticket     beside a parked car that will get one, and beat, where the officer stands
//              ("stop" is the officer's first or second stop, "post" the spot to wait at)
//
//   letterbox  a door or mailbox where a postman brings the mail, see mail-rounds.js
//
//   tramstop   where somebody waits for the tram, and tram, its door, see travellers.js
//   car        the driver's door of a car that comes and goes, see visitor.js
//
//   n          the way the wall looks, for places with a door; "floor" is the height inside,
//              "open" how far the door is open, and "wanted" says that somebody is at it
//   steps      in front of a big building: { deep, rise } in metres
//   obstacle   the chair, bench or car that belongs to it: no use when that is gone
//   isShut     a shop at night, see errands.js
//   user       who is there or on the way there
//   local      a place of the poor quarter in the south, only for the people who live there

const SHOPS_FOR_LOCALS = new Set(['spaccio', 'friggitoria', 'osteria']);

const CHURCH_STEPS = 0.45; // metres that they rise, see church.js

/** The heading of somebody who looks at a wall that looks towards n. */
const facingWall = ([outX, outZ]) => Math.atan2(-outX, outZ);

function makePlaces(city, walkingMap) {
  const { def } = city;
  return [
    ...(def.shops || []).flatMap((shop) => shopPlaces(city, shop)),
    ...def.props.flatMap((prop) => propPlaces(city, prop)),
    ...homePlaces(city, walkingMap),
    ...(def.landmarks || []).flatMap((landmark) => churchPlace(city, landmark)),
    ...(def.officer ? officerPlaces(city, def.officer) : []),
  ];
}

// ---------- shops

/** The wall that a shop is in, and how far along it: { wall, along }. */
function wallOf(city, shop) {
  for (const wall of city.walls) {
    const apartX = shop.x - wall.a[0];
    const apartZ = shop.z - wall.a[1];
    const off = Math.abs(apartX * wall.n[0] + apartZ * wall.n[1]);
    const along = apartX * wall.u[0] + apartZ * wall.u[1];
    if (off < 0.5 && along > 0 && along < wall.len) {
      return { wall, along };
    }
  }

  return null;
}

function shopPlaces(city, shop) {
  if (shop.isLater) {
    return []; // people only use the house doors there, see laterShops in street-plan.js
  }

  const found = wallOf(city, shop);
  if (!found) {
    return [];
  }

  const { along, wall } = found;
  const { n } = wall;
  const [outX, outZ] = n;
  const rightX = outZ; // of somebody who stands in the street and looks at the shop, minus is left
  const rightZ = -outX;
  const x = wall.a[0] + wall.u[0] * along;
  const z = wall.a[1] + wall.u[1] * along;
  const toDoor = shop.w / 2 - 0.57;
  const groundAt = (side) =>
    city.ground(
      x + (side * rightX * shop.w) / 2 + outX * 0.3,
      z + (side * rightZ * shop.w) / 2 + outZ * 0.3,
    );
  const local = SHOPS_FOR_LOCALS.has(shop.kind);
  const spotInside = ([side, depth]) => ({
    x: x - rightX * side * shop.w - outX * depth,
    z: z - rightZ * side * shop.w - outZ * depth,
  });
  return [
    {
      type: 'shop',
      kind: shop.kind,
      x: x + rightX * toDoor,
      z: z + rightZ * toDoor,
      n,
      face: facingWall(n),
      floor: Math.max(groundAt(-1), groundAt(1)) + 0.05,
      w: 0.9,
      shop,
      spots: [spotInside([-0.1, 1.15]), spotInside([0.28, 1.05])],
      open: 0,
      local,
    },
    {
      type: 'window',
      x: x - rightX * 0.75 + outX * 0.72,
      z: z - rightZ * 0.75 + outZ * 0.72,
      face: facingWall(n),
      local,
    },
  ];
}

// ---------- chairs, benches, fountains

function propPlaces(city, prop) {
  const { x, z, heading, local, type } = prop;
  const obstacle = city.obstacles.find((other) => other.prop === prop);
  if (type === 'chair') {
    return isTaken(city, prop) ? [] : [{ type: 'seat', local, x, z, face: heading, obstacle }];
  }

  if (type === 'bench') {
    return [-0.36, 0.36].map((side) => ({
      type: 'bench',
      x: x + Math.cos(heading) * side,
      z: z + Math.sin(heading) * side,
      face: heading,
      obstacle,
    }));
  }

  if (type === 'fountain') {
    return [0.6, 2.4, 4.3].map((angle) => ({
      type: 'fountain',
      x: x + Math.sin(angle) * 1.72,
      z: z - Math.cos(angle) * 1.72,
      face: angle + Math.PI,
    }));
  }

  return [];
}

/** Whether somebody sits on a chair all day. */
function isTaken(city, chair) {
  const { locals = [], people } = city.def.traffic;
  return [...people, ...locals].some(
    (person) => person.pose === 'sit' && Math.hypot(person.x - chair.x, person.z - chair.z) < 0.2,
  );
}

// ---------- house doors

function homePlaces(city, walkingMap) {
  const isWithinTown = (door) => !city.def.beyond?.(door.x, door.z);
  const canBeReached = ({ x, z, n }) => walkingMap.nearestSpot(x + n[0] * 0.8, z + n[1] * 0.8, 0.8);
  return (city.doors || [])
    .filter((door) => isWithinTown(door) && canBeReached(door))
    .map((door) => {
      const { n, x, y, z } = door;
      return { type: 'home', x, z, n, face: facingWall(n), floor: y, door, open: 0 };
    });
}

// ---------- the church

/** Many can go there at the same time. */
function churchPlace(city, { kind, n, step, x, z }) {
  if (kind !== 'church') {
    return [];
  }

  const steps = { deep: step, rise: CHURCH_STEPS };
  const toStreet = step + 0.4; // as in masonry.js
  const floor = city.ground(x + n[0] * toStreet, z + n[1] * toStreet) + CHURCH_STEPS;
  return [{ type: 'church', x, z, n, face: facingWall(n), floor, steps, isForMany: true }];
}

// ---------- the parking officer

function officerPlaces(city, officer) {
  return officer.stops.flatMap(({ beat, cars, post }, stop) => [
    ...cars.flatMap((spot) => ticketPlace(city, spot, stop)),
    ...(beat || [post]).map(([x, z, face]) => ({ type: 'beat', stop, post: !!post, x, z, face })),
  ]);
}

/** Beside the bonnet of the car that is parked at a spot. */
function ticketPlace(city, [carX, carZ], stop) {
  const car = city.obstacles.find(
    (obstacle) => obstacle.parked && Math.hypot(obstacle.x - carX, obstacle.z - carZ) < 0.3,
  );
  if (!car) {
    return [];
  }

  const sin = Math.sin(car.a);
  const cos = Math.cos(car.a);
  const x = car.x + sin * 0.62 - cos * (car.hx + 0.42);
  const z = car.z - cos * 0.62 - sin * (car.hx + 0.42);
  const lookX = car.x + sin * 0.2;
  const lookZ = car.z - cos * 0.2;
  return [{ type: 'ticket', stop, x, z, face: Math.atan2(lookX - x, z - lookZ), obstacle: car }];
}

export { makePlaces };
