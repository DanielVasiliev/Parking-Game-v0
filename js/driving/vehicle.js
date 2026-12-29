// How a car drives: springs, tyres, steering, brakes and what it hits. No graphics in here, so it
// also runs in Node for tests. Units: metres, kilograms, seconds, newtons, radians. The car's own
// axes: x right, y up, -z ahead.

import { clamp } from '../numbers.js';
import { boxCorners, overlap } from './boxes.js';
import { axleTorque } from './engine.js';
import { slideLightThings, slideParkedCars } from './simple-sliding.js';
import { cross, dot, toLocal, toWorld, turnBy, unit } from './vectors.js';

const GRAVITY = 9.81;
const STEP = 1 / 300;

// How far a wheel can move from where it rests: up to the top of its arch, and down when the car
// is in the air.
const ARCH = { up: 0.045, down: 0.05 };

class Vehicle {
  /**
   * "spec" is one of CARS in cars.js. "world" is the town as the car feels it, made by city.js:
   * height(x, z) and surface(x, z) of the ground, and "obstacles", see boxes.js.
   */
  constructor(spec, world, x, z, heading) {
    this.spec = spec;
    this.world = world;

    // How it moves. The velocities are in the world's axes.
    this.position = [x, world.height(x, z) + spec.cgHeight, z]; // of the centre of gravity
    this.rotation = [0, Math.sin(-heading / 2), 0, Math.cos(-heading / 2)];
    this.velocity = [0, 0, 0];
    this.angularVelocity = [0, 0, 0];
    this.accel = [0, 0, 0]; // smoothed
    this.inertia = [
      (spec.mass * (spec.length ** 2 + spec.height ** 2)) / 12,
      (spec.mass * (spec.length ** 2 + spec.width ** 2)) / 12,
      (spec.mass * (spec.width ** 2 + spec.height ** 2)) / 11,
    ];
    this.wheels = makeWheels(spec);

    // What the driver does: 0 to 1, steer -1 (left) to 1.
    this.throttle = 0;
    this.brake = 0;
    this.steer = 0;
    this.hold = true; // the handbrake

    // The engine, see engine.js.
    this.direction = 1; // 1 drive, -1 reverse
    this.gear = 0;
    this.shiftTime = 0; // seconds until the gear is in
    this.rpm = spec.engine.idle;

    this.time = 0;
    this.hits = []; // everything it ran into: { speed, x, z, normal, kind, obstacle }
    this.settle();
  }

  /** Drops the car onto its springs before play starts. */
  settle() {
    for (let i = 0; i < 700; i++) {
      this.step(STEP);
    }

    this.velocity = [0, 0, 0];
    this.angularVelocity = [0, 0, 0];
    this.hits = [];
    this.time = 0;
  }

  /** Metres per second, negative when it rolls backwards. */
  get speed() {
    return -toLocal(this.rotation, this.velocity)[2];
  }

  /** 0 is north (-z); it grows to the right. */
  get heading() {
    const ahead = toWorld(this.rotation, [0, 0, -1]);
    return Math.atan2(ahead[0], -ahead[2]);
  }

  /**
   * Drive (1) or reverse (-1). It goes in while the car still rolls, up to 10 km/h: the engine
   * then turns the driven wheels against the way the car moves, and the tyres' grip decides how
   * fast it stops and whether they spin. Returns false if the car is too fast.
   */
  select(direction) {
    if (direction === this.direction) {
      return true;
    }

    if (Math.abs(this.speed) > 10.5 / 3.6) {
      return false;
    }

    this.direction = direction;
    this.gear = 0;
    this.shiftTime = this.spec.engine.electric ? 0 : 0.25;
    return true;
  }

  drivenWheels() {
    return this.spec.drive === 'front' ? this.wheels.slice(0, 2) : this.wheels.slice(2);
  }

