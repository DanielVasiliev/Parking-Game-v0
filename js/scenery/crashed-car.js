// The car that ran into the bus: nobody inside, its nose pushed in, and what lies around it.

import { CARS } from '../driving/cars.js';
import { TrafficCar } from '../picture/cars/traffic-car.js';
import { placeAt } from '../picture/shapes.js';
import { dent } from './dents.js';

const T = THREE;
const DETAILED = 200; // points; smaller parts are left as they are
const CHROME = '#a3a29a';
// Where its nose was hit: across the car (half of it is 0.5), height, and how deep.
const HITS = [
  [-0.45, 0.55, 0.5],
  [0.1, 0.6, 0.62],
  [0.5, 0.62, 0.55],
  [-0.2, 0.85, 0.4],
  [0.35, 0.9, 0.42],
  [0.62, 0.5, 0.5],
  [-0.62, 0.6, 0.32],
];

function crashedCar({ car, paint }) {
  const spec = CARS[car];
  const { group } = new TrafficCar(spec, paint, false, null);
  const dents = HITS.map(([across, height, deep]) => ({
    p: [across * spec.width * 0.8, height, -spec.length / 2 + 0.05],
    d: [-0.12 * across, 0.12, 1],
    deep: deep * 0.62,
  }));
  for (const part of group.children) {
    const isShared = part.isMesh && part.userData.shared;
    const { normal, position } = part.geometry?.attributes || {};
    if (isShared && normal && position.count > DETAILED) {
      part.geometry = part.geometry.clone();
      part.userData.shared = false;
      dent(part, dents);
    }
  }

  return group;
}

/** Splinters of glass, a bent bumper and a ring from a lamp. */
function debris(shapes, { random }) {
  shapes.madeOf('metal');
  for (let i = 0; i < 70; i++) {
    const angle = random() * 6.283;
    const out = Math.sqrt(random()) * 1.5;
    const size = 0.012 + random() * 0.03;
    const splinter = new T.BoxGeometry(size, 0.006, size * (0.5 + random()));
    const turn = [random() * 0.3, random() * 3, random() * 0.3];
    shapes.add(
      splinter,
      i % 4 ? '#b9c4bd' : '#8c1f16',
      placeAt(Math.cos(angle) * out, 0.012, Math.sin(angle) * out, ...turn),
    );
  }

  const bumper = new T.CylinderGeometry(0.035, 0.035, 1.05, 8).rotateZ(Math.PI / 2);
  const ring = new T.TorusGeometry(0.12, 0.014, 6, 20).rotateX(Math.PI / 2);
  shapes
    .add(bumper, CHROME, placeAt(0.95, 0.05, 0.75, 0, 0.7))
    .add(ring, CHROME, placeAt(-1.1, 0.02, 0.5))
    .madeOf();
}

export { crashedCar, debris };
