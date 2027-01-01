// Draws one picture: moves everything you see to where the simulation says it is, then renders.

import { moveWipers } from '../picture/cars/wipers.js';
import { shaderValues } from '../picture/shader-values.js';
import * as Sound from '../sound/sound.js';
import { updateAirAndWater } from './air-and-water.js';
import { camera, renderer, scene, addFilmFinish, closeHoles } from './graphics.js';
import { carPlace, moveCamera } from './camera.js';
import { input } from './controls.js';
import { updateDashboard } from './dashboard.js';
import { game } from './state.js';

const TAIL_LAMP = 7; // its place in the list of lamps that shine on wet stones
const tailLight = new THREE.Vector3();

function draw(dt) {
  const { car, city, clock, traffic, town } = game;
  const isDriving = game.mode === 'drive';
  const isMoving = isDriving || game.mode === 'replay';
  moveWipers(dt, game.pick.weather);
  updateAirAndWater(dt);
  updateCar(dt);
  game.rival?.update(dt, car.position);
  game.parkedCars.follow(city);
  game.parkedCars.show(town.visibility.sees, camera.position);
  if (city.moreParked) {
    game.moreParkedCars.follow(city);
    game.moreParkedCars.show(town.visibility.sees, camera.position);
  }

  game.deliveryTrucks.follow();
  game.deliveryTrucks.show(town.visibility.sees, camera.position);
  town.movingDoors.update(traffic.errands.places, dt);
  game.crowd.update(dt, camera.position, town.visibility.sees);
  game.windowLife.update(dt, car, isMoving);
  moveCamera(dt);
  shineTailLight();
  town.update(clock, carPlace, camera.position);
  game.mistyAir.update(dt, camera.position, game);
  town.railway?.update(traffic.railway, dt, camera.position);
  town.tram?.update(traffic.tram, dt, camera.position, town.visibility.sees);
  town.loopTram?.update(traffic.loopTram, dt, camera.position, town.visibility.sees);
  const brightness = town.isDark ? 0.52 : 0.72;
  game.guide.update(dt, car, isDriving, brightness);
  if (isDriving) {
    updateDashboard();
  }

  renderer.render(scene, camera);
  closeHoles();
  addFilmFinish();
}

function updateCar(dt) {
  const { car, carModel, damage, gestures, mode, turnSignals } = game;
  carModel.update(car, dt, input.gear, gestures);
  const splinters = carModel.damage.follow(damage, car, dt);
  if (splinters) {
    Sound.shatter({ x: car.position[0], z: car.position[2] }, splinters);
  }

  Sound.scrape(carModel.damage.exhaust.scraping);
  const side = mode === 'drive' || mode === 'replay' ? turnSignals.step(dt, car) : 0;
  const hasClicked = carModel.signal(dt, side);
  if (hasClicked) {
    carModel.lamp = !carModel.lamp;
    Sound.relay(carModel.lamp);
  }
}

/** The tail lights of the player's car on wet stones, seen from behind. */
function shineTailLight() {
  const { car, carModel, town } = game;
  const { quaternion, position } = carModel.root;
  const { uLamps, uTint } = shaderValues;
  const isWetNight = town.isDark && game.pick.weather === 'rain';
  let strength = 0;
  if (isWetNight) {
    const back = tailLight.set(0, 0, 1).applyQuaternion(quaternion);
    const behind =
      back.x * (camera.position.x - car.position[0]) +
      back.z * (camera.position.z - car.position[2]);
    strength =
      Math.min(0.6, carModel.lamps.brightest('tail') * 0.35) * Math.max(0, Math.min(1, behind / 2));
  }

  tailLight
    .set(0, 0.55 - car.spec.cgHeight, car.spec.length * 0.42)
    .applyQuaternion(quaternion)
    .add(position);
  uLamps.value[TAIL_LAMP].set(tailLight.x, tailLight.y, tailLight.z, strength);
  uTint.value[TAIL_LAMP].setRGB(1, 0.1, 0.05);
}

export { draw };
