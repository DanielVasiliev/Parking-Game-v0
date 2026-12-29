// The garage in the upper town: a small car up on the lift, a workbench and what belongs to it. x
// goes along the front with 0 in the middle, and -z into the room.

import { CARS } from '../../driving/cars.js';
import { PARTS, carParts, wheelShape } from '../../picture/cars/car-parts.js';
import { placeAt } from '../../picture/shapes.js';
import { BACK_WALL, picture } from './shop-fittings.js';

const T = THREE;
const SIMPLE = 1; // the level of detail of the car
const LIFT = 0.92; // metres from the floor to the wheels of the car
const CAR = { x: 0.85, z: -1.45, paint: '#c23a30' };
const STEEL = '#8f918c';
const DARK = '#2b2a28';
const RED = '#a83a2e';

/** A whole car, turned so that its left side looks at the street. */
function carOnLift(shapes) {
  const spec = CARS.city65;
  const parts = carParts(spec, SIMPLE);
  const place = placeAt(CAR.x, LIFT, CAR.z, 0, Math.PI / 2);
  const add = (shape, color) => shapes.join(shape.clone().applyMatrix4(place), color);
  for (const name of PARTS) {
    if (parts[name]) {
      add(parts[name], name === 'paint' ? CAR.paint : '#fff');
    }
  }

  for (const z of parts.axles) {
    for (const side of [-1, 1]) {
      const wheel = wheelShape(spec, SIMPLE, side);
      add(wheel.translate((side * spec.track) / 2, spec.radius, z), '#fff');
    }
  }
}

/** One thick piston out of the floor, with two rails for the wheels. */
function lift(shapes) {
  shapes
    .madeOf('metal')
    .disc(CAR.x, 0.02, CAR.z, 0.3, 0.04, DARK, 'y', 18)
    .disc(CAR.x, LIFT / 2, CAR.z, 0.12, LIFT - 0.1, '#b9bbb6', 'y', 16)
    .box(CAR.x, LIFT - 0.12, CAR.z, 0.5, 0.1, 1.1, '#28506a');
  for (const side of [-1, 1]) {
    const z = CAR.z + (side * CARS.city65.track) / 2;
    shapes.box(CAR.x, LIFT - 0.04, z, 2.7, 0.08, 0.24, '#28506a');
    for (const end of [-1, 1]) {
      shapes.box(CAR.x + end * 1.33, LIFT + 0.03, z, 0.05, 0.12, 0.24, '#d9b24a');
    }
  }

  shapes.madeOf();
}

/** With a vice and tins of oil. */
function workbench(shapes, left, right) {
  const middle = (left + right) / 2;
  const z = BACK_WALL + 0.32;
  shapes.madeOf('wood').box(middle, 0.86, z, right - left, 0.07, 0.6, '#7a5636');
  for (const x of [left + 0.08, right - 0.08]) {
    shapes.box(x, 0.42, z, 0.09, 0.82, 0.5, '#5a3f28');
  }

  shapes
    .madeOf('metal')
    .box(left + 0.3, 0.99, z + 0.08, 0.16, 0.18, 0.26, '#28506a')
    .box(left + 0.3, 1.09, z + 0.2, 0.22, 0.06, 0.06, STEEL)
    .madeOf();
  for (const [i, color] of [RED, '#d9b24a', '#3f6a4c', '#d9b24a'].entries()) {
    shapes.disc(left + 0.62 + i * 0.13, 0.97, z, 0.05, 0.15, color, 'y', 10);
  }
}

/** Spanners by size on a painted board. */
function toolBoard(shapes, left, right) {
  const middle = (left + right) / 2;
  shapes
    .madeOf('wood')
    .box(middle, 1.65, BACK_WALL + 0.03, right - left, 0.86, 0.03, '#d2b26a')
    .madeOf('metal');
  const count = Math.floor((right - left - 0.1) / 0.1);
  for (let i = 0; i < count; i++) {
    const x = left + 0.1 + i * 0.1;
    const long = 0.32 - (i % 6) * 0.03;
    const top = 2;
    shapes
      .box(x, top - long / 2, BACK_WALL + 0.06, 0.022, long, 0.014, STEEL)
      .disc(x, top - long, BACK_WALL + 0.06, 0.028, 0.014, STEEL, 'z', 8);
    if (i % 3 === 0) {
      shapes.box(x, 1.42, BACK_WALL + 0.06, 0.035, 0.22, 0.03, i % 2 ? RED : '#28506a');
    }
  }

  shapes.madeOf();
}

/** A red box with drawers, on wheels. */
function toolTrolley(shapes, x, z) {
  shapes.madeOf('metal').box(x, 0.48, z, 0.52, 0.66, 0.36, RED);
  for (let i = 0; i < 4; i++) {
    shapes
      .box(x, 0.25 + i * 0.155, z + 0.183, 0.47, 0.135, 0.01, '#bb4a3c')
      .box(x, 0.28 + i * 0.155, z + 0.195, 0.2, 0.016, 0.014, STEEL);
  }

  for (const side of [-1, 1]) {
    shapes.disc(x + side * 0.2, 0.07, z + 0.12, 0.07, 0.04, DARK, 'x', 10);
  }

  shapes
    .box(x - 0.08, 0.83, z, 0.24, 0.02, 0.03, STEEL, 0.5)
    .box(x + 0.12, 0.83, z + 0.04, 0.18, 0.02, 0.03, STEEL, -0.3)
    .madeOf();
}

function tyres(shapes, x, z, count) {
  for (let i = 0; i < count; i++) {
    const tyre = new T.TorusGeometry(0.2, 0.065, 7, 18).rotateX(Math.PI / 2);
    shapes.add(
      tyre,
      i % 2 ? '#262421' : '#2f2d29',
      placeAt(x + (i % 2) * 0.02, 0.07 + i * 0.13, z),
    );
  }
}

function garage(shapes, width) {
  const left = -width / 2;
  const benchEnd = left + 1.75;
  lift(shapes);
  carOnLift(shapes);
  workbench(shapes, left + 0.12, benchEnd);
  toolBoard(shapes, left + 0.15, benchEnd);
  toolTrolley(shapes, left + 0.5, -0.75);
  tyres(shapes, width / 2 - 0.42, -0.42, 4);
  picture(shapes, 0.1, 2.2, 0.4, 0.56, '#c9b78c');
  // a tray for the old oil under the engine
  shapes.disc(CAR.x + 1, 0.05, CAR.z, 0.24, 0.1, DARK, 'y', 16);
}

export { garage };
