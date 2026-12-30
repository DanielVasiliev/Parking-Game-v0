// The truck of the electricity company: an arm in two parts on a turntable, with a basket in which two
// workers mend the cables, and a third one at the levers. At night the arm is folded over the cabin
// and everybody has gone home. Where it stands: js/town/lift-truck.js.

import { areLoaded, peopleMaterial } from '../people/looks.js';
import { contactShadows } from '../picture/contact-shadows.js';
import { truckMaterials } from '../picture/cars/delivery-trucks.js';
import { addBoards, addFlatCab, addFrame } from '../picture/cars/truck-kinds.js';
import { SIDES, TruckShapes } from '../picture/cars/truck-parts.js';
import { Shapes } from '../picture/shapes.js';
import { BESIDE, LIFT_TRUCK, liftTruck, placeOfBasket } from '../town/lift-truck.js';
import { sign, write } from './gas-station/station-parts.js';
import { ShopWorker } from './shops/shop-workers.js';

const T = THREE;
const PAINT = '#b8772e';
const STEEL = '#7d7b74';
const DARK = '#2b2826';
const BOARDS = '#94794f';
const BED = { start: 1.46, floor: 0.84 }; // metres from the front bumper, and from the road
const TURRET = { along: 2.62, top: 1.86 };
const BASKET = { width: 1.42, depth: 0.78, rail: 1.02 };
const ELBOW = { part: 0.36, up: 4.25 }; // how far towards the basket, and above the turntable
const OPERATOR = { look: 1002, x: 0.42, z: 1.62 }; // on the bed, behind the turntable
const LEVERS = 0.95; // metres above the bed

// What they do, as in js/scenery/shops/shop-work.js. In the basket the cables are ahead, at -z.
const tasksInBasket = (cableUp) => {
  const [high, middle, low] = [0, 0.28, 0.56].map((down) => cableUp - down);
  const reach = -BESIDE + 0.1;
  return [
    [
      {
        ...{ x: -0.34, z: -0.08, face: 0, lasts: 8, bend: 0.12, nod: -0.1 },
        ...{ right: [-0.2, middle, reach], left: [-0.46, middle, reach], does: 'turn' },
        holds: ['wrench'],
      },
      {
        ...{ x: -0.34, z: -0.08, face: 0, lasts: 6, bend: 0.16, nod: 0.05 },
        ...{ right: [-0.22, low, reach], left: [-0.48, low, reach], does: 'tap' },
        holds: ['hammer'],
      },
      { x: -0.34, z: -0.04, face: 0.9, lasts: 5, nod: 0.05 },
    ],
    [
      {
        ...{ x: 0.36, z: -0.08, face: 0, lasts: 9, bend: 0.1, nod: -0.15 },
        ...{ right: [0.54, high, reach], left: [0.22, high, reach] },
      },
      {
        ...{ x: 0.36, z: -0.08, face: 0, lasts: 6, bend: 0.14, nod: 0 },
        ...{ right: [0.5, middle, reach], left: [0.2, high, reach], does: 'turn' },
        holds: ['screwdriver'],
      },
      // looks down and calls to the one at the levers
      { x: 0.3, z: 0.06, face: Math.PI - 0.5, lasts: 5, right: [0.42, 1.02, 0.37], nod: 0.35 },
    ],
  ];
};

class LiftTruck {
  constructor(city, houses, { isDark, material }) {
    this.city = city;
    this.material = material;
    this.isAtWork = !isDark;
    this.root = this.placeOnGround();
    this.workers = [];
    this.addTruck(isDark);
    this.addArm(houses);
    if (this.isAtWork && areLoaded()) {
      this.addWorkers();
    }
  }

  placeOnGround() {
    const { heading, length, x, z } = liftTruck;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const reach = length * 0.3;
    const heightAt = (ahead, right) =>
      this.city.smooth(x + sin * ahead + cos * right, z - cos * ahead + sin * right);
    const [front, back] = [heightAt(reach, 0), heightAt(-reach, 0)];
    const [left, right] = [heightAt(0, -0.8), heightAt(0, 0.8)];
    const root = new T.Group();
    root.position.set(x, (front + back) / 2, z);
    root.rotation.set(
      Math.atan((front - back) / (2 * reach)),
      -heading,
      Math.atan((right - left) / 1.6),
      'YXZ',
    );
    root.updateMatrixWorld(true);
    return root;
  }

  mesh(shape, material, castShadow = true) {
    const result = new T.Mesh(shape, material);
    result.castShadow = castShadow;
    result.receiveShadow = true;
    this.root.add(result);
  }

