// The hands of the player's driver: closed round the wheel or a handlebar ("grip"), and for the
// gestures of driver-gestures.js the open palm ("wave") and the fingertips together ("purse").
// wheel-grip.js says where a closed hand goes and how the bar lies in it.
//
// A right hand from the wrist: fingers up (+y), palm away from you (-z), thumb to the left. All
// sizes are in metres.

import { withSurface } from '../picture/surfaces.js';
import { BAR, MOST_SLANT } from './wheel-grip.js';

const T = THREE;
const SIDES = 12; // corners round a finger
const STEPS = 16; // rings along a finger
const NAIL = [1.12, 1.08, 1.06]; // lighter than the skin

const FINGERS = [
  { x: -0.0246, length: 0.072, twist: 0.02, curl: 0.014 },
  { x: -0.0082, length: 0.08, twist: -0.015, curl: 0.009 },
  { x: 0.0079, length: 0.074, twist: 0.02, curl: 0.012 },
  { x: 0.0229, length: 0.058, twist: 0.03, curl: 0.019 },
];
const FINGER_RADII = [0.0088, 0.0088, 0.008, 0.0074, 0.006]; // from the knuckle to the tip
const SMALL_FINGER = 0.9; // how thick it is, compared with the others
const THUMB_RADII = [0.0118, 0.0106, 0.009, 0.0092, 0.0068];
// With the tips together: where each finger ends, and how much lower than the others it is.
const TIPS_TOGETHER = [
  [-0.0094, 0.12, -0.056],
  [-0.0029, 0.126, -0.057],
  [0.0049, 0.123, -0.057],
  [0.0103, 0.115, -0.056],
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
 * from front to back; at each of "joints" (0 to 1) it is a little thicker and redder. "across" is
 * any direction that the tube never points in: "flat" leaves it as wide that way.
 */
function addTube(hand, points, radii, options = {}) {
  const { flat = 1, sides = SIDES, steps = STEPS, joints = [], tone = [1, 1, 1] } = options;
  const across = new T.Vector3(...(options.across ?? [1, 0, 0]));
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
    right.copy(across).addScaledVector(way, -way.dot(across)).normalize();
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

const addNail = (hand, from, to, across) =>
  addTube(hand, [from, to], [0.0044, 0.0038], {
    flat: 0.35,
    sides: 8,
    steps: 4,
    tone: NAIL,
    across,
  });

const OPEN_PALM = {
  points: [
    [0, -0.022, 0],
    [0, 0.012, 0],
    [-0.001, 0.05, 0.001],
    [0, 0.078, 0],
    [0, 0.092, -0.002],
  ],
  radii: [0.0225, 0.0245, 0.0315, 0.034, 0.029],
};
const CLOSED_PALM = {
  points: [
    [0, -0.006, 0],
    [0, 0.014, 0.001],
    [-0.001, 0.042, 0.004],
    [0, 0.064, 0.002],
    [0, 0.075, -0.002],
  ],
  radii: [0.0225, 0.024, 0.0295, 0.032, 0.0275],
};

function addPalm(hand, { points, radii }) {
  addTube(hand, points, radii, { flat: 0.42, sides: 18 });
  const ballOfThumb = [
    [-0.013, 0.004, -0.006],
    [-0.018, 0.024, -0.01],
    [-0.021, 0.044, -0.009],
  ];
  addTube(hand, ballOfThumb, [0.0105, 0.0138, 0.008], { flat: 0.8 });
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
      FINGER_RADII,
      { joints: [0.27, 0.52, 0.76], steps: 24 },
    );
    addNail(
      hand,
      [tipX * 1.15, tipY + 0.0035, tipZ + 0.0105],
      [tipX * 1.05, tipY + 0.005, tipZ + 0.001],
    );
  });
  const thumb = [
    [-0.018, 0.026, -0.009],
    [-0.027, 0.056, -0.029],
    [-0.016, 0.086, -0.044],
    [-0.003, 0.108, -0.06],
  ];
  addTube(hand, thumb, THUMB_RADII, { joints: [0.42, 0.72] });
}

