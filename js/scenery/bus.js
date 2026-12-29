// A town bus with a round face: dark green below, pale green above. Built around its own middle,
// with the front to the north (-z).

import { Shapes, placeAt } from '../picture/shapes.js';
import { withSurface } from '../picture/surfaces.js';
import { dent, shadeFaces } from './dents.js';

const T = THREE;
const LENGTH = 8.6;
const WIDTH = 2.44;
const LOW = 0.4;
const TOP = 2.86;
const WAIST = 1.34; // where the pale line runs round it
const FRONT = -LENGTH / 2 - 0.012;
const REAR = LENGTH / 2 + 0.012;
const WHEELS = [-2.05, 2.72 - 0.35];
const AXLE = 0.47; // the height of the middle of the wheels
const SIDES = [-1, 1];

const CHROME = '#a9a89f';
const RUBBER = '#1d1b19';
const INDICATOR = '#b8742e';
const LOWER = new T.Color('#3f5c43');
const LINE = new T.Color('#d9d2b4');
const UPPER = new T.Color('#93a883');
const ROOF = new T.Color('#a9b79a');

// Along the bus, from the front: [from, to]. The doors are on the right-hand side.
const DOORS = [
  [-3.42, -2.62],
  [0.35, 1.35],
  [3.05, 3.85],
];
const WINDOWS_RIGHT = [
  [-2.5, -1.62],
  [-1.54, -0.66],
  [-0.58, 0.24],
  [1.47, 2.2],
  [2.28, 2.96],
];
const WINDOWS_LEFT = [
  [-3.5, -2.76],
  [-2.66, -1.78],
  [-1.7, -0.82],
  [-0.74, 0.14],
  [0.22, 1.1],
  [1.18, 2.06],
  [2.14, 3.02],
  [3.1, 3.84],
];

/** The sides lean in a little above the waist. */
const leanAt = (y) => (y > WAIST + 0.06 ? (y - WAIST) * 0.05 : 0);
const sideAt = (y) => WIDTH / 2 - leanAt(y);

function colorAt(y) {
  if (y < WAIST - 0.01) {
    return LOWER;
  }

  if (y < WAIST + 0.055) {
    return LINE;
  }

  return y < TOP - 0.36 ? UPPER : ROOF;
}

// ---------- the painted body, stretched over cross-sections

/** The outline cut across, smaller towards both ends. */
function crossSection({ drop, inset, z }) {
  const HEIGHTS = [0.55, 0.8, 1.05, WAIST - 0.03, WAIST, WAIST + 0.05, WAIST + 0.055, 1.7, 2.05];
  const width = WIDTH / 2 - inset;
  const top = TOP - drop;
  const round = 0.42; // the edge of the roof
  const half = [[width - 0.05, LOW + drop * 0.35]];
  for (const y of HEIGHTS) {
    half.push([width - leanAt(y), y]);
  }

  for (let i = 0; i <= 6; i++) {
    const angle = ((i / 6) * Math.PI) / 2;
    half.push([
      width - 0.06 - round + Math.cos(angle) * round,
      top - round * 0.8 + Math.sin(angle) * round * 0.8,
    ]);
  }

  half.push([(width - 0.06 - round) * 0.5, top + 0.02]);
  const mirrored = half.map(([x, y]) => [-x, y]).reverse();
  return [...half, [0, top + 0.035], ...mirrored].map(([x, y]) => [x, y, z]);
}

/** Where the cross-sections are: close together at the round ends. */
function sectionPlaces() {
  const places = [];
  for (let i = 0; i <= 8; i++) {
    const angle = ((i / 8) * Math.PI) / 2;
    const round = 0.43;
    places.push({
      z: -LENGTH / 2 + round * 0.8 * (1 - Math.sin(angle)),
      inset: round * (1 - Math.cos(angle)),
      drop: 0.2 * (1 - Math.cos(angle)),
    });
  }

  places.sort((a, b) => a.z - b.z);
  for (let z = -LENGTH / 2 + 0.7; z < LENGTH / 2 - 0.5; z += 0.42) {
    places.push({ z, inset: 0, drop: 0 });
  }

  for (let i = 0; i <= 6; i++) {
    const angle = ((i / 6) * Math.PI) / 2;
    const round = 0.4;
    places.push({
      z: LENGTH / 2 - round * 0.6 + round * 0.6 * Math.sin(angle),
      inset: round * (1 - Math.cos(angle)),
      drop: 0.18 * (1 - Math.cos(angle)),
    });
  }

  return places;
}

