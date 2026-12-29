// Scooters in a crash. They are heavy enough to stop a car: squeezed hard they bend, and once they
// lie down the car climbs over them. "loose" is the Loose of crash.js, "item" an entry in its
// list.

import { turnVector, inverse, uprightness } from './rapier-turns.js';

const MASS = 95; // kilograms

// Part by part: [middle, half sizes, kilograms]; the wheels are round and all alike. The engine
// sits low at the back, and a small stand keeps the scooter upright until something bumps it.
const SCOOTER = {
  parts: [
    [[0, 0.3, 0], [0.15, 0.04, 0.35], 10],
    [[0, 0.6, -0.42], [0.2, 0.3, 0.04], 9],
    [[0.02, 0.5, 0.5], [0.19, 0.2, 0.32], 54],
    [[0, 0.76, 0.42], [0.12, 0.05, 0.3], 3],
    [[0, 0.97, -0.42], [0.29, 0.02, 0.03], 3],
    [[0, 0.03, 0.2], [0.14, 0.03, 0.04], 1],
  ],
  wheels: [
    [[0, 0.2, -0.6], 6],
    [[0, 0.2, 0.55], 9],
  ],
};
const STAND = 5; // its place among the parts

const MOST_BEND = 0.3; // metres the sheet metal can give
const LIES = 0.55; // uprightness below which it counts as lying down

const headingAxes = (obstacle) => ({
  sin: Math.sin(obstacle.a || 0),
  cos: Math.cos(obstacle.a || 0),
});

/** The first blow from the player's bumper. */
function hitScooter(loose, item) {
  const { obstacle, rigid } = item;
  const { push, x, z } = obstacle.gone;
  const force = Math.hypot(...push);
  const { sin, cos } = headingAxes(obstacle);
  const isParked = !obstacle.driven;
  const y = loose.city.ground(x, z) + 0.56;
  let share = 1;
  if (isParked) {
    // A rider weighs a scooter down as they fall; a parked one gets the same effect this way, so
    // that both behave alike.
    const fromFront = -(push[0] * sin - push[1] * cos) / (force || 1);
    share = 0.7 - 0.14 * Math.max(0, fromFront);
    rigid.setLinearDamping(0.4);
    rigid.setAngularDamping(1.5);
  }

  rigid.applyImpulseAtPoint(
    { x: push[0] * share, y: 0, z: push[1] * share },
    { x, y: isParked ? y - 0.06 : y, z },
    true,
  );
  const speed = force / MASS;
  if (speed <= 2) {
    return;
  }

  rigid.collider(STAND).setEnabled(false); // it folds
  item.falls = isParked && speed > 3 ? 2 : 0;
  if (isParked) {
    // over to the side it leans to
    const spin = rigid.angvel();
    const tip = 1.6 * (spin.x * sin - spin.z * cos < 0 ? -1 : 1);
    rigid.setAngvel({ x: spin.x + sin * tip, y: spin.y, z: spin.z - cos * tip }, true);
  }

  dent(
    loose,
    item,
    [x, y, z],
    [push[0] / MASS / speed, 0, push[1] / MASS / speed],
    Math.min(0.16, (speed - 2) * 0.03),
  );
}

/** On two wheels and without its stand nothing holds it up. */
function letFall(item, dt) {
  const { rigid } = item;
  if (!(item.falls > 0)) {
    return;
  }

  item.falls -= dt;
  if (item.falls > 1.4) {
    const speed = rigid.linvel();
    if (speed.y > 2.6) {
      rigid.setLinvel({ x: speed.x, y: 2.6, z: speed.z }, true);
    }
  }

  const turn = rigid.rotation();
  if (uprightness(turn) < 0.5) {
    return;
  }

  const [aheadX, , aheadZ] = turnVector(turn, [0, 0, -1]);
  const side = 2 * (turn.x * turn.y + turn.w * turn.z) > 0 ? -1 : 1;
  const torque = side * MASS * dt * 1.9;
  rigid.applyTorqueImpulse({ x: aheadX * torque, y: 0, z: aheadZ * torque }, true);
}

/**
 * The sheet metal gives way. "at" and "direction" are in the world, but obstacle.dents, for
 * whoever draws it, is in the scooter's own space.
 */
function dent(loose, { obstacle, rigid }, at, direction, wantedDepth) {
  const before = obstacle.crushed || 0;
  const deep = Math.min(wantedDepth, MOST_BEND - before);
  if (deep < 0.004) {
    return;
  }

  const place = rigid.translation();
  const toOwn = inverse(rigid.rotation());
  obstacle.crushed = before + deep;
  obstacle.dents ??= [];
  obstacle.dents.push({
    p: turnVector(toOwn, [at[0] - place.x, at[1] - place.y, at[2] - place.z]),
    d: turnVector(toOwn, direction),
    deep,
  });
  const power = Math.max(loose.noise?.power || 0, deep * 22);
  loose.noise = { x: obstacle.x, z: obstacle.z, power };
}

