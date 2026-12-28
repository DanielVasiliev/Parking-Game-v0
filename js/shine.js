// What paint, chrome and glass mirror: a street that could be anywhere in the town, painted once
// for each time of day and weather. It is not the real street around the car. It only needs a
// skyline, windows, lamps and stones to look like one.
(function () {
  'use strict';
  const T = THREE;
  const paint = `
    varying vec3 d;
    uniform vec3 top, low, sun, tint, ground;
    uniform float clear, dark, wet, white;
    float h(float p) {
      return fract(sin(p * 127.1) * 43758.5);
    }
    void main() {
      vec3 v = normalize(d);
      float flat_ = max(.001, length(v.xz)), t = v.y / flat_, a = atan(v.x, v.z) / 6.28318 + .5,
          s = max(dot(v, sun), 0.);
      vec3 sky = mix(low, top, min(1., sqrt(max(v.y, 0.)) * 1.1))
          * mix(MID(1.35, 2.9), MID(1., 1.2), dark)
          * (1. + MID(0., .5) * smoothstep(.75, 1., v.y) * (1. - dark))
          + tint * (pow(s, 10.) * .6 + pow(s, 1200.) * 26.) * clear * (1. - dark);
      // Fourteen houses in a ring, some near and high, some far down the street.
      float n = 14., k = floor(a * n), q = fract(a * n), r = h(k + 3.),
          near = .5 + .5 * cos(a * 12.566),
          high = r > .8 ? .05 : mix(MID(.28, .5), MID(.95, 1.45), near) + MID(.3, .16) * r,
      // a gap between two houses, where a bright strip of sky comes down
      up = t / mix(.34, .62, near);
      vec3 wall = mix(mix(vec3(.50, .33, .17), vec3(.42, .22, .14), step(.4, r)),
          vec3(.55, .47, .34), step(.72, r)) * (.8 + .4 * h(k + 9.));
      float lit = clamp(dot(-v.xz / flat_, sun.xz) * 1.6, 0., 1.) * smoothstep(.12, .3, t) * clear;
      vec3 house = wall * mix(mix(MID(.55, .2), MID(.8, .45), white)
          * mix(1., .55 + .9 * clamp(t, 0., 1.), MID(0., 1.)), .05, dark)
          * (1. + lit * 2. * (1. - dark));
      float col = fract(q * 2.), row = fract(up),
          pane = step(.32, col) * step(col, .68) * step(.32, row) * step(row, .8),
          id = h(k * 7. + floor(q * 2.) * 3. + floor(up) * 11.);
      house = mix(house, mix(low * .35 + .03, vec3(.34, .2, .08) * step(.68, id) + .012, dark),
          pane);
      house *= 1. - .55 * smoothstep(.05, .0, high - t);
      vec3 c = mix(house, sky, smoothstep(high - .03, high + .03, t));
      float lamp = length(vec2((q - .5) * 6.2832 / n, t - .34));
      if (r > .45) c += vec3(1., .66, .32)
          * (exp(-lamp * lamp * 2600.) * MID(22., 34.) + exp(-lamp * 14.) * MID(.35, .5)) * dark;
      // lanterns
      float down = -t;
      vec3 stone = ground * MID(1., .7) * (.7 + .3 * sin(a * 180.) * sin(down * 40.))
          * mix(1., .5, smoothstep(.4, 3., down));
      stone += (tint * .35 * clear * (1. - dark) * smoothstep(.05, .5, down)
          * step(.5, h(floor(a * 5.))));
      stone = mix(stone, house * .8, wet * .6);
      c = mix(c, stone, smoothstep(.0, .012, down));
      gl_FragColor = vec4(c, 1.);
    }
  `;

  function picture(pmrem, w) {
    const u = {
      top: w.dome.material.uniforms.top,
      low: w.dome.material.uniforms.low,
      sun: w.dome.material.uniforms.sun,
      tint: w.dome.material.uniforms.tint,
      clear: { value: w.clear },
      dark: { value: w.dark ? 1 : 0 },
      wet: { value: w.wet ? 1 : 0 },
      white: { value: w.snow ? 1 : 0 },
      ground: {
        value: w.snow
          ? new T.Color(0.6, 0.64, 0.7).multiplyScalar(w.dark ? 0.12 : 1)
          : new T.Color(0.12, 0.108, 0.092).multiplyScalar(w.dark ? 0.2 : 1),
      },
    };
    const scene = new T.Scene();
    const m = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: u,
      vertexShader: `
          varying vec3 d;
          void main() {
            d = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }
        `,
      fragmentShader:
        '#define MID(a, b) mix(a, b, ' +
        Surface.gloss(0, 1).toFixed(3) +
        ')\n' +
        paint /* between the matt and the polished look, see GLOSS in surface.js */,
    });
    const g = new T.SphereGeometry(20, 32, 20);
    scene.add(new T.Mesh(g, m));
    const out = pmrem.fromScene(scene, 0, 1, 100);
    g.dispose();
    m.dispose();
    return out;
  }

  // Everything of a car that shines looks into it.
  const reflect = (root, map) =>
    root.traverse((o) => {
      if (o.isMesh) {
        for (const m of [].concat(o.material)) {
          if (m.userData.shiny && m.envMap !== map) {
            m.envMap = map;
            m.needsUpdate = true;
          }
        }
      }
    });
  window.Shine = { picture, reflect };
})();