  step(dt) {
    const { spec, wheels } = this;
    const up = toWorld(this.rotation, [0, 1, 0]);
    this.time += dt;
    this.dt = dt;
    const torque = axleTorque(this, dt);
    this.steerWheels();
    for (const wheel of wheels) {
      this.feelGround(wheel, up, dt);
    }

    this.liftOverKerbs();
    const forces = new Forces([0, -spec.mass * GRAVITY, 0]);
    wheels.forEach((wheel, i) => {
      wheel.load = this.loadOn(wheel, wheels[i ^ 1]); // the other wheel of the same axle
      this.rollWheel(wheel, i, torque, forces, dt);
    });
    if (spec.threeWheels) {
      this.keepUpright(up, forces);
    }

    this.move(forces, dt);
    this.collide();
    this.cargo?.step(dt, this);
  }

  /** Ackermann steering: the inner wheel turns more than the outer one. */
  steerWheels() {
    const { maxSteer, threeWheels, track, wheelbase } = this.spec;
    const [left, right] = this.wheels;
    const angle = this.steer * maxSteer;
    if (Math.abs(angle) < 1e-4 || threeWheels) {
      left.steer = angle;
      right.steer = angle;
    } else {
      const radius = wheelbase / Math.tan(angle);
      left.steer = Math.atan(wheelbase / (radius + track / 2));
      right.steer = Math.atan(wheelbase / (radius - track / 2));
    }
  }

  /** Finds the ground under a wheel: how far that pushes it up, and which way the ground slopes. */
  feelGround(wheel, up, dt) {
    const { rotation, spec, world } = this;
    const arm = toWorld(rotation, [wheel.x, spec.radius - spec.cgHeight, wheel.z]);
    const x = this.position[0] + arm[0];
    const y = this.position[1] + arm[1];
    const z = this.position[2] + arm[2];
    const toe = toWorld(rotation, [0, 0, -0.13]);
    // the tyre is round, so it feels a kerb a little before and after its middle
    const ground =
      (world.height(x + toe[0], z + toe[2]) +
        world.height(x, z) +
        world.height(x - toe[0], z - toe[2])) /
      3;
    const travel = clamp(
      (ground + spec.radius - y) / Math.max(0.4, up[1]),
      -wheel.restTravel,
      0.28,
    );
    const REACH = 0.3;
    const slopeX = clamp(
      (world.height(x + REACH, z) - world.height(x - REACH, z)) / (2 * REACH),
      -0.4,
      0.4,
    );
    const slopeZ = clamp(
      (world.height(x, z + REACH) - world.height(x, z - REACH)) / (2 * REACH),
      -0.4,
      0.4,
    );
    wheel.arm = arm;
    wheel.travelSpeed = clamp((travel - wheel.travel) / dt, -2.5, 2.5);
    wheel.travel = travel;
    wheel.ground = travel > -wheel.restTravel + 1e-4;
    wheel.normal = unit([-slopeX, 1, -slopeZ]);
    wheel.placeX = x;
    wheel.placeZ = z;
  }

  /**
   * A wheel goes up as far as its arch has room (ARCH). From there on, at a kerb for example, the
   * whole body has to rise with it.
   */
  liftOverKerbs() {
    const { mass } = this.spec;
    const [inertiaX, , inertiaZ] = this.inertia;
    for (const wheel of this.wheels) {
      const { x, z } = wheel;
      const excess = wheel.travel - ARCH.up;
      if (excess <= 0) {
        continue;
      }

      // The push goes up through the wheel, so it lifts the body and tilts it too.
      const share = 1 / (1 / mass + (z * z) / inertiaX + (x * x) / inertiaZ);
      const tilt = (vector, push) => {
        const local = toLocal(this.rotation, vector);
        local[0] -= (z * push) / inertiaX;
        local[2] += (x * push) / inertiaZ;
        return toWorld(this.rotation, local);
      };

      this.position[1] += (excess * share) / mass;
      this.rotation = turnBy(this.rotation, tilt([0, 0, 0], excess * share), 0.5);
      const spin = toLocal(this.rotation, this.angularVelocity);
      const rising = this.velocity[1] - spin[0] * z + spin[2] * x;
      if (rising < 0) {
        this.velocity[1] -= (rising * share) / mass;
        this.angularVelocity = tilt(this.angularVelocity, -rising * share);
      }

      wheel.travel = ARCH.up;
    }
  }

