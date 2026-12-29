// The sky, the sun and the light that the sky gives.

import { quality } from '../picture/photo-textures.js';
import { shaderValues } from '../picture/shader-values.js';

const T = THREE;
const CLOUDINESS = { clear: 0, fog: 0.75, rain: 0.8, snow: 0.6 };
const HAZE = { fog: '#d2cabb', rain: '#99999a', snow: '#dad9d6' };
const SUN_DISTANCE = 80;
const SHADOW_REACH = 34; // metres to each side of the player

const SKY_VERTEX = `
  varying vec3 d;
  void main() {
    d = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const SKY_FRAGMENT = `
  varying vec3 d;
  uniform vec3 top, low, sun, tint;
  uniform float clear, stars;
  float h(vec2 p) {
    return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5);
  }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x),
        mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec3 v = normalize(d);
    float y = max(v.y, 0.);
    vec3 c = mix(low, top, min(1., pow(y, .5) * 1.15));
    float s = max(dot(v, sun), 0.);
    c += tint * (pow(s, 8.) * .28 + pow(s, 900.) * 2.) * clear;
    vec2 q = v.xz / (y + .12) * 1.3;
    float k = n(q) * .55 + n(q * 2.3) * .3 + n(q * 5.) * .15;
    c = mix(c, mix(low, vec3(1.), .6) * 1.12,
        smoothstep(.5, .85, k) * .75 * clear * smoothstep(.02, .25, y));
    c += step(.9985, h(floor(v.xz / (y + .3) * 160.))) * stars * .7;
    gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }
`;

/** The colors at the top of the sky, at the horizon and in the distance. */
function skyColors(time, weather) {
  const isDark = !!time.dark;
  const cloudiness = CLOUDINESS[weather];
  const haze = isDark ? '#1a2032' : (HAZE[weather] ?? time.low);
  return {
    top: new T.Color(time.sky).lerp(new T.Color(isDark ? '#141a2a' : haze), cloudiness),
    low: new T.Color(time.low).lerp(new T.Color(haze), cloudiness ? 1 : 0),
    haze: new T.Color(haze),
  };
}

class Sky {
  /** "time" is one of TIMES in js/driving/cars.js, "weather" clear, fog, rain or snow. */
  constructor(time, weather) {
    this.time = time;
    this.isDark = !!time.dark;
    this.cloudiness = CLOUDINESS[weather];
    const { haze, low, top } = skyColors(time, weather);
    this.top = top;
    this.low = low;
    this.haze = haze.lerp(low, weather === 'clear' ? 1 : 0.1); // the color of what is far away
    this.toSun = new T.Vector3(...time.sun).normalize();
    this.dome = this.makeDome();
    this.sun = this.makeSun();
  }

  /** How much of the sun gets through, from 0 to 1. */
  get clearness() {
    return (1 - this.cloudiness) ** 2;
  }

  makeDome() {
    const { cloudiness, isDark, low, time, toSun, top } = this;
    const isBlue = !isDark && !cloudiness;
    const material = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: isBlue ? top.clone().offsetHSL(0, 0.14, 0).multiplyScalar(1.45) : top },
        low: { value: low },
        sun: { value: toSun },
        tint: { value: new T.Color(time.light) },
        clear: { value: this.clearness * (isDark ? 0.25 : 1) },
        stars: { value: isDark ? 1 - cloudiness : 0 },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    });
    const dome = new T.Mesh(new T.SphereGeometry(400, 24, 16), material);
    dome.renderOrder = -1;
    return dome;
  }

  makeSun() {
    const { cloudiness, time } = this;
    const sun = new T.DirectionalLight(
      new T.Color(time.light).lerp(new T.Color('#eef2f6'), cloudiness * 0.8),
      time.power * (1 - cloudiness * 0.9),
    );
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(quality.shadow);
    Object.assign(sun.shadow.camera, {
      left: -SHADOW_REACH,
      right: SHADOW_REACH,
      top: SHADOW_REACH,
      bottom: -SHADOW_REACH,
      near: 1,
      far: 160,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    return sun;
  }

  makeSkyLight() {
    const { isDark, time, top } = this;
    return new T.HemisphereLight(
      top.clone().lerp(new T.Color('#fff'), isDark ? 0.05 : 0.45),
      new T.Color(time.ground),
      time.ambient * (isDark ? 1.7 : 1.35),
    );
  }

  addTo(root) {
    root.add(this.dome, this.makeSkyLight());
    this.tellShaders();
    root.add(this.sun, this.sun.target);
  }

  /** What walls hand on to each other and what shiny things mirror. */
  tellShaders() {
    const { cloudiness, isDark, low, toSun, top } = this;
    const { uBounce, uMirrorSky, uMirrorWall, uSun } = shaderValues;
    uBounce.value
      .set(isDark ? '#7d7a80' : '#bdb3a4')
      .lerp(new T.Color(cloudiness ? '#a8a196' : '#c4b09a'), isDark ? 0.1 : 0.45);
    uMirrorSky.value
      .copy(low)
      .lerp(top, 0.35)
      .multiplyScalar(isDark ? 0.5 : 0.95);
    uMirrorWall.value.set(isDark ? '#17161c' : '#8f7350').multiplyScalar(isDark ? 1 : 0.8);
    uSun.value.set(...toSun, isDark ? 0 : this.clearness);
  }

  /** The sky moves with the camera, the shadows with the player. */
  follow(camera, player) {
    this.dome.position.copy(camera);
    this.sun.target.position.copy(player);
    this.sun.position.copy(player).addScaledVector(this.toSun, SUN_DISTANCE);
  }
}

export { Sky };
