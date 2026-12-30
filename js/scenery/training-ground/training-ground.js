// The football ground among the shacks: trodden earth with chalk lines, two wooden goals, walls that
// somebody has painted, a hut to change in, and the youths who train there by day. Where it lies, and
// why a car can't get in: js/town/training-ground.js.

import { dice } from '../../numbers.js';
import { areLoaded } from '../../people/looks.js';
import { contactShadows } from '../../picture/contact-shadows.js';
import { photoMaterial } from '../../picture/photo-material.js';
import { Shapes, placeAt } from '../../picture/shapes.js';
import {
  BACK,
  GOAL,
  PITCH,
  SIDE,
  placeOnGround,
  trainingGround,
} from '../../town/training-ground.js';
import { waves } from '../../town/unevenness.js';
import { sign, write } from '../gas-station/station-parts.js';
import { Leaves } from '../plants.js';
import { Skin } from '../skin.js';
import * as streetFurniture from '../street-furniture.js';
import { BRICKS, RESTING } from './drills.js';
import { addFence, fenceAt, pieces, wireMesh } from './fence.js';
import { Players } from './players.js';

const T = THREE;
const ABOVE_COBBLES = 0.03; // metres
const EARTH_SIZE = 2.3; // metres that the picture of the ground covers
const PLASTER_SIZE = 6;
const BACK_WALL = 2.7; // metres high
const SIDE_WALL = 2.5;
const NEIGHBOUR = { height: 3.6, depth: 7.2 }; // the wall of the shack next door, seen from its side
const GOAL_WOOD = '#d3cab6';
const HUT = { x: 9.6, width: 3.4, depth: 1.9, height: 2.25 };
const LINE_PIXELS = 72; // for each metre of the chalk lines
const OVERLAY = { margin: 0.5 };

class TrainingGround {
  /** "conditions" are { isDark, isSnowy, isWet }, "materials" those of the houses. */
  constructor(city, { conditions, material, materials }) {
    this.city = city;
    this.conditions = conditions;
    this.material = material;
    this.materials = materials;
    this.random = dice(60417);
    this.middle = trainingGround.middle;
    this.base = city.smooth(...this.middle);
    this.heightAt = (place) => city.smooth(...placeOnGround(place)) - this.base + ABOVE_COBBLES;
    this.root = this.makeRoot();
    this.shapes = new Shapes();
    this.addEarth();
    this.addLines();
    this.addWalls();
    this.addSlogan();
    this.addGoals();
    this.addHut();
    this.addThings();
    this.root.add(...addFence(this.shapes, this.heightAt, conditions.isDark));
    this.addGrass();
    this.addShadows();
    const mesh = new T.Mesh(this.shapes.geometry(), material);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    this.addPlayers();
  }

  makeRoot() {
    const root = new T.Group();
    root.position.set(trainingGround.x, this.base, trainingGround.z);
    root.rotation.y = trainingGround.turn;
    root.updateMatrixWorld(true);
    return root;
  }

  /** What belongs into the town. The players are apart: they are hidden with their own place. */
  get objects() {
    return this.players ? [this.root, this.playersRoot] : [this.root];
  }

  // ---------- the ground

  /** Strips from the fence to the far wall. This skin is in the town's own space, for the shader. */
  addEarth() {
    const skin = new Skin();
    const corners = pieces.flatMap(({ a, b }) => [a[0], b[0]]);
    const columns = [...corners, -SIDE - 0.3, SIDE + 0.5];
    for (let right = -SIDE; right < SIDE; right += 1) {
      columns.push(right);
    }

    columns.sort((one, other) => one - other);
    const ROWS = 22;
    for (let i = 1; i < columns.length; i++) {
      const [left, right] = [columns[i - 1], columns[i]];
      if (right - left < 0.01) {
        continue;
      }

      const outAt = (x, row) => fenceAt(x) + ((BACK - 0.2 - fenceAt(x)) * row) / ROWS;
      for (let row = 0; row < ROWS; row++) {
        this.addEarthPatch(skin, [
          [left, outAt(left, row)],
          [right, outAt(right, row)],
          [right, outAt(right, row + 1)],
          [left, outAt(left, row + 1)],
        ]);
      }
    }

    const earth = photoMaterial('gravel', 'ground', this.conditions, {
      options: { color: new T.Color(0.5, 0.4, 0.3), roughness: 1, side: T.DoubleSide },
      relief: 0.55,
      flags: { floor: true },
    });
    const mesh = skin.mesh(earth);
    mesh.castShadow = false;
    this.earth = mesh;
    // it goes with the rest, but its points are already where they belong
    mesh.applyMatrix4(this.root.matrixWorld.clone().invert());
    this.root.add(mesh);
  }

