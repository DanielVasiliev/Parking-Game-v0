// What people have in their hands and on their heads. Everything is built in the space of its
// limb: a forearm hangs down along -y with the hand at HAND, a head has its joint at the neck.

import { Shapes } from '../picture/shapes.js';
import { HAND } from './figure.js';
import { LIMB } from './skeleton.js';
import { PAD_TURN, PEN, SHEET } from './ticket-writing.js';

const T = THREE;
const at = (x, y, z, turnX = 0) =>
  new T.Matrix4().makeRotationFromEuler(new T.Euler(turnX, 0, 0)).setPosition(x, y, z);
const HALF = Math.PI / 2;

/** A shape turned on a lathe, from a list of [radius, height]. */
const turnedShape = (outline, sides) =>
  new T.LatheGeometry(
    outline.map(([radius, height]) => new T.Vector2(radius, height)),
    sides,
  );

const BROOM = 1.5; // metres long
const FRUIT = ['#c8732c', '#7f9a4a', '#b5483a'];
const PETALS = ['#c9474f', '#e2b83f', '#e9e0d2', '#d8808c'];
const LEAF = '#5f7d45';

// The strap of the postman's bag, from the joint of the chest: over the shoulder to the hip.
const STRAP_FRONT = [
  [0.1, 0.36, -0.03],
  [0.07, 0.3, -0.11],
  [-0.02, 0.17, -0.145],
  [-0.13, 0.02, -0.125],
  [-0.21, -0.09, -0.06],
];
const STRAP_BACK = [
  [0.1, 0.36, -0.03],
  [0.09, 0.3, 0.09],
  [0, 0.17, 0.125],
  [-0.13, 0.02, 0.11],
  [-0.21, -0.09, 0.08],
];