/** The car presses with a force in newtons, at a place and along a direction [x, z]. */
function bend(loose, item, force, at, [directionX, directionZ], car, dt) {
  const YIELD = 3500; // newtons before the metal gives
  if (force > YIELD) {
    item.bend = (item.bend || 0) + Math.min(0.012, (force - YIELD) * 1.2e-6);
    if (item.bend > 0.03) {
      dent(loose, item, at, [directionX, 0, directionZ], item.bend);
      item.bend = 0;
    }
  }

  item.held = force > 1500 ? (item.held || 0) + dt : Math.max(0, (item.held || 0) - dt * 0.5);
  const { rigid } = item;
  const isLying = uprightness(rigid.rotation()) < LIES;
  const speed = () =>
    Math.hypot(car.velocity[0] - rigid.linvel().x, car.velocity[2] - rigid.linvel().z);
  if (isLying && (item.held > 0.06 || speed() > 3.5)) {
    loose.letUnderCar(item, true);
  }
}

/** A scooter that lies on the road is a bump for the wheels, and it scrapes along the belly. */
function driveOver(loose, item, car, dt) {
  const { obstacle, rigid } = item;
  const turn = rigid.rotation();
  const place = rigid.translation();
  const isFar = Math.abs(place.x - car.position[0]) > 5 || Math.abs(place.z - car.position[2]) > 5;
  if (!item.below) {
    return;
  }

  if (isFar || uprightness(turn) > LIES) {
    loose.letUnderCar(item, false);
    return;
  }

  // Seen from above, points along it from its front to its back.
  const pointAt = (z, y = 0.42) => {
    const [offsetX, , offsetZ] = turnVector(turn, [0, y, z]);
    return [place.x + offsetX, place.z + offsetZ];
  };

  const front = pointAt(-0.55);
  const back = pointAt(0.6);
  const engine = pointAt(0.35);
  const flatness = 1 - (0.5 * (obstacle.crushed || 0)) / MOST_BEND;
  // Bumps for the wheels: from, to, height, radius.
  loose.city.lumps.push(
    [...front, ...back, 0.15 * flatness, 0.3],
    [...engine, ...back, 0.24 * flatness, 0.36],
    [...pointAt(-0.6, 0.2), ...pointAt(0.55, 0.2), 0.1, 0.24],
  );
  item.since += dt;
  const gap = Math.min(9, ...[front, engine, back].map((point) => distanceToBody(car, point)));
  if (gap > 0.95 || (gap > 0.32 && item.since > 1)) {
    loose.letUnderCar(item, false);
    return;
  }

  if (gap <= 0.2) {
    scrape(rigid, car, gap < 0, dt);
    flatten(loose, item, car, front, back, dt);
  }
}

/** How far a point is outside the car's body seen from above, negative under it. */
function distanceToBody(car, [pointX, pointZ]) {
  const { bodyBack = 0, length, width } = car.spec;
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  const x = pointX - car.position[0] + sin * bodyBack;
  const z = pointZ - car.position[2] - cos * bodyBack;
  return Math.max(
    Math.abs(x * cos + z * sin) - width / 2,
    Math.abs(x * sin - z * cos) - length / 2,
  );
}

/** It is dragged along a little and slows the car down. */
function scrape(rigid, car, isUnderBelly, dt) {
  const speed = rigid.linvel();
  const spin = rigid.angvel();
  const keep = Math.exp(-dt * 9);
  const drag = Math.exp(-dt * (isUnderBelly ? 1.1 : 0));
  rigid.setLinvel(
    {
      x: speed.x * keep + car.velocity[0] * 0.35 * (1 - keep),
      y: Math.min(speed.y, 0.2),
      z: speed.z * keep + car.velocity[2] * 0.35 * (1 - keep),
    },
    true,
  );
  rigid.setAngvel({ x: spin.x * keep, y: spin.y, z: spin.z * keep }, true);
  car.velocity[0] *= drag;
  car.velocity[2] *= drag;
}

/** Wheels that stand on it press it flat. */
function flatten(loose, item, car, front, back, dt) {
  const alongX = back[0] - front[0];
  const alongZ = back[1] - front[1];
  const lengthSquared = alongX ** 2 + alongZ ** 2 || 1;
  for (const wheel of car.wheels) {
    if (wheel.load <= 1) {
      continue;
    }

    const part =
      ((wheel.placeX - front[0]) * alongX + (wheel.placeZ - front[1]) * alongZ) / lengthSquared;
    const nearest = Math.max(0, Math.min(1, part));
    const x = front[0] + nearest * alongX;
    const z = front[1] + nearest * alongZ;
    if (Math.hypot(wheel.placeX - x, wheel.placeZ - z) > 0.3) {
      continue;
    }

    item.press = (item.press || 0) + dt * Math.min(1, wheel.load / 2500) * 0.9;
    if (item.press > 0.035) {
      dent(loose, item, [x, loose.city.ground(x, z) + 0.35, z], [0, -1, 0], item.press);
      item.press = 0;
    }
  }
}

export { SCOOTER, bend, driveOver, hitScooter, letFall };
