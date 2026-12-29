// Puts loose things where the other phone of an online match has them, see traffic/same-town.js.
// "loose" is the Loose of crash.js.

import { headingTurn } from './rapier-turns.js';

const NEAR = 2; // metres: this far off a thing is hurried to its place, farther away it jumps
const HURRY = 2.5; // metres per second for each metre it is off

const vector = ([x, y, z]) => ({ x, y, z });
const quaternion = ([x, y, z, w]) => ({ x, y, z, w });

/** Something that is not loose yet, but is on the other phone. */
function makeLoose(loose, obstacle, [vx, , vz]) {
  const item = obstacle.loose || loose.add(obstacle);
  if (!obstacle.body) {
    obstacle.gone ??= { vx, vz, t: 0 };
    obstacle.done = false;
    item.wasHit = true; // nobody here gives it the first push
  }

  return item;
}

/** It moves: "place", "turn", "speed" and "spin" are lists of numbers. */
function moveThing(loose, obstacle, { place, turn, speed, spin }) {
  const item = makeLoose(loose, obstacle, speed);
  const { rigid } = item;
  const now = rigid.translation();
  const off = [place[0] - now.x, place[1] - now.y, place[2] - now.z];
  const isNear = Math.hypot(...off) < NEAR;
  if (!isNear) {
    rigid.setTranslation(vector(place), true);
  }

  rigid.setRotation(quaternion(turn), true);
  const hurry = isNear ? HURRY : 0;
  const [vx, vy, vz] = speed;
  rigid.setLinvel({ x: vx + off[0] * hurry, y: vy, z: vz + off[2] * hurry }, true);
  rigid.setAngvel(vector(spin), true);
  if (obstacle.body) {
    obstacle.body.awake = true;
    item.still = 0;
  }

  loose.readItem(item);
}

/** It lies still there. */
function layThing(loose, obstacle, { place, turn }) {
  const item = makeLoose(loose, obstacle, [0, 0, 0]);
  const { rigid } = item;
  rigid.setTranslation(vector(place), true);
  rigid.setRotation(quaternion(turn), true);
  rigid.setLinvel(vector([0, 0, 0]), true);
  rigid.setAngvel(vector([0, 0, 0]), true);
  loose.readItem(item);
  rigid.sleep();
  item.falls = 0;
  if (obstacle.body) {
    Object.assign(obstacle.body, { awake: false, vx: 0, vz: 0, w: 0 });
    Object.assign(item, { vx: 0, vz: 0, w: 0 });
  } else {
    obstacle.done = true;
  }
}

/** Nobody touched it on the other phone: back to where it stood, "home" is { x, z, a }. */
function putBack(loose, obstacle, home) {
  loose.drop(obstacle);
  Object.assign(obstacle, home);
  if (obstacle.body) {
    Object.assign(obstacle.body, { awake: false, vx: 0, vz: 0, w: 0 });
    obstacle.moved = true; // so that it is drawn there
    return;
  }

  const { w, x, y, z } = headingTurn(home.a || 0);
  obstacle.gone = null;
  obstacle.done = false;
  obstacle.pose = { p: [home.x, loose.city.ground(home.x, home.z), home.z], q: [x, y, z, w] };
}

/** Where a loose thing is: [place, turn, speed, spin], the last two only while it moves. */
function readThing({ loose: item }) {
  const { rigid } = item;
  const list = ({ x, y, z }) => [x, y, z];
  const { x, y, z, w } = rigid.rotation();
  const isMoving = !rigid.isSleeping();
  return [
    list(rigid.translation()),
    [x, y, z, w],
    ...(isMoving ? [list(rigid.linvel()), list(rigid.angvel())] : []),
  ];
}

export { layThing, moveThing, putBack, readThing };
