// Somebody who was hit falls as a jointed figure: each limb is a body in the Rapier world of
// driving/crash.js, held together by joints that only bend the way people do. They lie for a
// moment, then get up again, see getting-up.js.

import { GettingUp } from './getting-up.js';
import { HANGS_ON, JOINTS, LIMB, jointPlaces } from './skeleton.js';
import { combine, inverse, turnVector } from './turns.js';
import { HITS } from '../driving/crash-shapes.js';

const LIES_FOR = 4; // seconds from the hit until they start to get up
const HIGHEST_SPEED_UP = 3.6; // metres per second, so that nobody flies over the roofs
const NEAR_GROUND = 0.45; // metres: a wheel can drive over limbs that are lower

const pair = (limb) => [limb, limb]; // left and right

// Each limb as a body: its shape with half sizes, where its middle is from the joint, kilograms.
const BODIES = [
  { shape: 'box', half: [0.09, 0.05, 0.04], middle: [0, 0.02, 0], mass: 13 }, // pelvis
  { shape: 'box', half: [0.1, 0.12, 0.045], middle: [0, 0.18, 0], mass: 24 }, // chest
  { shape: 'ball', half: [0.1], middle: [0, 0.13, -0.015], mass: 5 }, // head
  ...pair({ shape: 'rod', half: [0.08, 0.045], middle: [0, -0.12, 0], mass: 2.3 }), // arms
  ...pair({ shape: 'rod', half: [0.1, 0.036], middle: [0, -0.15, 0], mass: 1.7 }), // forearms
  ...pair({ shape: 'rod', half: [0.13, 0.065], middle: [0, -0.19, 0], mass: 8 }), // thighs
  ...pair({ shape: 'rod', half: [0.16, 0.045], middle: [0, -0.21, 0], mass: 3.8 }), // calves
  ...pair({ shape: 'box', half: [0.02, 0.01, 0.09], middle: [0, -0.055, -0.05], mass: 1.1 }), // feet
];

// How much of the blow each limb takes: a car hits the legs, not the head.
const SHARE_OF_BLOW = [0.6, 0.2, 0.05, 0.2, 0.2, 0.2, 0.2, 0.9, 0.9, 1, 1, 1, 1];

// How far each joint gives before it holds: the free angle, how stiff it is after that, and how
// much it slows down every movement. In the order of LIMBS; the pelvis hangs on nothing.
const STIFFNESS = [
  null,
  { free: 0.45, stiff: 60, slow: 3 },
  { free: 0.5, stiff: 14, slow: 0.5 },
  ...pair({ free: 1.7, stiff: 14, slow: 0.25 }),
  ...pair({ free: 9, stiff: 0, slow: 0.12 }),
  ...pair({ free: 1.1, stiff: 40, slow: 0.8 }),
  ...pair({ free: 9, stiff: 0, slow: 0.35 }),
  ...pair({ free: 0.4, stiff: 5, slow: 0.1 }),
];

// Elbows and knees are hinges with hard stops: the least and the greatest angle.
const HINGES = {
  [LIMB.leftForearm]: [0, 2.4],
  [LIMB.rightForearm]: [0, 2.4],
  [LIMB.leftCalf]: [-2.3, 0],
  [LIMB.rightCalf]: [-2.3, 0],
};

// What lifts a wheel that rolls over somebody: from joint to joint, height and width in metres.
const LUMPS = [
  [LIMB.pelvis, LIMB.head, 0.17, 0.36],
  [LIMB.leftThigh, LIMB.leftCalf, 0.1, 0.27],
  [LIMB.rightThigh, LIMB.rightCalf, 0.1, 0.27],
  [LIMB.leftCalf, LIMB.leftFoot, 0.07, 0.24],
  [LIMB.rightCalf, LIMB.rightFoot, 0.07, 0.24],
  [LIMB.leftArm, LIMB.leftForearm, 0.06, 0.22],
  [LIMB.rightArm, LIMB.rightForearm, 0.06, 0.22],
];

function colliderOf({ ColliderDesc }, { half, shape }, limb, size) {
  const [a, b, c] = half.map((value) => value * size);
  if (shape === 'ball') {
    return ColliderDesc.ball(a);
  }

  if (shape === 'rod') {
    return ColliderDesc.capsule(a, b);
  }

  const round = (limb >= LIMB.leftFoot ? 0.02 : 0.05) * size;
  return ColliderDesc.roundCuboid(a, b, c, round);
}

/** The rag doll of one person. "phase" is fall, rise or done. */
class RagDoll {
  /** "pose" is how the person was standing, "push" the speed [x, z] of what hit them. */
  constructor(rapier, world, city, person, pose, push, random = Math.random) {
    this.rapier = rapier;
    this.world = world;
    this.city = city;
    this.person = person;
    this.size = person.size || 1;
    this.random = random;
    this.pose = pose;
    this.places = null; // of the joints, when a wheel last looked for them
    this.underCarFor = 0; // seconds that the car has stood on top of them
    this.fall(push, person.vx || 0, person.vz || 0);
  }

