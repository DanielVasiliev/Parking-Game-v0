// A piece of washing that is pulled from its line in through the window. The cloth is a net of
// points that keep their distance from each other: it hangs from its pegs, then from two hands, and
// slides over the sill. Everything is in the space of the window, see window-life-view.js.

import { clamp } from '../numbers.js';

const STEP = 1 / 120; // seconds
const MOST_STEPS = 24; // at once, after a hitch
const ROUNDS = 9; // how often a step puts the distances right
const GRAVITY = 9.8;
const AIR = 0.985; // of the speed that is left after a step
const BENDING = 0.12; // how stiff the folds are, 0 to 1
const SETTLES = 0.3; // seconds until the breeze of washing.js has died down
// The wall below the window with its sill, which is 0.1 m wide. The points stay a little away from it,
// because the cloth between two of them cuts the corner:
const TOP = 0.055;
const FRONT = 0.155;
const BACK = -0.23;
const BESIDE = 0.03; // metres from the sides of the window
const RUB = 0.4; // of its speed that cloth loses on the sill

class PulledCloth {
  /** "offset" is where the origin of the mesh lies in the window, "halfWidth" that of the window. */
  constructor(mesh, offset, halfWidth) {
    this.mesh = mesh;
    this.offset = offset;
    this.halfWidth = halfWidth;
    const { attributes, index } = mesh.geometry;
    const { position, uv } = attributes;
    this.attributes = { position, uv };
    this.saved = { position: position.array.slice(), uv: uv.array.slice() };
    this.now = Float32Array.from(position.array, (value, i) => value + offset[i % 3]);
    this.before = this.now.slice();
    this.links = linksOf(index.array, this.now);
    this.top = topRow(position);
    this.time = 0;
    this.hold = null; // which points the hands hold
    mesh.frustumCulled = false;
  }

  /** From now on two hands hold it, at the points of the upper edge nearest to these places. */
  grab(places) {
    const { now, top } = this;
    this.hold = places.map(([x]) => {
      const apart = (i) => Math.abs(now[i * 3] - x);
      return top.reduce((best, i) => (apart(i) < apart(best) ? i : best));
    });
    this.heldAt = this.hold.map((i) => [...now.subarray(i * 3, i * 3 + 3)]);
  }

  /** Lets time pass until "time" (seconds); "places" is where the hands are then. */
  moveTo(time, places) {
    const steps = Math.min(MOST_STEPS, Math.floor((time - this.time) / STEP));
    if (steps <= 0) {
      return;
    }

    const from = this.heldAt;
    for (let step = 1; step <= steps; step++) {
      this.fall();
      const part = step / steps;
      const held = places.map((place, hand) =>
        place.map((value, i) => from[hand][i] + (value - from[hand][i]) * part),
      );
      for (let round = 0; round < ROUNDS; round++) {
        this.pull();
        this.hold.forEach((point, hand) => this.now.set(held[hand], point * 3));
      }

      this.stayOutside();
    }

    this.heldAt = places.map((place) => [...place]);
    this.time = steps === MOST_STEPS ? time : this.time + steps * STEP;
    this.show();
  }

  fall() {
    const { before, now } = this;
    for (let i = 0; i < now.length; i++) {
      const speed = (now[i] - before[i]) * AIR;
      before[i] = now[i];
      now[i] += speed - (i % 3 === 1 ? GRAVITY * STEP * STEP : 0);
    }
  }

  pull() {
    const { now } = this;
    const { from, lengths, stiffness, to } = this.links;
    for (let i = 0; i < from.length; i++) {
      const a = from[i];
      const b = to[i];
      const x = now[b] - now[a];
      const y = now[b + 1] - now[a + 1];
      const z = now[b + 2] - now[a + 2];
      const length = Math.max(1e-6, Math.hypot(x, y, z));
      const part = (0.5 * stiffness[i] * (length - lengths[i])) / length;
      now[a] += x * part;
      now[a + 1] += y * part;
      now[a + 2] += z * part;
      now[b] -= x * part;
      now[b + 1] -= y * part;
      now[b + 2] -= z * part;
    }
  }

  /** Pushes points out of the wall by the shortest way. */
  stayOutside() {
    const { before, halfWidth, now } = this;
    for (let i = 0; i < now.length; i += 3) {
      const z = now[i + 2];
      if (z >= FRONT) {
        continue;
      }

      if (z < 0) {
        const side = halfWidth - BESIDE;
        now[i] = clamp(now[i], -side, side);
      }

      const deep = TOP - now[i + 1];
      if (deep <= 0 || z <= BACK) {
        continue;
      }

      const toStreet = FRONT - z;
      const toRoom = z - BACK;
      if (deep < Math.min(toStreet, toRoom)) {
        now[i + 1] = TOP;
      } else {
        now[i + 2] = toStreet < toRoom ? FRONT : BACK;
      }

      for (let axis = 0; axis < 3; axis++) {
        before[i + axis] += (now[i + axis] - before[i + axis]) * RUB;
      }
    }
  }

  show() {
    const { attributes, mesh, now, offset, saved, time } = this;
    const { position, uv } = attributes;
    const breeze = Math.max(0, 1 - time / SETTLES);
    for (let i = 0; i < now.length; i++) {
      position.array[i] = now[i] - offset[i % 3];
    }

    for (let i = 1; i < uv.array.length; i += 2) {
      uv.array[i] = saved.uv[i] * breeze;
    }

    position.needsUpdate = uv.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  /** As it hung on the line. */
  restore() {
    const { attributes, mesh, saved } = this;
    for (const name of ['position', 'uv']) {
      attributes[name].array.set(saved[name]);
      attributes[name].needsUpdate = true;
    }

    mesh.geometry.computeVertexNormals();
    mesh.frustumCulled = true;
  }
}

/** The points along the upper edge: those from which the cloth hangs 0 metres down. */
function topRow({ array, count }) {
  const row = [];
  for (let i = 0; i < count && (i === 0 || array[i * 3] > array[i * 3 - 3]); i++) {
    row.push(i);
  }

  return row;
}

/**
 * What holds the points together: every side of a triangle, and more softly the two far corners of
 * triangles that share a side, against folds that are too sharp. Points are places in the list.
 */
function linksOf(corners, places) {
  const sides = new Map(); // by the two points: the third corner
  const links = { from: [], to: [], stiffness: [], lengths: [] };
  const link = (a, b, stiffness) => {
    links.from.push(a * 3);
    links.to.push(b * 3);
    links.stiffness.push(stiffness);
    links.lengths.push(
      Math.hypot(...[0, 1, 2].map((axis) => places[a * 3 + axis] - places[b * 3 + axis])),
    );
  };

  for (let i = 0; i < corners.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b, across] = [0, 1, 2].map((step) => corners[i + ((k + step) % 3)]);
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      if (sides.has(key)) {
        link(sides.get(key), across, BENDING);
      } else {
        sides.set(key, across);
        link(a, b, 1);
      }
    }
  }

  return links;
}

export { PulledCloth };