function addSpreadFingers(hand) {
  FINGERS.forEach(({ curl, length, twist, x }, i) => {
    const angle = (i - 1.35) * 0.115 + twist;
    const along = (part) => [
      x + Math.sin(angle) * length * part,
      0.08 + length * part * 1.02,
      0.001 - curl * part * part,
    ];
    addTube(hand, [[x, 0.068, 0], along(0.12), along(0.45), along(0.74), along(1)], FINGER_RADII, {
      joints: [0.42, 0.74],
    });
    const [lowX, lowY, lowZ] = along(0.84);
    const [endX, endY, endZ] = along(1.02);
    addNail(hand, [lowX, lowY, lowZ + 0.0056], [endX, endY, endZ + 0.0042]);
  });
  const thumb = [
    [-0.018, 0.026, -0.007],
    [-0.038, 0.046, -0.012],
    [-0.053, 0.068, -0.013],
    [-0.063, 0.09, -0.011],
  ];
  addTube(hand, thumb, THUMB_RADII, { joints: [0.45, 0.75] });
}

/** The end of the forearm in the sleeve, round at the wrist, so that no gap opens when it bends. */
function addForearm(hand) {
  const points = [
    [0, -0.05, 0],
    [0, -0.02, 0],
    [0, 0.004, 0],
  ];
  addTube(hand, points, [0.024, 0.0232, 0.0225], { flat: 0.62, sides: 18, steps: 6 });
}

// Joints of a finger that is closed round the bar, from the middle of a bar as thick as that of a
// steering wheel: [along the hand, out of its back].
const CLOSED_FINGER = [
  [0.027, 0.004], // middle joint
  [0.017, -0.019], // last joint
  [-0.004, -0.0215], // tip
];
const KNUCKLES = [
  [0.0695, 0.0055],
  [0.073, 0.0075],
  [0.0705, 0.006],
  [0.064, 0.0025],
]; // the same, from the wrist
const KNUCKLES_FOLLOW = 0.3; // how much of the bar's slant they share

/**
 * The bar in the closed hand. "slant" (radians) is how far it is turned towards the fingertips on
 * the side of the thumb; "bend" [along the hand, out of its back] is where the middle of its curve
 * lies, 1 / metres long.
 */
class HeldBar {
  constructor(radius, slant, bend) {
    this.radius = radius;
    this.rise = Math.tan(slant);
    this.bend = bend;
  }

  /** Its middle at "x" across the hand: [x, y, z]. */
  at(x) {
    const aside = (x * x) / 2;
    const [bendY, bendZ] = this.bend;
    return [x, BAR.along - x * this.rise + aside * bendY, -BAR.deep - this.radius + aside * bendZ];
  }

  /** A place on it that is "distance" from its middle, "angle" from the wrist's side to the palm's. */
  beside(x, distance, angle) {
    const [, y, z] = this.at(x);
    return [x, y - Math.cos(angle) * distance, z - Math.sin(angle) * distance];
  }
}

function addClosedFingers(hand, bar) {
  const thicker = (bar.radius + 0.0082) / 0.0213;
  FINGERS.forEach(({ x }, i) => {
    const [, barY, barZ] = bar.at(x);
    const [knuckleY, knuckleZ] = KNUCKLES[i];
    const knuckle = [x, knuckleY + (barY - BAR.along) * KNUCKLES_FOLLOW, knuckleZ];
    const joints = CLOSED_FINGER.map(([along, out], joint) => [
      x * (0.98 - 0.03 * joint),
      barY + along * thicker,
      barZ + out * thicker,
    ]);
    const size = i === 3 ? SMALL_FINGER : 1;
    addTube(
      hand,
      [[x * 0.9, 0.04, 0.002], knuckle, ...joints],
      FINGER_RADII.map((radius) => radius * size),
      { steps: 28, joints: [0.25, 0.5, 0.75] },
    );
  });
}

/** The point that is "length" from "from" on the way to "to". */
function towards(from, to, length) {
  const way = to.map((value, i) => value - from[i]);
  const distance = Math.hypot(...way);
  return from.map((value, i) => value + (way[i] / distance) * length);
}

