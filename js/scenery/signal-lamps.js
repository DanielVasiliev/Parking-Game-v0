// The traffic lights: posts with a head for each street. A head is three metal boxes with deep
// visors, the red lamp larger than the other two, and the shine in the air around them. When they
// change is decided in js/traffic/traffic.js.

import { clamp, dice } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';
import { canvasTexture, spotTexture } from './drawn-textures.js';

const T = THREE;
const HOUSING_PAINT = '#c48c1c';
const POST_PAINT = '#6a675f';
const DARK_IRON = '#2a2826';
// All in metres.
const GAP = 0.012; // between two boxes
const BOX_DEPTH = 0.2;
const ROUNDING = 0.045; // of the corners of a box
const EDGE = 0.018; // how far its edges are rounded
const POST_TOP = 2.35; // the housing begins here
const REACH = 0.31; // from the post to the middle of a head, so that two have room side by side

// From top to bottom. "box" is the side of the box and "radius" that of the glass, in metres; the
// glass is brightest where the bulb is. "beam" is the light on wet stones, as red, green, blue.
const LAMPS = [
  {
    name: 'red',
    box: 0.38,
    radius: 0.15,
    glass: { bulb: '#fff3a0', near: '#ff6a26', rim: '#e0160c', off: '#4a120d' },
    glow: '#ff3b28',
    beam: [1, 0.16, 0.08],
  },
  {
    name: 'yellow',
    box: 0.3,
    radius: 0.105,
    glass: { bulb: '#fffbd8', near: '#ffd23c', rim: '#e89a0c', off: '#4d360f' },
    glow: '#ffb52e',
    beam: [1, 0.6, 0.16],
  },
  {
    name: 'green',
    box: 0.3,
    radius: 0.105,
    glass: { bulb: '#e4fff8', near: '#4fe6dc', rim: '#0fa7ab', off: '#0d3a3c' },
    glow: '#2fdcd0',
    beam: [0.1, 0.85, 0.72],
  },
];
const HEIGHT = LAMPS.reduce((sum, { box }) => sum + box, 0) + GAP * 2;

// Which lamps burn for what is shown: as in Italy at that time, yellow comes on beside green.
const BURNING = { red: ['red'], yellow: ['yellow', 'green'], green: ['green'] };

// ---------- the glass

let pictures = null;

/** Pressed glass, full of fine ridges that cross each other. */
function drawGlass({ bulb, near, off, rim }, isLit) {
  const size = 128;
  const chance = dice(1970);
  return canvasTexture(size, (context) => {
    const light = context.createRadialGradient(62, 70, 2, 64, 64, 66);
    if (isLit) {
      light.addColorStop(0, bulb);
      light.addColorStop(0.16, bulb);
      light.addColorStop(0.42, near);
      light.addColorStop(1, rim);
    } else {
      light.addColorStop(0, off);
      light.addColorStop(1, off);
    }

    context.fillStyle = light;
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 120; i++) {
      const angle = (i % 2 ? 0.7 : -0.6) + (chance() - 0.5) * 0.7;
      const x = chance() * size;
      const y = chance() * size;
      const alongX = Math.cos(angle) * 50;
      const alongY = Math.sin(angle) * 50;
      context.strokeStyle = i % 3 ? `${isLit ? near : rim}66` : isLit ? `${bulb}88` : '#ffffff22';
      context.lineWidth = 0.8 + chance();
      context.beginPath();
      context.moveTo(x - alongX, y - alongY);
      context.lineTo(x + alongX, y + alongY);
      context.stroke();
    }
  });
}

function makePictures() {
  const glow = spotTexture(64, [
    [0, '#ffffffcc'],
    [0.25, '#ffffff55'],
    [0.6, '#ffffff14'],
    [1, '#ffffff00'],
  ]);
  const glass = {};
  for (const lamp of LAMPS) {
    glass[lamp.name] = { on: drawGlass(lamp.glass, true), off: drawGlass(lamp.glass, false) };
  }

  return { glow, glass };
}

