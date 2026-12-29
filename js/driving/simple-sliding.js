// What happens to things after a hit when the crash library (crash.js) did not load: everything
// slides flat over the ground and stops at walls. Light things also tip over.

import { boxCorners, overlap, overlapOf } from './boxes.js';

const GRAVITY = 9.81;
const ROLLS = ['bin', 'drum']; // round things go further

/** Two boxes can only touch when they are nearer to each other than this. */
const reachOf = (box) => Math.hypot(box.hx, box.hz);

/** Makes a speed smaller by "loss", but not below nothing. */
const slowed = (speed, loss) => Math.sign(speed) * Math.max(0, Math.abs(speed) - loss);

/**
 * Parked cars stand on their handbrake. Once hit they slide and turn until the tyres stop them,
 * and can hit walls or each other.
 */
function slideParkedCars(world, dt) {
  for (const parked of world.obstacles) {
    const { body } = parked;
    if (!body?.awake) {
      continue;
    }

    slide(parked, world, dt);
    let isPushed = false;
    for (const other of world.obstacles) {
      if (other !== parked && !other.gone && !other.mass) {
        isPushed = pushApart(parked, other) || isPushed;
      }
    }

    parked.moved = true;
    if (!isPushed && Math.hypot(body.vx, body.vz) < 0.01 && Math.abs(body.w) < 0.01) {
      Object.assign(body, { awake: false, vx: 0, vz: 0, w: 0 });
    }
  }
}

/** Moves a parked car on; the tyres slow it down, more across than along. */
function slide(parked, world, dt) {
  const { body } = parked;
  parked.x += body.vx * dt;
  parked.z += body.vz * dt;
  parked.a += body.w * dt;
  const grip = world.surface(parked.x, parked.z).mu;
  const sin = Math.sin(parked.a);
  const cos = Math.cos(parked.a);
  const along = slowed(body.vx * sin - body.vz * cos, 0.45 * grip * GRAVITY * dt);
  const across = slowed(body.vx * cos + body.vz * sin, 0.85 * grip * GRAVITY * dt);
  body.vx = along * sin + across * cos;
  body.vz = -along * cos + across * sin;
  const turnLoss = ((grip * GRAVITY * 0.8 * body.m * parked.hz * 0.6) / body.I) * dt;
  body.w = slowed(body.w, turnLoss);
}

/** Separates a sliding car from what it touches, and lets both bounce. Returns whether it did. */
function pushApart(parked, other) {
  const reach = reachOf(other) + parked.hz + 0.8;
  if (Math.abs(other.x - parked.x) > reach || Math.abs(other.z - parked.z) > reach) {
    return false;
  }

  const contact = overlapOf(parked, other);
  if (!contact) {
    return false;
  }

  const { body } = parked;
  const { body: otherBody } = other;
  const { depth } = contact;
  const [normalX, normalZ] = contact.normal;
  const share = otherBody ? 0.5 : 1;
  parked.x += normalX * depth * share;
  parked.z += normalZ * depth * share;
  if (otherBody) {
    other.x -= normalX * depth * 0.5;
    other.z -= normalZ * depth * 0.5;
    otherBody.awake = true;
  }

  const armX = contact.x - parked.x;
  const armZ = contact.z - parked.z;
  const otherX = contact.x - other.x;
  const otherZ = contact.z - other.z;
  const speedX = body.vx - body.w * armZ - (otherBody ? otherBody.vx - otherBody.w * otherZ : 0);
  const speedZ = body.vz + body.w * armX - (otherBody ? otherBody.vz + otherBody.w * otherX : 0);
  const apart = speedX * normalX + speedZ * normalZ;
  if (apart >= 0) {
    return true;
  }

  const lever = armX * normalZ - armZ * normalX;
  const otherLever = otherBody ? otherX * normalZ - otherZ * normalX : 0;
  const impulse =
    (-apart * 1.1) /
    (1 / body.m +
      (lever * lever) / body.I +
      (otherBody ? 1 / otherBody.m + (otherLever * otherLever) / otherBody.I : 0));
  body.vx += (normalX * impulse) / body.m;
  body.vz += (normalZ * impulse) / body.m;
  body.w += (lever * impulse) / body.I;
  if (otherBody) {
    otherBody.vx -= (normalX * impulse) / otherBody.m;
    otherBody.vz -= (normalZ * impulse) / otherBody.m;
    otherBody.w -= (otherLever * impulse) / otherBody.I;
  }

  return true;
}

/**
 * Light things tip over, slide or are pushed along, and stop at walls. What is caught between a
 * wall and the car stops the car. "thing.gone" says how a thing moves since it was hit: vx, vz,
 * the turning "w", the heading "a", how far it has tipped, "tip", and towards which side, "dir".
 */
function slideLightThings(world, dt, car) {
  for (const thing of world.obstacles) {
    const { gone } = thing;
    if (!gone || !thing.mass) {
      continue;
    }

    const isNear =
      Math.abs(thing.x - car.position[0]) < 5 && Math.abs(thing.z - car.position[2]) < 5;
    if (gone.still && !isNear) {
      continue;
    }

    gone.a ??= thing.a || 0;
    if (!gone.dir) {
      startTipping(thing, car.spec.mass);
    }

    const flat = thing.firm ? 0.5 : 1.45; // how far it can tip
    thing.a = gone.a;
    const isPushed = isNear && pushAside(thing, car);
    const speed = Math.hypot(gone.vx, gone.vz);
    if (!isPushed && speed < 0.03 && gone.tip >= flat) {
      Object.assign(gone, { still: true, vx: 0, vz: 0 });
      continue;
    }

    gone.still = false;
    slideAndTip(thing, speed, flat, dt);
    for (const wall of world.obstacles) {
      if (wall !== thing && !wall.mass && !wall.gone) {
        stopAtWall(thing, wall, isPushed ? car : null);
      }
    }

    thing.pose = poseOf(thing, world);
  }
}