  /** How hard a wheel is pressed onto the road, by its spring, damper and anti-roll bar. */
  loadOn(wheel, otherSide) {
    const { restLoad, restTravel, stiffness, travel, travelSpeed } = wheel;
    if (!wheel.ground) {
      return 0;
    }

    let load =
      stiffness * (restTravel + travel) +
      wheel.damping * travelSpeed * (travelSpeed > 0 ? 0.75 : 1.25) +
      this.spec.antiRoll * stiffness * (travel - otherSide.travel);
    if (travel > ARCH.up * 0.7) {
      load += (travel - ARCH.up * 0.7) * stiffness * 9; // the rubber stop
    }

    return clamp(load, 0, restLoad * 5);
  }

  /** Forces of one wheel on the car, and how fast it turns after them. */
  rollWheel(wheel, i, axleTorque, forces, dt) {
    const { spec, world } = this;
    const { arm, load, normal } = wheel;
    const contact = [
      arm[0] - normal[0] * spec.radius,
      arm[1] - normal[1] * spec.radius,
      arm[2] - normal[2] * spec.radius,
    ];
    if (load) {
      forces.push([normal[0] * load, normal[1] * load, normal[2] * load], contact);
    }

    // Which way the wheel points along the road, and how it moves over it.
    const face = toWorld(this.rotation, [Math.sin(wheel.steer), 0, -Math.cos(wheel.steer)]);
    const steepness = dot(face, normal);
    const ahead = unit([
      face[0] - normal[0] * steepness,
      face[1] - normal[1] * steepness,
      face[2] - normal[2] * steepness,
    ]);
    const side = cross(ahead, normal);
    const motion = cross(this.angularVelocity, contact);
    motion[0] += this.velocity[0];
    motion[1] += this.velocity[1];
    motion[2] += this.velocity[2];
    const rolling = dot(motion, ahead);
    const sliding = dot(motion, side);
    const spinning = rolling - wheel.spin * spec.radius; // faster or slower than the road

    const surface = world.surface(wheel.placeX, wheel.placeZ);
    wheel.surface = surface.type;
    wheel.slip = Math.hypot(spinning, sliding);
    const isFront = i < 2;
    const grip =
      spec.tyreGrip *
      (spec.threeWheels && isFront ? 0.86 : 1) *
      surface.mu *
      clamp(1.06 - (0.1 * load) / wheel.restLoad, 0.7, 1.05) *
      (1 - 0.16 * clamp((wheel.slip - 1) / 3, 0, 1));
    const [pull, push] = this.tyreForces(wheel, rolling, sliding, spinning, grip * load, dt);
    forces.push(
      [
        ahead[0] * pull + side[0] * push,
        ahead[1] * pull + side[1] * push,
        ahead[2] * pull + side[2] * push,
      ],
      contact,
    );
    this.spinWheel(wheel, i, axleTorque, { pull, rolling, spinning, surface }, dt);
  }