  /** "ownX" and "ownZ": how fast they were going themselves. */
  fall([pushX, pushZ], ownX = 0, ownZ = 0) {
    const { rapier, size, world } = this;
    const { root, turns } = this.pose;
    const places = jointPlaces(root, turns, size);
    const push = Math.hypot(pushX, pushZ);
    const spin = (this.random() - 0.5) * Math.min(3, push * 0.4);
    const up = Math.min(1.6, push * 0.13);
    this.phase = 'fall';
    this.time = 0; // seconds since the hit
    this.stillFor = 0; // seconds
    this.liesFor = LIES_FOR;
    this.gettingUp = null;
    this.bodies = BODIES.map((body, limb) => {
      const [x, y, z] = places[limb];
      const [turnX, turnY, turnZ, turnW] = turns[limb];
      const share = SHARE_OF_BLOW[limb];
      const rigid = world.createRigidBody(
        rapier.RigidBodyDesc.dynamic()
          .setTranslation(x, y + 0.01, z)
          .setRotation({ x: turnX, y: turnY, z: turnZ, w: turnW })
          .setLinvel(ownX + (pushX - ownX) * share, up, ownZ + (pushZ - ownZ) * share)
          .setAngvel({ x: 0, y: spin, z: 0 })
          .setAngularDamping(0.9)
          .setLinearDamping(0.05)
          .setAdditionalSolverIterations(6),
      );
      const { mass, middle } = body;
      const collider = colliderOf(rapier, body, limb, size)
        .setTranslation(middle[0] * size, middle[1] * size, middle[2] * size)
        .setMass(mass * size * size)
        .setFriction(0.75)
        .setRestitution(0.12)
        .setCollisionGroups(HITS.people);
      world.createCollider(collider, rigid);
      return rigid;
    });
    this.joinLimbs();
  }

  joinLimbs() {
    const { JointData } = this.rapier;
    const own = { x: 0, y: 0, z: 0 };
    for (let limb = 1; limb < BODIES.length; limb++) {
      const parent = HANGS_ON[limb];
      const [x, y, z] = JOINTS[limb].map((value, i) => (value - JOINTS[parent][i]) * this.size);
      const hinge = HINGES[limb];
      const joint = this.world.createImpulseJoint(
        hinge
          ? JointData.revolute({ x, y, z }, own, { x: 1, y: 0, z: 0 })
          : JointData.spherical({ x, y, z }, own),
        this.bodies[parent],
        this.bodies[limb],
        true,
      );
      if (hinge) {
        joint.setLimits(...hinge);
      }
    }
  }

  /** Before each step of the Rapier world: keeps the joints from bending too far. */
  holdJoints(dt) {
    for (const body of this.bodies) {
      const { x, y, z } = body.linvel();
      if (y > HIGHEST_SPEED_UP) {
        body.setLinvel({ x, y: HIGHEST_SPEED_UP, z }, true);
      }
    }

    const turns = this.bodies.map(turnOf);
    const spins = this.bodies.map((body) => body.angvel());
    for (let limb = 1; limb < BODIES.length; limb++) {
      const { free, slow, stiff } = STIFFNESS[limb];
      const parent = HANGS_ON[limb];
      const [x, y, z, w] = combine(inverse(turns[parent]), turns[limb]);
      const sign = w < 0 ? -1 : 1;
      const sin = Math.hypot(x, y, z);
      const angle = 2 * Math.atan2(sin, w * sign);
      const back = sin > 1e-5 && angle > free ? (-stiff * (angle - free) * sign) / sin : 0;
      const torque = turnVector(turns[parent], [x * back, y * back, z * back]);
      const spin = spins[limb];
      const parentSpin = spins[parent];
      const impulse = {
        x: (torque[0] - slow * (spin.x - parentSpin.x)) * dt,
        y: (torque[1] - slow * (spin.y - parentSpin.y)) * dt,
        z: (torque[2] - slow * (spin.z - parentSpin.z)) * dt,
      };
      this.bodies[limb].applyTorqueImpulse(impulse, true);
      this.bodies[parent].applyTorqueImpulse({ x: -impulse.x, y: -impulse.y, z: -impulse.z }, true);
    }
  }

  /** Lets the car roll over them: the city's "lumps" lift its wheels, which pin what is below. */
  meetWheels(car, dt) {
    this.places = jointPlaces(this.pose.root, this.pose.turns, this.size);
    this.addLumps();
    const [x, , z] = this.places[LIMB.pelvis];
    const isFar = Math.abs(car.position[0] - x) + Math.abs(car.position[2] - z) > 5;
    if (this.phase !== 'fall' || isFar) {
      return;
    }

    for (const wheel of car.wheels) {
      if (wheel.load > 1) {
        this.pinUnder(wheel, car, dt);
      }
    }
  }

  isLow(limb) {
    const [x, y, z] = this.places[limb];
    return y - this.city.ground(x, z) < NEAR_GROUND;
  }

