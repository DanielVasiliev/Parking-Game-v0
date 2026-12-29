// The hole in the road. The paving is cut away over it (see the ground shader), and this is what
// one sees inside: layers of earth, two pipes, props, and the earth that came out along the side.

import { Shapes, placeAt } from '../picture/shapes.js';
import { MATERIAL } from '../picture/materials.js';
import { waves } from '../town/unevenness.js';
import { Skin } from './skin.js';

const T = THREE;
const OVER = 0.1; // metres that the edge reaches under the paving
const WOOD = '#8a6a45';
// What the road is made of, from the top (0) to the bottom (1).
const LAYERS = [
  { depth: 0, color: '#7d7868' },
  { depth: 0.13, color: '#5f5a4e' },
  { depth: 0.2, color: '#86694a' },
  { depth: 0.38, color: '#6b5139' },
  { depth: 1, color: '#4b3a2a' },
];

/** Bumps from -0.5 to 0.5. */
const bumps = (x, z) => waves(x * 6 + 3, z * 6) - 0.5;

function earthColor(depth) {
  const found = LAYERS.findIndex((layer, i) => i > 0 && depth <= layer.depth);
  const next = found < 0 ? LAYERS.length - 1 : found;
  const above = LAYERS[next - 1];
  const below = LAYERS[next];
  const part = (depth - above.depth) / (below.depth - above.depth);
  return new T.Color(above.color).lerp(new T.Color(below.color), part);
}

class Trench {
  constructor(city) {
    this.city = city;
    Object.assign(this, city.def.trench); // x0, x1, z0, z1 and how "deep" it is
    this.length = this.z1 - this.z0;
    this.width = this.x1 - this.x0;
    this.middle = (this.x0 + this.x1) / 2;
  }

  // ---------- the earth. A place in it is [x, depth from 0 to 1, z].

  walls(material) {
    const skin = new Skin();
    this.addSides(skin);
    this.addEnds(skin);
    const mesh = skin.mesh(material);
    mesh.castShadow = false;
    return mesh;
  }

  heightAt(x, depth, z) {
    return this.city.smooth(x, z) - (depth ? depth * this.deep : 0.014);
  }

  addFace(skin, corners, normal) {
    const depths = corners.map(([, depth]) => depth);
    const color = earthColor(Math.min(1, (depths[0] + depths[1] + depths[2] + depths[3]) / 4));
    color.multiplyScalar(3.6 - 0.5 * Math.min(1, (depths[0] + depths[2]) / 2));
    const first = skin.count;
    for (const [x, depth, z] of corners) {
      const y = this.heightAt(x, depth, z);
      const light = 0.85 + 0.35 * (bumps(x * 3, z * 3) + 0.5);
      skin.addPoint({
        place: [x, y, z],
        normal,
        color: [color.r * light, color.g * light, color.b * light],
        shade: [1 - 0.3 * Math.min(1, depth), 0],
        uv: [(x + y) / 0.9, z / 0.9],
        material: MATERIAL.stone,
      });
    }

    skin.addQuadTriangles(first);
  }

  /** Points across the hole: down one side, along the floor and up the other. */
  crossSection(z) {
    const FLOOR = 5;
    const DEPTHS = [0, 0.2, 0.55, 1];
    const { width, x0, x1 } = this;
    const inwards = (depth, shift) =>
      depth ? depth * 0.1 + bumps(depth * 3 + shift, z) * 0.09 : -OVER;
    const points = DEPTHS.map((depth) => [x0 + inwards(depth, 0), depth, z]);
    for (let i = 1; i < FLOOR; i++) {
      points.push([x0 + 0.1 + ((width - 0.2) * i) / FLOOR, 1 + bumps(i, z) * 0.2, z]);
    }

    for (const depth of DEPTHS.toReversed()) {
      points.push([x1 - inwards(depth, 9), depth, z]);
    }

    return points;
  }

