// What lamps do at night and in the rain: a shine around each, real light from the four nearest,
// and their reflections on wet stones.

import { clamp } from '../numbers.js';
import { shaderValues } from '../picture/shader-values.js';
import { spotTexture } from './drawn-textures.js';

const T = THREE;
const POINT_LIGHTS = 4;
const BRIGHTNESS = 13;
const REFLECTIONS = 6; // of lamps; the shader has one more for the traffic light
const SIGNAL_REACH = 40; // metres; how far off a traffic light still shines on the stones

/** "lights" are { p, n, shop }: the place, the way out of the wall, and if it is a shop window. */
class Lamplight {
  constructor(root, lights, { isDark, isWet }) {
    this.lights = lights;
    this.isDark = isDark;
    this.isWet = isWet;
    this.pointLights = [];
    if (isDark) {
      this.addShine(root);
      for (let i = 0; i < POINT_LIGHTS; i++) {
        this.pointLights.push(new T.PointLight('#ffb866', BRIGHTNESS, 17, 1.6));
      }

      root.add(...this.pointLights);
    }
  }

  addShine(root) {
    const map = spotTexture(128, [
      [0, '#ffffffff'],
      [0.35, '#ffffff66'],
      [1, '#ffffff00'],
    ]);
    for (const { p, shop } of this.lights) {
      if (shop) {
        continue;
      }

      const shine = new T.Sprite(
        new T.SpriteMaterial({
          map,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          fog: true,
          color: '#ffb45a',
          opacity: 0.75,
        }),
      );
      shine.position.set(...p);
      shine.scale.setScalar(1.7);
      root.add(shine);
    }
  }

  update(player) {
    if (!this.pointLights.length) {
      return;
    }

    const nearest = this.lights
      .map((light) => ({
        light,
        distance: Math.hypot(light.p[0] - player.x, light.p[2] - player.z),
      }))
      .sort((a, b) => a.distance - b.distance);
    if (this.isWet) {
      shaderValues.uLamps.value.slice(0, REFLECTIONS).forEach((value, i) => {
        if (nearest[i]) {
          const { distance, light } = nearest[i];
          value.set(...light.p, clamp((46 - distance) / 12, 0, 1));
        } else {
          value.set(0, 0, 0, 0);
        }
      });
    }

    this.pointLights.forEach((pointLight, i) => {
      const { distance, light } = nearest[i];
      pointLight.position.set(...light.p);
      pointLight.position.x += light.n[0] * 0.4;
      pointLight.position.z += light.n[2] * 0.4;
      pointLight.intensity = BRIGHTNESS * clamp((34 - distance) / 10, 0, 1); // no sudden change
    });
  }

  /** The nearest traffic light in front of the camera on the wet stones. */
  reflectSignal(lit, player, camera) {
    if (!this.isWet) {
      return;
    }

    const value = shaderValues.uLamps.value[REFLECTIONS];
    const place = new T.Vector3();
    let nearest = SIGNAL_REACH;
    value.w = 0;
    for (const { beam, facing, glass } of lit) {
      glass.getWorldPosition(place);
      const distance = Math.hypot(place.x - player.x, place.z - player.z);
      const isInFront = (camera.x - place.x) * facing[0] + (camera.z - place.z) * facing[1] > 0;
      if (distance < nearest && isInFront) {
        const strength = Math.min(1, (SIGNAL_REACH - distance) / 12);
        nearest = distance;
        value.set(place.x, place.y, place.z, (this.isDark ? 0.8 : 0.3) * strength);
        shaderValues.uTint.value[REFLECTIONS].setRGB(...beam);
      }
    }
  }
}

export { Lamplight };
