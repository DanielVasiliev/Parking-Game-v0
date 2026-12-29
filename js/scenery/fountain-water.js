// The water of the fountains: pools with small rings, thin streams that fall into them, and foam
// where they land.

import { shaderValues } from '../picture/shader-values.js';
import { breezeTime, moveBreeze } from './breeze.js';

const T = THREE;
const JETS = 4;
const FIRST_JET = 0.4; // its direction, in radians
const DARK_STREAM = '#8a7a62';
const PALE_STREAM = '#eef2f0';

const RIPPLES = `
  varying vec3 vPool;
  uniform float uTime;
  uniform vec4 uJets;
  uniform vec3 uMirrorSky, uMirrorWall;
  float rings(vec2 p) {
    float h = 0.;
    for (int i = 0; i < 4; i++) {
      float a = uJets.y + float(i) * 1.5708;
      vec2 c = vec2(cos(a), sin(a)) * uJets.x;
      float d = length(p - c);
      h += sin(d * uJets.z - uTime * 11. + float(i) * 1.7) * exp(-d * 4.2) * .9;
    }
    vec2 q = p * 7. + vec2(uTime * .55, -uTime * .4);
    return h + .22 * sin(q.x + 1.7 * sin(q.y * .8 + uTime * .9))
        + .16 * sin(q.y * 1.9 - uTime * 1.3 + q.x * .7);
  }
`;
const BOTTOM = (radius) => `
  float edge = smoothstep(${(radius * 0.7).toFixed(2)}, ${radius.toFixed(2)},
      length(vPool.xz));
  vec2 tile = vPool.xz * 9.;
  diffuseColor.rgb = mix(vec3(.05, .085, .07), vec3(.16, .17, .12), edge)
      * (.85 + .15 * sin(tile.x + sin(tile.y)));
`;
const WAVES = `
  {
    float e = .012, h = rings(vPool.xz), soft = 1. / (1. + length(vViewPosition) * .12);
    vec3 up = normalize(vec3(h - rings(vPool.xz + vec2(e, 0.)), .30 / soft,
        h - rings(vPool.xz + vec2(0., e))));
    normal = normalize((viewMatrix * vec4(up, 0.)).xyz);
  }
`;
const MIRROR = `
  {
    vec3 look = normalize(vViewPosition),
        back = inverseTransformDirection(reflect(-look, normal), viewMatrix);
    float rim = .04 + .96 * pow(1. - clamp(dot(look, normal), 0., 1.), 4.);
    outgoingLight = outgoingLight * (1. - rim)
        + mix(uMirrorWall, uMirrorSky, smoothstep(.35, .8,
        back.y / max(.05, length(back.xz)))) * rim;
  }
  #include <opaque_fragment>
`;
const STREAM_PLACE = `
  varying vec2 q;
  void main() {
    q = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const STREAM = `
  varying vec2 q;
  uniform float uTime;
  uniform vec3 tint;
  float h(float x) {
    return fract(sin(x * 127.1) * 43758.5);
  }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h(i.x + i.y * 57.), h(i.x + 1. + i.y * 57.), f.x),
        mix(h(i.x + i.y * 57. + 57.), h(i.x + i.y * 57. + 58.), f.x), f.y);
  }
  void main() {
    float side = 1. - abs(q.x * 2. - 1.), fall = q.y * q.y,
        a = n(vec2(q.x * 5., q.y * 9. - uTime * 5.5)) * .65
        + n(vec2(q.x * 9. + 3., q.y * 22. - uTime * 9.)) * .35;
    float body = smoothstep(0., .55, side)
        * mix(.62, smoothstep(.30, .75, a), clamp(q.y * 1.25, 0., 1.));
    gl_FragColor = vec4(tint * (.72 + .4 * a), body * .7);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }
`;

/**
 * Still water with small rings from the jets, a dark green bottom that shows when looking down, and
 * the sky in it at a slant. "jets" is [how far from the middle they land, the direction of the
 * first, how close the rings are]. Without a "shape" it is a disc at height y.
 */
function pool(radius, y, jets, shape = null) {
  const material = new T.MeshStandardMaterial({ color: '#33463f', roughness: 0.05, metalness: 0 });
  const uniforms = {
    uTime: breezeTime,
    uJets: { value: new T.Vector4(...jets, 0) },
    uMirrorSky: shaderValues.uMirrorSky,
    uMirrorWall: shaderValues.uMirrorWall,
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${RIPPLES}`)
      .replace('#include <color_fragment>', BOTTOM(radius))
      .replace('#include <normal_fragment_maps>', WAVES)
      .replace('#include <opaque_fragment>', MIRROR);
  };

  material.customProgramCacheKey = () => 'pool' + radius;
  const disc = () => new T.CircleGeometry(radius, 40).rotateX(-Math.PI / 2).translate(0, y, 0);
  const water = new T.Mesh(shape || disc(), material);
  water.receiveShadow = true;
  return water;
}