  /**
   * A small rubber deflection carries the force, so the car also stands still on a hill. Returns
   * the forces along and across the wheel, no more than "most" together.
   */
  tyreForces(wheel, rolling, sliding, spinning, most, dt) {
    const { load, restLoad } = wheel;
    const RELAX = 0.42; // metres it takes the rubber to take shape
    if (!load) {
      wheel.flexAlong = 0;
      wheel.flexAcross = 0;
      wheel.used = 0;
      return [0, 0];
    }

    const stiffAlong = 34 * restLoad * (load / restLoad);
    const stiffAcross = this.spec.cornering * restLoad * (load / restLoad);
    const calm = clamp(1 - Math.abs(rolling) / 3, 0.08, 1); // more damping when slow
    wheel.flexAlong += (spinning - (Math.abs(rolling) / RELAX) * wheel.flexAlong) * dt;
    wheel.flexAcross += (sliding - (Math.abs(rolling) / RELAX) * wheel.flexAcross) * dt;
    let along = -(stiffAlong * wheel.flexAlong + 700 * calm * spinning);
    let across = -(stiffAcross * wheel.flexAcross + 3200 * calm * sliding);
    const wanted = Math.hypot(along, across);
    wheel.used = most > 1 ? wanted / most : 0;
    if (wanted > most) {
      const share = most / (wanted || 1);
      along *= share;
      across *= share;
      const flexed = Math.hypot(stiffAlong * wheel.flexAlong, stiffAcross * wheel.flexAcross);
      if (flexed > most) {
        wheel.flexAlong *= most / flexed;
        wheel.flexAcross *= most / flexed;
      }
    }

    return [along, across];
  }

  /** Engine, brakes and road speed the wheel up or slow it down. */
  spinWheel(wheel, i, axleTorque, { pull, rolling, spinning, surface }, dt) {
    const { spec } = this;
    const isFront = i < 2;
    const isDriven = isFront === (spec.drive === 'front');
    // a driven wheel also has to speed up the engine
    const engineInertia = (spec.engine.inertia * Math.min(this.ratio, 12) ** 2) / 2;
    const inertia = 1.3 + (isDriven ? engineInertia : 0);
    let torque = isDriven ? axleTorque / 2 : 0;
    const spinsAway = Math.abs(spinning) > 1.2 && torque * spinning < 0;
    if (spec.traction && isDriven && spinsAway) {
      torque *= 0.15;
    }

    wheel.spin += ((torque - pull * spec.radius) / inertia) * dt;

    const brakeShare = isFront ? spec.brakeBias : 1 - spec.brakeBias;
    let braking =
      (this.brake * spec.brakeForce * spec.radius * brakeShare) / 2 +
      wheel.load * spec.radius * (0.012 + surface.drag);
    const locks = spinning * Math.sign(rolling) > 0.18 * Math.abs(rolling);
    if (spec.abs && Math.abs(rolling) > 1.5 && locks) {
      braking *= 0.1;
    }

    if (this.hold && !isFront) {
      braking += 4000;
    }

    if (this.hold) {
      braking += 2500;
    }

    const slower = (braking / inertia) * dt;
    wheel.spin = Math.abs(wheel.spin) <= slower ? 0 : wheel.spin - Math.sign(wheel.spin) * slower;
    wheel.turn += wheel.spin * dt;
  }

  /**
   * A little help for three wheels: past ten degrees something pushes back, so it lifts a wheel
   * but does not lie down.
   */
  keepUpright(up, forces) {
    const { mass } = this.spec;
    const lean = toWorld(this.rotation, [1, 0, 0])[1];
    const excess = Math.abs(lean) - 0.17;
    if (excess <= 0 || up[1] <= -0.2) {
      return;
    }

    const ahead = toWorld(this.rotation, [0, 0, -1]);
    const torque =
      Math.sign(lean) * Math.min(1, excess * 7) * mass * 4.4 +
      dot(this.angularVelocity, ahead) * -mass * 0.35;
    for (let i = 0; i < 3; i++) {
      forces.torque[i] += ahead[i] * torque;
    }
  }

