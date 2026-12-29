// The boxes on the pickup: crates of thin boards with things in them. driving/cargo.js moves them.

import { BED, BOXES, frontAxleOf } from '../driving/cargo.js';
import { Shapes } from './shapes.js';
import { withSurface } from './surfaces.js';

const T = THREE;
const BOARD = 0.012; // metres thick
const WOOD = ['#a98a5e', '#97774e', '#b59a6d', '#8d6d47'];
const BOTTLES = ['#2f4a34', '#35523a', '#4a3a22'];
const CORK = '#b9a36a';
const FRUIT = {
  oranges: { bottom: '#8a4a18', count: 60, colors: ['#d8782a', '#e08a34', '#cf6c22'] },
  greens: { bottom: '#3d5230', count: 26, colors: ['#6f8f4c', '#5f7a4a', '#8a9a5c'] },
};

const at = (x, y, z) => new T.Matrix4().setPosition(x, y, z);

/** The next board of a crate, each in a slightly different tone. */
function boardTones(number) {
  let boards = 0;
  return () => WOOD[(boards++ * 7 + number * 3) % 4];
}

function addCrate(shapes, box, number) {
  const { goods, height, length, width } = box;
  const nextTone = boardTones(number);
  const rows = height > 0.23 ? 3 : 2;
  const board = height / rows - 0.014;
  shapes.madeOf('wood');
  for (const side of [-1, 1]) {
    for (let row = 0; row < rows; row++) {
      const y = -height / 2 + board / 2 + 0.004 + row * (height / rows);
      const x = side * (width / 2 - BOARD / 2);
      const z = side * (length / 2 - BOARD / 2);
      shapes.box(x, y, 0, BOARD, board, length, nextTone());
      shapes.box(0, y, z, width - BOARD * 2, board, BOARD, nextTone());
    }
  }

  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const post = [x * (width / 2 - BOARD - 0.012), 0, z * (length / 2 - BOARD - 0.012)];
      shapes.box(...post, 0.024, height, 0.024, '#7f623f');
    }
  }

  for (let i = 0; i < 4; i++) {
    const x = ((i - 1.5) * width) / 4.2;
    const y = -height / 2 + 0.008;
    shapes.box(x, y, 0, width / 4.6, 0.01, length - BOARD * 2, nextTone());
  }

  if (goods === 'plain') {
    addLid(shapes, box, nextTone);
    return;
  }

  shapes.madeOf('plain');
  if (goods === 'bottles') {
    addBottles(shapes, box);
  } else {
    addFruit(shapes, box, number);
  }
}

function addLid(shapes, { height, length, width }, nextTone) {
  for (let i = 0; i < 4; i++) {
    const x = ((i - 1.5) * (width - 0.01)) / 4;
    const board = (width - 0.01) / 4 - 0.008;
    shapes.box(x, height / 2 - 0.005, 0, board, 0.011, length, nextTone());
  }
}

function addBottles(shapes, { height, length, width }) {
  const bottom = -height / 2;
  for (let column = 0; column < 6; column++) {
    for (let row = 0; row < 4; row++) {
      const x = ((column - 2.5) * (width - 0.05)) / 6;
      const z = ((row - 1.5) * (length - 0.05)) / 4;
      const glass = BOTTLES[(column + row * 2) % 3];
      shapes
        .add(new T.CylinderGeometry(0.029, 0.029, 0.17, 9), glass, at(x, bottom + 0.1, z))
        .add(new T.CylinderGeometry(0.01, 0.026, 0.07, 9), glass, at(x, bottom + 0.218, z))
        .add(new T.CylinderGeometry(0.011, 0.011, 0.014, 7), CORK, at(x, bottom + 0.258, z));
    }
  }
}

/** Oranges, or heads of lettuce, heaped anyhow. */
function addFruit(shapes, { goods, height, length, width }, number) {
  const { bottom, colors, count } = FRUIT[goods];
  const isOranges = goods === 'oranges';
  // looks like chance, but is the same each time
  const chance = (i) => (((Math.sin(i * 127.1 + number * 31.7) * 43758.5) % 1) + 1) % 1;
  shapes.box(0, height / 2 - 0.07, 0, width - BOARD * 2, 0.02, length - BOARD * 2, bottom);
  for (let i = 0; i < count; i++) {
    const x = (chance(i) - 0.5) * (width - 0.1);
    const y = height / 2 - 0.045 + chance(i + 7) * (isOranges ? 0.028 : 0.02);
    const z = (chance(i + 99) - 0.5) * (length - 0.1);
    const shape = isOranges
      ? new T.SphereGeometry(0.036, 9, 7)
      : new T.IcosahedronGeometry(0.055, 1).scale(1, 0.7, 1);
    const turned = new T.Matrix4().makeRotationY(isOranges ? 0 : i);
    shapes.add(shape, colors[i % 3], turned.setPosition(x, y, z));
  }
}

/** { group, follow }, or null for a car without a load. */
function showBoxes(spec) {
  if (spec.look.model !== 'truck') {
    return null;
  }

  const group = new T.Group();
  const frontAxle = frontAxleOf(spec);
  const material = withSurface(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    'plain',
  );
  const meshes = BOXES.map((box, i) => {
    const shapes = new Shapes();
    addCrate(shapes, box, i);
    const mesh = new T.Mesh(shapes.geometry(), material);
    const isOnTop = i === BOXES.length - 1;
    const under = isOnTop ? BOXES[3].height : 0;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(box.x, BED.floor + box.height / 2 + under, frontAxle + box.z);
    group.add(mesh);
    return mesh;
  });

  /** "cargo" is the Cargo from driving/cargo.js, "truck" the group that everything hangs on. */
  function follow(cargo, truck) {
    cargo?.boxes.forEach(({ obstacle, rigid }, i) => {
      if (rigid) {
        meshes[i].position.copy(rigid.translation());
        meshes[i].quaternion.copy(rigid.rotation());
      } else if (obstacle?.pose) {
        truck.updateMatrixWorld();
        group.updateMatrixWorld();
        placeInTown(meshes[i], group, obstacle.pose);
      } else {
        meshes[i].visible = false;
      }
    });
  }

  return { group, follow };
}

const ONE = new T.Vector3(1, 1, 1);

/** A box that fell off lies in the street, but still belongs to the truck's group. */
function placeInTown(mesh, group, pose) {
  const inTown = new T.Matrix4().compose(
    new T.Vector3(...pose.p),
    new T.Quaternion(...pose.q),
    ONE,
  );
  group.matrixWorld
    .clone()
    .invert()
    .multiply(inTown)
    .decompose(mesh.position, mesh.quaternion, mesh.scale);
}

export { showBoxes };