/**
 * Falling water: thin round streams that break up on the way down. Each path is a list of
 * [x, y, z, half the width]. A stream is two flat strips that cross.
 */
function streams(paths, isDark) {
  const positions = [];
  const uvs = [];
  const triangles = [];
  for (const path of paths) {
    for (const turn of [0, Math.PI / 2]) {
      const first = positions.length / 3;
      path.forEach(([x, y, z, width], i) => {
        const angle = Math.atan2(z, x) + turn;
        for (const side of [-1, 1]) {
          const across = [Math.cos(angle) * width * side, Math.sin(angle) * width * side];
          positions.push(x + across[0], y, z + across[1]);
          uvs.push(side * 0.5 + 0.5, i / (path.length - 1));
        }

        if (i) {
          const k = first + i * 2;
          triangles.push(k - 2, k - 1, k, k, k - 1, k + 1);
        }
      });
    }
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  shape.setIndex(triangles);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: breezeTime,
      tint: { value: new T.Color(isDark ? DARK_STREAM : PALE_STREAM) },
    },
    vertexShader: STREAM_PLACE,
    fragmentShader: STREAM,
  });
  const water = new T.Mesh(shape, material);
  water.renderOrder = 2;
  return water;
}

const directionOf = (jet) => FIRST_JET + (jet * Math.PI) / 2;

/** The water of the round fountain: { group, update(time) }. In snow it is frozen. */
function fountainWater(isSnowy, isDark) {
  const group = new T.Group();
  if (isSnowy) {
    const ice = new T.MeshStandardMaterial({ color: '#c9d3d8', roughness: 0.35 });
    for (const [radius, y] of [
      [1.045, 0.66],
      [0.5, 1.41],
    ]) {
      const sheet = new T.CircleGeometry(radius, 32).rotateX(-Math.PI / 2).translate(0, y, 0);
      group.add(new T.Mesh(sheet, ice));
    }

    return { group, update() {} };
  }

  const jets = Array.from({ length: JETS }, (_, i) => jetPath(directionOf(i)));
  group.add(
    pool(1.045, 0.665, [0.8, FIRST_JET, 34]),
    pool(0.52, 1.415, [0.09, FIRST_JET, 48]),
    streams(jets, isDark),
  );
  const foam = makeFoam(isDark);
  group.add(...foam.map(({ patch }) => patch));
  return {
    group,
    update(time) {
      moveBreeze(time);
      for (const { patch, start } of foam) {
        const age = (time * 1.9 + start) % 1;
        patch.scale.setScalar(0.45 + age * 1.1);
        patch.material.opacity = 0.55 * (1 - age);
        patch.rotation.y = start * 9;
      }
    },
  };
}

/** From the upper bowl over the edge into the lower one. */
function jetPath(direction) {
  const path = [];
  for (let i = 0; i <= 12; i++) {
    const time = (i / 12) * 0.375;
    const out = 0.645 + time * 0.42;
    path.push([
      Math.cos(direction) * out,
      1.4 - 4.9 * time * time,
      Math.sin(direction) * out,
      0.017 + (0.01 * i) / 12,
    ]);
  }

  return path;
}

/** Two patches for each jet, which take turns: { patch, start } with the start from 0 to 1. */
function makeFoam(isDark) {
  const map = new T.CanvasTexture(drawFoam());
  const foam = [];
  for (let jet = 0; jet < JETS; jet++) {
    for (const second of [0, 1]) {
      const patch = new T.Mesh(
        new T.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          depthWrite: false,
          opacity: 0.5,
          color: isDark ? '#7a6a52' : '#dfe6e2',
        }),
      );
      const direction = directionOf(jet);
      patch.position.set(
        Math.cos(direction) * 0.8,
        0.669 + second * 0.001,
        Math.sin(direction) * 0.8,
      );
      patch.renderOrder = 1;
      foam.push({ patch, start: jet * 0.37 + second * 0.5 });
    }
  }

  return foam;
}

function drawFoam() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const angle = i * 2.399; // bubbles in a spiral, like the seeds of a sunflower
    const out = Math.sqrt(i / 90) * 27;
    const size = 1.2 + ((i * 7) % 5) * 0.5;
    context.fillStyle = `rgba(255,255,255,${0.75 * (1 - out / 30)})`;
    context.beginPath();
    context.arc(32 + Math.cos(angle) * out, 32 + Math.sin(angle) * out, size, 0, 7);
    context.fill();
  }

  return canvas;
}

export { fountainWater, pool, streams };
