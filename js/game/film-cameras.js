// The cameras that film a replay. The whole drive is known, so each shot looks for a place where
// the car can be seen for a few seconds: beside the street, up high, low by a wheel, and at the end
// above the bay.

import { clamp } from '../numbers.js';
import { camera } from './graphics.js';
import { momentAt } from './recording.js';

const LONGEST_SHOT = 6; // seconds
const SHORTEST_SHOT = 2;
const LOOK_EVERY = 0.2; // seconds between two looks along the drive when a shot is planned
const FARTHEST = 24; // metres between camera and car
const NEAREST = 1.9;
const BAY_FROM = 9; // metres to the end of the drive when the last shot begins
const ORDER = ['street', 'wheel', 'high', 'street', 'front'];
const PLACES = {
  street: { ahead: [0.8, 1.6, 2.4, 3.2], sides: [1.7, 2.4, 3.2, 4.4, 6], height: 1.35 },
  high: { ahead: [2.4, 3.2], sides: [0.4, 1.8, 3], height: 5.2 },
};

const eye = new THREE.Vector3();
const target = new THREE.Vector3();
const smoothTarget = new THREE.Vector3();

class FilmCameras {
  constructor(city, recording) {
    Object.assign(this, { city, recording, shot: null, count: 0 });
    this.length = recording.steps / 300;
    this.last = momentAt(recording, this.length);
    this.bayTime = this.findBayTime();
  }

  /** From when on the car stays close to where it parks. */
  findBayTime() {
    let time = this.length;
    while (time > 0 && this.distanceToEnd(time) < BAY_FROM) {
      time -= LOOK_EVERY;
    }

    return Math.max(0, time);
  }

  distanceToEnd(time) {
    const { x, z } = momentAt(this.recording, time);
    return Math.hypot(x - this.last.x, z - this.last.z);
  }

  /** Points the camera. "seconds" is how far the replay has come. */
  update(dt, seconds, car) {
    const isBayTime = seconds >= this.bayTime && this.shot?.kind !== 'bay';
    const isCut = !this.shot || seconds >= this.shot.end || isBayTime;
    if (isCut) {
      this.shot = this.nextShot(seconds);
    }

    const { kind, place } = this.shot;
    if (place) {
      eye.set(place.x, place.y, place.z);
      target.set(car.position[0], car.position[1] + 0.1, car.position[2]);
      if (kind === 'bay') {
        target.x += (this.last.x - target.x) * 0.5;
        target.z += (this.last.z - target.z) * 0.5;
      }
    } else {
      this.rideAlong(kind, car, dt);
    }

    if (isCut || !place) {
      smoothTarget.copy(target);
    } else {
      smoothTarget.lerp(target, Math.min(1, dt * 9)); // like a hand that follows
    }

    const distance = eye.distanceTo(smoothTarget);
    camera.position.copy(eye);
    camera.lookAt(smoothTarget);
    this.zoom(place ? distance : 4);
  }

  /** Long shots are zoomed in a little. A tall narrow screen needs a wider view. */
  zoom(distance) {
    const width = 2 * Math.atan(3.4 / Math.max(3, distance)); // room for the car
    const height = 2 * Math.atan(Math.tan(width / 2) / Math.min(1.6, camera.aspect));
    camera.fov = clamp((height * 180) / Math.PI, 26, camera.aspect < 1 ? 66 : 50);
    camera.updateProjectionMatrix();
  }

  nextShot(seconds) {
    if (seconds >= this.bayTime) {
      return this.bayShot();
    }

    const kind = ORDER[this.count++ % ORDER.length];
    const shot = PLACES[kind] && this.fixedShot(kind, seconds);
    if (shot) {
      return shot;
    }

    const end = Math.min(this.bayTime, seconds + 4);
    return { kind: PLACES[kind] ? 'wheel' : kind, end };
  }

  /** A place ahead of the car, on whichever side sees it the longest. */
  fixedShot(kind, seconds) {
    const { ahead, sides, height } = PLACES[kind];
    let best = null;
    for (const later of ahead) {
      const { x, z, heading } = momentAt(this.recording, Math.min(this.length, seconds + later));
      for (const side of sides.flatMap((metres) => [metres, -metres])) {
        const place = { x: x + Math.cos(heading) * side, z: z + Math.sin(heading) * side };
        if (!this.isFree(place) || (kind === 'high' && this.isUnderArch(place))) {
          continue;
        }

        const { seen, close } = this.timeInSight(place, seconds, kind === 'high' ? 0 : NEAREST);
        const worth = seen - close * 0.7;
        if (seen >= SHORTEST_SHOT && worth > (best?.worth ?? -Infinity) + 0.1) {
          best = { seen, worth, place };
        }
      }
    }

    if (!best) {
      return null;
    }

    const { place, seen } = best;
    place.y = this.city.smooth(place.x, place.z) + height;
    return { kind, place, end: seconds + seen };
  }

