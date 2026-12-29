// What the people at a rally hold: signs on sticks, flags, a banner between two poles and a tin
// megaphone. If somebody falls, it goes down with them and comes up again when they do. How they
// hold it is in rally-poses.js, where they stand and what they shout in rally.js.
//
// A pole has its origin where the right hand is and points along y.

import { clamp } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';
import { withSurface } from '../picture/surfaces.js';

const T = THREE;
const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
const mix = (from, to, part) => from.map((value, i) => value + (to[i] - value) * part);
const distance = (from, to) => Math.hypot(...to.map((value, i) => value - from[i]));

const FONT = '"Arial Narrow", Arial, "Liberation Sans", sans-serif';
const CARDBOARD = ['#e2d8bf', '#d9ceb2', '#e6dfcb'];

// ---------- painted by hand

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function painted(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, roughness: 0.92, side: T.DoubleSide });
}

/** A piece of cardboard, painted with a wide brush: no two letters stand quite alike. */
function paintSign(text) {
  const width = 384;
  const height = 256;
  const pen = makeCanvas(width, height);
  const seed = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
  const chance = (i) => {
    const number = Math.sin(seed + i * 12.99) * 43758.5;
    return number - Math.floor(number);
  };

  pen.fillStyle = CARDBOARD[seed % 3];
  pen.fillRect(0, 0, width, height);
  for (let i = 0; i < 26; i++) {
    pen.fillStyle = `rgba(110,85,50,${0.03 + chance(i) * 0.05})`;
    pen.fillRect(
      chance(i + 40) * width,
      chance(i + 80) * height,
      20 + chance(i + 9) * 120,
      2 + chance(i + 3) * 26,
    );
  }

  const lines = text.split('\n');
  const size = Math.min(lines.length > 1 ? 100 : 140, ...lines.map((line) => 560 / line.length));
  pen.font = `800 ${size}px ${FONT}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  pen.fillStyle = seed % 2 ? '#96221b' : '#26211c';
  lines.forEach((line, row) => {
    const letters = [...line];
    const widths = letters.map((letter) => pen.measureText(letter).width + 3);
    const total = widths.reduce((sum, value) => sum + value, 0);
    const squeeze = Math.min(1.12, 340 / total);
    const y = height / 2 + (row - (lines.length - 1) / 2) * size * 1.02;
    let x = width / 2 - (total * squeeze) / 2;
    letters.forEach((letter, i) => {
      pen.save();
      pen.translate(x + (widths[i] * squeeze) / 2, y + (chance(i * 3 + row) - 0.5) * 9);
      pen.rotate((chance(i * 5 + row + 1) - 0.5) * 0.1);
      pen.scale(squeeze, 1);
      pen.fillText(letter, -widths[i] / 2, 0);
      pen.restore();
      x += widths[i] * squeeze;
    });
  });
  return painted(pen.canvas);
}

function paintBanner(text) {
  const width = 1536;
  const height = 256;
  const pen = makeCanvas(width, height);
  pen.fillStyle = '#9b2a22';
  pen.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i++) {
    pen.fillStyle = `rgba(${i % 2 ? '40,8,6' : '230,120,90'},.045)`;
    pen.fillRect((i * 397) % width, 0, 14 + ((i * 53) % 70), height);
  }

  pen.font = `800 138px ${FONT}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#eadfc4';
  pen.save();
  pen.translate(width / 2, 136);
  pen.scale(Math.min(1, 1420 / pen.measureText(text).width), 1);
  pen.fillText(text, 0, 0);
  pen.restore();
  return painted(pen.canvas);
}

// ---------- shapes

function poleParts(length, radius) {
  const pole = new T.CylinderGeometry(radius, radius * 1.15, length, 8);
  return new Shapes().madeOf('wood').add(pole, '#8d6c45', at(0, length / 2 - 0.24, 0));
}

/** A sign on a stick, painted on both sides. */
function makeSign(text, material) {
  const group = new T.Group();
  const parts = poleParts(1.75, 0.014)
    .madeOf('wood')
    .box(0, 1.555, 0.013, 0.78, 0.03, 0.01, '#7a5c3a')
    .box(0, 1.065, 0.013, 0.78, 0.03, 0.01, '#7a5c3a')
    .madeOf('paper')
    .box(0, 1.31, 0.025, 0.818, 0.548, 0.011, '#cbbd9c')
    .madeOf();
  const stick = new T.Mesh(parts.geometry(), material);
  const paint = paintSign(text);
  paint.side = T.FrontSide;
  stick.castShadow = true;
  group.add(stick);
  for (const isFront of [true, false]) {
    const side = new T.Mesh(new T.PlaneGeometry(0.82, 0.55), paint);
    side.position.set(0, 1.31, isFront ? 0.031 : 0.019);
    side.rotation.y = isFront ? 0 : Math.PI;
    side.castShadow = isFront;
    group.add(side);
  }

  return group;
}

