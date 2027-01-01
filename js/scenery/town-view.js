// Builds everything one sees of a town from its plan: ground, houses, shops, what stands in the
// street, sky and weather. Each part has a file of its own.

import { clamp, dice } from '../numbers.js';
import { sharpenTextures, textures } from '../picture/photo-textures.js';
import { photoMaterial } from '../picture/photo-material.js';
import { shaderValues } from '../picture/shader-values.js';
import { skipHidden } from '../picture/skip-hidden.js';
import { surveySky } from '../picture/sky-view.js';
import { withSurface } from '../picture/surfaces.js';
import { Visibility } from '../picture/visibility.js';
import { placeSigns } from '../town/direction-signs.js';
import { listHouses } from '../town/house-fronts.js';
import { placeRoundSigns } from '../town/round-signs.js';
import { moveBreeze } from './breeze.js';
import { makeCables } from './cables.js';
import { makeDirectionBoards } from './direction-boards.js';
import { FallingWeather, RainRings } from './falling-weather.js';
import { makeFlag } from './flag.js';
import { GasStation } from './gas-station/gas-station.js';
import { buildHouses } from './houses/house-rows.js';
import { buildHouseOverStreet } from './houses/house-over-street.js';
import { buildTenements } from './houses/tenements.js';
import { Lamplight } from './lamplight.js';
import { makeLandmark } from './landmarks/landmark.js';
import { Railcar } from './landmarks/railcar.js';
import { LiftTruck } from './lift-truck.js';
import { makeLitter } from './litter.js';
import { MovingDoors } from './moving-doors.js';
import { ParkingBay } from './parking-bay.js';
import { Paving } from './paving.js';
import { Grove } from './plants.js';
import { Potholes, cutTrench, earthMaterial } from './potholes.js';
import { makeRoadClosures } from './road-closures.js';
import { makeRoadPaint } from './road-paint.js';
import { sewerCaps } from './sewer-caps.js';
import { makeRoundSigns } from './round-sign-boards.js';
import { makeScaffolding } from './scaffolding.js';
import { makeShops } from './shops/shops.js';
import { Sidewalks } from './sidewalks.js';
import { SignalLamps } from './signal-lamps.js';
import { Sky } from './sky.js';
import { StreetServices } from './street-services/street-services.js';
import { StreetThings } from './street-things.js';
import { TrainingGround } from './training-ground/training-ground.js';
import { makeSleepers } from './tram/track-bed.js';
import { TramCar } from './tram/tram-car.js';
import { makeTramLine } from './tram/tram-line-things.js';
import { makeTrench } from './trench.js';
import { makeBackgroundTrees } from './trees/background-trees.js';
import { hangAcrossAlley, hangAtHouse } from './washing-lines.js';
import { wind } from './wind.js';

const T = THREE;
const WIND = { clear: 1, fog: 0.45, rain: 1.5, snow: 1.15 };
const SIGNAL_GLOW = { clear: 0.16, fog: 0.3, rain: 0.3, snow: 0.3 }; // by day
const SHOP_PIECE = 50; // metres; shops in the same piece of town share their meshes
const FORMER_THROWS = 254;
const BIRDS_EYE = 6; // metres above the ground: from here one looks down on the roofs

/** The same color, a little lighter or darker and warmer or colder. */
const uneven = (color, random, range = 0) =>
  new T.Color(color).offsetHSL((random() - 0.5) * 0.012, 0, (random() - 0.5) * range);

class TownView {
  /**
   * "weather" is one of WEATHER and "time" one of TIMES in js/driving/cars.js, and these are their
   * names.
   */
  constructor(city, weather, time, weatherName, timeName) {
    this.city = city;
    this.weather = weather;
    this.weatherName = weatherName;
    this.timeName = timeName;
    this.isDark = !!time.dark;
    this.conditions = {
      isDark: this.isDark,
      isSnowy: weatherName === 'snow',
      isWet: weatherName === 'rain',
    };
    this.root = skipHidden(new T.Group());
    this.random = dice(city.def.seed); // for the town as a whole
    this.sky = new Sky(time, weatherName);
    this.movements = []; // functions of the time, for what moves by itself
    this.lights = []; // lamps and shop windows
    // The houses fill these while they are built.
    this.shops = [];
    this.houseDoors = [];
    this.windowPlaces = []; // where women at the windows can appear
  }

