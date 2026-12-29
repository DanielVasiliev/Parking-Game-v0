// The hands of the player's driver: closed round the wheel or a handlebar, and for gestures the
// open palm and the fingertips together. wheel-grip.js says where a closed hand goes.

import * as Surface from '../picture/surfaces.js';

const T = THREE;

// A soft tube through the points, thinner to the end. "flat" squeezes it from front to back; at
// each of "bends" sits a joint, a little thicker and redder.
function limb(out, points, radii, flat = 1, sides = 12, steps = 16, bends = [], tone = [1, 1, 1]) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const from = out.p.length / 3;
  const side = new T.Vector3();
  const up = new T.Vector3();
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    rings.push([i / steps, 1]);
  }

  for (const [a, k] of [
    [0.45, 0.88],
    [0.8, 0.55],
    [1, 0.02],
  ]) {
    rings.push([1, k, a]);
  }

  for (const [t, k, cap = 0] of rings) {
    const c = curve.getPoint(t);
    const d = curve.getTangent(t);
    const q = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(q));
    const knob = bends.reduce((m, b) => Math.max(m, 1 - Math.abs(t - b) / 0.09), 0);
    const r = (radii[i] + (radii[i + 1] - radii[i]) * (q - i)) * (1 + 0.07 * knob);
    const warm = 1 - 0.13 * knob * (cap ? 0 : 1);
    const end = Math.max(0, t - 0.75) * 0.3;
    side.set(1, 0, 0).addScaledVector(d, -d.x).normalize();
    up.crossVectors(side, d);
    c.addScaledVector(d, cap * r * flat);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * 2 * Math.PI;
      const x = Math.cos(a) * r * k;
      const y = Math.sin(a) * r * k * flat;
      out.p.push(
        c.x + side.x * x + up.x * y,
        c.y + side.y * x + up.y * y,
        c.z + side.z * x + up.z * y,
      );
      out.c.push(
        tone[0] * (1 - end * 0.1) * (1 - (1 - warm) * 0.5),
        tone[1] * warm * (1 - end),
        tone[2] * warm * (1 - end),
      );
    }
  }

  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < sides; j++) {
      const a = from + i * sides + j;
      const b = from + i * sides + ((j + 1) % sides);
      out.i.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
}

// A right hand from the wrist: fingers up (+y), palm away from you (-z), thumb to the left.
const X = [-0.0288, -0.0096, 0.0092, 0.0268];
const LONG = [0.072, 0.08, 0.074, 0.058];
const made = {};

/** Fingers and thumb round a bar with this radius that lies across the palm. */
function closeFingers(o, radius) {
  const middle = [0.086, -0.015 - radius]; // of the bar, [y, z]
  const curl = radius + 0.0098; // from its middle to that of a finger
  X.forEach((x, i) => {
    // Longer fingers go further round. Angles in degrees: 0 is the back of the hand, 90 the
    // fingertips' way.
    const far = Math.min(215, (LONG[i] / curl) * (180 / Math.PI) + 28);
    const round = (part) => {
      const angle = ((30 + (far - 30) * part) * Math.PI) / 180;
      return [
        x * (1 - 0.06 * part),
        middle[0] + Math.sin(angle) * curl,
        middle[1] + Math.cos(angle) * curl,
      ];
    };

    limb(
      o,
      [
        [x * 0.96, 0.05, 0.003],
        [x, 0.072, 0.0035],
        round(0),
        round(0.25),
        round(0.5),
        round(0.75),
        round(1),
      ],
      [0.0105, 0.0122, 0.0112, 0.0108, 0.0101, 0.0094, 0.0082],
      1,
      12,
      24,
      [0.17, 0.5, 0.8],
    );
  });
  const thumbCurl = radius + 0.0112;
  const beside = (x, angle) => [
    x,
    middle[0] - Math.cos(angle) * thumbCurl,
    middle[1] - Math.sin(angle) * thumbCurl,
  ];
  limb(
    o,
    [[-0.02, 0.026, -0.009], [-0.034, 0.046, -0.017], beside(-0.043, 0.3), beside(-0.055, 1)],
    [0.0145, 0.0136, 0.0122, 0.009],
    1,
    12,
    16,
    [0.45, 0.75],
  );
}

