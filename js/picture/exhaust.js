// Exhaust smoke: soft puffs from every running car nearby. Barely there on a dry day, white and
// lingering in damp or cold air.

import { Particles } from './particles.js';

const T = THREE;
const MOST = 420;
const VIEW = 40; // metres
// How thick a puff is, how long it lasts, how far it spreads and how white it is.
const AIR = {
  clear: { thick: 0.34, life: 1.1, grow: 0.45, white: 0.35 },
  fog: { thick: 0.42, life: 2.3, grow: 0.8, white: 0.75 },
  rain: { thick: 0.42, life: 1.8, grow: 0.7, white: 0.6 },
  snow: { thick: 0.5, life: 2.8, grow: 0.95, white: 0.45 },
};
const WIND = { x: 0.22, z: 0.1 }; // metres per second
const RISE = 0.22;

// A puff with a slightly uneven edge. vLook.y turns it, so that no two look the same.
const PUFF = `
  uniform vec3 tint;
  varying vec2 vLook;
  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float a = atan(q.y, q.x) + vLook.y,
        r = length(q) * (1. + .13 * sin(a * 3. + vLook.y * 5.)
        + .08 * sin(a * 5. - vLook.y * 3.));
    float f = 1. - smoothstep(0., 1., r);
    gl_FragColor = vec4(tint, f * f * vLook.x);
  #include <colorspace_fragment>
  }
`;

const around = () => Math.random() - 0.5;

class Exhaust {
  constructor(weather, haze, isDark) {
    this.air = AIR[weather] || AIR.clear;
    this.puffs = [];
    this.particles = new Particles({
      most: MOST,
      sizes: [0, 420],
      fragmentShader: PUFF,
      tint: new T.Color('#8a8f98')
        .lerp(new T.Color(haze), this.air.white)
        .multiplyScalar(isDark ? 2.2 : 1),
    });
    this.points = this.particles.points;
  }

  /**
   * A source is one running car: { pipe: [x, y, z], direction: [x, z] the pipe points to,
   * velocity: [x, z] of the car, work: 0 to 1, keep }. "keep" is any object that stays the same for
   * this car; it remembers when the next puff is due.
   */
  update(dt, sources, eye, renderer) {
    for (const source of sources) {
      const [x, , z] = source.pipe;
      if (Math.hypot(x - eye.x, z - eye.z) > VIEW) {
        continue;
      }

      const { keep, work } = source;
      keep.smokeDue = (keep.smokeDue || 0) + dt * (7 + 16 * work);
      for (; keep.smokeDue > 1; keep.smokeDue--) {
        this.addPuff(source);
      }
    }

    this.puffs = this.puffs.filter((puff) => {
      puff.time += dt;
      return puff.time <= puff.life;
    });
    this.puffs.forEach((puff, i) => {
      drift(puff, dt);
      this.draw(puff, i);
    });
    this.particles.show(this.puffs.length, renderer);
  }

  addPuff({ direction, pipe, velocity, work }) {
    if (this.puffs.length >= MOST) {
      this.puffs.shift();
    }

    const push = 0.5 + work * 1.3;
    this.puffs.push({
      x: pipe[0] + around() * 0.03,
      y: pipe[1] + around() * 0.03,
      z: pipe[2] + around() * 0.03,
      vx: velocity[0] * 0.45 + direction[0] * push + around() * 0.2,
      vy: 0.08 + Math.random() * 0.12,
      vz: velocity[1] * 0.45 + direction[1] * push + around() * 0.2,
      time: 0,
      life: this.air.life * (0.7 + Math.random() * 0.6),
      thick: this.air.thick * (0.55 + 0.6 * work) * (0.7 + Math.random() * 0.6),
      turn: Math.random() * 6.28,
    });
  }

  draw(puff, i) {
    const age = puff.time / puff.life;
    this.particles.set(
      i,
      puff,
      0.09 + this.air.grow * Math.sqrt(age),
      puff.thick * Math.min(1, puff.time * 12) * (1 - age) ** 1.4,
      puff.turn + puff.time * 0.4,
    );
  }

  dispose() {
    this.particles.dispose();
  }
}

/** A puff slows down until it goes with the wind. */
function drift(puff, dt) {
  const kept = Math.exp(-dt * 2.2);
  puff.vx = (puff.vx - WIND.x) * kept + WIND.x;
  puff.vz = (puff.vz - WIND.z) * kept + WIND.z;
  puff.vy += (RISE - puff.vy) * dt;
  puff.x += puff.vx * dt;
  puff.y += puff.vy * dt;
  puff.z += puff.vz * dt;
}

export { Exhaust };
