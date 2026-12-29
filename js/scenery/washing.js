// Washing on a line: cloth that hangs in folds from its pegs. The breeze is added in the shader,
// stronger towards the hem.

import { MATERIAL } from '../picture/materials.js';
import { withSurface } from '../picture/surfaces.js';
import { breezeTime } from './breeze.js';

const T = THREE;
const FULL_TURN = 6.283;
const SWAY = `
  #include <begin_vertex>
  {
    float hang = clamp(uv.y, 0., 1.5),
        at = modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3 + position.x * 2.2;
    float gust = .6 + .4 * sin(uTime * .37 + modelMatrix[3].z);
    transformed.z += hang * hang * (.07 * sin(uTime * 1.35 + at)
        + .03 * sin(uTime * 2.7 + at * 2.1 + position.y * 3.)) * gust + hang * .03 * gust;
  }
`;
let material = null;

function clothMaterial() {
  if (material) {
    return material;
  }

  material = withSurface(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide }),
    'plain',
  );
  const { customProgramCacheKey, onBeforeCompile } = material;
  material.onBeforeCompile = (shader) => {
    onBeforeCompile(shader);
    shader.uniforms.uTime = breezeTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', SWAY);
  };

  material.customProgramCacheKey = () => customProgramCacheKey() + 'linen';
  return material;
}

/**
 * A piece of cloth from ready lists. The uvs are [across, length hanging free] in metres, which
 * the breeze needs.
 */
function clothFrom({ colors, positions, triangles, uvs }) {
  const shape = new T.BufferGeometry();
  const materials = new Array(positions.length / 3).fill(MATERIAL.cloth);
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  shape.setAttribute('stuff', new T.Uint8BufferAttribute(materials, 1));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  const cloth = new T.Mesh(shape, clothMaterial());
  cloth.castShadow = cloth.receiveShadow = true;
  return cloth;
}

/** Which bits of the rectangle belong to the thing: x and y go from 0 to 1. */
function isCloth(kind, x, y) {
  const fromMiddle = Math.abs(x - 0.5) * 2;
  if (kind === 'shirt') {
    return y < 0.36 || fromMiddle < 0.6; // the sleeves end higher up
  }

  return kind !== 'socks' || fromMiddle > 0.12; // the gap between the two
}

const isStripe = (y) => (y > 0.8 && y < 0.86) || (y > 0.89 && y < 0.92);

/** "kind" is sheet, shirt, towel or socks. It hangs down from y = 0, starting at x = 0. */
function washing(kind, width, random, color) {
  // How far each hangs down, in metres. Both throws of the dice are always made.
  const lengths = {
    sheet: 1.05 + random() * 0.35,
    shirt: 0.74,
    towel: 0.72 + random() * 0.25,
    socks: 0.36,
  };
  const length = lengths[kind];
  const columns = kind === 'sheet' ? 22 : 12;
  const rows = 10;
  const tone = new T.Color(color);
  const stripe = new T.Color(color).multiplyScalar(kind === 'towel' ? 0.62 : 1);
  const wideFolds = 3 + random() * 2;
  const smallFolds = 7 + random() * 3;
  const start = random() * 6;
  const cloth = { colors: [], positions: [], triangles: [], uvs: [] };
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const x = column / columns;
      const y = row / rows;
      const fold =
        Math.sin(x * wideFolds * FULL_TURN + start) * 0.7 +
        Math.sin(x * smallFolds * FULL_TURN + start * 2) * 0.35;
      const sag = 0.05 * (1 - y) * Math.sin(x * Math.PI);
      const hem = y > 0.97 || y < 0.03 ? 0.08 : 0;
      const light = 0.88 + 0.12 * fold - hem;
      const { b, g, r } = kind === 'towel' && isStripe(y) ? stripe : tone;
      cloth.positions.push(x * width, -y * length - sag, fold * (0.012 + 0.05 * y));
      cloth.uvs.push(x, y * length);
      cloth.colors.push(r * light, g * light, b * light);
      if (
        row < rows &&
        column < columns &&
        isCloth(kind, (column + 0.5) / columns, (row + 0.5) / rows)
      ) {
        const above = row * (columns + 1) + column;
        const below = above + columns + 1;
        cloth.triangles.push(above, below, above + 1, above + 1, below, below + 1);
      }
    }
  }

  return clothFrom(cloth);
}

export { clothFrom, washing };
