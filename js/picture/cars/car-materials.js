// What the parts of a car are made of: paint, glass, chrome and so on. The names are those of the
// shapes in car-parts.js.

import { gloss } from '../gloss.js';
import { withSurface } from '../surfaces.js';

const T = THREE;

/** Only the player's Fiat needs the lining: inside the other models you see painted metal. */
function carMaterials({ look: { model } = {} } = {}) {
  const materials = {
    paint: new T.MeshStandardMaterial({
      roughness: 0.32,
      metalness: 0.15,
      envMapIntensity: 0.9,
      side: T.DoubleSide,
    }),
    glass: new T.MeshStandardMaterial({
      color: '#2a3a38',
      roughness: gloss(0.06, 0.03),
      metalness: gloss(0.1, 0.25),
      envMapIntensity: gloss(1.6, 2.6),
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    chrome: new T.MeshStandardMaterial({
      color: '#d8d6cf',
      roughness: gloss(0.16, 0.11),
      metalness: 1,
      envMapIntensity: gloss(1.25, 1.75),
    }),
    trim: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 }),
    seats: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    cabin: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      envMapIntensity: 0.4, // the sky does not get in
    }),
    head: new T.MeshStandardMaterial({
      color: '#fff7dc',
      emissive: '#ffe9b0',
      emissiveIntensity: 0,
    }),
    tail: new T.MeshStandardMaterial({
      color: '#7d1512',
      emissive: '#ff2a18',
      emissiveIntensity: 0,
    }),
  };
  for (const name of ['paint', 'glass', 'chrome', 'trim', 'seats']) {
    withSurface(materials[name], 'car', { dust: name === 'paint' });
    materials[name].userData.shiny = name !== 'seats'; // for reflections.js
  }

  if (!model || model === 'fiat500') {
    lineWithCloth(materials.paint);
  }

  showSkyAtSlant(materials.glass);
  return materials;
}

/** Replaces one more piece of a material's shader, after the changes it already has. */
function changeShader(material, key, from, to) {
  const { customProgramCacheKey, onBeforeCompile } = material;
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(from, to);
  };

  material.customProgramCacheKey = () => customProgramCacheKey.call(material) + key;
}

/** Seen from inside, the body is lined with dark cloth. */
function lineWithCloth(paint) {
  changeShader(
    paint,
    'lined',
    '#include <color_fragment>',
    '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.13, .1, .075);',
  );
}

/** Glass is clearest when you look straight at it and shows the sky at a slant. */
function showSkyAtSlant(glass) {
  changeShader(
    glass,
    'clear',
    '#include <opaque_fragment>',
    `
      {
        float slant = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.),
            shine = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.33));
        diffuseColor.a = clamp(mix(opacity, .75, slant)
            + shine * ${gloss(0.5, 0.85).toFixed(3)}, 0., .93);
      }
      #include <opaque_fragment>
    `,
  );
}

export { carMaterials };