  move({ force, torque }, dt) {
    const { mass, dragArea } = this.spec;
    const airDrag = -0.6 * dragArea * Math.hypot(...this.velocity);
    const before = this.velocity.slice();
    for (let i = 0; i < 3; i++) {
      this.velocity[i] += ((force[i] + this.velocity[i] * airDrag) / mass) * dt;
      this.position[i] += this.velocity[i] * dt;
      this.accel[i] += ((this.velocity[i] - before[i]) / dt - this.accel[i]) * Math.min(1, dt * 8);
    }

    const localTorque = toLocal(this.rotation, torque);
    const spin = toLocal(this.rotation, this.angularVelocity).map(
      (part, i) => (part + (localTorque[i] / this.inertia[i]) * dt) * (1 - 0.05 * dt),
    );
    this.angularVelocity = toWorld(this.rotation, spin);
    this.rotation = turnBy(this.rotation, this.angularVelocity, dt / 2);
  }

  /** The body seen from above, [x, z] of each corner. */
  corners(grow = 0) {
    const { heading, position, spec } = this;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const length = spec.length / 2 + grow;
    const width = spec.width / 2 + grow;
    const offset = spec.bodyBack || 0; // of the body's middle behind the centre of gravity
    const x = position[0] - sin * offset;
    const z = position[2] + cos * offset;
    return [
      [width, length],
      [-width, length],
      [-width, -length],
      [width, -length],
    ].map(([right, ahead]) => [x + right * cos + ahead * sin, z + right * sin - ahead * cos]);
  }

  /** Seen from above: trades momentum with whatever the body touches. */
  collide() {
    const { world } = this;
    this.touchObstacles();
    if (world.loose) {
      world.loose.step(this.dt, this);
    } else {
      slideParkedCars(world, this.dt);
      slideLightThings(world, this.dt, this);
    }
  }

  /** "counts" may leave some obstacles out. */
  touchObstacles(counts = () => true) {
    const { position, world } = this;
    for (const obstacle of world.obstacles) {
      const reach = Math.hypot(obstacle.hx, obstacle.hz) + 3;
      if (
        obstacle.gone ||
        Math.abs(obstacle.x - position[0]) > reach ||
        Math.abs(obstacle.z - position[2]) > reach ||
        !counts(obstacle)
      ) {
        continue;
      }

      const contact = overlap(this.corners(), this.heading, boxCorners(obstacle), obstacle.a || 0);
      if (contact) {
        this.hit(obstacle, contact);
      }
    }
  }

  /**
   * "obstacle.body" is there for cars, which can be pushed away; "mass" for light things, which
   * are knocked over; everything else is a wall. "firm" things stand up to slow bumps.
   */
  hit(obstacle, contact) {
    const { body, firm, kind, mass } = obstacle;
    const [normalX, normalZ] = contact.normal;
    const armX = contact.x - this.position[0];
    const armZ = contact.z - this.position[2];
    const otherX = contact.x - obstacle.x;
    const otherZ = contact.z - obstacle.z;
    // How the two move against each other where they touch.
    const spin = this.angularVelocity[1];
    const speedX = this.velocity[0] + spin * armZ - (body ? body.vx - body.w * otherZ : 0);
    const speedZ = this.velocity[2] - spin * armX - (body ? body.vz + body.w * otherX : 0);
    const apart = speedX * normalX + speedZ * normalZ;
    if (mass && !(firm > -apart)) {
      if (apart < 0) {
        this.knockOver(obstacle, contact, [speedX, speedZ], -apart);
      }

      return;
    }

    const share = body ? body.m / (body.m + this.spec.mass) : 1;
    this.position[0] += normalX * contact.depth * share;
    this.position[2] += normalZ * contact.depth * share;
    if (body) {
      obstacle.x -= normalX * contact.depth * (1 - share);
      obstacle.z -= normalZ * contact.depth * (1 - share);
      body.awake = true;
    }

    if (apart >= 0) {
      return;
    }

    const arms = { armX, armZ, otherX, otherZ };
    this.bounce(body, normalX, normalZ, -apart * 1.15, arms);
    // paint scrapes along the wall
    const alongX = -normalZ;
    const alongZ = normalX;
    const scraping = speedX * alongX + speedZ * alongZ;
    const scrape = -Math.sign(scraping) * Math.min(Math.abs(scraping), -apart * 0.35);
    this.bounce(body, alongX, alongZ, scrape, arms);
    if (apart < -0.15) {
      const { normal, x, z } = contact;
      this.hits.push({ speed: -apart, x, z, normal, kind, obstacle });
    }
  }

