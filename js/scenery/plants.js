// Plants: small cards with drawn leaves instead of solid shapes. A tuft is lit as one soft ball, so
// that it reads as foliage.

import { withSurface } from '../picture/surfaces.js';
import { COLUMNS, PICTURES, ROWS, leafSheet } from './leaf-pictures.js';
import { blowInWind } from './wind.js';

const T = THREE;
const GROVE_CELL = 30; // metres
const SNOW = { r: 0.75, g: 0.8, b: 0.84 };
const UP = new T.Vector3(0, 1, 0);
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
// How far the wind moves each kind of leaf.
const GIVE = {
  ivy: 0.3,
  broad: 0.75,
  small: 0.5,
  strand: 1.1,
  bloom: 0.45,
  grass: 0.7,
  posy: 0.45,
};
// The same for whole twigs of trees. Those of cypresses stand close and stiff.
const TREE_GIVE = { oak: 0.9, plane: 1.15, needles: 0.6, cypress: 0.5 };

class Leaves {
  constructor(random, isSnowy) {
    this.random = random;
    this.isSnowy = isSnowy;
    this.isSheltered = false; // no wind, for plants behind glass
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.gives = []; // how far the wind moves each point, and its rhythm
    this.triangles = [];
  }

  /** A direction within a box around 0, 0, 0. */
  anyDirection(lowestUp = 0.5) {
    return new T.Vector3(this.random() - 0.5, this.random() - lowestUp, this.random() - 0.5);
  }

  /**
   * A tuft at x, y, z: a few cards turned every way inside a ball. "kind" is one of PICTURES. "out"
   * lays them flat against a wall, and "core" is the middle of a whole crown, so that it is lit as
   * one volume.
   */
  add(x, y, z, radius, color, kind = 'ivy', cards = 4, out = null, core = null) {
    const tone = new T.Color(color);
    const tuft = { x, y, z, radius, tone, kind, out, core };
    for (let i = 0; i < cards; i++) {
      this.addCard(tuft, this.directionsOf(kind, out, core));
    }

    return this;
  }

  /** Where a card faces, and which way is right and up on it. */
  directionsOf(kind, out, core) {
    const facing = this.anyDirection(0.35);
    facing.y *= 0.8;
    facing.normalize();
    if (out) {
      facing
        .multiplyScalar(core ? 1 : 0.75)
        .addScaledVector(out, 0.9)
        .normalize();
    }

    const right = this.anyDirection().cross(facing).normalize();
    if (kind === 'strand') {
      facing.set((this.random() - 0.5) * 0.5, 0, (this.random() - 0.5) * 0.5);
      facing.add(out).normalize();
      return { facing, right: right.crossVectors(UP, facing).normalize(), up: UP };
    }

    if (kind === 'grass') {
      facing.set(this.random() - 0.5, 0, this.random() - 0.5).normalize();
      return { facing, right: right.crossVectors(UP, facing), up: UP };
    }

    return { facing, right, up: new T.Vector3().crossVectors(facing, right) };
  }

