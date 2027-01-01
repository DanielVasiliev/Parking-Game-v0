// Parked cars: one draw call per part, however many there are.

import { contactShadow } from '../contact-shadows.js';
import { Shapes } from '../shapes.js';
import { seatOf } from './car-inside.js';
import { carMaterials } from './car-materials.js';
import { PARTS, carParts, wheelShape } from './car-parts.js';
import { DriverInCar } from './driver-in-car.js';
import { policeMarks } from './police-marks.js';
import { numberPlates } from './number-plates.js';
import { makeWipers } from './wipers.js';

const T = THREE;
const SIMPLE = 1; // the level of detail
const VIEW = 150; // metres
const ticketPaper = new T.MeshStandardMaterial({
  color: '#efe8d6',
  roughness: 0.9,
  side: T.DoubleSide,
});

/** All parked cars of one kind. */
class ParkedKind {
  constructor(spec, cars, materials, city, number) {
    this.spec = spec;
    this.cars = cars;
    this.city = city;
    this.parts = carParts(spec, SIMPLE);
    this.places = cars.map((car) => this.placeOnRoad(car));
    this.paints = cars.map(({ paint }) => new T.Color(paint));
    this.shown = ''; // which cars are drawn, as text
    this.meshes = this.makeMeshes(materials);
    this.plates = cars.map((_, i) => this.makePlates(i, 1 + i * 3 + number * 2));
  }

  makeMeshes(materials) {
    const { cars, paints, parts, places, spec } = this;
    const add = (shape, material) => {
      const mesh = new T.InstancedMesh(shape, material, cars.length);
      places.forEach((place, i) => mesh.setMatrixAt(i, place));
      mesh.frustumCulled = false;
      return mesh;
    };

    const shapes = PARTS.filter((name) => parts[name]).map((name) => [name, parts[name]]);
    const meshes = [...shapes, ['wheels', this.allWheels()]].map(([name, shape]) => {
      const mesh = add(shape, materials[name === 'wheels' ? 'trim' : name]);
      mesh.castShadow = name === 'paint' || name === 'wheels';
      mesh.receiveShadow = true;
      if (name === 'paint') {
        paints.forEach((paint, i) => mesh.setColorAt(i, paint));
      }

      return mesh;
    });
    const { geo, mat } = contactShadow(spec.width * 1.45, spec.length * 1.16);
    return [...meshes, add(geo.translate(0, 0, (parts.start + parts.end) / 2), mat)];
  }

  allWheels() {
    const { parts, spec } = this;
    const wheels = new Shapes();
    for (const z of parts.axles) {
      for (const side of [-1, 1]) {
        const wheel = wheelShape(spec, SIMPLE, side);
        wheels.join(wheel.translate((side * spec.track) / 2, spec.radius, z));
      }
    }

    return wheels.geometry();
  }

  makePlates(i, number) {
    const plates = numberPlates(this.spec, number);
    if (plates) {
      plates.matrixAutoUpdate = false;
      plates.matrix.copy(this.places[i]);
    }

    return plates;
  }

