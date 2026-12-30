// Light that hangs in the air: the cones in front of headlights and under street lamps in fog and
// rain. All of them are drawn in one go. For each pixel the shader works out where the view goes
// into a cone and out again, and adds up the light in between. No light is really cast here.

import { shaderValues } from './shader-values.js';

const T = THREE;
const SIDES = 14;
const HULL = 1.06; // the shape that is drawn is this much wider than the cone, for its flat sides
const LENS = 0.07; // metres; a cone starts as wide as this
const FLOATS = 4;

const VERTEX = `
  attribute vec4 lens; // where the light comes from, and how far it reaches
  attribute vec4 aim; // the direction, and how much wider the cone gets with each metre
  attribute vec4 shine; // strength, height of the ground, its slope along the cone, 1 for a lamp
  varying vec3 vPlace;
  varying vec4 vLens, vAim, vShine;
  varying float vInside;

  void main() {
    vLens = lens;
    vAim = aim;
    vShine = shine;
    vec3 side = normalize(abs(aim.y) > .9 ? cross(aim.xyz, vec3(1., 0., 0.))
        : cross(aim.xyz, vec3(0., 1., 0.)));
    vec3 up = cross(side, aim.xyz);
    float along = position.y * lens.w;
    float wide = (${LENS} + along * aim.w) * ${HULL};
    vPlace = lens.xyz + aim.xyz * along + (side * position.x + up * position.z) * wide;

    // With the camera in the cone its far side is drawn instead of the near one, and in front of
    // everything, because the ground would hide it.
    vec3 toEye = cameraPosition - lens.xyz;
    float ahead = dot(toEye, aim.xyz);
    float beside = length(toEye - aim.xyz * ahead);
    vInside = ahead > -.2 && ahead < lens.w + .2
        && beside < (${LENS} + max(ahead, 0.) * aim.w) * ${HULL} + .2 ? 1. : 0.;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.);
    if (vInside > .5 && gl_Position.w > 0.) gl_Position.z = -gl_Position.w * .999;
  }
`;

const FRAGMENT = `
  #define STEPS 6
  uniform sampler2D uNoise;
  uniform vec3 tint;
  uniform float thick, uClock;
  varying vec3 vPlace;
  varying vec4 vLens, vAim, vShine;
  varying float vInside;

  void main() {
    if (gl_FrontFacing == (vInside > .5)) discard;
    vec3 ray = normalize(vPlace - cameraPosition);
    vec3 aim = normalize(vAim.xyz);
    float reach = vLens.w, behind = ${LENS} / vAim.w; // the tip of the cone lies behind the lens
    vec3 eye = cameraPosition - (vLens.xyz - aim * behind);

    // Into the cone and out again, in metres from the eye.
    float k = 1. / (1. + vAim.w * vAim.w);
    float rayAlong = dot(ray, aim), eyeAlong = dot(eye, aim);
    float a = rayAlong * rayAlong - k;
    float b = rayAlong * eyeAlong - k * dot(ray, eye);
    float c = eyeAlong * eyeAlong - k * dot(eye, eye);
    float d = b * b - a * c;
    if (d <= 0. || abs(a) < 1e-5) discard;
    d = sqrt(d);
    float one = (-b - d) / a, two = (-b + d) / a;
    float from = 0., to = 200.;
    if (a < 0.) { from = max(from, min(one, two)); to = max(one, two); }
    else if (rayAlong > 0.) from = max(from, max(one, two));
    else to = min(one, two);

    // Not behind the lens, and not past the end.
    float atLens = (behind - eyeAlong) / rayAlong, atEnd = (behind + reach - eyeAlong) / rayAlong;
    from = max(from, min(atLens, atEnd));
    to = min(to, max(atLens, atEnd));

    // Not under the ground, which rises or falls along the cone.
    vec2 flat_ = aim.xz / max(length(aim.xz), 1e-3);
    float sink = ray.y - vShine.z * dot(ray.xz, flat_);
    float above = cameraPosition.y - vShine.y
        - vShine.z * dot(cameraPosition.xz - vLens.xz, flat_);
    if (sink < -1e-4) to = min(to, above / -sink);
    if (to <= from) discard;

    // Light gets weaker with the square of the distance. Steps of the same angle, seen from the
    // lens, take that into account by themselves and need only a few.
    vec3 fromLens = cameraPosition - vLens.xyz;
    float closest = -dot(fromLens, ray);
    float off = max(mix(.12, .4, vShine.w), length(fromLens + ray * closest));
    float first = atan((from - closest) / off), last = atan((to - closest) / off);
    float light = 0.;
    for (int i = 0; i < STEPS; i++) {
      float angle = mix(first, last, (float(i) + .5) / float(STEPS));
      vec3 place = eye + ray * (closest + off * tan(angle));
      float along = dot(place, aim);
      float beside = length(place - aim * along) / (along * vAim.w);
      float soft = max(0., 1. - beside * beside);
      float left = clamp(1. - (along - behind) / reach, 0., 1.);
      light += soft * soft * left * (1. + along * .55);
    }
    light *= (last - first) / (off * float(STEPS));

    // Drops throw most of the light on ahead, so a beam that comes towards you is brighter.
    float ahead = max(0., -rayAlong);
    light *= .75 + 1.1 * ahead * ahead * ahead * (1. - vShine.w);

    float middle = clamp(closest, from, to);
    vec3 air = cameraPosition + ray * middle;
    float wisps = texture2D(uNoise, air.xz * .055 + vec2(.021, .013) * uClock + air.y * .09).r;
    float far = middle * thick;
    light *= vShine.x * (.55 + .9 * wisps) * exp(-far * far);
    gl_FragColor = vec4(tint * (1. - exp(-light)), 1.);
  }
`;

