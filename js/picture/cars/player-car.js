// The player's car: the body moves on its springs, the wheels steer, spin and follow the road.

import { ARCH } from '../../driving/vehicle.js';
import { showBoxes } from '../cargo-boxes.js';
import { contactShadow } from '../contact-shadows.js';
import { Shapes } from '../shapes.js';
import { CarDamage, bendable, readyToBend } from './car-damage.js';
import { seatOf } from './car-inside.js';
import { CarSignals, findLenses } from './car-signals.js';
import { carMaterials } from './car-materials.js';
import { PARTS, carParts, wheelShape } from './car-parts.js';
import { refine } from './cutting.js';
import { makeDashboard } from './dashboard.js';
import { DriverInCar } from './driver-in-car.js';
import { makeHandlebars } from './handlebars.js';
import { Lamps } from './lamps.js';
import { makeLettering } from './lettering.js';
import { numberPlates } from './number-plates.js';
import { showScratches } from './scratches.js';
import { pointsOfEndPanes } from './pieces.js';
import { makeSteeringWheel } from './steering-wheel.js';
import { makeWipers } from './wipers.js';

const T = THREE;
const PLAYER = 1; // see people/looks.js
const PLATE = 3;
const CASTS_SHADOW = ['paint', 'glass', 'trim'];
const SHEET_EDGE = 0.14; // metres, see cutting.js
const WINDOW_TRAVEL = 0.42; // metres that the window goes down
const TAIL_LIGHT = { braking: 1.6, on: 0.6, off: 0 };
// The bodywork of the saloon stops short of the lower corners of the windscreen: [x, y].
const SALOON_CORNER = [
  [0.71, 1.045],
  [0.66, 1.03],
  [0.61, 1.012],
  [0.55, 0.992],
  [0.47, 0.97],
  [0.47, 0.85],
  [0.71, 0.85],
];

class PlayerCar {
  /** "paint", number "plate" and who drives ("look", see people/looks.js) are other ones for an opponent. */
  constructor(spec, { paint = spec.look.paint, look = PLAYER, plate = PLATE } = {}) {
    const parts = readyToBend(carParts(spec), spec);
    const seat = seatOf(spec);
    this.spec = spec;
    this.materials = carMaterials(spec);
    showScratches(this.materials.paint);
    this.materials.paint.color.set(paint);
    this.cloth = new T.MeshStandardMaterial({
      color: '#1a1511',
      roughness: 1,
      side: T.DoubleSide,
    });
    this.root = new T.Group();
    this.body = new T.Group();
    this.eye = seat.eye; // where the driver's eyes are: how far back, and how far to the right
    this.side = -seat.side;
    this.hasLightsOn = false;
    this.isInside = false; // seen from the driver's seat

    this.addBodywork(parts);
    this.window = this.addSideWindow(parts.glass);
    this.lining = this.addLining(parts.head);
    this.addControls(seat, look);
    this.lamps = new Lamps(this);
    this.signals = new CarSignals(this.body, findLenses(parts.trim));
    this.wipers = makeWipers(spec, parts.glass, this.materials.trim);
    this.add(this.wipers?.group);
    this.add(bendable(numberPlates(spec, plate), 0.06));
    this.add(makeLettering(spec));
    this.wheels = this.addWheels();
    this.boxes = showBoxes(spec);
    this.add(this.boxes?.group);
    this.addShadow(parts);
    this.damage = new CarDamage(this, parts);
    this.body.position.y = -spec.cgHeight;
    this.root.add(this.body);
  }

  add(thing) {
    if (thing) {
      this.body.add(thing);
    }
  }

  addBodywork(parts) {
    for (const name of PARTS) {
      if (parts[name]) {
        const mesh = new T.Mesh(parts[name], this.materials[name]);
        mesh.castShadow = CASTS_SHADOW.includes(name);
        mesh.receiveShadow = name === 'paint' || name === 'cabin';
        mesh.name = name;
        this.body.add(mesh);
      }
    }

    if (this.spec.look.model === 'saloon') {
      for (const side of [-1, 1]) {
        const edge = SALOON_CORNER.map(([x, y]) => new T.Vector2(x * side, y));
        const corner = new T.Mesh(new T.ShapeGeometry(new T.Shape(edge)), this.materials.paint);
        corner.position.z = this.spec.look.windscreen[0] - 0.012;
        corner.name = 'corner';
        corner.visible = false;
        this.body.add(corner);
      }
    }
  }

