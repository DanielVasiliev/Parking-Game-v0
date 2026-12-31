// The hands of the player's driver: closed round the wheel or a handlebar ("grip"), and for the
// gestures of driver-gestures.js the open palm ("wave") and the fingertips together ("purse").
// wheel-grip.js says where a closed hand goes.
//
// A right hand from the wrist: fingers up (+y), palm away from you (-z), thumb to the left. All
// sizes are in metres.

import { withSurface } from '../picture/surfaces.js';

const T = THREE;
const SIDES = 12; // corners round a finger
const STEPS = 16; // rings along a finger
const NAIL = [1.12, 1.08, 1.06]; // lighter than the skin

const FINGERS = [
  { x: -0.0288, length: 0.072, twist: 0.02, curl: 0.014 },
  { x: -0.0096, length: 0.08, twist: -0.015, curl: 0.009 },
  { x: 0.0092, length: 0.074, twist: 0.02, curl: 0.012 },
  { x: 0.0268, length: 0.058, twist: 0.03, curl: 0.019 },
];
const CLOSED_RADII = [0.0092, 0.0112, 0.01, 0.0096, 0.0078];
// With the tips together: where each finger ends, and how much lower than the others it is.
const TIPS_TOGETHER = [
  [-0.0115, 0.12, -0.056],
  [-0.0035, 0.126, -0.057],
  [0.006, 0.123, -0.057],
  [0.0125, 0.115, -0.056],
];
const LOWER_TIPS = [0.002, 0, 0.001, 0.007];

/** The rings of a tube: [part of its length, how wide, how far beyond the end]. */
function ringsOf(steps) {
  const rings = Array.from({ length: steps + 1 }, (_, i) => [i / steps, 1, 0]);
  const roundEnd = [
    [1, 0.88, 0.45],
    [1, 0.55, 0.8],
    [1, 0.02, 1],
  ];
  return [...rings, ...roundEnd];
}

/**
 * Adds a soft tube through the points to the hand. "radii" along its length; "flat" squeezes it
 * from front to back; at each of "joints" (0 to 1) it is a little thicker and redder.
 */
function addTube(hand, points, radii, options = {}) {
  const { flat = 1, sides = SIDES, steps = STEPS, joints = [], tone = [1, 1, 1] } = options;
  const curve = new T.CatmullRomCurve3(points.map((point) => new T.Vector3(...point)));
  const first = hand.positions.length / 3;
  const right = new T.Vector3();
  const up = new T.Vector3();
  const rings = ringsOf(steps);
  for (const [part, width, beyond] of rings) {
    const middle = curve.getPoint(part);
    const way = curve.getTangent(part);
    const atRadius = part * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(atRadius));
    const atJoint = (most, joint) => Math.max(most, 1 - Math.abs(part - joint) / 0.09);
    const joint = joints.reduce(atJoint, 0);
    const smooth = radii[i] + (radii[i + 1] - radii[i]) * (atRadius - i);
    const radius = smooth * (1 + 0.07 * joint);
    const warm = 1 - 0.13 * joint * (beyond ? 0 : 1);
    const tip = Math.max(0, part - 0.75) * 0.3;
    right.set(1, 0, 0).addScaledVector(way, -way.x).normalize();
    up.crossVectors(right, way);
    middle.addScaledVector(way, beyond * radius * flat);
    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * 2 * Math.PI;
      const corner = middle
        .clone()
        .addScaledVector(right, Math.cos(angle) * radius * width)
        .addScaledVector(up, Math.sin(angle) * radius * width * flat);
      hand.positions.push(...corner);
      hand.colours.push(
        tone[0] * (1 - tip * 0.1) * (1 - (1 - warm) * 0.5),
        tone[1] * warm * (1 - tip),
        tone[2] * warm * (1 - tip),
      );
    }
  }

  for (let ring = 0; ring + 1 < rings.length; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = first + ring * sides + side;
      const b = first + ring * sides + ((side + 1) % sides);
      hand.corners.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
}

const addNail = (hand, from, to) =>
  addTube(hand, [from, to], [0.0052, 0.0046], { flat: 0.35, sides: 8, steps: 4, tone: NAIL });

const OPEN_PALM = {
  points: [
    [0, -0.022, 0],
    [0, 0.012, 0],
    [-0.001, 0.05, 0.001],
    [0, 0.078, 0],
    [0, 0.092, -0.002],
  ],
  radii: [0.0255, 0.029, 0.0385, 0.0405, 0.034],
};
const CLOSED_PALM = {
  points: [
    [0, -0.006, 0],
    [0, 0.012, 0.001],
    [-0.001, 0.036, 0.004],
    [0, 0.056, 0.002],
    [0, 0.066, -0.002],
  ],
  radii: [0.0265, 0.0285, 0.0355, 0.0375, 0.032],
};

