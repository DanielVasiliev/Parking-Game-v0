// The parts of a window where somebody shows up: window leaves that swing into a dark room,
// shutters that can move, a watering can. scenery/houses/upper-windows.js builds the windows themselves; "place"
// is one of them. The origin is the middle of the sill, x along the wall and z out of it.

import { Shapes } from '../picture/shapes.js';

const T = THREE;
const turnedAt = (x, y, z, turnX) => new T.Matrix4().makeRotationX(turnX).setPosition(x, y, z);

const RECESS = 0.2; // metres from the front of the wall to the window
const ROOM = 1.5; // metres
const STREET_SIDE = 4; // of the box that is the room

let room = null; // materials that all windows share
let glass = null;

const roomMaterials = () =>
  (room ??= [0, 1, 2, 3, 4, 5].map(
    (side) =>
      new T.MeshBasicMaterial({
        color: side === 3 ? '#0d0a07' : '#080706', // the floor is a little lighter
        side: T.BackSide,
        visible: side !== STREET_SIDE,
      }),
  ));

const glassMaterial = () =>
  (glass ??= new T.MeshStandardMaterial({
    color: '#1b2226',
    roughness: 0.07,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
  }));

const isShared = (material) => material === glass || !!room?.includes(material);

/** Two window leaves on hinges, with the dark room behind them. */
class Panes {
  constructor(place, material) {
    const { h: height, w: width } = place;
    const depth = -RECESS - ROOM / 2 - 0.004;
    const box = new T.BoxGeometry(width + 0.04, height + 0.04, ROOM);
    this.group = new T.Group();
    this.group.add(new T.Mesh(box.translate(0, height / 2, depth), roomMaterials()));
    this.hinges = [-1, 1].map((side) => {
      const hinge = new T.Group();
      hinge.add(...paneMeshes(place, side, material));
      hinge.position.set((side * width) / 2, 0, -RECESS + 0.02);
      this.group.add(hinge);
      return hinge;
    });
  }

  /** From 0 (shut) to 1. */
  open(part) {
    const [left, right] = this.hinges;
    left.rotation.y = part * 1.5;
    right.rotation.y = -part * 1.5;
  }
}

/** The wooden frame of one leaf (side -1: left, 1: right) and its glass. */
function paneMeshes(place, side, material) {
  const FRAME = 0.055;
  const THICK = 0.035;
  const width = place.w / 2 - 0.004;
  const height = place.h;
  const middle = (-side * width) / 2;
  const colour = `#${place.frame.getHexString()}`;
  const parts = new Shapes();
  parts
    .madeOf('wood')
    .box((-side * FRAME) / 2, height / 2, 0, FRAME, height, THICK, colour)
    .box(-side * (width - FRAME / 2), height / 2, 0, FRAME, height, THICK, colour);
  for (const y of [FRAME / 2 + 0.01, height - FRAME / 2]) {
    parts.box(middle, y, 0, width, FRAME, THICK, colour);
  }

  for (let i = 1; i < place.bars; i++) {
    parts.box(middle, (height * i) / place.bars, 0, width, 0.026, THICK * 0.7, colour);
  }

  const frame = new T.Mesh(parts.madeOf().geometry(), material);
  frame.castShadow = true;
  frame.receiveShadow = true;
  const sheet = new T.PlaneGeometry(width, height).translate(middle, height / 2, 0);
  const pane = new T.Mesh(sheet, glassMaterial());
  pane.renderOrder = 2;
  return [frame, pane];
}

/** A pair of shutters that can move, in place of the ones built into the front. */
class Shutters {
  constructor(place, material) {
    this.halfWidth = place.w / 2;
    this.leafWidth = place.w / 2 - 0.006;
    this.standOff = (place.framed ? 0.1 : 0.062) + 0.035; // from the wall when folded back
    this.group = new T.Group();
    this.hinges = [-1, 1].map((side) => {
      const hinge = new T.Group();
      const leaf = new T.Mesh(shutterShape(place, side), material);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      hinge.add(leaf);
      this.group.add(hinge);
      return hinge;
    });
  }

  /** "angles" of the left and the right one in radians; 0 is shut. */
  turn(angles) {
    this.hinges.forEach((hinge, i) => {
      const side = i ? 1 : -1;
      const out = (this.standOff * (1 - Math.cos(angles[i]))) / 2;
      hinge.position.set(side * (this.halfWidth - 0.004), 0, -0.045 + out);
      hinge.rotation.y = side * angles[i];
    });
  }