  addCard({ x, y, z, radius, tone, kind, out, core }, { facing, right, up }) {
    const size = radius * (1.15 + this.random() * 0.4);
    const light = 0.8 + this.random() * 0.35;
    const middle = new T.Vector3(x, y, z).addScaledVector(facing, radius * 0.35);
    const lightFrom = core || { x, y: y - radius * 0.6, z };
    const [left, bottom] = PICTURES[kind];
    const give = this.giveOf(kind, y, out);
    const rhythm = this.rhythmAt(x, z);
    const first = this.positions.length / 3;
    const point = new T.Vector3();
    for (const [across, above] of CORNERS) {
      point
        .copy(middle)
        .addScaledVector(right, across * size)
        .addScaledVector(up, above * size);
      this.positions.push(point.x, point.y, point.z);
      const normal = point.sub(lightFrom).normalize();
      if (out && !core) {
        normal.multiplyScalar(0.55).addScaledVector(out, 0.8).normalize();
      }

      this.normals.push(normal.x, normal.y, normal.z);
      this.gives.push(give * looseness(kind, above), rhythm + across * above * 0.06);
      this.uvs.push(
        left + ((across + 1) / 2 / COLUMNS) * 0.985 + 0.002,
        bottom + ((above + 1) / 2 / ROWS) * 0.985 + 0.0025,
      );
      const snow = this.isSnowy ? Math.max(0, normal.y) * 0.75 : 0;
      const shade = light * (0.72 + 0.28 * (normal.y * 0.5 + 0.5));
      this.colors.push(
        tone.r * shade * (1 - snow) + SNOW.r * snow,
        tone.g * shade * (1 - snow) + SNOW.g * snow,
        tone.b * shade * (1 - snow) + SNOW.b * snow,
      );
    }

    this.triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /**
   * A twig of a tree that begins at "place" and grows along a direction. "normal" is where its light
   * comes from, "light" how much of it, and "facing" where the card looks if that matters.
   */
  addSpray(place, { along, color, facing, kind, light, normal, size }) {
    const looks = facing ? facing.clone() : normal.clone().multiplyScalar(0.8);
    looks.x += (this.random() - 0.5) * 1.1;
    looks.y += (this.random() - 0.5) * 0.9;
    looks.z += (this.random() - 0.5) * 1.1;
    const right = new T.Vector3().crossVectors(along, looks).normalize();
    const [left, bottom] = PICTURES[kind];
    const first = this.positions.length / 3;
    const rhythm = this.rhythmAt(place.x, place.z);
    const snow = this.isSnowy ? Math.max(0, normal.y + 0.15) * 0.8 : 0;
    const give = TREE_GIVE[kind];
    for (const [across, above] of CORNERS) {
      const up = (above + 1) * size;
      this.positions.push(
        place.x + right.x * across * size + along.x * up,
        place.y + right.y * across * size + along.y * up,
        place.z + right.z * across * size + along.z * up,
      );
      this.normals.push(normal.x, normal.y, normal.z);
      this.gives.push(give, rhythm + across * above * 0.06);
      this.uvs.push(
        left + ((across + 1) / 2 / COLUMNS) * 0.985 + 0.002,
        bottom + ((above + 1) / 2 / ROWS) * 0.985 + 0.0025,
      );
      this.colors.push(
        color.r * light * (1 - snow) + SNOW.r * snow,
        color.g * light * (1 - snow) + SNOW.g * snow,
        color.b * light * (1 - snow) + SNOW.b * snow,
      );
    }

    this.triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /** Leaves that lie on the ground around x, y, z. */
  addFlat([x, y, z], size, color) {
    const angle = this.random() * 6.283;
    const right = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const { isSheltered } = this;
    this.isSheltered = true;
    const tuft = { x, y, z, radius: size, tone: new T.Color(color), kind: 'fallen' };
    this.addCard(tuft, { facing: UP, right, up: new T.Vector3().crossVectors(UP, right) });
    this.isSheltered = isSheltered;
  }

  /** Looks like chance, but is the same each time. */
  rhythmAt(x, z) {
    return Math.abs(Math.sin(this.triangles.length * 12.9898 + x * 7.1 + z * 3.3) * 43758.5) % 1;
  }

  giveOf(kind, y, out) {
    if (this.isSheltered) {
      return 0;
    }

    return GIVE[kind] * (out && kind !== 'strand' ? 0.6 : 1);
  }

  mesh() {
    if (!this.triangles.length) {
      return null;
    }

    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2));
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    shape.setAttribute('give', new T.Float32BufferAttribute(this.gives, 2));
    shape.setIndex(this.triangles);
    const mesh = new T.Mesh(shape, leafMaterial());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.shared = 'map';
    mesh.customDepthMaterial = blowInWind(
      new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        map: leafSheet(),
        alphaTest: 0.4,
      }),
    ); // so that the shadow moves the same way
    return mesh;
  }
}

