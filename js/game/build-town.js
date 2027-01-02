// Builds the town for the chosen car, weather and time of day, and puts the car at the red light.

import * as Cargo from '../driving/cargo.js';
import { CARS, TIMES, WEATHER, weatherOf } from '../driving/cars.js';
import * as Crash from '../driving/crash.js';
import { Damage } from '../driving/damage.js';
import { RivalCar } from '../driving/rival-car.js';
import { Vehicle } from '../driving/vehicle.js';
import { Crowd } from '../people/crowd.js';
import { Temper } from '../people/driver-gestures.js';
import { WindowLifeView } from '../people/window-life-view.js';
import { DeliveryTrucks, kitFor } from '../picture/cars/delivery-trucks.js';
import { ParkedCars } from '../picture/cars/parked-cars.js';
import { PlayerCar } from '../picture/cars/player-car.js';
import { Exhaust } from '../picture/exhaust.js';
import { drawStreetPicture, reflectStreet } from '../picture/reflections.js';
import { Splashes } from '../picture/splashes.js';
import { Newspapers } from '../scenery/newspapers.js';
import { TownView } from '../scenery/town-view.js';
import { HourBell } from '../sound/church-bells.js';
import { dice } from '../numbers.js';
import * as City from '../town/city.js';
import { addDeliveries } from '../town/deliveries.js';
import { addMoreParkedCars, moreParked } from '../town/more-parked-cars.js';
import { addStreetServices } from '../town/street-services.js';
import { townBeforeStation } from '../town/town-before-station.js';
import { townBeforeTramway } from '../town/town-before-tramway.js';
import { Line } from '../traffic/line.js';
import { keepOffKerbs } from '../traffic/off-the-kerb.js';
import { Traffic } from '../traffic/traffic.js';
import { SignalHabit } from '../traffic/turn-signals.js';
import { applyView, restartCamera } from './camera.js';
import { resetControls } from './controls.js';
import { updateDashboard } from './dashboard.js';
import { draw } from './draw.js';
import { camera, fitToWindow, levelKey, renderer, restartFrameCount, scene } from './graphics.js';
import { DriveStats } from './drive-stats.js';
import { Guide } from './guide.js';
import { MistyAir, headlightsOf } from './misty-air.js';
import { Recording } from './recording.js';
import { RivalView } from './rival-view.js';
import { settings } from './settings.js';
import { clearSkidMarks } from './skid-marks.js';
import { chooseScenario, game } from './state.js';

const LONGEST_STEP = 28; // milliseconds of building before the loading bar is drawn again
const LONGEST_SHADER_WAIT = 6000; // milliseconds
const MATCH_LANES = [129.8, 128]; // x of the two cars at the light in an online match
const BEAM_GAP = 0.04; // metres between a headlight and where its beam starts

const $ = (id) => document.getElementById(id);
const environmentMaker = new THREE.PMREMGenerator(renderer);
let environment; // what shiny things mirror: sky, houses, stones
let streetPicture; // the same in more detail, for the cars
let builtFor = ''; // the conditions the town that stands there was built for
let leftovers = []; // functions that free the materials of towns that are gone
let luck; // what is left to chance in this drive

/** The seed for traffic and people, and when the light turns green. A replay uses the same again. */
const throwDice = () => ({
  seed: 1 + Math.floor(Math.random() * 2147483645),
  green: Math.round(4200 + Math.random() * 1400) / 1000, // seconds
});

/**
 * Everything from the ground up, in pieces: it stops between two steps, and then says how far it
 * has come (0 to 1). The houses are only built again when the conditions have changed.
 */
function* build() {
  const pick = game.watching?.pick ?? game.match?.pick ?? { ...settings.pick };
  game.pick = pick;
  const conditions = pick.weather + pick.time + levelKey();
  chooseScenario(pick.car);
  const { scenario } = game;
  luck = game.watching?.recording ?? game.match?.luck ?? throwDice();
  game.city?.loose?.free();
  game.city = cityFor(scenario.city, pick);
  if (conditions !== builtFor || game.town?.used) {
    yield* buildScenery(conditions);
  }

  if (luck.hasStationPlot === false) {
    game.city = cityFor(townBeforeStation, pick);
  } else if (luck.hasTownTram === false) {
    game.city = cityFor(townBeforeTramway, pick);
  }

  for (const { parked } of game.city.deliveries) {
    yield 0.97;
    kitFor(parked.type, parked.paint);
  }

  if (game.guide) {
    yield 0.98;
  }

  resetScenery();
  addTrafficAndPeople();
  addEffects();
  addCar();
  addRival();
  startOver();
}

