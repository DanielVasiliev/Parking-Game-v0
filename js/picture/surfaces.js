// Teaches the materials of three.js about worn plaster, wet or snowy stone, dusty paint, old
// glass, and how much sky each spot of the street can see. The shader texts are in shader-code.js.

import { paintWear } from './paint-wear.js';
import { quality, textures } from './photo-textures.js';
import * as Code from './shader-code.js';
import { shaderValues } from './shader-values.js';

const include = (part) => `#include <${part}>`;

// Puts new text in the place of parts of a shader: { part: text }.
function change(shader, changes) {
  let changed = shader;
  for (const [part, text] of Object.entries(changes)) {
    changed = changed.replace(include(part), text);
  }

  return changed;
}

function valuesFor(kind, options) {
  switch (kind) {
    case 'plain':
      return Code.DETAIL;
    case 'paint':
      return Code.PAINT_VALUES;
    case 'pane':
      return Code.PANE_VALUES;
    default:
      return options.dust || options.settle ? '\nvarying vec3 vOwn;' : '';
  }
}

const glass = (shader) =>
  change(shader, { opaque_fragment: Code.GLASS_MIRROR, common: Code.GLASS_VALUES });

const pane = (shader) =>
  change(shader, { color_fragment: Code.ROOM, opaque_fragment: Code.PANE_MIRROR });

const wall = (shader) =>
  change(shader, {
    map_fragment: Code.COLOR.wall,
    color_fragment: '',
    normal_fragment_maps: Code.RELIEF,
  });

const ground = (shader) =>
  change(shader, {
    map_fragment: Code.COLOR.ground + Code.WEATHERED,
    color_fragment: '',
    roughnessmap_fragment: Code.WET_ROUGHNESS,
    normal_fragment_maps: Code.RELIEF,
  });

const paint = (shader) =>
  change(shader, {
    map_fragment: Code.COLOR.paint + Code.WEATHERED + Code.UNDER_SNOW,
    color_fragment: '',
    roughnessmap_fragment: Code.WET_ROUGHNESS,
    normal_fragment_maps: Code.RELIEF,
  });

const plain = (shader) =>
  change(shader, {
    map_fragment: Code.COLOR.plain + Code.WEATHERED,
    roughnessmap_fragment: Code.WET_ROUGHNESS,
    normal_fragment_maps: Code.RELIEF,
    emissivemap_fragment: Code.DETAIL_RELIEF,
  });

const car = (shader) => shader;

const KINDS = { car, glass, ground, paint, pane, plain, wall };

function fragmentShader(original, kind, options) {
  let shader = change(original, {
    common: include('common') + Code.HEAD + valuesFor(kind, options),
  });
  if (options.dust || options.settle) {
    shader = change(shader, {
      color_fragment: Code.dust(options.settle),
      roughnessmap_fragment: Code.DUST_ROUGHNESS,
    });
  }

  const mirroredInShade = kind === 'car' ? 'vec3(.75)' : 'uBounce*.45';
  return change(KINDS[kind](shader), { aomap_fragment: Code.skylight(mirroredInShade) });
}

const changeShader = (kind, options) => (shader) => {
  shaderValues.uDetailA.value = textures.detailA;
  shaderValues.uDetailB.value = textures.detailB;
  Object.assign(shader.uniforms, shaderValues);
  if (kind === 'wall') {
    Object.assign(shader.uniforms, {
      uPeel: { value: textures.peel },
      uBrick: { value: textures.brick },
      uPeelRelief: { value: textures.peelRelief },
      uBrickRelief: { value: textures.brickRelief },
    });
  }

  if (kind === 'paint') {
    shader.uniforms.uPaintWear = { value: paintWear() };
  }

  shader.vertexShader = change(shader.vertexShader, {
    common: Code.VERTEX_VALUES,
    project_vertex: Code.VERTEX_PLACE,
  });
  shader.fragmentShader = fragmentShader(shader.fragmentShader, kind, options);
};

// Options that switch parts of the shader on.
const SWITCHES = ['skin', 'floor', 'snow', 'wet', 'dust', 'loose', 'pond', 'ice'];

/**
 * Changes a material and gives it back. "kind" is wall, ground, paint (on the road, see js/scenery/road-paint.js), plain (only the colours of the
 * points), pane (old window glass), glass (shop windows) or car. Options:
 *   skin     the shape was made by Skin in js/scenery/skin.js
 *   floor    it lies on the ground: potholes, dirt along the walls
 *   snow, wet
 *   dust     paint of a car: road dust, and a clear coat that mirrors the street
 *   settle   snow settles on it, but no dust
 *   loose    gravel with a ragged edge
 *   pond     water; with "ice" it is frozen
 */
export function withSurface(material, kind = 'car', options = {}) {
  const switches = { [kind === 'wall' ? 'WALL' : 'OTHER']: '' };
  for (const option of SWITCHES) {
    if (options[option]) {
      switches[option.toUpperCase()] = '';
    }
  }

  if (quality.relief) {
    switches.RELIEF = '';
  }

  material.defines = { ...material.defines, ...switches };
  material.onBeforeCompile = changeShader(kind, options);
  material.customProgramCacheKey = () =>
    kind + Object.keys(switches) + (options.settle ? 'settle' : '');
  return material;
}
