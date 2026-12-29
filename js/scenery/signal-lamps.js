// The traffic lights, on a pole or hanging over the street, with the shine in the air around them.
// When they change is decided in js/traffic and js/game.

import { Shapes } from '../picture/shapes.js';
import { spotTexture } from './drawn-textures.js';

const T = THREE;
const LIGHTS = {
  red: { on: '#ff3b28', off: '#3a100c', beam: [1, 0.16, 0.08] },
  amber: { on: '#ffb52e', off: '#3a2a0c', beam: [1, 0.6, 0.16] },
  green: { on: '#3dffa0', off: '#0c3320', beam: [0.14, 0.9, 0.5] },
};
const BOX_HEIGHT = 2.75; // metres; the middle of the box with the three lamps

let glow = null;

function glowTexture() {
  glow ??= spotTexture(64, [
    [0, '#ffffffcc'],
    [0.25, '#ffffff55'],
    [0.6, '#ffffff14'],
    [1, '#ffffff00'],
  ]);
  return glow;
}

class SignalLamps {
  /** "glowStrength" is how much shine there is in the air, from 0 to 1. */
  constructor(city, { glowStrength, isDark, material }) {
    this.city = city;
    this.isDark = isDark;
    this.glowStrength = glowStrength;
    this.material = material;
    this.lamps = { red: [], amber: [], green: [] };
    this.showing = 'red';
    this.groups = city.def.signals.map((signal) => this.makeSignal(signal));
  }

  makeSignal({ hang, x, z }) {
    const shapes = new Shapes();
    if (hang) {
      shapes.box(0, 3.24, 0, 11, 0.02, 0.02, '#2a2826'); // the wire
    } else {
      shapes.disc(0, 1.3, 0, 0.055, 2.6, '#6a675f', 'y', 10);
    }

    shapes.box(0, BOX_HEIGHT, 0, 0.3, 0.88, 0.24, '#33403a');
    const group = new T.Group().add(new T.Mesh(shapes.geometry(), this.material));
    Object.keys(LIGHTS).forEach((color, i) => {
      const lamp = this.makeLamp(color);
      lamp.position.set(0, 3.03 - i * 0.28, 0.125);
      group.add(lamp);
      this.lamps[color].push(lamp);
    });
    group.position.set(x, this.city.ground(x, z) + (hang ? hang - BOX_HEIGHT : 0), z);
    group.rotation.y = hang ? 0 : -0.12;
    return group;
  }

  makeLamp(color) {
    const lamp = new T.Mesh(
      new T.CircleGeometry(0.105, 18),
      new T.MeshBasicMaterial({ color: '#111' }),
    );
    const shine = new T.Sprite(
      new T.SpriteMaterial({
        map: glowTexture(),
        color: LIGHTS[color].on,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: this.glowStrength,
      }),
    );
    shine.position.set(0, 0, 0.06);
    shine.scale.setScalar(this.isDark ? 0.95 : 0.6);
    lamp.add(shine);
    return lamp;
  }

  /** "showing" is red, amber or green. */
  show(showing) {
    this.showing = showing;
    for (const [color, { off, on }] of Object.entries(LIGHTS)) {
      const isOn = color === showing;
      for (const lamp of this.lamps[color]) {
        lamp.material.color.set(isOn ? on : off).multiplyScalar(isOn ? 1.5 : 1);
        lamp.children[0].visible = isOn;
      }
    }
  }

  /** The lamps that are lit, and the color of their light as red, green, blue. */
  get lit() {
    return { lamps: this.lamps[this.showing], beam: LIGHTS[this.showing].beam };
  }
}

export { SignalLamps };