/** The town with what stands in its streets in this drive. */
function cityFor(def, { time, weather }) {
  const city = City.makeCity(def, weatherOf(weather, luck.hasFirmerRain));
  if (luck.hasDeliveries !== false) {
    addDeliveries(city, luck.seed, TIMES[time].dark);
  }

  if (luck.hasComings !== false) {
    addMoreParkedCars(city);
  }

  if (luck.hasStreetServices !== false) {
    addStreetServices(city);
  }

  return city;
}

function* buildScenery(conditions) {
  const { pick } = game;
  const { city, scenario } = game;
  if (game.town) {
    scene.remove(game.town.root);
    leftovers.push(game.town.dispose());
    environment?.dispose();
    streetPicture?.dispose();
  }

  game.town = null;
  builtFor = '';
  yield 0;
  const view = new TownView(city, WEATHER[pick.weather], TIMES[pick.time], pick.weather, pick.time);
  const town = yield* view.build();
  game.town = town;
  builtFor = conditions;
  scene.add(town.root);
  yield 0.97;
  scene.fog = new THREE.FogExp2(town.sky.haze, town.weather.fog);
  scene.background = town.sky.haze;
  streetPicture = drawStreetPicture(environmentMaker, {
    dome: town.sky.dome,
    clear: { clear: 1, snow: 0.2 }[pick.weather] ?? 0,
    dark: town.isDark,
    wet: pick.weather === 'rain',
    snow: pick.weather === 'snow',
  });
  environment = environmentMaker.fromScene(makeSurroundings(town, pick.weather), 0.03, 1, 1000);
  scene.environment = environment.texture;
  if (!game.parkedCars) {
    game.parkedCars = new ParkedCars(scenario.city.parked, CARS, city);
    game.moreParkedCars = new ParkedCars(moreParked, CARS, city);
    scene.add(game.parkedCars.group, game.moreParkedCars.group);
  }
}

/** What shines also mirrors the street: the sky, a ring of house colours, stones below. */
function makeSurroundings(town, weather) {
  const COLUMNS = 24;
  const ring = new THREE.CylinderGeometry(10, 10, 9, COLUMNS, 3, true);
  const { position } = ring.attributes;
  const plaster = ['#c79a62', '#b5745c', '#8d7355', '#d6c8a6', '#5d4c3a'];
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const column = Math.round(Math.atan2(position.getX(i), position.getZ(i)) * 3.8);
    const isFoot = position.getY(i) < -1;
    const brightness = town.isDark ? 0.05 : isFoot ? 0.28 : 0.5;
    color.set(plaster[((column % 5) + 5) % 5]).multiplyScalar(brightness);
    colors.push(color.r, color.g, color.b);
  }

  ring.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const houses = new THREE.Mesh(
    ring,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false }),
  );
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(10.5, COLUMNS).rotateX(-Math.PI / 2).translate(0, -1.2, 0),
    new THREE.MeshBasicMaterial({
      color: town.isDark ? '#0b0c10' : weather === 'snow' ? '#c9ced4' : '#5b564e',
      toneMapped: false,
    }),
  );
  const sky = new THREE.Mesh(town.sky.dome.geometry, town.sky.dome.material);
  return new THREE.Scene().add(sky, houses, ground);
}

/** Puts back in place what the last drive knocked over, opened or moved. */
function resetScenery() {
  const { city, moreParkedCars, parkedCars, scenario, town } = game;
  town.bay.draw(scenario.bay);
  Crash.start(city);
  town.restore(city);
  parkedCars.follow(city, true);
  moreParkedCars.group.visible = !!city.moreParked; // not in replays of older drives
  if (city.moreParked) {
    moreParkedCars.follow(city, true);
  }

  parkedCars.removeTickets();
  town.movingDoors.closeAll();
  city.doors = town.houseDoors;
}

