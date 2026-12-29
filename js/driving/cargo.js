// Boxes that lie loose in the back of a truck. They have a small physics world of their own
// (Rapier), fixed to the bed: when the truck brakes, turns, leans or jumps over a hole, the pull of
// gravity in there changes, and they slide, tip and knock into each other. Only the one on top can
// fall over the edge; then it goes on in the street like any other loose thing (crash.js).

import * as Crash from './crash.js';
import { combine } from './rapier-turns.js';
import { clamp } from '../numbers.js';
import { toLocal, toWorld } from './vectors.js';

const STEP = 1 / 100; // seconds
const GRAVITY = 9.81;

// The bed, from tools/truck.py. "from" and "to" are measured from the front axle, heights from the
// ground.
const BED = { floor: 0.557, rim: 0.86, half: 0.604, from: 0.997, to: 2.405 };
// z is measured from the front axle too. The last box stands on top of another.
const BOXES = [
  { x: -0.3, z: 1.21, width: 0.48, height: 0.25, length: 0.36, mass: 11, goods: 'greens' },
  { x: 0.27, z: 1.2, width: 0.42, height: 0.21, length: 0.34, mass: 9, goods: 'plain' },
  { x: 0.28, z: 1.67, width: 0.5, height: 0.25, length: 0.38, mass: 12, goods: 'oranges' },
  { x: -0.28, z: 1.7, width: 0.4, height: 0.325, length: 0.4, mass: 10, goods: 'plain' },
  { x: 0.04, z: 2.17, width: 0.46, height: 0.21, length: 0.32, mass: 8, goods: 'bottles' },
  { x: -0.28, z: 1.7, width: 0.4, height: 0.24, length: 0.3, mass: 6, goods: 'plain' },
];
const TOP = BOXES.length - 1;
const UNDER_TOP = 3;

// Who can hit whom, in Rapier's way: own group in the upper, the others in the lower 16 bits. The
// cage is an invisible one around the bed that holds all boxes but the top one.
const HITS = {
  lowBoxes: (1 << 16) | 15,
  topBox: (2 << 16) | 7,
  bed: (4 << 16) | 3,
  cage: (8 << 16) | 1,
};

/** The front axle in the truck's own space, where 0 is the centre of gravity. */
const frontAxleOf = (spec) => -spec.wheelbase * (1 - spec.frontWeight);

class Cargo {
  constructor(rapier, spec) {
    this.rapier = rapier;
    this.world = new rapier.World({ x: 0, y: -GRAVITY, z: 0 });
    this.world.timestep = STEP;
    this.frontAxle = frontAxleOf(spec);
    this.cgHeight = spec.cgHeight;
    this.time = 0; // seconds that have passed but not been calculated yet
    this.pull = [0, -GRAVITY, 0]; // gravity as it feels in the bed
    this.lastVelocity = null;
    this.knock = 0; // the hardest knock lately; drive.js makes a sound of it
    this.lost = false; // the top box fell off
    this.addBed();
    this.boxes = BOXES.map((box, i) => this.addBox(box, i));
    for (let i = 0; i < 60; i++) {
      this.world.step(); // they settle before the drive
    }
  }

  addBed() {
    const { ColliderDesc } = this.rapier;
    const { floor, rim, half, from, to } = BED;
    const front = this.frontAxle + from;
    const back = this.frontAxle + to;
    const middle = this.frontAxle + (from + to) / 2;
    const halfLength = (to - from) / 2;
    const wallMiddle = (floor + rim) / 2;
    const halfWall = (rim - floor) / 2;
    const add = (hits, [x, y, z], halfSizes) =>
      this.world.createCollider(
        ColliderDesc.cuboid(...halfSizes)
          .setTranslation(x, y, z)
          .setFriction(0.2)
          .setCollisionGroups(hits),
      );
    add(HITS.bed, [0, floor - 0.1, middle], [half + 0.1, 0.1, halfLength + 0.1]);
    for (const side of [-1, 1]) {
      add(HITS.bed, [side * (half + 0.05), wallMiddle, middle], [0.05, halfWall, halfLength + 0.1]);
      add(HITS.cage, [side * (half + 0.1), rim + 0.6, middle], [0.1, 0.6, halfLength + 0.1]);
    }

    add(HITS.bed, [0, wallMiddle, back + 0.05], [half, halfWall, 0.05]);
    add(HITS.bed, [0, 1.05, front - 0.09], [half, 0.5, 0.09]); // the cabin
    add(HITS.cage, [0, rim + 0.6, back + 0.1], [half + 0.1, 0.6, 0.1]);
    add(HITS.cage, [0, rim + 0.75, middle], [half, 0.1, halfLength]);
  }