  /** Takes the driver's window out of the glass, so that it can be wound down. */
  addSideWindow(glass) {
    const split = splitSideWindow(glass);
    if (!split) {
      return null;
    }

    const window = new T.Mesh(split.window, this.materials.glass);
    const glazing = this.body.children.find(({ name }) => name === 'glass');
    glazing.geometry = split.rest;
    window.name = 'window';
    glazing.add(window);
    return window;
  }

  /** Dark cloth where the road would show through, seen from the driver's seat. */
  addLining(head) {
    const { look, width } = this.spec;
    const lining = new T.Group();
    lining.name = 'lining';
    lining.visible = false;
    this.body.add(lining);
    if (look.bars) {
      return lining;
    }

    const foot = look.windscreen[0];
    const addSheet = (shape, y, z) => {
      // It bends with the bonnet, so that no daylight comes in under it after a crash.
      const sheet = new T.Mesh(refine(shape.translate(0, y, z), SHEET_EDGE), this.cloth);
      lining.add(sheet);
    };

    head.computeBoundingBox();
    const { max, min } = head.boundingBox;
    const height = max.y - 0.2 + 0.04;
    const shelf = new T.PlaneGeometry(width * 0.97, 0.55).rotateX(-Math.PI / 2);
    const wall = new T.PlaneGeometry(width * 0.9, look.hood - 0.2);
    addSheet(wall, (look.hood + 0.2) / 2 - 0.02, foot + 0.1);
    // behind the lamps, and under the foot of the windscreen
    addSheet(new T.PlaneGeometry(width * 0.86, height), 0.2 + height / 2, min.z + 0.17);
    addSheet(shelf, look.hood - 0.09, foot - 0.12);
    return lining;
  }

  /** Dashboard, gear stick, the driver and the steering wheel or handlebars. */
  addControls(seat, look) {
    const { materials, spec } = this;
    const hasHandlebars = spec.look.bars;
    const front = hasHandlebars ? makeHandlebars(spec, materials) : makeDashboard(spec, materials);
    this.speedometer = front.speedometer;
    this.handlebars = front.turning;
    this.body.add(front.group);

    const stick = new T.Group();
    stick.position.set(0.01, seat.height - 0.17, seat.wheel + 0.2);
    if (!hasHandlebars) {
      stick.add(makeGearStick(materials.trim)); // with handlebars the gears are in the left grip
    }

    this.body.add(stick);
    this.driver = new DriverInCar(look, seat, stick);
    this.add(this.driver.group);
    if (!hasHandlebars) {
      const { group, rim } = makeSteeringWheel(spec, seat, materials);
      this.steeringWheel = rim;
      this.body.add(group);
    }
  }

  /** Four wheels, each in a group that steers. A car with three hides one at the front. */
  addWheels() {
    const shapes = [wheelShape(this.spec), wheelShape(this.spec, 0, 1)];
    return [0, 1, 2, 3].map((i) => {
      const steering = new T.Group();
      const wheel = new T.Mesh(shapes[i % 2], this.materials.trim);
      wheel.castShadow = true;
      steering.add(wheel);
      steering.visible = !(this.spec.threeWheels && i === 1);
      this.body.add(steering);
      return { steering, wheel };
    });
  }

  addShadow({ end, start }) {
    const { cgHeight, length, width } = this.spec;
    const { geo, mat } = contactShadow(width * 1.5, length * 1.2, 0.05 - cgHeight);
    const shadow = new T.Mesh(geo, mat);
    shadow.position.z = (start + end) / 2;
    this.root.add(shadow);
  }

  get jolt() {
    return this.driver.jolt;
  }

  get headShift() {
    return this.driver.headShift;
  }

  /**
   * From the driver's seat the glass goes, and the lamps turn dark: they fill the round openings in
   * the nose, through which the road would show.
   */
  showFromInside(isInside) {
    this.isInside = isInside;
    this.lining.visible = isInside;
    this.damage.windows.showFromInside(isInside);
    const loose = Object.values(this.damage.hanging).flatMap(
      (hanging) => hanging?.part.children ?? [],
    );
    for (const part of [...this.body.children, ...loose]) {
      if (part.name === 'glass') {
        part.visible = !isInside;
      } else if (part.name === 'corner') {
        part.visible = isInside;
      } else if (part.name === 'head') {
        const { material } = this.lamps.list.find(({ mesh }) => mesh === part);
        part.material = isInside ? this.cloth : material;
      }
    }
  }

