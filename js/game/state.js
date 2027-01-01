// What is going on right now. The files in this folder share this one object: the town is put into
// it by build-town.js, a drive changes it in drive.js, and the camera and the instruments read it.

import * as City from '../town/city.js';

const game = {
  mode: 'menu', // 'menu' on the start screen, 'drive', 'over' on the result card, or 'replay'
  loading: false, // the town is being built
  clock: 0, // seconds this page has been playing, on the start screen too
  view: 0, // which camera, see camera.js

  pick: null, // car, weather and time of day the town was built for

  // The job, the way there and the bay. Each car has a scenario of its own.
  scenario: null,
  path: null, // corners of the way, [x, z]
  pathDistances: null, // metres driven at each corner

  // How it is going: time, hits and everything else that counts. See newRun in build-town.js.
  run: null,
  stats: null, // of this drive, see drive-stats.js
  result: null, // the last score
  recording: null, // of this drive, see recording.js

  // While a recorded drive is shown, see replay.js.
  watching: null, // { recording, pick }
  playback: null,
  filmCameras: null,

  // The town: city is the ground and walls as the car feels them, town is what you see.
  city: null,
  town: null,
  traffic: null,

  // An online match, see match.js, and the other player's car in it, see rival-view.js.
  match: null,
  rival: null,

  car: null, // how it moves
  damage: null, // what crashes have done to it, see driving/damage.js
  carModel: null, // what you see of it
  gestures: null, // of the player's driver
  turnSignals: null, // the player's driver at the lever
  hourBell: null,

  // Other things you see.
  parkedCars: null,
  moreParkedCars: null,
  deliveryTrucks: null,
  crowd: null,
  exhaust: null,
  mistyAir: null, // beams of light and mist, see misty-air.js
  splashes: null,
  newspapers: null,
  windowLife: null,
  guide: null, // the line on the road, see guide.js
};

const scenarioOf = (carId) => City.SCENARIOS.find((scenario) => scenario.cars.includes(carId));

/** Choosing the car chooses the scenario. */
function chooseScenario(carId) {
  const scenario = scenarioOf(carId) || City.SCENARIOS[0];
  if (scenario === game.scenario) {
    return;
  }

  const { path } = scenario;
  const distances = [0];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i];
    const [lastX, lastZ] = path[i - 1];
    distances.push(distances[i - 1] + Math.hypot(x - lastX, z - lastZ));
  }

  Object.assign(game, { scenario, path, pathDistances: distances });
}

chooseScenario();

export { game, chooseScenario, scenarioOf };