function addPalm(hand, { points, radii }) {
  addTube(hand, points, radii, { flat: 0.42, sides: 18 });
  const ballOfThumb = [
    [-0.016, 0.004, -0.007],
    [-0.022, 0.024, -0.012],
    [-0.024, 0.044, -0.011],
  ];
  addTube(hand, ballOfThumb, [0.012, 0.0165, 0.009], { flat: 0.8 });
}

/** Bent at the knuckles, so that the tips meet in front of the palm and not at the end of the hand. */
function addFingersTogether(hand) {
  FINGERS.forEach(({ x }, i) => {
    const [tipX, tipY, tipZ] = TIPS_TOGETHER[i];
    const lower = LOWER_TIPS[i];
    const bent = [x * 0.98, 0.102 - lower, -0.011];
    const last = [x * 0.5 + tipX * 0.5, 0.118 - lower, -0.033];
    addTube(
      hand,
      [[x, 0.058, 0.001], [x, 0.082, 0.002], bent, last, [tipX, tipY, tipZ]],
      [0.0112, 0.0114, 0.0098, 0.0092, 0.0074],
      { joints: [0.27, 0.52, 0.76], steps: 24 },
    );
    addNail(
      hand,
      [tipX * 1.15, tipY + 0.0035, tipZ + 0.0125],
      [tipX * 1.05, tipY + 0.005, tipZ + 0.001],
    );
  });
  const thumb = [
    [-0.021, 0.026, -0.01],
    [-0.027, 0.056, -0.029],
    [-0.016, 0.086, -0.044],
    [-0.003, 0.108, -0.06],
  ];
  addTube(hand, thumb, [0.0142, 0.013, 0.0118, 0.0086], { joints: [0.42, 0.72] });
}

function addSpreadFingers(hand) {
  FINGERS.forEach(({ curl, length, twist, x }, i) => {
    const angle = (i - 1.35) * 0.115 + twist;
    const along = (part) => [
      x + Math.sin(angle) * length * part,
      0.08 + length * part * 1.02,
      0.001 - curl * part * part,
    ];
    addTube(
      hand,
      [[x, 0.068, 0], along(0.12), along(0.45), along(0.74), along(1)],
      [0.0112, 0.011, 0.0101, 0.0092, 0.0076],
      { joints: [0.42, 0.74] },
    );
    const [lowX, lowY, lowZ] = along(0.84);
    const [endX, endY, endZ] = along(1.02);
    addNail(hand, [lowX, lowY, lowZ + 0.0068], [endX, endY, endZ + 0.0052]);
  });
  const thumb = [
    [-0.021, 0.026, -0.007],
    [-0.038, 0.046, -0.012],
    [-0.053, 0.068, -0.013],
    [-0.063, 0.09, -0.011],
  ];
  addTube(hand, thumb, [0.0142, 0.0128, 0.0116, 0.0088], { joints: [0.45, 0.75] });
}

/** The end of the forearm in the sleeve, round where the wrist bends. */
function addForearm(hand) {
  const points = [
    [0, 0.006, 0],
    [0, -0.004, 0],
    [0, -0.05, 0],
  ];
  addTube(hand, points, [0.0262, 0.0265, 0.027], { flat: 0.62, sides: 18, steps: 6 });
}

// Joints of a finger that is closed round the bar, from the middle of a bar as thick as that of a
// steering wheel: [along the hand, out of its back].
const CLOSED_FINGER = [
  [0.027, 0.004], // middle joint
  [0.017, -0.019], // last joint
  [-0.004, -0.0215], // tip
];
const KNUCKLES = [
  [0.0605, 0.0065],
  [0.0635, 0.0085],
  [0.061, 0.007],
  [0.055, 0.003],
]; // the same, from the wrist

/** Fingers and thumb round a bar with this radius that lies across the palm. */
function addClosedFingers(hand, radius) {
  const [barY, barZ] = [0.066, -0.015 - radius]; // the middle of the bar
  const toFinger = radius + 0.0098; // from there to the middle of a finger
  const thicker = toFinger / 0.0213;
  FINGERS.forEach(({ x }, i) => {
    const [knuckleY, knuckleZ] = KNUCKLES[i];
    const joints = CLOSED_FINGER.map(([along, out], joint) => [
      x * (0.98 - 0.03 * joint),
      barY + along * thicker,
      barZ + out * thicker,
    ]);
    const radii = i === 3 ? [0.0088, 0.0104, 0.0092, 0.0088, 0.0072] : CLOSED_RADII;
    addTube(hand, [[x * 0.9, 0.034, 0.002], [x, knuckleY, knuckleZ], ...joints], radii, {
      steps: 28,
      joints: [0.25, 0.5, 0.75],
    });
  });

  const toThumb = radius + 0.0108;
  const beside = (x, angle) => [
    x,
    barY - Math.cos(angle) * toThumb,
    barZ - Math.sin(angle) * toThumb,
  ];
  addTube(
    hand,
    [[-0.016, 0.018, -0.007], [-0.033, 0.036, -0.017], beside(-0.044, 0.5), beside(-0.046, 1.75)],
    [0.0135, 0.0132, 0.0115, 0.0086],
    { joints: [0.4, 0.7] },
  );
}

