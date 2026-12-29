// The headlights and tail lights of the player's car, each on its own, so that one can break while
// the other still shines. First the lens cracks, then pieces fall out and the lamp flickers, and in
// the end it stays dark.

import { addLampGlow } from './car-lights.js';
import { layPicture, lensPicture } from './broken-lenses.js';
import { boxOf, shapeOf } from './pieces.js';

const T = THREE;
const FLICKERING = 2; // the level
const SHINES = [1, 0.8, 0.6, 0]; // by level
const KINDS = { head: 'Head', tail: 'Tail' };
const SHARD_COLOR = { head: '#e9e6d8', tail: '#a3231b' };

class Lamps {
  constructor({ body, materials }) {
    this.list = [];
    this.time = 0;
    for (const kind of Object.keys(KINDS)) {
      const mesh = body.children.find(({ name }) => name === kind);
      if (mesh) {
        this.glow = { ...this.glow, [kind]: addLampGlow(body, mesh.geometry, kind) };
        this.split(mesh, kind, materials);
      }
    }
  }

  /** Makes a lamp of each side of the car, or a single one of a lamp in the middle. */
  split(mesh, kind, materials) {
    const { attributes, index } = mesh.geometry;
    const { max, min } = mesh.geometry.boundingBox;
    const isSingle = max.x - min.x < 0.4;
    for (const side of isSingle ? [0] : [-1, 1]) {
      const triangles = [];
      const { array } = index;
      for (let i = 0; i < array.length; i += 3) {
        if (isSingle || attributes.position.getX(array[i]) * side > 0) {
          triangles.push(array[i], array[i + 1], array[i + 2]);
        }
      }

      const shape = shapeOf(mesh.geometry, triangles);
      shape.setAttribute('uv', layPicture(shape));
      const material = materials[kind].clone();
      material.map = material.emissiveMap = lensPicture(0);
      materials[`${kind}${side}`] = material; // so that whatever changes all materials finds it
      const lamp = new T.Mesh(shape, material);
      lamp.name = kind;
      mesh.parent.add(lamp);
      const parts = side ? [side < 0 ? 'left' : 'right'] : ['left', 'right'];
      const names = parts.map((name) => name + KINDS[kind]); // see driving/damage.js
      this.list.push({ kind, side, names, mesh: lamp, material, level: 0, share: 1 });
    }

    mesh.removeFromParent();
  }

  /** Returns what has just lost its glass: { mesh, min, max, color, count }. */
  show(levels) {
    const broken = [];
    for (const lamp of this.list) {
      const level = Math.max(...lamp.names.map((name) => levels[name]));
      if (level > lamp.level) {
        if (level >= FLICKERING) {
          const { max, min } = boxOf(lamp.mesh.geometry);
          broken.push({ mesh: lamp.mesh, min, max, color: SHARD_COLOR[lamp.kind], count: 16 });
        }

        lamp.level = level;
        lamp.material.map = lamp.material.emissiveMap = lensPicture(level);
      }
    }

    return broken;
  }

  /** Once per picture: "materials" say how brightly lamps burn that are not broken. */
  shine(dt, materials, isInside) {
    this.time += dt;
    for (const lamp of this.list) {
      lamp.share = SHINES[lamp.level] * (lamp.level === FLICKERING ? this.flicker(lamp.side) : 1);
      lamp.material.emissiveIntensity = materials[lamp.kind].emissiveIntensity * lamp.share;
      if (lamp.beam) {
        lamp.beam.intensity = lamp.fullBeam * lamp.share;
      }
    }

    for (const [kind, glow] of Object.entries(this.glow)) {
      glow(isInside, this.of(kind));
    }
  }

  /** The lamps of a kind, from the left to the right. */
  of(kind) {
    return this.list.filter((lamp) => lamp.kind === kind);
  }

  brightest(kind) {
    return Math.max(...this.of(kind).map(({ material }) => material.emissiveIntensity));
  }

  /** How far forward the glass of the headlights reaches; forwards is minus. */
  get front() {
    return Math.min(...this.of('head').map(({ mesh }) => boxOf(mesh.geometry).min.z));
  }

  /** "light" is what the headlight of that side throws on the street. */
  addBeam(side, light) {
    const lamp = this.of('head').find((one) => !one.side || one.side === side);
    lamp.beam = light;
    lamp.fullBeam = light.intensity;
  }

  /** A loose wire: steady most of the time, now and then it stutters. */
  flicker(side) {
    const time = this.time + side * 1.7;
    const isStuttering = Math.sin(time * 1.3) + Math.sin(time * 3.1) > 0.7;
    return isStuttering && Math.sin(time * 47) + Math.sin(time * 29) > 0 ? 0.15 : 1;
  }
}

export { Lamps };
