// The gas station: a kiosk under a flat roof that reaches out over the pumps, a column with air and
// water, and a tall sign beside the main street. The brand is made up. Where it stands and what of it
// is solid: js/town/gas-station.js.

import { contactShadows } from '../../picture/contact-shadows.js';
import { Shapes, placeAt } from '../../picture/shapes.js';
import { areLoaded } from '../../people/looks.js';
import {
  AIR,
  ISLAND,
  KIOSK,
  LANE_SIGNS,
  POSTS,
  SIGN,
  gasStation,
  placeAtStation,
} from '../../town/gas-station.js';
import { roomMaterial } from '../shops/shop-room.js';
import { ShopWorker, litPeopleMaterial } from '../shops/shop-workers.js';
import { PETROL, addPumps } from './petrol-pumps.js';
import { addLaneSigns } from './lane-signs.js';
import { CEILING, addKiosk } from './station-kiosk.js';
import {
  BLUE,
  CHROME,
  CREAM,
  IRON,
  RED,
  RUBBER,
  YELLOW,
  roundedBox,
  sign,
  write,
} from './station-parts.js';

const T = THREE;
const BRAND = 'LUPA';
const KERB = 0.14; // metres above the ground
const ROOF = { width: 6, back: -3.35, front: 4.1, rise: 0.3, thick: 0.3, thin: 0.15 };
const HIDDEN_WITHIN = 7; // metres from the car, when one looks down on it
const LAMPS = [
  [-2.2, 1.7],
  [2.2, 1.7],
]; // under the roof, as [to the right, out]
const STANDS_BEHIND_COUNTER = { x: -1.2, z: -1.62 };
const KEEPER = 1; // of LOOKS in js/people/looks.js

/** What the man at the counter does all day, as in js/scenery/shops/shop-work.js. */
const TASKS = [
  {
    ...STANDS_BEHIND_COUNTER,
    face: Math.PI,
    lasts: 7,
    right: [-1.3, 1.04, -1.14],
    left: [-0.95, 1.04, -1.16],
    bend: 0.2,
    nod: 0.25,
    holds: ['pencil'],
  },
  {
    ...STANDS_BEHIND_COUNTER,
    face: Math.PI,
    lasts: 5,
    right: [-1.25, 1.03, -1.12],
    does: 'rub',
    bend: 0.22,
    nod: 0.2,
    holds: ['cloth'],
  },
  { ...STANDS_BEHIND_COUNTER, face: Math.PI - 0.4, lasts: 9, nod: -0.02 },
];

class GasStation {
  constructor(city, { isDark, lights, material }) {
    this.city = city;
    this.isDark = isDark;
    this.material = material;
    this.root = new T.Group();
    this.roof = new T.Group();
    this.workers = [];
    this.floor = this.highestGroundUnderKiosk() + 0.03;
    this.root.position.set(gasStation.x, this.floor, gasStation.z);
    this.root.rotation.y = gasStation.turn;
    this.build();
    this.addRoof();
    this.addShadows();
    this.addKeeper();
    this.root.add(this.roof);
    this.root.updateMatrixWorld(true);
    LAMPS.forEach((lamp) => lights.push(this.lightOf(lamp)));
  }

  // ---------- the ground

  /** The height of the ground, seen from the floor of the kiosk. */
  groundAt(place) {
    return this.city.ground(...placeAtStation(place)) - (this.floor ?? 0);
  }

  cornersOfKiosk() {
    const half = KIOSK.width / 2;
    return [-half, 0, half].flatMap((x) => [0.4, -KIOSK.depth].map((out) => [x, out]));
  }

  highestGroundUnderKiosk() {
    return Math.max(...this.cornersOfKiosk().map((corner) => this.groundAt(corner)));
  }

  // ---------- everything but the roof

  build() {
    // "inside" is what the lamp in the kiosk shines on
    const [shapes, inside] = [new Shapes(), new Shapes()];
    const station = { glass: [], inside, isDark: this.isDark, shapes, signs: [] };
    addKiosk(station, Math.min(...this.cornersOfKiosk().map((corner) => this.groundAt(corner))));
    this.addIsland(station);
    this.addAirAndWater(station);
    this.addTallSign(station);
    addLaneSigns(station, (place) => this.groundAt(place));
    const room = new T.Mesh(inside.geometry(), roomMaterial(this.isDark));
    this.root.add(this.meshOf(shapes), room, ...station.signs, this.glassOf(station.glass));
  }

