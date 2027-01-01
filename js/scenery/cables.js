// The overhead electric cables, with the irons and the white insulators that hold them on the houses,
// and the wooden poles. Where they run is in js/town/cables.js.

import { contactShadows } from '../picture/contact-shadows.js';
import { Shapes } from '../picture/shapes.js';
import {
  APART,
  CABLES,
  OFF_WALL,
  POLE_HEIGHT,
  SAG,
  behindKiosk,
  cableRuns,
  holdCables,
  poles,
} from '../town/cables.js';

const T = THREE;
const CABLE = '#26231f';
const IRON = '#3f3a34';
const PORCELAIN = '#e4dfd2';
const WOOD = '#6b543c';
const THICK = 0.011; // metres, half of a cable
const SEGMENT = 1.6; // metres; a cable is made of straight pieces of about this length
const IN_GROUND = 0.4;
const SIDE = 0.17; // metres from the middle of a pole to its insulators

/** A cable from place to place, [x, y, z], that hangs through a little. */
function addCable(shapes, from, to) {
  const length = Math.hypot(...to.map((value, i) => value - from[i]));
  const pieces = Math.max(4, Math.round(length / SEGMENT));
  const places = Array.from({ length: pieces + 1 }, (_, i) => {
    const part = i / pieces;
    const [x, y, z] = from.map((value, axis) => value + (to[axis] - value) * part);
    return new T.Vector3(x, y - 4 * part * (1 - part) * SAG * length, z);
  });
  const line = new T.CatmullRomCurve3(places);
  shapes.madeOf('none').add(new T.TubeGeometry(line, pieces * 2, THICK, 4), CABLE);
}

const levels = Array.from({ length: CABLES }, (_, i) => -i * APART);

function addInsulator(shapes, x, y, z) {
  shapes.madeOf('none').disc(x, y, z, 0.036, 0.05, PORCELAIN, 'y', 10);
  shapes.disc(x, y - 0.035, z, 0.05, 0.026, PORCELAIN, 'y', 10);
}

/** An upright iron in front of the wall, on two bars. */
function addBracket(shapes, { height, n, x, z }, ground) {
  const top = ground + height;
  const turn = Math.atan2(n[0], n[1]);
  const middle = top - ((CABLES - 1) * APART) / 2 - 0.05;
  shapes.madeOf('metal').disc(x, middle, z, 0.014, CABLES * APART + 0.1, IRON, 'y', 7);
  for (const y of [top - 0.1, top - (CABLES - 1) * APART - 0.12]) {
    const bar = new T.BoxGeometry(0.03, 0.03, OFF_WALL + 0.1);
    const matrix = new T.Matrix4()
      .makeRotationY(turn)
      .setPosition(x - (n[0] * OFF_WALL) / 2, y, z - (n[1] * OFF_WALL) / 2);
    shapes.add(bar, IRON, matrix);
  }

  levels.forEach((level) => addInsulator(shapes, x, top + level, z));
}

/** Where the run ends the current goes into the house, through a box on the wall. */
function addEndBox(shapes, { height, n, x, z }, ground) {
  const y = ground + height - CABLES * APART - 0.5;
  const at = (out) => [x - n[0] * (OFF_WALL - out), z - n[1] * (OFF_WALL - out)];
  const matrix = new T.Matrix4().makeRotationY(Math.atan2(n[0], n[1]));
  const [boxX, boxZ] = at(0.07);
  shapes.madeOf('metal');
  shapes.add(new T.BoxGeometry(0.24, 0.34, 0.14), '#6f6a5e', matrix.setPosition(boxX, y, boxZ));
  const [wireX, wireZ] = at(0.1);
  shapes.madeOf('none').disc(wireX, y + 0.35, wireZ, 0.012, 0.5, CABLE, 'y', 5);
}

function addPole(shapes, { x, z }, ground, height) {
  const post = new T.CylinderGeometry(0.085, 0.13, POLE_HEIGHT + IN_GROUND, 12);
  const middle = ground + (POLE_HEIGHT - IN_GROUND) / 2;
  shapes.madeOf('wood').add(post, WOOD, new T.Matrix4().makeTranslation(x, middle, z));
  shapes.madeOf('metal').disc(x, ground + POLE_HEIGHT, z, 0.1, 0.04, IRON, 'y', 12); // against rain
  for (const level of levels) {
    const y = ground + height + level;
    shapes.madeOf('metal').box(x, y - 0.06, z, 2 * SIDE, 0.028, 0.028, IRON);
    addInsulator(shapes, x - SIDE, y, z);
    addInsulator(shapes, x + SIDE, y, z);
  }
}

/** "feedAt" is where the gas station takes its current, [x, y, z], if there is one. */
function makeCables(city, houses, material, feedAt) {
  const mesh = (shapes, castShadow) => {
    const result = new T.Mesh(shapes.geometry(), material);
    result.castShadow = castShadow;
    result.receiveShadow = true;
    return result;
  };

  const groundAt = ({ x, z }) => city.smooth(x, z);
  const runs = cableRuns.map((run) => {
    const shapes = new Shapes();
    const held = run.map((support) => holdCables(support, houses));
    held.forEach((place, i) => {
      if (place.n) {
        addBracket(shapes, place, groundAt(place));
        if (i === 0 || i === held.length - 1) {
          addEndBox(shapes, place, groundAt(place));
        }
      }

      if (!i) {
        return;
      }

      const before = held[i - 1];
      for (const level of levels) {
        const at = (end, other) => {
          const aside = end.isPole ? Math.sign(other.x - end.x) * SIDE : 0;
          return [end.x + aside, groundAt(end) + end.height + level, end.z];
        };

        addCable(shapes, at(before, place), at(place, before));
      }
    });
    return mesh(shapes, false);
  });
  const wood = new Shapes();
  for (const place of poles) {
    addPole(wood, place, groundAt(place), holdCables(place).height);
  }

  if (feedAt) {
    const { height, x, z } = holdCables(behindKiosk);
    addCable(wood, [x + SIDE, groundAt(behindKiosk) + height - 2 * APART, z], feedAt);
    addInsulator(wood, feedAt[0], feedAt[1], feedAt[2]);
    wood.madeOf('metal').disc(feedAt[0], feedAt[1] - 0.2, feedAt[2], 0.016, 0.36, IRON, 'y', 7);
  }

  const feet = poles.map((place) => [place.x, groundAt(place) + 0.02, place.z, 0.8, 0.8]);
  return [...runs, mesh(wood, true), contactShadows(feet, 0.5)];
}

export { makeCables };
