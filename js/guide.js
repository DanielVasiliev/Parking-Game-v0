// A soft line on the road from the car to the parking spot: the only hint about where to go.
(function () {
  'use strict';
  const T = THREE;
  const STEP = 0.4;
  const HALF = 0.2;

  function make(city, sc, along, tint = '#ffe3a0') {
    const pos = [];
    const at = [];
    const side = [];
    const idx = [];
    const path = sc.path;
    const end = along.at(-1) - 2.6;
    const n = Math.ceil(end / STEP);
    const point = (s) => {
      let k = 1;
      while (k < path.length - 1 && along[k] < s) {
        k++;
      }

      const t = (s - along[k - 1]) / (along[k] - along[k - 1]);
      return [
        path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t,
        path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t,
      ];
    };

    const soft = (s) => {
      let x = 0;
      let z = 0;
      for (let i = -3; i <= 3; i++) {
        const p = point(Math.min(along.at(-1), Math.max(0, s + i * 0.5)));
        x += p[0] / 7;
        z += p[1] / 7;
      }

      return [x, z];
    }; // rounds the corners of the path

    for (let i = 0; i <= n; i++) {
      const s = (i / n) * end;
      const [x, z] = soft(s);
      const [a, b] = soft(s - 0.4);
      const [c, d] = soft(s + 0.4);
      const l = Math.hypot(c - a, d - b) || 1;
      const r = [-(d - b) / l, (c - a) / l];
      for (const u of [-1, 0, 1]) {
        const X = x + r[0] * u * HALF;
        const Z = z + r[1] * u * HALF;
        pos.push(X, city.smooth(X, Z) + 0.035, Z);
        at.push(s);
        side.push(u);
      }

      if (i) {
        for (const u of [0, 1]) {
          const o = i * 3 + u;
          idx.push(o - 3, o - 2, o, o - 2, o + 1, o);
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('at', new T.Float32BufferAttribute(at, 1));
    geo.setAttribute('side', new T.Float32BufferAttribute(side, 1));
    geo.setIndex(idx);
    // Near the car the line bends over to wherever the car is, so it always starts at the bonnet.
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        car: { value: 0 },
        time: { value: 0 },
        show: { value: 0 },
        end: { value: end },
        shift: { value: new T.Vector3() },
        tint: { value: new T.Color(tint) },
      },
      vertexShader: `
          attribute float at, side;
          uniform float car, end;
          uniform vec3 shift;
          varying float vA, vS, vD;
          void main() {
            float d = at - car;
            vS = side;
            vD = at;
            vA = smoothstep(1.6, 4., d) * (1. - .6 * smoothstep(15., 60., d))
                * (1. - smoothstep(55., 75., d));
            vec3 p = position + shift * (1. - smoothstep(0., 9., d));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          }
        `,
      fragmentShader: `
          uniform vec3 tint;
          uniform float show, time;
          varying float vA, vS, vD;
          void main() {
            float edge = 1. - smoothstep(.5, 1., abs(vS));
            float flow = .82 + .18 * sin(vD * 1.1 - time * 3.);
            gl_FragColor = vec4(tint, vA * edge * flow * show);
          #include <colorspace_fragment>
          }
        `,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    const u = mat.uniforms;
    return {
      mesh,
      update(dt, s, p, on, strong) {
        const [x, z] = soft(s);
        u.car.value = s;
        u.shift.value.set(p[0] - x, 0, p[2] - z).clampLength(0, 2.2);
        u.time.value += dt;
        u.show.value += ((on ? strong : 0) - u.show.value) * Math.min(1, dt * 3);
        mesh.visible = u.show.value > 0.01;
      },
      dispose() {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  window.Guide = { make };
})();