function addTrafficAndPeople() {
  const { city, town } = game;
  if (game.crowd) {
    scene.remove(game.crowd.root);
    game.crowd.dispose();
  }

  const keepsAside = luck.peopleKeepAside !== false; // see game/recording.js
  game.traffic = new Traffic(city, CARS, dice(luck.seed), { keepsAside });
  game.traffic.areCrashesMinded = luck.areCrashesMinded !== false;
  game.traffic.canHangOn = luck.canHangOn !== false;
  if (luck.hasBarbers === false) {
    game.traffic.leaveOutBarbers();
  } else if (luck.hasNewShops === false) {
    game.traffic.leaveOutNewShops();
  }

  if (luck.hasTownLights === false) {
    game.traffic.leaveOutTownLights();
  }

  if (luck.hasStationPlot === false) {
    game.traffic.leaveOutWorkers();
  }

  if (luck.hasMoreCars !== false) {
    game.traffic.addMoreCars();
  }

  if (town.isDark) {
    game.traffic.startNight(luck.shopsShutAtNight !== false);
  } else if (luck.hasMail !== false) {
    game.traffic.addMail();
  }

  if (luck.hasTramLoop !== false) {
    game.traffic.addLoopTram(luck.hasTramHalfway);
  }

  // They are not in a match: the two phones would have to agree on every one of them.
  const isRushHour = ['sunrise', 'sunset'].includes(game.pick.time);
  if (isRushHour && !game.match && luck.hasCommuters !== false) {
    game.traffic.addCommuters(game.pick.time);
  }

  if (luck.hasComings !== false) {
    game.traffic.addVisitors();
  }

  if (luck.hasClearKerbs !== false) {
    keepOffKerbs(game.traffic); // after everybody who drives has been added
  }

  if (luck.hasTownTram !== false) {
    game.traffic.addTownTram();
  }

  if (!game.match && luck.hasRounds !== false) {
    game.traffic.addRounds(town.isDark);
  }

  game.crowd = new Crowd(game.traffic, city, town.isDark, town.movingDoors);
  scene.add(game.crowd.root);
}

function addEffects() {
  const { city, scenario, town } = game;
  const { weather } = game.pick;
  const replace = (name, part, meshOf) => {
    if (game[name]) {
      scene.remove(meshOf(game[name]));
      game[name].dispose();
    }

    game[name] = part();
    scene.add(meshOf(game[name]));
  };

  replace(
    'deliveryTrucks',
    () => new DeliveryTrucks(city),
    (trucks) => trucks.group,
  );
  game.windowLife?.dispose();
  game.windowLife = new WindowLifeView(scene, city, town.windowPlaces, {
    isWet: weather === 'rain' || weather === 'snow',
    isDark: town.isDark,
  });
  replace(
    'exhaust',
    () => new Exhaust(weather, town.sky.haze, town.isDark),
    (exhaust) => exhaust.points,
  );
  replace(
    'mistyAir',
    () => new MistyAir(town, city, weather),
    (air) => air.root,
  );
  replace(
    'newspapers',
    () => new Newspapers(city, scenario.path, Object.values(scenario.city.traffic.lines), weather),
    (newspapers) => newspapers.mesh,
  );
  replace(
    'splashes',
    () => new Splashes(town, city),
    (splashes) => splashes.points,
  );
  replace(
    'guide',
    () =>
      new Guide(
        city,
        scenario.path,
        game.pathDistances,
        weather === 'snow' ? '#c9771e' : undefined,
      ),
    (guide) => guide.root,
  );
}

function addCar() {
  const { city, scenario, town } = game;
  const { pick } = game;
  const spec = CARS[pick.car];
  if (game.carModel) {
    scene.remove(game.carModel.root, game.carModel.damage.flying);
    game.carModel.dispose();
  }

  const { z, heading } = scenario.start;
  const x = game.match ? MATCH_LANES[game.match.seat] : scenario.start.x;
  game.car = new Vehicle(spec, city, x, z, heading);
  game.car.cargo = Cargo.make(spec);
  game.damage = new Damage(spec);
  const model = new PlayerCar(spec);
  model.hasLightsOn = town.isDark || pick.weather === 'fog' || pick.weather === 'rain';
  if (model.hasLightsOn) {
    model.materials.head.emissiveIntensity = 2.2;
  }

  if (town.isDark) {
    addHeadlights(model, spec);
  }

  game.carModel = model;
  scene.add(model.root, model.damage.flying);
}

/** In an online match: the other player's car, beside ours at the light. */
function addRival() {
  const { car, city, match, pick, rival, scenario, town, traffic } = game;
  if (rival) {
    scene.remove(rival.root, rival.model.damage.flying);
    rival.model.dispose();
    game.rival = null;
  }

  if (!match || game.watching) {
    return;
  }

  const { z, heading } = scenario.start;
  const rivalCar = new RivalCar(car.spec, city, MATCH_LANES[1 - match.seat], z, heading);
  traffic.startMatch(rivalCar);
  game.rival = new RivalView(rivalCar, {
    isDry: pick.weather !== 'rain' && pick.weather !== 'snow',
    hasLightsOn: town.isDark || pick.weather === 'fog' || pick.weather === 'rain',
  });
  scene.add(game.rival.root, game.rival.model.damage.flying);
}

