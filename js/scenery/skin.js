// A list of flat faces that becomes one mesh: the ground and all buildings are drawn with it. It
// has what the shaders need for the texture and the wear of walls (see js/picture/surfaces.js).

import { ease } from '../numbers.js';
import { MATERIAL, guessMaterial } from '../picture/materials.js';

const T = THREE;

function toHalfFloats(list) {
  const halves = new Uint16Array(list.length);
  for (let i = 0; i < halves.length; i++) {
    halves[i] = T.DataUtils.toHalfFloat(list[i]);
  }

  return halves;
}

function toBytes(list) {
  const bytes = new Int8Array(list.length);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Math.round(list[i] * 127);
  }

  return bytes;
}

/** Above 0 when the triangle, seen from where "looks" points, has its corners in order. */
function facing(a, b, c, looks) {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return (
    (uy * vz - uz * vy) * looks[0] + (uz * vx - ux * vz) * looks[1] + (ux * vy - uy * vx) * looks[2]
  );
}

class Skin {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.uvs = [];
    this.shades = []; // two for a point: how light it is, and how high above the foot of the wall
    this.materials = [];
    this.triangles = [];
    // For a wall: the heights where it meets the street and the roof. It is darker near both.
    this.foot = undefined;
    this.top = undefined;
    // The material number of all faces that follow, whatever their color says.
    this.wear = undefined;
    // Once it is built. People at the windows blank out bits of it, see window-life-view.js.
    this.builtMesh = null;
  }

  /** How many points there are. */
  get count() {
    return this.positions.length / 3;
  }

  shadeAt(y) {
    if (this.foot === undefined) {
      return [1, 0];
    }

    const height = y - this.foot;
    return [
      (0.5 + 0.5 * ease(height / 1.5)) * (0.45 + 0.55 * ease((this.top - height) / 1.3)),
      Math.max(0, height),
    ];
  }

  /** The number of the material. A color may name it ("what"), otherwise its tone tells. */
  materialOf(color) {
    return this.wear ?? color.what ?? this.guess(color);
  }

  /** Most faces have the color of the one before, so the last guess is kept. */
  guess(color) {
    if (color !== this.lastColor || color.r !== this.lastRed) {
      this.lastColor = color;
      this.lastRed = color.r;
      this.lastGuess = guessMaterial(color) || MATERIAL.stone;
    }

    return this.lastGuess;
  }

  /**
   * A face with four corners. "normal" is one for the whole face, or a list of four for a round
   * shape. "uv" is [left, bottom, right, top] on the texture.
   */
  quad(a, b, c, d, normal, color, uv = [0, 0, 1, 1]) {
    const first = this.count;
    const material = this.materialOf(color);
    const isRound = Array.isArray(normal[0]);
    this.materials.push(material, material, material, material);
    this.addCorner(a, isRound ? normal[0] : normal, color);
    this.addCorner(b, isRound ? normal[1] : normal, color);
    this.addCorner(c, isRound ? normal[2] : normal, color);
    this.addCorner(d, isRound ? normal[3] : normal, color);
    this.uvs.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.addQuadTriangles(first);
  }

  addCorner(corner, normal, color) {
    this.positions.push(corner[0], corner[1], corner[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.colors.push(color.r, color.g, color.b);
    const shade = this.shadeAt(corner[1]);
    this.shades.push(shade[0], shade[1]);
  }

  /**
   * The same for corners that may go either way round: the face is turned to where "normal" points.
   * Says whether they were in order.
   */
  quadFacing(corners, normal, color, uv = [0, 0, 1, 1]) {
    const [a, b, c, d] = corners;
    const isRound = Array.isArray(normal[0]);
    const looks = isRound ? normal[0].map((value, i) => value + normal[2][i]) : normal;
    const isInOrder = facing(a, b, c, looks) + facing(a, c, d, looks) >= 0;
    if (isInOrder) {
      this.quad(a, b, c, d, normal, color, uv);
    } else {
      const normals = isRound ? [normal[1], normal[0], normal[3], normal[2]] : normal;
      this.quad(b, a, d, c, normals, color, [uv[2], uv[1], uv[0], uv[3]]);
    }

    return isInOrder;
  }

  /** A flat shape with any number of corners. "uvs" has one [u, v] for each. */
  fan(corners, normal, color, uvs) {
    const first = this.count;
    const material = this.materialOf(color);
    corners.forEach((corner, i) => {
      this.positions.push(...corner);
      this.normals.push(...normal);
      this.colors.push(color.r, color.g, color.b);
      this.shades.push(...this.shadeAt(corner[1]));
      this.uvs.push(...uvs[i]);
      this.materials.push(material);
      if (i > 1) {
        this.triangles.push(first, first + i - 1, first + i);
      }
    });
  }

  /** Two triangles for the four points that begin with number "first". */
  addQuadTriangles(first) {
    this.triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /** One point with everything given; the triangles are up to the caller. */
  addPoint({ color, material, normal, place, shade, uv }) {
    this.positions.push(...place);
    this.normals.push(...normal);
    this.colors.push(...color);
    this.shades.push(...shade);
    this.uvs.push(...uv);
    if (material !== undefined) {
      this.materials.push(material);
    }
  }

  /** A whole town of this is a lot of memory, so only places and uvs are kept in full. */
  mesh(material, hasShadow = true) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new T.BufferAttribute(toBytes(this.normals), 3, true));
    shape.setAttribute('color', new T.Float16BufferAttribute(toHalfFloats(this.colors), 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2));
    shape.setAttribute('shade', new T.Float16BufferAttribute(toHalfFloats(this.shades), 2));
    if (this.materials.length === this.count) {
      shape.setAttribute('stuff', new T.Uint8BufferAttribute(this.materials, 1));
    }

    shape.setIndex(this.triangles);
    const mesh = new T.Mesh(shape, material);
    this.builtMesh = mesh;
    mesh.castShadow = mesh.receiveShadow = hasShadow;
    return mesh;
  }
}

export { Skin, facing };
