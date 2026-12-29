// What has slid off the stalls and out of the crates. js/driving/spilt-goods.js moves it; here it
// is drawn. Each tray is a mesh of its own, and all that rolls about shares one, written anew while
// it moves.

import { Shapes } from '../picture/shapes.js';
import { addTray, colorOf, trayLift } from './goods.js';
import { Leaves } from './plants.js';

const T = THREE;
const MOST = 200; // pieces that can roll about at once

/** Room for all pieces: "MOST" copies of a ball, of which only the used ones are drawn. */
function manyBalls(ball) {
  const { count } = ball.attributes.position;
  const shape = new T.BufferGeometry();
  const triangles = [];
  for (let i = 0; i < MOST; i++) {
    for (const point of ball.index.array) {
      triangles.push(point + i * count);
    }
  }

  for (const name of ['position', 'normal', 'color']) {
    shape.setAttribute(name, new T.BufferAttribute(new Float32Array(MOST * count * 3), 3));
  }

  shape.setAttribute('stuff', new T.BufferAttribute(new Uint8Array(MOST * count), 1));
  shape.setIndex(triangles);
  shape.setDrawRange(0, 0);
  return shape;
}

class SpiltGoods {
  constructor(root, material, random, isSnowy) {
    this.root = root;
    this.material = material;
    this.random = random;
    this.isSnowy = isSnowy;
    this.trays = []; // by the number of the piece
    this.used = 0; // balls that have their color
    this.pieces = null;
  }

  /** Called at the first spill. */
  makeBalls() {
    const ball = new T.SphereGeometry(1, 9, 6);
    this.ball = ball;
    this.balls = new T.Mesh(manyBalls(ball), this.material);
    this.balls.frustumCulled = false;
    this.balls.castShadow = this.balls.receiveShadow = true;
    this.root.add(this.balls);
  }

  clear() {
    for (const tray of this.trays) {
      if (tray) {
        this.root.remove(tray);
        tray.traverse((part) => part.geometry?.dispose());
      }
    }

    this.trays = [];
    this.used = 0;
    this.balls?.geometry.setDrawRange(0, 0);
  }

  update(pieces) {
    if (!pieces.length) {
      if (this.trays.length) {
        this.clear();
      }

      return;
    }

    if (pieces !== this.pieces) {
      this.clear();
      this.pieces = pieces;
    }

    if (!this.balls) {
      this.makeBalls();
    }

    let count = 0;
    let hasMoved = false;
    pieces.forEach((piece, i) => {
      if (piece.kind === 'tray') {
        this.moveTray(piece, i);
        return;
      }

      const place = count++;
      this.trays[i] ??= null;
      if (piece.moved && place < MOST) {
        piece.moved = false;
        hasMoved = true;
        this.colorBall(piece, place);
        this.moveBall(piece, place);
      }
    });
    if (hasMoved) {
      const { normal, position } = this.balls.geometry.attributes;
      position.needsUpdate = normal.needsUpdate = true;
    }
  }

  moveTray(piece, i) {
    this.trays[i] ||= this.makeTray(piece);
    if (piece.moved) {
      this.trays[i].position.set(...piece.p);
      this.trays[i].quaternion.set(...piece.q);
      piece.moved = false;
    }
  }

  makeTray({ back, goods, variety }) {
    const shapes = new Shapes();
    const leaves = new Leaves(this.random, this.isSnowy);
    addTray(shapes, 0, trayLift(goods, back), 0, {
      goods,
      isBack: back,
      isSpilt: true,
      leaves,
      random: this.random,
      variety,
    });
    const tray = new T.Mesh(shapes.geometry(), this.material);
    const green = leaves.mesh();
    if (green) {
      tray.add(green);
    }

    tray.castShadow = tray.receiveShadow = true;
    this.root.add(tray);
    return tray;
  }

  /** The first time that a place among the balls is used. */
  colorBall(piece, place) {
    if (place < this.used) {
      return;
    }

    this.used = place + 1;
    const { color } = this.balls.geometry.attributes;
    const { count } = this.ball.attributes.position;
    const isFromCrate = piece.goods === 'crate';
    const paint = isFromCrate ? piece.from.prop.fill : colorOf(piece.goods, piece.variety);
    const { b, g, r } = new T.Color(paint).multiplyScalar(0.92 + (place % 3) * 0.06);
    for (let i = 0; i < count; i++) {
      color.setXYZ(place * count + i, r, g, b);
    }

    color.needsUpdate = true;
    this.balls.geometry.setDrawRange(0, this.used * this.ball.index.count);
  }

  /** "half" is half the length, height and width of the piece. */
  moveBall({ half: [a, b, c], p, q }, place) {
    const { normal, position } = this.balls.geometry.attributes;
    const { array, count } = this.ball.attributes.position;
    const turn = new T.Quaternion(...q);
    const point = new T.Vector3();
    for (let i = 0; i < count; i++) {
      const x = array[i * 3];
      const y = array[i * 3 + 1];
      const z = array[i * 3 + 2];
      point.set(x * a, y * b, z * c).applyQuaternion(turn);
      position.setXYZ(place * count + i, point.x + p[0], point.y + p[1], point.z + p[2]);
      point.set(x / a, y / b, z / c);
      point.normalize().applyQuaternion(turn);
      normal.setXYZ(place * count + i, point.x, point.y, point.z);
    }
  }
}

export { SpiltGoods };