function bodyShape() {
  const sections = sectionPlaces().map(crossSection);
  const positions = [];
  const colors = [];
  const addTriangle = (y, ...corners) => {
    const { b, g, r } = colorAt(y);
    for (const corner of corners) {
      positions.push(...corner);
      colors.push(r, g, b);
    }
  };

  for (let i = 1; i < sections.length; i++) {
    for (let j = 1; j < sections[0].length; j++) {
      const a = sections[i - 1][j - 1];
      const b = sections[i - 1][j];
      const c = sections[i][j];
      const d = sections[i][j - 1];
      const y = (a[1] + b[1] + c[1] + d[1]) / 4;
      addTriangle(y, a, c, b);
      addTriangle(y, a, d, c);
    }
  }

  closeEnd(sections[0], false, addTriangle);
  closeEnd(sections.at(-1), true, addTriangle);
  const shape = new T.BufferGeometry();
  const empty = new Float32Array(positions.length);
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  shape.setAttribute('normal', new T.Float32BufferAttribute(empty, 3));
  const faces = Array.from({ length: positions.length / 9 }, (_, i) => i);
  shadeFaces(shape.attributes, faces, { precision: 500, sharpest: 0.6 });
  return shape;
}

/** Fills the first or the last cross-section, in strips from one side to the other. */
function closeEnd(section, isRear, addTriangle) {
  const last = section.length - 1;
  for (let j = 1; j <= last / 2; j++) {
    const a = section[j - 1];
    const b = section[j];
    const strip = [a, b, section[last - j], section[last - j + 1]];
    if (!isRear) {
      strip.reverse();
    }

    const y = (a[1] + b[1]) / 2;
    addTriangle(y, strip[0], strip[1], strip[2]);
    addTriangle(y, strip[0], strip[2], strip[3]);
  }
}

function makeBody(dents) {
  const paint = withSurface(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.12,
      side: T.DoubleSide,
    }),
    'plain',
  );
  const body = new T.Mesh(bodyShape(), paint);
  dent(body, dents);
  body.castShadow = body.receiveShadow = true;
  return body;
}

// ---------- everything that is not painted metal

class BusTrim {
  constructor() {
    this.shapes = new Shapes().madeOf('metal');
    this.panes = []; // of glass, as four corners each
    this.addWindows();
    this.addDoors();
    for (const side of SIDES) {
      this.addSide(side);
    }

    this.addFace();
    this.addRear();
    this.shapes.madeOf();
  }

  /** A window in a rubber frame. High ones have a bar where the upper part slides open. */
  addPane(side, z1, z2, y1, y2) {
    const xAt = (y, out = 0.012) => side * (sideAt(y) + out);
    const { shapes } = this;
    const corners = [
      [xAt(y1), y1, z1],
      [xAt(y1), y1, z2],
      [xAt(y2), y2, z2],
      [xAt(y2), y2, z1],
    ];
    this.panes.push(side > 0 ? corners.reverse() : corners);
    const y = (y1 + y2) / 2;
    const z = (z1 + z2) / 2;
    const height = y2 - y1;
    const length = z2 - z1;
    for (const edge of [z1, z2]) {
      shapes.box(xAt(y), y, edge, 0.02, height + 0.05, 0.035, RUBBER);
    }

    for (const edge of [y1, y2]) {
      shapes.box(xAt(edge), edge, z, 0.02, 0.035, length + 0.03, RUBBER);
    }

    if (height > 0.5 && length > 0.5 && y1 > 1.3) {
      const bar = y2 - 0.24;
      shapes.box(xAt(bar, 0.018), bar, z, 0.014, 0.022, length, CHROME);
    }
  }

