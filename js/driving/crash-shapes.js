// The shapes that the crash library knows of the things in the streets, and who can hit whom.

import { SCOOTER } from './crash-scooter.js';

// Who can hit whom. Rapier wants the own group in the upper and the others in the lower 16 bits.
const WALLS = 1;
const THINGS = 2;
const CARS = 4;
const PLAYER = 8;
const PEOPLE = 16;
const groups = (own, others) => (own << 16) | others;
const HITS = {
  walls: groups(WALLS, THINGS | CARS | PEOPLE),
  cars: groups(CARS, WALLS | THINGS | CARS | PEOPLE),
  things: groups(THINGS, WALLS | THINGS | CARS | PLAYER | PEOPLE),
  thingsUnderCar: groups(THINGS, WALLS | THINGS | CARS | PEOPLE), // the player drives over them
  playerThings: groups(PLAYER, THINGS),
  playerPeople: groups(PLAYER, PEOPLE),
  people: groups(PEOPLE, WALLS | THINGS | CARS | PLAYER),
};

const HEAVIEST = 95; // kilograms a light thing can weigh

// Light things: boxes [x, y, z, half sizes, kilograms if they are not all alike], or a cylinder
// [y, half height, radius].
const SHAPES = {
  stall: {
    boxes: [
      [0, 0.38, 0, 1.25, 0.38, 0.52, 70],
      [0, 2.18, -0.1, 1.3, 0.12, 0.8, 13],
      [-1.23, 1.4, -0.05, 0.03, 0.65, 0.6, 6],
      [1.23, 1.4, -0.05, 0.03, 0.65, 0.6, 6],
    ],
  },
  parcel: { boxes: [[0, 0, 0, 0.2, 0.12, 0.15]] },
  barrier: {
    boxes: [
      [0, 0.84, 0, 0.62, 0.09, 0.03],
      [-0.47, 0.42, 0, 0.03, 0.42, 0.16],
      [0.47, 0.42, 0, 0.03, 0.42, 0.16],
    ],
  },
  warning: {
    boxes: [
      [0, 0.9, 0, 0.28, 0.24, 0.02],
      [0, 0.4, -0.05, 0.2, 0.4, 0.15],
    ],
  },
  barrow: {
    boxes: [
      [0, 0.5, -0.05, 0.28, 0.14, 0.42],
      [0, 0.2, 0, 0.2, 0.2, 0.55],
    ],
  },
  chair: {
    boxes: [
      [0, 0.24, 0, 0.19, 0.23, 0.19],
      [0, 0.68, 0.18, 0.18, 0.24, 0.03],
    ],
  },
  crate: { boxes: [[0, 0.17, 0, 0.3, 0.17, 0.22]] },
  board: { boxes: [[0, 0.45, 0, 0.27, 0.45, 0.18]] },
  bicycle: { boxes: [[0, 0.5, 0, 0.08, 0.42, 0.8]] },
  bench: {
    boxes: [
      [0, 0.22, 0, 0.74, 0.22, 0.2],
      [0, 0.66, 0.2, 0.74, 0.2, 0.03],
    ],
  },
  bin: { drum: [0.36, 0.36, 0.19], boxes: [] },
  bike: { boxes: [[0, 0.5, 0, 0.08, 0.42, 0.8]] },
  pot: { drum: [0.21, 0.21, 0.23], boxes: [[0, 0.78, 0, 0.16, 0.25, 0.16]] },
  table: {
    boxes: [
      [0, 0.37, 0, 0.4, 0.37, 0.4],
      [0, 2.35, 0, 0.5, 0.22, 0.5],
    ],
  },
};

/** Gives a rigid body its shapes one by one: a collider description, kilograms, friction. */
function makeAdder(world, rigid, hits) {
  return (shape, mass, friction) =>
    world.createCollider(
      shape.setMass(mass).setFriction(friction).setRestitution(0.12).setCollisionGroups(hits),
      rigid,
    );
}

/** A low body and a cabin on four tyres that drag along the road with the given grip. */
function addCarShape(rapier, world, rigid, { hx, hz, body }, grip) {
  const { ColliderDesc, CoefficientCombineRule } = rapier;
  const add = makeAdder(world, rigid, HITS.cars);
  const TYRE = 0.2;
  add(ColliderDesc.cuboid(hx, 0.2, hz).setTranslation(0, 0.48, 0), body.m * 0.8, 0.3);
  add(
    ColliderDesc.cuboid(hx * 0.76, 0.24, hz * 0.5).setTranslation(0, 0.95, 0.1),
    body.m * 0.08,
    0.3,
  );
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const tyre = ColliderDesc.ball(TYRE).setTranslation(
        side * (hx - TYRE),
        TYRE,
        end * hz * 0.62,
      );
      add(tyre, body.m * 0.03, grip).setFrictionCombineRule(CoefficientCombineRule.Min);
    }
  }
}

function addScooterShape(rapier, world, rigid) {
  const { ColliderDesc } = rapier;
  const add = makeAdder(world, rigid, HITS.things);
  for (const [middle, halfSizes, mass] of SCOOTER.parts) {
    add(ColliderDesc.cuboid(...halfSizes).setTranslation(...middle), mass, 0.55);
  }

  const lyingOnItsSide = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
  for (const [middle, mass] of SCOOTER.wheels) {
    const wheel = ColliderDesc.cylinder(0.03, 0.2)
      .setRotation(lyingOnItsSide)
      .setTranslation(...middle);
    add(wheel, mass, 0.95);
  }
}

function addThingShape(rapier, world, rigid, { hx, hz, kind, mass }) {
  const { ColliderDesc } = rapier;
  const { boxes, drum } = SHAPES[kind] || { boxes: [[0, 0.4, 0, hx, 0.4, hz]] };
  const add = makeAdder(world, rigid, HITS.things);
  const massOfEach = Math.min(mass, HEAVIEST) / (boxes.length + (drum ? 1 : 0));
  if (drum) {
    const [y, halfHeight, radius] = drum;
    add(ColliderDesc.cylinder(halfHeight, radius).setTranslation(0, y, 0), massOfEach, 0.6);
  }

  for (const [x, y, z, halfX, halfY, halfZ, ownMass] of boxes) {
    const box = ColliderDesc.cuboid(halfX, halfY, halfZ).setTranslation(x, y, z);
    add(box, ownMass ?? massOfEach, 0.5);
  }
}

/** The outline of the player's car, so that people roll up over the hood. */
function carOutline({ cgHeight, bodyBack = 0, height = 1.35, length, width }) {
  const halfWidth = width / 2;
  const halfLength = length / 2;
  const points = [];
  for (const [y, side, front, back] of [
    [0.32, halfWidth, halfLength, halfLength],
    [height * 0.58, halfWidth * 0.95, halfLength * 0.94, halfLength * 0.96],
    [height * 0.97, halfWidth * 0.72, halfLength * 0.12, halfLength * 0.62],
  ]) {
    for (const x of [-side, side]) {
      points.push(x, y - cgHeight, -front + bodyBack, x, y - cgHeight, back + bodyBack);
    }
  }

  return new Float32Array(points);
}

export { HITS, addCarShape, addScooterShape, addThingShape, carOutline };
