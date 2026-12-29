// What happens to things after they are hit: cars slide, tilt and bump into each other, pots roll,
// tables tip over. People who are hit fall as jointed figures (people/falling.js). The Rapier
// library moves them all in 3D. The player's own car stays with vehicle.js, which deals the first
// blow. Without the library, simple-sliding.js takes over.
//
// The town's obstacles keep what the rest of the game needs to know: "gone" once a light thing was
// hit, "done" when it lies still again, "pose" (place p, rotation q) for the picture.

import { touches } from './boxes.js';
import { bend, driveOver, hitScooter, letFall } from './crash-scooter.js';
import { HITS, addCarShape, addScooterShape, addThingShape, carOutline } from './crash-shapes.js';
import { combine, headingOf, headingTurn } from './rapier-turns.js';
import { spill } from './spilt-goods.js';
import { RagDoll } from '../people/falling.js';

const STEP = 1 / 100; // seconds
const GRID = 0.5; // metres between two heights of the ground
const NEAR_CAR = 4.5; // metres: things that lie about can be hit again
const NEAR_MOVING = 7; // metres: things that may be bumped by something that moves

let library = null; // Rapier, once it has loaded

const useLibrary = (loaded) => {
  library = loaded;
};

const poseOf = (rigid) => {
  const place = rigid.translation();
  const turn = rigid.rotation();
  return { p: [place.x, place.y, place.z], q: [turn.x, turn.y, turn.z, turn.w] };
};

/** Everything in the town that has come loose. */
class Loose {
  constructor(city) {
    this.rapier = library;
    this.world = new library.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = STEP;
    this.city = city;
    this.items = []; // see add
    this.pieces = []; // see spilt-goods.js
    this.dolls = []; // people who fall
    this.noise = null; // the loudest crunch of metal since it was last read: { x, z, power }
    this.time = 0; // seconds that have passed but not been calculated yet
    this.player = null; // the player's car, see movePlayer
    this.bumper = null;
    this.addGround();
    this.addWalls();
  }

  addGround() {
    const { city } = this;
    const [x0, z0, x1, z1] = city.def.bounds;
    const rows = Math.round((x1 - x0) / GRID);
    const columns = Math.round((z1 - z0) / GRID);
    city.def.heightField ??= heightField(city, rows, columns); // the same for every run
    this.world.createCollider(
      this.rapier.ColliderDesc.heightfield(columns, rows, city.def.heightField, {
        x: x1 - x0,
        y: 1,
        z: z1 - z0,
      })
        .setTranslation((x0 + x1) / 2, 0, (z0 + z1) / 2)
        .setFriction(0.9)
        .setCollisionGroups(HITS.walls),
    );
  }

  addWalls() {
    const { city, rapier, world } = this;
    for (const { a: heading, body, hx, hz, isLater, mass, x, z } of city.obstacles) {
      if (!body && !mass && !isLater) {
        world.createCollider(
          rapier.ColliderDesc.cuboid(hx, 6, hz)
            .setTranslation(x, city.smooth(x, z) + 4, z)
            .setRotation(headingTurn(heading || 0))
            .setFriction(0.35)
            .setCollisionGroups(HITS.walls),
        );
      }
    }
  }

  /**
   * Makes an obstacle loose. They join when they are first needed, so new traffic and refilled
   * streets need no bookkeeping.
   */
  add(obstacle) {
    const { city, rapier, world } = this;
    const { hz, kind, x, z } = obstacle;
    const heading = obstacle.a || 0;
    const isCar = !!obstacle.body;
    const slope = isCar ? this.slopeUnder(x, z, heading, hz * 0.7) : 0;
    const pitch = { x: Math.sin(slope / 2), y: 0, z: 0, w: Math.cos(slope / 2) };
    const rigid = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(x, city.ground(x, z) + 0.02, z)
        .setRotation(combine(headingTurn(heading), pitch))
        .setAngularDamping(isCar ? 0.4 : 0.6)
        .setCcdEnabled(!isCar),
    );
    if (isCar) {
      addCarShape(rapier, world, rigid, obstacle, city.surface(x, z).mu * 0.85);
    } else if (kind === 'scooter') {
      addScooterShape(rapier, world, rigid);
    } else {
      addThingShape(rapier, world, rigid, obstacle);
    }