// ---------- the visor

/**
 * A visor round a lamp: a tube that is deepest at the top and slants back to nothing below. Its
 * inside looks inwards and has colors that fade towards the edge, for the light that falls on it.
 */
function visorShape(radius, isInside) {
  const parts = 20;
  const depth = radius * 2.1;
  const positions = [];
  const normals = [];
  const colors = [];
  const triangles = [];
  for (let i = 0; i <= parts; i++) {
    const angle = (i / parts - 0.5) * 2 * 2.25; // from the top, to both sides
    const x = Math.sin(angle);
    const y = Math.cos(angle);
    const reach = depth * (0.06 + 0.94 * ((y + 0.63) / 1.63) ** 0.6);
    const way = isInside ? -1 : 1;
    positions.push(x * radius, y * radius, 0, x * radius, y * radius, reach);
    normals.push(x * way, y * way, 0, x * way, y * way, 0);
    colors.push(1, 1, 1, 0.45, 0.45, 0.45);
    if (i < parts) {
      const at = i * 2;
      const corners = [at, at + 1, at + 3, at, at + 3, at + 2];
      triangles.push(...(isInside ? corners.reverse() : corners));
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  shape.setIndex(triangles);
  return shape;
}

// ---------- the housing

/** One of the three boxes: pressed metal with round corners and edges. It looks along z. */
function boxShape(side) {
  const half = side / 2 - ROUNDING;
  const outline = new T.Shape();
  [
    [half, half, 0],
    [-half, half, 1],
    [-half, -half, 2],
    [half, -half, 3],
  ].forEach(([x, y, quarter]) => {
    const start = (quarter * Math.PI) / 2;
    outline.absarc(x, y, ROUNDING - EDGE, start, start + Math.PI / 2, false);
  });
  return new T.ExtrudeGeometry(outline, {
    depth: BOX_DEPTH - EDGE * 2,
    bevelThickness: EDGE,
    bevelSize: EDGE,
    bevelSegments: 2,
    curveSegments: 4,
  }).translate(0, 0, EDGE - BOX_DEPTH / 2);
}

class SignalLamps {
  /** "glowStrength" is how much shine there is in the air, from 0 to 1. */
  constructor(city, { glowStrength, isDark, material }) {
    this.city = city;
    this.isDark = isDark;
    this.glowStrength = glowStrength;
    this.material = material;
    this.lamps = [];
    this.shown = '';
    pictures ??= makePictures();
    this.groups = city.def.signals.map((signal) => this.makeSignal(signal));
  }

  /** A post with its heads. */
  makeSignal({ crossing = 0, heads, x, z }) {
    const shapes = new Shapes().madeOf('metal');
    const top = POST_TOP + HEIGHT * 0.8;
    shapes.disc(0, top / 2, 0, 0.05, top, POST_PAINT, 'y', 14);
    shapes.disc(0, 0.03, 0, 0.11, 0.06, POST_PAINT, 'y', 14);
    const group = new T.Group().add(new T.Mesh(shapes.geometry(), this.material));
    group.position.set(x, this.city.ground(x, z), z);
    heads.forEach((head) => group.add(this.makeHead({ ...head, crossing })));
    return group;
  }

  /** Three boxes one on the other, held to the post by two arms. */
  makeHead(head) {
    const { facing } = head;
    const shapes = new Shapes();
    const length = Math.hypot(...facing);
    const group = new T.Group();
    group.position.set((facing[0] / length) * REACH, 0, (facing[1] / length) * REACH);
    group.rotation.y = Math.atan2(facing[0], facing[1]);
    let top = POST_TOP + HEIGHT;
    for (const kind of LAMPS) {
      const { box, radius } = kind;
      const middle = top - box / 2;
      const place = new T.Matrix4().makeTranslation(0, middle, 0);
      const front = new T.Matrix4().makeTranslation(0, middle, BOX_DEPTH / 2);
      shapes.madeOf('none').add(boxShape(box), HOUSING_PAINT, place);
      shapes.add(visorShape(radius * 1.12, false), HOUSING_PAINT, front);
      shapes.madeOf('metal').disc(0, middle, BOX_DEPTH / 2, radius * 1.1, 0.024, DARK_IRON);
      group.add(this.makeLamp(kind, middle, head));
      top -= box + GAP;
    }

    for (const up of [POST_TOP + 0.04, POST_TOP + HEIGHT * 0.66]) {
      shapes.box(0, up, -REACH / 2, 0.05, 0.02, REACH, DARK_IRON);
    }

    group.add(new T.Mesh(shapes.geometry(), this.material));
    return group;
  }

  /** One lamp: the glass, with the inside of the visor and the shine in the air as its parts. */
  makeLamp({ beam, glow, name, radius }, up, { crossing, facing, isCross }) {
    const glass = new T.Mesh(
      new T.CircleGeometry(radius, 24),
      new T.MeshBasicMaterial({ map: pictures.glass[name].off }),
    );
    const visor = new T.Mesh(
      visorShape(radius * 1.1, true),
      new T.MeshBasicMaterial({ vertexColors: true }),
    );
    const shine = new T.Sprite(
      new T.SpriteMaterial({
        map: pictures.glow,
        color: glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: this.glowStrength,
      }),
    );
    glass.position.set(0, up, BOX_DEPTH / 2 + 0.014);
    shine.position.set(0, 0, 0.06);
    shine.scale.setScalar((this.isDark ? 9 : 5.7) * radius);
    glass.add(visor, shine);
    this.lamps.push({
      beam,
      crossing,
      facing,
      glass,
      glow,
      isCross,
      isLit: false,
      name,
      shine,
      visor,
    });
    return glass;
  }

  /**
   * For each crossing, the one at the start first, what the player's or side street sees ("own") and
   * what the main street sees ("cross"): "red", "green", or "yellow", which is yellow beside green.
   * A crossing that is not in the list has no lights: its posts are hidden.
   */
  show(lights) {
    const shown = lights.map(({ own, cross }) => `${own} ${cross}`).join();
    if (shown === this.shown) {
      return;
    }

    this.shown = shown;
    this.city.def.signals.forEach(({ crossing = 0 }, i) => {
      for (const part of this.groups[i].children) {
        part.visible = crossing < lights.length;
      }
    });
    for (const lamp of this.lamps) {
      const { crossing, glass, glow, isCross, name, shine, visor } = lamp;
      const light = lights[crossing]?.[isCross ? 'cross' : 'own'];
      lamp.isLit = !!light && BURNING[light].includes(name);
      glass.material.map = pictures.glass[name][lamp.isLit ? 'on' : 'off'];
      glass.material.color.setScalar(lamp.isLit ? 1.4 : this.isDark ? 0.3 : 1);
      visor.material.color.set(lamp.isLit ? glow : '#4a3a1c');
      visor.material.color.multiplyScalar(lamp.isLit ? 0.75 : this.isDark ? 0.15 : 1);
      shine.visible = lamp.isLit;
    }
  }

  /** The shine is only there for who looks into the lamp: from behind, the housing hides it. */
  look(camera) {
    for (const { facing, glass, isLit, shine } of this.lamps) {
      if (isLit) {
        const { x, z } = glass.parent.parent.position; // the post
        const inFront = (camera.x - x) * facing[0] + (camera.z - z) * facing[1];
        const far = Math.hypot(camera.x - x, camera.z - z) || 1;
        shine.material.opacity = this.glowStrength * clamp((inFront / far) * 2.5, 0, 1);
      }
    }
  }

  /** The lamps that burn: { glass, facing, beam }, with the color of their light. */
  get lit() {
    return this.lamps.filter((lamp) => lamp.isLit);
  }
}

export { SignalLamps };
