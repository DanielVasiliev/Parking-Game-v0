// Water thrown up by wheels going through a puddle: drops that fly and fall, and a little mist that
// hangs behind them.
(function () {
  'use strict';
  const T = THREE;
  const MOST = 900;
  const STIRS = 4;

  function make(world, city) {
    const at = new Float32Array(MOST * 3);
    const look = new Float32Array(MOST * 3);
    const drops = [];
    const geo = new T.BufferGeometry();
    const size = new T.Vector2();
    const stirs = Surface.uniforms.uStir.value;
    let next = 0;
    geo.setAttribute('position', new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('look', new T.BufferAttribute(look, 3).setUsage(T.DynamicDrawUsage));
    const tint = new T.Color(world.haze)
      .lerp(new T.Color('#a89a80'), 0.25)
      .multiplyScalar(world.dark ? 0.6 : 1.05);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint: { value: tint }, tall: { value: 1 } },
      vertexShader: `
          attribute vec3 look;
          varying vec2 vLook;
          uniform float tall;
          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.);
            vLook = look.yz;
            gl_Position = projectionMatrix * p;
            gl_PointSize = min(max(1.5, look.x * tall * projectionMatrix[1][1] / max(.2, -p.z)),
                200.);
          }
        `,
      fragmentShader: `
          uniform vec3 tint;
          varying vec2 vLook;
          void main() {
            vec2 q = gl_PointCoord * 2. - 1.;
            float r = length(q), f = vLook.y > .5
                ? (1. - smoothstep(0., 1., r)) * (1. - smoothstep(0., 1., r)) : 1.
                - smoothstep(.55, 1., r);
            float shine = vLook.y > .5 ? 0.
                : .5 * (1. - smoothstep(0., .5, length(q - vec2(-.25, -.3))));
            gl_FragColor = vec4(tint * (1. + shine), f * vLook.x);
          #include <colorspace_fragment>
          }
        `,
    });
    const points = new T.Points(geo, mat);
    const rnd = () => Math.random() - 0.5;
    points.frustumCulled = false;
    stirs.forEach((v) => v.set(0, 0, -99, 0));

    // One wheel in the water: w is { x, z, vx, vz } on the ground, keep remembers it between
    // frames. Returns how hard it hit when it has just gone in.
    function wheel(dt, w, keep, clock) {
      const speed = Math.hypot(w.vx, w.vz);
      const inside = speed > 0.3 && city.puddle(w.x, w.z);
      let hit = 0;
      if (inside) {
        if (!keep.in) {
          hit = speed;
          stirs[next++ % STIRS].set(w.x, w.z, clock, Math.min(1, 0.25 + speed * 0.12));
        }

        const y = city.smooth(w.x, w.z) - 0.03;
        const nx = w.vx / speed;
        const nz = w.vz / speed;
        const power = Math.min(1, speed / 9);
        for (
          keep.due = (keep.due || 0) + dt * (60 + 1300 * power) + (hit ? 30 + 170 * power : 0);
          keep.due > 1;
          keep.due--
        ) {
          if (drops.length >= MOST) {
            drops.shift();
          }

          const mist = Math.random() < 0.3 * power;
          const side = Math.random() < 0.5 ? -1 : 1;
          const r = Math.random();
          const out = (0.4 + r * 1.9) * (0.35 + power);
          const on = speed * (0.1 + Math.random() * 0.45);
          drops.push({
            x: w.x - nz * side * 0.07 + rnd() * 0.1,
            y,
            z: w.z + nx * side * 0.07 + rnd() * 0.1,
            vx: nx * on - nz * side * out,
            vy: (0.6 + (1 - r * 0.6) * Math.random() * 2.6) * (0.35 + power),
            vz: nz * on + nx * side * out,
            t: 0,
            mist,
            size: mist ? 0.06 + Math.random() * 0.1 : 0.009 + Math.random() ** 3 * 0.026,
            thick: mist ? 0.34 : 0.6 + Math.random() * 0.35,
          });
        }
      }

      keep.in = inside;
      return hit;
    }

    function update(dt, gl) {
      mat.uniforms.tall.value = gl.getDrawingBufferSize(size).y / 2;
      for (let i = drops.length; i--;) {
        const q = drops[i];
        const e = Math.exp(-dt * (q.mist ? 2.6 : 0.6));
        q.t += dt;
        q.vx *= e;
        q.vz *= e;
        q.vy = q.vy * e - (q.mist ? 5.5 : 9.8) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        if (q.t > (q.mist ? 0.6 : 1.4) || (q.vy < 0 && q.y < city.smooth(q.x, q.z))) {
          drops.splice(i, 1);
        }
      }

      drops.forEach((q, i) => {
        at[i * 3] = q.x;
        at[i * 3 + 1] = q.y;
        at[i * 3 + 2] = q.z;
        look[i * 3] = q.size * (q.mist ? 1 + q.t * 3 : 1);
        look[i * 3 + 1] = q.thick * (q.mist ? Math.max(0, 1 - q.t / 0.6) : 1);
        look[i * 3 + 2] = q.mist ? 1 : 0;
      });
      geo.setDrawRange(0, drops.length);
      geo.attributes.position.needsUpdate = geo.attributes.look.needsUpdate = true;
    }

    return {
      points,
      wheel,
      update,
      drops,
      dispose() {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  window.Splash = { make };
})();