  meshOf(shapes) {
    const mesh = new T.Mesh(shapes.geometry(), this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  glassOf(panes) {
    const shapes = new Shapes().madeOf('none');
    for (const { tall, turn, width, x, y, z } of panes) {
      shapes.add(new T.PlaneGeometry(width, tall), '#ffffff', placeAt(x, y, z, 0, turn));
    }

    const mesh = new T.Mesh(
      shapes.geometry(),
      new T.MeshStandardMaterial({
        color: '#a9bdb8',
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    return mesh;
  }

  addIsland(station) {
    const { shapes } = station;
    const half = ISLAND.width / 2;
    const ends = [-half, 0, half].map((x) => this.groundAt([x, ISLAND.out]));
    const top = Math.max(...ends) + KERB;
    const bottom = Math.min(...ends) - 0.15;
    const kerb = roundedBox(ISLAND.width, ISLAND.depth, top - bottom, 0.36);
    const middle = placeAt(0, (top + bottom) / 2, ISLAND.out, -Math.PI / 2);
    shapes.madeOf('stone').add(kerb, '#a59d8c', middle);
    addPumps(station, top, ISLAND.out);
    this.postFoot = top;
    // the bucket of sand that has to stand there
    shapes.madeOf('metal').disc(-1.62, top + 0.14, ISLAND.out, 0.13, 0.28, RED, 'y', 14);
    shapes.madeOf('none').disc(-1.62, top + 0.275, ISLAND.out, 0.115, 0.02, '#a08a5e', 'y', 14);
  }

  addAirAndWater({ shapes, signs }) {
    const [x, out] = AIR;
    const foot = this.groundAt(AIR);
    shapes.madeOf('stone').box(x, foot + 0.02, out, 0.5, 0.16, 0.5, '#a59d8c');
    shapes.madeOf('none');
    shapes.add(roundedBox(0.3, 1.2, 0.26, 0.06), CREAM, placeAt(x, foot + 0.68, out));
    shapes.madeOf('metal').disc(x, foot + 1.08, out + 0.13, 0.085, 0.03, CHROME);
    shapes.madeOf('none').disc(x, foot + 1.08, out + 0.142, 0.07, 0.012, '#eee8d6');
    shapes.box(x + 0.015, foot + 1.1, out + 0.15, 0.008, 0.06, 0.004, RED, 0);
    // the coiled hose
    for (let i = 0; i < 3; i++) {
      const ring = new T.TorusGeometry(0.13 - i * 0.006, 0.013, 6, 18);
      shapes.add(ring, RUBBER, placeAt(x, foot + 0.52, out + 0.15 + i * 0.022));
    }

    const draw = (context, width, height) => {
      context.fillStyle = BLUE;
      context.fillRect(0, 0, width, height);
      write(context, 'ARIA', [width / 2, height * 0.3], height * 0.36, '#eee8d6', width * 0.8);
      write(context, 'ACQUA', [width / 2, height * 0.72], height * 0.36, '#eee8d6', width * 0.86);
    };

    const { isDark } = this;
    signs.push(sign([x, foot + 0.84, out + 0.133], [0.24, 0.15], draw, { isDark }));
  }

  /** An oval on a post that can be read from both ends of the street, and the prices below. */
  addTallSign({ shapes, signs }) {
    const { isDark } = this;
    const [x, out] = SIGN;
    const foot = this.groundAt(SIGN);
    shapes.madeOf('stone').box(x, foot + 0.03, out, 0.4, 0.2, 0.4, '#a59d8c');
    shapes.madeOf('metal').disc(x, foot + 2.35, out, 0.055, 4.7, CREAM, 'y', 14);
    const middle = foot + 5.15;
    const oval = new T.CylinderGeometry(0.62, 0.62, 0.16, 32).rotateX(Math.PI / 2).scale(1, 0.8, 1);
    shapes.add(oval, RED, placeAt(x, middle, out));
    const board = foot + 4;
    shapes.box(x, board, out, 0.9, 0.62, 0.13, CREAM); // thicker than the post
    for (const side of [-1, 1]) {
      const turn = side > 0 ? 0 : Math.PI;
      const lit = { glow: 0.9, isDark, turn };
      signs.push(sign([x, middle, out + side * 0.084], [1.18, 0.94], drawBrand, lit));
      const place = [x, board, out + side * 0.069];
      signs.push(sign(place, [0.86, 0.58], drawPrices, { glow: 0.25, isDark, turn }));
    }
  }

  // ---------- the roof

  /** A slab that grows thinner and rises towards the street, on the kiosk and two posts. */
  addRoof() {
    const { back, front, rise, thick, thin, width } = ROOF;
    const profile = new T.Shape();
    profile.moveTo(back, CEILING);
    profile.lineTo(0, CEILING);
    profile.lineTo(front, CEILING + rise);
    profile.lineTo(front, CEILING + rise + thin);
    profile.lineTo(0, CEILING + thick);
    profile.lineTo(back, CEILING + thick * 0.8);
    const slab = new T.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
    slab.rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
    const shapes = new Shapes().madeOf('none').add(slab, '#d9d0b8');
    // gravel and tar on top
    const top = new T.Shape();
    const inset = 0.12;
    top.moveTo(back + inset, CEILING + thick * 0.8);
    top.lineTo(front - inset, CEILING + rise + thin - 0.02);
    top.lineTo(front - inset, CEILING + rise + thin + 0.015);
    top.lineTo(0, CEILING + thick + 0.015);
    top.lineTo(back + inset, CEILING + thick * 0.8 + 0.015);
    const cover = new T.ExtrudeGeometry(top, { depth: width - 2 * inset, bevelEnabled: false });
    cover.rotateY(-Math.PI / 2).translate(width / 2 - inset, 0, 0);
    shapes.madeOf('stone').add(cover, '#6f695d').madeOf('none');
    const underside = (out) => CEILING + (rise * Math.max(0, out)) / front;
    // the red edge
    shapes.box(0, CEILING + 0.13, back - 0.02, width + 0.08, 0.3, 0.05, RED);
    shapes.box(0, CEILING + rise + thin / 2, front + 0.02, width + 0.08, thin + 0.05, 0.05, RED);
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 0.02);
      const slope = Math.hypot(rise, front);
      const edge = new T.BoxGeometry(0.05, 0.24, slope);
      const tilt = placeAt(x, CEILING + rise / 2 + 0.11, front / 2, -Math.atan2(rise, front));
      shapes.box(x, CEILING + 0.13, back / 2, 0.05, 0.3, -back, RED);
      shapes.add(edge, RED, tilt);
    }

    shapes.madeOf('metal');
    for (const x of POSTS) {
      const top = underside(ISLAND.out) + 0.05;
      const height = top - this.postFoot;
      shapes.disc(x, this.postFoot + height / 2, ISLAND.out, 0.05, height, CREAM, 'y', 14);
    }

    for (const [x, out] of LAMPS) {
      shapes.disc(x, underside(out) - 0.03, out, 0.19, 0.06, IRON, 'y', 20);
    }

    this.roof.add(this.meshOf(shapes), this.lampGlass(underside), this.brandOnEdge());
  }

  lampGlass(underside) {
    const shapes = new Shapes().madeOf('none');
    for (const [x, out] of LAMPS) {
      shapes.disc(x, underside(out) - 0.07, out, 0.16, 0.03, '#ffffff', 'y', 20);
    }

    const color = this.isDark ? '#ffdda0' : '#b9b2a0';
    return new T.Mesh(shapes.geometry(), new T.MeshBasicMaterial({ color }));
  }

  /** Letters that stand on the front edge. */
  brandOnEdge() {
    const { front, rise, thin } = ROOF;
    const draw = (context, width, height) => {
      const step = width / BRAND.length;
      [...BRAND].forEach((letter, i) =>
        write(context, letter, [step * (i + 0.5), height / 2], height * 1.05, RED),
      );
    };

    const up = CEILING + rise + thin + 0.26;
    const options = { glow: 0.9, isDark: this.isDark };
    const letters = sign([0, up, front], [2.6, 0.5], draw, options);
    letters.material.side = T.DoubleSide;
    return letters;
  }

  /** Where the electric cable comes in, on the roof at the back. */
  get feedAt() {
    const place = new T.Vector3(ROOF.width / 2 - 1.4, CEILING + ROOF.thick + 0.3, ROOF.back + 0.5);
    return this.root.localToWorld(place).toArray();
  }

  lightOf([x, out]) {
    const at = (up, further) => this.root.localToWorld(new T.Vector3(x, up, further)).toArray();
    const { turn } = gasStation;
    return { p: at(CEILING - 0.1, out), wall: at(2, 0), n: [Math.sin(turn), 0, Math.cos(turn)] };
  }

  // ---------- shadows, stains and the keeper

  /** Dark ground where things stand, and old oil where cars do. */
  addShadows() {
    const { floor } = this;
    const patch = (place, width, length) => {
      const [x, z] = placeAtStation(place);
      const heights = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(
        ([right, out]) =>
          this.groundAt([place[0] + (right * width) / 2, place[1] + (out * length) / 2]) +
          floor +
          0.014,
      );
      return [x, heights, z, width, length, -gasStation.turn];
    };

    const strips = Array.from({ length: 6 }, (_, i) => patch([-2.5 + i, 0.1], 1.6, 0.9));
    const feet = [
      ...strips,
      ...[-1.6, 0, 1.6].map((x) => patch([x, ISLAND.out], 2.6, 1.3)),
      patch(AIR, 0.9, 0.9),
      patch(SIGN, 0.8, 0.8),
      ...Object.values(LANE_SIGNS).map(({ place }) => patch(place, 0.5, 0.5)),
    ];
    const stains = [
      patch([-1.2, 1.9], 0.7, 1.1),
      patch([0.7, 2.2], 1.1, 0.7),
      patch([1.9, 1.5], 0.5, 0.6),
      patch([-0.6, 4.9], 0.9, 0.7),
      patch([0.9, 5.1], 0.6, 0.9),
    ];
    // these are already in the town's own space
    this.ground = [contactShadows(feet, 0.6), contactShadows(stains, 0.34)];
  }

  addKeeper() {
    if (!areLoaded()) {
      return;
    }

    const options = { material: litPeopleMaterial(this.isDark), toolMaterial: this.material };
    this.root.updateMatrixWorld(true);
    const who = { look: KEEPER, tasks: TASKS };
    this.workers.push(new ShopWorker(who, this.root.matrixWorld, options));
  }

  /** What belongs into the town: the station itself, its marks on the ground and its keeper. */
  get objects() {
    return [this.root, ...this.ground, ...this.workers.map((worker) => worker.root)];
  }

  /** From high above, the roof must not hide the car under it. */
  update(player, isHigh) {
    const [x, z] = placeAtStation([0, 2]);
    this.roof.visible = !(isHigh && Math.hypot(player.x - x, player.z - z) < HIDDEN_WITHIN);
  }
}

// ---------- the pictures on the tall sign

/** A she-wolf's head above the name. */
function drawBrand(context, width, height) {
  context.fillStyle = YELLOW;
  context.beginPath();
  context.ellipse(width / 2, height / 2, width * 0.485, height * 0.485, 0, 0, Math.PI * 2);
  context.fill();
  const scale = height * 0.0052;
  const HEAD = [
    [-34, 26],
    [-26, -6],
    [-30, -44],
    [-10, -24],
    [0, -27],
    [6, -48],
    [18, -20],
    [34, -8],
    [58, -2],
    [56, 10],
    [34, 14],
    [18, 16],
    [6, 26],
  ];
  context.fillStyle = '#231d18';
  context.beginPath();
  for (const [x, y] of HEAD) {
    context.lineTo(width * 0.47 + x * scale, height * 0.4 + y * scale);
  }

  context.fill();
  context.fillStyle = YELLOW;
  context.beginPath();
  context.ellipse(
    width * 0.47 + 16 * scale,
    height * 0.4 - 7 * scale,
    5 * scale,
    2.6 * scale,
    0.3,
    0,
    7,
  );
  context.fill();
  write(context, BRAND, [width / 2, height * 0.73], height * 0.27, RED);
}

function drawPrices(context, width, height) {
  context.fillStyle = '#e8e0c8';
  context.fillRect(0, 0, width, height);
  write(context, 'BENZINA', [width / 2, height * 0.16], height * 0.17, '#2b2621');
  PETROL.forEach(({ name, paint, price }, i) => {
    const y = height * (0.45 + i * 0.32);
    context.fillStyle = paint;
    context.fillRect(width * 0.05, y - height * 0.13, width * 0.9, height * 0.26);
    write(context, name, [width * 0.33, y], height * 0.15, '#f1ead6', width * 0.48);
    write(context, `L. ${price}`, [width * 0.77, y], height * 0.2, '#f1ead6', width * 0.32);
  });
}

export { GasStation };
