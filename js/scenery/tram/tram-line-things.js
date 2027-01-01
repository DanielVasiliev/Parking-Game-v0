// What belongs to a tram line besides the tram: rails, the wire with the cables that hold it, poles
// where there is no house, and the signs at the stops. Where it all is: js/town/tram-line.js and
// js/town/tram-loop.js. A "line" here is the tramLine, the tramLoop or the tramLink from there.

import { Shapes, placeAt } from '../../picture/shapes.js';
import { GAUGE, WIRE, placeAlong } from '../../town/tram-line.js';
import { sign, write } from '../gas-station/station-parts.js';

const T = THREE;
const STEEL = '#b3aea3';
const GROOVE = '#26221e';
const COPPER = '#3b3029';
const CABLE = '#2c2a27';
const PORCELAIN = '#6b3a26';
const POLE = '#4d5a4c'; // the grey-green of all iron in the street
const RAIL = { head: 0.06, groove: 0.04, height: 0.034 }; // metres
const PIECE = 1; // metres of rail
const ON_WALL = 6.7; // the height of a hook, and of the top of a pole
const SIGN = { width: 0.42, height: 0.5, up: 2.55 };

/** A flat strip along the track, between two distances from its middle. */
function strip(city, { track }, from, to, height) {
  const positions = [];
  const corners = [];
  const count = Math.ceil(track.len / PIECE);
  for (let i = 0; i <= count; i++) {
    for (const o of [from, to]) {
      const [x, z] = placeAlong(track, Math.min(track.len, i * PIECE), o);
      positions.push(x, city.smooth(x, z) + height, z);
    }

    if (i) {
      const last = i * 2;
      corners.push(last - 2, last - 1, last + 1, last - 2, last + 1, last);
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const up = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  shape.setAttribute('normal', new T.Float32BufferAttribute(up, 3));
  shape.setIndex(from > to ? corners : corners.reverse());
  return shape;
}

function addRails(shapes, city, line) {
  for (const side of [-1, 1]) {
    const inner = (side * GAUGE) / 2;
    const outer = inner + side * RAIL.head;
    const groove = inner - side * RAIL.groove;
    shapes.madeOf('none').add(strip(city, line, inner, outer, RAIL.height), STEEL);
    shapes.add(strip(city, line, groove, inner, RAIL.height - 0.002), GROOVE);
  }
}

/** A thin round bar between two places [x, y, z]. */
function bar(shapes, from, to, radius, color, sides = 5) {
  const start = new T.Vector3(...from);
  const way = new T.Vector3(...to).sub(start);
  const turn = new T.Quaternion().setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    way.clone().normalize(),
  );
  const matrix = new T.Matrix4().compose(
    start.addScaledVector(way, 0.5),
    turn,
    new T.Vector3(1, 1, 1),
  );
  shapes.add(new T.CylinderGeometry(radius, radius, way.length(), sides), color, matrix);
}

/** Metres from the middle of the track to the house on that side, 1 or -1. Null if none is near. */
function wallAt(city, { farthestWall, track }, s, side) {
  let distance = 1;
  while (distance < farthestWall && !city.inside(...placeAlong(track, s, distance * side))) {
    distance += 0.02;
  }

  return distance < farthestWall ? distance * side : null;
}

/** Its foot in a collar, a ball on top, and the hook for the cable. */
function addPole(shapes, [x, ground, z]) {
  shapes
    .madeOf('metal')
    .disc(x, ground + 0.45, z, 0.13, 0.9, POLE, 'y', 14)
    .disc(x, ground + 0.92, z, 0.15, 0.05, POLE, 'y', 14)
    .disc(x, ground + ON_WALL / 2 + 0.2, z, 0.085, ON_WALL + 0.4, POLE, 'y', 12)
    .disc(x, ground + ON_WALL, z, 0.105, 0.09, POLE, 'y', 12)
    .ball(x, ground + ON_WALL + 0.47, z, 0.12, POLE);
}

/** The cable across the street, from the house (or pole) on one side to that on the other. */
function addHanger(shapes, city, line, { pole, s }) {
  const [x, z] = line.track.at(s);
  const ground = city.smooth(x, z);
  const clamped = [x, ground + WIRE + 0.12, z];
  for (const side of [-1, 1]) {
    const o = side < 0 && pole ? pole : wallAt(city, line, s, side);
    if (o === null) {
      continue; // the house on the other side holds it alone
    }

    const [endX, endZ] = placeAlong(line.track, s, o);
    const end = [endX, city.smooth(endX, endZ) + ON_WALL, endZ];
    if (side < 0 && pole) {
      addPole(shapes, [endX, end[1] - ON_WALL, endZ]);
    } else {
      shapes.madeOf('metal').ball(...end, 0.07, CABLE);
    }

    // a porcelain egg on each side keeps the current away from the walls
    const at = (part) => clamped.map((from, i) => from + (end[i] - from) * part);
    shapes.madeOf('none');
    bar(shapes, clamped, end, 0.009, CABLE);
    shapes.ball(...at(Math.min(0.6, 1.3 / Math.abs(o))), 0.05, PORCELAIN);
  }

  bar(shapes, clamped, [x, ground + WIRE, z], 0.02, CABLE);
}

function addWire(shapes, city, { hangers, track, wireEnds = track.len, wireStarts = [] }) {
  const spots = [wireStarts, hangers.map(({ s }) => s), wireEnds].flat().map((s) => {
    const [x, z] = track.at(s);
    return [x, city.smooth(x, z) + WIRE, z];
  });
  shapes.madeOf('none');
  for (let i = 1; i < spots.length; i++) {
    bar(shapes, spots[i - 1], spots[i], 0.011, COPPER);
  }
}

/** "FERMATA" in white on green, with the line and the name of the stop below. */
const drawStop = (name) => (context, width, height) => {
  context.fillStyle = '#e8e2cf';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#2f5a45';
  context.fillRect(width * 0.05, height * 0.04, width * 0.9, height * 0.36);
  write(context, 'FERMATA', [width / 2, height * 0.22], height * 0.17, '#f1ecda', width * 0.8);
  write(context, '14', [width / 2, height * 0.58], height * 0.3, '#221f1a');
  write(context, name, [width / 2, height * 0.86], height * 0.12, '#221f1a', width * 0.8);
};

function makeStopSign(city, shapes, { heading, name, place: [x, z] }, isDark) {
  const ground = city.ground(x, z);
  const { height, up, width } = SIGN;
  const turn = Math.PI - heading; // it looks along the street, both ways
  shapes
    .madeOf('metal')
    .disc(x, ground + 1.45, z, 0.028, 2.9, POLE, 'y', 10)
    .disc(x, ground + 0.03, z, 0.1, 0.06, POLE, 'y', 12);
  shapes.add(
    new T.BoxGeometry(width + 0.03, height + 0.03, 0.024),
    POLE,
    placeAt(x, ground + up, z, 0, turn, 0),
  );
  return [0, Math.PI].map((round) => {
    const face = turn + round;
    const place = [x + Math.sin(face) * 0.03, ground + up, z + Math.cos(face) * 0.03];
    return sign(place, [width, height], drawStop(name), { isDark, turn: face });
  });
}

/** Everything of a line that stands still, as a list of objects. */
function makeTramLine(city, line, { isDark, material }) {
  const rails = new Shapes();
  addRails(rails, city, line);
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.2,
  });
  const track = new T.Mesh(rails.geometry(), metal);
  track.receiveShadow = true;

  const shapes = new Shapes();
  for (const hanger of line.hangers) {
    addHanger(shapes, city, line, hanger);
  }

  addWire(shapes, city, line);
  const signs = line.signs.flatMap((sign) => makeStopSign(city, shapes, sign, isDark));
  const things = new T.Mesh(shapes.geometry(), material);
  things.castShadow = things.receiveShadow = true;
  return [track, things, ...signs];
}

export { makeTramLine };
