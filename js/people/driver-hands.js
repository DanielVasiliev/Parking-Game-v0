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
const LOWER_TIPS = [0.003, 0, 0, 0.011]; // how much shorter each finger is with the tips together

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
    [0, -0.022, 0],
    [0, 0.012, 0],
    [-0.001, 0.045, 0.001],
    [0, 0.066, 0.001],
    [0, 0.075, 0],
  ],
  radii: [0.0255, 0.029, 0.0375, 0.0385, 0.031],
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

function addFingersTogether(hand) {
  const [tipX, tipY, tipZ] = [-0.002, 0.15, -0.036];
  FINGERS.forEach(({ x }, i) => {
    const y = tipY - LOWER_TIPS[i];
    const isInner = i % 3 !== 0;
    addTube(
      hand,
      [
        [x, 0.072, 0],
        [x * 0.98, 0.096, 0.003],
        [x * 0.74, 0.122 - LOWER_TIPS[i] * 0.6, -0.008],
        [tipX + x * 0.36, y, tipZ + 0.004 + (isInner ? 0.003 : 0)],
      ],
      [0.0112, 0.0108, 0.0101, 0.0086],
      { joints: [0.33, 0.68] },
    );
    addNail(
      hand,
      [tipX + x * 0.47, y - 0.011, tipZ + 0.0185],
      [tipX + x * 0.4, y + 0.001, tipZ + 0.0105],
    );
  });
  const thumb = [
    [-0.021, 0.026, -0.01],
    [-0.031, 0.058, -0.03],
    [-0.025, 0.096, -0.048],
    [tipX - 0.003, tipY - 0.012, tipZ - 0.0125],
  ];
  addTube(hand, thumb, [0.0142, 0.0132, 0.0122, 0.0095], { joints: [0.42, 0.72] });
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

/** Round where the wrist bends. */
function addWrist(hand) {
  const points = [
    [0, 0.012, 0],
    [0, -0.004, 0],
    [0, -0.02, 0],
  ];
  addTube(hand, points, [0.029, 0.0275, 0.0257], { flat: 0.42, sides: 18 });
}

/** Fingers and thumb round a bar with this radius that lies across the palm. */
function addClosedFingers(hand, radius) {
  const [barY, barZ] = [0.086, -0.015 - radius]; // the middle of the bar
  const toFinger = radius + 0.0098; // from there to the middle of a finger
  for (const { length, x } of FINGERS) {
    // Longer fingers go further round. Angles in degrees: 0 is the back of the hand, 90 the
    // fingertips' way.
    const end = Math.min(215, (length / toFinger) * (180 / Math.PI) + 28);
    const round = (part) => {
      const angle = ((30 + (end - 30) * part) * Math.PI) / 180;
      return [
        x * (1 - 0.06 * part),
        barY + Math.sin(angle) * toFinger,
        barZ + Math.cos(angle) * toFinger,
      ];
    };

    addTube(
      hand,
      [[x * 0.96, 0.05, 0.003], [x, 0.072, 0.0035], ...[0, 0.25, 0.5, 0.75, 1].map(round)],
      [0.0105, 0.0122, 0.0112, 0.0108, 0.0101, 0.0094, 0.0082],
      { steps: 24, joints: [0.17, 0.5, 0.8] },
    );
  }

  const toThumb = radius + 0.0112;
  const beside = (x, angle) => [
    x,
    barY - Math.cos(angle) * toThumb,
    barZ - Math.sin(angle) * toThumb,
  ];
  addTube(
    hand,
    [[-0.02, 0.026, -0.009], [-0.034, 0.046, -0.017], beside(-0.043, 0.3), beside(-0.055, 1)],
    [0.0145, 0.0136, 0.0122, 0.009],
    { joints: [0.45, 0.75] },
  );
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
  addPalm(hand, kind === 'grip' ? CLOSED_PALM : OPEN_PALM);
  if (kind === 'grip') {
    addWrist(hand);
    addClosedFingers(hand, barRadius);
  } else if (kind === 'purse') {
    addFingersTogether(hand);
  } else {
    addSpreadFingers(hand);
  }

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
    for (const kind of ['purse', 'wave', 'grip']) {
      const hand = new T.Mesh(shapeOf(kind, barRadius), material);
      hand.userData.shared = true;
      hand.castShadow = true;
      this.hands[kind] = hand;
      this.group.add(hand);
    }
  }

  /** "fingers" is the way they point, "palm" where the palm looks. */
  show(kind, wrist, fingers, palm) {
    for (const [name, hand] of Object.entries(this.hands)) {
      hand.visible = name === kind;
    }

    const up = fingers.clone().normalize();
    const back = palm.clone().addScaledVector(up, -palm.dot(up)).normalize().negate();
    const right = new T.Vector3().crossVectors(up, back).multiplyScalar(this.side);
    this.group.matrix.makeBasis(right, up, back).setPosition(wrist);
    this.group.matrixWorldNeedsUpdate = true;
  }
}

export { DriverHand };