/** Fingers and thumb that hang down loosely. */
function addLooseFingers(hand) {
  FINGERS.forEach(({ length, x }, i) => {
    const curl = 0.55 + i * 0.12;
    const along = (part) => [
      x * (1 + 0.06 * part),
      0.078 + Math.sin(curl * part * 1.6) * (length / (curl * 1.6)),
      0.001 - (1 - Math.cos(curl * part * 1.6)) * (length / (curl * 1.6)),
    ];
    addTube(
      hand,
      [[x * 0.95, 0.05, 0.001], along(0), along(0.4), along(0.72), along(1)],
      [0.0098, 0.0106, 0.0098, 0.009, 0.0074],
      { joints: [0.25, 0.5, 0.78] },
    );
  });
  const thumb = [
    [-0.019, 0.024, -0.008],
    [-0.034, 0.046, -0.016],
    [-0.041, 0.07, -0.024],
    [-0.042, 0.092, -0.031],
  ];
  addTube(hand, thumb, [0.0138, 0.0124, 0.0112, 0.0086], { joints: [0.45, 0.75] });
}

const shapes = {}; // by kind and radius

/** "barRadius" only matters for a closed hand. */
function shapeOf(kind, barRadius) {
  const key = kind === 'grip' ? kind + barRadius : kind;
  shapes[key] ??= makeShape(kind, barRadius);
  return shapes[key];
}

function makeShape(kind, barRadius) {
  const hand = { positions: [], corners: [], colours: [] };
  if (kind === 'forearm') {
    addForearm(hand);
    return finished(hand);
  }

  addPalm(hand, kind === 'grip' ? CLOSED_PALM : OPEN_PALM);
  if (kind === 'grip') {
    addClosedFingers(hand, barRadius);
  } else if (kind === 'rest') {
    addLooseFingers(hand);
  } else if (kind === 'purse') {
    addFingersTogether(hand);
  } else {
    addSpreadFingers(hand);
  }

  return finished(hand);
}

function finished(hand) {
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(hand.positions, 3));
  shape.setAttribute('color', new T.Float32BufferAttribute(hand.colours, 3));
  shape.setIndex(hand.corners);
  shape.computeVertexNormals();
  return shape;
}

/** All shapes for one side (-1: left, 1: right) in the colour of the skin. */
class DriverHand {
  /** "barRadius" is that of the bar the closed hand holds. */
  constructor(side, colour, barRadius) {
    this.side = side;
    this.group = new T.Group();
    this.group.matrixAutoUpdate = false;
    const material = withSurface(
      new T.MeshStandardMaterial({
        color: colour,
        vertexColors: true,
        roughness: 0.68,
        side: T.DoubleSide,
      }),
      'car',
    );
    this.hands = {};
    for (const kind of ['purse', 'wave', 'grip', 'rest']) {
      const hand = new T.Mesh(shapeOf(kind, barRadius), material);
      hand.userData.shared = true;
      hand.castShadow = true;
      this.hands[kind] = hand;
      this.group.add(hand);
    }

    this.forearm = new T.Mesh(shapeOf('forearm'), material);
    this.forearm.userData.shared = true;
    this.forearm.matrixAutoUpdate = false;
    this.group.add(this.forearm);
  }

  /**
   * "fingers" is the way they point, "palm" where the palm looks, "forearm" the way from elbow to
   * wrist.
   */
  show(kind, wrist, fingers, palm, forearm) {
    for (const [name, hand] of Object.entries(this.hands)) {
      hand.visible = name === kind;
    }

    const { matrix } = this.group;
    this.pointTo(matrix, fingers, palm).setPosition(wrist);
    const inCar = this.pointTo(new T.Matrix4(), forearm, palm).setPosition(wrist);
    this.forearm.matrix.copy(matrix).invert().multiply(inCar);
    this.group.matrixWorldNeedsUpdate = true;
  }

  /** Turns "matrix" so that a hand points along "way" and the palm looks to "palm". */
  pointTo(matrix, way, palm) {
    const up = way.clone().normalize();
    const back = palm.clone().addScaledVector(up, -palm.dot(up)).normalize().negate();
    const right = new T.Vector3().crossVectors(up, back).multiplyScalar(this.side);
    return matrix.makeBasis(right, up, back);
  }
}

export { DriverHand };
