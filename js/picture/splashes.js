// Water thrown up by wheels going through a puddle: drops that fly and fall, and a little mist that
// hangs behind them.

import { Particles } from './particles.js';
import { shaderValues } from './shader-values.js';

const T = THREE;
const MOST = 900;
const RINGS = 4; // how many wheels can ripple the water at once, see shader-code.js
const DROP = { drag: 0.6, fall: 9.8, life: 1.4 };
const MIST = { drag: 2.6, fall: 5.5, life: 0.6 };

// vLook.y is 1 for mist, which is soft, and 0 for a drop, which has a small shine.
const DROP_OR_MIST = `
  uniform vec3 tint;
  varying vec2 vLook;
  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float r = length(q), f = vLook.y > .5
        ? (1. - smoothstep(0., 1., r)) * (1. - smoothstep(0., 1., r)) : 1.
        - smoothstep(.55, 1., r);
    float shine = vLook.y > .5 ? 0. : .5
        * (1. - smoothstep(0., .5, length(q - vec2(-.25, -.3))));
    gl_FragColor = vec4(tint * (1. + shine), f * vLook.x);
  #include <colorspace_fragment>
  }
`;

class Splashes {
  constructor(town, city) {
    this.city = city;
    this.drops = [];
    this.rings = shaderValues.uStir.value;
    this.nextRing = 0;
    for (const ring of this.rings) {
      ring.set(0, 0, -99, 0);
    }

    this.particles = new Particles({
      most: MOST,
      sizes: [1.5, 200],
      fragmentShader: DROP_OR_MIST,
      tint: new T.Color(town.sky.haze)
        .lerp(new T.Color('#a89a80'), 0.25)
        .multiplyScalar(town.isDark ? 0.6 : 1.05),
    });
    this.points = this.particles.points;
  }

  /**
   * One wheel at { x, z, vx, vz } on the ground, which may stand in water. "keep" is an object that
   * stays the same for this wheel. Returns how hard it hit the water when it has just gone in.
   */
  wheel(dt, place, keep, clock) {
    const { vx, vz, x, z } = place;
    const speed = Math.hypot(vx, vz);
    const isInWater = speed > 0.3 && this.city.puddle(x, z);
    const hasGoneIn = isInWater && !keep.isInWater;
    keep.isInWater = isInWater;
    if (!isInWater) {
      return 0;
    }

    if (hasGoneIn) {
      const strength = Math.min(1, 0.25 + speed * 0.12);
      this.rings[this.nextRing % RINGS].set(x, z, clock, strength);
      this.nextRing++;
    }

    const power = Math.min(1, speed / 9);
    const drops = dt * (60 + 1300 * power) + (hasGoneIn ? 30 + 170 * power : 0);
    for (keep.due = (keep.due || 0) + drops; keep.due > 1; keep.due--) {
      this.addDrop(place, speed, power);
    }

    return hasGoneIn ? speed : 0;
  }

  /** A drop flies out to one side of the wheel, and a little along with it. */
  addDrop({ vx, vz, x, z }, speed, power) {
    if (this.drops.length >= MOST) {
      this.drops.shift();
    }

    const aheadX = vx / speed;
    const aheadZ = vz / speed;
    const isMist = Math.random() < 0.3 * power;
    const side = Math.random() < 0.5 ? -1 : 1;
    const flatness = Math.random();
    const out = (0.4 + flatness * 1.9) * (0.35 + power);
    const along = speed * (0.1 + Math.random() * 0.45);
    this.drops.push({
      x: x - aheadZ * side * 0.07 + (Math.random() - 0.5) * 0.1,
      y: this.city.smooth(x, z) - 0.03,
      z: z + aheadX * side * 0.07 + (Math.random() - 0.5) * 0.1,
      vx: aheadX * along - aheadZ * side * out,
      vy: (0.6 + (1 - flatness * 0.6) * Math.random() * 2.6) * (0.35 + power),
      vz: aheadZ * along + aheadX * side * out,
      time: 0,
      isMist,
      size: isMist ? 0.06 + Math.random() * 0.1 : 0.009 + Math.random() ** 3 * 0.026,
      thick: isMist ? 0.34 : 0.6 + Math.random() * 0.35,
    });
  }

  update(dt, renderer) {
    this.drops = this.drops.filter((drop) => this.fly(drop, dt));
    this.drops.forEach((drop, i) => {
      const { isMist, size, thick, time } = drop;
      this.particles.set(
        i,
        drop,
        size * (isMist ? 1 + time * 3 : 1),
        thick * (isMist ? Math.max(0, 1 - time / MIST.life) : 1),
        isMist ? 1 : 0,
      );
    });
    this.particles.show(this.drops.length, renderer);
  }

  /** Returns whether it is still in the air. */
  fly(drop, dt) {
    const { drag, fall, life } = drop.isMist ? MIST : DROP;
    const kept = Math.exp(-dt * drag);
    drop.time += dt;
    drop.vx *= kept;
    drop.vz *= kept;
    drop.vy = drop.vy * kept - fall * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.z += drop.vz * dt;
    return drop.time <= life && (drop.vy >= 0 || drop.y >= this.city.smooth(drop.x, drop.z));
  }

  dispose() {
    this.particles.dispose();
  }
}

export { Splashes };
