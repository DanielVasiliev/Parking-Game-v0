// A car driven by someone else: the shapes are shared by all of a kind, the paint is its own, and
// the axles turn.

import { contactShadow } from '../contact-shadows.js';
import { Shapes } from '../shapes.js';
import { withSurface } from '../surfaces.js';
import { FRONT, REAR } from './axles.js';
import { seatOf } from './car-inside.js';
import { addLampGlow } from './car-lights.js';
import { CarSignals, findLenses } from './car-signals.js';
import { carMaterials } from './car-materials.js';
import { PARTS, carParts, wheelShape } from './car-parts.js';
import { DriverInCar } from './driver-in-car.js';
import { numberPlates } from './number-plates.js';
import { makeWipers } from './wipers.js';

const T = THREE;
const SIMPLE = 1; // the level of detail
const kits = {};

/** Everything that all cars of a kind share. */
function kitFor(spec, makeParts) {
  const name = `${spec.name} ${makeParts.name}`;
  if (!kits[name]) {
    const parts = makeParts(spec, SIMPLE);
    const rearAxle = new Shapes();
    for (const side of [-1, 1]) {
      const wheel = wheelShape(spec, SIMPLE, side);
      rearAxle.join(wheel.translate((side * spec.track) / 2, 0, 0));
    }

    kits[name] = {
      parts,
      rearAxle: rearAxle.geometry(),
      frontWheels: [-1, 1].map((side) => wheelShape(spec, SIMPLE, side)),
      lenses: findLenses(parts.trim),
      materials: carMaterials(),
      shadow: contactShadow(spec.width * 1.45, spec.length * 1.16),
    };
  }

  return kits[name];
}

class TrafficCar {
  /** "look" says who drives, null for an empty car. "makeParts" builds the shapes, see car-parts.js. */
  constructor(spec, paint, isDark, look = 0, makeParts = carParts) {
    this.spec = spec;
    this.kit = kitFor(spec, makeParts);
    this.group = new T.Group();
    this.wiperShift = look * 0.37;
    this.addBodywork(paint, isDark);
    const { materials, parts } = this.kit;
    this.wipers = makeWipers(spec, parts.glass, materials.trim);
    this.add(this.wipers?.group);
    this.driver = new DriverInCar(look, seatOf(spec), null, SIMPLE);
    this.add(this.driver.group);
    this.driver.update(0, this.group.quaternion, [0, 0, 0], 0, {
      wheel: 0,
      gear: 'N',
      steer: 0,
      isInside: false,
    });
    this.add(numberPlates(spec, 5 + look * 3));
    this.addShadow();
    this.frontWheels = [
      this.addWheels(this.kit.frontWheels[0], -spec.track / 2, FRONT),
      this.addWheels(this.kit.frontWheels[1], spec.track / 2, FRONT),
    ];
    this.rearAxle = this.addWheels(this.kit.rearAxle, 0, REAR);
    this.signals = new CarSignals(this.group, this.kit.lenses);
  }

  add(thing) {
    if (thing) {
      this.group.add(thing);
    }
  }

  addShared(shape, material) {
    const mesh = new T.Mesh(shape, material);
    mesh.userData.shared = true;
    this.group.add(mesh);
    return mesh;
  }

  addBodywork(color, isDark) {
    const { materials, parts } = this.kit;
    const paint = withSurface(materials.paint.clone(), 'car', { dust: true });
    const head = materials.head.clone();
    const tail = materials.tail.clone();
    paint.color.set(color);
    head.emissiveIntensity = isDark ? 2 : 0;
    tail.emissiveIntensity = isDark ? 0.7 : 0;
    if (isDark) {
      addLampGlow(this.group, parts.head, 'head')(false, [{ material: head }]);
      addLampGlow(this.group, parts.tail, 'tail')(false, [{ material: tail }]);
    }

    this.paint = paint;
    const own = { ...materials, paint, head, tail };
    for (const name of PARTS) {
      if (parts[name]) {
        const mesh = this.addShared(parts[name], own[name]);
        mesh.castShadow = name === 'paint';
        mesh.receiveShadow = true;
      }
    }
  }

  addShadow() {
    const { parts, shadow } = this.kit;
    this.addShared(shadow.geo, shadow.mat).position.z = (parts.start + parts.end) / 2;
  }

  addWheels(shape, x, axle) {
    const { materials, parts } = this.kit;
    const wheels = this.addShared(shape, materials.trim);
    wheels.position.set(x, this.spec.radius, parts.axles[axle]);
    wheels.rotation.order = 'YXZ';
    wheels.castShadow = true;
    return wheels;
  }

  /** "side" is -1, 0 or 1. */
  signal(dt, side) {
    this.signals.step(dt, side);
  }

  /**
   * "obstacle" is the car in the traffic, "rolled" how many metres it has gone. The driver moves
   * only when the car is near.
   */
  update(city, obstacle, rolled, dt = 0, isNear = false, steer = 0) {
    this.place(city, obstacle);
    if (isNear && this.driver.group) {
      const { body } = obstacle;
      const velocity = [body?.vx || 0, 0, body?.vz || 0];
      this.driver.update(dt, this.group.quaternion, velocity, body?.w || 0, {
        wheel: steer * 6,
        gear: 'N',
        steer: steer * 1.6,
        isInside: false,
      });
    } else {
      this.driver.jolt.forget();
    }

    this.wipers?.sweep(this.wiperShift);
    this.rearAxle.rotation.x = -rolled / this.spec.radius;
    for (const wheel of this.frontWheels) {
      wheel.rotation.x = -rolled / this.spec.radius;
      wheel.rotation.y = -steer;
    }
  }

  /** On the road, or where a crash has thrown it. */
  place(city, { a: heading, pose, x, z }) {
    if (pose) {
      this.group.position.set(...pose.p);
      this.group.quaternion.set(...pose.q);
      return;
    }

    const { wheelbase } = this.spec;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const half = wheelbase / 2;
    const inFront = city.ground(x + sin * half, z - cos * half);
    const behind = city.ground(x - sin * half, z + cos * half);
    const right = city.smooth(x + cos * 0.5, z + sin * 0.5);
    const left = city.smooth(x - cos * 0.5, z - sin * 0.5);
    this.group.position.set(x, (behind + inFront) / 2, z);
    this.group.rotation.set(
      Math.atan2(inFront - behind, wheelbase),
      -heading,
      Math.atan(right - left),
      'YXZ',
    );
  }
}

export { TrafficCar };