  /**
   * Takes a second or more, so it stops now and then to say how far it has come, from 0 to 1. The
   * game draws its loading bar in those breaks.
   */
  *build() {
    this.prepareShaders();
    yield* this.addGround();
    yield* this.addHouses();
    yield* this.addShops();
    yield* this.addSights();
    yield* this.addStreetThings();
    this.addSignals();
    this.bay = new ParkingBay(this.root, this.city);
    this.bay.draw(this.city.def.bay);
    this.sky.addTo(this.root);
    this.lamplight = new Lamplight(this.root, this.lights, this.conditions);
    this.addFallingWeather();
    this.showSignals([{ own: 'red', cross: 'green' }]);
    yield 0.95;
    yield* this.sortBySight();
    this.movingDoors = new MovingDoors(this.root, this.shopLeaves, this.houseDoors);
    this.streetThings.addSpiltGoods();
    return this;
  }

  prepareShaders() {
    surveySky(this.city);
    sharpenTextures();
    shaderValues.uSnowy.value = this.conditions.isSnowy ? 1 : 0;
    shaderValues.uLamps.value.forEach((value) => value.set(0, 0, 0, 0));
    wind.uWind.value = WIND[this.weatherName];
    cutTrench(this.city.def.trench);
  }

  // ---------- from the ground up

  *addGround() {
    const { city, conditions, random, root } = this;
    const paving = new Paving(city);
    for (const part of paving.addStreets()) {
      yield 0.02 + 0.1 * part;
    }

    paving.addTar();
    paving.addGravel();
    paving.addStairs();
    paving.addSpilledEarth();
    paving.addTrackBed();
    for (const line of city.def.tramTracks ?? []) {
      paving.addTramTrack(line);
    }

    root.add(...paving.meshes(conditions));
    yield 0.14;
    const stones = [uneven('#a69e8f', random), uneven('#90887a', random)];
    const sidewalks = new Sidewalks(city, stones);
    sidewalks.addAll();
    sidewalks.addStairEdges(paving.stairEdges);
    root.add(...sidewalks.meshes(conditions));

    // Throws that nobody needs any more: they keep the rest of the town looking the same.
    for (let i = 0; i < FORMER_THROWS; i++) {
      random();
    }

    root.add(sewerCaps(city, conditions));
    this.potholes = new Potholes(city, conditions, random);
    this.earth = earthMaterial(conditions);
    root.add(...this.potholes.meshes(this.earth), ...makeRoadPaint(city, conditions));
    yield 0.17;
  }

  /** Called "wall", "roof", "trim", "pane" and "glow", as the houses ask for them. */
  makeHouseMaterials() {
    const { conditions, isDark } = this;
    const plain = (roughness) => new T.MeshStandardMaterial({ vertexColors: true, roughness });
    return {
      wall: photoMaterial('plaster', 'wall', conditions, {
        options: { roughness: 0.93 },
        relief: 1.5,
      }),
      roof: photoMaterial('roof', 'ground', conditions, {
        options: { color: new T.Color(0.86, 0.8, 0.74), roughness: 0.85, side: T.DoubleSide },
      }),
      trim: withSurface(plain(0.8), 'plain', {
        skin: true,
        snow: conditions.isSnowy,
        wet: conditions.isWet,
      }),
      pane: withSurface(plain(0.07), 'pane', { skin: true }),
      glow: new T.MeshBasicMaterial({ vertexColors: true, color: isDark ? '#ffffff' : '#9a8a78' }),
    };
  }

  *addHouses() {
    const { city, conditions, isDark, root } = this;
    const { isSnowy, isWet } = conditions;
    this.houseMaterials = this.makeHouseMaterials();
    this.plants = new Grove(dice(city.def.seed + 5), isSnowy);
    this.washing = isWet || isSnowy ? null : []; // lines at the windows and across courtyards
    const surroundings = {
      city,
      doors: this.houseDoors,
      isDark,
      lights: this.lights,
      plants: this.plants,
      shops: this.shops,
      washing: this.washing,
      windowPlaces: this.windowPlaces,
    };
    for (const mesh of buildHouses(surroundings, listHouses(city), this.houseMaterials)) {
      if (mesh.isMesh) {
        root.add(mesh);
      } else {
        yield 0.17 + 0.5 * mesh; // how far it has come
      }
    }

    if (city.def.backs) {
      const options = { city, isDark, isSnowy, washing: this.washing };
      root.add(...buildTenements(options, this.houseMaterials));
    }
  }

