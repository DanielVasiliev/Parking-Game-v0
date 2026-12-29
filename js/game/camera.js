// Where the camera is: beside the car on the start screen, then behind it, at the wheel or above.

import { camera, fitToWindow } from './graphics.js';
import * as Score from './score.js';
import { SeatLook } from './seat-look.js';
import { game } from './state.js';

const BEHIND = 0;
const AT_THE_WHEEL = 1;
const ABOVE = 2;
const FILM = 3; // only in a replay, see film-cameras.js

const carPlace = new THREE.Vector3();
const target = new THREE.Vector3();
const lean = new THREE.Vector3();
const NO_LEAN = new THREE.Vector3();
const seatLook = new SeatLook();
// The camera behind the car follows it with some delay.
let followHeading = 0;
const followPlace = new THREE.Vector3(); // 0, 0, 0 puts it in place at once

function restartCamera() {
  followHeading = game.car.heading;
  followPlace.set(0, 0, 0);
  seatLook.restart();
}

/** Shows the inside of the car when the camera is in it. */
function applyView() {
  game.carModel.showFromInside(game.view === AT_THE_WHEEL);
}

function setView(view) {
  game.view = view;
  seatLook.restart();
  applyView();
}

const nextView = () => {
  fitToWindow(); // the film cameras zoom
  setView((game.view + 1) % (game.mode === 'replay' ? 4 : 3));
};

function moveCamera(dt) {
  carPlace.set(...game.car.position);
  if (game.mode === 'menu') {
    lookAtParkedCar();
  } else if (game.view === FILM) {
    game.filmCameras?.update(dt, game.playback.seconds, game.car);
  } else if (game.view === AT_THE_WHEEL) {
    lookFromSeat(dt);
  } else {
    followCar(dt);
  }
}

function lookAtParkedCar() {
  const isUpright = innerWidth < innerHeight;
  const { x, y, z } = carPlace;
  const drift = Math.sin(game.clock * 0.15) * 0.25;
  camera.position.set(x - 1.9 + drift, y + 0.55, z + 5.3);
  if (isUpright) {
    camera.lookAt(x + 0.1, y - 0.35, z - 6);
  } else {
    camera.lookAt(x - 1.6, y + 0.75, z - 6);
  }
}

/** From the driver's seat, at rest in the car, see seat-look.js. */
function lookFromSeat(dt) {
  const { car, carModel } = game;
  const { spec } = car;
  const { ahead, look, nod, side, tilt } = carModel.jolt;
  const isReversing = car.direction < 0;
  seatLook.update(dt, car.heading, isReversing, carModel.jolt.limp);
  const { angle, shake } = seatLook;

  const carTurn = new THREE.Quaternion(...car.rotation);
  lean.copy(carModel.headShift ?? NO_LEAN).multiplyScalar(0.8 * shake);
  const eye = new THREE.Vector3(carModel.side, spec.height * 0.83 - spec.cgHeight, carModel.eye)
    .add(lean)
    .applyQuaternion(carTurn);
  camera.position.copy(carPlace).add(eye);

  const nodding = (ahead.x * 0.3 + nod.x * 0.45) * shake;
  const shaken = look.x * 0.6 * shake;
  if (isReversing) {
    target.set(0.1 + shaken, -0.35 + nodding, 1); // over the shoulder
  } else {
    target.set(Math.tan(angle) + shaken, -0.13 - nodding, -1);
  }

  target.applyQuaternion(carTurn).add(camera.position);
  camera.up.set((side.x * 0.3 + tilt.x * 0.4) * shake, 1, 0).applyQuaternion(carTurn);
  camera.lookAt(target);
  camera.up.set(0, 1, 0);
}

function followCar(dt) {
  const { car, city, scenario } = game;
  const { bay } = scenario;
  const isUpright = innerWidth < innerHeight;
  const isAbove = game.view === ABOVE;
  const isNearBay =
    Score.bayError(car, bay).near || Math.hypot(carPlace.x - bay.x, carPlace.z - bay.z) < 9;

  let turn = car.heading - followHeading;
  turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
  followHeading += turn * Math.min(1, dt * (2.2 + Math.abs(car.speed) * 0.35));
  const sin = Math.sin(followHeading);
  const cos = Math.cos(followHeading);

  const fullDistance = isAbove ? 4.4 : isUpright ? 6 : 5.4;
  const distance = isAbove ? fullDistance : distanceToWall(sin, cos, fullDistance);
  const height = isAbove ? 9.5 : isNearBay ? 4 : 2.25;
  const lift = height + (fullDistance - distance) * 0.55; // higher where it has to come closer
  const x = carPlace.x - sin * distance;
  const z = carPlace.z + cos * distance;
  const y = Math.max(carPlace.y + lift - car.spec.cgHeight, city.smooth(x, z) + 1);
  target.set(x, y, z);
  if (!followPlace.lengthSq()) {
    followPlace.copy(target);
  }

  followPlace.lerp(target, Math.min(1, dt * 7));
  camera.position.copy(followPlace);
  const ahead = isAbove ? 1.6 : 3.2;
  const lookUp = isAbove ? 0 : isUpright ? -0.2 : 0.5;
  camera.lookAt(carPlace.x + sin * ahead, carPlace.y + lookUp, carPlace.z - cos * ahead);
}

/** How far behind the car the camera can be without going into a house. */
function distanceToWall(sin, cos, farthest) {
  const HALF_WIDTH = 0.35;
  const isInside = (distance, side) =>
    game.city.inside(
      carPlace.x - sin * distance + cos * side,
      carPlace.z + cos * distance + sin * side,
    );
  for (let distance = 1.6; distance <= farthest; distance += 0.25) {
    if (isInside(distance, HALF_WIDTH) || isInside(distance, -HALF_WIDTH)) {
      return distance - 0.3;
    }
  }

  return farthest;
}

export {
  AT_THE_WHEEL,
  BEHIND,
  FILM,
  applyView,
  carPlace,
  moveCamera,
  nextView,
  restartCamera,
  setView,
};