  /** "side" is -1, 0 or 1. Returns whether the relay of the turn signals has just clicked. */
  signal(dt, side) {
    const hasClicked = this.signals.step(dt, side);
    this.speedometer.blink(this.signals.brightness);
    return hasClicked;
  }

  /**
   * "car" is the Vehicle from driving/vehicle.js, "gear" what the player has chosen (D, R or P) and
   * "gestures" what the driver does with the hands, see people/driver.js.
   */
  update(car, dt = 0, gear = 'D', gestures = null) {
    if (this.window) {
      const isOpen = gestures?.windowOpen || 0;
      this.window.visible = isOpen < 1;
      this.window.position.y = -WINDOW_TRAVEL * isOpen;
    }

    this.speedometer.show(Math.abs(car.speed) * 3.6);
    this.root.position.set(...car.position);
    this.root.quaternion.set(...car.rotation);
    this.turnWheels(car);
    const wheel = (car.steer * this.spec.lockTurns * Math.PI) / 180;
    if (this.handlebars) {
      this.handlebars.rotation.y = -car.steer * this.spec.maxSteer;
    } else {
      this.steeringWheel.rotation.z = -wheel;
    }

    this.boxes?.follow(car.cargo, this.root);
    this.wipers?.sweep(0);
    this.driver.update(dt, this.root.quaternion, car.velocity, -car.angularVelocity[1], {
      wheel,
      gear: { R: 'R', P: 'N' }[gear] || car.gear,
      steer: car.steer,
      isInside: this.isInside,
      temper: gestures,
    });
    this.shineTailLights(car.brake > 0.05);
    this.lamps.shine(dt, this.materials, this.isInside);
  }

  turnWheels(car) {
    car.wheels.forEach(({ steer, travel, turn, x, z }, i) => {
      const { steering, wheel } = this.wheels[i];
      steering.position.set(x, this.spec.radius + Math.max(travel, -ARCH.down), z);
      steering.rotation.y = -steer;
      wheel.rotation.x = -turn;
    });
  }

  /** Frees the shapes: every drive starts with a new car. */
  dispose() {
    this.root.traverse(({ geometry }) => geometry?.dispose());
    this.damage.dispose();
  }

  shineTailLights(isBraking) {
    const { braking, off, on } = TAIL_LIGHT;
    this.materials.tail.emissiveIntensity = isBraking ? braking : this.hasLightsOn ? on : off;
  }
}

function makeGearStick(material) {
  const shapes = new Shapes()
    .add(new T.CylinderGeometry(0.008, 0.01, 0.3, 7).translate(0, 0.15, 0), '#8d8f90')
    .add(new T.SphereGeometry(0.024, 10, 8).translate(0, 0.3, 0), '#17130f')
    .add(new T.CylinderGeometry(0.03, 0.055, 0.07, 9).translate(0, 0.02, 0), '#1d1a17');
  return new T.Mesh(shapes.geometry(), material);
}

/** { window, rest }, or null when the glass has no window beside the driver. */
function splitSideWindow(glass) {
  if (!glass.index) {
    return null;
  }

  const { normal, position } = glass.attributes;
  const triangles = glass.index.array;
  const isInEnd = pointsOfEndPanes(glass);
  const window = [];
  const rest = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const corners = [triangles[i], triangles[i + 1], triangles[i + 2]];
    const mean = (value) => (value(corners[0]) + value(corners[1]) + value(corners[2])) / 3;
    const isBesideDriver =
      !isInEnd[corners[0]] &&
      mean((k) => normal.getX(k)) < -0.6 &&
      mean((k) => position.getX(k)) < 0 &&
      corners.every((k) => position.getZ(k) < 0.24);
    (isBesideDriver ? window : rest).push(...corners);
  }

  const shapeOf = (list) => {
    const shape = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(glass.attributes)) {
      shape.setAttribute(name, attribute);
    }

    return shape.setIndex(list);
  };

  return window.length ? { window: shapeOf(window), rest: shapeOf(rest) } : null;
}

export { PlayerCar };