  addEarthPatch(skin, places) {
    const first = skin.count;
    for (const place of places) {
      const [x, z] = placeOnGround(place);
      skin.addPoint({
        place: [x, this.city.smooth(x, z) + ABOVE_COBBLES, z],
        normal: [0, 1, 0],
        color: this.earthColor(place),
        shade: [1, 0],
        uv: [x / EARTH_SIZE, z / EARTH_SIZE],
      });
    }

    skin.addQuadTriangles(first);
  }

  /** Pale and dusty where they run, darker in front of the goals, a little green at the edges. */
  earthColor([right, out]) {
    const across = Math.max(Math.abs(right) - PITCH.right, 0) / 1.6;
    const along = Math.max(out - PITCH.near, PITCH.far - out, 0) / 2.4;
    const patchy = waves(right * 0.5 + 4, out * 0.5 + 9);
    const green = Math.min(1, Math.max(0, (across + along) * 1.1 - 0.35 + patchy * 0.35));
    const worn = Math.exp(-((Math.abs(right) - 10.6) ** 2 + (out - GOAL.out) ** 2) / 3.5);
    const light = 1 + patchy * 0.2 - worn * 0.22;
    return [
      light * (1 - 0.34 * green),
      light * (1 - 0.14 * green),
      light * (1 - 0.42 * green) * (1 - 0.05 * worn),
    ];
  }

  /** Chalk, trodden away here and there. */
  addLines() {
    if (this.conditions.isSnowy) {
      return; // it is under the snow
    }

    const { left, near, far, right } = PITCH;
    const { margin } = OVERLAY;
    const [width, depth] = [right - left + 2 * margin, near - far + 2 * margin];
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * LINE_PIXELS);
    canvas.height = Math.round(depth * LINE_PIXELS);
    drawLines(canvas.getContext('2d'), { width, depth }, this.random);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const shape = new T.PlaneGeometry(width, depth, 24, 14).rotateX(-Math.PI / 2);
    shape.translate(0, 0, (near + far) / 2);
    const { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      position.setY(i, this.heightAt([position.getX(i), position.getZ(i)]) + 0.008);
    }

    const chalk = new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new T.Mesh(shape, chalk);
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  // ---------- around it

  /** Bare plaster on three sides. */
  addWalls() {
    const skin = new Skin();
    const [cap, stone] = [new T.Color('#9a907d'), new T.Color('#b09a78')];
    const { base } = this;
    skin.wear = 196; // very worn, see house.js
    const wall = ([x0, z0], [x1, z1], height, normal, shift) => {
      const length = Math.hypot(x1 - x0, z1 - z0);
      skin.foot = base;
      skin.top = base + height + 0.4;
      const at = (x, y, z) => this.root.localToWorld(new T.Vector3(x, y, z)).toArray();
      const out = new T.Vector3(...normal).applyQuaternion(this.root.quaternion).toArray();
      skin.quadFacing(
        [at(x0, -0.3, z0), at(x1, -0.3, z1), at(x1, height, z1), at(x0, height, z0)],
        out,
        stone,
        [shift, 0, shift + length / PLASTER_SIZE, height / PLASTER_SIZE],
      );
    };

    wall([-SIDE, BACK], [SIDE, BACK], BACK_WALL, [0, 0, 1], 0.3);
    for (const side of [-1, 1]) {
      const { depth, height } = NEIGHBOUR;
      const inwards = [-side, 0, 0];
      const x = side * SIDE;
      const start = fenceAt(x) - 0.02;
      wall([x, start], [x, -depth], height, inwards, side * 0.37 + 2);
      wall([x, -depth], [x, BACK], SIDE_WALL, inwards, side * 0.21 + 5);
      this.shapes
        .madeOf('stone')
        .box(x + side * 0.1, height + 0.03, (start - depth) / 2, 0.34, 0.07, start + depth, cap)
        .box(x + side * 0.1, height / 2, -depth + 0.02, 0.24, height, 0.05, '#97876c')
        .box(x + side * 0.1, SIDE_WALL + 0.03, (BACK - depth) / 2, 0.32, 0.07, -BACK - depth, cap);
    }

    this.shapes.box(0, BACK_WALL + 0.03, BACK - 0.1, SIDE * 2 + 0.4, 0.07, 0.34, cap);
    const mesh = skin.mesh(this.materials.wall);
    mesh.applyMatrix4(this.root.matrixWorld.clone().invert());
    this.root.add(mesh);
  }