  addTruck(isDark) {
    const { length, width } = LIFT_TRUCK;
    const truck = new TruckShapes(LIFT_TRUCK);
    const axles = [0.78, 3.62];
    const { floor, start } = BED;
    addFlatCab(truck, {
      axle: axles[0],
      color: PAINT,
      length: 1.36,
      top: 1.94,
      width: width - 0.06,
    });
    addFrame(truck, start, floor);
    truck.wheels(axles, 0.34, width / 2 - 0.03, PAINT);
    truck.tailLamps(0.7, 0.52);
    truck.trim.madeOf('none');
    // tool boxes along both sides of the bed
    for (const side of SIDES) {
      const across = [side * (width / 2), side * (width / 2 - 0.3)].sort((a, b) => a - b);
      truck.box(across, [floor, floor + 0.34], [start, length], PAINT);
      for (const along of [start + 1.05, start + 2.12]) {
        const edge = side * (width / 2 + 0.002);
        truck.box(
          [edge - 0.004, edge + 0.004],
          [floor + 0.03, floor + 0.31],
          [along, along + 0.012],
          DARK,
        );
      }
    }

    addBoards(
      truck,
      [-width / 2 + 0.3, width / 2 - 0.3],
      [floor - 0.01, floor + 0.02],
      [start, length],
      1,
      BOARDS,
    );
    truck.trim.madeOf('none');
    this.addFeet(truck);
    this.addTurret(truck);
    const materials = truckMaterials();
    this.mesh(truck.metalGeometry(), materials.metal);
    this.mesh(truck.trim.geometry(), materials.trim);
    this.mesh(truck.glassGeometry(), materials.glass, false);
    for (const side of SIDES) {
      const place = [side * (width / 2 + 0.006), floor + 0.17, truck.front + start + 1.6];
      const options = { isDark, turn: (side * Math.PI) / 2 };
      this.root.add(sign(place, [0.98, 0.2], drawOwner, options));
    }

    const shadow = contactShadows([[0, 0.02, 0, width * 1.35, length * 1.1]], 0.75);
    this.root.add(shadow);
  }

  /** Four legs that take the weight off the springs. */
  addFeet(truck) {
    for (const along of [1.62, 4.42]) {
      for (const side of SIDES) {
        const foot = side * 1.04;
        const z = truck.front + along;
        truck.bar([side * 0.7, 0.62, z], [foot, 0.56, z], 0.045, STEEL, 8);
        truck.bar([foot, 0.6, z], [foot, 0.06, z], 0.036, STEEL, 8);
        truck.trim.disc(foot, 0.04, z, 0.13, 0.05, DARK, 'y', 14);
      }
    }
  }

  addTurret(truck) {
    const z = truck.front + TURRET.along;
    truck.trim
      .disc(0, BED.floor + 0.08, z, 0.42, 0.14, STEEL, 'y', 24)
      .disc(0, BED.floor + 0.2, z, 0.33, 0.12, DARK, 'y', 24)
      .disc(0, (BED.floor + TURRET.top) / 2 + 0.1, z, 0.17, TURRET.top - BED.floor, PAINT, 'y', 16);
    // the levers
    const desk = z + 0.72;
    truck.bar(
      [OPERATOR.x, BED.floor, desk],
      [OPERATOR.x, BED.floor + LEVERS - 0.1, desk],
      0.03,
      DARK,
    );
    truck.trim.box(OPERATOR.x, BED.floor + LEVERS - 0.1, desk, 0.36, 0.1, 0.16, STEEL);
    for (const x of [-0.1, 0, 0.1]) {
      const top = [OPERATOR.x + x, BED.floor + LEVERS + 0.1, desk + 0.03];
      truck.bar([OPERATOR.x + x, BED.floor + LEVERS - 0.06, desk], top, 0.008, DARK);
      truck.trim.ball(...top, 0.02, '#8c2f22');
    }
  }

  // ---------- the arm and the basket, in the space of the truck