function megaphoneShape() {
  const horn = new T.CylinderGeometry(0.018, 0.085, 0.32, 18, 1, true);
  const rim = new T.TorusGeometry(0.085, 0.005, 6, 22).rotateX(Math.PI / 2);
  const mouthpiece = new T.CylinderGeometry(0.026, 0.018, 0.03, 14, 1, true);
  return new Shapes()
    .madeOf('metal')
    .add(horn.translate(0, -0.16, 0).rotateX(Math.PI), '#8f8a7c', at(0, -0.06, 0))
    .add(rim, '#6f6a5e', at(0, 0.26, 0))
    .add(mouthpiece, '#6f6a5e', at(0, -0.07, 0))
    .madeOf()
    .geometry();
}

/** Cloth that is worked out anew in every frame it is seen. */
class Sail {
  constructor(columns, rows, material) {
    this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1, columns, rows), material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** "placeOf(u, v)" gives the place of each point; u and v go from 0 to 1. */
  fit(placeOf) {
    const { geometry } = this.mesh;
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      position.setXYZ(i, ...placeOf(uv.getX(i), uv.getY(i)));
    }

    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
}

// ---------- the things of one rally

const FLAG = { height: 0.78, length: 1.12, top: 2.24 }; // metres
const BANNER = { width: 3.5, bottom: 0.7, top: 1.33 }; // metres, along its poles