  /** In whitewash on the far wall, with a broad brush. */
  addSlogan() {
    const draw = (context, width, height) => {
      context.globalAlpha = 0.78;
      context.save();
      context.transform(1, -0.012, 0, 1, 0, height * 0.05);
      write(
        context,
        'FORZA RAGAZZI',
        [width / 2, height / 2],
        height * 0.72,
        '#e4dccb',
        width * 0.96,
      );
      context.restore();
      context.globalCompositeOperation = 'destination-out';
      context.globalAlpha = 1;
      for (let i = 0; i < 900; i++) {
        context.fillStyle = `rgba(0,0,0,${0.15 + (i % 5) * 0.12})`;
        const [x, y] = [this.random() * width, this.random() * height];
        context.fillRect(x, y, 2 + this.random() * 16, 1 + this.random() * 5);
      }
    };

    const slogan = sign([-4.6, 1.55, BACK + 0.012], [6.2, 0.95], draw, this.conditions);
    slogan.material.roughness = 1;
    slogan.material.alphaTest = 0;
    slogan.material.depthWrite = false;
    this.root.add(slogan);
  }

  addGoals() {
    const nets = [];
    const { depth, height, out, width } = GOAL;
    for (const side of [-1, 1]) {
      const x = side * PITCH.right;
      const y = this.heightAt([x, out]);
      this.shapes.madeOf('boards');
      for (const end of [-1, 1]) {
        const z = out + (end * width) / 2;
        this.shapes.box(x, y + height / 2 - 0.1, z, 0.1, height + 0.2, 0.1, GOAL_WOOD);
        // the poles that hold the net
        const slope = Math.atan2(depth, height);
        const pole = new T.CylinderGeometry(0.02, 0.02, Math.hypot(depth, height), 6);
        const middle = placeAt(x + (side * depth) / 2, y + height / 2, z, 0, 0, side * slope);
        this.shapes.madeOf('metal').add(pole, '#6d6455', middle).madeOf('boards');
        nets.push({
          corners: [
            [x, y, z],
            [x + side * depth, y, z],
            [x + side * 0.05, y + height, z],
            [x, y + height, z],
          ],
          width: depth,
          height,
        });
      }

      this.shapes.box(x, y + height + 0.05, out, 0.1, 0.1, width + 0.1, GOAL_WOOD);
      const ends = [out - width / 2, out + width / 2];
      nets.push({
        corners: [
          [x + side * depth, y, ends[0]],
          [x + side * depth, y, ends[1]],
          [x + side * 0.05, y + height, ends[1]],
          [x + side * 0.05, y + height, ends[0]],
        ],
        width,
        height: Math.hypot(depth, height),
      });
    }

    this.root.add(wireMesh(nets, '#cfc6b2', 0.2, 0.6));
  }

  /** Where they change: boards, a sheet of iron for a roof, and a word on the door. */
  addHut() {
    const { depth, height, width, x } = HUT;
    const z = BACK + depth / 2 + 0.05;
    const front = z + depth / 2;
    const y = this.heightAt([x, z]);
    const { shapes } = this;
    shapes.madeOf('wood');
    for (let i = 0; i < 17; i++) {
      const board = x - width / 2 + (width * (i + 0.5)) / 17;
      const tone = ['#7d6a52', '#6f5e49', '#877259', '#75634b'][Math.floor(this.random() * 4)];
      const top = height + (this.random() - 0.5) * 0.05;
      shapes.box(board, y + top / 2, front, width / 17 - 0.008, top, 0.03, tone);
    }

    for (const side of [-1, 1]) {
      shapes.box(x + (side * width) / 2, y + height / 2, z, 0.04, height, depth, '#6d5c47');
    }

    shapes.madeOf('boards').box(x + 0.5, y + 0.97, front + 0.025, 0.8, 1.9, 0.03, '#4c6157');
    shapes.madeOf('metal').ball(x + 0.2, y + 1, front + 0.06, 0.025, '#8d8674');
    shapes.madeOf('ribs');
    const roof = new T.BoxGeometry(width + 0.4, 0.04, depth + 0.5);
    shapes.add(roof, '#7f7465', placeAt(x, y + height + 0.12, z + 0.05, 0.11));
    const draw = (context, wide, high) => {
      write(context, 'SPOGLIATOIO', [wide / 2, high / 2], high * 0.7, '#ddd3bd', wide * 0.96);
    };

    const place = [x + 0.5, y + 1.6, front + 0.043];
    this.root.add(sign(place, [0.68, 0.14], draw, this.conditions));
  }