  addSides(skin) {
    const steps = Math.ceil(this.length / 0.35);
    const sections = Array.from({ length: steps + 1 }, (_, i) =>
      this.crossSection(this.z0 + (this.length * i) / steps),
    );
    const last = sections[0].length - 1;
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < last; j++) {
        const isLeft = j < 3;
        const isRight = j > last - 4;
        this.addFace(
          skin,
          [sections[i][j], sections[i + 1][j], sections[i + 1][j + 1], sections[i][j + 1]],
          isLeft ? [0.9, 0.43, 0] : isRight ? [-0.9, 0.43, 0] : [0, 1, 0],
        );
      }
    }
  }

  /** At each end first the edge under the paving, then the wall. */
  addEnds(skin) {
    const PIECES = 6;
    const ends = [
      { z: this.z0, inwards: 1 },
      { z: this.z1, inwards: -1 },
    ];
    for (const { inwards, z } of ends) {
      const wide = this.width + OVER * 2;
      for (let i = 0; i < PIECES; i++) {
        const left = this.x0 - OVER + (wide * i) / PIECES;
        const right = this.x0 - OVER + (wide * (i + 1)) / PIECES;
        const outer = z - inwards * OVER;
        const inner = z + inwards * 0.01;
        this.addFace(
          skin,
          [
            [left, 0, outer],
            [right, 0, outer],
            [right, 0, inner],
            [left, 0, inner],
          ],
          [0, 1, 0],
        );
      }
    }

    for (const { inwards, z } of ends) {
      for (let i = 0; i < PIECES; i++) {
        const left = this.x0 + (this.width * i) / PIECES;
        const right = this.x0 + (this.width * (i + 1)) / PIECES;
        for (const [upper, lower] of [
          [0, 0.3],
          [0.3, 1.05],
        ]) {
          this.addFace(
            skin,
            [
              [left, upper, z],
              [right, upper, z],
              [right, lower, z + inwards * 0.05],
              [left, lower, z + inwards * 0.05],
            ],
            [0, 0.3, inwards * 0.95],
          );
        }
      }
    }
  }

  // ---------- what lies in it and beside it

  things() {
    const { city, deep, middle, width, z0, z1 } = this;
    const shapes = new Shapes().madeOf('metal');
    const drain = middle + 0.12;
    this.addPipe(shapes, drain, deep * 0.78, 0.085, '#7a5a44');
    for (const z of [z0 + 1.3, z0 + 3.4]) {
      const collar = new T.TorusGeometry(0.094, 0.02, 6, 16);
      shapes.add(collar, '#5f5148', placeAt(drain, city.smooth(middle, z) - deep * 0.78, z));
    }

    this.addPipe(shapes, middle - 0.2, deep * 0.9, 0.03, '#4f5a58');
    shapes.madeOf('wood');
    for (const z of [z0 + 1.05, z1 - 1.5]) {
      // props that keep the sides apart
      const prop = new T.BoxGeometry(width + 0.02, 0.07, 0.09);
      shapes.add(prop, WOOD, placeAt(middle, city.smooth(middle, z) - 0.2, z));
    }

    this.addHeap(shapes);
    const mesh = new T.Mesh(
      shapes.madeOf().geometry(),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    );
    mesh.receiveShadow = true;
    return mesh;
  }

  /** A pipe along the trench that follows the slope of the road. */
  addPipe(shapes, x, depth, radius, color) {
    const STEPS = 6;
    const from = this.z0 + 0.06;
    const to = this.z1 - 0.06;
    const points = Array.from({ length: STEPS + 1 }, (_, i) => {
      const z = from + ((to - from) * i) / STEPS;
      return new T.Vector3(x, this.city.smooth(x, z) - depth, z);
    });
    const curve = new T.CatmullRomCurve3(points);
    shapes.add(new T.TubeGeometry(curve, STEPS * 2, radius, 10), color);
  }

  /** The earth that came out, thrown up along the side. */
  addHeap(shapes) {
    const { city, length, x0, z0 } = this;
    const STEPS = 26;
    const ACROSS = 6;
    const positions = [];
    const triangles = [];
    for (let i = 0; i <= STEPS; i++) {
      const z = z0 + 0.1 + ((length - 0.2) * i) / STEPS;
      const width = 0.34 + 0.1 * bumps(i * 0.4, 3);
      const height = (0.13 + 0.12 * bumps(z * 0.5, 9)) * Math.min(1, Math.min(i, STEPS - i) / 3);
      for (let j = 0; j <= ACROSS; j++) {
        const across = j / ACROSS;
        const x = x0 - 0.02 - across * width;
        const isEdge = j === 0 || j === ACROSS;
        const lumps = isEdge ? 0 : 0.05 * bumps(x * 3, z * 3);
        const y = city.smooth(x, z) - 0.01 + Math.sin(across * Math.PI) * height + lumps;
        positions.push(x, y, z);
        if (i < STEPS && j < ACROSS) {
          const a = i * (ACROSS + 1) + j;
          const b = a + ACROSS + 1;
          triangles.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }

    const heap = new T.BufferGeometry();
    heap.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    heap.setIndex(triangles);
    heap.computeVertexNormals();
    shapes.madeOf('stone').add(heap, '#6b5438');
    for (let i = 0; i < 120; i++) {
      this.addClod(shapes, i);
    }
  }

  addClod(shapes, i) {
    const { city, length, x0, z0 } = this;
    const z = z0 + 0.1 + ((i * 0.618) % 1) * (length - 0.2);
    const x = x0 - 0.05 - ((i * 7) % 13) * 0.032;
    const size = 0.012 + ((i * 13) % 9) * 0.003;
    const across = Math.min(1, (x0 - 0.02 - x) / 0.36);
    const y = city.smooth(x, z) + 0.02 + 0.11 * Math.sin(across * Math.PI);
    shapes.add(
      new T.IcosahedronGeometry(size, 0),
      i % 4 ? '#5f4a32' : '#6a675f',
      placeAt(x, y, z, i, i * 2),
    );
  }
}

/** One group, or null for a town without a trench. "material" is that of the walls. */
function makeTrench(city, material) {
  if (!city.def.trench) {
    return null;
  }

  const trench = new Trench(city);
  return new T.Group().add(trench.walls(material), trench.things());
}

export { makeTrench };
