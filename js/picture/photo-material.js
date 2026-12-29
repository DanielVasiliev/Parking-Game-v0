// The material of ground and walls: a photo texture with its relief, and a surface shader on top.

import { quality, textures } from './photo-textures.js';
import { withSurface } from './surfaces.js';

const T = THREE;

/**
 * "name" is that of the texture and "kind" that of the surface (see surfaces.js). "relief" is how
 * deep it looks; "options" go to the material and "flags" to the surface.
 */
function photoMaterial(name, kind, conditions, { flags, options, relief = 1 }) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    map: textures[name],
    normalMap: quality.relief ? textures[name + 'Relief'] : null,
    normalScale: new T.Vector2(relief, relief),
    ...options,
  });
  const { isSnowy, isWet } = conditions;
  return withSurface(material, kind, { skin: true, snow: isSnowy, wet: isWet, ...flags });
}

export { photoMaterial };
