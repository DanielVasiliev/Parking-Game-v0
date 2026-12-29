// The dashboard of the player's car: a painted steel panel with a rolled top, one round dial, a
// chrome strip, knobs and a glovebox.

import { Shapes } from '../shapes.js';
import { seatOf } from './car-inside.js';
import { Speedometer, faceMaterial, handMaterial, signalMaterial } from './speedometer.js';

const T = THREE;
const TOP_SPEED = 120;
const DIAL_DOWN = 0.105; // from the top of the panel to the middle of the dial
const KNOBS = [0.02, 0.075, 0.13];
// The panel seen from the side, from the windscreen over its rolled top and down: [z, y].
const PROFILE = [
  [-0.36, -0.03],
  [-0.06, -0.028],
  [-0.015, -0.034],
  [0.012, -0.055],
  [0.018, -0.085],
  [0.012, -0.2],
  [-0.03, -0.225],
];

/** { group, speedometer } */
function makeDashboard(spec, materials) {
  const { hood, model, windscreen } = spec.look;
  const width = spec.width * 0.74;
  const place = { x: -spec.width * 0.2, y: hood, z: seatOf(spec).wheel - 0.11 };
  const { x, y, z } = place;
  const group = new T.Group();
  group.add(makePanel(spec, width, place));

  const dark = new Shapes();
  const wall = windscreen[0] + 0.18;
  dark.box(0, y - 0.33 + (model ? 0.06 : 0), wall, spec.width * 0.8, 0.3, 0.03, '#1f1b17');
  const column = new T.CylinderGeometry(0.018, 0.022, 0.3, 12);
  column.rotateX(Math.PI / 2 - 0.45).translate(x, y - 0.074, z - 0.044);
  dark.add(column, '#26221e');
  for (const knob of KNOBS) {
    dark.disc(knob, y - 0.13, z + 0.028, 0.013, 0.03, '#1c1916', 'z', 14);
  }

  group.add(new T.Mesh(dark.geometry(), materials.trim));
  const ring = new T.TorusGeometry(0.07, 0.006, 8, 40);
  const strip = new T.CylinderGeometry(0.0035, 0.0035, width * 0.94, 6);
  ring.translate(x, y - DIAL_DOWN, z + 0.03);
  strip.rotateZ(Math.PI / 2).translate(0, y - 0.178, z + 0.018);
  group.add(new T.Mesh(ring, materials.chrome), new T.Mesh(strip, materials.chrome));
  group.add(...gloveboxEdges(width, place).map((edge) => new T.Mesh(edge, materials.seats)));
  return { group, speedometer: addDial(group, place) };
}

function makePanel(spec, width, { y, z }) {
  const positions = [];
  const triangles = [];
  PROFILE.forEach(([back, up], i) => {
    positions.push(-width / 2, y + up, z + back, width / 2, y + up, z + back);
    if (i) {
      const first = i * 2 - 2;
      triangles.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  });
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  const steel = new T.MeshStandardMaterial({
    color: new T.Color(spec.look.paint).multiplyScalar(0.82),
    roughness: 0.38,
    metalness: 0.1,
    side: T.DoubleSide,
  });
  const panel = new T.Mesh(shape, steel);
  panel.receiveShadow = true;
  return panel;
}

/** Four thin lines around the lid. */
function gloveboxEdges(width, { y, z }) {
  const left = 0.045 + 0.13;
  const right = width / 2 - 0.05;
  const low = y - 0.165;
  const high = y - 0.075;
  return [
    [left, low, right, low],
    [right, low, right, high],
    [right, high, left, high],
    [left, high, left, low],
  ].map(([x1, y1, x2, y2]) =>
    new T.CylinderGeometry(0.0022, 0.0022, Math.hypot(x2 - x1, y2 - y1), 5)
      .rotateZ(x2 !== x1 ? Math.PI / 2 : 0)
      .translate((x1 + x2) / 2, (y1 + y2) / 2, z + 0.0165),
  );
}

function addDial(group, { x, y, z }) {
  const face = new T.CircleGeometry(0.068, 40).translate(x, y - DIAL_DOWN, z + 0.026);
  const hand = new T.Mesh(
    new T.BoxGeometry(0.0035, 0.056, 0.002).translate(0, 0.02, 0),
    handMaterial(),
  );
  hand.position.set(x, y - DIAL_DOWN, z + 0.03);
  const lamp = new T.SphereGeometry(0.0075, 14, 8).scale(1, 1, 0.5);
  lamp.translate(x + 0.092, y - 0.078, z + 0.0175);
  const signalLamp = new T.Mesh(lamp, signalMaterial());
  group.add(new T.Mesh(face, faceMaterial(TOP_SPEED)), hand, signalLamp);
  return new Speedometer(TOP_SPEED, hand, signalLamp);
}

export { makeDashboard };