  addWindows() {
    for (const [from, to] of WINDOWS_LEFT) {
      this.addPane(-1, from, to, 1.5, 2.3);
    }

    for (const [from, to] of WINDOWS_RIGHT) {
      this.addPane(1, from, to, 1.5, 2.3);
    }
  }

  /** Folding doors with two leaves. */
  addDoors() {
    for (const [from, to] of DOORS) {
      const middle = (from + to) / 2;
      for (const [start, end] of [
        [from, middle - 0.01],
        [middle + 0.01, to],
      ]) {
        this.addPane(1, start + 0.07, end - 0.07, 1.36, 2.26);
        this.addPane(1, start + 0.07, end - 0.07, 0.72, 1.22);
      }

      for (const z of [from, middle, to]) {
        this.shapes.box(sideAt(1.4) + 0.008, 1.42, z, 0.018, 1.9, 0.022, RUBBER);
      }

      this.shapes.box(sideAt(0.45) - 0.02, 0.4, middle, 0.12, 0.05, to - from, RUBBER);
    }
  }

  /** A chrome strip and two wheels in their arches. */
  addSide(side) {
    const { shapes } = this;
    const xAt = (out) => side * (WIDTH / 2 + out);
    shapes.box(xAt(0.012), 0.62, 0, 0.02, 0.035, LENGTH - 1.3, CHROME);
    for (const z of WHEELS) {
      const arch = new T.CircleGeometry(0.6, 26, 0, Math.PI).rotateY((side * Math.PI) / 2);
      const edge = new T.TorusGeometry(0.6, 0.022, 6, 24, Math.PI).rotateY(Math.PI / 2);
      shapes
        .add(arch, '#0d0c0b', placeAt(xAt(0.004), AXLE, z))
        .add(edge, '#31493a', placeAt(xAt(0.006), AXLE, z))
        .disc(xAt(-0.15), AXLE, z, AXLE, 0.28, RUBBER, 'x', 28)
        .disc(xAt(-0.005), AXLE, z, 0.27, 0.03, '#8c8778', 'x', 24)
        .disc(xAt(0.015), AXLE, z, 0.1, 0.06, '#5d5a50', 'x', 14);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const nut = [AXLE + Math.sin(angle) * 0.18, z + Math.cos(angle) * 0.18];
        shapes.disc(xAt(0.012), ...nut, 0.018, 0.03, '#3c3a35', 'x', 8);
      }
    }
  }

  addWindscreen(x1, x2) {
    const [y1, y2] = [1.46, 2.16];
    this.panes.push([
      [x2, y1, FRONT],
      [x1, y1, FRONT],
      [x1, y2, FRONT],
      [x2, y2, FRONT],
    ]);
    for (const x of [x1, x2]) {
      this.shapes.box(x, (y1 + y2) / 2, FRONT, 0.035, y2 - y1 + 0.05, 0.02, RUBBER);
    }

    for (const y of [y1, y2]) {
      this.shapes.box((x1 + x2) / 2, y, FRONT, x2 - x1 + 0.03, 0.035, 0.02, RUBBER);
    }
  }

  /**
   * Two panes with a post between them, the number above, round lamps, a grille with bars, the
   * bumper, wipers and mirrors.
   */
  addFace() {
    const { shapes } = this;
    this.addWindscreen(-0.73, -0.02);
    this.addWindscreen(0.02, 0.73);
    shapes.box(0, 2.36, FRONT + 0.02, 1.1, 0.24, 0.06, RUBBER);
    for (const x of [-0.52, 0.52]) {
      shapes
        .disc(x, 0.92, FRONT - 0.01, 0.125, 0.07, CHROME, 'z', 22)
        .disc(x, 0.92, FRONT - 0.05, 0.1, 0.02, '#e4dfcc', 'z', 22)
        .disc(x * 1.17, 1.17, FRONT, 0.045, 0.05, INDICATOR, 'z', 14);
    }

    for (let i = 0; i < 6; i++) {
      shapes.box(0, 0.74 + i * 0.07, FRONT - 0.008, 0.62, 0.022, 0.03, CHROME);
    }

    shapes.box(0, 0.92, FRONT, 0.7, 0.46, 0.012, '#20241f');
    shapes.box(0, AXLE, FRONT - 0.05, 1.5, 0.13, 0.09, CHROME);
    for (const side of SIDES) {
      const end = new T.BoxGeometry(0.36, 0.13, 0.09);
      shapes.add(end, CHROME, placeAt(side * 0.9, AXLE, FRONT + 0.05, 0, side * -0.6));
    }

    shapes.box(0, AXLE, REAR + 0.03, 1.8, 0.12, 0.08, CHROME);
    for (const x of [-0.36, 0.36]) {
      shapes.box(x - 0.1, 1.7, FRONT - 0.02, 0.012, 0.46, 0.012, RUBBER);
    }

    for (const side of SIDES) {
      const arm = new T.CylinderGeometry(0.01, 0.01, 0.34, 6);
      shapes.add(arm, CHROME, placeAt(side * 1.12, 2.0, FRONT + 0.1, 0.5, 0, side * -0.9));
      shapes.box(side * 1.3, 1.92, FRONT + 0.02, 0.12, 0.24, 0.03, RUBBER);
    }
  }

  /** One window, the lamps, slots for the engine and the exhaust. */
  addRear() {
    const { shapes } = this;
    this.panes.push([
      [-0.7, 1.5, REAR],
      [0.7, 1.5, REAR],
      [0.68, 2.12, REAR],
      [-0.68, 2.12, REAR],
    ]);
    for (const y of [1.5, 2.12]) {
      shapes.box(0, y, REAR, 1.42, 0.035, 0.02, RUBBER);
    }

    for (const x of [-0.7, 0.7]) {
      shapes.box(x, 1.81, REAR, 0.035, 0.64, 0.02, RUBBER);
    }

    for (const x of [-0.74, 0.74]) {
      shapes
        .disc(x, 0.82, REAR, 0.055, 0.04, '#7d1f17', 'z', 14)
        .disc(x, 0.97, REAR, 0.04, 0.04, INDICATOR, 'z', 14);
    }

    for (let i = 0; i < 7; i++) {
      shapes.box(0, 0.7 + i * 0.07, REAR, 0.9, 0.025, 0.02, '#2b3a2e');
    }

    shapes.disc(-0.95, 0.36, LENGTH / 2 - 0.05, 0.035, 0.3, '#3a3733', 'z', 10);
  }

  mesh() {
    const material = withSurface(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.5,
        metalness: 0.1,
        side: T.DoubleSide,
      }),
      'plain',
    );
    const mesh = new T.Mesh(this.shapes.geometry(), material);
    mesh.castShadow = true;
    return mesh;
  }

  glass(isDark) {
    const positions = this.panes.flatMap(([a, b, c, d]) => [a, c, b, a, d, c].flat());
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.computeVertexNormals();
    return new T.Mesh(
      shape,
      new T.MeshStandardMaterial({
        color: isDark ? '#14161a' : '#2f3a3c',
        roughness: 0.12,
        metalness: 0.35,
        side: T.DoubleSide,
      }),
    );
  }
}

/** Where the bus goes, as pale letters on black. They glow a little at night. */
function destination(text, width, height, isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const context = canvas.getContext('2d');
  const size = Math.round(canvas.height * 0.74);
  context.fillStyle = '#17150f';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#efe6c8';
  context.font = `700 ${size}px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height * 0.54, canvas.width * 0.92);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const glow = { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35 };
  return new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({ map, roughness: 0.6, ...(isDark ? glow : {}) }),
  );
}

/** "dents" are the places where it was hit, see dents.js. */
function makeBus(isDark, dents) {
  const trim = new BusTrim();
  const front = destination('12   MERCATO', 1.02, 0.19, isDark);
  const side = destination('12', 0.3, 0.2, isDark);
  front.position.set(0, 2.36, FRONT - 0.018);
  front.rotation.y = Math.PI;
  side.position.set(WIDTH / 2 + 0.014 - 0.03, 2.42, -1.1);
  side.rotation.y = Math.PI / 2;
  return new T.Group().add(makeBody(dents), trim.mesh(), trim.glass(isDark), front, side);
}

export { makeBus };