  /** The car only loses the momentum that the light thing takes. */
  knockOver(obstacle, { normal, x, z }, [vx, vz], speed) {
    const { firm, kind, mass } = obstacle;
    const carMass = this.spec.mass;
    const lost = (speed * mass) / (mass + carMass);
    this.velocity[0] += normal[0] * lost;
    this.velocity[2] += normal[1] * lost;
    // what the car loses, the thing gets, at the place where they met
    const push = [normal[0] * lost * carMass, normal[1] * lost * carMass];
    obstacle.gone = { vx, vz, t: 0, x, z, push };
    const felt = firm ? speed : Math.min(speed, 2) * 0.6;
    this.hits.push({ speed: felt, x, z, normal, kind, obstacle });
  }

  /** Changes how the car and what it hit move against each other by "change", along an axis. */
  bounce(body, axisX, axisZ, change, { armX, armZ, otherX, otherZ }) {
    const { mass } = this.spec;
    const inertia = this.inertia[1];
    const lever = armZ * axisX - armX * axisZ;
    const otherLever = body ? otherX * axisZ - otherZ * axisX : 0;
    const impulse =
      change /
      (1 / mass +
        (lever * lever) / inertia +
        (body ? 1 / body.m + (otherLever * otherLever) / body.I : 0));
    this.velocity[0] += (axisX * impulse) / mass;
    this.velocity[2] += (axisZ * impulse) / mass;
    this.angularVelocity[1] += (lever * impulse) / inertia;
    if (body) {
      body.vx -= (axisX * impulse) / body.m;
      body.vz -= (axisZ * impulse) / body.m;
      body.w -= (otherLever * impulse) / body.I;
    }
  }
}

/** All forces on the car added up, and how they turn it. */
class Forces {
  constructor(force) {
    this.force = force;
    this.torque = [0, 0, 0];
  }

  /** "arm" goes from the centre of gravity to where the force acts. */
  push(force, arm) {
    const torque = cross(arm, force);
    for (let i = 0; i < 3; i++) {
      this.force[i] += force[i];
      this.torque[i] += torque[i];
    }
  }
}

/** Front left, front right, back left, back right. A single front wheel is two halves in one place. */
function makeWheels(spec) {
  const front = -spec.wheelbase * (1 - spec.frontWeight);
  const back = spec.wheelbase * spec.frontWeight;
  return [
    [-1, front],
    [1, front],
    [-1, back],
    [1, back],
  ].map(([side, z], i) => {
    const isFront = i < 2;
    const axleShare = isFront ? spec.frontWeight : 1 - spec.frontWeight;
    const restLoad = (spec.mass * GRAVITY * axleShare) / 2;
    const stiffness = (restLoad / GRAVITY) * (2 * Math.PI * spec.rideHz) ** 2;
    return {
      x: spec.threeWheels && isFront ? 0 : (side * spec.track) / 2, // from the centre of gravity
      z,
      restLoad,
      restTravel: restLoad / stiffness, // how far the car's weight presses the spring in
      stiffness,
      damping: 2 * spec.damping * Math.sqrt((stiffness * restLoad) / GRAVITY),
      travel: 0, // how far it is pushed up from there
      load: restLoad, // newtons on the road
      ground: true, // whether it touches it
      surface: 'asphalt',
      spin: 0, // radians per second
      turn: 0, // radians in all, for the picture
      steer: 0,
      flexAlong: 0, // the rubber
      flexAcross: 0,
      used: 0, // share of its grip, above 1 it slides
      slip: 0, // metres per second over the road
    };
  });
}

export { ARCH, GRAVITY, Vehicle };