  // ---------- what lies about

  addThings() {
    const { shapes } = this;
    shapes.madeOf('stone');
    for (const [x, z] of BRICKS) {
      const y = this.heightAt([x, z]);
      const turn = this.random() * 3;
      shapes.box(x, y + 0.06, z, 0.25, 0.12, 0.12, '#a5583f', turn);
      shapes.box(x, y + 0.18, z, 0.12, 0.12, 0.25, '#96503a', turn);
    }

    this.addBench();
    this.addBicycles();
    // jackets on the fence wall, and a bucket with a sponge
    shapes.madeOf('cloth');
    for (const [x, color] of [
      [-6.1, '#5c6670'],
      [-8.4, '#7b5a44'],
      [-8.9, '#4c5644'],
    ]) {
      this.hangJacket(x, color);
    }

    const y = this.heightAt([5.2, -19.2]);
    const bucket = new T.CylinderGeometry(0.15, 0.11, 0.28, 14, 1, true);
    shapes.madeOf('metal').add(bucket, '#8b8f8e', placeAt(5.2, y + 0.14, -19.2));
    shapes.madeOf('none').disc(5.2, y + 0.22, -19.2, 0.135, 0.01, '#5d6a68', 'y', 14);
  }

  /** Thrown over the low wall of the fence. */
  hangJacket(x, color) {
    const [width, length] = [0.44, 1];
    const middle = fenceAt(x) - 0.11;
    const top = this.heightAt([x, middle]) + 0.565;
    const halfWall = 0.155;
    for (const isInside of [false, true]) {
      const cloth = new T.PlaneGeometry(width, length, 7, 16);
      const { position } = cloth.attributes;
      for (let i = 0; i < position.count; i++) {
        const across = position.getX(i);
        const along = position.getY(i) - 0.12; // more of it hangs down on the inside
        const down = Math.max(0, Math.abs(along) - halfWall);
        const folds = 0.022 * Math.sin(across * 19 + x) * Math.min(1, down * 6);
        const out = Math.sign(along) * (Math.min(Math.abs(along), halfWall) + 0.012 + folds);
        const narrow = 1 - 0.25 * Math.max(0, down - 0.15) + 0.04 * Math.sin(along * 17 + x);
        const lift = 0.012 * Math.sin(across * 11 + along * 9 + x);
        position.setXYZ(i, x + across * narrow, top + lift - down, middle + out);
      }

      if (isInside) {
        cloth.index.array.reverse();
      }

      cloth.computeVertexNormals();
      this.shapes.madeOf('cloth').add(cloth, color);
    }
  }

  /** A long plank on two stones along the far wall. */
  addBench() {
    const { x, z } = RESTING;
    const y = this.heightAt([x, z]);
    this.shapes.madeOf('wood').box(x, y + 0.43, z, 2.7, 0.05, 0.32, '#7b6750');
    this.shapes.madeOf('stone');
    for (const side of [-1, 1]) {
      this.shapes.box(x + side, y + 0.2, z, 0.3, 0.4, 0.28, '#a2957d');
    }

    this.shapes.madeOf('cloth').box(x + 0.75, y + 0.49, z, 0.4, 0.08, 0.26, '#8f3a30', 0.2);
  }

  addBicycles() {
    for (const [out, paint] of [
      [-9.6, '#4e5a50'],
      [-10.3, '#6a3b33'],
    ]) {
      const shapes = new Shapes();
      streetFurniture.bicycle(shapes, { prop: { paint } });
      const shape = shapes.geometry().rotateZ(-0.13);
      const x = SIDE - 0.42 - (out < -10 ? 0.2 : 0);
      this.shapes.join(shape.translate(x, this.heightAt([x, out]), out));
    }
  }