/** The first moment after the hit: which way it goes over, and how it spins. */
function startTipping(thing, carMass) {
  const { gone } = thing;
  const speed = Math.hypot(gone.vx, gone.vz);
  gone.dir = speed > 0.01 ? [gone.vx / speed, gone.vz / speed] : [1, 0];
  // Long things go over sideways.
  const cos = Math.cos(gone.a);
  const sin = Math.sin(gone.a);
  const across = gone.dir[0] * cos + gone.dir[1] * sin;
  const along = gone.dir[1] * cos - gone.dir[0] * sin;
  if (thing.hx > thing.hz * 1.6) {
    gone.dir = along < 0 ? [sin, -cos] : [-sin, cos];
  } else if (thing.hz > thing.hx * 1.6) {
    gone.dir = across < 0 ? [-cos, -sin] : [cos, sin];
  }

  const share = carMass / (carMass + thing.mass);
  gone.vx *= share;
  gone.vz *= share;
  gone.tip = 0;
  const armX = thing.x - (gone.x ?? thing.x);
  const armZ = thing.z - (gone.z ?? thing.z);
  gone.w = (armX * gone.vz - armZ * gone.vx) * 0.8;
}

/** Out of the car's way, at least as fast as the car comes. Returns whether the car pushes it. */
function pushAside(thing, car) {
  const contact = overlap(car.corners(), car.heading, boxCorners(thing), thing.a);
  if (!contact) {
    return false;
  }

  const { gone } = thing;
  const { mass } = car.spec;
  const [normalX, normalZ] = contact.normal;
  thing.x -= normalX * contact.depth;
  thing.z -= normalZ * contact.depth;
  const armX = contact.x - car.position[0];
  const armZ = contact.z - car.position[2];
  const spin = car.angularVelocity[1];
  const closing =
    (car.velocity[0] + spin * armZ - gone.vx) * -normalX +
    (car.velocity[2] - spin * armX - gone.vz) * -normalZ;
  if (closing > 0) {
    const gain = (closing * mass) / (mass + thing.mass);
    gone.vx -= normalX * gain;
    gone.vz -= normalZ * gain;
    car.velocity[0] += (normalX * closing * thing.mass) / (mass + thing.mass);
    car.velocity[2] += (normalZ * closing * thing.mass) / (mass + thing.mass);
  }

  return true;
}

function slideAndTip(thing, speed, flat, dt) {
  const { gone } = thing;
  const friction = ROLLS.includes(thing.kind) ? 1.6 : 4.6;
  const rest = Math.max(0, 1 - (friction * dt) / (speed || 1));
  gone.vx *= rest;
  gone.vz *= rest;
  gone.w *= Math.exp(-dt * 3);
  thing.x += gone.vx * dt;
  thing.z += gone.vz * dt;
  thing.a += gone.w * dt;
  gone.a = thing.a;
  gone.tip = Math.min(flat, gone.tip + dt * (1 + gone.tip * 5) * Math.min(2, 0.6 + speed * 0.5)); // the further it leans, the faster it goes
}

/** "car" is the one that pushes the thing against the wall, or null. */
function stopAtWall(thing, wall, car) {
  const reach = reachOf(wall) + thing.hx + thing.hz;
  if (Math.abs(wall.x - thing.x) > reach || Math.abs(wall.z - thing.z) > reach) {
    return;
  }

  const contact = overlapOf(thing, wall);
  if (!contact) {
    return;
  }

  const { gone } = thing;
  const [normalX, normalZ] = contact.normal;
  const apart = gone.vx * normalX + gone.vz * normalZ;
  thing.x += normalX * contact.depth;
  thing.z += normalZ * contact.depth;
  if (apart < 0) {
    gone.vx -= normalX * apart * 1.2;
    gone.vz -= normalZ * apart * 1.2;
  }

  const squeezed = car && overlap(car.corners(), car.heading, boxCorners(thing), thing.a);
  if (squeezed) {
    const [backX, backZ] = squeezed.normal;
    const closing = car.velocity[0] * backX + car.velocity[2] * backZ;
    car.position[0] += backX * squeezed.depth;
    car.position[2] += backZ * squeezed.depth;
    if (closing < 0) {
      car.velocity[0] -= backX * closing;
      car.velocity[2] -= backZ * closing;
    }
  }
}

/** Where the thing is drawn: its place p and its rotation q, first its own turn, then the tip. */
function poseOf(thing, world) {
  const { gone } = thing;
  const heading = thing.a || 0;
  const y =
    world.ground(thing.x, thing.z) + Math.sin(gone.tip) * Math.min(thing.hx, thing.hz) * 0.9;
  const tipSin = Math.sin(gone.tip / 2);
  const tipCos = Math.cos(gone.tip / 2);
  const axisX = gone.dir[1] * tipSin;
  const axisZ = gone.dir[0] * -tipSin;
  const cos = Math.cos(heading / 2);
  const sin = Math.sin(-heading / 2);
  return {
    p: [thing.x, y, thing.z],
    q: [axisX * cos - axisZ * sin, tipCos * sin, axisZ * cos + axisX * sin, tipCos * cos],
  };
}

export { slideParkedCars, slideLightThings };
