// Trunks, boughs and twigs: tubes that follow a line of points and get thinner on the way.

import { MATERIAL } from '../../picture/materials.js';

const T = THREE;
const FULL_TURN = Math.PI * 2;

class Wood {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.triangles = [];
  }

  /**
   * "points" are vectors and "radii" the thickness at each. "swell" (angle, part of the way) says
   * how far the bark bulges, 1 is not at all. "colorAt" (angle, part, point) gives a color.
   */
  addLimb(points, radii, sides, colorAt, swell = () => 1) {
    const first = this.positions.length / 3;
    const last = points.length - 1;
    const direction = new T.Vector3();
    const right = new T.Vector3(1, 0, 0);
    const back = new T.Vector3();
    const out = new T.Vector3();
    const place = new T.Vector3();
    for (let i = 0; i <= last; i++) {
      direction.subVectors(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]).normalize();
      // Turned as little as possible from ring to ring, so that the tube is not wrung.
      back.crossVectors(direction, right).normalize();
      right.crossVectors(back, direction).normalize();
      for (let side = 0; side <= sides; side++) {
        const angle = ((side % sides) / sides) * FULL_TURN;
        const part = i / last;
        out.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(back, Math.sin(angle));
        place.copy(points[i]).addScaledVector(out, radii[i] * swell(angle, part));
        this.positions.push(place.x, place.y, place.z);
        this.normals.push(out.x, out.y, out.z);
        const { r, g, b } = colorAt(angle, part, place);
        this.colors.push(r, g, b);
      }
    }

    this.addTriangles(first, last, sides);
  }

  addTriangles(first, rings, sides) {
    const row = sides + 1;
    for (let ring = 0; ring < rings; ring++) {
      for (let side = 0; side < sides; side++) {
        const a = first + ring * row + side;
        this.triangles.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
      }
    }
  }

  geometry(material = MATERIAL.bark) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    const stuff = new Uint8Array(this.positions.length / 3).fill(material);
    shape.setAttribute('stuff', new T.BufferAttribute(stuff, 1));
    shape.setIndex(this.triangles);
    return shape;
  }
}

export { Wood };