/** A strand hangs from its top and grass stands on its foot, so those ends stay in place. */
function looseness(kind, above) {
  if (kind === 'strand') {
    return (1 - above) / 2;
  }

  return kind === 'grass' ? (1 + above) / 2 : 1;
}

// Both sides of a card share the soft normal of the tuft.
const SOFT_NORMAL = `
  #include <normal_fragment_begin>
  normal = normalize(vNormal);
`;
// The twigs of trees are in the lowest row of the sheet. They fade out when they are seen from the
// side. From far away the picture gets blurred: there the dark between the leaves would mix into
// their color, and the thin ones would vanish, so both are made up for.
const LEAF_EDGE = `
  bool isTree_ = vMapUv.y < 1. / 3.;
  if (isTree_) {
    vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    vec2 texel_ = vMapUv * vec2(textureSize(map, 0));
    float blur_ = max(0., .5 * log2(max(dot(dFdx(texel_), dFdx(texel_)),
        dot(dFdy(texel_), dFdy(texel_)))));
    diffuseColor.rgb /= mix(1., max(diffuseColor.a, .3), .5);
    diffuseColor.a *= 1. + blur_ * .12;
    diffuseColor.a *= smoothstep(.16, .46, abs(dot(flat_, normalize(vViewPosition))));
  }
  float edge_ = clamp((diffuseColor.a - .4) / max(fwidth(diffuseColor.a), .001) + .5, 0.,
      1.);
  if (edge_ < .06) discard;
`;
// Leaves of trees let the sun through: against the light they glow yellow-green. "directLight" is
// the sun, after its shadow.
const SHINE_THROUGH = `
  #include <lights_fragment_end>
  if (isTree_) {
    // The soft normals often look away from the camera. That would mirror the whole sky.
    reflectedLight.directSpecular *= .25;
    reflectedLight.indirectSpecular *= .12;
    // Whoever looks up into a crown sees the shaded side of the leaves.
    reflectedLight.directDiffuse *= mix(.38, 1.,
        smoothstep(-.7, .15, dot(normal, normalize(vViewPosition))));
  }
  #if NUM_DIR_LIGHTS > 0
  if (isTree_) {
    float against_ = pow(clamp(dot(directLight.direction, -normalize(vViewPosition)), 0., 1.), 3.);
    float away_ = clamp(.35 - .65 * dot(normal, directLight.direction), 0., 1.);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.1, .5) * directLight.color
        * (away_ * .13 + against_ * .13);
  }
  #endif
`;

function leafMaterial() {
  const material = withSurface(
    new T.MeshStandardMaterial({
      map: leafSheet(),
      vertexColors: true,
      alphaTest: 0.4,
      side: T.DoubleSide,
      roughness: 0.78,
      alphaToCoverage: true,
    }),
    'car',
  );
  const { customProgramCacheKey, onBeforeCompile } = material;
  material.onBeforeCompile = (shader) => {
    onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', SOFT_NORMAL)
      .replace('#include <alphatest_fragment>', LEAF_EDGE)
      .replace('#include <lights_fragment_end>', SHINE_THROUGH)
      .replace('#include <dithering_fragment>', 'gl_FragColor.a = edge_;');
  };

  material.customProgramCacheKey = () => customProgramCacheKey() + 'leaf';
  return blowInWind(material);
}

/** The same for a whole town: one mesh for each square of it, so what is out of sight costs nothing. */
class Grove {
  constructor(random, isSnowy) {
    this.random = random;
    this.isSnowy = isSnowy;
    this.cells = new Map();
  }

  /** Takes what Leaves.add takes. */
  add(x, y, z, ...tuft) {
    const cell = `${Math.floor(x / GROVE_CELL)},${Math.floor(z / GROVE_CELL)}`;
    if (!this.cells.has(cell)) {
      this.cells.set(cell, new Leaves(this.random, this.isSnowy));
    }

    this.cells.get(cell).add(x, y, z, ...tuft);
    return this;
  }

  meshes() {
    return [...this.cells.values()].map((leaves) => leaves.mesh()).filter(Boolean);
  }
}

export { Grove, Leaves };
