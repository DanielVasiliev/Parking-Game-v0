// Draws the cypresses and umbrella pines behind the houses, see js/town/background-trees.js.

import { dice } from '../../numbers.js';
import { Shapes } from '../../picture/shapes.js';
import { groups } from '../../town/background-trees.js';
import { Leaves } from '../plants.js';
import { growCypress } from './cypress.js';
import { growPine } from './pine.js';
import { Wood } from './wood.js';

const T = THREE;
const COARSENESS = 2.2; // nobody sees them from close by

function makeGroup(trees, city, material, isSnowy) {
  const [first] = trees;
  const random = dice(Math.round(9000 + first.x * 13 + first.z * 7));
  const leaves = new Leaves(random, isSnowy);
  const wood = new Wood();
  const inside = new Wood();
  for (const { height, kind, radius, x, z } of trees) {
    const foot = new T.Vector3(x, city.smooth(x, z), z);
    const tree = { coarseness: COARSENESS, foot, height, radius };
    const grow = kind === 'pine' ? growPine : growCypress;
    grow(tree, { inside, leaves, random, wood });
  }

  const shapes = new Shapes().join(wood.geometry()).join(inside.geometry(0));
  const mesh = new T.Mesh(shapes.geometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.add(leaves.mesh());
  mesh.userData.isTall = true;
  return mesh;
}

/** One mesh for each group. */
const makeBackgroundTrees = (city, material, isSnowy) =>
  groups.map((trees) => makeGroup(trees, city, material, isSnowy));

export { makeBackgroundTrees };
