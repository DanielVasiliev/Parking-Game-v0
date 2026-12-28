// Film finish on the finished picture: bright spots glow softly, the edges darken a little, and
// there is light grain. The scene is drawn to the screen as before, then its picture is copied,
// blurred small, and laid over once.
(function () {
  'use strict';
  // Every surface goes through this curve: soft highlights, faded blacks, cool shade and creamy
  // sun, like an old colour slide.
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `
      vec3 CustomToneMapping( vec3 color) {
        vec3 c = max(color, 0.) * toneMappingExposure * vec3(.97, 1., 1.085);
        c = c * (2.1 * c + .05) / (c * (2.02 * c + .72) + .13);
        float l = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(l), c, .88);
        c *= mix(vec3(.95, .995, 1.075), vec3(1., 1., .99), smoothstep(.05, .6, l));
        return clamp(c * .985 + vec3(.0065, .0075, .0085) * (1. - l), 0., 1.);
      }
    `,
  );
  // Fog is normally laid over the finished colour. Give it the same curve, so that far houses melt
  // into the sky behind them.
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    `
      #ifdef TONE_MAPPING
      vec3 far_ = faded(linearToOutputTexel(vec4(toneMapping(pow(fogColor, vec3(2.2))), 1.)).rgb);
      #else
      vec3 far_ = faded(fogColor);
      #endif
      gl_FragColor.rgb = mix(gl_FragColor.rgb, far_, fogFactor);
    `,
  );
  const T = THREE;
  const scene = new T.Scene();
  const camera = new T.Camera();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (fragmentShader, uniforms, o) =>
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms,
      fragmentShader: 'varying vec2 at; ' + fragmentShader,
      vertexShader: `
          varying vec2 at;
          void main() {
            at = uv;
            gl_Position = vec4(position.xy, 0., 1.);
          }
        `,
      ...o,
    });
  const bright = pass(
    `
      uniform sampler2D map;
      uniform vec2 px;
      uniform float from;
      void main() {
        vec3 c = vec3(0.);
        for (int i = 0; i < 4; i++) c += texture2D(map,
            at + px * vec2(i < 2 ? -1. : 1., i%2 == 0 ? -1. : 1.)).rgb * .25;
        float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(from, 1., l), 1.);
      }
    `,
    { map: { value: null }, px: { value: new T.Vector2() }, from: { value: 0.72 } },
  );
  const blur = pass(
    `
      uniform sampler2D map;
      uniform vec2 px;
      void main() {
        vec3 c = texture2D(map, at).rgb * .227;
        c += (texture2D(map, at + px * 1.385).rgb + texture2D(map, at - px * 1.385).rgb) * .316;
        c += (texture2D(map, at + px * 3.231).rgb + texture2D(map, at - px * 3.231).rgb) * .07;
        gl_FragColor = vec4(c, 1.);
      }
    `,
    { map: { value: null }, px: { value: new T.Vector2() } },
  );
  // Laid over the picture as: glow and grain added, the picture multiplied by alpha.
  const film = pass(
    `
      uniform sampler2D map;
      uniform vec2 px;
      uniform sampler2D far;
      uniform float seed, glow, wide;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        vec2 m = at - .5;
        float grain = hash(floor(gl_FragCoord.xy / px.x) + seed) - .5;
        gl_FragColor = vec4((texture2D(map, at).rgb * glow + texture2D(far, at).rgb * wide)
            * vec3(1., .95, .86) + max(grain, 0.) * .02,
            1. - .22 * smoothstep(.16, .62, dot(m, m) * 1.25) - max(-grain, 0.) * .045);
      }
    `,
    {
      map: { value: null },
      px: { value: new T.Vector2(1, 1) },
      seed: { value: 0 },
      glow: { value: 0.3 },
      far: { value: null },
      wide: { value: 0 },
    },
    {
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.SrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    },
  );
  let shot = null;
  let a;
  let b;
  let c;
  let d; // the bright spots, small, and much smaller for the wide glow
  const size = new T.Vector2();
  const corner = new T.Vector2();

  function fit() {
    if (shot && shot.image.width === size.x && shot.image.height === size.y) {
      return;
    }

    if (shot) {
      shot.dispose();
      for (const t of [a, b, c, d]) {
        t.dispose();
      }
    }

    shot = new T.FramebufferTexture(size.x, size.y);
    shot.format = T.RGBAFormat;
    shot.minFilter = shot.magFilter = T.LinearFilter;
    const w = Math.max(1, size.x >> 2);
    const h = Math.max(1, size.y >> 2);
    a = new T.WebGLRenderTarget(w, h, { depthBuffer: false });
    b = a.clone();
    c = new T.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), { depthBuffer: false });
    d = c.clone();
  }

  function draw(gl, target, material) {
    quad.material = material;
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  }

  // glow: how strong right around a light, wide: how strong far around it, from: how bright
  // something must be to glow.
  function finish(gl, glow, wide = 0, from = 0.72) {
    gl.getDrawingBufferSize(size);
    if (size.x < 8 || size.y < 8) {
      return;
    }

    fit();
    const auto = gl.autoClear;
    const shadows = gl.shadowMap.autoUpdate;
    gl.autoClear = false;
    gl.shadowMap.autoUpdate = false;
    gl.copyFramebufferToTexture(corner, shot);
    bright.uniforms.map.value = shot;
    bright.uniforms.px.value.set(1 / size.x, 1 / size.y);
    bright.uniforms.from.value = from;
    draw(gl, a, bright);
    const soften = (a, b, from, r) => {
      blur.uniforms.map.value = from.texture;
      blur.uniforms.px.value.set(r / a.width, 0);
      draw(gl, b, blur);
      blur.uniforms.map.value = b.texture;
      blur.uniforms.px.value.set(0, r / a.height);
      draw(gl, a, blur);
    };

    soften(a, b, a, 1);
    soften(a, b, a, 2.2);
    soften(c, d, a, 1);
    soften(c, d, c, 2);
    film.uniforms.map.value = a.texture;
    film.uniforms.px.value.setScalar(Math.max(1, Math.round(gl.getPixelRatio())));
    film.uniforms.seed.value = (Math.floor(performance.now() / 42) % 97) * 7.3;
    film.uniforms.glow.value = glow;
    film.uniforms.far.value = c.texture;
    film.uniforms.wide.value = wide;
    draw(gl, null, film);
    gl.autoClear = auto;
    gl.shadowMap.autoUpdate = shadows;
  }

  window.Film = { finish };
})();
