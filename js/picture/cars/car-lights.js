// The glow in the air around the lamps of a car, and its turn signals.

import { SignalRelay } from '../../traffic/turn-signals.js';

const T = THREE;

// "full": how brightly the lamp burns when its glow is as strong as it gets. "facing": -1 forwards,
// 1 backwards.
const LAMP_GLOW = {
  head: { color: '#ffdf9c', size: 0.62, strength: 0.5, full: 2.2, facing: -1 },
  tail: { color: '#ff2a12', size: 0.42, strength: 0.5, full: 1.1, facing: 1 },
};
const JUST_ABOVE = 0.003; // metres between a lens and the skin that lights up
const pictures = {};

/** A round picture that fades out from the middle, in a tone such as '255,255,255'. */
function glowPicture(tone) {
  if (!pictures[tone]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, `rgba(${tone},1)`);
    fade.addColorStop(0.25, `rgba(${tone},.36)`);
    fade.addColorStop(1, `rgba(${tone},0)`);
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
    pictures[tone] = new T.CanvasTexture(canvas);
    pictures[tone].colorSpace = T.SRGBColorSpace;
  }

  return pictures[tone];
}

const glowMaterial = (tone, options) =>
  new T.SpriteMaterial({
    map: glowPicture(tone),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0,
    ...options,
  });

/** The points of a shape for which a test is true, as [x, y, z]. */
function pointsWhere(shape, test) {
  const { position } = shape.attributes;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    const point = [position.getX(i), position.getY(i), position.getZ(i)];
    if (test(point)) {
      points.push(point);
    }
  }

  return points;
}

const middleOf = (points, axis) =>
  points.reduce((total, point) => total + point[axis], 0) / points.length;

/**
 * Puts a glow in front of each lamp of a pair. The function it returns makes the glow as strong as
 * the lamps burn, or switches it off. "lamps" has a { material } for each, from left to right.
 */
function addLampGlow(parent, shape, kind) {
  if (!shape) {
    return () => {};
  }

  const { color, facing, full, size, strength } = LAMP_GLOW[kind];
  const sprites = [];
  shape.computeBoundingBox();
  const { max, min } = shape.boundingBox;
  const isSingle = max.x - min.x < 0.4; // one lamp in the middle
  for (const side of isSingle ? [0] : [-1, 1]) {
    const points = pointsWhere(shape, ([x]) => isSingle || x * side > 0);
    if (!points.length) {
      continue;
    }

    const end = points.reduce((far, point) => Math.max(far, point[2] * facing), -Infinity);
    const sprite = new T.Sprite(glowMaterial('255,255,255', { color }));
    sprite.position.set(middleOf(points, 0), middleOf(points, 1), facing * (end + 0.05));
    sprite.scale.setScalar(size);
    parent.add(sprite);
    sprites.push(sprite);
  }

  return (isOff, lamps) => {
    sprites.forEach((sprite, i) => {
      const brightness = isOff ? 0 : lamps[i % lamps.length].material.emissiveIntensity;
      sprite.material.opacity = Math.min(1, brightness / full) * strength;
      sprite.visible = sprite.material.opacity > 0.01;
    });
  };
}

/**
 * The orange lenses are part of the bodywork. This finds them by their colour and returns, for the
 * left and the right side, a second skin just above them, or null.
 */
function findLenses(shape) {
  const { color, normal, position } = shape.attributes;
  const triangles = shape.index.array;
  const isOrange = (i) =>
    color.getX(i) > 0.5 && color.getY(i) > 0.1 && color.getY(i) < 0.36 && color.getZ(i) < 0.08;
  return [-1, 1].map((side) => {
    const positions = [];
    const normals = [];
    for (let i = 0; i < triangles.length; i += 3) {
      const corners = [triangles[i], triangles[i + 1], triangles[i + 2]];
      if (!corners.every((k) => isOrange(k) && position.getX(k) * side > 0)) {
        continue;
      }

      for (const k of corners) {
        const out = [normal.getX(k), normal.getY(k), normal.getZ(k)];
        positions.push(
          position.getX(k) + out[0] * JUST_ABOVE,
          position.getY(k) + out[1] * JUST_ABOVE,
          position.getZ(k) + out[2] * JUST_ABOVE,
        );
        normals.push(...out);
      }
    }

    if (!positions.length) {
      return null;
    }

    const lens = new T.BufferGeometry();
    lens.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    lens.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    return lens;
  });
}

/** The turn signals of one side: a skin over the lenses, and a glow at the front and the rear. */
class SideSignal {
  constructor(parent, lens) {
    this.glow = glowMaterial('255,125,35');
    this.sprites = this.addSprites(parent, lens);
    this.material = new T.MeshStandardMaterial({
      color: '#d9782e',
      emissive: '#ff5206',
      emissiveIntensity: 0,
      roughness: 0.5,
    });
    this.skin = new T.Mesh(lens, this.material);
    this.skin.userData.shared = true;
    this.skin.visible = false;
  }

  addSprites(parent, lens) {
    lens.computeBoundingBox();
    const { max, min } = lens.boundingBox;
    return [
      [min.z, -1],
      [max.z, 1],
    ].map(([end, facing]) => {
      const points = pointsWhere(lens, ([, , z]) => Math.abs(z - end) < 0.1);
      const sprite = new T.Sprite(this.glow);
      sprite.position.set(middleOf(points, 0), middleOf(points, 1), end + facing * 0.05);
      sprite.scale.setScalar(0.34);
      sprite.visible = false;
      parent.add(sprite);
      return sprite;
    });
  }

  /** From 0 to 1. */
  shine(brightness) {
    const isOn = brightness > 0;
    this.skin.visible = isOn;
    this.material.emissiveIntensity = brightness * 2.2;
    this.glow.opacity = brightness * 0.55;
    for (const sprite of this.sprites) {
      sprite.visible = isOn;
    }
  }
}

/** Both sides. "lenses" come from findLenses. */
class CarSignals {
  constructor(parent, lenses) {
    this.relay = new SignalRelay();
    this.sides = lenses.map((lens) => lens && new SideSignal(parent, lens));
    for (const side of this.sides) {
      if (side) {
        parent.add(side.skin);
      }
    }
  }

  get brightness() {
    return Math.max(...this.relay.brightness);
  }

  /** "side" is -1, 0 or 1. Returns whether the relay has just clicked. */
  step(dt, side) {
    const hasClicked = this.relay.step(dt, side);
    this.sides.forEach((signal, i) => signal?.shine(this.relay.brightness[i]));
    return hasClicked;
  }
}

export { CarSignals, addLampGlow, findLenses };