    rigid.sleep();
    // The place and speeds are the ones that were last agreed with the obstacle. The rest is
    // filled in when it happens: wasHit, falls, held, bend and so on.
    const item = { obstacle, rigid, isCar, x, z, vx: 0, vz: 0, w: 0 };
    this.items.push(item);
    obstacle.loose = item;
    return item;
  }

  /** The slope of the ground from "reach" metres behind to as much in front, in radians. */
  slopeUnder(x, z, heading, reach) {
    const { city } = this;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const front = city.smooth(x + sin * reach, z - cos * reach);
    const back = city.smooth(x - sin * reach, z + cos * reach);
    return Math.atan2(front - back, 2 * reach);
  }

  /** Something that fell off a truck: it comes with its own place, turn and speeds. */
  toss(obstacle, place, turn, speed, spin) {
    this.city.obstacles.push(obstacle);
    obstacle.gone = { vx: speed.x, vz: speed.z, t: 0 };
    const item = this.add(obstacle);
    const { rigid } = item;
    item.wasHit = true;
    rigid.setTranslation(place, true);
    rigid.setRotation(turn, true);
    rigid.setLinvel(speed, true);
    rigid.setAngvel(spin, true);
    obstacle.pose = { p: [place.x, place.y, place.z], q: [turn.x, turn.y, turn.z, turn.w] };
  }

  /** A driver takes over again: the car is no longer a loose thing. */
  drop(obstacle) {
    const { loose: item } = obstacle;
    if (item) {
      this.world.removeRigidBody(item.rigid);
      this.items = this.items.filter((other) => other !== item);
    }

    obstacle.loose = null;
    obstacle.pose = null;
  }

  /** Someone is hit: from here until they stand again they are a set of limbs, see people/falling.js. */
  knock(person, pose, push, random) {
    const doll = new RagDoll(this.rapier, this.world, this.city, person, pose, push, random);
    this.dolls.push(doll);
    return doll;
  }

  step(dt, car) {
    this.time += dt;
    if (this.time < STEP) {
      return;
    }

    this.time -= STEP;
    this.city.lumps.length = 0;
    this.dolls = this.dolls.filter((doll) => doll.phase !== 'done');
    for (const doll of this.dolls) {
      doll.meetWheels(car, STEP);
    }

    const falling = this.dolls.filter((doll) => doll.bodies);
    const moving = this.findMoving(car, falling);
    if (!moving.length) {
      this.player?.setEnabled(false);
      return;
    }

    this.addNear(moving);
    for (const item of this.items) {
      this.startMoving(item);
    }

    for (const item of this.items) {
      letFall(item, STEP);
    }

    for (const doll of falling) {
      doll.holdJoints(STEP);
    }

    for (const item of this.items) {
      if (item.obstacle.kind === 'scooter' && item.obstacle.gone) {
        driveOver(this, item, car, STEP);
      }
    }

    this.movePlayer(car);
    this.world.step();
    for (const item of this.items) {
      if (!item.isCar && item.obstacle.gone && !item.rigid.isSleeping()) {
        if (isNear(car, item.obstacle)) {
          this.pushBack(item, car);
        }

        limitSpeed(item, car);
      }
    }

    for (const doll of falling) {
      doll.readPose();
    }

    this.pieces.forEach((piece) => this.readPiece(piece));
    this.items.forEach((item) => this.readItem(item));
  }

  /** Everything that moves or can be hit by the player: anything with a place x, z. */
  findMoving(car, falling) {
    const moving = this.city.obstacles.filter(
      (obstacle) =>
        obstacle.body?.awake || (obstacle.gone && (!obstacle.done || isNear(car, obstacle))),
    );
    for (const { pose } of falling) {
      moving.push({ x: pose.root[0], z: pose.root[2] });
    }

    let lastFrom = null; // one piece of each stall is enough
    for (const { from, p, rigid } of this.pieces) {
      const place = { x: p[0], z: p[2] };
      if (from !== lastFrom && (!rigid.isSleeping() || isNear(car, place))) {
        lastFrom = from;
        moving.push(place);
      }
    }

    return moving;
  }

  /**
   * Makes loose whatever stands close enough to be bumped. Cars that still drive stay out of it
   * until something touches them.
   */
  addNear(moving) {
    for (const obstacle of this.city.obstacles) {
      const canMove = !obstacle.loose && (obstacle.body || obstacle.mass);
      const isClose = ({ x, z }) =>
        Math.abs(x - obstacle.x) < NEAR_MOVING && Math.abs(z - obstacle.z) < NEAR_MOVING;
      if (!canMove || !moving.some(isClose)) {
        continue;
      }

      if (obstacle.driven && !obstacle.body?.awake && !obstacle.gone) {
        const other = moving.find(
          (each) =>
            each !== obstacle &&
            each.body &&
            Math.hypot(each.x - obstacle.x, each.z - obstacle.z) < 5 &&
            touches(each, obstacle),
        );
        if (!other) {
          continue;
        }

        if (obstacle.body) {
          obstacle.body.awake = true;
        } else {
          obstacle.gone = { vx: other.body.vx, vz: other.body.vz, t: 0 };
        }
      }

      this.add(obstacle);
    }
  }

  /** Hands over what the player's bumper did since the last step. */
  startMoving(item) {
    const { isCar, obstacle } = item;
    if (isCar) {
      takeOverCar(item);
    } else if (obstacle.gone && !item.wasHit) {
      item.wasHit = true;
      item.rigid.wakeUp();
      if (obstacle.firm && obstacle.gone.push) {
        this.hitFirm(item);
      } else if (obstacle.kind === 'scooter' && obstacle.gone.push) {
        hitScooter(this, item);
      } else {
        throwUp(item);
      }
    }
  }

  /** A stall gets the whole blow at the height of the bumper. */
  hitFirm(item) {
    const { push, x, z } = item.obstacle.gone;
    item.rigid.applyImpulseAtPoint(
      { x: push[0], y: 0, z: push[1] },
      { x, y: this.city.ground(x, z) + 0.62, z },
      true,
    );
    spill(this, item);
  }

  /**
   * What is pushed pushes back, so that a bench between the bumper and a house stops the car and
   * does not end up inside it. A scooter also bends.
   */
  pushBack(item, car) {
    if (item.below) {
      return;
    }

    const contact = this.contactWithBumper(item.rigid);
    if (!contact) {
      item.held = Math.max(0, (item.held || 0) - STEP);
      return;
    }

    const { at, impulseX, impulseZ } = contact;
    const { mass } = car.spec;
    const isScooter = item.obstacle.kind === 'scooter';
    const impulse = Math.hypot(impulseX, impulseZ);
    const force = impulse / STEP;
    const most = isScooter || item.obstacle.firm ? 9000 : 60 * mass;
    const share = Math.min(1, most / force);
    const lever = (at[2] - car.position[2]) * impulseX - (at[0] - car.position[0]) * impulseZ;
    car.velocity[0] -= (impulseX * share) / mass;
    car.velocity[2] -= (impulseZ * share) / mass;
    car.angularVelocity[1] -= (lever * share) / car.inertia[1];
    if (isScooter) {
      bend(this, item, force, at, [impulseX / impulse, impulseZ / impulse], car, STEP);
    }
  }

  /** What the bumper did to a thing in the last step, and where on average. Null if nothing. */
  contactWithBumper(rigid) {
    let total = 0;
    let impulseX = 0;
    let impulseZ = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < rigid.numColliders(); i++) {
      this.world.contactPair(this.bumper, rigid.collider(i), (manifold, isFlipped) => {
        const normal = manifold.normal();
        const sign = isFlipped ? -1 : 1;
        for (let k = 0; k < manifold.numSolverContacts(); k++) {
          const impulse = manifold.contactImpulse(k) || 0;
          const point = manifold.solverContactPoint(k);
          if (impulse > 0 && point) {
            impulseX += normal.x * sign * impulse;
            impulseZ += normal.z * sign * impulse;
            x += point.x * impulse;
            y += point.y * impulse;
            z += point.z * impulse;
            total += impulse;
          }
        }
      });
    }

    if (!(total > 0) || Math.hypot(impulseX, impulseZ) < 1e-4) {
      return null;
    }

    return { impulseX, impulseZ, at: [x / total, y / total, z / total] };
  }

  /** The car climbs over a thing ("below"), or bumps into it again. */
  letUnderCar(item, below) {
    const { rigid } = item;
    item.below = below;
    item.held = 0;
    item.since = 0; // seconds
    for (let i = 0; i < rigid.numColliders(); i++) {
      rigid.collider(i).setCollisionGroups(below ? HITS.thingsUnderCar : HITS.things);
    }
  }

  /** The player's car is a moving block in here that shoves light things and people along. */
  movePlayer(car) {
    const [x, y, z] = car.position;
    const [turnX, turnY, turnZ, turnW] = car.rotation;
    const place = { x, y, z };
    const turn = { x: turnX, y: turnY, z: turnZ, w: turnW };
    if (!this.player) {
      this.addPlayer(car);
    }

    if (!this.player.isEnabled()) {
      this.player.setEnabled(true);
      this.player.setTranslation(place, false);
      this.player.setRotation(turn, false);
    }

    this.player.setNextKinematicTranslation(place);
    this.player.setNextKinematicRotation(turn);
  }

  addPlayer({ position, spec }) {
    const { ColliderDesc, RigidBodyDesc } = this.rapier;
    this.player = this.world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased().setTranslation(...position),
    );
    this.bumper = this.world.createCollider(
      ColliderDesc.cuboid(spec.width / 2, 0.2, spec.length / 2)
        .setTranslation(0, 0.42 - spec.cgHeight, spec.bodyBack || 0)
        .setFriction(0.3)
        .setCollisionGroups(HITS.playerThings),
      this.player,
    );
    this.world.createCollider(
      ColliderDesc.convexHull(carOutline(spec))
        .setFriction(0.35)
        .setRestitution(0.1)
        .setCollisionGroups(HITS.playerPeople),
      this.player,
    );
  }

  readPiece(piece) {
    const { rigid } = piece;
    if (rigid.isSleeping()) {
      return;
    }

    const { city } = this;
    Object.assign(piece, poseOf(rigid), { moved: true });
    const [x, y, z] = piece.p;
    if (y < city.smooth(x, z) - 0.5) {
      rigid.setTranslation({ x, y: city.ground(x, z) + 0.2, z }, true); // fell through the ground
    }
  }

  readItem(item) {
    const { isCar, obstacle, rigid } = item;
    const isAtRest = rigid.isSleeping();
    if (isAtRest && !obstacle.body?.awake && (!obstacle.gone || obstacle.done)) {
      return;
    }

    if (isCar) {
      readCar(item);
    } else {
      this.readThing(item, isAtRest);
    }

    obstacle.pose = poseOf(rigid);
  }

  readThing(item, isAtRest) {
    const { obstacle, rigid } = item;
    const { x, z } = rigid.translation();
    if (!obstacle.gone && Math.hypot(x - item.x, z - item.z) > 0.04) {
      obstacle.gone = { vx: 0, vz: 0, t: 0 }; // something else pushed it
      item.wasHit = true;
    }

    if (obstacle.gone) {
      spill(this, item);
      obstacle.done = isAtRest;
      obstacle.x = x;
      obstacle.z = z;
    }
  }

  free() {
    this.world.free();
    for (const { obstacle } of this.items) {
      obstacle.loose = null;
    }
  }
}