/** As drivers hold a wheel: the thumb lies on the near side of the rim and points along it. */
function addThumbAlong(hand, bar) {
  const onTop = (x) => bar.beside(x, bar.radius + 0.0084, -Math.PI / 2);
  const root = [-0.016, 0.016, -0.007];
  const first = [-0.031, 0.05, -0.0065];
  const second = towards(first, onTop(-0.056), 0.032);
  const tip = towards(second, onTop(-0.086), 0.026);
  addTube(hand, [root, first, second, tip], THUMB_RADII, {
    joints: [0.42, 0.74],
    steps: 24,
    across: [0, 0, 1],
  });
  const web = [
    [-0.02, 0.034, -0.006],
    [-0.027, 0.053, -0.006],
    [-0.024, 0.066, -0.002],
  ];
  addTube(hand, web, [0.009, 0.0078, 0.006]);
  const nailAt = (part) =>
    second.map((value, i) => value + (tip[i] - value) * part + (i === 2 ? 0.0062 : 0));
  addNail(hand, nailAt(0.62), nailAt(1.1), [tip[1] - second[1], second[0] - tip[0], 0]);
}

/** As riders hold handlebars: the thumb goes round below the bar. */
function addThumbRound(hand, bar) {
  const distance = bar.radius + 0.0092;
  const root = [-0.015, 0.018, -0.007];
  const first = [-0.029, 0.045, -0.015];
  const points = [
    root,
    first,
    bar.beside(-0.038, distance, 0.5),
    bar.beside(-0.041, distance, 1.75),
  ];
  addTube(hand, points, THUMB_RADII, { joints: [0.4, 0.7] });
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
      FINGER_RADII,
      { joints: [0.25, 0.5, 0.78] },
    );
  });
  const thumb = [
    [-0.017, 0.024, -0.008],
    [-0.034, 0.046, -0.016],
    [-0.041, 0.07, -0.024],
    [-0.042, 0.092, -0.031],
  ];
  addTube(hand, thumb, THUMB_RADII, { joints: [0.45, 0.75] });
}

// A closed hand is made for a straight bar right across it. These are the other ways the bar can lie,
// which the shape is blended with: [slant, bend along the hand, bend out of its back].
const FULL_BEND = 5; // 1 / metres
const OTHER_BARS = [
  [MOST_SLANT, 0, 0],
  [-MOST_SLANT, 0, 0],
  [0, FULL_BEND, 0],
  [0, 0, FULL_BEND],
];

const shapes = {}; // by kind and bar

/** "bar" { radius, isWheel } only matters for a closed hand. */
function shapeOf(kind, bar) {
  const key = kind === 'grip' ? kind + bar.radius + bar.isWheel : kind;
  shapes[key] ??= kind === 'grip' ? closedShape(bar) : makeShape(kind);
  return shapes[key];
}

const newHand = () => ({ positions: [], corners: [], colours: [] });

function closedShape({ isWheel, radius }) {
  const shapeFor = ([slant, ...bend]) => {
    const hand = newHand();
    const bar = new HeldBar(radius, slant, bend);
    addPalm(hand, CLOSED_PALM);
    addClosedFingers(hand, bar);
    (isWheel ? addThumbAlong : addThumbRound)(hand, bar);
    return finished(hand);
  };

  const shape = shapeFor([0, 0, 0]);
  const others = OTHER_BARS.map((bar) => shapeFor(bar).attributes);
  shape.morphAttributes.position = others.map(({ position }) => position);
  shape.morphAttributes.normal = others.map(({ normal }) => normal);
  return shape;
}

function makeShape(kind) {
  const hand = newHand();
  if (kind === 'forearm') {
    addForearm(hand);
    return finished(hand);
  }

  addPalm(hand, OPEN_PALM);
  if (kind === 'rest') {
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
  /** "bar" { radius, isWheel } is what the closed hand holds. */
  constructor(side, colour, bar) {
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
      const hand = new T.Mesh(shapeOf(kind, bar), material);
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

  /** Fits the closed hand to the way the bar lies in it, see "fit" in wheel-grip.js. */
  closeRound({ bend, slant }) {
    const part = slant / MOST_SLANT;
    const [along, out] = bend;
    const blend = [Math.max(0, part), Math.max(0, -part), along / FULL_BEND, out / FULL_BEND];
    blend.forEach((value, i) => (this.hands.grip.morphTargetInfluences[i] = value));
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