  /** Tufts along the walls and the fence, where nobody treads. */
  addGrass() {
    const leaves = new Leaves(this.random, this.conditions.isSnowy);
    const tuft = (x, z) => {
      const size = 0.1 + this.random() * 0.13;
      const color = ['#7d7c49', '#6b7440', '#8d8350'][Math.floor(this.random() * 3)];
      leaves.add(x, this.heightAt([x, z]) + size * 0.8, z, size, color, 'grass', 3);
    };

    for (let i = 0; i < 90; i++) {
      const along = (this.random() - 0.5) * 2;
      const off = 0.15 + this.random() ** 2 * 1.3;
      if (i % 3 === 0) {
        const x = along * (SIDE - 0.4);
        tuft(x, fenceAt(x) - 0.3 - off * 0.8);
      } else if (i % 3 === 1) {
        tuft(along * (SIDE - 0.4), BACK + off);
      } else {
        const side = i % 2 ? 1 : -1;
        tuft(side * (SIDE - off * 0.7), BACK / 2 + (along * BACK) / 2.3);
      }
    }

    this.root.add(leaves.mesh());
  }

  addShadows() {
    const patch = (x, z, width, length) => {
      return [x, this.heightAt([x, z]) + 0.012, z, width, length];
    };

    const { depth, width, x } = HUT;
    const strips = [
      ...BRICKS.map(([brickX, z]) => patch(brickX, z, 0.6, 0.6)),
      patch(RESTING.x, RESTING.z, 3.1, 0.8),
      patch(5.2, -19.2, 0.55, 0.55),
      patch(x, BACK + depth + 0.1, width + 0.5, 0.8),
      patch(SIDE - 0.5, -9.9, 0.7, 2.4),
    ];
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        strips.push(patch(side * PITCH.right, GOAL.out + (end * GOAL.width) / 2, 0.5, 0.5));
      }
    }

    this.root.add(contactShadows(strips, 0.55));
  }

  // ---------- the players

  /** They go home before it gets dark. */
  addPlayers() {
    if (this.conditions.isDark || !areLoaded()) {
      return;
    }

    this.playersRoot = this.makeRoot();
    this.players = new Players(this.playersRoot, this.heightAt, this.conditions);
  }

  update(dt, camera) {
    if (this.players && this.playersRoot.visible) {
      const eye = this.playersRoot.worldToLocal(new T.Vector3(camera.x, 0, camera.z));
      this.players.update(dt, Math.hypot(eye.x, eye.z - GOAL.out), eye);
    }
  }

  dispose() {
    this.players?.dispose();
  }
}

/** Touchlines, the middle, and a small area in front of each goal. Units are metres. */
function drawLines(context, { depth, width }, random) {
  const { margin } = OVERLAY;
  const middleX = width / 2;
  const middleZ = depth / 2;
  context.setTransform(LINE_PIXELS, 0, 0, LINE_PIXELS, 0, 0);
  context.strokeStyle = '#e9e3d4';
  context.lineWidth = 0.09;
  context.strokeRect(margin, margin, width - 2 * margin, depth - 2 * margin);
  context.beginPath();
  context.moveTo(middleX, margin);
  context.lineTo(middleX, depth - margin);
  context.stroke();
  context.beginPath();
  context.arc(middleX, middleZ, 1.7, 0, 2 * Math.PI);
  context.stroke();
  const [areaWidth, areaDepth] = [2.6, 6.4];
  context.strokeRect(margin, middleZ - areaDepth / 2, areaWidth, areaDepth);
  context.strokeRect(width - margin - areaWidth, middleZ - areaDepth / 2, areaWidth, areaDepth);
  // feet have carried much of it away
  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) {
    const [x, z] = [random() * width, random() * depth];
    const size = 0.05 + random() ** 3 * 0.5;
    context.fillStyle = `rgba(0,0,0,${0.12 + random() * 0.4})`;
    context.beginPath();
    context.ellipse(x, z, size, size * (0.4 + random() * 0.5), random() * 3, 0, 2 * Math.PI);
    context.fill();
  }
}

export { TrainingGround };
