// Collects simple coloured shapes into one mesh, because a thing made of many small meshes is slow
// to draw.

import { MATERIAL, guessMaterial } from './materials.js';

const T = THREE;

/**
 * new Shapes().madeOf('wood').box(…).disc(…).geometry(). The result needs a material with
 * "vertexColors", see surfaces.js.
 */
class Shapes {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.triangles = [];
    this.materials = []; // one number for each point, see materials.js
    this.material = undefined;
  }

  /** What the next shapes are made of. Without a name the material is guessed from the colour. */
  madeOf(name) {
    this.material = name === undefined ? undefined : MATERIAL[name] || 0;
    return this;
  }

  get count() {
    return this.positions.length / 3;
  }

  /** Adds a three.js shape, moved by a matrix if there is one. */
  add(shape, color, matrix) {
    const first = this.count;
    const tone = new T.Color(color);
    const isRound = /Sphere|Icosa/.test(shape.type);
    const material = this.material ?? (isRound ? 0 : guessMaterial(tone));
    if (matrix) {
      shape.applyMatrix4(matrix);
    }

    const { position, normal } = shape.attributes;
    this.positions.push(...position.array);
    this.normals.push(...normal.array);
    for (let i = 0; i < position.count; i++) {
      this.colors.push(tone.r, tone.g, tone.b);
      this.materials.push(material);
    }

    if (shape.index) {
      for (const point of shape.index.array) {
        this.triangles.push(first + point);
      }
    } else {
      for (let i = 0; i < position.count; i++) {
        this.triangles.push(first + i);
      }
    }

    return this;
  }

  /** A box around a point, turned round the upright axis. */
  box(x, y, z, width, height, depth, color, turn = 0) {
    return this.add(
      new T.BoxGeometry(width, height, depth),
      color,
      new T.Matrix4().makeRotationY(turn).setPosition(x, y, z),
    );
  }

  /** A cylinder around a point, lying along the axis "x", "y" or "z". */
  disc(x, y, z, radius, thickness, color, axis = 'z', sides = 18) {
    const matrix = new T.Matrix4();
    if (axis === 'z') {
      matrix.makeRotationX(Math.PI / 2);
    } else if (axis === 'x') {
      matrix.makeRotationZ(Math.PI / 2);
    }

    return this.add(
      new T.CylinderGeometry(radius, radius, thickness, sides),
      color,
      matrix.setPosition(x, y, z),
    );
  }

  /** Something round, longer or flatter by "scale" ([x, y, z]). More "detail" is rounder. */
  ball(x, y, z, radius, color, scale = [1, 1, 1], detail = 1) {
    return this.add(
      new T.IcosahedronGeometry(radius, detail).scale(...scale),
      color,
      new T.Matrix4().setPosition(x, y, z),
    );
  }

  /** Adds a finished shape with colours of its own, multiplied by a tint. */
  join(shape, tint = '#fff') {
    const first = this.count;
    const tone = new T.Color(tint);
    const { color, normal, position, stuff } = shape.attributes;
    // These can be too long for push(...array).
    for (const value of position.array) {
      this.positions.push(value);
    }

    for (const value of normal.array) {
      this.normals.push(value);
    }

    for (let i = 0; i < color.count; i++) {
      this.colors.push(color.getX(i) * tone.r, color.getY(i) * tone.g, color.getZ(i) * tone.b);
      this.materials.push(stuff ? stuff.getX(i) : 0);
    }

    for (const point of shape.index.array) {
      this.triangles.push(first + point);
    }

    return this;
  }

  geometry() {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    shape.setAttribute('stuff', new T.Uint8BufferAttribute(this.materials, 1));
    shape.setIndex(this.triangles);
    return shape;
  }
}

/** The matrix that turns a shape (angles around x, y and z) and then moves it. */
const placeAt = (x, y, z, turnX = 0, turnY = 0, turnZ = 0) =>
  new T.Matrix4().makeRotationFromEuler(new T.Euler(turnX, turnY, turnZ)).setPosition(x, y, z);

export { Shapes, placeAt };
