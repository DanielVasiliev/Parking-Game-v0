// Sidewalks: worn slabs with a stone kerb, which has broken away in some places. The edges of the
// stairs are made of the same stone.

import { MATERIAL } from '../picture/materials.js';
import { photoMaterial } from '../picture/photo-material.js';
import { withSurface } from '../picture/surfaces.js';
import { drawBrokenKerb } from './broken-kerbs.js';
import { slopeNormal } from './paving.js';
import { Skin } from './skin.js';

const T = THREE;
const KERB_WIDTH = 0.17;
const FOOT = -0.06; // how deep the kerb stands in the ground
const WHITE = new T.Color('#fff');

const mix = (a, b, part) => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];

function stoneColor(color) {
  color.what = MATERIAL.stone;
  return color;
}

class Sidewalks {
  /** "stones" are the two colors that the kerb stones have by turns. */
  constructor(city, stones) {
    this.city = city;
    this.stones = stones.map(stoneColor);
    this.slab = new Skin();
    this.kerb = new Skin();
  }

  lift([x, z], height) {
    return [x, this.city.smooth(x, z) + height, z];
  }

  addAll() {
    for (const walk of this.city.walks) {
      this.addWalk(walk);
    }
  }

  addWalk(walk) {
    const { height, kerb, wall } = walk;
    let run = 0; // metres from its start, for the texture
    for (let i = 1; i < kerb.length; i++) {
      const broken = this.city.broken.find(
        (place) => place.walk === walk && place.firstPoint === i - 1,
      );
      if (broken) {
        this.addBrokenKerb(broken, height, run);
        run += broken.length;
        i = broken.lastPoint;
        continue;
      }

      const length = Math.hypot(kerb[i][0] - kerb[i - 1][0], kerb[i][1] - kerb[i - 1][1]);
      const stones = Math.max(1, Math.round(length));
      for (let k = 0; k < stones; k++) {
        const ends = [k / stones, (k + 1) / stones].map((part) => ({
          outer: mix(kerb[i - 1], kerb[i], part),
          inner: mix(wall[i - 1], wall[i], part),
        }));
        this.addStone(ends, height, run, length / stones);
        run += length / stones;
      }
    }

    this.addKerbSide(wall[0], kerb[0], height);
    this.addKerbSide(kerb.at(-1), wall.at(-1), height);
  }

  /** One kerb stone and the slab behind it. */
  addStone([start, end], height, run, length) {
    const depth = Math.hypot(start.inner[0] - start.outer[0], start.inner[1] - start.outer[1]);
    const depthAtEnd = Math.hypot(end.inner[0] - end.outer[0], end.inner[1] - end.outer[1]);
    const seam = mix(start.outer, start.inner, KERB_WIDTH / depth);
    const seamAtEnd = mix(end.outer, end.inner, KERB_WIDTH / depthAtEnd);
    const color = this.stones[Math.floor(run + length) % 2];
    const texture = [run / 2, 0, (run + length) / 2, depth / 2];
    const slab = [seam, seamAtEnd, end.inner, start.inner];
    this.addTop(this.slab, slab, height, WHITE, texture);
    this.addTop(this.kerb, [start.outer, end.outer, seamAtEnd, seam], height, color);
    this.addKerbSide(start.outer, end.outer, height);
  }

  /** Always facing up, whichever way round the corners go. */
  addTop(skin, corners, height, color, texture) {
    const [a, b, c, d] = corners;
    const normal = slopeNormal(this.city, ...a);
    const facesUp = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0;
    const order = facesUp ? [a, b, c, d] : [b, a, d, c];
    const [left, bottom, right, top] = texture ?? [];
    const uv = texture && (facesUp ? texture : [right, bottom, left, top]);
    skin.quad(...order.map((corner) => this.lift(corner, height)), normal, color, uv);
  }

  addKerbSide(a, b, height) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const normal = [-(b[1] - a[1]) / length, 0, (b[0] - a[0]) / length];
    this.kerb.quad(
      this.lift(a, FOOT),
      this.lift(b, FOOT),
      this.lift(b, height),
      this.lift(a, height),
      normal,
      this.stones[1],
    );
  }

  addBrokenKerb(place, height, run) {
    drawBrokenKerb(place, {
      slab: this.slab,
      kerb: this.kerb,
      lift: (point, above) => this.lift(point, above),
      up: (x, z) => slopeNormal(this.city, x, z),
      run,
      white: WHITE,
      height,
      colour: (hex) => stoneColor(new T.Color(hex)),
    });
  }

  /** "edges" come from the paving, see addStairEdge() there. */
  addStairEdges(edges) {
    for (const [i, { corners, low, normal, y }] of edges.entries()) {
      const color = this.stones[i % 2];
      const top = y + 0.006;
      const pointAt = (corner, height) => [corners[corner][0], height, corners[corner][2]];
      const upper = [0, 1, 2, 3].map((corner) => pointAt(corner, top));
      this.kerb.quad(...upper, [0, 1, 0], color);
      const foot = low - 0.02;
      const front = [pointAt(0, foot), pointAt(1, foot), pointAt(1, top), pointAt(0, top)];
      this.kerb.quad(...front, normal, color);
    }
  }

  meshes(conditions) {
    const slabMaterial = photoMaterial('slab', 'ground', conditions, {
      options: { color: new T.Color(1.55, 1.52, 1.45), roughness: 0.84, side: T.DoubleSide },
      relief: 1.3,
      flags: { floor: true },
    });
    const kerbMaterial = withSurface(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide }),
      'plain',
      { skin: true, floor: true, snow: conditions.isSnowy, wet: conditions.isWet },
    );
    const meshes = [this.slab.mesh(slabMaterial), this.kerb.mesh(kerbMaterial)];
    for (const mesh of meshes) {
      mesh.castShadow = false;
    }

    return meshes;
  }
}

export { Sidewalks };
