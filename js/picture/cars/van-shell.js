// The thin skin of a van: a box with round edges, leaning in towards the roof and back at the
// windscreen. Windows and the sliding door are cut out of it, so that one can look inside.

import { clamp } from '../../numbers.js';

const T = THREE;
const ROUND = 0.17; // metres, the radius of the edges
const EDGE_STEPS = [0, 0.05, 0.1, 0.17];
const STEP = 0.12; // metres between two points where nothing else asks for one
const LEANS_IN = 0.1; // of its width for each metre above the waist
const LEANS_BACK = 0.26; // the same for the front, in metres
const [FRONT_FROM, FRONT_TO] = [-0.75, -1.45]; // z where the front begins to lean, and leans fully

/** The numbers from "from" to "to", close together at round edges, with one at each of "stops". */
function gridLine(from, to, { stops = [], isRoundAtStart = true }) {
  const edges = [
    ...(isRoundAtStart ? EDGE_STEPS.map((step) => from + step) : [from]),
    ...EDGE_STEPS.map((step) => to - step),
  ];
  const fixed = [...edges, ...stops].sort((a, b) => a - b);
  const line = [];
  fixed.forEach((value, i) => {
    const next = fixed[i + 1];
    if (next !== undefined && next - value < 0.004) {
      return;
    }

    line.push(value);
    const count = next === undefined ? 0 : Math.ceil((next - value) / STEP) - 1;
    for (let k = 1; k <= count; k++) {
      line.push(value + ((next - value) * k) / (count + 1));
    }
  });
  return line;
}

const isIn = ([u, v], { from, to }) => u > from[0] && u < to[0] && v > from[1] && v < to[1];

class VanShell {
  /**
   * "size" is { half, low, top, start, end, waist }: half its width, the heights of its lower edge,
   * roof and waist, and z of both ends. "arches" are { z, radius, up } around the wheels.
   */
  constructor(size, arches) {
    this.size = size;
    this.arches = arches;
    this.layers = {}; // by what they are part of: points, normals and triangles
  }

  /** A point of the square box as { point, normal } on the van. */
  at(x, y, z) {
    const { end, half, start, top, waist } = this.size;
    const inner = [
      clamp(x, ROUND - half, half - ROUND),
      Math.min(y, top - ROUND),
      clamp(z, start + ROUND, end - ROUND),
    ];
    const out = [x - inner[0], y - inner[1], z - inner[2]];
    const length = Math.hypot(...out) || 1;
    const [nx, ny, nz] = out.map((value) => value / length);
    const [px, py, pz] = [nx, ny, nz].map((value, i) => inner[i] + value * ROUND);
    const above = Math.max(0, py - waist);
    const narrow = 1 - LEANS_IN * above;
    const share = clamp((pz - FRONT_FROM) / (FRONT_TO - FRONT_FROM), 0, 1);
    const normalX = nx / narrow;
    const normalY = above ? ny + normalX * px * LEANS_IN - nz * LEANS_BACK * share : ny;
    const normal = new T.Vector3(normalX, normalY, nz).normalize().toArray();
    return { point: [px * narrow, py, pz + LEANS_BACK * share * above], normal };
  }

  /** The height of the wheel arch at z, 0 away from the wheels. */
  archAt(z) {
    return this.arches.reduce((highest, arch) => {
      const apart = Math.abs(z - arch.z);
      const isOver = apart < arch.radius;
      return isOver
        ? Math.max(highest, arch.up + Math.sqrt(arch.radius ** 2 - apart ** 2))
        : highest;
    }, 0);
  }

  /**
   * One face, a grid of points { point, normal } from place(u, v). "holes" are rectangles of it,
   * { from: [u, v], to, layer }, that go to another layer than "paint".
   */
  addFace(us, vs, place, holes = [], isTurned = false) {
    const firsts = {};
    const layerOf = (name) => {
      this.layers[name] ??= { points: [], normals: [], triangles: [] };
      const layer = this.layers[name];
      if (firsts[name] === undefined) {
        firsts[name] = layer.points.length / 3;
        for (const u of us) {
          for (const v of vs) {
            const { normal, point } = place(u, v);
            layer.points.push(...point);
            layer.normals.push(...normal);
          }
        }
      }

      return layer;
    };

    for (let i = 1; i < us.length; i++) {
      for (let j = 1; j < vs.length; j++) {
        const middle = [(us[i - 1] + us[i]) / 2, (vs[j - 1] + vs[j]) / 2];
        const name = holes.find((hole) => isIn(middle, hole))?.layer ?? 'paint';
        const { triangles } = layerOf(name);
        const a = firsts[name] + (i - 1) * vs.length + j - 1;
        const [b, c, d] = [a + 1, a + vs.length, a + vs.length + 1];
        triangles.push(...(isTurned ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
      }
    }
  }

  /** The sides: "holes" are measured as [z, height]. "side" is -1 on the left, 1 on the right. */
  addSide(side, holes) {
    const { end, half, low, start, top } = this.size;
    const rims = this.arches.flatMap(({ radius, z }) =>
      [-1, -0.97, -0.9, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.9, 0.97, 1].map(
        (part) => z + part * radius,
      ),
    );
    const across = gridLine(start, end, { stops: [...rims, ...stopsOf(holes, 0)] });
    const up = gridLine(low, top, { stops: stopsOf(holes, 1), isRoundAtStart: false });
    const place = (z, y) => this.at(side * half, Math.max(y, this.archAt(z)), z);
    this.addFace(across, up, place, holes, side > 0);
  }

  /** Front (-1) or back (1): "holes" are measured as [x, height]. */
  addEnd(way, holes) {
    const { end, half, low, start, top } = this.size;
    const across = gridLine(-half, half, { stops: stopsOf(holes, 0) });
    const up = gridLine(low, top, { stops: stopsOf(holes, 1), isRoundAtStart: false });
    const place = (x, y) => this.at(x, y, way < 0 ? start : end);
    this.addFace(across, up, place, holes, way < 0);
  }

  addRoof() {
    const { end, half, start, top } = this.size;
    const across = gridLine(-half, half, {});
    this.addFace(across, gridLine(start, end, {}), (x, z) => this.at(x, top, z), [], true);
  }

  geometry(name) {
    const { normals, points, triangles } = this.layers[name];
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    shape.setIndex(triangles);
    return shape;
  }
}

const stopsOf = (holes, axis) => holes.flatMap(({ from, to }) => [from[axis], to[axis]]);

export { VanShell };