// Each adds its parts to a Shapes.
const THINGS = {
  bag(parts) {
    const sack = new T.CylinderGeometry(0.115, 0.135, 0.25, 12, 1).scale(1.15, 1, 0.62);
    parts.madeOf('cloth').add(sack, '#a8895c', at(0, HAND - 0.31, 0));
    for (let i = 0; i < 5; i++) {
      const place = at((i - 2) * 0.045, HAND - 0.17 + (i % 2) * 0.012, ((i % 3) - 1) * 0.03);
      parts.add(new T.IcosahedronGeometry(0.045, 1), FRUIT[i % 3], place);
    }

    const handle = () => new T.TorusGeometry(0.075, 0.006, 5, 14, Math.PI);
    parts
      .madeOf()
      .add(handle().rotateY(0.1), '#7a5c38', at(0, HAND - 0.19, 0.03))
      .add(handle(), '#7a5c38', at(0, HAND - 0.19, -0.03));
  },

  // from the pastry shop, with a ribbon
  box(parts) {
    parts
      .box(0, HAND - 0.21, 0, 0.12, 0.13, 0.31, '#d5c6a2')
      .box(0, HAND - 0.135, 0, 0.125, 0.035, 0.315, '#c6b48c')
      .box(0, HAND - 0.2, 0, 0.008, 0.165, 0.322, '#a3492f')
      .box(0, HAND - 0.06, 0, 0.004, 0.12, 0.004, '#a3492f');
  },

  briefcase(parts) {
    parts
      .madeOf('cloth')
      .box(0, HAND - 0.22, 0, 0.09, 0.27, 0.4, '#4a3020')
      .box(0, HAND - 0.14, 0, 0.096, 0.12, 0.404, '#3b2618')
      .madeOf('metal')
      .box(0.05, HAND - 0.2, 0, 0.006, 0.03, 0.04, '#a8904e');
    const handle = new T.TorusGeometry(0.05, 0.009, 5, 12, Math.PI).rotateY(HALF);
    parts.add(handle, '#3b2618', at(0, HAND - 0.085, 0)).madeOf();
  },

  // what a worker eats at noon: a tin bowl with its lid, tied up in a checked cloth
  lunch(parts) {
    const bowl = new T.CylinderGeometry(0.095, 0.08, 0.1, 14);
    parts
      .madeOf('cloth')
      .add(bowl, '#a8b0a4', at(0, HAND - 0.19, 0))
      .add(new T.ConeGeometry(0.096, 0.09, 14), '#8c5a50', at(0, HAND - 0.095, 0))
      .box(0, HAND - 0.045, 0, 0.03, 0.05, 0.11, '#8c5a50', 0.4)
      .madeOf();
  },

  suitcase(parts) {
    parts
      .madeOf('cloth')
      .box(0, HAND - 0.27, 0, 0.15, 0.36, 0.52, '#7a5236')
      .box(0, HAND - 0.27, 0, 0.156, 0.03, 0.526, '#5a3a26')
      .madeOf('metal');
    for (const z of [-0.13, 0.13]) {
      parts.box(0, HAND - 0.27, z, 0.158, 0.366, 0.028, '#4a3222');
    }

    const handle = new T.TorusGeometry(0.055, 0.009, 5, 12, Math.PI).rotateY(HALF);
    parts.add(handle, '#4a3222', at(0, HAND - 0.09, 0)).madeOf();
  },

  bread(parts) {
    for (const [x, turn] of [
      [-0.03, -0.1],
      [0.03, 0.06],
    ]) {
      const loaf = new T.CapsuleGeometry(0.034, 0.4, 4, 9).rotateX(HALF);
      parts.add(loaf, '#b9803f', at(x, HAND + 0.03, -0.14));
      parts.box(x, HAND + 0.03, 0.02, 0.1, 0.085, 0.2, '#e4d9bd', turn);
    }
  },

  flowers(parts) {
    const paper = new T.ConeGeometry(0.095, 0.3, 12, 1, true).rotateX(HALF);
    parts.add(paper, '#e6dcc4', at(0, HAND + 0.02, -0.08));
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4;
      const out = Math.sqrt(i / 15) * 0.1;
      const place = at(
        Math.cos(angle) * out,
        HAND + 0.02 + Math.sin(angle) * out,
        -0.25 - (1 - out * 8) * 0.03,
      );
      const colour = i % 4 === 3 ? LEAF : PETALS[(i % 3) + (i % 7 === 0 ? 1 : 0)];
      parts.add(new T.IcosahedronGeometry(0.027, 0), colour, place);
    }
  },

  // of tickets, bound at the upper end; it lies in the left hand as ticket-writing.js says
  pad(parts) {
    const { length, middle, thick, width } = SHEET;
    const place = new T.Matrix4()
      .makeRotationX(PAD_TURN)
      .multiply(new T.Matrix4().makeRotationY(HALF))
      .setPosition(...middle);
    const add = (wide, long, deep, colour, [right, up, below]) =>
      parts.add(
        new T.BoxGeometry(wide, long, deep),
        colour,
        place.clone().multiply(at(-right, -up, -below)),
      );
    parts.madeOf('paper');
    add(width, length, 0.01, '#e8e0cc', [0, 0, 0.005]);
    add(width * 0.5, 0.004, 0.001, '#4a4238', [-width * 0.12, length * 0.38, 0]);
    for (let row = 0; row < 7; row++) {
      add(width * 0.8, 0.0008, 0.0008, '#a79c86', [0, 0.046 - row * 0.013, 0]);
    }

    parts.madeOf('cloth');
    add(width, length, 0.004, '#5a3a28', [0, 0, thick - 0.002]);
    add(width + 0.002, 0.016, thick + 0.002, '#3a2c22', [0, length / 2 - 0.006, thick / 2 - 0.001]);
    parts.madeOf();
  },

  pen(parts) {
    const tip = new T.Vector3(...PEN.tip);
    const end = new T.Vector3(...PEN.end);
    const length = tip.distanceTo(end);
    const shape = turnedShape(
      [
        [0, 0],
        [0.0045, 0.02],
        [0.0052, 0.03],
        [0.0052, length - 0.006],
        [0, length],
      ],
      8,
    );
    const way = end.sub(tip).normalize();
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way);
    parts.add(shape, '#1d1b1a', new T.Matrix4().makeRotationFromQuaternion(turn).setPosition(tip));
  },

  // the officer's
  helmet(parts) {
    const outline = [
      [0.152, 0],
      [0.15, -0.012],
      [0.118, 0.014],
      [0.116, 0.05],
      [0.108, 0.09],
      [0.085, 0.125],
      [0.05, 0.145],
      [0.018, 0.152],
      [0.018, 0.165],
      [0, 0.167],
    ];
    const band = new T.CylinderGeometry(0.1185, 0.1195, 0.02, 28, 1, true).scale(0.93, 1, 1.1);
    const badge = new T.CylinderGeometry(0.016, 0.016, 0.006, 10).rotateX(HALF);
    parts
      .madeOf('plain')
      .add(turnedShape(outline, 28).scale(0.93, 0.95, 1.1), '#e9e6dc', at(0, 0.178, -0.018, 0.07))
      .add(band, '#2b3550', at(0, 0.206, -0.018, 0.07))
      .add(badge, '#c9a24a', at(0, 0.245, -0.142))
      .madeOf();
  },

  // the postman's, with a badge over the peak
  postmanCap(parts) {
    const crown = turnedShape(
      [
        [0.104, 0],
        [0.106, 0.042],
        [0.137, 0.07],
        [0.134, 0.084],
        [0.06, 0.099],
        [0, 0.101],
      ],
      26,
    ).scale(0.95, 1, 1.14);
    const peak = new T.CylinderGeometry(0.115, 0.122, 0.008, 18, 1, false, 2.05, 2.18);
    parts
      .madeOf('cloth')
      .add(crown, '#3b414c', at(0, 0.166, -0.012, 0.05))
      .madeOf('plain')
      .add(peak.scale(0.9, 1, 1.3), '#1a1918', at(0, 0.17, -0.028, 0.24))
      .disc(0, 0.206, -0.136, 0.015, 0.008, '#c2a052', 'z', 12)
      .madeOf();
  },

  // on the left hip, with its strap over the right shoulder
  satchel(parts) {
    const leather = '#5b3c26';
    parts
      .madeOf('cloth')
      .box(-0.225, -0.2, 0.02, 0.11, 0.24, 0.32, leather)
      .box(-0.285, -0.16, 0.02, 0.012, 0.18, 0.325, '#6b482e')
      .box(-0.293, -0.25, 0.02, 0.008, 0.03, 0.03, '#b49a5e')
      .box(-0.225, -0.07, 0.02, 0.05, 0.05, 0.2, '#e0d8c2');
    for (const [points, isBack] of [
      [STRAP_FRONT, false],
      [STRAP_BACK, true],
    ]) {
      points.slice(1).forEach((point, i) => {
        const from = new T.Vector3(...points[i]);
        const way = new T.Vector3(...point).sub(from);
        const middle = from.addScaledVector(way, 0.5);
        const strip = new T.BoxGeometry(0.034, way.length() + 0.012, 0.008);
        const up = new T.Vector3(0, 1, 0);
        const turn = new T.Quaternion().setFromUnitVectors(up, way.normalize());
        parts.add(
          strip,
          isBack ? '#53361f' : leather,
          new T.Matrix4().compose(middle, turn, new T.Vector3(1, 1, 1)),
        );
      });
    }

    parts.madeOf();
  },

  letters(parts) {
    [0, 1, 2].forEach((i) => {
      const paper = ['#e9e2cf', '#dccfae', '#efe9da'][i];
      parts.box(0.004 * i, HAND - 0.02 + i * 0.006, -0.05, 0.012, 0.11, 0.17, paper, 0.05 * i);
    });
  },

  letter(parts) {
    parts.box(0, HAND - 0.01, -0.07, 0.004, 0.1, 0.16, '#efe9da');
  },

  // a board with mortar on it
  hawk(parts) {
    const mortar = new T.SphereGeometry(0.09, 8, 5).scale(1.2, 0.5, 1);
    parts
      .box(0, HAND - 0.075, -0.07, 0.3, 0.012, 0.3, '#8f7a58')
      .disc(0, HAND - 0.03, -0.07, 0.016, 0.1, '#6e5638', 'y', 8)
      .add(mortar, '#cfc5ae', at(0.01, HAND - 0.095, -0.07));
  },

  trowel(parts) {
    parts
      .box(0, HAND - 0.02, -0.115, 0.1, 0.24, 0.008, '#85847d')
      .disc(0, HAND - 0.02, -0.075, 0.014, 0.12, '#6e5638', 'y', 8);
  },

  // of cloth, with a peak: goes with overalls
  cap(parts) {
    const crown = turnedShape(
      [
        [0.102, 0],
        [0.108, 0.03],
        [0.106, 0.062],
        [0.08, 0.08],
        [0, 0.084],
      ],
      20,
    ).scale(0.9, 1, 1.12);
    const peak = new T.CylinderGeometry(0.1, 0.1, 0.01, 18, 1, false, Math.PI / 2, Math.PI);
    parts
      .madeOf('cloth')
      .add(crown, '#8c3324', at(0, 0.19, -0.012, 0.06))
      .add(peak.scale(0.85, 1, 0.78), '#6f2a1e', at(0, 0.194, -0.1, -0.12))
      .madeOf();
  },

  rag(parts) {
    parts
      .madeOf('cloth')
      .box(0, HAND - 0.045, -0.035, 0.15, 0.13, 0.022, '#c9bfa6')
      .madeOf();
  },

  // a mason's hat, folded from yesterday's news
  paperHat(parts) {
    const hat = new T.CylinderGeometry(0.001, 0.115, 0.11, 4, 1);
    parts.add(hat.rotateY(Math.PI / 4).scale(0.98, 1.1, 1.32), '#d9d2bf', at(0, 0.272, -0.012));
    parts.box(0, 0.212, -0.012, 0.172, 0.045, 0.235, '#cdc6b3');
  },
};

