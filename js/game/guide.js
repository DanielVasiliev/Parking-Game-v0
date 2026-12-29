// Shows the way: the bright line along the marked way, and a fainter one for whoever leaves it to
// look around town. That one starts anew from wherever the car is.

import { distancesAlong } from '../town/curves.js';
import { WayBack } from '../town/way-back.js';
import * as GuideLine from './guide-line.js';
import { nearestOn } from './route.js';

const OFF_COURSE = 8; // metres from the marked way
const BACK_ON_COURSE = 4;
const SAME_WAY = 0.3; // cosine between the car and the marked way, to be back on it
const LEFT_THE_LINE = 6; // metres from the faint line, then it is time for a new one
const PAUSE = 1; // seconds between two searches
const FAINT = 0.5; // of the brightness of the marked way

const waysBack = new WeakMap(); // for each marked way; the streets stay the same from drive to drive

export class Guide {
  /** "distances" are the metres driven at each corner of the path. */
  constructor(city, path, distances, tint) {
    if (!waysBack.has(path)) {
      waysBack.set(path, new WayBack(city, path));
    }

    this.wayBack = waysBack.get(path);
    this.city = city;
    this.path = path;
    this.distances = distances;
    this.tint = tint;
    this.isOffCourse = false;
    this.detour = null; // { line, path, distances }
    this.fading = []; // detours that are no longer right
    this.pause = 0;
    this.root = new THREE.Group();
    this.line = GuideLine.make(city, path, distances, tint);
    this.root.add(this.line.mesh);
  }

  update(dt, car, isShown, brightness) {
    const [x, , z] = car.position;
    const place = nearestOn(this.path, this.distances, x, z);
    this.isOffCourse = isShown && this.hasLeft(place, car.heading);
    this.pause -= dt;
    if (!this.isOffCourse) {
      this.dropDetour();
    } else if (this.pause <= 0 && this.needsNewDetour(x, z)) {
      this.pause = PAUSE;
      this.findDetour(x, z, car.heading);
    }

    const isBright = isShown && !this.isOffCourse;
    this.line.update(dt, place.distance, car.position, isBright ? brightness : 0);
    this.updateDetours(dt, car.position, brightness * FAINT);
  }

  hasLeft({ away, i }, heading) {
    if (!this.isOffCourse) {
      return away > OFF_COURSE;
    }

    const [fromX, fromZ] = this.path[i - 1];
    const [toX, toZ] = this.path[i];
    const length = this.distances[i] - this.distances[i - 1];
    const along = ((toX - fromX) * Math.sin(heading) - (toZ - fromZ) * Math.cos(heading)) / length;
    return away > BACK_ON_COURSE || along < SAME_WAY;
  }

  needsNewDetour(x, z) {
    const { detour } = this;
    return !detour || nearestOn(detour.path, detour.distances, x, z).away > LEFT_THE_LINE;
  }

  findDetour(x, z, heading) {
    this.dropDetour();
    const path = this.wayBack.find(x, z, heading);
    if (path) {
      const distances = distancesAlong(path);
      const line = GuideLine.make(this.city, path, distances, this.tint);
      this.root.add(line.mesh);
      this.detour = { line, path, distances };
    }
  }

  dropDetour() {
    if (this.detour) {
      this.fading.push(this.detour);
      this.detour = null;
    }
  }

  updateDetours(dt, position, brightness) {
    const follow = ({ line, path, distances }, shown) => {
      const { distance } = nearestOn(path, distances, position[0], position[2]);
      line.update(dt, distance, position, shown);
    };

    if (this.detour) {
      follow(this.detour, brightness);
    }

    this.fading = this.fading.filter((detour) => {
      follow(detour, 0);
      if (detour.line.isGone()) {
        this.root.remove(detour.line.mesh);
        detour.line.dispose();
        return false;
      }

      return true;
    });
  }

  dispose() {
    this.dropDetour();
    [this, ...this.fading].forEach(({ line }) => line.dispose());
  }
}
