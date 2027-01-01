// How people look: eight detailed figures made by tools/people.mjs, each with a near and a far
// version, and the dye on their clothes. They all share one picture, textures/people.webp. The
// women at the windows have a file and a picture of their own, made by tools/window-women.mjs.

import { fetchModel } from '../picture/cars/car-files.js';
import { withSurface } from '../picture/surfaces.js';
import { armOf, loadArms } from './arm-models.js';

const T = THREE;

// The figure and the dye for each "look" of a person. Sizes are in person.js.
const LOOKS = [
  { figure: 0 },
  { figure: 1 },
  { figure: 2 },
  { figure: 3 },
  { figure: 4 },
  { figure: 5 },
  { figure: 6 },
  { figure: 1, dye: '#c9d2b4' },
  { figure: 7 },
  { figure: 4, dye: '#7d9cb0' },
  { figure: 5, dye: '#566a94', isOfficer: true },
];
// What people wear who work in the street. These have numbers of their own, from UNIFORM on, so that everybody else
// keeps their clothes when one is added.
const UNIFORM = 1000;
const UNIFORMS = [
  { figure: 3, dye: '#e6dcc4' },
  { figure: 3, dye: '#5a7391' },
  // the electricity company
  { figure: 3, dye: '#a8743c' },
  { figure: 1, dye: '#a8743c' },
  { figure: 3, dye: '#d9cba6' },
  { figure: 5, dye: '#9db2ec' }, // postmen, see traffic/mail-van.js
  { figure: 1, dye: '#8d99ab' },
];
// Those who only work in a shop. They have names, so that the number of LOOKS stays as it is: who in
// the street looks like whom depends on it. "jacket" brightens the cloth above the hips.
const STAFF_LOOKS = {
  barber: { figure: 5, dye: '#77757c', jacket: [2.5, 2.9, 3.5] },
  clerk: { figure: 5, dye: '#8a93a8' }, // at the post office
};
// The women at the windows, see window-life-view.js. Each has a face and a hairstyle of her own.
const AT_WINDOWS = [
  { figure: 0 },
  { figure: 1, dye: '#dcb878' },
  { figure: 2 },
  { figure: 3, dye: '#8fb0c4' },
];
const HAIR_PICTURE = [512 / 1536, 0, 1024 / 1536, 512 / 1280]; // in window-women.webp
const HIPS = 0.8; // metres above the ground
const SKIN = [0.86, 0.71, 0.6]; // a little warmer than in the picture
const UNIFORM_TROUSERS = [1.6, 1.75, 1.9];

// Filled in by "load": the picture, and { joints, levels, sex, arm } for each look. "arm" is a detailed one
// from arm-models.js, for those who have one. "levels" are the
// shapes, the near one first.
let loaded = null;
let material = null;

