// Shows on the player's car what driving/damage.js says: dents and scratches where it was hit, a
// bumper that comes off at one end, doors that don't shut any more, cracked windows, broken lamps
// and mirrors that hang on their cables, and an exhaust that drags.

import { Dent, bend } from './bending.js';
import { cutAlong, refine } from './cutting.js';
import { cutOf, doorOf, isOnDoor, takeOutDoor } from './doors.js';
import { HangingPart } from './hanging-part.js';
import { LooseExhaust } from './loose-exhaust.js';
import { makeMirrors, withMirrors } from './mirrors.js';
import { piecesOf, takeOut } from './pieces.js';
import { Shards } from './shards.js';
import { Windows } from './windows.js';

const T = THREE;
const LONGEST_EDGE = { paint: 0.1, chrome: 0.12, trim: 0.14 }; // metres
const CLEARANCE = 0.07; // metres between a bumper that hangs and the road
const DOOR_AJAR = [0, 0, 0.05, 0.3]; // radians, by level
const DOOR_SAGS = 0.14; // how far its hinge leans
const GLASS = '#a9bdb4';
const SHARDS = 45; // from one pane
const OWN_GROUPS = ['glass', 'lining'];
const STRIPS = ['chrome', 'trim']; // on the doors
const STRIP_GIVES = 0.8; // of the paint: they stay outside it
const DOOR_PARTS = ['paint', 'glass', 'chrome', 'trim'];

