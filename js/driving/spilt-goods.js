// What falls off a market stall or out of a crate when it goes over: the trays slide off, and part
// of what is in them rolls away. scenery/market-goods.js draws the pieces.

import { HITS } from './crash-shapes.js';
import { turnVector, uprightness } from './rapier-turns.js';

const MOST_PIECES = 170; // on the ground at once; stalls after that keep the small things

// What rolls out of each tray: how many, half sizes, kilograms.
const ROLLING = {
  frutta: [4, [0.068, 0.068, 0.068], 0.2],
  verdura: [2, [0.092, 0.068, 0.085], 0.3],
  formaggi: [1, [0.14, 0.046, 0.14], 2],
  pane: [2, [0.12, 0.07, 0.08], 0.4],
  pesce: [2, [0.15, 0.036, 0.045], 0.5],
  crate: [5, [0.065, 0.065, 0.065], 0.2],
};

/** Eight trays on a stall in two rows, the back row on a step. */
function traysOf(goods) {
  const isCloth = goods === 'panni';
  const isPail = goods === 'fiori';
  const halfSizes = (row) => {
    if (isCloth) {
      return [0.21, 0.1, 0.16];
    }

    return isPail ? [0.12, 0.2, 0.12] : [0.275, row ? 0.1 : 0.055, 0.21];
  };

  return [0, 1].flatMap((row) =>
    [0, 1, 2, 3].map((column) => ({
      variety: column * 2 + row * 3,
      back: row,
      at: [(column - 1.5) * 0.6, row ? 0.81 : 0.765, -0.27 + row * 0.48],
      half: halfSizes(row),
      mass: isCloth || isPail ? 3 : 5,
    })),
  );
}

/** What is in a thing: a kind of market goods, 'crate' for loose fruit, or null for nothing. */
function goodsIn({ kind, prop }) {
  if (kind === 'stall') {
    return prop.goods;
  }

  return prop?.fill && !prop.bottles && !prop.plant ? 'crate' : null;
}

/** Empties a thing that has been hit, once. "item" is its entry in loose.items, see crash.js. */
function spill(loose, { obstacle, rigid }) {
  const goods = goodsIn(obstacle);
  const isFull = goods && !obstacle.spilt;
  if (!isFull || (goods === 'crate' && uprightness(rigid.rotation()) > 0.8)) {
    return;
  }

  obstacle.spilt = true;
  const drop = (piece) => dropPiece(loose, { ...piece, goods, from: obstacle });
  const dropRolling = (x, y, z, variety) => {
    const [count, half, mass] = ROLLING[goods] || [0];
    for (let i = 0; i < count && loose.pieces.length < MOST_PIECES; i++) {
      const row = i === 4 ? 0 : i > 1 ? 0.1 : -0.1;
      const at = [x + ((i % 2) - 0.5) * 0.2, y + half[1] + 0.01, z + row];
      drop({ kind: 'loose', at, half, mass, variety });
    }
  };

  if (goods === 'crate') {
    dropRolling(0, 0.36, 0, 0);
    return;
  }

  for (const { at, back, half, mass, variety } of traysOf(goods)) {
    drop({ kind: 'tray', at, half, mass, variety, back });
    dropRolling(at[0], at[1] + half[1] * 2 + 0.02, at[2], variety);
  }
}

/** Adds one piece at a place in the space of the thing it falls from, moving along with it. */
function dropPiece(loose, { at, from, goods, half, kind, mass, variety, back }) {
  const { rapier, pieces, world } = loose;
  const { rigid: parent } = from.loose;
  const origin = parent.translation();
  const turn = parent.rotation();
  const speed = parent.linvel();
  const spin = parent.angvel();
  const [x, y, z] = turnVector(turn, at);
  const place = [origin.x + x, origin.y + y, origin.z + z];
  const scatter = pieces.length * 2.4; // each one a little to another side
  const isLoose = kind === 'loose';
  const isRound = half[0] === half[1];
  const rigid = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic()
      .setTranslation(...place)
      .setRotation(turn)
      .setLinvel(
        (speed.x + spin.y * z - spin.z * y) * 0.9 + Math.sin(scatter) * 0.25,
        speed.y + 0.4,
        (speed.z + spin.x * y - spin.y * x) * 0.9 + Math.cos(scatter) * 0.25,
      )
      .setAngvel({ x: spin.x, y: spin.y, z: spin.z })
      .setAngularDamping(isLoose ? 2.6 : 0.5)
      .setLinearDamping(isLoose ? 0.4 : 0.05)
      .setSoftCcdPrediction(0.12),
  );
  world.createCollider(
    pieceShape(rapier, half, isRound, isLoose)
      .setMass(mass)
      .setFriction(0.6)
      .setRestitution(isRound ? 0.3 : 0.1)
      .setCollisionGroups(HITS.things),
    rigid,
  );
  pieces.push({
    kind, // 'tray' or 'loose'
    goods,
    variety, // which sort of the goods, for the colour
    back, // which row a tray stood in
    half,
    from,
    rigid,
    p: place, // for the picture, with "q" its rotation
    q: [turn.x, turn.y, turn.z, turn.w],
    moved: true,
  });
}

function pieceShape({ ColliderDesc }, [halfX, halfY, halfZ], isRound, isLoose) {
  if (isRound) {
    return ColliderDesc.ball(halfX);
  }

  return isLoose
    ? ColliderDesc.cuboid(halfX * 0.85, halfY, halfZ * 0.85)
    : ColliderDesc.cuboid(halfX, halfY, halfZ).setTranslation(0, halfY, 0);
}

export { spill };
