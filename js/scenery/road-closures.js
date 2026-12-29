// What closes the main street where it leaves the town: road works at one end, at the other a bus
// and a car that ran into each other. Where it all stands is in "shut" in js/town/town.js.

import { contactShadow } from '../picture/contact-shadows.js';
import { Shapes } from '../picture/shapes.js';
import { makeBus } from './bus.js';
import { crashedCar, debris } from './crashed-car.js';
import { pipes, roller, sand, tools } from './road-work-things.js';

const T = THREE;
const SOLID = { mess: debris, pipes, roller, tools };
// How far from its middle the ground is felt for, so that a long thing lies flat on a slope.
const REACH = { bus: 2.2, wreck: 1, roller: 1.4, heap: 0.6 };
const SHADOW = { bus: [3.3, 9.6], roller: [2.6, 5] };

/** Stands a thing on the ground, leaning with it. */
function placeOnGround(thing, { heading, x, z }, reach, city) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const groundAt = (right, back) =>
    city.ground(x - back * sin + right * cos, z + back * cos + right * sin);
  const front = groundAt(0, -reach);
  const back = groundAt(0, reach);
  const left = groundAt(-0.6, 0);
  const right = groundAt(0.6, 0);
  thing.position.set(x, (front + back) / 2, z);
  thing.rotation.set(
    Math.atan2(front - back, 2 * reach),
    -heading,
    Math.atan2(right - left, 1.2),
    'YXZ',
  );
}

function makeThing(place, { isDark, material, random }) {
  if (place.type === 'bus') {
    return makeBus(isDark, place.dents || []);
  }

  if (place.type === 'wreck') {
    return crashedCar(place);
  }

  const isHeap = place.type === 'heap';
  const shapes = new Shapes();
  (isHeap ? sand : SOLID[place.type])(shapes, { random });
  const thing = new T.Mesh(shapes.geometry(), material);
  thing.castShadow = thing.receiveShadow = true;
  if (isHeap) {
    thing.scale.set(place.size, place.size * 1.15, place.size);
  }

  return thing;
}

/** Puts it all in place: a list of objects. "options" are { isDark, material, random }. */
function makeRoadClosures(city, options) {
  return (city.def.shut || []).map((place) => {
    const { type } = place;
    const thing = makeThing(place, options);
    placeOnGround(thing, place, REACH[type] ?? 0.5, city);
    if (SHADOW[type]) {
      const { geo, mat } = contactShadow(...SHADOW[type]);
      thing.add(new T.Mesh(geo, mat));
    }

    return thing;
  });
}

export { makeRoadClosures };