/** Makes the parts of a car, see car-parts.js, fine enough to bend, and cuts out its doors. */
function readyToBend(parts, spec) {
  const ready = { ...parts, chrome: withMirrors(parts.chrome, spec) };
  const door = cutOf(spec);
  for (const [name, longest] of Object.entries(LONGEST_EDGE)) {
    if (ready[name]) {
      const isCut = door && name !== 'trim'; // chrome strips run along the whole side
      ready[name] = refine(
        isCut ? cutAlong(ready[name], door, spec.width / 2) : ready[name],
        longest,
      );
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
    this.model = model;
    this.body = body;
    this.bounds = { start, end, halfWidth: spec.width / 2, bed: spec.look.bed };
    this.shown = 0; // how many blows
    this.hanging = {}; // parts that have come loose, by name
    this.surfaces = findSurfaces(body);
    this.windows = new Windows(model);
    this.shards = new Shards();
    this.glows = body.children.filter((part) => part.isSprite);
    // found now, because looking for them at the moment of a crash would hold up the picture
    const pieces = Object.fromEntries(
      Object.entries(this.meshes()).map(([name, { geometry }]) => [
        name,
        name === 'paint' && cutOf(spec) ? [] : piecesOf(geometry), // one skin, or many pieces
      ]),
    );
    this.bumpers = findBumpers(pieces.chrome, spec, this.bounds);
    this.exhaust = new LooseExhaust(model, () => this.meshes().trim, pieces.trim);
    this.flying = new T.Group(); // what flies off, in the street and not in the car
    this.flying.add(this.shards.mesh, this.exhaust.sparks.mesh);
    this.mirrors = makeMirrors(this.meshes(), pieces, spec, model.cloth);
    for (const { group } of Object.values(this.mirrors)) {
      body.add(group);
    }

    const shapes = Object.fromEntries(
      Object.entries(this.meshes()).map(([name, { geometry }]) => [name, geometry]),
    );
    this.doors = {
      left: doorOf(pieces, shapes, spec, -1),
      right: doorOf(pieces, shapes, spec, 1),
    };
  }

  /** The parts of the body that doors and bumpers are made of, by name. */
  meshes() {
    const parts = this.body.children.filter(({ name }) => DOOR_PARTS.includes(name));
    return Object.fromEntries(parts.map((part) => [part.name, part]));
  }

  /** Once per picture. "damage" is a Damage of the same car. Returns how many splinters of glass fall. */
  follow({ blows, levels }, car, dt) {
    for (; this.shown < blows.length; this.shown++) {
      this.dent(blows[this.shown]);
    }

    for (const end of ['front', 'back']) {
      if (levels[end] === 3 && this.bumpers[end] && !this.hanging[end]) {
        this.dropBumper(end, blows.findLast(({ part }) => part === end)?.place ?? 0);
      }
    }

    for (const side of ['left', 'right']) {
      const level = levels[`${side}Door`];
      if (DOOR_AJAR[level]) {
        this.bendDoor(side, DOOR_AJAR[level], blows);
      }
    }

    const broken = [
      ...this.windows.show(levels, blows),
      ...this.model.lamps.show(levels),
      ...this.model.signals.show(levels),
    ];
    for (const [side, mirror] of Object.entries(this.mirrors)) {
      broken.push(...mirror.show(levels[`${side}Mirror`]));
    }

    for (const pane of broken) {
      this.scatterGlass(pane, car);
    }

    this.shards.update(dt);
    const shake = car.accel[1] * 0.5 + car.accel[0] * 0.15 + car.accel[2] * 0.15;
    for (const part of Object.values(this.hanging)) {
      part?.swing(dt, shake);
    }

    for (const mirror of Object.values(this.mirrors)) {
      mirror.swing(dt, shake);
    }

    this.exhaust.show(levels.exhaust);
    this.exhaust.update(dt, car, shake);
    return broken.reduce((total, { count = SHARDS }) => total + count, 0);
  }

  /** "pane" is { mesh, min, max }, the box around it in the space of a mesh of the car. */
  scatterGlass({ color = GLASS, count = SHARDS, max, mesh, min }, { velocity, world }) {
    mesh.updateWorldMatrix(true, false);
    this.shards.scatter(count, {
      color,
      velocity,
      ground: world.ground,
      place: () => {
        const point = new T.Vector3(Math.random(), Math.random(), Math.random());
        return point.multiply(max.clone().sub(min)).add(min).applyMatrix4(mesh.matrixWorld);
      },
    });
  }

  dispose() {
    this.shards.dispose();
    this.exhaust.sparks.dispose();
  }

  dent(blow) {
    const dent = new Dent(blow, this.bounds);
    dent.findSkin(this.surfaces[0].attributes.position);
    for (const { attributes, name, triangles } of this.surfaces) {
      const isStrip = dent.isSide && STRIPS.includes(name);
      bend(attributes, triangles, dent, isStrip ? STRIP_GIVES : 1);
    }

    for (const { position } of this.glows) {
      const point = position.toArray();
      dent.push(point);
      position.fromArray(point);
    }
  }

  /** The end that was hit comes off; the other one still holds. */
  dropBumper(end, x) {
    const { max, min, triangles } = this.bumpers[end];
    const side = x < 0 ? -1 : 1;
    const middle = end === 'front' ? min[2] : max[2];
    const pivot = [side < 0 ? max[0] : min[0], max[1], middle];
    const drop = Math.max(0.08, min[1] - CLEARANCE);
    const bumper = new HangingPart([takeOut(this.meshes().chrome, triangles)], pivot, [0, 0, 1]);
    bumper.goal = -side * Math.asin(Math.min(0.5, drop / (max[0] - min[0])));
    this.body.add(bumper.group);
    this.hanging[end] = bumper;
  }

  /** The door comes out of its lock and stands ajar. */
  bendDoor(name, angle, blows) {
    const side = name === 'left' ? -1 : 1;
    if (this.hanging[name] === undefined) {
      this.hanging[name] = this.hangDoor(this.doors[name], side);
      this.windows.renew(`${name}Windows`, blows);
    }

    if (this.hanging[name]) {
      this.hanging[name].goal = side * angle;
    }
  }

  hangDoor(door, side) {
    const { model } = this;
    const { spec } = model;
    if (!door) {
      return null;
    }

    const parts = takeOutDoor(this.meshes(), door);
    if (side < 0 && model.window) {
      const window = new T.Group(); // glass too, so that it goes when seen from inside
      window.name = 'glass';
      window.add(model.window);
      parts.push(window);
    }

    const mirror = this.mirrors[side < 0 ? 'left' : 'right'];
    if (mirror && isOnDoor(spec, mirror.foot)) {
      parts.push(mirror.group);
    }

    const hinge = [(side * spec.width) / 2, 0.6, spec.look.door[0]];
    const hanging = new HangingPart(parts, hinge, [0, 1, DOOR_SAGS]);
    this.body.add(hanging.group);
    model.showFromInside(model.isInside);
    return hanging;
  }
}

/**
 * Everything that can bend: { attributes, triangles }, the paint first. Meshes that share their
 * points count as one.
 */
function findSurfaces(body) {
  const surfaces = new Map();
  body.traverse((part) => {
    const isOwn = part.isMesh && (part.parent === body || OWN_GROUPS.includes(part.parent?.name));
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

/** { front, back }, each { triangles, min, max }, for cars that have bumpers. */
function findBumpers(pieces, { width }, { end, start }) {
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
    bumpers[middle < (start + end) / 2 ? 'front' : 'back'] = {
      triangles: parts.flatMap(({ triangles }) => triangles),
      min,
      max,
    };
  }

  return bumpers;
}

export { CarDamage, bendable, readyToBend };