  bayShot() {
    const { x, z, heading } = this.last;
    let best = null;
    for (let i = 0; i < 12; i++) {
      const angle = heading + Math.PI + 0.5 + (i * Math.PI) / 6;
      for (const distance of [5.5, 4, 2.5]) {
        const place = { x: x + Math.sin(angle) * distance, z: z - Math.cos(angle) * distance };
        if (!this.isFree(place)) {
          continue;
        }

        const { seen } = this.timeInSight(place, this.bayTime, 0, Infinity);
        const worth = seen + distance * 0.3;
        if (worth > (best?.worth ?? 0) + 0.1) {
          best = { worth, place };
        }
      }
    }

    const place = best?.place ?? { x, z };
    place.y = this.city.smooth(x, z) + 5.5;
    return { kind: 'bay', place, end: Infinity };
  }

  /** Not in a house, and not in a thing that stands in the street. */
  isFree({ x, z }) {
    const ROOM = 0.45;
    const isInHouse = [-ROOM, 0, ROOM].some((offX) =>
      [-ROOM, 0, ROOM].some((offZ) => this.city.inside(x + offX, z + offZ)),
    );
    return (
      !isInHouse &&
      !this.city.obstacles.some((thing) => {
        const sin = Math.sin(thing.a || 0);
        const cos = Math.cos(thing.a || 0);
        const offX = x - thing.x;
        const offZ = z - thing.z;
        return (
          Math.abs(offX * cos + offZ * sin) < thing.hx + ROOM &&
          Math.abs(offZ * cos - offX * sin) < thing.hz + ROOM
        );
      })
    );
  }

  isUnderArch({ x, z }) {
    return (this.city.def.arches ?? []).some(
      ({ a, b }) => Math.hypot(x - (a[0] + b[0]) / 2, z - (a[1] + b[1]) / 2) < 9,
    );
  }

  /**
   * For how many seconds from now on the car is near enough and no house is in between ("seen"),
   * and for how many of them it is too close to fit in the picture.
   */
  timeInSight(place, from, nearest, longest = LONGEST_SHOT) {
    const end = Math.min(this.length, from + longest);
    const roomy = camera.aspect < 1 ? 4.5 : 3; // metres
    let time = from;
    let close = 0;
    while (time < end) {
      const { x, z } = momentAt(this.recording, time);
      const distance = Math.hypot(x - place.x, z - place.z);
      if (distance < nearest || distance > FARTHEST || !this.canSee(place, { x, z }, distance)) {
        break;
      }

      time += LOOK_EVERY;
      if (distance < roomy) {
        close += LOOK_EVERY;
      }
    }

    return { seen: time - from, close };
  }

  canSee(from, to, distance) {
    for (let metres = 0.5; metres < distance; metres += 0.5) {
      const part = metres / distance;
      if (this.city.inside(from.x + (to.x - from.x) * part, from.z + (to.z - from.z) * part)) {
        return false;
      }
    }

    return true;
  }

  /** Low beside a rear wheel looking forward, or low in front looking back. */
  rideAlong(kind, car, dt) {
    const { heading, spec } = car;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const isFront = kind === 'front';
    const middle = spec.bodyBack || 0;
    const at = (right, ahead) => ({
      x: car.position[0] + cos * right + sin * ahead,
      z: car.position[2] + sin * right - cos * ahead,
    });
    const forward = isFront ? spec.length / 2 + 2.6 - middle : -(spec.length / 2 + 1.1 + middle);
    // As far out as there is room between the car and the houses.
    const seat = [
      ...[1, 0.7, 0.4].flatMap((out) => [out, -out]).map((out) => [out, forward]),
      ...[-0.2, 0.2].map((out) => [out, forward]),
    ].map(([out, ahead]) => {
      const right = Math.sign(out) * (spec.width / 2) + out;
      return { right, ...at(right, ahead) };
    });
    const isClear = ({ x, z }) =>
      !this.city.inside(x + 0.3, z + 0.3) && !this.city.inside(x - 0.3, z - 0.3);
    this.shot.side ??= Math.sign(seat.find(isClear)?.right ?? 1);
    const spot =
      seat.find((each) => Math.sign(each.right) === this.shot.side && isClear(each)) ??
      at(0, forward);
    const y = this.city.smooth(spot.x, spot.z) + (isFront ? 0.5 : 0.42);
    const isNew = this.shot.seat === undefined;
    this.shot.seat ??= new THREE.Vector3();
    const offset = target.set(spot.x - car.position[0], y, spot.z - car.position[2]);
    // No jumps when the room beside the car changes.
    this.shot.seat.lerp(offset, isNew ? 1 : Math.min(1, dt * 8));
    eye.set(
      car.position[0] + this.shot.seat.x,
      this.shot.seat.y,
      car.position[2] + this.shot.seat.z,
    );
    const aim = isFront ? at(0, 0) : at(0, spec.length / 2 + 1.5);
    target.set(aim.x, car.position[1] + (isFront ? 0 : 0.05), aim.z);
  }
}

export { FilmCameras };