  addLumps() {
    const { places } = this;
    const { lumps } = this.city;
    for (const [from, to, height, width] of LUMPS) {
      if (this.isLow(from) && this.isLow(to)) {
        lumps.push([places[from][0], places[from][2], places[to][0], places[to][2], height, width]);
      }
    }

    if (this.isLow(LIMB.head)) {
      const [x, , z] = places[LIMB.head];
      const toTop = turnVector(this.pose.turns[LIMB.head], [0, 0.15, 0]);
      lumps.push([x, z, x + toTop[0], z + toTop[2], 0.13, 0.27]);
    }
  }

  pinUnder(wheel, car, dt) {
    BODIES.forEach(({ middle }, limb) => {
      const toMiddle = turnVector(this.pose.turns[limb], middle);
      const x = this.places[limb][0] + toMiddle[0];
      const z = this.places[limb][2] + toMiddle[2];
      if (Math.hypot(wheel.placeX - x, wheel.placeZ - z) > 0.3 || !this.isLow(limb)) {
        return;
      }

      const body = this.bodies[limb];
      const speed = body.linvel();
      const keep = Math.exp(-dt * 30);
      const dragged = {
        x: speed.x * keep + car.velocity[0] * 0.12 * (1 - keep),
        y: Math.min(speed.y, 0.3),
        z: speed.z * keep + car.velocity[2] * 0.12 * (1 - keep),
      };
      body.setLinvel(dragged, true);
    });
  }

  /** After each step of the Rapier world. */
  readPose() {
    const { x, y, z } = this.bodies[0].translation();
    this.pose = { root: [x, y, z], turns: this.bodies.map(turnOf) };
  }

  removeBodies() {
    for (const body of this.bodies || []) {
      this.world.removeRigidBody(body);
    }

    this.bodies = null;
  }

  /** Whether the car is within "room" metres of any of the places, usually those of the joints. */
  isNear(car, room, places = this.places || [this.pose.root]) {
    const { bodyBack = 0, length, width } = car.spec;
    const sin = Math.sin(car.heading);
    const cos = Math.cos(car.heading);
    return places.some((place) => {
      const x = place[0] - car.position[0] + sin * bodyBack;
      const z = place[2] - car.position[2] - cos * bodyBack;
      return (
        Math.abs(x * cos + z * sin) < width / 2 + room &&
        Math.abs(x * sin - z * cos) < length / 2 + room
      );
    });
  }

  /** Moves the whole figure sideways, to where the other phone of an online match has it. */
  shift(x, z) {
    for (const body of this.bodies || []) {
      const place = body.translation();
      body.setTranslation({ x: place.x + x, y: place.y, z: place.z + z }, true);
    }

    const { root } = this.pose;
    this.pose = { ...this.pose, root: [root[0] + x, root[1], root[2] + z] };
    this.gettingUp?.shift(x, z);
  }

  /** Far enough up again to be hit once more. */
  get isOnFeet() {
    return this.phase === 'rise' && this.gettingUp.isOnFeet;
  }

  step(dt, car) {
    this.time += dt;
    if (this.phase === 'fall') {
      this.lie(dt, car);
    } else if (this.phase === 'rise') {
      this.gettingUp.step(dt);
      this.pose = this.gettingUp.pose;
      if (this.gettingUp.isDone) {
        this.phase = 'done';
        this.person.face = this.gettingUp.face;
      }
    }
  }

  lie(dt, car) {
    if (!this.bodies) {
      return;
    }

    const [x, y, z] = this.pose.root;
    const isLost = !Number.isFinite(y) || y < this.city.ground(x, z) - 1.5;
    if (isLost) {
      this.removeBodies();
      this.phase = 'done';
      return;
    }

    const speed = speedOf(this.bodies[LIMB.pelvis]) + speedOf(this.bodies[LIMB.chest]);
    this.stillFor = speed < 0.5 ? this.stillFor + dt : 0;
    const isUnderCar = this.isNear(car, 0.35);
    this.underCarFor = isUnderCar && Math.abs(car.speed) < 0.3 ? this.underCarFor + dt : 0;
    const isStill = this.stillFor > 0.15 || this.time > this.liesFor + 3;
    if (this.time > this.liesFor && isStill && (!isUnderCar || this.underCarFor > 0.3)) {
      this.startGettingUp(car, isUnderCar);
    }
  }

  startGettingUp(car, isUnderCar) {
    const touchesCar = (place) => this.isNear(car, 0.45, [place]);
    this.removeBodies();
    this.gettingUp = new GettingUp(this.pose, this.size, this.city, isUnderCar, touchesCar);
    this.time = 0;
    this.phase = 'rise';
  }
}

function turnOf(body) {
  const { x, y, z, w } = body.rotation();
  return [x, y, z, w];
}

function speedOf(body) {
  const { x, y, z } = body.linvel();
  return Math.hypot(x, y, z);
}

export { RagDoll };
