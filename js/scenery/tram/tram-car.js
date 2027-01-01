// A tram as they ran in Rome from 1927 on, 13 m long, in two greens: a cab at the front only, doors
// at both ends of the right side, and a bow on the roof that slides along the wire. What the two of
// them do is in js/traffic/tram.js and loop-tram.js. Its space: the front is at -z, x is to the right, y up from the rails.

import { ease } from '../../numbers.js';
import { sittingPassenger } from '../../people/figure.js';
import { contactShadow } from '../../picture/contact-shadows.js';
import { Shapes, placeAt } from '../../picture/shapes.js';
import { GAUGE, TRAM, WIRE } from '../../town/tram-line.js';
import { sign, write } from '../gas-station/station-parts.js';
import { makeMaterials } from '../landmarks/railcar.js';
import {
  BELT,
  FRAME,
  HEAD,
  LINE,
  LOWER,
  SILL,
  TOP,
  UPPER,
  addBody,
  doorways,
} from './tram-body.js';

const T = THREE;
const IRON = '#2b2825';
const WOOD = '#7a5230';
const BRASS = '#b09a62';
const WHEEL = 0.365; // its radius
const AXLES = { front: 0.85, rear: 0.725 }; // metres from the middle of a bogie
const STEP_FOOT = 0.4;
const LEAF_OPEN = 1.45; // radians
const BOW = { foot: 3.3, lean: 0.36, width: 0.62 }; // height, radians, half the width at the top
const BOW_TURNS = 2; // seconds
const DETAILS = 55; // metres; farther off nobody can make out passengers or signs
const SEAT_PITCH = 0.92;
const ROWS = 8;
// [row, side, who it is]; the seats all look ahead
const PASSENGERS = [
  [1, -1, 5],
  [2, 1, 8],
  [4, -1, 0],
  [5, 1, 4],
  [6, -1, 7],
];
const DRIVER = { x: -0.1, z: -5.35, look: 10 };
const CONDUCTOR = { x: -0.5, z: 4.9, look: 2 };

class TramCar {
  /**
   * "end" is the last stop, on the sign in front. All trams of this kind had an odd "number" from
   * 2001 to 2265.
   */
  constructor(city, conditions, isDark, { end, number }) {
    this.city = city;
    this.root = new T.Group();
    this.details = new T.Group();
    this.root.add(this.details);
    this.isDark = isDark;
    this.clock = 0;
    const materials = makeMaterials(isDark, conditions.isWet);
    this.addShapes(materials);
    this.leaves = this.addDoors(materials);
    this.bow = this.addBow(materials.grime);
    this.bowSide = -1; // it leans away from where the tram goes
    this.addSigns(end, number);
    this.addPeople();
    const { geo, mat } = contactShadow(3, 14.2);
    this.root.add(new T.Mesh(geo, mat));
    this.root.visible = false;
  }

