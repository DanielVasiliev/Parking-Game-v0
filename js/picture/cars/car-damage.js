// Shows on the player's car what driving/damage.js says: dents and scratches where it was hit, and
// a bumper that comes off at one end.

import { Dent, bend, refine } from './bending.js';
import { HangingPart } from './hanging-part.js';
import { piecesOf, takeOut } from './pieces.js';

const T = THREE;
const LONGEST_EDGE = { paint: 0.1, chrome: 0.12, trim: 0.14 }; // metres
const CLEARANCE = 0.07; // metres between a bumper that hangs and the road

/** Makes the parts of a car, see car-parts.js, fine enough to bend. */
function readyToBend(parts) {
  const ready = { ...parts };
  for (const [name, longest] of Object.entries(LONGEST_EDGE)) {
    if (parts[name]) {
      ready[name] = refine(parts[name], longest);
    }
  }

  const { count } = ready.paint.attributes.position;
  ready.paint.setAttribute('wear', new T.Float32BufferAttribute(new Float32Array(count), 1));
  return ready;
}

/** The same for one mesh, or nothing. */
function bendable(mesh, longest) {
  if (mesh) {
    mesh.geometry = refine(mesh.geometry, longest);
  }

  return mesh;
}

class CarDamage {
  /** "model" is a PlayerCar that has all its parts. */
  constructor(model, { end, start }) {
    const { body, spec } = model;
    this.body = body;
    this.bounds = { start, end, halfWidth: spec.width / 2 };
    this.shown = 0; // how many blows
    this.hanging = {}; // parts that have come loose, by name
    this.surfaces = findSurfaces(body);
    this.glows = body.children.filter((part) => part.isSprite);
    this.chrome = body.children.find(({ name }) => name === 'chrome');
    this.bumpers = this.chrome ? findBumpers(this.chrome.geometry, spec, this.bounds) : {};
  }

  /** Once per picture. "damage" is a Damage of the same car. */
  follow({ blows, levels }, car, dt) {
    for (; this.shown < blows.length; this.shown++) {
      this.dent(blows[this.shown]);
    }

    for (const end of ['front', 'back']) {
      if (levels[end] === 3 && this.bumpers[end] && !this.hanging[end]) {
        this.dropBumper(end, blows.findLast(({ part }) => part === end)?.x ?? 0);
      }
    }

    const shake = car.accel[1] * 0.5 + car.accel[0] * 0.15 + car.accel[2] * 0.15;
    for (const part of Object.values(this.hanging)) {
      part.swing(dt, shake);
    }
  }

  dent(blow) {
    const dent = new Dent(blow, this.bounds);
    dent.findSkin(this.surfaces[0].attributes.position);
    for (const { attributes, triangles } of this.surfaces) {
      bend(attributes, triangles, dent);
    }

    for (const { position } of this.glows) {
      const point = position.toArray();
      dent.push(point);
      position.fromArray(point);
    }
  }

  /** The end that was hit comes off; the other one still holds. */
  dropBumper(end, x) {
    const { max, min, pieces } = this.bumpers[end];
    const side = x < 0 ? -1 : 1;
    const middle = end === 'front' ? min[2] : max[2];
    const pivot = [side < 0 ? max[0] : min[0], max[1], middle];
    const drop = Math.max(0.08, min[1] - CLEARANCE);
    const bumper = new HangingPart(takeOut(this.chrome, pieces), pivot, [0, 0, 1]);
    bumper.goal = -side * Math.asin(Math.min(0.5, drop / (max[0] - min[0])));
    this.body.add(bumper.group);
    this.hanging[end] = bumper;
  }
}

/**
 * Everything that can bend: { attributes, triangles }, the paint first. Meshes that share their
 * points count as one.
 */
function findSurfaces(body) {
  const surfaces = new Map();
  body.traverse((part) => {
    const isOwn = part.isMesh && (part.parent === body || part.parent?.name === 'glass');
    const canBend = isOwn && part.position.lengthSq() === 0 && part.geometry.index;
    if (!canBend || part.isSkinnedMesh || part.name === 'seats') {
      return;
    }

    const { attributes, index } = part.geometry;
    const surface = surfaces.get(attributes.position);
    if (surface) {
      surface.triangles = [...surface.triangles, ...index.array];
    } else {
      surfaces.set(attributes.position, {
        name: part.name,
        attributes,
        triangles: Array.from(index.array),
      });
    }
  });
  return [...surfaces.values()].sort((a, b) => (b.name === 'paint') - (a.name === 'paint'));
}

/** { front, back }, each { pieces, min, max }, for cars that have bumpers. */
function findBumpers(chrome, { width }, { end, start }) {
  const pieces = piecesOf(chrome);
  const bumpers = {};
  const bars = pieces.filter(({ max, min }) => max[0] - min[0] > width * 0.7 && max[1] < 0.56);
  for (const { max, min } of bars) {
    const middle = (min[2] + max[2]) / 2;
    const parts = pieces.filter(
      (piece) =>
        piece.min[1] > min[1] - 0.08 &&
        piece.max[1] < max[1] + 0.08 &&
        piece.min[2] > min[2] - 0.05 &&
        piece.max[2] < max[2] + 0.05,
    );
    bumpers[middle < (start + end) / 2 ? 'front' : 'back'] = { pieces: parts, min, max };
  }

  return bumpers;
}

export { CarDamage, bendable, readyToBend };