  addArm(houses) {
    const front = -LIFT_TRUCK.length / 2;
    const shoulder = new T.Vector3(0, TURRET.top, front + TURRET.along);
    let elbow = new T.Vector3(0, TURRET.top + 0.2, 1.95);
    this.basket = new T.Matrix4().makeTranslation(0, 2.06, front + 0.72);
    if (this.isAtWork) {
      const { cableUp, turn, x, y, z } = placeOfBasket(this.city, houses);
      this.cableUp = cableUp;
      const inTown = new T.Matrix4().makeRotationY(turn).setPosition(x, y, z);
      this.basket = this.root.matrixWorld.clone().invert().multiply(inTown);
      const there = new T.Vector3().setFromMatrixPosition(this.basket);
      elbow = shoulder
        .clone()
        .lerp(there, ELBOW.part)
        .setY(TURRET.top + ELBOW.up);
    }

    const pivot = new T.Vector3(0, 0.3, BASKET.depth / 2 + 0.14).applyMatrix4(this.basket);
    const shapes = new Shapes().madeOf('none');
    beam(shapes, shoulder, elbow, 0.24, PAINT);
    beam(shapes, elbow, pivot, 0.18, PAINT);
    const upper = elbow.clone().lerp(pivot, 0.55);
    beam(shapes, upper, pivot, 0.13, STEEL);
    // the ram that lifts it
    const low = shoulder.clone().add(new T.Vector3(0, -0.42, 0));
    const ram = shoulder.clone().lerp(elbow, 0.5);
    const middle = low.clone().lerp(ram, 0.55);
    beam(shapes, low, middle, 0.11, DARK);
    beam(shapes, middle, ram, 0.06, '#b5b2a8');
    const across = new T.Vector3().crossVectors(
      elbow.clone().sub(shoulder),
      pivot.clone().sub(elbow),
    );
    for (const [joint, radius] of [
      [shoulder, 0.2],
      [elbow, 0.19],
      [pivot, 0.12],
    ]) {
      const pin = new T.CylinderGeometry(radius, radius, 0.32, 16);
      const turned = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        across.lengthSq() > 1e-6 ? across.clone().normalize() : new T.Vector3(1, 0, 0),
      );
      shapes.add(pin, DARK, new T.Matrix4().compose(joint, turned, new T.Vector3(1, 1, 1)));
    }

    this.mesh(shapes.geometry(), this.material);
    const basket = new T.Mesh(basketShape(), this.material);
    basket.castShadow = basket.receiveShadow = true;
    basket.applyMatrix4(this.basket);
    this.root.add(basket);
  }

  addWorkers() {
    const options = { material: peopleMaterial(), toolMaterial: this.material };
    const inBasket = this.root.matrixWorld.clone().multiply(this.basket);
    tasksInBasket(this.cableUp).forEach((tasks, i) => {
      this.workers.push(new ShopWorker({ look: 1002 + i, tasks }, inBasket, options));
    });
    const onBed = this.root.matrixWorld
      .clone()
      .multiply(new T.Matrix4().makeTranslation(0, BED.floor + 0.02, 0));
    const { look, x } = OPERATOR;
    const desk = -LIFT_TRUCK.length / 2 + TURRET.along + 0.72;
    const place = { x, z: desk + 0.46 };
    const levers = {
      right: [x + 0.1, LEVERS + 0.09, desk + 0.03],
      left: [x - 0.1, LEVERS + 0.09, desk + 0.03],
    };
    const tasks = [
      { ...place, ...levers, face: 0, lasts: 9, nod: -0.35, turn: 0.2 },
      { ...place, ...levers, face: 0, lasts: 4, nod: 0.3, bend: 0.08 },
      { ...place, face: 0.7, lasts: 6, nod: -0.4 },
    ];
    this.workers.push(new ShopWorker({ look: look + 2, tasks }, onBed, options));
  }

  get objects() {
    return [this.root, ...this.workers.map((worker) => worker.root)];
  }
}

/** A square beam from one place to another. */
function beam(shapes, from, to, thick, color) {
  const way = to.clone().sub(from);
  const length = way.length();
  const matrix = new T.Matrix4()
    .lookAt(to, from, new T.Vector3(0, 1, 0))
    .setPosition(from.clone().addScaledVector(way, 0.5));
  shapes.add(new T.BoxGeometry(thick * 0.8, thick, length), color, matrix);
}

/** The middle of its floor is at 0, 0, 0; the long side runs along x. */
function basketShape() {
  const { depth, rail, width } = BASKET;
  const [right, back] = [width / 2, depth / 2];
  const shapes = new Shapes().madeOf('wood').box(0, -0.03, 0, width, 0.04, depth, BOARDS);
  shapes.madeOf('none').box(0, -0.07, 0, width * 0.8, 0.05, 0.08, DARK);
  shapes.box(0, 0.12, back + 0.08, 0.12, 0.42, 0.14, DARK);
  for (const up of [0.03, rail * 0.55, rail]) {
    const [tall, thick] = up < 0.1 ? [0.14, 0.018] : [0.035, 0.035];
    for (const side of SIDES) {
      shapes.box(0, up, side * back, width, tall, thick, PAINT);
      shapes.box(side * right, up, 0, thick, tall, depth, PAINT);
    }
  }

  for (const x of [-right, 0, right]) {
    for (const z of [-back, back]) {
      shapes.box(x, rail / 2, z, 0.035, rail, 0.035, PAINT);
    }
  }

  return shapes.madeOf().geometry();
}

function drawOwner(context, width, height) {
  context.clearRect(0, 0, width, height);
  write(
    context,
    'SERVIZIO ELETTRICO',
    [width / 2, height / 2],
    height * 0.52,
    '#ece2c6',
    width * 0.96,
  );
}

export { LiftTruck };
