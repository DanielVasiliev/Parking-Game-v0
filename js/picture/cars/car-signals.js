// The turn signals of a car: one at each corner. One that is broken stays dark.

import { SignalRelay } from '../../traffic/turn-signals.js';
import { layPicture, lensPicture } from './broken-lenses.js';
import { glowMaterial, middleOf, pointsWhere } from './car-lights.js';

const T = THREE;
const JUST_ABOVE = 0.003; // metres between a lens and the skin that lights up
const DEAD = 2; // the level from which it no longer works
const GLASS = { color: '#c8661c', count: 6 }; // the splinters
const ENDS = [
  { name: 'Front', facing: -1 },
  { name: 'Back', facing: 1 },
];

/**
 * The orange lenses are part of the bodywork. This finds them by their colour and returns, for the
 * left and the right side, those at the front and at the back: a second skin just above them, or null.
 */
function findLenses(shape) {
  const { color, position } = shape.attributes;
  const triangles = shape.index.array;
  const isOrange = (i) =>
    color.getX(i) > 0.5 && color.getY(i) > 0.1 && color.getY(i) < 0.36 && color.getZ(i) < 0.08;
  const orange = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const corners = [triangles[i], triangles[i + 1], triangles[i + 2]];
    if (corners.every(isOrange)) {
      orange.push(corners);
    }
  }

  const depths = orange.map(([k]) => position.getZ(k));
  const middle = (Math.min(...depths) + Math.max(...depths)) / 2;
  return [-1, 1].map((side) =>
    ENDS.map(({ facing }) => {
      const isHere = ([k]) =>
        position.getX(k) * side > 0 && (position.getZ(k) - middle) * facing > 0;
      return skinOver(shape, orange.filter(isHere).flat());
    }),
  );
}

function skinOver({ attributes: { normal, position } }, points) {
  if (!points.length) {
    return null;
  }

  const positions = [];
  const normals = [];
  for (const k of points) {
    const out = [normal.getX(k), normal.getY(k), normal.getZ(k)];
    positions.push(
      position.getX(k) + out[0] * JUST_ABOVE,
      position.getY(k) + out[1] * JUST_ABOVE,
      position.getZ(k) + out[2] * JUST_ABOVE,
    );
    normals.push(...out);
  }

  const lens = new T.BufferGeometry();
  lens.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  lens.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  lens.setIndex(points.map((_, i) => i));
  lens.setAttribute('uv', layPicture(lens));
  return lens;
}

/** One corner: a skin over the lens, and a glow in front of it. */
class Signal {
  constructor(parent, lens, facing) {
    this.level = 0;
    this.glow = glowMaterial('255,125,35');
    this.sprite = new T.Sprite(this.glow);
    this.sprite.visible = false;
    this.placeSprite(lens, facing);
    this.material = new T.MeshStandardMaterial({
      color: '#d9782e',
      emissive: '#ff5206',
      emissiveIntensity: 0,
      map: lensPicture(0),
      emissiveMap: lensPicture(0),
      roughness: 0.5,
    });
    this.skin = new T.Mesh(lens, this.material);
    this.skin.userData.shared = true;
    this.skin.visible = false;
    parent.add(this.sprite, this.skin);
  }

  placeSprite(lens, facing) {
    lens.computeBoundingBox();
    const end = lens.boundingBox[facing > 0 ? 'max' : 'min'].z;
    const points = pointsWhere(lens, ([, , z]) => Math.abs(z - end) < 0.1);
    this.sprite.position.set(middleOf(points, 0), middleOf(points, 1), end + facing * 0.05);
    this.sprite.scale.setScalar(0.34);
  }

  get isDead() {
    return this.level >= DEAD;
  }

  /** From 0 to 1. */
  shine(brightness) {
    const light = this.isDead ? 0 : brightness;
    this.skin.visible = light > 0 || this.level > 0;
    this.material.emissiveIntensity = light * 2.2;
    this.glow.opacity = light * 0.55;
    this.sprite.visible = light > 0;
  }

  /** Returns what has just lost its glass, like Lamps.show in lamps.js. */
  show(level) {
    if (level <= this.level) {
      return [];
    }

    this.level = level;
    this.skin.visible = true;
    this.material.map = this.material.emissiveMap = lensPicture(level);
    this.skin.geometry.computeBoundingBox();
    const { max, min } = this.skin.geometry.boundingBox;
    return this.isDead ? [{ ...GLASS, mesh: this.skin, min, max }] : [];
  }
}

/** All four. "lenses" come from findLenses. */
class CarSignals {
  constructor(parent, lenses) {
    this.relay = new SignalRelay();
    this.sides = lenses.map((ends) =>
      ends.map((lens, i) => lens && new Signal(parent, lens, ENDS[i].facing)),
    );
  }

  get brightness() {
    return Math.max(...this.relay.brightness);
  }

  /** "levels" as in driving/damage.js. Returns what has just lost its glass. */
  show(levels) {
    return this.sides.flatMap((ends, side) =>
      ends.flatMap(
        (signal, i) =>
          signal?.show(levels[`${side ? 'right' : 'left'}${ENDS[i].name}Signal`]) ?? [],
      ),
    );
  }

  /** "side" is -1, 0 or 1. Returns whether the relay has just clicked. */
  step(dt, side) {
    const signals = side ? this.sides[side > 0 ? 1 : 0].filter(Boolean) : [];
    const isDead = signals.length > 0 && signals.every((signal) => signal.isDead);
    const hasClicked = this.relay.step(dt, isDead ? 0 : side); // no bulb, no current
    this.sides.forEach((ends, i) =>
      ends.forEach((signal) => signal?.shine(this.relay.brightness[i])),
    );
    return hasClicked;
  }
}

export { CarSignals, findLenses };
