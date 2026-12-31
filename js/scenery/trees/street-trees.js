// The trees that stand in the squares, each in a patch of earth or in a round stone bed with flowers.

import { anyOf } from '../../numbers.js';
import { growBroadTree } from './broad-trees.js';
import { growCypress } from './cypress.js';
import { growPine } from './pine.js';
import { Wood } from './wood.js';

const T = THREE;
const FULL_TURN = 6.283;
const PATCH = 0.62; // metres, the radius of the earth round a trunk
const EARTH = '#5a4a36';
const EDGE_STONE = '#a59a84';
const FALLEN = ['#a8924e', '#8f7a3f', '#7f8a48', '#b08a4a'];
// How often the first trees threw the dice of the whole town, in the order they stand in the
// street. The same is thrown for them today, so that all pots and washing lines look as before.
const FORMER_THROWS = [
  8976, 6316, 6317, 6316, 6315, 6321, 9068, 6310, 6313, 8972, 6319, 6320, 6325, 6320, 6307, 9086,
  6311,
];
// The edge of the bed as [radius, height], from the inside to the outside.
const BED_RIM = [
  [1.62, 0.3],
  [1.62, 0.44],
  [1.66, 0.47],
  [1.88, 0.47],
  [1.92, 0.44],
  [1.9, 0.36],
  [1.84, 0.33],
  [1.86, -0.3],
];

const GROW = {
  plane: (tools) => growBroadTree('plane', tools),
  oak: (tools) => growBroadTree('oak', tools),
  pine: (tools) => growPine({ foot: new T.Vector3(), height: 9.5, radius: 2.7 }, tools),
  cypress: (tools) =>
    growCypress({ foot: new T.Vector3(), height: 9 + tools.random() * 1.6, radius: 0.78 }, tools),
};

function skipFormerThrows(townDice, whichTree) {
  for (let i = FORMER_THROWS[whichTree] ?? 0; i > 0; i--) {
    townDice();
  }
}

/** The kind comes from js/town/town-things.js. */
function grow(shapes, { leaves, prop, random }) {
  const wood = new Wood();
  const inside = new Wood();
  GROW[prop.kind]({ inside, leaves, random, wood });
  shapes.join(wood.geometry());
  if (inside.triangles.length) {
    shapes.join(inside.geometry(0));
  }
}

/** Stones set in a ring, level with the street, and earth with a few fallen leaves in it. */
function tree(shapes, options) {
  const { leaves, prop, random } = options;
  grow(shapes, options);
  shapes.madeOf('stone');
  shapes.disc(0, -0.03, 0, PATCH + 0.12, 0.11, EDGE_STONE, 'y', 20);
  shapes.madeOf();
  shapes.disc(0, -0.02, 0, PATCH, 0.12, EARTH, 'y', 20);
  if (prop.kind === 'plane' || prop.kind === 'oak') {
    for (let i = 0; i < 14; i++) {
      const angle = random() * FULL_TURN;
      const out = 0.3 + random() * 0.9;
      const place = [Math.cos(angle) * out, 0.055 + i * 0.001, Math.sin(angle) * out];
      leaves.addFlat(place, 0.24 + random() * 0.12, anyOf(FALLEN, random));
    }
  }
}

function bed(shapes, options) {
  const { leaves, random } = options;
  const rim = BED_RIM.map(([radius, height]) => new T.Vector2(radius, height)).reverse();
  shapes.madeOf('stone').add(new T.LatheGeometry(rim, 36), '#b3a88f').madeOf();
  shapes.disc(0, 0.33, 0, 1.64, 0.1, '#5a4a36', 'y', 30);
  grow(shapes, options);
  for (let i = 0; i < 90; i++) {
    const angle = random() * FULL_TURN;
    const radius = Math.sqrt(random()) * 1.5;
    if (radius > 0.3) {
      leaves.add(
        Math.cos(angle) * radius,
        0.42 + random() * 0.12,
        Math.sin(angle) * radius,
        0.1 + random() * 0.08,
        anyOf(['#6b8349', '#7a8f52', '#5d7741'], random),
        'grass',
        2,
      );
    }
  }

  for (let i = 0; i < 26; i++) {
    const angle = random() * FULL_TURN;
    const radius = 1.05 + random() * 0.42;
    leaves.add(
      Math.cos(angle) * radius,
      0.5 + random() * 0.12,
      Math.sin(angle) * radius,
      0.07 + random() * 0.03,
      anyOf(['#d8505a', '#e0b83a', '#e8e0d0'], random),
      'bloom',
      2,
    );
  }
}

export { bed, skipFormerThrows, tree };