  addBox({ x, z, width, height, length, mass }, i) {
    const { ColliderDesc, RigidBodyDesc } = this.rapier;
    const ROUNDING = 0.008; // of the edges
    const isTop = i === TOP;
    const standsOn = isTop ? BOXES[UNDER_TOP].height + 0.004 : 0.002;
    const rigid = this.world.createRigidBody(
      RigidBodyDesc.dynamic()
        .setTranslation(x, BED.floor + height / 2 + standsOn, this.frontAxle + z)
        .setCanSleep(false)
        .setAngularDamping(0.4),
    );
    const [halfX, halfY, halfZ] = [width, height, length].map((size) => size / 2 - ROUNDING);
    this.world.createCollider(
      ColliderDesc.roundCuboid(halfX, halfY, halfZ, ROUNDING)
        .setMass(mass)
        .setFriction(isTop ? 0.7 : 0.34)
        .setRestitution(0.08)
        .setCollisionGroups(isTop ? HITS.topBox : HITS.lowBoxes),
      rigid,
    );
    // Once the box has fallen off, "rigid" is null and "obstacle" is what lies in the street.
    return { rigid, obstacle: null, velocity: [0, 0, 0] };
  }

  step(dt, car) {
    this.time += dt;
    if (this.time < STEP) {
      return;
    }

    this.feelTruck(car, this.time);
    this.time = 0;
    this.world.step();
    for (const box of this.boxes) {
      if (box.rigid) {
        this.listen(box);
      }
    }

    const top = this.boxes[TOP];
    if (top.rigid && this.isOverEdge(top)) {
      this.fallOff(top, car);
    }
  }

  /** Changes gravity in the bed by how the bed's speed has changed in the last "dt" seconds. */
  feelTruck(car, dt) {
    const middle = toWorld(car.rotation, [0, 0.8 - this.cgHeight, this.frontAxle + 1.7]);
    const velocity = velocityAt(car, middle);
    const last = this.lastVelocity || velocity;
    this.lastVelocity = velocity;
    const felt = toLocal(car.rotation, [
      -(velocity[0] - last[0]) / dt,
      -GRAVITY - (velocity[1] - last[1]) / dt,
      -(velocity[2] - last[2]) / dt,
    ]);
    for (let i = 0; i < 3; i++) {
      this.pull[i] += (clamp(felt[i], -28, 28) - this.pull[i]) * 0.6;
    }

    const [x, y, z] = this.pull;
    Object.assign(this.world.gravity, { x, y, z });
  }

  /** A change of speed that gravity does not explain is a knock. */
  listen(box) {
    const { x, y, z } = box.rigid.linvel();
    const last = box.velocity;
    const jump = Math.hypot(
      x - last[0] - this.pull[0] * STEP,
      y - last[1] - this.pull[1] * STEP,
      z - last[2] - this.pull[2] * STEP,
    );
    box.velocity = [x, y, z];
    if (jump > 0.35) {
      this.knock = Math.max(this.knock, jump);
    }
  }

  isOverEdge({ rigid }) {
    const { x, z } = rigid.translation();
    return Math.abs(x) > BED.half + 0.06 || z > this.frontAxle + BED.to + 0.07;
  }

  /** Takes a box out of this small world and puts it into the street. */
  fallOff(box, car) {
    const { rigid } = box;
    const place = rigid.translation();
    const speed = rigid.linvel();
    const spin = rigid.angvel();
    const arm = toWorld(car.rotation, [place.x, place.y - this.cgHeight, place.z]);
    const ownSpeed = toWorld(car.rotation, [speed.x, speed.y, speed.z]);
    const truckSpeed = velocityAt(car, arm);
    const worldSpin = toWorld(car.rotation, [spin.x, spin.y, spin.z]);
    const [x, y, z] = car.position.map((part, i) => part + arm[i]);
    const [turnX, turnY, turnZ, turnW] = car.rotation;
    const turn = combine({ x: turnX, y: turnY, z: turnZ, w: turnW }, rigid.rotation());
    this.world.removeRigidBody(rigid);
    this.lost = true;
    box.rigid = null;
    box.obstacle = { x, z, hx: 0.2, hz: 0.15, a: 0, kind: 'parcel', mass: 6 };
    car.world.loose?.toss(
      box.obstacle,
      { x, y, z },
      turn,
      {
        x: truckSpeed[0] + ownSpeed[0],
        y: truckSpeed[1] + ownSpeed[1],
        z: truckSpeed[2] + ownSpeed[2],
      },
      { x: worldSpin[0], y: worldSpin[1], z: worldSpin[2] },
    );
  }

  free() {
    this.world.free();
  }
}

/** How fast a place on the car moves. "arm" goes there from the centre of gravity. */
function velocityAt({ velocity, angularVelocity: spin }, arm) {
  return [
    velocity[0] + spin[1] * arm[2] - spin[2] * arm[1],
    velocity[1] + spin[2] * arm[0] - spin[0] * arm[2],
    velocity[2] + spin[0] * arm[1] - spin[1] * arm[0],
  ];
}

let current = null;

/** The boxes for this car, or null if it carries none or the crash library did not load. */
function make(spec) {
  current?.free();
  current = spec.look.model === 'truck' && Crash.library ? new Cargo(Crash.library, spec) : null;
  return current;
}

export { make, frontAxleOf, BED, BOXES };