  *addShops() {
    this.trade = skipHidden(new T.Group());
    this.shopLeaves = []; // doors on a hinge
    this.shopWorkers = [];
    const neighbours = new Map();
    for (const shop of this.shops) {
      const id = Math.floor(shop.p[0] / SHOP_PIECE) + ' ' + Math.floor(shop.p[2] / SHOP_PIECE);
      if (!neighbours.has(id)) {
        neighbours.set(id, []);
      }

      neighbours.get(id).push(shop);
    }

    for (const shops of neighbours.values()) {
      const { doors, root, workers } = makeShops(shops, {
        isDark: this.isDark,
        isEarly: this.timeName === 'sunrise',
      });
      this.shopLeaves.push(...doors);
      this.shopWorkers.push(...workers);
      this.trade.add(...root.children);
      const count = this.trade.children.length;
      yield Math.min(0.8, 0.67 + (0.13 * count) / (count + 20));
    }

    this.shopWorkers[0]?.prepare();
    this.root.add(this.trade);
  }

  /** Arches, the buildings that are there once, and the railway. */
  *addSights() {
    const { city, conditions, isDark, lights, root } = this;
    const { def } = city;
    const materials = this.houseMaterials;
    this.arches = (def.arches || []).map((place) => {
      const options = { city, isDark, lights, materials, random: dice(def.seed + 9) };
      const arch = buildHouseOverStreet(options, place);
      root.add(arch.root);
      return arch;
    });
    this.bell = null;
    for (const place of def.landmarks || []) {
      const { isSnowy } = conditions;
      const options = { city, isDark, isSnowy, lights, materials, timeName: this.timeName };
      const landmark = makeLandmark(options, place);
      this.bell = landmark.getObjectByName('bell') || this.bell;
      root.add(...landmark.children);
      yield 0.81;
    }

    this.railway = null;
    if (def.station) {
      this.railway = new Railcar({ city, conditions, isDark }, def.station);
      root.add(this.railway.root);
    }

    yield 0.84;
  }

  // ---------- what stands and hangs in the street

  *addStreetThings() {
    const { city, conditions, isDark, lights, random, root } = this;
    const { def } = city;
    const { isSnowy, isWet } = conditions;
    const material = withSurface(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      'plain',
      { snow: isSnowy, wet: isWet },
    );
    this.material = material;
    const washingDice = dice(def.seed + 53);
    for (const line of this.washing || []) {
      root.add(hangAtHouse(line, washingDice, material));
    }

    const ownDice = dice(def.seed + 31);
    this.streetThings = new StreetThings(root, city, {
      conditions,
      material,
      random: ownDice,
      townDice: random,
    });
    root.add(...city.sites.map((site) => makeScaffolding(city, site, material)));
    const lamps = lights.filter((light) => !light.shop);
    const boards = placeSigns(city, lamps);
    root.add(...makeDirectionBoards(boards, city, material));
    root.add(...makeRoundSigns(placeRoundSigns(city, lamps, boards), city, material));
    this.addIfAny(makeTrench(city, this.earth));
    for (const flag of def.flags || []) {
      this.addIfAny(makeFlag(city, flag, material, ownDice));
    }

    const flagDice = dice(def.seed + 71);
    for (const { flag } of def.publicBuildings || []) {
      if (flag) {
        const [x, z, y] = flag;
        this.addIfAny(makeFlag(city, { x, z, y, kind: 'country' }, material, flagDice));
      }
    }

    yield 0.86;
    root.add(...makeRoadClosures(city, { isDark, material, random: dice(def.seed + 67) }));
    for (const [i, prop] of def.props.entries()) {
      if (i % 12 === 11) {
        yield 0.86 + (0.07 * i) / def.props.length;
      }

      if (prop.type === 'line') {
        const isDry = !isWet && !isSnowy;
        root.add(hangAcrossAlley(prop, { city, isDry, material, random }));
      } else if (StreetThings.canMake(prop)) {
        this.streetThings.add(prop);
      }
    }

    this.movements.push(moveBreeze, ...this.streetThings.movements);
    root.add(...this.plants.meshes(), ...makeBackgroundTrees(city, material, isSnowy));
    if (def.wealth && !isSnowy) {
      root.add(...makeLitter(city, material));
    }

    this.streetThings.addShadows();
    this.addGasStation();
    this.addCables();
    this.streetServices = new StreetServices(city, { isDark, material });
    root.add(...this.streetServices.objects);
    this.addTramLine();
    this.addTrainingGround();
    yield 0.93;
  }

  /** After the signs on the walls: they look for lamps, and would hang elsewhere with these. */
  addGasStation() {
    const { city, isDark, lights, material, root } = this;
    if (city.def.gasStation) {
      this.gasStation = new GasStation(city, { isDark, lights, material });
      this.shopWorkers.push(...this.gasStation.workers);
      root.add(...this.gasStation.objects);
    }
  }

