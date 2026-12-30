// What fog and rain do to the air: beams in front of headlights and under street lamps at night,
// and mist over the ground in fog. Only for the looks: nobody drives or sees any worse for it.

import { clamp } from '../numbers.js';
import { LightBeams } from '../picture/light-beams.js';
import { quality } from '../picture/photo-textures.js';
import { GroundMist } from '../scenery/ground-mist.js';

const T = THREE;
const MOST_LAMPS = 14;
const MOST_CARS = 8;
const FARTHEST = 48; // metres
const BEAM_STRENGTH = { fog: 1, rain: 0.75 };
const HEADLIGHT = { reach: 17, spread: 0.27, strength: 1.4, dip: -0.05 };
const LAMP = { reach: 5, spread: 0.62, strength: 2.6 };
const LEAST_REACH = 1.5; // metres, with the nose at a wall
const WALL_STEP = 0.75;

/** Where the headlights of a car are, in its own space: [to the right, up]. */
const headlightsOf = ({ threeWheels, width }) =>
  threeWheels ? [[0, 0.775]] : [-1, 1].map((side) => [side * width * 0.32, 0.62]);

class MistyAir {
  /** "town" is the TownView. */
  constructor(town, city, weather) {
    this.town = town;
    this.city = city;
    this.root = new T.Group();
    this.reach = HEADLIGHT.reach; // of the player's beams, shorter in front of a wall
    this.place = new T.Vector3();
    this.direction = new T.Vector3();
    this.down = new T.Vector3(0, -1, 0);
    const isForOldPhones = !quality.relief; // Low
    this.lamps = town.isDark ? town.lights.filter(({ shop }) => !shop) : [];
    this.brightness = town.isDark && !isForOldPhones ? (BEAM_STRENGTH[weather] ?? 0) : 0;
    if (this.brightness) {
      this.beams = new LightBeams(MOST_LAMPS + 2 * (MOST_CARS + 2), town.weather.fog);
      this.root.add(this.beams.mesh);
    }

    if (weather === 'fog' && !isForOldPhones) {
      this.mist = new GroundMist(
        city,
        town.sky.haze,
        this.lamps.map(({ p }) => p),
      );
      this.root.add(this.mist.mesh);
    }
  }

  /** Once per picture, when everything else has moved. "game" is from state.js. */
  update(dt, eye, { car, carModel, crowd, rival }) {
    this.mist?.update(eye, car);
    if (!this.beams) {
      return;
    }

    this.beams.clear();
    this.reach += (this.wayToWall(car) - this.reach) * Math.min(1, dt * 6);
    this.addOwnCar(carModel, this.reach);
    if (rival?.root.visible && rival.strength > 0.75) {
      this.addOwnCar(rival.model, HEADLIGHT.reach);
    }

    this.addTraffic(crowd, eye);
    this.addLamps(eye);
    this.beams.show();
  }

  /** How far the player's headlights shine before there is a house. */
  wayToWall({ heading, position: [x, , z], spec }) {
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const nose = spec.length / 2;
    for (let way = 0; way < HEADLIGHT.reach; way += WALL_STEP) {
      if (this.city.inside(x + sin * (nose + way), z - cos * (nose + way))) {
        return Math.max(LEAST_REACH, way);
      }
    }

    return HEADLIGHT.reach;
  }

  /** A car whose lamps can break, see picture/cars/lamps.js. */
  addOwnCar({ body, lamps, spec }, reach) {
    const heads = lamps.of('head');
    headlightsOf(spec).forEach(([side, up], i) => {
      const { share } = heads[Math.min(i, heads.length - 1)];
      this.addHeadlight(body, [side, up, lamps.front], reach, share);
    });
  }

  addTraffic({ vehicles }, eye) {
    const near = vehicles
      .filter(({ car, rider }) => car?.group.visible && !rider.gone)
      .map(({ car }) => ({ car, distance: car.group.position.distanceTo(eye) }))
      .filter(({ distance }) => distance < FARTHEST)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, MOST_CARS);
    for (const { car, distance } of near) {
      for (const [side, up] of headlightsOf(car.spec)) {
        const front = car.kit.parts.start;
        this.addHeadlight(car.group, [side, up, front], HEADLIGHT.reach, fade(distance));
      }
    }
  }

  addHeadlight(car, [side, up, front], reach, share) {
    const { city, direction, place } = this;
    car.updateWorldMatrix(true, false);
    place.set(side, up, front).applyMatrix4(car.matrixWorld);
    direction.set(0, HEADLIGHT.dip, -1).transformDirection(car.matrixWorld);
    const ground = city.smooth(place.x, place.z);
    const flat = Math.hypot(direction.x, direction.z) * reach;
    const end = city.smooth(place.x + direction.x * reach, place.z + direction.z * reach);
    this.beams.add({
      ...HEADLIGHT,
      place,
      direction,
      reach,
      ground,
      slope: (end - ground) / Math.max(flat, 0.1),
      strength: HEADLIGHT.strength * this.brightness * share,
    });
  }

  addLamps(eye) {
    const near = this.lamps
      .map(({ p }) => ({ p, distance: Math.hypot(p[0] - eye.x, p[2] - eye.z) }))
      .filter(({ distance, p }) => distance < FARTHEST && this.town.visibility.sees(p[0], p[2]))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, MOST_LAMPS);
    for (const { distance, p } of near) {
      const [x, y, z] = p;
      const ground = this.city.smooth(x, z);
      this.beams.add({
        ...LAMP,
        place: this.place.set(x, y, z),
        direction: this.down,
        ground,
        strength: LAMP.strength * this.brightness * fade(distance),
        isLamp: true,
      });
    }
  }

  dispose() {
    this.beams?.dispose();
    this.mist?.dispose();
  }
}

/** So that nothing appears all at once. */
const fade = (distance) => clamp((FARTHEST - distance) / 12, 0, 1);

export { MistyAir, headlightsOf };