  /** Where a car stands, leaning with the road. */
  placeOnRoad({ heading, x, z }) {
    const { city } = this;
    const reach = 0.8;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const climb =
      (city.smooth(x + sin * reach, z - cos * reach) -
        city.smooth(x - sin * reach, z + cos * reach)) /
      (2 * reach);
    const lean =
      city.smooth(x + cos * 0.5, z + sin * 0.5) - city.smooth(x - cos * 0.5, z - sin * 0.5);
    return new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(Math.atan(climb), -heading, Math.atan(lean), 'YXZ'))
      .setPosition(x, city.ground(x, z), z);
  }

  /** Moves the cars that something has pushed, or all of them. */
  follow(city, isAll) {
    this.cars.forEach((car, i) => {
      const obstacle = city.obstacles.find(({ parked }) => parked === car);
      if (!isAll && !(obstacle.moved || obstacle.body.awake)) {
        return;
      }

      obstacle.moved = false;
      const { a: heading, pose, x, z } = obstacle;
      const place = pose
        ? new T.Matrix4().compose(
            new T.Vector3(...pose.p),
            new T.Quaternion(...pose.q),
            new T.Vector3(1, 1, 1),
          )
        : this.placeOnRoad({ x, z, heading });
      this.places[i] = place;
      this.shown = '';
      if (this.plates[i]) {
        this.plates[i].matrix.copy(place);
        this.plates[i].matrixWorldNeedsUpdate = true;
      }
    });
  }

  /**
   * Only the cars in sight are handed to the graphics card: they are moved to the front of the
   * list.
   */
  show(sees, eye) {
    const inSight = [];
    this.places.forEach(({ elements }, i) => {
      const x = elements[12];
      const z = elements[14];
      const isSeen = Math.hypot(x - eye.x, z - eye.z) < VIEW && sees(x, z);
      if (this.plates[i]) {
        this.plates[i].visible = isSeen;
      }

      if (isSeen) {
        inSight.push(i);
      }
    });
    const shown = `x${inSight.join()}`;
    if (shown === this.shown) {
      return;
    }

    this.shown = shown;
    for (const mesh of this.meshes) {
      inSight.forEach((car, i) => {
        mesh.setMatrixAt(i, this.places[car]);
        if (mesh.instanceColor) {
          mesh.setColorAt(i, this.paints[car]);
        }
      });
      mesh.count = inSight.length;
      mesh.visible = inSight.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
}

/** Somebody at the wheel of a car that stands. */
function whoWaits(look, spec) {
  const driver = new DriverInCar(look, seatOf(spec), null, SIMPLE);
  const atRest = { wheel: 0, gear: 'N', steer: 0, isInside: false };
  driver.update(0, new T.Quaternion(), [0, 0, 0], 0, atRest);
  return driver.group;
}

class ParkedCars {
  /** "cars" is the list from the city, "specs" are the CARS of driving/cars.js. */
  constructor(cars, specs, city) {
    this.group = new T.Group();
    this.materials = carMaterials();
    this.tickets = [];
    this.kinds = [...new Set(cars.map(({ type }) => type))].map((type, i) => {
      const same = cars.filter((car) => car.type === type);
      return new ParkedKind(specs[type], same, this.materials, city, i);
    });
    for (const { meshes, plates } of this.kinds) {
      this.group.add(...meshes, ...plates.filter(Boolean));
    }

    for (const kind of this.kinds) {
      kind.cars.forEach((car, i) => {
        if (car.isPolice) {
          this.holderFor(kind, i).add(policeMarks(kind.parts.paint));
        }

        if (car.sits != null) {
          this.holderFor(kind, i).add(whoWaits(car.sits, kind.spec));
        }
      });
    }
  }

  /** Follows the physics: the obstacles of this city hold each car's current place. */
  follow(city, isAll) {
    for (const kind of this.kinds) {
      kind.follow(city, isAll);
    }
  }

  /** "sees" tells whether a place is in view of the "eye". */
  show(sees, eye) {
    for (const kind of this.kinds) {
      kind.show(sees, eye);
    }
  }

  /** Puts a slip of paper on the windscreen of a car, where the wiper would be. */
  addTicket(obstacle) {
    const kind = this.kinds.find(({ cars }) => cars.includes(obstacle.parked));
    const wipers = kind && makeWipers(kind.spec, kind.parts.glass, this.materials.trim);
    if (!wipers) {
      return;
    }

    const slip = new T.Mesh(new T.PlaneGeometry(0.1, 0.15), ticketPaper);
    slip.position.set(-kind.spec.width * 0.14, 0.085, 0.012);
    slip.rotation.z = 0.12;
    wipers.plane.clear().add(slip);
    this.holderFor(kind, kind.cars.indexOf(obstacle.parked)).add(wipers.group);
    this.tickets.push(wipers.group);
  }

  /** What moves along with a car: its number plates, or an empty group in their place. */
  holderFor({ places, plates }, i) {
    if (!plates[i]) {
      plates[i] = new T.Group();
      plates[i].matrixAutoUpdate = false;
      plates[i].matrix.copy(places[i]);
      this.group.add(plates[i]);
    }

    return plates[i];
  }

  removeTickets() {
    for (const ticket of this.tickets) {
      ticket.removeFromParent();
    }

    this.tickets = [];
  }
}

export { ParkedCars };