async function loadPicture(file) {
  const response = await fetch(window.fresh(file));
  if (!response.ok) {
    throw new Error(`${file} ${response.status}`);
  }

  const options = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const texture = new T.Texture(await createImageBitmap(await response.blob(), options));
  texture.flipY = false;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The file starts with the length of a table of contents in JSON; the numbers follow it. */
function readTable(file) {
  const length = new DataView(file).getUint32(0, true);
  const table = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
  return { people: table.people, start: 4 + length };
}

/** One figure in one level of detail. The letters are those of tools/people.mjs. */
function readShape(file, start, level) {
  const { vertices, indices, p, n, u, b, w, i, k } = level;
  const bytes = (offset, count) => new Uint8Array(file, start + offset, count);
  const places = new Int16Array(file, start + p, vertices * 3);
  const normals = new T.InterleavedBuffer(new Int8Array(file, start + n, vertices * 4), 4);
  const shape = new T.BufferGeometry();
  const add = (name, attribute) => shape.setAttribute(name, attribute);
  add(
    'position',
    new T.BufferAttribute(
      Float32Array.from(places, (value) => value / 12000),
      3,
    ),
  );
  add('normal', new T.InterleavedBufferAttribute(normals, 3, 0, true));
  add('uv', new T.BufferAttribute(new Uint16Array(file, start + u, vertices * 2), 2, true));
  add('skinIndex', new T.BufferAttribute(bytes(b, vertices * 4), 4));
  add('skinWeight', new T.BufferAttribute(bytes(w, vertices * 4), 4, true));
  shape.setIndex(new T.BufferAttribute(new Uint16Array(file, start + i, indices), 1));
  shape.userData.cloth = bytes(k, vertices); // 1 where clothes can be dyed
  return shape;
}

/** Colours for a look: the dye, warmer skin, and shade under chins, arms and hems. */
function dyed(shape, { dye = '#ffffff', isOfficer, jacket }) {
  const { r, g, b } = new T.Color(dye);
  const { cloth } = shape.userData;
  const { normal, position } = shape.attributes;
  // Whole bytes can only darken the picture.
  const colours = jacket
    ? new Float32Array(cloth.length * 4).fill(1)
    : new Uint8Array(cloth.length * 4).fill(255);
  const full = jacket ? 1 : 255;
  cloth.forEach((isCloth, i) => {
    const y = position.getY(i);
    const isAtSide = Math.abs(position.getX(i)) > 0.13;
    const isNeck = y > 1.36 && y < 1.5 && position.getZ(i) < 0.02 && !isCloth;
    const isUnderArm = isAtSide && y > 0.85 && y < 1.32;
    const isTrousers = isOfficer && y < 0.92 && y > 0.6 && isAtSide;
    const light =
      (0.74 + 0.26 * Math.min(1, Math.max(0, normal.getY(i) + 0.85))) *
      (isNeck ? 0.72 : 1) *
      (isUnderArm ? 0.9 : 1);
    const plain = isTrousers ? UNIFORM_TROUSERS : SKIN;
    const colour = isCloth ? (jacket && y > HIPS ? jacket : [r, g, b]) : plain;
    colours.set(
      colour.map((value) => value * light * full),
      i * 4,
    );
  });
  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setIndex(shape.index);
  result.userData.cloth = cloth;
  const buffer = new T.InterleavedBuffer(colours, 4);
  result.setAttribute('color', new T.InterleavedBufferAttribute(buffer, 3, 0, true));
  return result;
}

/** Gives the function that turns a look into { joints, levels, sex }, with the figures of a file. */
function dresser(file) {
  const { people, start } = readTable(file);
  const figures = people.map(({ joints, levels, sex }) => ({
    joints,
    sex,
    shapes: levels.map((level) => readShape(file, start, level)),
  }));
  return (look) => {
    const { joints, sex, shapes } = figures[look.figure];
    return { joints, sex, levels: shapes.map((shape) => dyed(shape, look)) };
  };
}

/** Without the files the game goes on without people. */
async function load() {
  try {
    const [file, picture, atWindows] = await Promise.all([
      fetchModel('people'),
      loadPicture('textures/people.webp'),
      loadWomen(),
      loadArms(loadPicture),
    ]);
    const dress = dresser(file);
    const staff = Object.entries(STAFF_LOOKS).map(([name, look]) => [name, dress(look)]);
    loaded = {
      picture,
      looks: LOOKS.map((look) => ({ ...dress(look), arm: armOf(look.figure) })),
      uniforms: UNIFORMS.map(dress),
      staff: Object.fromEntries(staff),
      atWindows,
    };
  } catch (error) {
    console.warn('People missing:', error);
  }
}

/** The women at the windows. Without their files nobody comes to the windows. */
async function loadWomen() {
  try {
    const [file, own] = await Promise.all([
      fetchModel('window-women'),
      loadPicture('textures/window-women.webp'),
    ]);
    const shared = womenMaterial(own);
    return AT_WINDOWS.map(dresser(file)).map((look) => ({ ...look, material: shared }));
  } catch (error) {
    console.warn('Women at the windows missing:', error);
    return [];
  }
}

const areLoaded = () => !!loaded;

/**
 * { joints, levels, sex, arm } of a look: any number will do, they start again after the last one. Or a
 * name from STAFF_LOOKS.
 */
const lookOf = (look) =>
  loaded.staff[look] ??
  (look >= UNIFORM ? loaded.uniforms[look - UNIFORM] : loaded.looks[look % LOOKS.length]);

const picture = () => loaded.picture;

const skinMaterial = (map) =>
  withSurface(
    new T.MeshStandardMaterial({
      map,
      vertexColors: true,
      roughness: 0.82,
      alphaTest: 0.45,
      side: T.DoubleSide,
    }),
    'car',
  );

/** The material of everybody. */
const peopleMaterial = () => (material ??= skinMaterial(loaded.picture));

/** The same with a sheen on the hair: the light strands shine, the dark ones between them don't. */
function womenMaterial(map) {
  const result = skinMaterial(map);
  const plain = result.onBeforeCompile;
  const [left, top, right, bottom] = HAIR_PICTURE.map((value) => value.toFixed(4));
  result.onBeforeCompile = (shader, renderer) => {
    plain(shader, renderer);
    // Seen at a flat angle everything mirrors the sky. Single strands would glitter there.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        bool isHair = vMapUv.x > ${left} && vMapUv.x < ${right} && vMapUv.y > ${top} && vMapUv.y < ${bottom};
        if (isHair) {
          float strand = smoothstep(.004, .05, sampledDiffuseColor.g);
          roughnessFactor = mix(.95, .5, strand);
          diffuseColor.rgb = diffuseColor.rgb * 1.5 + vec3(.004, .0035, .003); // or it's lost in a dark room
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        if (isHair) material.specularF90 = .12;`,
      );
  };

  result.customProgramCacheKey = () => 'women at the windows';
  return result;
}

/** 'm' or 'f', as the voices in sounds/ are marked. */
const sexOf = (look) => (loaded && lookOf(look).sex === 'female' ? 'f' : 'm');

/** The women at the windows, as Figure takes them. */
const women = () => loaded?.atWindows ?? [];

/**
 * The same for the driver whose elbow lies in the open window: what is outside the door and lower
 * than its edge isn't drawn, so an arm on its way in sinks behind the door instead of coming
 * through it. "edge" is [side, height] in the space of the car.
 */
function behindDoor([side, height], material = peopleMaterial()) {
  const result = material.clone();
  result.onBeforeCompile = (shader, renderer) => {
    material.onBeforeCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInCar;')
      .replace('#include <project_vertex>', 'vInCar = transformed.xy;\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInCar;')
      .replace(
        '#include <clipping_planes_fragment>',
        `if (vInCar.x < ${(-side).toFixed(4)} && vInCar.y < ${height.toFixed(4)}) discard;
        #include <clipping_planes_fragment>`,
      );
  };

  result.customProgramCacheKey = () => `${material.customProgramCacheKey()}door${side},${height}`;
  return result;
}

export { behindDoor, areLoaded, peopleMaterial, load, lookOf, picture, sexOf, women };