const LIMB_FOR = {
  pad: LIMB.leftForearm,
  hawk: LIMB.leftForearm,
  helmet: LIMB.head,
  cap: LIMB.head,
  letters: LIMB.leftForearm,
  postmanCap: LIMB.head,
  satchel: LIMB.chest,
  paperHat: LIMB.head,
}; // everything else is in the right hand

const shapes = {}; // of the things that were needed so far

/** One thing for Figure.carry. */
const thing = (name, material) => ({
  name,
  limb: LIMB_FOR[name] ?? LIMB.rightForearm,
  make() {
    if (!shapes[name]) {
      const parts = new Shapes();
      THINGS[name](parts);
      shapes[name] = parts.geometry();
    }

    const mesh = new T.Mesh(shapes[name], material);
    mesh.userData.shared = true;
    return mesh;
  },
});

/** The names of everything somebody has on them right now. Small things only show near by. */
function belongingsOf({ act, bag, cap, doll, hasDelivered, officer, postman }, isNear) {
  const names = [];
  if (officer) {
    names.push('helmet');
  }

  if (cap) {
    names.push('cap');
  }

  if (postman) {
    names.push('postmanCap', 'satchel');
  }

  if (act === 'dig' || act === 'trowel') {
    names.push('paperHat');
  }

  if (!isNear) {
    return names;
  }

  if (act === 'trowel') {
    names.push('hawk', 'trowel');
  }

  if (doll) {
    return names;
  }

  if (bag) {
    names.push(bag);
  }

  if (act === 'wipe') {
    names.push('rag');
  }

  if (postman && !hasDelivered) {
    names.push('letters');
  }

  if (act === 'post') {
    names.push('letter');
  }

  if (officer && (act === 'write' || act === 'place')) {
    names.push('pad');
  }

  if (officer && act === 'write') {
    names.push('pen');
  }

  return names;
}

