// A car that comes and goes, see js/traffic/visitor-car.js: a TrafficCar whose left door opens, and
// its driver is only in it while they are not in a house.

import { ease } from '../../numbers.js';
import { isCarDoorOpen } from '../../people/visitor.js';
import { carParts } from './car-parts.js';
import { cutAlong } from './cutting.js';
import { cutOf, doorOf } from './doors.js';
import { piecesOf, shapeOf } from './pieces.js';
import { TrafficCar } from './traffic-car.js';

const T = THREE;
const LEFT = -1;
const OPENS = 1.7; // how much of its way the door goes in a second
const WIDE = 1.05; // radians
const ON_DOOR = ['paint', 'glass', 'chrome'];
const doorPart = (name) => `${name} of door`;

/** The parts of a car, and apart from them those of its left door. */
function partsWithDoor(spec, level) {
  const parts = { ...carParts(spec, level) };
  const outline = cutOf(spec);
  const shapes = Object.fromEntries(
    ON_DOOR.filter((name) => parts[name]).map((name) => [
      name,
      outline ? cutAlong(parts[name], outline, spec.width / 2) : parts[name],
    ]),
  );
  const pieces = Object.fromEntries(
    Object.entries(shapes).map(([name, shape]) => [name, piecesOf(shape)]),
  );
  for (const [name, triangles] of Object.entries(doorOf(pieces, shapes, spec, LEFT))) {
    if (triangles.length) {
      const shape = shapes[name];
      const onDoor = new Set(trianglesOf(triangles).map(String));
      const rest = trianglesOf(Array.from(shape.index.array)).filter(
        (triangle) => !onDoor.has(String(triangle)),
      );
      parts[name] = shapeOf(shape, rest.flat());
      parts[doorPart(name)] = shapeOf(shape, triangles);
    }
  }

  return parts;
}

function trianglesOf(points) {
  const triangles = [];
  for (let i = 0; i < points.length; i += 3) {
    triangles.push(points.slice(i, i + 3));
  }

  return triangles;
}

class VisitorCar extends TrafficCar {
  constructor(rider, isDark) {
    super(rider.spec, rider.paint, isDark, rider.driver, partsWithDoor);
    this.rider = rider;
    this.opened = 0; // 0 to 1
    const { look, width } = rider.spec;
    const hinge = [(LEFT * width) / 2, 0, look.door[0]];
    this.door = new T.Group();
    this.door.position.set(...hinge);
    this.group.add(this.door);
    const { materials, parts } = this.kit;
    for (const name of ON_DOOR) {
      const shape = parts[doorPart(name)];
      if (shape) {
        const mesh = this.addShared(shape, name === 'paint' ? this.paint : materials[name]);
        mesh.position.set(-hinge[0], -hinge[1], -hinge[2]);
        mesh.castShadow = name === 'paint';
        mesh.receiveShadow = true;
        this.door.add(mesh);
      }
    }
  }

  update(city, obstacle, rolled, dt, isNear, steer) {
    super.update(city, obstacle, rolled, dt, isNear, steer);
    const { visitor } = this.rider;
    if (this.driver.group) {
      this.driver.group.visible = visitor.state === 'ride';
    }

    const goal = isCarDoorOpen(visitor) ? 1 : 0;
    const step = dt * OPENS;
    this.opened += Math.max(-step, Math.min(step, goal - this.opened));
    this.door.rotation.y = LEFT * WIDE * ease(this.opened);
  }
}

export { VisitorCar };