/** "radius" is that of the bar in a closed hand ("grip"). */
function shape(kind, radius = 0) {
  const key = `${kind}${radius}`;
  if (made[key]) {
    return made[key];
  }

  const o = { p: [], i: [], c: [] };
  const nail = [1.12, 1.08, 1.06];
  limb(
    o,
    kind === 'grip'
      ? [
          [0, -0.022, 0],
          [0, 0.012, 0],
          [-0.001, 0.045, 0.001],
          [0, 0.066, 0.001],
          [0, 0.075, 0],
        ]
      : [
          [0, -0.022, 0],
          [0, 0.012, 0],
          [-0.001, 0.05, 0.001],
          [0, 0.078, 0],
          [0, 0.092, -0.002],
        ],
    kind === 'grip'
      ? [0.0255, 0.029, 0.0375, 0.0385, 0.031]
      : [0.0255, 0.029, 0.0385, 0.0405, 0.034],
    0.42,
    18,
  );
  limb(
    o,
    [
      [-0.016, 0.004, -0.007],
      [-0.022, 0.024, -0.012],
      [-0.024, 0.044, -0.011],
    ],
    [0.012, 0.0165, 0.009],
    0.8,
  ); // the ball of the thumb
  if (kind === 'grip') {
    // round where the wrist bends
    limb(
      o,
      [
        [0, 0.012, 0],
        [0, -0.004, 0],
        [0, -0.02, 0],
      ],
      [0.029, 0.0275, 0.0257],
      0.42,
      18,
    );
    closeFingers(o, radius);
  } else if (kind === 'purse') {
    const tip = [-0.002, 0.15, -0.036];
    X.forEach((x, i) => {
      const low = i === 3 ? 0.011 : i === 0 ? 0.003 : 0;
      limb(
        o,
        [
          [x, 0.072, 0],
          [x * 0.98, 0.096, 0.003],
          [x * 0.74, 0.122 - low * 0.6, -0.008],
          [tip[0] + x * 0.36, tip[1] - low, tip[2] + 0.004 + (i % 3 ? 0.003 : 0)],
        ],
        [0.0112, 0.0108, 0.0101, 0.0086],
        1,
        12,
        16,
        [0.33, 0.68],
      );
      limb(
        o,
        [
          [tip[0] + x * 0.47, tip[1] - low - 0.011, tip[2] + 0.0185],
          [tip[0] + x * 0.4, tip[1] - low + 0.001, tip[2] + 0.0105],
        ],
        [0.0052, 0.0046],
        0.35,
        8,
        4,
        [],
        nail,
      );
    });
    limb(
      o,
      [
        [-0.021, 0.026, -0.01],
        [-0.031, 0.058, -0.03],
        [-0.025, 0.096, -0.048],
        [tip[0] - 0.003, tip[1] - 0.012, tip[2] - 0.0125],
      ],
      [0.0142, 0.0132, 0.0122, 0.0095],
      1,
      12,
      16,
      [0.42, 0.72],
    );
  } else {
    X.forEach((x, i) => {
      const a = (i - 1.35) * 0.115 + [0.02, -0.015, 0.02, 0.03][i];
      const l = LONG[i];
      const k = [0.014, 0.009, 0.012, 0.019][i];
      const P = (t) => [x + Math.sin(a) * l * t, 0.08 + l * t * 1.02, 0.001 - k * t * t];
      limb(
        o,
        [[x, 0.068, 0], P(0.12), P(0.45), P(0.74), P(1)],
        [0.0112, 0.011, 0.0101, 0.0092, 0.0076],
        1,
        12,
        16,
        [0.42, 0.74],
      );
      const n = P(0.84);
      const m = P(1.02);
      limb(
        o,
        [
          [n[0], n[1], n[2] + 0.0068],
          [m[0], m[1], m[2] + 0.0052],
        ],
        [0.0052, 0.0046],
        0.35,
        8,
        4,
        [],
        nail,
      );
    });
    limb(
      o,
      [
        [-0.021, 0.026, -0.007],
        [-0.038, 0.046, -0.012],
        [-0.053, 0.068, -0.013],
        [-0.063, 0.09, -0.011],
      ],
      [0.0142, 0.0128, 0.0116, 0.0088],
      1,
      12,
      16,
      [0.45, 0.75],
    );
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3));
  g.setIndex(o.i);
  g.computeVertexNormals();
  return (made[key] = g);
}

// All shapes for one side in the colour of the skin; set() places the wrist, the way the fingers
// point and where the palm looks. "radius" is that of the bar the hand holds.
function make(side, colour, radius) {
  const g = new T.Group();
  const m = Surface.shade(
    new T.MeshStandardMaterial({
      color: colour,
      vertexColors: true,
      roughness: 0.68,
      side: T.DoubleSide,
    }),
    'car',
  );
  const all = {};
  const x = new T.Vector3();
  const y = new T.Vector3();
  const z = new T.Vector3();
  g.matrixAutoUpdate = false;
  for (const k of ['purse', 'wave', 'grip']) {
    const h = (all[k] = new T.Mesh(shape(k, k === 'grip' ? radius : 0), m));
    h.userData.shared = true;
    h.castShadow = true;
    g.add(h);
  }

  return {
    g,
    set(kind, at, fingers, palm) {
      for (const k in all) {
        all[k].visible = k === kind;
      }

      y.copy(fingers).normalize();
      z.copy(palm).addScaledVector(y, -palm.dot(y)).normalize().negate();
      x.crossVectors(y, z);
      g.matrix.makeBasis(x.multiplyScalar(side), y, z).setPosition(at);
      g.matrixWorldNeedsUpdate = true;
    },
  };
}

export { make };
