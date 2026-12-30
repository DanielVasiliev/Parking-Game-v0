// Mist that lies low over the stones in fog: a few thin sheets, one above the other, that follow
// the ground around the camera. Something that stands in them disappears bit by bit towards its foot.

import { shaderValues } from '../picture/shader-values.js';

const T = THREE;
const CELL = 1.5; // metres
const ACROSS = 52; // cells of the piece around the camera
const FAR = (ACROSS * CELL) / 2 - CELL; // metres; by there the fog has swallowed the mist
const SHEETS = [0.1, 0.28, 0.5, 0.78]; // metres above the ground
const THICKNESS = [0.34, 0.28, 0.19, 0.1]; // how much a sheet hides, seen from straight above
const NIGHT = '#6e7484'; // its color at night, away from lamps
const LAMP_COLOR = [0.3, 0.17, 0.07]; // what a lamp right above adds to that
const LAMP_REACH = 9; // metres
const UNKNOWN = -9999;

const VERTEX = `
  attribute vec3 ground; // height, 1 in the open or 0 in a house, and the light of the lamps
  attribute vec2 sheet; // height above the ground, and how thick
  varying vec3 vPlace;
  varying vec2 vSheet;
  varying vec2 vOpen;
  void main() {
    vPlace = vec3(position.x, ground.x + sheet.x, position.z);
    vSheet = sheet;
    vOpen = ground.yz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.);
  }
`;

const FRAGMENT = `
  uniform sampler2D uNoise;
  uniform vec3 tint, lamplight;
  uniform vec4 car, carSize; // x, z and heading as sin and cos; half the width and length
  uniform float uClock;
  varying vec3 vPlace;
  varying vec2 vSheet;
  varying vec2 vOpen;
  void main() {
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);

    // Two layers of patches that drift over each other.
    vec2 at = vPlace.xz * .036 + vSheet.x * .31;
    float patches = texture2D(uNoise, at + vec2(.011, .006) * uClock).r * .62
        + texture2D(uNoise, at * 2.7 - vec2(.009, -.013) * uClock).g * .38;
    patches = smoothstep(.22 + vSheet.x * .22, .85, patches);

    // The flatter one looks along it, the more of it is in the way.
    float thick = vSheet.y * patches / max(.13, abs(toEye.y) / far);
    // Up close, or level with the eye, one would see that it is only sheets.
    float seen = (1. - exp(-thick)) * vOpen.x * smoothstep(${FAR.toFixed(1)}, 18., far)
        * smoothstep(1., 6., far) * smoothstep(0., .3, abs(toEye.y));

    // None of it is inside the player's car.
    vec2 off = vPlace.xz - car.xy;
    vec2 inCar = abs(vec2(off.x * car.w + off.y * car.z, off.y * car.w - off.x * car.z));
    vec2 past = smoothstep(carSize.xy - .12, carSize.xy + .05, inCar);
    seen *= max(past.x, past.y);
    if (seen < .004) discard;

    // The same steps as for fog on any surface, see film-finish.js.
    gl_FragColor = vec4(pow(tint, vec3(2.2)) + lamplight * vOpen.y, seen);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }
`;

class GroundMist {
  /** "lamps" are places [x, y, z], none by day. */
  constructor(city, haze, lamps) {
    this.city = city;
    this.lamps = lamps;
    const [west, north, east, south] = city.def.bounds;
    this.columns = Math.ceil((east - west) / CELL) + 1;
    this.rows = Math.ceil((south - north) / CELL) + 1;
    this.heights = new Float32Array(this.columns * this.rows).fill(UNKNOWN);
    this.isOpen = new Uint8Array(this.columns * this.rows);
    this.glow = new Float32Array(this.columns * this.rows);
    this.lastColumn = this.lastRow = null;
    this.shape = this.makeShape();
    this.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: {
        tint: { value: new T.Color(lamps.length ? NIGHT : haze) },
        lamplight: { value: new T.Vector3(...LAMP_COLOR) },
        car: { value: new T.Vector4() },
        carSize: { value: new T.Vector4() },
        uNoise: shaderValues.uNoise,
        uClock: shaderValues.uClock,
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    this.mesh = new T.Mesh(this.shape, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  makeShape() {
    const side = ACROSS + 1;
    const index = [];
    for (let row = 0; row < ACROSS; row++) {
      for (let column = 0; column < ACROSS; column++) {
        const i = column + row * side;
        index.push(i, i + side, i + 1, i + 1, i + side, i + side + 1);
      }
    }

    const shape = new T.InstancedBufferGeometry();
    shape.setIndex(index);
    const changing = (size) =>
      new T.BufferAttribute(new Float32Array(side * side * size), size).setUsage(
        T.DynamicDrawUsage,
      );
    shape.setAttribute('position', changing(3));
    shape.setAttribute('ground', changing(3));
    const sheets = SHEETS.flatMap((height, i) => [height, THICKNESS[i]]);
    shape.setAttribute('sheet', new T.InstancedBufferAttribute(new Float32Array(sheets), 2));
    shape.instanceCount = SHEETS.length;
    return shape;
  }

  /** "car" is the player's. */
  update(camera, car) {
    const [west, north] = this.city.def.bounds;
    const column = Math.round((camera.x - west) / CELL) - ACROSS / 2;
    const row = Math.round((camera.z - north) / CELL) - ACROSS / 2;
    if (column !== this.lastColumn || row !== this.lastRow) {
      this.lastColumn = column;
      this.lastRow = row;
      this.layOut(column, row);
    }

    const { width, length } = car.spec;
    const { heading, position } = car;
    const { car: place, carSize } = this.material.uniforms;
    place.value.set(position[0], position[2], Math.sin(heading), Math.cos(heading));
    carSize.value.set(width / 2, length / 2, 0, 0);
  }

  /** Moves the piece by whole cells, so that its corners stay where they are on the ground. */
  layOut(firstColumn, firstRow) {
    const { ground, position } = this.shape.attributes;
    const [west, north] = this.city.def.bounds;
    let i = 0;
    for (let row = firstRow; row <= firstRow + ACROSS; row++) {
      for (let column = firstColumn; column <= firstColumn + ACROSS; column++) {
        const x = west + column * CELL;
        const z = north + row * CELL;
        const cell = this.cellAt(column, row, x, z);
        position.setXYZ(i, x, 0, z);
        if (cell < 0) {
          ground.setXYZ(i, 0, 0, 0);
        } else {
          ground.setXYZ(i, this.heights[cell], this.isOpen[cell], this.glow[cell]);
        }

        i++;
      }
    }

    position.needsUpdate = ground.needsUpdate = true;
  }

  /** Looks up a corner in the town only once. Returns -1 outside of it. */
  cellAt(column, row, x, z) {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) {
      return -1;
    }

    const cell = column + row * this.columns;
    if (this.heights[cell] === UNKNOWN) {
      this.heights[cell] = this.city.smooth(x, z);
      this.isOpen[cell] = this.city.inside(x, z) ? 0 : 1;
      this.glow[cell] = this.glowAt(x, z);
    }

    return cell;
  }

  glowAt(x, z) {
    let glow = 0;
    for (const [lampX, , lampZ] of this.lamps) {
      const near = 1 - Math.hypot(x - lampX, z - lampZ) / LAMP_REACH;
      glow += near > 0 ? near * near : 0;
    }

    return Math.min(1, glow);
  }

  dispose() {
    this.shape.dispose();
    this.material.dispose();
  }
}

export { GroundMist };