  addShapes(materials) {
    const parts = {
      paint: new Shapes().madeOf('metal'),
      grime: new Shapes().madeOf('metal'),
      cabin: new Shapes(),
      glass: new Shapes(),
    };
    addBody(parts);
    addFront(parts);
    addRear(parts);
    addUnderside(parts.grime);
    addRoofThings(parts.grime);
    addCabin(parts.cabin);
    for (const [name, shapes] of Object.entries(parts)) {
      const mesh = new T.Mesh(shapes.geometry(), materials[name]);
      mesh.castShadow = name !== 'glass';
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  /** Two leaves for each door, which fold inwards: { hinge, shut, turn }. */
  addDoors(materials) {
    const leaves = [];
    for (const { from, to } of doorways()) {
      const heading = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
      const width = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
      const { panel, pane } = makeLeaf(width - 0.015);
      for (const [corner, shut, turn] of [
        [from, heading, -1],
        [to, heading + Math.PI, 1],
      ]) {
        const hinge = new T.Group();
        hinge.add(new T.Mesh(panel, materials.paint), new T.Mesh(pane, materials.glass));
        hinge.position.set(corner[0] - 0.03, 0, corner[1]);
        this.root.add(hinge);
        leaves.push({ hinge, shut, turn });
      }
    }

    return leaves;
  }

  addBow(material) {
    const shapes = new Shapes().madeOf('metal');
    const height = WIRE - BOW.foot;
    const length = height / Math.cos(BOW.lean);
    const tube = (...places) =>
      new T.TubeGeometry(
        new T.CatmullRomCurve3(places.map((place) => new T.Vector3(...place))),
        24,
        0.02,
        6,
      );
    const arm = (side) => [
      [side * 0.42, 0, 0],
      [side * 0.5, length * 0.45, 0],
      [side * BOW.width, length * 0.86, 0],
      [side * (BOW.width - 0.12), length - 0.03, 0],
      [0, length, 0],
    ];
    shapes.add(tube(...arm(-1)), IRON).add(tube(...arm(1)), IRON);
    shapes.box(0, length * 0.45, 0, 1, 0.03, 0.03, IRON);
    const bow = new T.Mesh(shapes.geometry(), material);
    bow.position.y = BOW.foot;
    bow.castShadow = true;
    this.root.add(bow);
    return bow;
  }

  addSigns(end, number) {
    const { details, isDark } = this;
    const [front] = [-TRAM.halfLength - 0.012];
    const pale = '#e9dfb9';
    const drawLine = (context, width, height) => {
      context.fillStyle = '#ece5d0';
      context.fillRect(0, 0, width, height);
      write(context, '14', [width / 2, height / 2], height * 0.8, '#1d1a16');
    };

    const drawEnd = (context, width, height) => {
      context.fillStyle = '#ece5d0';
      context.fillRect(0, 0, width, height);
      const size = height * 0.66;
      write(context, end, [width / 2, height / 2], size, '#1d1a16', width * 0.9);
    };

    const drawNumber = (context, width, height) =>
      write(context, number, [width / 2, height / 2], height * 0.9, pale, width);
    const lit = { glow: 0.7, isDark };
    const right = TRAM.halfWidth + 0.012;
    details.add(
      sign([0, 3.24, -6.03], [0.44, 0.34], drawLine, { ...lit, turn: Math.PI }),
      sign([0, 2.55, front], [0.86, 0.2], drawEnd, { ...lit, turn: Math.PI }),
      sign([0, 0.82, front], [0.34, 0.13], drawNumber, { isDark, turn: Math.PI }),
      sign([0, 1.2, -front], [0.34, 0.13], drawNumber, { isDark }),
      sign([right, 1.12, -3.6], [0.34, 0.13], drawNumber, { isDark, turn: Math.PI / 2 }),
      sign([-right, 1.12, -3.6], [0.34, 0.13], drawNumber, { isDark, turn: -Math.PI / 2 }),
      sign([right, 1.08, 0], [0.3, 0.36], drawArms, { isDark, turn: Math.PI / 2 }),
      sign([-right, 1.08, 0], [0.3, 0.36], drawArms, { isDark, turn: -Math.PI / 2 }),
    );
  }

  addPeople() {
    const seated = PASSENGERS.map(([row, side, look]) => ({
      x: side * 0.72,
      z: seatAt(row),
      look,
    }));
    const people = [...seated, DRIVER, CONDUCTOR].map(({ look, x, z }) => {
      const figure = sittingPassenger(look);
      figure?.position.set(x, TRAM.floor - 0.02, z);
      return figure;
    });
    if (people.every(Boolean)) {
      this.details.add(asOneObject(people));
    }
  }

  // ---------- while driving

  /** On the rails, level with the ground under both bogies. */
  place({ front, heading, rear, x, z }) {
    const { city, root } = this;
    const frontHeight = city.smooth(...front);
    const rearHeight = city.smooth(...rear);
    root.position.set(x, (frontHeight + rearHeight) / 2 + 0.02, z);
    const pitch = Math.atan2(frontHeight - rearHeight, 2 * TRAM.toBogie);
    root.rotation.set(pitch, -heading, 0, 'YXZ');
  }

  /** "tram" says where it is, "eye" where the camera is, "sees" whether a place is in view. */
  update(tram, seconds, eye, sees) {
    if (!tram) {
      this.root.visible = false;
      return;
    }

    const { front, rear } = tram.pose;
    this.root.visible = tram.isInTown && (sees(...front) || sees(...rear));
    if (!this.root.visible) {
      return;
    }

    const { x, z } = tram.pose;
    this.details.visible = Math.hypot(x - eye.x, z - eye.z) < DETAILS;
    this.clock += seconds;
    this.place(tram.pose);
    const shake = Math.min(1, tram.speed / 4);
    this.root.position.y += Math.sin(this.clock * 9) * 0.003 * shake;
    this.root.rotation.z = Math.sin(this.clock * 4.3) * 0.004 * shake;
    for (const { hinge, shut, turn } of this.leaves) {
      hinge.rotation.y = shut + turn * LEAF_OPEN * tram.doorsOpen;
    }

    this.leanBow(tram.isBacking, seconds);
  }

  /** It leans back from where the tram goes. When that changes it swings over, under the wire. */
  leanBow(isBacking, seconds) {
    const goal = isBacking ? 1 : -1;
    const step = (2 * seconds) / BOW_TURNS;
    this.bowSide += Math.max(-step, Math.min(step, goal - this.bowSide));
    const lean = BOW.lean * (2 * ease((this.bowSide + 1) / 2) - 1);
    this.bow.rotation.x = -lean;
    this.bow.scale.y = Math.cos(BOW.lean) / Math.cos(lean); // held down by the wire
  }
}

const PARTS = ['getX', 'getY', 'getZ', 'getW'];

/** Things of one material that stand still beside each other: drawn in one go. */
function asOneObject(meshes) {
  const all = new T.BufferGeometry();
  const index = [];
  let corners = 0;
  const places = [];
  for (const { geometry, position } of meshes) {
    places.push(geometry.clone().translate(position.x, position.y, position.z));
    index.push(...Array.from(geometry.index.array, (corner) => corner + corners));
    corners += geometry.attributes.position.count;
  }

  for (const [name, { itemSize }] of Object.entries(places[0].attributes)) {
    const values = new Float32Array(corners * itemSize);
    let end = 0;
    for (const { attributes } of places) {
      const attribute = attributes[name];
      for (let i = 0; i < attribute.count; i++) {
        for (let part = 0; part < itemSize; part++) {
          values[end++] = attribute[PARTS[part]](i);
        }
      }
    }

    all.setAttribute(name, new T.BufferAttribute(values, itemSize));
  }

  all.setIndex(index);
  const mesh = new T.Mesh(all, meshes[0].material);
  mesh.userData = { ...meshes[0].userData };
  return mesh;
}

const seatAt = (row) => -3.2 + row * SEAT_PITCH;

/** The arms of the city: a red shield with gold letters. */
function drawArms(context, width, height) {
  context.fillStyle = '#6f231c';
  context.strokeStyle = '#c2a45a';
  context.lineWidth = width * 0.05;
  context.beginPath();
  context.moveTo(width * 0.12, height * 0.08);
  context.lineTo(width * 0.88, height * 0.08);
  context.lineTo(width * 0.88, height * 0.55);
  context.quadraticCurveTo(width * 0.84, height * 0.82, width * 0.5, height * 0.95);
  context.quadraticCurveTo(width * 0.16, height * 0.82, width * 0.12, height * 0.55);
  context.closePath();
  context.fill();
  context.stroke();
  write(context, 'SPQR', [width / 2, height * 0.42], height * 0.24, '#d8bd72', width * 0.62);
}

/** One leaf of a door, from its hinge along x. */
function makeLeaf(width) {
  const panel = new Shapes().madeOf('metal');
  const middle = width / 2;
  const post = 0.05;
  panel.box(middle, (STEP_FOOT + BELT) / 2, 0, width, BELT - STEP_FOOT, 0.03, LOWER);
  panel.box(middle, BELT + 0.02, 0, width, 0.045, 0.036, LINE);
  panel.box(middle, (BELT + SILL) / 2 + 0.02, 0, width, SILL - BELT, 0.03, UPPER);
  panel.box(middle, HEAD - 0.04, 0, width, 0.08, 0.03, UPPER);
  for (const x of [post / 2, width - post / 2]) {
    panel.box(x, (SILL + HEAD) / 2, 0, post, HEAD - SILL, 0.03, UPPER);
  }

  const pane = new Shapes().box(
    middle,
    (SILL + HEAD) / 2,
    0,
    width - 2 * post,
    HEAD - SILL,
    0.008,
    '#fff',
  );
  return { panel: panel.geometry(), pane: pane.geometry() };
}

function addFront({ cabin, grime }) {
  const front = -TRAM.halfLength;
  // one big lamp in the middle, as they had
  grime.disc(0, 1.13, front - 0.04, 0.15, 0.1, '#8d8a7d', 'z', 24);
  cabin.madeOf('none').disc(0, 1.13, front - 0.095, 0.125, 0.02, '#fff3cf', 'z', 24);
  addBumper(grime, front - 0.03);
  grime.box(-0.12, 1.86, front - 0.03, 0.014, 0.6, 0.014, IRON);
  // the box with the number of the line, on the roof
  grime.box(0, 3.24, -5.92, 0.5, 0.4, 0.2, FRAME);
  for (const x of [-0.17, 0.17]) {
    grime.box(x, 3.02, -5.92, 0.03, 0.12, 0.03, IRON);
  }

  // the driver's controller and brake wheel
  grime.box(-0.3, TRAM.floor + 0.5, front + 0.45, 0.32, 1, 0.26, '#3a4238');
  grime.disc(-0.3, TRAM.floor + 1.03, front + 0.45, 0.12, 0.03, BRASS, 'y', 14);
  grime.disc(0.12, TRAM.floor + 0.98, front + 0.42, 0.17, 0.025, IRON, 'y', 18);
  grime.disc(0.12, TRAM.floor + 0.49, front + 0.42, 0.02, 0.98, IRON, 'y', 8);
}

function addRear({ cabin, grime }) {
  const rear = TRAM.halfLength;
  addBumper(grime, rear + 0.03);
  for (const x of [-0.5, 0.5]) {
    grime.disc(x, 1.05, rear - 0.0, 0.075, 0.08, '#8d8a7d', 'z', 16);
    cabin.madeOf('none').disc(x, 1.05, rear + 0.045, 0.058, 0.02, '#8a1d14', 'z', 16);
  }
}

function addBumper(grime, z) {
  grime.box(0, 0.6, z, 1.3, 0.14, 0.08, IRON);
  grime.box(0, 0.47, z, 0.2, 0.12, 0.2, IRON); // the coupling
}

/** Frame, bogies with their wheels, boxes under the floor and the steps. */
function addUnderside(grime) {
  grime.box(0, 0.7, 0, 2, 0.12, 9.4, IRON);
  for (const [z, half] of [
    [-TRAM.toBogie, AXLES.front],
    [TRAM.toBogie, AXLES.rear],
  ]) {
    for (const side of [-1, 1]) {
      grime.box(side * 0.92, 0.42, z, 0.09, 0.16, half * 2 + 0.5, '#38322c');
      grime.box(side * 0.94, 0.42, z, 0.1, 0.26, 0.4, IRON);
      for (const axle of [-half, half]) {
        const x = side * (GAUGE / 2 + 0.03);
        grime.disc(x, WHEEL, z + axle, WHEEL, 0.09, '#5a5148', 'x', 26);
        grime.disc(x + side * 0.03, WHEEL, z + axle, WHEEL * 0.74, 0.06, '#3a342e', 'x', 22);
        grime.box(side * 0.95, WHEEL, z + axle, 0.13, 0.2, 0.2, IRON);
      }
    }

    grime.box(0, 0.45, z, 1.7, 0.18, 0.3, IRON);
  }

  for (const [x, z, length] of [
    [-0.75, -0.6, 1.3],
    [-0.75, 0.9, 1],
    [0.75, 0.1, 1.9],
  ]) {
    grime.box(x, 0.48, z, 0.5, 0.34, length, '#38322c');
  }

  for (const { from, to } of doorways()) {
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    grime.box(middle[0] - 0.12, STEP_FOOT - 0.02, middle[1], 0.34, 0.04, 0.98, '#4a443c');
    grime.box(middle[0] - 0.32, STEP_FOOT + 0.19, middle[1], 0.03, 0.4, 0.98, IRON);
    for (const end of [from, to]) {
      grime.box(end[0] + 0.03, 1.55, end[1], 0.025, 0.9, 0.025, BRASS);
    }
  }
}

/** Vents, resistors, and what the bow stands on. */
function addRoofThings(grime) {
  for (const z of [-4.2, -2.6, 2.6, 4.2]) {
    grime.box(0, TOP + 0.02, z, 0.5, 0.12, 0.34, '#6d6e64');
  }

  for (const side of [-1, 1]) {
    grime.box(side * 0.42, TOP + 0.08, 0, 0.07, 0.2, 1.3, IRON);
    grime.box(side * 0.42, BOW.foot - 0.06, 0, 0.1, 0.12, 0.16, IRON);
    grime.disc(side * 0.3, BOW.foot - 0.02, 0, 0.05, 0.3, '#4a463f', 'x', 10);
  }

  grime.disc(0, BOW.foot, 0, 0.025, 0.95, IRON, 'x', 8);
  grime.box(0, TOP + 0.1, 1.5, 0.95, 0.2, 0.8, '#57584f');
}

/** The floor, seats of wood in rows, bulkheads and the poles to hold on to. */
function addCabin(cabin) {
  const { floor } = TRAM;
  cabin.madeOf('wood').box(0, floor - 0.03, 0, 2.16, 0.06, 9.2, '#5a4632');
  for (const end of [-1, 1]) {
    cabin.box(0, floor - 0.03, end * 5.4, 1.55, 0.06, 1.8, '#5a4632');
  }

  for (let row = 0; row < ROWS; row++) {
    const z = seatAt(row);
    for (const side of [-1, 1]) {
      cabin.box(side * 0.72, floor + 0.4, z, 0.7, 0.05, 0.44, WOOD);
      const back = new T.BoxGeometry(0.7, 0.5, 0.04);
      cabin.add(back, WOOD, placeAt(side * 0.72, floor + 0.7, z + 0.24, 0.12));
      cabin.box(side * 0.72, floor + 0.2, z + 0.05, 0.05, 0.4, 0.3, IRON);
    }
  }

  for (const z of [-4.55, 4.55]) {
    for (const side of [-1, 1]) {
      cabin.box(side * 0.76, floor + 0.95, z, 0.68, 1.9, 0.04, WOOD);
    }
  }

  cabin.madeOf('metal');
  for (const z of [-3, -1, 1, 3]) {
    for (const side of [-1, 1]) {
      cabin.disc(side * 0.36, floor + 0.93, z, 0.016, 1.86, BRASS, 'y', 8);
    }
  }

  // the stools of the driver and the conductor, and the desk with the tickets
  for (const { x, z } of [DRIVER, CONDUCTOR]) {
    cabin.madeOf('wood').box(x, floor + 0.4, z, 0.36, 0.05, 0.36, WOOD);
    cabin.madeOf('metal').disc(x, floor + 0.2, z, 0.03, 0.4, IRON, 'y', 8);
  }

  cabin.madeOf('wood').box(CONDUCTOR.x, floor + 0.75, CONDUCTOR.z - 0.42, 0.6, 0.06, 0.3, WOOD);
}

export { TramCar };