function heightField(city, rows, columns) {
  const [x0, z0] = city.def.bounds;
  const heights = new Float32Array((rows + 1) * (columns + 1));
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const height = city.ground(x0 + row * GRID, z0 + column * GRID);
      heights[column + row * (columns + 1)] = height;
    }
  }

  return heights;
}

const isNear = (car, { x, z }) =>
  Math.abs(x - car.position[0]) < NEAR_CAR && Math.abs(z - car.position[2]) < NEAR_CAR;

/** Vehicle.js pushed a parked car: does the same to it in here. */
function takeOverCar(item) {
  const { obstacle, rigid } = item;
  const { body } = obstacle;
  const change =
    Math.abs(body.vx - item.vx) + Math.abs(body.vz - item.vz) + Math.abs(body.w - item.w);
  if (change > 1e-6) {
    const speed = rigid.linvel();
    const spin = rigid.angvel();
    rigid.setLinvel({ x: body.vx, y: speed.y, z: body.vz }, true);
    rigid.setAngvel({ x: spin.x, y: -body.w, z: spin.z }, true);
  }

  if (obstacle.x !== item.x || obstacle.z !== item.z) {
    const { x, y, z } = rigid.translation();
    rigid.setTranslation({ x: x + obstacle.x - item.x, y, z: z + obstacle.z - item.z }, true);
  }
}