class RallyThings {
  constructor(root, ground, material) {
    this.root = root;
    this.ground = ground;
    this.material = material;
    this.things = new Map(); // by person
    this.banner = null;
    this.time = 0; // seconds
    this.flagMaterial = new T.MeshStandardMaterial({
      color: '#9c1f1a',
      roughness: 0.85,
      side: T.DoubleSide,
    });
    this.megaphoneMaterial = withSurface(
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.45,
        metalness: 0.5,
        side: T.DoubleSide,
      }),
      'plain',
    );
  }

  make({ kind, text }) {
    if (kind === 'sign') {
      return makeSign(text, this.material);
    }

    return kind === 'horn'
      ? new T.Mesh(megaphoneShape(), this.megaphoneMaterial)
      : new T.Mesh(poleParts(kind === 'flag' ? 2.55 : 1.62, 0.016).geometry(), this.material);
  }

  add(person) {
    const mesh = this.make(person.holds);
    mesh.castShadow = true;
    this.root.add(mesh);
    const thing = {
      mesh,
      cloth: null, // of a flag
      held: null, // how it was held last: { place, direction, face }
      down: 0, // 0: up in the air, 1: on the ground
      place: null, // where it is now
      direction: null,
    };
    if (person.holds.kind === 'flag') {
      thing.cloth = new Sail(14, 8, this.flagMaterial);
      this.root.add(thing.cloth.mesh);
    }

    this.things.set(person, thing);
    return thing;
  }

  /** "pose" is how the person stands, "lift" how far the figure is moved up. */
  update(person, pose, lift, dt, isSeen) {
    const thing = this.things.get(person) || this.add(person);
    if (pose.held) {
      const [x, y, z] = pose.held.place;
      thing.held = { ...pose.held, place: [x, y + lift, z], face: person.face };
    }

    const isVisible = isSeen && !!thing.held;
    thing.mesh.visible = isVisible;
    if (thing.cloth) {
      thing.cloth.mesh.visible = isVisible;
    }

    if (!thing.held) {
      return;
    }

    thing.down = clamp(thing.down + (person.doll ? dt / 0.6 : -dt / 0.7), 0, 1);
    const { down } = thing;
    const fallen = person.doll ? down * down : down * down * (3 - 2 * down);
    this.place(thing, person, fallen);
    if (thing.cloth && isVisible) {
      this.wave(thing, person, fallen);
    }
  }

  /** "fallen" is 0 in the hand and 1 when it lies on the ground beside them. */
  place(thing, person, fallen) {
    const { mesh } = thing;
    const sin = Math.sin(thing.held.face);
    const cos = Math.cos(thing.held.face);
    let { direction, place } = thing.held;
    let front = [sin, 0, -cos];
    if (thing.down > 0) {
      const x = person.x + sin * 0.35 - cos * 0.3;
      const z = person.z - cos * 0.35 - sin * 0.3;
      const flat = [cos * 0.92 + sin * 0.2, 0.03, sin * 0.92 - cos * 0.2];
      place = mix(place, [x, this.ground(x, z) + 0.05, z], fallen);
      direction = mix(direction, flat, fallen);
      front = mix(front, [0, 1, 0], fallen);
    }

    const up = new T.Vector3(...direction).normalize();
    const back = new T.Vector3(...front);
    const right = new T.Vector3().crossVectors(up, back).normalize();
    back.crossVectors(right, up);
    mesh.position.set(...place);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, back));
    thing.place = place;
    thing.direction = up.toArray();
  }

  /** A flag in the wind. */
  wave({ cloth, direction, place }, person, fallen) {
    const { time } = this;
    const wind = 0.75 + 0.25 * Math.sin(time * 0.7 + person.x);
    cloth.fit((u, v) => {
      const alongPole = FLAG.top - FLAG.height * (1 - v);
      const slow = Math.sin(u * 6.5 - time * 5.2 + v * 1.3) * 0.075;
      const quick = Math.sin(u * 11 - time * 7.4) * 0.025;
      const ripple = (slow + quick) * u * (1 - fallen * 0.8);
      const out = FLAG.length * u * (1 - 0.16 * u * (1.4 - wind));
      const sag = u * u * (0.42 - 0.2 * wind) * (1 - fallen);
      const x = place[0] + direction[0] * alongPole + out * 0.94 + ripple * 0.3;
      const y = place[1] + direction[1] * alongPole - sag - u * 0.04;
      const z = place[2] + direction[2] * alongPole + out * 0.3 + ripple;
      const lowest = this.ground(x, z) + 0.03 + Math.abs(ripple);
      return [x, fallen ? Math.max(y, lowest) : y, z];
    });
  }

  /** After all people: the banner hangs between its two poles, wherever they are. */
  stretchBanner(people) {
    const carriers = people.filter((person) => person.holds.kind === 'banner');
    const [left, right] = [0, 1].map((side) =>
      this.things.get(carriers.find((person) => person.holds.side === side)),
    );
    if (!left?.place || !right?.place) {
      if (this.banner) {
        this.banner.mesh.visible = false;
      }

      return;
    }

    if (!this.banner) {
      const { text } = carriers.find((person) => person.holds.text).holds;
      this.banner = new Sail(36, 6, paintBanner(text));
      this.root.add(this.banner.mesh);
    }

    this.banner.mesh.visible = left.mesh.visible || right.mesh.visible;
    if (this.banner.mesh.visible) {
      this.hang(left, right);
    }
  }

  hang(left, right) {
    const { time } = this;
    const { bottom, top, width } = BANNER;
    const onPole = ({ direction, place }, height) =>
      place.map((value, i) => value + direction[i] * height);
    /** If the poles are too far apart it is torn off the right one. */
    const corner = (from, height) => {
      const to = onPole(right, height);
      const apart = distance(from, to);
      return apart > width ? mix(from, to, width / apart) : to;
    };

    const leftBottom = onPole(left, bottom);
    const leftTop = onPole(left, top);
    const rightBottom = corner(leftBottom, bottom);
    const rightTop = corner(leftTop, top);
    const apart = distance(leftTop, rightTop);
    const slack = Math.sqrt(Math.max(0, width * width - apart * apart)) * 0.3;
    const outX = -(rightTop[2] - leftTop[2]) / (apart || 1);
    const outZ = (rightTop[0] - leftTop[0]) / (apart || 1);
    this.banner.fit((u, v) => {
      const [x0, y0, z0] = mix(mix(leftBottom, rightBottom, u), mix(leftTop, rightTop, u), v);
      const belly = Math.sin(u * Math.PI);
      const blown =
        belly *
        (0.05 * Math.sin(time * 1.7 + u * 5) +
          0.03 * Math.sin(time * 3.1 + u * 11 + v * 2) +
          0.05 * Math.sin(time * 0.6));
      const folds = 0.02 * Math.sin(u * 25) * (1 - v) * belly;
      const x = x0 + outX * blown;
      const z = z0 + outZ * blown;
      return [x, Math.max(this.ground(x, z) + 0.03, y0 - belly * slack - folds), z];
    });
  }
}

export { RallyThings };