// ---------- a shovel, a broom and a glass, which don't hang on a limb

/** The origin is where the right hand is; the blade is at the lower end. */
function shovelShape() {
  const wood = '#9a7547';
  const blade = new T.CylinderGeometry(0.12, 0.1, 0.3, 9, 1, true, -0.95, 1.9);
  const { position } = blade.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0) {
      position.setY(i, position.getY(i) - 0.06 * Math.cos(position.getX(i) * 14));
    }
  }

  blade.computeVertexNormals();
  return new Shapes()
    .madeOf('wood')
    .add(new T.CylinderGeometry(0.015, 0.017, 1.12, 8), wood, at(0, -0.56, 0))
    .add(new T.CylinderGeometry(0.014, 0.014, 0.13, 8).rotateZ(HALF), wood, at(0, 0, 0))
    .madeOf('metal')
    .add(blade, '#6f6c66', at(0, -1.24, -0.1))
    .add(insideOut(blade), '#57544f')
    .madeOf()
    .geometry();
}

/** The other side of a thin sheet. */
function insideOut(sheet) {
  const back = sheet.clone();
  const { array } = back.attributes.normal;
  back.setIndex([...back.index.array].reverse());
  array.forEach((value, i) => (array[i] = -value));
  return back;
}

function makeShovel(material) {
  const mesh = new T.Mesh((shapes.shovel ??= shovelShape()), material);
  mesh.userData.shared = true;
  mesh.castShadow = true;
  return mesh;
}

