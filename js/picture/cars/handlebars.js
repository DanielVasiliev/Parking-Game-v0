// What the player sees in the three-wheeled pickup: handlebars on a column with a dial in the
// middle, a shelf with the morning's list on it, and a small mirror.

import { seatOf } from './car-inside.js';
import { Speedometer, faceMaterial, handMaterial, signalMaterial } from './speedometer.js';

const T = THREE;
const TOP_SPEED = 80;
const LIST = ['Consegne', 'arance  2', 'insalata', 'vino  24', 'olio  6', 'pane', 'sapone'];

/** { group, speedometer, turning }: "turning" follows the front wheel. */
function makeHandlebars(spec, materials) {
  const { columnLean, handlebars, wheel, wheelHeight } = seatOf(spec);
  const { chrome } = materials;
  const steel = new T.MeshStandardMaterial({
    color: new T.Color(spec.look.paint).multiplyScalar(0.86),
    roughness: 0.36,
    metalness: 0.1,
  });
  const rubber = new T.MeshStandardMaterial({ color: '#1b1917', roughness: 0.85 });
  const group = new T.Group();
  const column = new T.Group();
  const turning = new T.Group();
  column.position.set(0, wheelHeight, wheel);
  column.rotation.x = columnLean;
  group.add(column);
  column.add(turning);
  const tube = new T.CylinderGeometry(0.026, 0.032, 0.62, 16).translate(0, -0.36, 0);
  column.add(new T.Mesh(tube, steel));
  for (const side of [-1, 1]) {
    turning.add(...makeGrip(side, handlebars, chrome, rubber));
  }

  const speedometer = addDial(turning, steel, chrome);
  const front = wheel - 0.13;
  group.add(makeShelf(front, steel), makeList(front), makeMirror(front, rubber, chrome));
  return { group, speedometer, turning };
}

/** A round bar that bends through some points. */
function bentBar(points, radius, material, sides = 10) {
  const curve = new T.CatmullRomCurve3(points.map((point) => new T.Vector3(...point)));
  const bar = new T.Mesh(new T.TubeGeometry(curve, 24, radius, sides), material);
  bar.castShadow = true;
  return bar;
}

/** The bar on one side, its rubber grip and its lever. */
function makeGrip(side, [width, up, back], chrome, rubber) {
  const start = [side * (width - 0.1), up + 0.004, back - 0.028];
  const bar = [[side * 0.03, 0, 0], [side * 0.1, 0.012, 0.004], start, [side * width, up, back]];
  const grip = [
    start,
    [side * (width - 0.04), up + 0.002, back - 0.012],
    [side * (width + 0.035), up, back + 0.012],
  ];
  const lever = [
    [side * (width - 0.11), up + 0.004, back - 0.045],
    [side * (width - 0.07), up + 0.002, back - 0.062],
    [side * (width + 0.03), up - 0.006, back - 0.038],
  ];
  return [
    bentBar(bar, 0.0125, chrome),
    bentBar(grip, 0.0185, rubber, 14),
    bentBar(lever, 0.0052, chrome, 8),
  ];
}

function addDial(turning, steel, chrome) {
  const pod = new T.SphereGeometry(1, 28, 18).scale(0.088, 0.05, 0.082);
  const housing = new T.Mesh(pod.translate(0, 0.012, -0.008), steel);
  housing.castShadow = true;
  turning.add(housing);

  const dial = new T.Group();
  dial.position.set(0, 0.052, 0.012);
  dial.rotation.x = -1.05;
  turning.add(dial);
  const rim = new T.CylinderGeometry(0.05, 0.058, 0.03, 28);
  dial.add(
    new T.Mesh(new T.CircleGeometry(0.047, 40), faceMaterial(TOP_SPEED)),
    new T.Mesh(new T.TorusGeometry(0.049, 0.0045, 8, 40), chrome),
    new T.Mesh(rim.rotateX(Math.PI / 2).translate(0, 0, -0.017), steel),
  );
  const hand = new T.Mesh(
    new T.BoxGeometry(0.0028, 0.038, 0.0015).translate(0, 0.013, 0),
    handMaterial(),
  );
  hand.position.z = 0.003;
  dial.add(hand);

  const lamp = new T.SphereGeometry(0.0065, 14, 8).translate(0.064, 0.038, 0.03);
  const signalLamp = new T.Mesh(lamp, signalMaterial());
  turning.add(signalLamp);
  return new Speedometer(TOP_SPEED, hand, signalLamp);
}

/** A shelf under the windscreen that follows the round nose. */
function makeShelf(front, steel) {
  const noseAt = (x) => front - 0.455 + 0.26 * Math.abs(x / 0.5) ** 2.5;
  const edge = new T.Shape();
  edge.moveTo(-0.5, 0.06);
  for (let i = 0; i <= 20; i++) {
    const x = -0.44 + i * 0.044;
    edge.lineTo(x, -noseAt(x) + front - 0.004);
  }

  edge.lineTo(0.5, 0.06);
  edge.quadraticCurveTo(0.46, 0.02, 0.36, 0.03);
  edge.quadraticCurveTo(0, 0.09, -0.36, 0.03);
  edge.quadraticCurveTo(-0.46, 0.02, -0.5, 0.06);
  const board = new T.ExtrudeGeometry(edge, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 16,
  });
  const shelf = new T.Mesh(board.rotateX(-Math.PI / 2).translate(0, 0.945, front), steel);
  shelf.receiveShadow = shelf.castShadow = true;
  return shelf;
}

/** The morning's deliveries, written by hand on lined paper. */
function makeList(front) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 180;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e6dcc0';
  context.fillRect(0, 0, 128, 180);
  context.strokeStyle = '#a8b0b4';
  for (let y = 34; y < 176; y += 14) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(128, y);
    context.stroke();
  }

  context.fillStyle = '#2c3a66';
  context.font = 'italic 15px Georgia, serif';
  LIST.forEach((line, i) => context.fillText(line, i ? 16 : 30, 24 + i * 20));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const list = new T.Mesh(
    new T.PlaneGeometry(0.1, 0.14).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map, roughness: 0.9 }),
  );
  list.position.set(0.2, 0.9605, front - 0.16);
  list.rotation.y = -0.25;
  list.receiveShadow = true;
  return list;
}

function makeMirror(front, rubber, chrome) {
  const mirror = new T.Group();
  const glass = new T.CircleGeometry(1, 28).scale(0.078, 0.021, 1).translate(0, 0, 0.0125);
  const stem = new T.CylinderGeometry(0.004, 0.004, 0.06, 6).translate(0, 0.045, -0.004);
  mirror.position.set(0, 1.455, front - 0.1);
  mirror.rotation.x = 0.12;
  mirror.add(
    new T.Mesh(new T.SphereGeometry(1, 20, 12).scale(0.085, 0.026, 0.012), rubber),
    new T.Mesh(glass, chrome),
    new T.Mesh(stem, chrome),
  );
  return mirror;
}

export { makeHandlebars };