  /** Where the hinge of a leaf is, as shutter-grip.js wants it. */
  hingeOf(i) {
    const { position, rotation } = this.hinges[i];
    const side = i ? 1 : -1;
    return { side, x: position.x, z: position.z, angle: rotation.y * side };
  }
}

function shutterShape(place, side) {
  const width = place.w / 2 - 0.006; // as leafWidth above
  const height = place.h - 0.025;
  const middle = (-side * width) / 2;
  const colour = `#${place.tint.getHexString()}`;
  const dark = `#${place.tint.clone().multiplyScalar(0.7).getHexString()}`;
  const parts = new Shapes();
  parts
    .madeOf('wood')
    .box(middle, height / 2 + 0.015, 0.0175, width - 0.02, height - 0.02, 0.012, dark);
  for (let y = 0.115; y < height - 0.075; y += 0.048) {
    const isAtRail = Math.abs(y - height / 2) <= 0.045;
    if (!isAtRail) {
      const slat = new T.BoxGeometry(width - 0.09, 0.052, 0.007);
      parts.add(slat, colour, turnedAt(middle, y, 0.0175, 0.6));
    }
  }

  parts
    .box(middle, 0.05, 0.02, width, 0.07, 0.042, colour)
    .box(middle, height - 0.02, 0.02, width, 0.07, 0.042, colour)
    .box(middle, height / 2, 0.02, width, 0.06, 0.042, colour);
  for (const x of [-side * 0.025, -side * (width - 0.025)]) {
    parts.box(x, height / 2 + 0.015, 0.02, 0.05, height, 0.042, colour);
  }

  return parts.madeOf().geometry();
}

/** Made of tin. The origin is where the hand holds it, the spout points along x. */
function makeWateringCan(material) {
  const TIN = '#7f8a86';
  const at = (x, y) => new T.Matrix4().makeTranslation(x, y, 0);
  const parts = new Shapes()
    .madeOf('metal')
    .add(new T.CylinderGeometry(0.062, 0.072, 0.15, 16), TIN, at(0, -0.14))
    .add(new T.TorusGeometry(0.055, 0.008, 6, 16, Math.PI), TIN, at(0, -0.055))
    .add(new T.CylinderGeometry(0.009, 0.016, 0.25, 8).rotateZ(-0.95), TIN, at(0.155, -0.105))
    .add(new T.CylinderGeometry(0.03, 0.012, 0.035, 12).rotateZ(-0.95), TIN, at(0.262, -0.03))
    .madeOf();
  const can = new T.Mesh(parts.geometry(), material);
  can.castShadow = true;
  return can;
}

const DROPS = 26;

/** The water that falls out of the can. */
class Drops {
  constructor() {
    const material = new T.MeshStandardMaterial({
      color: '#dfe8ea',
      roughness: 0.2,
      transparent: true,
      opacity: 0.75,
    });
    this.mesh = new T.InstancedMesh(
      new T.CylinderGeometry(0.0022, 0.0022, 0.035, 4),
      material,
      DROPS,
    );
    this.mesh.frustumCulled = false;
  }

  /** They fall from the spout of a can that is tilted by "tilt" radians. */
  fall([x, y, z], tilt, time) {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const spoutX = x + 0.275 * cos + 0.02 * sin;
    const spoutY = y + 0.275 * sin - 0.02 * cos;
    const matrix = new T.Matrix4();
    for (let i = 0; i < DROPS; i++) {
      const part = (time * 2.6 + i / DROPS + ((i * 7) % 5) * 0.11) % 1;
      const aside = ((i * 5) % 9) / 9 - 0.5;
      const fall = part * 0.32;
      matrix
        .makeRotationZ(0.25 * (1 - part))
        .setPosition(
          spoutX + ((0.05 * fall) / 0.1) * 0.35 + aside * 0.03,
          spoutY - fall * fall * 2.4 - 0.02 * part,
          z + (((i * 3) % 7) / 7 - 0.5) * 0.05,
        );
      this.mesh.setMatrixAt(i, matrix);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export { Drops, Panes, Shutters, isShared, makeWateringCan };