/** The origin is at the upper end; the bristles are at the lower one, "BROOM" metres below. */
function broomShape() {
  const twigs = new T.CylinderGeometry(0.03, 0.15, 0.36, 12, 1).scale(1, 1, 0.42);
  return new Shapes()
    .madeOf('wood')
    .add(
      new T.CylinderGeometry(0.013, 0.013, BROOM - 0.3, 8),
      '#a07c4e',
      at(0, 0.15 - BROOM / 2, 0),
    )
    .madeOf('cloth')
    .add(twigs, '#a8853f', at(0, 0.18 - BROOM, 0))
    .madeOf('none')
    .disc(0, 0.33 - BROOM, 0, 0.032, 0.07, '#7a2f22', 'y', 10)
    .madeOf()
    .geometry();
}

function makeBroom(material) {
  const mesh = new T.Mesh((shapes.broom ??= broomShape()), material);
  mesh.userData.shared = true;
  mesh.castShadow = true;
  return mesh;
}

const makeGlassParts = () => ({
  glass: turnedShape(
    [
      [0.029, -0.058],
      [0.028, -0.055],
      [0.004, -0.05],
      [0.0035, 0.005],
      [0.013, 0.02],
      [0.023, 0.055],
      [0.025, 0.085],
      [0.0225, 0.125],
    ],
    18,
  ),
  wine: turnedShape(
    [
      [0, 0.012],
      [0.011, 0.02],
      [0.0215, 0.055],
      [0.0232, 0.084],
      [0.0225, 0.094],
      [0, 0.094],
    ],
    18,
  ),
  glassMaterial: new T.MeshStandardMaterial({
    color: '#e9f0ea',
    transparent: true,
    opacity: 0.34,
    roughness: 0.05,
    metalness: 0.1,
    envMapIntensity: 1.8,
    side: T.DoubleSide,
    depthWrite: false,
  }),
  wineMaterial: new T.MeshStandardMaterial({
    color: '#e6c56a',
    emissive: '#8a6a1c',
    emissiveIntensity: 0.35,
    roughness: 0.15,
  }),
});

/** A slim glass of Prosecco, held at the stem: the origin is where the fingers are. */
function makeGlass() {
  const { glass, glassMaterial, wine, wineMaterial } = (shapes.glass ??= makeGlassParts());
  const group = new T.Group();
  for (const [shape, material] of [
    [wine, wineMaterial],
    [glass, glassMaterial],
  ]) {
    const mesh = new T.Mesh(shape, material);
    mesh.userData.shared = true;
    group.add(mesh);
  }

  return group;
}

export { BROOM, belongingsOf, makeBroom, makeGlass, makeShovel, thing };