function readCar(item) {
  const { obstacle, rigid } = item;
  const { body } = obstacle;
  const { x, z } = rigid.translation();
  const speed = rigid.linvel();
  const spin = rigid.angvel();
  const isAtRest = rigid.isSleeping();
  const isSlow = Math.hypot(speed.x, speed.z) < 0.05 && Math.abs(spin.y) < 0.05;
  item.still = isSlow ? (item.still || 0) + STEP : 0; // seconds
  body.awake = !(isAtRest || item.still > 0.5);
  if (!body.awake && !isAtRest) {
    rigid.sleep();
  }

  Object.assign(item, {
    x,
    z,
    vx: body.awake ? speed.x : 0,
    vz: body.awake ? speed.z : 0,
    w: body.awake ? -spin.y : 0,
  });
  Object.assign(obstacle, { x, z, a: headingOf(rigid.rotation()), moved: true });
  Object.assign(body, { vx: item.vx, vz: item.vz, w: item.w });
}

/** A light thing hops away from the bumper and tumbles. */
function throwUp({ obstacle, rigid }) {
  const { vx, vz } = obstacle.gone;
  const heading = obstacle.a || 0;
  const isTwoWheeler = obstacle.kind === 'scooter' || obstacle.kind === 'bike';
  const toLeft = (obstacle.z * 5) % 2 < 1; // to one side or the other, by where it stands
  const tip = isTwoWheeler ? 2.4 * (toLeft ? -1 : 1) : 0;
  rigid.setLinvel({ x: vx * 1.1, y: 1, z: vz * 1.1 }, true);
  rigid.setAngvel(
    {
      x: vz * 1.1 + Math.sin(heading) * tip,
      y: ((Math.abs(obstacle.x * 7) % 2) - 1) * 1.5,
      z: -vx * 1.1 - Math.cos(heading) * tip,
    },
    true,
  );
}

/**
 * What is wedged between the car and a wall may not shoot off like a cork: nothing leaves faster
 * than the blow can explain.
 */
function limitSpeed(item, car) {
  const { rigid } = item;
  const { x, y, z } = rigid.linvel();
  const speed = Math.hypot(x, z);
  const carSpeed = Math.hypot(car.velocity[0], car.velocity[2]);
  const most = Math.max(3, carSpeed * 1.5, item.speed || 0);
  item.speed = Math.min(most, speed);
  if (speed > most || y >= 4) {
    const share = Math.min(1, most / (speed || 1));
    rigid.setLinvel({ x: x * share, y: Math.min(y, 4), z: z * share }, true);
  }
}

/** Starts over with an undamaged town. Without the library there is nothing to start. */
function start(city) {
  if (!library) {
    return null;
  }

  city.loose = new Loose(city);
  return city.loose;
}

export { useLibrary, start, library };