  addTramLine() {
    const { city, conditions, isDark, material, root } = this;
    if (city.def.tramLine) {
      for (const line of city.def.tramTracks) {
        root.add(...makeTramLine(city, line, { isDark, material }));
      }

      root.add(makeSleepers(city, { material, random: dice(1927) }));

      this.tram = new TramCar(city, conditions, isDark, { number: '2147', end: 'TERMINI' });
      this.loopTram = new TramCar(city, conditions, isDark, { number: '2163', end: 'STAZIONE' });
      root.add(this.tram.root, this.loopTram.root);
    }
  }

  addTrainingGround() {
    const { city, conditions, houseMaterials, material, root } = this;
    if (city.def.trainingGround) {
      const options = { conditions, material, materials: houseMaterials };
      this.trainingGround = new TrainingGround(city, options);
      root.add(...this.trainingGround.objects);
    }
  }

  addCables() {
    const { city, isDark, material, root } = this;
    const houses = listHouses(city);
    root.add(...makeCables(city, houses, material, this.gasStation?.feedAt));
    if (city.def.liftTruck) {
      const liftTruck = new LiftTruck(city, houses, { isDark, material });
      this.shopWorkers.push(...liftTruck.workers);
      root.add(...liftTruck.objects);
    }
  }

  addIfAny(object) {
    if (object) {
      this.root.add(object);
    }
  }

  // ---------- lights and weather

  addSignals() {
    this.signalLamps = new SignalLamps(this.city, {
      glowStrength: this.isDark ? 0.55 : SIGNAL_GLOW[this.weatherName],
      isDark: this.isDark,
      material: this.material,
    });
    this.root.add(...this.signalLamps.groups);
  }

  /** What the lights show at each crossing, see signal-lamps.js. */
  showSignals(lights) {
    this.signalLamps.show(lights);
  }

  addFallingWeather() {
    const { city, conditions, isDark, random, root } = this;
    if (conditions.isWet) {
      this.rings = new RainRings(city, isDark);
      root.add(this.rings.mesh);
    }

    if (conditions.isWet || conditions.isSnowy) {
      this.falling = new FallingWeather(this.weatherName, isDark, random);
      root.add(this.falling.object);
    }
  }

  /** So that only what can be seen from where the camera is gets drawn. */
  *sortBySight() {
    const archRoots = new Set(this.arches.map((arch) => arch.root));
    this.visibility = new Visibility(this.city);
    yield 0.96;
    this.visibility.add([
      ...this.root.children.filter((part) => part !== this.trade && !archRoots.has(part)),
      ...this.trade.children,
    ]);
  }

  // ---------- while driving

  update(time, player, camera) {
    const { city } = this;
    this.visibility.look(camera.x, camera.z);
    const dt = clamp(time - (this.lastTime ?? time), 0, 0.2);
    this.lastTime = time;
    this.shopWorkers.forEach((worker) => worker.update(dt, camera));
    this.trainingGround?.update(dt, camera);
    this.potholes.cutNearest(player.x, player.z);
    const isHigh = camera.y - city.smooth(camera.x, camera.z) > BIRDS_EYE;
    for (const arch of this.arches) {
      // Seen from high above, the car must not vanish under the roof.
      arch.root.visible = !(isHigh && arch.near(player.x, player.z) < 11);
    }

    this.gasStation?.update(player, isHigh);
    shaderValues.uClock.value = wind.uAir.value = time;
    for (const move of this.movements) {
      move(time);
    }

    this.sky.follow(camera, player);
    this.falling?.update(time, camera);
    this.signalLamps.look(camera);
    this.lamplight.reflectSignal(this.signalLamps.lit, player, camera);
    this.rings?.update(time, camera, Math.atan2(camera.x - player.x, camera.z - player.z));
    this.lamplight.update(player);
    this.streetThings.update();
  }

  /** The same town for another run: all that was knocked over stands in its place again. */
  restore(city) {
    this.city = city;
    this.streetThings.restore(city);
    this.streetServices.show(city.services.length > 0);
  }

  /**
   * Lets go of the town. The function it gives back lets go of the materials too: call that once
   * the next town has been drawn, so that shaders both have in common need not be made again.
   */
  dispose() {
    const shared = new Set(Object.values(textures));
    const materials = new Set();
    this.root.traverse(({ geometry, material, userData }) => {
      geometry?.dispose();
      if (material) {
        if (!shared.has(material.map) && !userData.shared) {
          material.map?.dispose();
        }

        materials.add(material);
      }
    });
    this.sky.sun.shadow.map?.dispose();
    this.shopWorkers.forEach((worker) => worker.dispose());
    this.trainingGround?.dispose();
    return () => {
      for (const material of materials) {
        material.dispose();
      }
    };
  }
}

export { TownView };
