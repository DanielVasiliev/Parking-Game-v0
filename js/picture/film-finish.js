// Film finish on the finished picture: bright spots glow softly, the edges darken a little, and
// there is light grain. The scene is drawn to the screen as before, then its picture is copied,
// blurred small, and laid over once.

const T = THREE;

// Every surface goes through this curve: soft highlights, faded blacks, cool shade and creamy
// sun, like an old colour slide.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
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
T.ShaderChunk.fog_fragment = T.ShaderChunk.fog_fragment.replace(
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

// ---------- the three passes, each drawn on one sheet that fills the screen

const scene = new T.Scene();
const camera = new T.Camera();
const sheet = new T.Mesh(new T.PlaneGeometry(2, 2));
sheet.frustumCulled = false;
scene.add(sheet);

const makePass = (fragmentShader, uniforms, options) =>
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
    ...options,
  });

/** Keeps only what is bright, at a quarter of the size. */
const bright = makePass(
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

/** Blurs along one direction. */
const blur = makePass(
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

/** Laid over the picture as: glow and grain added, the picture multiplied by alpha. */
const film = makePass(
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

// ---------- the pictures in between

const size = new T.Vector2();
const corner = new T.Vector2();
let screen = null; // a copy of what is on the screen
let near = null; // the bright spots, small, for the glow right around a light
let far = null; // and much smaller, for the wide glow. Both are pairs: [picture, scratch]

function makePair(width, height) {
  const options = { depthBuffer: false };
  const picture = new T.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), options);
  return [picture, picture.clone()];
}

function fitToScreen() {
  if (screen && screen.image.width === size.x && screen.image.height === size.y) {
    return;
  }

  if (screen) {
    for (const picture of [screen, ...near, ...far]) {
      picture.dispose();
    }
  }

  screen = new T.FramebufferTexture(size.x, size.y);
  screen.format = T.RGBAFormat;
  screen.minFilter = screen.magFilter = T.LinearFilter;
  near = makePair(size.x >> 2, size.y >> 2);
  far = makePair(size.x >> 4, size.y >> 4);
}

function draw(renderer, target, material) {
  sheet.material = material;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

/** Blurs a picture into the first of a pair, first sideways and then upwards. */
function soften(renderer, from, [target, scratch], radius) {
  const { map, px } = blur.uniforms;
  map.value = from.texture;
  px.value.set(radius / target.width, 0);
  draw(renderer, scratch, blur);
  map.value = scratch.texture;
  px.value.set(0, radius / target.height);
  draw(renderer, target, blur);
}

/**
 * "glow": how strong right around a light, "wideGlow": how strong far around it, "from": how bright
 * something must be to glow, 0 to 1.
 */
function finishFilm(renderer, { from, glow, wideGlow }) {
  renderer.getDrawingBufferSize(size);
  if (size.x < 8 || size.y < 8) {
    return;
  }

  fitToScreen();
  const { autoClear } = renderer;
  const { autoUpdate } = renderer.shadowMap;
  renderer.autoClear = false;
  renderer.shadowMap.autoUpdate = false;
  renderer.copyFramebufferToTexture(corner, screen);
  bright.uniforms.map.value = screen;
  bright.uniforms.px.value.set(1 / size.x, 1 / size.y);
  bright.uniforms.from.value = from;
  draw(renderer, near[0], bright);
  soften(renderer, near[0], near, 1);
  soften(renderer, near[0], near, 2.2);
  soften(renderer, near[0], far, 1);
  soften(renderer, far[0], far, 2);
  film.uniforms.map.value = near[0].texture;
  film.uniforms.far.value = far[0].texture;
  film.uniforms.px.value.setScalar(Math.max(1, Math.round(renderer.getPixelRatio())));
  film.uniforms.seed.value = (Math.floor(performance.now() / 42) % 97) * 7.3;
  film.uniforms.glow.value = glow;
  film.uniforms.wide.value = wideGlow;
  draw(renderer, null, film);
  renderer.autoClear = autoClear;
  renderer.shadowMap.autoUpdate = autoUpdate;
}

export { finishFilm };