class LightBeams {
  /** "most" is how many there can be, "thick" how thick the air is, as in WEATHER in cars.js. */
  constructor(most, thick) {
    this.most = most;
    this.count = 0;
    this.shape = new T.InstancedBufferGeometry();
    const cone = new T.CylinderGeometry(1, 1, 1, SIDES, 1).translate(0, 0.5, 0);
    this.shape.setIndex(cone.index);
    this.shape.setAttribute('position', cone.attributes.position);
    for (const name of ['lens', 'aim', 'shine']) {
      const values = new T.InstancedBufferAttribute(new Float32Array(most * FLOATS), FLOATS);
      values.setUsage(T.DynamicDrawUsage);
      this.shape.setAttribute(name, values);
    }

    this.material = new T.ShaderMaterial({
      transparent: true,
      // Added to the picture, but less where that is bright already, so that nothing turns white.
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcColorFactor,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
      uniforms: {
        tint: { value: new T.Vector3(1, 0.76, 0.45) }, // as it is on the screen
        thick: { value: thick },
        uNoise: shaderValues.uNoise,
        uClock: shaderValues.uClock,
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    this.mesh = new T.Mesh(this.shape, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2; // over the mist on the ground
    this.shape.instanceCount = 0;
  }

  clear() {
    this.count = 0;
  }

  /**
   * "place" and "direction" are vectors, "reach" is in metres and "spread" how much wider the cone
   * gets with each metre. "ground" is the height of the ground at the light, "slope" how much it
   * rises with each metre along the cone.
   */
  add({ place, direction, reach, spread, strength, ground, slope = 0, isLamp = false }) {
    if (this.count >= this.most || strength < 0.01) {
      return;
    }

    const { aim, lens, shine } = this.shape.attributes;
    const i = this.count++;
    lens.setXYZW(i, place.x, place.y, place.z, reach);
    aim.setXYZW(i, direction.x, direction.y, direction.z, spread);
    shine.setXYZW(i, strength, ground, slope, isLamp ? 1 : 0);
  }

  /** Call this once all are added. */
  show() {
    const { aim, lens, shine } = this.shape.attributes;
    this.shape.instanceCount = this.count;
    lens.needsUpdate = aim.needsUpdate = shine.needsUpdate = true;
  }

  dispose() {
    this.shape.dispose();
    this.material.dispose();
  }
}

export { LightBeams };