/** They shine from just in front of the glass: further back they would light up the inside of the car. */
function addHeadlights(model, spec) {
  const headlights = headlightsOf(spec);
  const isSingle = headlights.length === 1; // one lamp in the middle
  for (const [x, height] of headlights) {
    const side = Math.sign(x);
    const angle = isSingle ? 0.58 : 0.5;
    const light = new THREE.SpotLight('#ffe2a8', isSingle ? 95 : 60, 38, angle, 0.7, 1.5);
    light.position.set(x, height, model.lamps.front - BEAM_GAP);
    light.target.position.set(side * 0.9, -0.5, -14);
    model.body.add(light, light.target);
    model.lamps.addBeam(side, light);
  }
}

/** Everything a run counts, at zero. */
const newRun = () => ({
  time: 0, // seconds since green
  wait: 0, // seconds at the red light
  green: luck.green, // when it turns green
  go: false, // it has turned green
  redLight: false, // drove off before that
  launched: false, // has touched the pedal
  struck: 0, // people who were hit
  hits: [], // walls and things, { speed, t, ... }
  lost: false, // a box fell off
  rough: 0, // seconds of hard braking and cornering
  walkTime: 0, // seconds with a wheel on the sidewalk
  finished: false, // parked
  toldToPark: false, // has been told about the P button
  toldTime: false, // has been told that the time is nearly up
});

function startOver() {
  const { car, scenario, town } = game;
  const { traffic: trafficPlan } = scenario.city;
  const { weather } = game.pick;
  clearSkidMarks();
  game.hourBell = new HourBell(scenario.city, game.pick.time);
  town.bell?.quaternion.identity();
  game.run = newRun();
  game.stats = new DriveStats();
  game.recording = game.watching ? null : new Recording(luck);
  $('tyres').classList.toggle('three', !!car.spec.threeWheels);
  resetControls();
  restartCamera();
  town.showSignals(game.traffic.allLights);
  applyView();
  const route = Object.assign(new Line(scenario.path), { meets: trafficPlan.meets });
  game.turnSignals = new SignalHabit(route);
  game.gestures = new Temper(weather !== 'rain' && weather !== 'snow');
  game.carModel.update(car, 0, 'D', game.gestures);
  reflectStreet(scene, streetPicture.texture);
  updateDashboard();
}

function freeLeftovers() {
  for (const free of leftovers.splice(0)) {
    free();
  }
}

/** Builds it all in one go. The page stands still meanwhile, so this is only for the tests. */
function buildAtOnce() {
  Array.from(build());

  freeLeftovers();
}

const nextFrame = () =>
  new Promise((resolve) => {
    if (document.hidden) {
      setTimeout(resolve); // a hidden page gets no frames
    } else {
      requestAnimationFrame(() => setTimeout(resolve));
    }
  });

let latestBuild = 0;
let whenBuilt = null;

/**
 * Builds it in small bites with a loading bar, so that the page never stands still. "then" runs
 * once it is done, just before the first picture. Whoever calls this again meanwhile starts it
 * over with the new choice.
 */
async function rebuild(then) {
  const thisBuild = ++latestBuild;
  const isOutdated = () => thisBuild !== latestBuild;
  const bar = $('busy');
  const showProgress = (part) => {
    bar.querySelector('i').style.transform = `scaleX(${part})`;
  };

  whenBuilt = then;
  game.loading = true;
  let lastPause = performance.now();
  let progress = 0;
  for (const step of build()) {
    if (step === undefined || performance.now() - lastPause <= LONGEST_STEP) {
      continue;
    }

    progress = Math.max(progress, step);
    bar.hidden = false;
    showProgress(progress * 0.9);
    await nextFrame();
    if (isOutdated()) {
      return;
    }

    lastPause = performance.now();
  }

  if (!bar.hidden) {
    showProgress(0.92);
    await nextFrame();
    if (isOutdated()) {
      return;
    }

    await prepareShaders();
    if (isOutdated()) {
      return;
    }

    showProgress(1);
  }

  game.loading = false;
  fitToWindow();
  const next = whenBuilt;
  whenBuilt = null;
  next?.();
  draw(0.001);
  freeLeftovers();
  restartFrameCount();
  bar.hidden = true;
}

/** Without this the first picture would take seconds on a phone. */
async function prepareShaders() {
  const place = new THREE.Vector3(...game.car.position);
  game.town.update(game.clock, place, camera.position);
  const tooLong = new Promise((resolve) => setTimeout(resolve, LONGEST_SHADER_WAIT));
  try {
    await Promise.race([renderer.compileAsync(scene, camera), tooLong]);
  } catch (error) {
    console.warn('Shaders come later', error);
  }
}

export { buildAtOnce, rebuild };
