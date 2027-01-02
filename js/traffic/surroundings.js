// What drivers see around them: everything near is a set of circles, which are quick to check.
// Each circle is { x, z, radius, who, soon }; "who" is the obstacle, person or car it belongs to,
// and "soon" says that it is only expected there.

const isVehicle = (obstacle) => ['car', 'scooter', 'bike'].includes(obstacle.kind);

const PARTS = [-1, -0.5, 0, 0.5, 1]; // where the circles of a vehicle are, from end to end
const MANY_PARTS = Array.from({ length: 11 }, (_, i) => i / 5 - 1); // without gaps between them

/** How far along its length the circles of a vehicle reach from its middle. */
const circlesReach = (halfWidth, halfLength) => halfLength - halfWidth * 0.9;

/**
 * Everything that stands or moves near a spot.
 *   self     the obstacle that looks, which is left out
 *   player   the player's car, or nothing; in a match the other player's is added to it
 *   props    also chairs, pots and so on
 *   planner  a rider: adds where moving things will be soon, except those on its own line
 */
function circlesNear(traffic, [middleX, middleZ], reach, { self, player, props, planner }) {
  const found = [];
  const isNear = (x, z) => Math.abs(x - middleX) < reach + 4 && Math.abs(z - middleZ) < reach + 4;
  const addVehicle = (x, z, heading, halfWidth, halfLength, who, soon) => {
    const far = Math.max(0, circlesReach(halfWidth, halfLength));
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    for (const part of far ? (who.isLong ? MANY_PARTS : PARTS) : [0]) {
      const along = far * part;
      found.push({ x: x + sin * along, z: z - cos * along, radius: halfWidth, who, soon });
    }
  };

  // There are hundreds of these and few are near, so the rest is only read once that is clear.
  for (const obstacle of traffic.city.obstacles) {
    if (obstacle === self || obstacle.kind === 'wall' || !isNear(obstacle.x, obstacle.z)) {
      continue;
    }

    const { x, z, a, hx, hz } = obstacle;
    if (isVehicle(obstacle)) {
      addVehicle(x, z, a, hx, hz, obstacle);
    } else if (obstacle.gone ? obstacle.mass > 12 : props) {
      found.push({ x, z, radius: Math.max(hx, hz), who: obstacle });
    }
  }

  if (planner) {
    for (const other of traffic.riders) {
      const { x, z, a, hx, hz } = other.obstacle;
      const moves = other.obstacle !== self && !other.gone && Math.abs(other.pace) > 0.5;
      if (!moves || other.line === planner.line) {
        continue;
      }

      for (const time of [0.7, 1.4, 2.1, 2.8]) {
        const soonX = x + Math.sin(a) * other.pace * time;
        const soonZ = z - Math.cos(a) * other.pace * time;
        if (isNear(soonX, soonZ)) {
          addVehicle(soonX, soonZ, a, hx, hz, other.obstacle, true);
        }
      }
    }
  }

  const cars = player && traffic.rival ? [traffic.player, traffic.rival] : [player];
  for (const car of player ? cars : []) {
    const corners = car.corners();
    const { width, length } = car.spec;
    const x = (corners[0][0] + corners[2][0]) / 2;
    const z = (corners[0][1] + corners[2][1]) / 2;
    const times = planner && Math.abs(car.speed) > 0.5 ? [0, 0.6, 1.2, 1.8] : [0];
    for (const time of times) {
      const soonX = x + car.velocity[0] * time;
      const soonZ = z + car.velocity[2] * time;
      if (isNear(soonX, soonZ)) {
        addVehicle(soonX, soonZ, car.heading, width / 2, length / 2, car, time > 0);
      }
    }
  }

  for (const person of traffic.people) {
    if (person.floor == null && isNear(person.x, person.z)) {
      found.push({ x: person.x, z: person.z, radius: 0.3, who: person });
    }
  }

  return found;
}

/** Free distance along a line before something stands in the way, and what that is. */
function gapAhead(traffic, line, place, halfWidth, self, player, reach = 13) {
  const circles = circlesNear(traffic, line.at(place), reach, { self, player });
  const onTwoWheels = !!self && self.kind !== 'car';
  const shy = onTwoWheels && !!player && Math.abs(player.speed) > 0.6; // more room for a moving car
  for (let distance = 0; distance < reach; distance += 0.5) {
    const [x, z] = line.at(place + distance);
    for (const circle of circles) {
      const room = shy && circle.who === player ? 0.4 : 0.12;
      if (Math.hypot(circle.x - x, circle.z - z) < circle.radius + halfWidth + room) {
        return { distance, who: circle.who };
      }
    }
  }

  return { distance: 99 };
}

/**
 * The player comes from the side and will be on this rider's line in a moment: how far it is to
 * there, or 99. Whoever drives the same way, or the opposite one, does not count.
 */
function distanceToCrossingPlayer(rider, player) {
  const { obstacle, line } = rider;
  const NEVER = 99;
  if (
    !player ||
    Math.abs(player.speed) < 1 ||
    rider.pace > 5 ||
    (rider.lightAt && !rider.lightCrossing && Math.abs(rider.lightAt - rider.along) < 16) ||
    Math.hypot(player.position[0] - obstacle.x, player.position[2] - obstacle.z) > 14
  ) {
    return NEVER;
  }

  const sideways = Math.abs(Math.sin(player.heading - obstacle.a));
  if (sideways < 0.5) {
    return NEVER;
  }

  const near = player.spec.width / 2 + obstacle.hx + 0.25;
  for (let distance = 0.5; distance < 8; distance += 0.5) {
    const [x, z] = line.at(rider.along + obstacle.hz + distance);
    for (const time of [0.4, 0.8, 1.2, 1.6]) {
      const playerX = player.position[0] + player.velocity[0] * time;
      const playerZ = player.position[2] + player.velocity[2] * time;
      if (Math.hypot(playerX - x, playerZ - z) < near) {
        return distance;
      }
    }
  }

  return NEVER;
}

/**
 * How deep two vehicles, seen from above, reach into each other: 0 while there is a hand's width
 * between them.
 */
function reachInto(a, b) {
  let least = 9;
  const apartX = b.x - a.x;
  const apartZ = b.z - a.z;
  const halfAlong = (box, x, z) =>
    Math.abs((Math.cos(box.a) * x + Math.sin(box.a) * z) * box.hx) +
    Math.abs((Math.sin(box.a) * x - Math.cos(box.a) * z) * box.hz);
  for (const heading of [a.a, b.a]) {
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    for (const [x, z] of [
      [cos, sin],
      [sin, -cos],
    ]) {
      const apart = Math.abs(apartX * x + apartZ * z);
      least = Math.min(least, halfAlong(a, x, z) + halfAlong(b, x, z) + 0.05 - apart);
      if (least <= 0) {
        return 0;
      }
    }
  }

  return least;
}

export { circlesNear, circlesReach, gapAhead, distanceToCrossingPlayer, reachInto };
