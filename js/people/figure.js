// People as jointed figures: how they walk, sit and ride, how they fall when they are hit, and how
// they get up again. No graphics here. A pose is the pelvis position "root" and the turn of each
// limb "Q" in the world. While falling, each limb is a body in the Rapier world of crash.js, held
// together by joints that only bend the way people do.
const NAMES = [
  'pelvis',
  'chest',
  'head',
  'armL',
  'armR',
  'foreL',
  'foreR',
  'thighL',
  'thighR',
  'calfL',
  'calfR',
  'footL',
  'footR',
];
const PARENT = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, 9, 10];
// Joints of a person of 1.72 m who stands and faces -z.
const JOINT = [
  [0, 0.94, 0],
  [0, 1.09, 0],
  [0, 1.48, -0.01],
  [-0.17, 1.35, 0],
  [0.17, 1.35, 0],
  [-0.19, 1.11, 0],
  [0.19, 1.11, 0],
  [-0.11, 0.925, 0],
  [0.11, 0.925, 0],
  [-0.12, 0.54, 0],
  [0.12, 0.54, 0],
  [-0.125, 0.09, 0],
  [0.125, 0.09, 0],
];
const TALL = 1.72;
const THIGH = 0.385;
const CALF = 0.45;
const UPPER = 0.24;
const LOWER = 0.27;
const FIXED = 1;
const PROP = 2;
const CAR = 4;
const PLAYER = 8;
const BODY = 16;
// Points that can touch the ground: limb, place from its joint, thickness.
const TOUCH = [
  [0, [0, -0.02, 0.08], 0.06],
  [0, [0, 0.05, -0.05], 0.06],
  [1, [0, 0.25, 0.07], 0.05],
  [2, [0, 0.13, 0.05], 0.06],
  [5, [0, -0.3, 0], 0.03],
  [6, [0, -0.3, 0], 0.03],
  [9, [0, 0, -0.02], 0.05],
  [10, [0, 0, -0.02], 0.05],
  [11, [0, -0.09, 0.06], 0],
  [12, [0, -0.09, 0.06], 0],
  [11, [0, -0.09, -0.14], 0],
  [12, [0, -0.09, -0.14], 0],
];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const turn = (q, v) => {
  const [x, y, z, w] = q;
  const a = 2 * (y * v[2] - z * v[1]);
  const b = 2 * (z * v[0] - x * v[2]);
  const c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};

const about = (x, y = 0, z = 0) => {
  const a = [Math.sin(x / 2), 0, 0, Math.cos(x / 2)];
  return y || z
    ? mul(
        mul([0, Math.sin(y / 2), 0, Math.cos(y / 2)], [0, 0, Math.sin(z / 2), Math.cos(z / 2)]),
        a,
      )
    : a;
};

const slerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let s = 1;
  if (d < 0) {
    d = -d;
    s = -1;
  }

  let u = 1 - t;
  let v = t;
  if (d < 0.9995) {
    const o = Math.acos(d);
    const k = Math.sin(o);
    u = Math.sin(u * o) / k;
    v = Math.sin(v * o) / k;
  }

  const q = a.map((x, i) => x * u + b[i] * v * s);
  const l = Math.hypot(...q);
  return q.map((x) => x / l);
};

const heading = (face) => about(0, -face);

// Limb turns from the angles at each joint: "x" bends forward, knees bend with a negative angle.
function spread(base, L) {
  const Q = [base];
  for (let b = 1; b < 13; b++) {
    Q.push(mul(Q[PARENT[b]], L[b]));
  }

  return Q;
}

function places(at, Q, size, joint = JOINT) {
  const P = [at];
  for (let b = 1; b < 13; b++) {
    const p = PARENT[b];
    const d = turn(
      Q[p],
      joint[b].map((x, i) => (x - joint[p][i]) * size),
    );
    P.push([P[p][0] + d[0], P[p][1] + d[1], P[p][2] + d[2]]);
  }

  return P;
}

// The height at which the lowest limb just rests on the ground.
function settle(x, z, Q, size, ground) {
  const P = places([0, 0, 0], Q, size);
  let y = -1e9;
  for (const [b, v, r] of TOUCH) {
    const d = turn(Q[b], v);
    const px = P[b][0] + d[0] * size;
    const py = P[b][1] + d[1] * size;
    const pz = P[b][2] + d[2] * size;
    y = Math.max(y, ground(x + px, z + pz) + r * size - py);
  }

  return y;
}

const bend = (o) => {
  const L = Array(13);
  for (let b = 1; b < 13; b++) {
    L[b] = about(...[].concat(o[NAMES[b]] ?? 0));
  }

  return L;
};

// Two bones that reach a point "f" ahead and "d" below. Returns both angles.
const reach = (a, b, f, d, knee) => {
  const D = clamp(Math.hypot(f, d), Math.abs(a - b) + 0.01, a + b - 0.005);
  const at = Math.atan2(f, d);
  const k = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
  const m = Math.PI - Math.acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
  return knee ? [at + k, -m] : [at - k, m];
};

// The turn of a limb that hangs along -y, given where it points and which way is "right" for it.
function along(d, x) {
  const y = d.map((v) => -v);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const m = [
    [x[0], y[0], z[0]],
    [x[1], y[1], z[1]],
    [x[2], y[2], z[2]],
  ];
  const w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
  const q = [0, 1, 2].map(
    (i) => Math.sqrt(Math.max(0, 1 + 2 * m[i][i] - m[0][0] - m[1][1] - m[2][2])) / 2,
  );
  return [
    Math.sign(m[2][1] - m[1][2] || 1) * q[0],
    Math.sign(m[0][2] - m[2][0] || 1) * q[1],
    Math.sign(m[1][0] - m[0][1] || 1) * q[2],
    w,
  ];
}

// Puts a hand of a pose (1: right, -1: left) at a point in the world. The elbow goes down and a
// little out, or where "elbow" says: to the side, up and ahead.
function grasp(pose, to, size, face, hand = 1, elbow = [0.45, -1, 0]) {
  const arm = hand > 0 ? 4 : 3;
  const P = places(pose.root, pose.Q, size);
  const S = P[arm];
  const A = UPPER * size;
  const B = 0.3 * size;
  const v = to.map((x, i) => x - S[i]);
  const l = Math.hypot(...v) || 1;
  const D = Math.min(l, A + B - 0.004);
  const d = v.map((x) => x / l);
  const c = (A * A + D * D - B * B) / (2 * A * D);
  const high = A * Math.sqrt(Math.max(0, 1 - c * c));
  const [side, up, ahead] = elbow;
  const out = [
    Math.cos(face) * side * hand + Math.sin(face) * ahead,
    up,
    Math.sin(face) * side * hand - Math.cos(face) * ahead,
  ];
  const k = out[0] * d[0] + out[1] * d[1] + out[2] * d[2];
  const o = out.map((x, i) => x - d[i] * k);
  const n = Math.hypot(...o) || 1;
  const E = d.map((x, i) => x * A * c + (o[i] / n) * high);
  const u = E.map((x) => x / A);
  const f = d.map((x, i) => (x * D - E[i]) / B);
  const x = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
  const m = Math.hypot(...x);
  if (m < 1e-4) {
    return;
  }

  const X = x.map((q) => q / m);
  const g = Math.hypot(...f);
  pose.Q[arm] = along(u, X);
  pose.Q[arm + 2] = along(
    f.map((q) => q / g),
    X,
  );
}

// A toast: raise the glass, let it touch the others, drink, put it down. The table keeps time,
// each hand a moment apart.
const TOAST = 5.4;

function cheers(p) {
  // how far the hand is on its way to the middle, how far at the lips
  const t = p.party.t - p.party.late(p);
  if (t < 0 || t > TOAST) {
    return [0, 0];
  }

  return [
    ease(t / 0.95) * (1 - ease((t - 1.9) / 0.85)),
    ease((t - 1.95) / 0.9) * (1 - ease((t - 4.1) / 1.1)),
  ];
}

function toasting(p, make, city) {
  const [up, sip] = cheers(p);
  const size = p.size || 1;
  const s = Math.sin(p.face);
  const c = Math.cos(p.face);
  const y = city.ground(p.x, p.z);
  const pose = make({ chest: 0.06 - up * 0.5 + sip * 0.05, head: up * 0.3 + sip * 0.16 });
  const h = places(pose.root, pose.Q, size)[2];
  const rest = [p.x + s * 0.37 + c * 0.15, y + 0.82, p.z - c * 0.37 + s * 0.15];
  const mid = [
    p.party.x - s * 0.055,
    y + 1.13 + Math.sin(p.party.t * 9) * 0.006 * up,
    p.party.z + c * 0.055,
  ];
  const lips = [h[0] + s * 0.235 + c * 0.03, h[1] + 0.035, h[2] - c * 0.235 + s * 0.03];
  const w = 1 - Math.max(up, sip);
  const k = 1 / (w + up + sip);
  grasp(
    pose,
    rest.map((r, i) => (r * w + mid[i] * up + lips[i] * sip) * k),
    size,
    p.face,
  );
  pose.tip = sip * 1.15;
  return pose;
}

// At a rally: a pole in both hands, or a megaphone. "pump" goes from 0 to 1 and back with every
// shout. The pose tells where the thing is: "prop" has the place of the right hand and the way
// the pole points.
function carry(p, pose, city) {
  const size = p.size || 1;
  const s = Math.sin(p.face);
  const c = Math.cos(p.face);
  const T = p.clock || 0;
  const up = p.pump || 0;
  const [x, y, z] = pose.root;
  const at = (r, f, h) => [x + c * r + s * f, y + h * size, z + s * r - c * f];
  const own = Math.sin((p.look || 0) * 2.4 + p.x * 3.1);
  if (p.holds.kind === 'horn') {
    // speaks through a tin megaphone, the other arm beats time
    const on = p.speaks || 0;
    const low = at(0.24, 0.16, -0.02);
    const high = at(0.02, 0.21, 0.55);
    const hand = low.map((v, i) => v + (high[i] - v) * on);
    const out = [s * (0.35 + 0.65 * on), -0.9 * (1 - on) + 0.1 * on, -c * (0.35 + 0.65 * on)];
    const l = Math.hypot(...out);
    grasp(pose, hand, size, p.face);
    if (on > 0.02) {
      grasp(
        pose,
        at(-0.3 - 0.05 * up, 0.3, 0.3 + 0.34 * up).map(
          (v, i) => v * on + at(-0.24, 0.06, -0.1)[i] * (1 - on),
        ),
        size,
        p.face,
        -1,
      );
    }

    pose.prop = { p: hand, d: out.map((v) => v / l) };
    return pose;
  }

  const flag = p.holds.kind === 'flag';
  const banner = p.holds.kind === 'banner';
  const wave = flag ? Math.sin(T * 1.15 + own) * 0.2 : Math.sin(T * 0.8 + own * 3) * 0.035;
  const fore = flag ? 0.2 + Math.sin(T * 2.3 + own) * 0.05 : 0.05 + 0.03 * own;
  const dir = [c * wave + s * fore, 1, s * wave - c * fore];
  const l = Math.hypot(...dir);
  const d = dir.map((v) => v / l);
  const low = at(0.05, 0.25, (banner ? 0.06 : 0.02) + up * (banner ? 0.07 : 0.15));
  const gap = 0.29 * size;
  grasp(pose, low, size, p.face);
  grasp(
    pose,
    low.map((v, i) => v + d[i] * gap),
    size,
    p.face,
    -1,
  );
  pose.prop = { p: low, d };
  return pose;
}

function standing(p, city) {
  const pose = upright(p, city);
  if (p.wary && !p.doll) {
    flinch(p, pose, city);
  }

  return p.holds && !p.doll ? carry(p, pose, city) : pose;
}

function upright(p, city) {
  // walking, waiting or sitting
  if (p.mount > 0) {
    const A = riding(p.ride, city);
    const B = standing({ ...p, mount: 0 }, city);
    const k = ease(1 - p.mount);
    const Q = A.Q.map((q, b) => slerp(q, B.Q[b], k));
    const up = Math.sin(k * Math.PI);
    Q[8] = mul(Q[8], about(0.5 * up, 0, -0.35 * up));
    Q[10] = mul(Q[10], about(0.25 * up, 0, -0.35 * up));
    return { root: A.root.map((v, i) => v + (B.root[i] - v) * k), Q };
  }

  const size = p.size || 1;
  const base = heading(p.face);
  const g = p.floor != null ? () => p.floor : (x, z) => city.ground(x, z);
  if (p.pose === 'sit' && (p.state === 'stay' || p.sit > 0)) {
    const [t, k] = reach(THIGH, CALF, 0.36, 0.45, true);
    const nod = Math.sin((p.phase || 0) + (p.clock || 0) * 0.7) * 0.05;
    const up = {
      chest: 0.06,
      head: [-0.05 + nod, nod * 4 + (p.mad || p.heard > 0 ? p.glance || 0 : 0)],
      armL: 0.55,
      foreL: 1,
      armR: 0.4,
      foreR: 1.15,
    };
    if (p.mad) {
      temper(p, up, p.clock || 0);
    }

    const build = (more) => ({
      root: [p.x, g(p.x, p.z) + 0.55, p.z],
      Q: spread(
        base,
        bend({
          ...up,
          ...more,
          thighL: [t, 0.1],
          thighR: [t, -0.1],
          calfL: k,
          calfR: k - 0.12,
          footL: -t - k,
        }),
      ),
    });
    if (p.party) {
      const A = toasting(
        p,
        (more) =>
          build({ ...more, head: [up.head[0] + more.head, up.head[1] * (1 - cheers(p)[0]), 0] }),
        city,
      );
      if (!p.mad) {
        return A;
      }

      const B = build({});
      const w = clamp(p.mad * 3, 0, 1);
      return { root: A.root, tip: 0, Q: A.Q.map((q, b) => slerp(q, B.Q[b], w)) };
    }

    const { Q, root } = build({});
    if (p.state === 'stay' || p.sit >= 1) {
      return { root, Q };
    }

    const u = standing({ ...p, pose: '', sit: 0, act: '' }, city);
    const k2 = ease(p.sit);
    const lean = Math.sin(p.sit * Math.PI) * 0.42;
    const M = u.Q.map((q, b) => slerp(q, Q[b], k2));
    for (const b of [1, 2]) {
      M[b] = mul(M[b], about(-lean * (b === 1 ? 1 : 0.6)));
    }

    return { root: [root[0], u.root[1] + (root[1] - u.root[1]) * k2, root[2]], Q: M };
  }

  const v = p.step ?? p.pace ?? 0;
  const idle = 1 - ease(v / 0.38);
  const G = v > 0.01 ? gait(p, v, size) : null;
  const hurt = p.sore ? 0.35 : 0;
  let Q = G?.Q;
  let x = p.x;
  let z = p.z;
  if (G) {
    x += Math.cos(p.face) * G.shift;
    z += Math.sin(p.face) * G.shift;
  }

  if (hurt && Q) {
    const L = bend({});
    Q = Q.slice();
    Q[6] = mul(Q[4], about(3.2 * hurt));
    Q[1] = mul(Q[1], about(-hurt * 0.5));
  }

  if (idle > 0) {
    const S = waiting(p, base);
    Q = Q ? Q.map((q, b) => slerp(q, S[b], idle)) : S;
  }

  return { root: [x, settle(x, z, Q, size, g), z], Q };
}

// How far one full walking cycle (two steps) carries someone at this speed, in metres.
const stride = (v, size = 1) =>
  (v < 1.7 ? 0.46 + 0.57 * v : Math.min(1.75, 1.43 + 0.2 * (v - 1.7))) * size;
// Everybody has a walk of their own: "own" gives a number from -.5 to .5 for each trait.
const own = (p, i) => {
  const q = Math.sin(((p.look || 0) + 1) * (i + 1) * 12.9898) * 43758.5;
  return q - Math.floor(q) - 0.5;
};

// Walking: each foot lands on its heel, stays put while the body passes over it, rolls off its
// toes and swings through.
function gait(p, v, size) {
  const drift = p.drift || 0; // where they go, seen from where they face: 0 is straight ahead
  const on = Math.cos(drift);
  const across = Math.sin(drift);
  const c = (p.phase || 0) / (2 * Math.PI);
  const S = stride(v) * (drift ? (p.short ?? 1) : 1);
  const hold = v < 1.7 ? 0.6 : 0.5;
  const half = (S * hold) / 2;
  const big = clamp(v / 1.3, 0.3, 1.25);
  const lead = half * 0.76;
  const back = half * 1.24;
  const hip =
    (v < 1.7 ? 0.822 : 0.797) -
    0.026 * Math.min(1.6, (half / 0.4) ** 2) * (1 + Math.cos(4 * Math.PI * (c - 0.03)));
  const leg = (o) => {
    const u = c + o - Math.floor(c + o);
    let x;
    let y = 0;
    let tip;
    if (u < hold) {
      const t = u / hold;
      const r = clamp((t - 0.6) / 0.4, 0, 1) ** 1.5;
      x = lead - 2 * half * t + 0.045 * r;
      tip = t < 0.16 ? 0.3 * big * (1 - t / 0.16) : -0.72 * big * r;
      tip *= Math.max(0.25, on);
      y = 0.15 * Math.sin(Math.max(0, -tip));
    } else {
      const t = (u - hold) / (1 - hold);
      const e = t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.55;
      x = 0.045 - back + (2 * half - 0.045) * e;
      tip = (-0.72 * big + 1.02 * big * ease(t * 1.35)) * Math.max(0.25, on);
      y =
        0.15 * Math.sin(0.72 * big) * (1 - t) ** 1.6 + (0.05 + 0.035 * big) * Math.sin(Math.PI * t);
    }

    const [t, k] = reach(THIGH, CALF, x * on, hip - y, true);
    return { x, t, k, f: tip - t - k, u, out: across ? Math.atan((x * across) / hip) : 0 };
  };

  const L = leg(0);
  const R = leg(0.5);
  const s = Math.sin(c * 2 * Math.PI);
  const k = Math.cos(c * 2 * Math.PI);
  const arms = (0.16 + 0.3 * Math.min(1.2, big)) * (1 + own(p, 1) * 0.5);
  const lag = Math.cos(c * 2 * Math.PI - 0.3);
  const bag = p.bag ? 0.3 : 1;
  const pel = 0.075 * big;
  const roll = 0.04 * big * (1 + own(p, 2));
  const swing = Math.sin(2 * Math.PI * (c - 0.06));
  const round = clamp((p.rate || 0) * v, -2, 2);
  const glance = clamp((p.glance || 0) - (p.rate || 0) * 0.28 - (p.peek || 0), -1.2, 1.2);
  const stoop = own(p, 3) * 0.07;
  const base = mul(heading(p.face), about(-0.025 * v, -k * pel, swing * roll));
  const torso = [-0.02 - 0.022 * v - stoop, k * pel * 2.1, -swing * roll * 1.35 - round * 0.035];
  const elbow = 0.22 + 0.2 * big + own(p, 4) * 0.18;
  const Q = spread(
    base,
    bend({
      chest: torso,
      head: [
        0.03 + 0.022 * v + stoop * 0.8 + Math.cos(4 * Math.PI * (c - 0.02)) * 0.012,
        glance - k * pel * 1.1,
        swing * roll * 0.35 + round * 0.03,
      ],
      armL: [-arms * lag + 0.02, 0, -0.055 - own(p, 5) * 0.05],
      foreL: elbow + arms * 0.55 * Math.max(0, -lag),
      armR: [arms * lag * bag + 0.02, 0, 0.055 + own(p, 5) * 0.05],
      foreR:
        p.bag === 'bread' || p.bag === 'flowers'
          ? 1.55
          : p.bag
            ? 0.16
            : elbow + arms * 0.55 * Math.max(0, lag),
      thighL: [L.t + 0.025 * v, k * pel, 0.035 + L.out],
      calfL: L.k,
      footL: L.f,
      thighR: [R.t + 0.025 * v, k * pel, -0.035 + R.out],
      calfR: R.k,
      footR: R.f,
    }),
  );
  return { Q, shift: -Math.cos(2 * Math.PI * (c - 0.31)) * 0.016 * big };
}

// Nobody waits like a tin soldier: the weight goes from one leg to the other, the hands are
// somewhere, the eyes wander.
function waiting(p, base) {
  const T = p.clock || 0;
  const look = Math.abs(p.look || 0);
  const kind = look % 5;
  const m = Math.tanh(2.5 * Math.sin(T * 0.16 + look * 1.7));
  const breath = Math.sin(T * 1.3 + look) * 0.012;
  const wander = (Math.sin(T * 0.31 + look) * 0.6 + Math.sin(T * 0.83 + look * 2.1) * 0.4) * 0.3;
  const L = clamp(0.5 + m * 0.5, 0, 1);
  const R = 1 - L;
  const act = p.act || '';
  const glance = (p.glance || 0) - (p.peek || 0);
  const o = {
    chest: [-0.03 + breath, m * 0.06, m * 0.035],
    head: [0.04, glance - m * 0.1 + (p.peek || p.wary ? 0 : wander), -m * 0.03],
    thighL: [0.03 + 0.2 * L, 0.02 + 0.1 * L, -m * 0.03 + 0.01],
    calfL: -0.04 - 0.36 * L,
    footL: 0.01 + 0.16 * L,
    thighR: [0.03 + 0.2 * R, -0.02 - 0.1 * R, -m * 0.03 - 0.01],
    calfR: -0.04 - 0.36 * R,
    footR: 0.01 + 0.16 * R,
  };
  if (act === 'talk') {
    const e = Math.sin(T * 3.1 + look);
    const f = Math.sin(T * 2.2 + look * 2);
    const h = Math.max(0, Math.sin(T * 0.9 + look));
    Object.assign(o, {
      chest: [-0.05 + breath, m * 0.05 + f * 0.05, m * 0.03],
      head: [0.02 + e * 0.05, glance + f * 0.08, f * 0.03],
      armL: [0.3 + h * 0.25 + f * 0.1, 0.25, -0.12],
      foreL: 1.1 + e * 0.3 * h,
      armR: [0.5 + e * 0.18, -0.3, 0.16],
      foreR: 1.45 + f * 0.38,
    });
  } else if (act === 'listen') {
    Object.assign(o, {
      chest: [-0.03 + breath, m * 0.05, m * 0.035],
      head: [
        0.05 + Math.max(0, Math.sin(T * 2.6)) * 0.07 * (Math.sin(T * 0.7 + look) > 0.2 ? 1 : 0),
        glance,
        -m * 0.05,
      ],
      armL: kind === 1 ? [0.5, -0.55, 0.02] : [0.04, 0.1, -0.07],
      foreL: kind === 1 ? 1.55 : 0.3,
      armR: kind === 1 ? [0.42, 0.55, -0.02] : [-0.28, 0.9, 0.5],
      foreR: kind === 1 ? 1.7 : 1.4,
    });
  } else if (act === 'look') {
    const s = Math.sin(T * 0.55 + look);
    Object.assign(o, {
      chest: [-0.12 + breath, s * 0.1, m * 0.03],
      head: [-0.1 + Math.sin(T * 0.37) * 0.1, s * 0.35, 0],
      armL: [-0.4, 0.5, -0.12],
      foreL: 0.62,
      armR: [-0.4, -0.5, 0.12],
      foreR: 0.62,
    });
  } else if (act === 'drink') {
    const s = ease(Math.sin(T * 1.1) * 0.8 + 0.5);
    Object.assign(o, {
      chest: [-0.62 + breath, 0.1, 0],
      head: [-0.12 - s * 0.15, 0, 0],
      armL: [0.5, 0, -0.1],
      foreL: 0.7,
      armR: [1.15 + s * 0.25, 0, 0.02],
      foreR: 0.5 + s * 0.9,
    });
  } else if (act === 'door') {
    Object.assign(o, {
      chest: [-0.06, 0.12, 0],
      head: [-0.12, 0, 0],
      armR: [0.85, 0.1, 0.02],
      foreR: 0.75,
      armL: [0.03, 0, -0.06],
      foreL: 0.25,
    });
  } else if (act === 'dig') {
    // push the blade in with the body, lift, swing round, let it fly, come back
    const t = (T * 0.34 + look * 0.3) % 1;
    const key = [
      [0, -0.5, 0.1, 0.55, 0.1],
      [0.2, -0.92, 0.05, 0.75, 0.25],
      [0.34, -0.86, 0.05, 0.7, 0.3],
      [0.52, -0.42, 0.45, 0.75, 0.75],
      [0.64, -0.3, 1.15, 1.05, 0.6],
      [0.76, -0.36, 1, 0.8, 0.55],
      [1, -0.5, 0.1, 0.55, 0.1],
    ];
    let i = 1;
    while (key[i][0] < t) {
      i++;
    }

    const A = key[i - 1];
    const B = key[i];
    const f = ease((t - A[0]) / (B[0] - A[0]));
    const [ch, tw, lift, low] = [1, 2, 3, 4].map((n) => A[n] + (B[n] - A[n]) * f);
    const knee = clamp((-ch - 0.35) * 0.9, 0, 0.55);
    Object.assign(o, {
      chest: [ch, tw * 0.75, 0],
      head: [0.12 - ch * 0.12, tw * 0.25, 0],
      armL: [lift - ch * 0.35, 0.25, 0.1],
      foreL: 0.25 + low * 0.4,
      armR: [0.05 - ch * 0.3, -0.2, 0.12],
      foreR: 1.15 - low * 0.2,
      thighL: [0.3 + knee, 0.1, 0.06],
      calfL: -0.5 - knee,
      footL: 0.2,
      thighR: [-0.12 + knee * 0.6, -0.1, -0.06],
      calfR: -0.28 - knee,
      footR: 0.4,
    });
  } else if (act === 'lean') {
    Object.assign(o, {
      chest: [-0.2 + breath, 0.05, 0.04],
      head: [0.12, glance * 0.6 + wander * 1.2, -0.03],
      armL: [0.92, -0.42, 0],
      foreL: 0.72,
      armR: [0.86, 0.42, 0],
      foreR: 0.8,
      thighL: [0.12, 0.05, -0.02],
      calfL: -0.1,
      thighR: [-0.04, -0.1, -0.05],
      calfR: -0.2,
      footR: 0.2,
    });
  } else if (act === 'trowel') {
    // mortar from the board in the left hand, then long strokes up the wall
    const t = (T * 0.22 + look * 0.3) % 1;
    const load = ease(clamp((0.16 - Math.abs(t - 0.1)) / 0.1, 0, 1));
    const s = Math.sin(T * 3.4) * (1 - load);
    const side = Math.sin(T * 0.5) * 0.4;
    Object.assign(o, {
      chest: [-0.1 + load * -0.12 + breath, side * 0.35 - load * 0.2, 0],
      head: [0.1 - load * 0.3, side * 0.3 - load * 0.25, 0],
      armL: [0.55, -0.3, -0.05],
      foreL: 1.35,
      armR: [1.45 + s * 0.38 - load * 0.8, 0.1 + side * 0.4 + load * 0.4, 0.06],
      foreR: 0.55 - s * 0.3 + load * 0.75,
    });
  } else if (act === 'write') {
    const s = Math.sin(T * 9) * 0.03 * (Math.sin(T * 1.3) > -0.4 ? 1 : 0);
    Object.assign(o, {
      head: [-0.38 + Math.sin(T * 0.6) * 0.05, glance * 0.4, 0.03],
      armL: [0.42, -0.42, -0.06],
      foreL: 1.62,
      armR: [0.5 + s, 0.42 + s, 0.08],
      foreR: 1.55 + s * 2,
    });
  } else if (act === 'place') {
    Object.assign(o, {
      chest: [-0.5, 0.1, 0],
      head: [-0.1, 0, 0],
      armR: [1.35, 0.1, 0.05],
      foreR: 0.35,
      armL: [0.2, 0, -0.1],
      foreL: 0.4,
    });
  } else if (kind === 0) {
    Object.assign(o, { armL: [0.12, 0, -0.09], foreL: 0.5, armR: [-0.3, 0.9, 0.5], foreR: 1.45 });
  } // hand on the hip
  else if (kind === 1) {
    Object.assign(o, {
      armL: [0.5, -0.55, 0.02],
      foreL: 1.55,
      armR: [0.42, 0.55, -0.02],
      foreR: 1.7,
    });
  } // arms folded
  else if (kind === 2) {
    Object.assign(o, {
      armL: [-0.42, 0.5, -0.12],
      foreL: 0.62,
      armR: [-0.42, -0.5, 0.12],
      foreR: 0.62,
    });
  } // hands behind the back
  else if (kind === 3) {
    Object.assign(o, { armL: [-0.12, 0.3, -0.2], foreL: 0.55, armR: [0.1, 0, 0.06], foreR: 0.3 });
  } // one hand in a pocket
  else {
    Object.assign(o, { armL: [0.12, 0, -0.07], foreL: 0.3, armR: [0.06, 0, 0.06], foreR: 0.3 });
  }

  if (p.bag && act !== 'door') {
    Object.assign(
      o,
      p.bag === 'bread' || p.bag === 'flowers'
        ? { armR: [0.12, 0.1, 0.08], foreR: 1.55 }
        : { armR: [0.03, 0, 0.06], foreR: 0.14 },
    );
  }

  if (p.mad) {
    temper(p, o, T);
  }

  return spread(base, bend(o));
}

// Someone honked at: both hands ask what this is about, one arm waves the car off, or fingers at
// the temple wonder about the driver.
function temper(p, o, T) {
  const w = ease(p.mad);
  const way = (p.manner || 0) % 3;
  const b = Math.sin(T * 2 * Math.PI * 1.9);
  const h = Math.max(0, Math.sin(T * 2 * Math.PI * 0.85));
  const to =
    way === 0
      ? {
          chest: [-0.1 - b * 0.03, b * 0.03, 0],
          head: [0.1 + b * 0.05, 0, b * 0.05],
          armL: [0.76 + b * 0.15, 0.4, -0.34],
          foreL: 1.3 + b * 0.3,
          armR: [0.76 + b * 0.15, -0.4, 0.34],
          foreR: 1.3 + b * 0.3,
        }
      : way === 1
        ? {
            chest: [0.03 - h * 0.1, 0.22 - h * 0.3, 0],
            head: [0.04, 0.05, -0.05],
            armL: [-0.3, 0.9, -0.5],
            foreL: 1.4,
            armR: [0.75 + h * 1.25, -0.2, 0.25 + h * 0.15],
            foreR: 1.5 - h * 1.05,
          }
        : {
            chest: [-0.08, -0.05, 0],
            head: [-0.02, 0, 0.1 + b * 0.02],
            armL: [0.35, 0.3, -0.25],
            foreL: 1.15,
            armR: [1.45, 0.15, 0.5],
            foreR: 2.12 + b * 0.12,
          };
  if (p.bag) {
    delete to.armR;
    delete to.foreR;
  }

  const mix = (a = 0, c = 0) =>
    Array.isArray(c) || Array.isArray(a)
      ? [0, 1, 2].map((i) => {
          const q = (v) => (Array.isArray(v) ? v[i] || 0 : i ? 0 : v || 0);
          return q(a) + (q(c) - q(a)) * w;
        })
      : a + (c - a) * w;
  for (const k in to) {
    o[k] = mix(o[k], to[k]);
  }
}

// The player's car is near, see making-room.js: the upper body leans away from it, somebody at a wall
// stands flat, and fear does the rest. "lean", "flat" and "fear" go from 0 to 1.
const FRIGHT = {
  // a shoulder to the car, one knee up to the chest, the hands on the face
  curl: {
    lean: 0.4,
    chest: [-0.7, 0, 0],
    head: [-0.5, 0, 0],
    thighL: [1.95, 0, 0.05],
    calfL: -2.05,
    footL: -0.2,
    thighR: [0.42, 0, 0.04],
    calfR: -0.78,
    footR: 0.36,
    hands: {
      on: 'head',
      right: [0.055, 0.09, 0.17],
      left: [-0.055, 0.07, 0.17],
      elbow: [0.05, -1, 0.5],
    },
  },
  // back to the wall, both arms out to the sides, palms on it, the face turned away
  grab: {
    lean: 0,
    chest: [0.05, 0, 0],
    head: [0.1, 1.1, 0],
    thighL: [0.02, 0, 0.02],
    calfL: -0.03,
    footL: -0.2,
    thighR: [0.02, 0, -0.02],
    calfR: -0.03,
    footR: -0.2,
    hands: {
      on: 'chest',
      right: [0.7, 0.2, -0.1],
      left: [-0.7, 0.2, -0.1],
      elbow: [0, -1, 0],
    },
  },
  // both hands on the heart, leaning back, knees weak, the face turned away
  heart: {
    lean: 1.7,
    chest: [0.1, 0, 0],
    head: [0.15, 0.95, 0],
    thighL: [0.38, 0, 0.05],
    calfL: -0.6,
    footL: 0.22,
    thighR: [0.12, 0, -0.05],
    calfR: -0.4,
    footR: 0.28,
    hands: {
      on: 'chest',
      right: [0.01, 0.2, 0.165],
      left: [-0.09, 0.14, 0.165],
    },
  },
};
FRIGHT.faint = { ...FRIGHT.heart, head: [0.4, 0, 0] };
// Pressed against a wall, watching the car.
const FLAT = {
  chest: [0.05, 0, 0],
  armL: [-0.26, 0, -0.36],
  foreL: 0.12,
  armR: [-0.26, 0, 0.36],
  foreR: 0.12,
  thighL: [0.02, 0, 0.02],
  calfL: -0.03,
  thighR: [0.02, 0, -0.02],
  calfR: -0.03,
};

function flinch(p, pose, city) {
  const { fear, flat, kind, lean, away } = p.wary;
  const fright = fear && FRIGHT[kind];
  const k = fright ? ease(fear) : 0;
  const glance = p.glance || 0;
  const sits = p.pose === 'sit';
  const upper = (Q, angle) => {
    const w = Math.sin(angle / 2);
    const back = [away[1] * w, 0, -away[0] * w, Math.cos(angle / 2)];
    return Q.map((q, b) => (b > 0 && b < 7 ? mul(back, q) : q));
  };

  const mix = (Q, part) => {
    pose.Q = pose.Q.map((q, b) => (sits && (b === 0 || b > 6) ? q : slerp(q, Q[b], part)));
  };

  pose.Q = upper(pose.Q, lean * (1 - flat) * 0.17);
  if (flat) {
    mix(spread(heading(p.face), bend({ ...FLAT, head: [0.06, glance, 0] })), ease(flat));
  }

  if (fright) {
    mix(upper(frightened(p, pose, fright, glance, kind), fright.lean * 0.17), k);
  }

  if ((flat || fright) && !sits && p.floor == null) {
    const ground = (x, z) => city.ground(x, z);
    pose.root = [p.x, settle(p.x, p.z, pose.Q, p.size || 1, ground), p.z];
  }
}

function frightened(p, pose, fright, glance, kind) {
  const size = p.size || 1;
  const shake = Math.sin((p.clock || 0) * 47) * 0.012 * p.wary.fear;
  const [nod, turnAway] = fright.head;
  const toCar = Math.sign(glance) || 1;
  const Q = spread(
    heading(p.face),
    bend({
      ...fright,
      chest: [fright.chest[0] - shake, 0, 0],
      head: [nod + shake, -toCar * turnAway * (kind === 'curl' ? 0 : 1), 0],
    }),
  );
  const { hands } = fright;
  const there = { root: pose.root, Q };
  const limb = hands.on === 'head' ? 2 : 1;
  const from = places(pose.root, Q, size)[limb];
  for (const [hand, [side, up, ahead]] of [
    [1, hands.right],
    [-1, hands.left],
  ]) {
    const way = turn(Q[limb], [side * size, up * size, -ahead * size]);
    const spot = from.map((v, i) => v + way[i]);
    grasp(there, spot, size, p.face, hand, hands.elbow);
  }

  return Q;
}

function riding(a, city) {
  // on a bicycle or scooter
  const o = a.o;
  const s = Math.sin(o.a) * 0.5;
  const c = Math.cos(o.a) * 0.5;
  const y0 = city.ground(o.x - s, o.z + c);
  const y1 = city.ground(o.x + s, o.z - c);
  const pitch = Math.atan2(y1 - y0, 1);
  const base = mul(heading(o.a), about(pitch));
  const size = a.who.size || 1;
  const bike = a.type === 'bike';
  const seat = bike ? [0, 0.97, 0.2] : [0, 0.87, 0.36];
  const lean = bike ? -0.32 : -0.08;
  const ph = a.turn * 2.1;
  const hip = seat[1] - 0.015;
  const leg = (k) => {
    const f = bike ? seat[2] - 0.06 + Math.cos(ph + k) * 0.13 : seat[2] + 0.12;
    const d = bike ? hip - 0.36 + Math.sin(ph + k) * 0.13 : hip - 0.42;
    const [t, n] = reach(THIGH, CALF, f / size, d / size, true);
    return [t, n, bike ? -0.15 - (t + n) : -(t + n)];
  };

  const [tl, kl, fl] = leg(0);
  const [tr, kr, fr] = leg(Math.PI);
  const sy = seat[1] + 0.15 * size + Math.cos(lean) * 0.26 * size;
  const sz = seat[2] + Math.sin(lean) * 0.26 * size;
  const bar = bike ? [1.02, -0.36] : [1, -0.4];
  const [u, e] = reach(UPPER, LOWER, (sz - bar[1]) / size, (sy - bar[0]) / size, false);
  const Q = spread(
    base,
    bend({
      chest: lean,
      head: -lean * 0.8,
      armL: [u - lean, 0, -0.1],
      armR: [u - lean, 0, 0.1],
      foreL: e,
      foreR: e,
      thighL: [tl, 0.06],
      thighR: [tr, -0.06],
      calfL: kl,
      calfR: kr,
      footL: fl,
      footR: fr,
    }),
  );
  const d = turn(base, seat);
  return { root: [o.x + d[0], (y0 + y1) / 2 + d[1], o.z + d[2]], Q };
}

// At the wheel of a car: "at" is the hip, "wheel" the height and place of the steering wheel,
// both in the car's own space. "upright": on a high seat right over the front wheels, as in a
// van, with the feet close by.
function driving(at, wheel, upright) {
  const back = 0.2;
  const sy = at[1] + Math.cos(back) * 0.41;
  const sz = at[2] + Math.sin(back) * 0.41;
  const [u, e] = reach(UPPER, LOWER, sz - wheel[1] - 0.03, sy - wheel[0], false);
  const [t, k] = reach(THIGH, CALF, upright ? 0.42 : 0.7, at[1] - (upright ? 0.4 : 0.27), true);
  const Q = spread(
    about(back),
    bend({
      chest: 0,
      head: -back,
      armL: [u - back, 0, -0.06],
      armR: [u - back, 0, 0.06],
      foreL: e,
      foreR: e,
      thighL: [t - back, 0.1],
      thighR: [t - back + 0.05, -0.08],
      calfL: k,
      calfR: k - 0.05,
      footL: 0.5,
      footR: 0.4,
    }),
  );
  return { root: at, Q };
}

// Limbs as bodies: shape, half sizes, where its middle is from the joint, kilograms.
const LIMB = [
  ['box', [0.09, 0.05, 0.04], [0, 0.02, 0], 13],
  ['box', [0.1, 0.12, 0.045], [0, 0.18, 0], 24],
  ['ball', [0.1], [0, 0.13, -0.015], 5],
  ...[0, 1].map(() => ['rod', [0.08, 0.045], [0, -0.12, 0], 2.3]),
  ...[0, 1].map(() => ['rod', [0.1, 0.036], [0, -0.15, 0], 1.7]),
  ...[0, 1].map(() => ['rod', [0.13, 0.065], [0, -0.19, 0], 8]),
  ...[0, 1].map(() => ['rod', [0.16, 0.045], [0, -0.21, 0], 3.8]),
  ...[0, 1].map(() => ['box', [0.02, 0.01, 0.09], [0, -0.055, -0.05], 1.1]),
];
// How far each joint gives before it holds: [free angle, stiffness, damping]. Knees and elbows
// are hinges with hard stops.
const HOLD = {
  1: [0.45, 60, 3],
  2: [0.5, 14, 0.5],
  3: [1.7, 14, 0.25],
  4: [1.7, 14, 0.25],
  5: [9, 0, 0.12],
  6: [9, 0, 0.12],
  7: [1.1, 40, 0.8],
  8: [1.1, 40, 0.8],
  9: [9, 0, 0.35],
  10: [9, 0, 0.35],
  11: [0.4, 5, 0.1],
  12: [0.4, 5, 0.1],
};
const HINGE = { 5: [0, 2.4], 6: [0, 2.4], 9: [-2.3, 0], 10: [-2.3, 0] };

// Ways to get up, one after the other: seconds, then the pose. Lying on the back goes over
// sitting, on the front over hands and knees.
const SIT = {
  tilt: 0.2,
  chest: -0.35,
  head: -0.1,
  armL: [-0.75, 0, -0.3],
  armR: [-0.65, 0, 0.3],
  foreL: 0.25,
  foreR: 0.25,
  thighL: 1.9,
  calfL: -0.98,
  thighR: 1.55,
  calfR: -0.35,
  footR: -0.2,
};
const FOURS = {
  tilt: -1.3,
  chest: 0.1,
  head: 0.45,
  armL: 1.25,
  armR: 1.35,
  foreL: 0.2,
  foreR: 0.1,
  thighL: 1.35,
  thighR: 1.2,
  calfL: -1.55,
  calfR: -1.5,
  footL: -0.6,
  footR: -0.6,
};
const SQUAT = {
  tilt: -0.55,
  chest: -0.25,
  head: 0.35,
  armL: [0.7, 0, -0.1],
  armR: [1.1, 0, 0.1],
  foreL: 0.7,
  foreR: 0.3,
  thighL: 1.95,
  calfL: -2,
  footL: 0.6,
  thighR: 0.75,
  calfR: -1.9,
  footR: -0.3,
};
const BENT = {
  tilt: -0.6,
  chest: -0.3,
  head: 0.3,
  armL: [0.85, 0, -0.12],
  armR: [0.85, 0, 0.12],
  foreL: 0.35,
  foreR: 0.35,
  thighL: 1,
  calfL: -0.75,
  footL: 0.35,
  thighR: 0.95,
  calfR: -0.7,
  footR: 0.35,
};
const RUB = {
  tilt: -0.04,
  chest: -0.12,
  head: [-0.15, 0.2],
  armL: 0.08,
  foreL: 0.25,
  armR: [1.7, 0, 0.45],
  foreR: 2.25,
  thighL: 0.06,
  calfL: -0.1,
  thighR: 0.1,
  calfR: -0.16,
  footL: 0.08,
  footR: 0.1,
};
const STAND = {
  tilt: 0,
  foreL: 0.16,
  foreR: 0.16,
  armL: [0.03, 0, -0.05],
  armR: [0.03, 0, 0.05],
  calfL: -0.06,
  calfR: -0.06,
  thighL: 0.04,
  thighR: 0.04,
};
const DOWN = 4;
const rise = (first) => [
  [0.9, first],
  [0.1, first],
  [0.8, SQUAT],
  [0.6, BENT],
  [0.15, BENT],
  [0.5, RUB],
  [0.2, RUB],
  [0.4, STAND],
]; // DOWN: seconds from the hit until they start to get up

class Doll {
  // "pose" is how the person was standing, "push" the speed [x, z] of what hit them.
  constructor(R, w, city, p, pose, push, rand = Math.random) {
    this.R = R;
    this.w = w;
    this.city = city;
    this.p = p;
    this.size = p.size || 1;
    this.rand = rand;
    this.pose = pose;
    this.fall(push, p.vx || 0, p.vz || 0);
  }

  fall([vx, vz], ux = 0, uz = 0) {
    const { R, w, size } = this;
    const { root, Q } = this.pose;
    const P = places(root, Q, size);
    const v = Math.hypot(vx, vz);
    this.phase = 'fall';
    this.t = 0;
    this.still = 0;
    this.lie = DOWN;
    const share = [0.6, 0.2, 0.05, 0.2, 0.2, 0.2, 0.2, 0.9, 0.9, 1, 1, 1, 1];
    const spin = (this.rand() - 0.5) * Math.min(3, v * 0.4);
    const up = Math.min(1.6, v * 0.13);
    this.b = LIMB.map(([kind, h, c, m], i) => {
      const b = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(P[i][0], P[i][1] + 0.01, P[i][2])
          .setRotation({ x: Q[i][0], y: Q[i][1], z: Q[i][2], w: Q[i][3] })
          .setLinvel(ux + (vx - ux) * share[i], up, uz + (vz - uz) * share[i])
          .setAngvel({ x: 0, y: spin, z: 0 })
          .setAngularDamping(0.9)
          .setLinearDamping(0.05)
          .setAdditionalSolverIterations(6),
      );
      const k = h.map((x) => x * size);
      const d =
        kind === 'ball'
          ? R.ColliderDesc.ball(k[0])
          : kind === 'rod'
            ? R.ColliderDesc.capsule(k[0], k[1])
            : R.ColliderDesc.roundCuboid(k[0], k[1], k[2], (i > 10 ? 0.02 : 0.05) * size);
      w.createCollider(
        d
          .setTranslation(c[0] * size, c[1] * size, c[2] * size)
          .setMass(m * size * size)
          .setFriction(0.75)
          .setRestitution(0.12)
          .setCollisionGroups((BODY << 16) | FIXED | PROP | CAR | PLAYER),
        b,
      );
      return b;
    });
    for (let i = 1; i < 13; i++) {
      const q = PARENT[i];
      const a = JOINT[i].map((x, c) => (x - JOINT[q][c]) * size);
      const at = { x: a[0], y: a[1], z: a[2] };
      const o = { x: 0, y: 0, z: 0 };
      const hinge = HINGE[i];
      const j = w.createImpulseJoint(
        hinge ? R.JointData.revolute(at, o, { x: 1, y: 0, z: 0 }) : R.JointData.spherical(at, o),
        this.b[q],
        this.b[i],
        true,
      );
      if (hinge) {
        j.setLimits(...hinge);
      }
    }
  }

  hold(dt) {
    // called before each step of the Rapier world: joints that do not bend too far
    for (const b of this.b) {
      const v = b.linvel();
      if (v.y > 3.6) {
        b.setLinvel({ x: v.x, y: 3.6, z: v.z }, true);
      }
    } // nobody flies over the roofs

    const q = this.b.map((b) => {
      const r = b.rotation();
      return [r.x, r.y, r.z, r.w];
    });
    const w = this.b.map((b) => b.angvel());
    for (let i = 1; i < 13; i++) {
      const [free, k, c] = HOLD[i];
      const p = PARENT[i];
      const r = mul(inv(q[p]), q[i]);
      const s = r[3] < 0 ? -1 : 1;
      const l = Math.hypot(r[0], r[1], r[2]);
      const a = 2 * Math.atan2(l, r[3] * s);
      const f = l > 1e-5 && a > free ? (-k * (a - free) * s) / l : 0;
      const t = turn(q[p], [r[0] * f, r[1] * f, r[2] * f]);
      const e = {
        x: (t[0] - c * (w[i].x - w[p].x)) * dt,
        y: (t[1] - c * (w[i].y - w[p].y)) * dt,
        z: (t[2] - c * (w[i].z - w[p].z)) * dt,
      };
      this.b[i].applyTorqueImpulse(e, true);
      this.b[p].applyTorqueImpulse({ x: -e.x, y: -e.y, z: -e.z }, true);
    }
  }

  // A wheel on top of someone pins what is under it, and the city's "lumps" lift the wheel over
  // them.
  press(car, dt) {
    const P = (this.spots = places(this.pose.root, this.pose.Q, this.size));
    const low = (i) => P[i][1] - this.city.ground(P[i][0], P[i][2]) < 0.45;
    const add = (i, j, h, r) => {
      if (low(i) && low(j)) {
        this.city.lumps.push([P[i][0], P[i][2], P[j][0], P[j][2], h, r]);
      }
    };

    add(0, 2, 0.17, 0.36);
    add(7, 9, 0.1, 0.27);
    add(8, 10, 0.1, 0.27);
    add(9, 11, 0.07, 0.24);
    add(10, 12, 0.07, 0.24);
    add(3, 5, 0.06, 0.22);
    add(4, 6, 0.06, 0.22);
    const hd = turn(this.pose.Q[2], [0, 0.15, 0]);
    if (low(2)) {
      this.city.lumps.push([P[2][0], P[2][2], P[2][0] + hd[0], P[2][2] + hd[2], 0.13, 0.27]);
    }

    if (
      this.phase !== 'fall' ||
      Math.abs(car.position[0] - P[0][0]) + Math.abs(car.position[2] - P[0][2]) > 5
    ) {
      return;
    }

    for (const k of car.wheels) {
      if (k.load > 1) {
        for (let i = 0; i < 13; i++) {
          const c = LIMB[i][2];
          const d = turn(this.pose.Q[i], c);
          const x = P[i][0] + d[0];
          const z = P[i][2] + d[2];
          if (Math.hypot(k.placeX - x, k.placeZ - z) > 0.3 || !low(i)) {
            continue;
          }

          const b = this.b[i];
          const v = b.linvel();
          const g = Math.exp(-dt * 30);
          b.setLinvel(
            {
              x: v.x * g + car.velocity[0] * 0.12 * (1 - g),
              y: Math.min(v.y, 0.3),
              z: v.z * g + car.velocity[2] * 0.12 * (1 - g),
            },
            true,
          );
        }
      }
    }
  }

  read() {
    const t = this.b[0].translation();
    this.pose = {
      root: [t.x, t.y, t.z],
      Q: this.b.map((b) => {
        const q = b.rotation();
        return [q.x, q.y, q.z, q.w];
      }),
    };
  }

  free() {
    for (const b of this.b || []) {
      this.w.removeRigidBody(b);
    }

    this.b = null;
  }

  near(car, room, spots = this.spots || [this.pose.root]) {
    const h = car.heading;
    const s = Math.sin(h);
    const c = Math.cos(h);
    const o = car.spec.bodyBack || 0;
    return spots.some((p) => {
      const x = p[0] - car.position[0] + s * o;
      const z = p[2] - car.position[2] - c * o;
      return (
        Math.abs(x * c + z * s) < car.spec.width / 2 + room &&
        Math.abs(x * s - z * c) < car.spec.length / 2 + room
      );
    });
  }

  step(dt, car) {
    this.t += dt;
    if (this.phase === 'fall') {
      if (!this.b) {
        return;
      }

      const v = this.b[0].linvel();
      const u = this.b[1].linvel();
      const lost =
        !Number.isFinite(this.pose.root[1]) ||
        this.pose.root[1] < this.city.ground(this.pose.root[0], this.pose.root[2]) - 1.5;
      if (lost) {
        this.free();
        this.phase = 'done';
        return;
      }

      this.still =
        Math.hypot(v.x, v.y, v.z) + Math.hypot(u.x, u.y, u.z) < 0.5 ? this.still + dt : 0;
      // the car stands over them: they crawl out from under it
      this.under = this.near(car, 0.35) && Math.abs(car.speed) < 0.3 ? (this.under || 0) + dt : 0;
      if (
        this.t > this.lie &&
        (this.still > 0.15 || this.t > this.lie + 3) &&
        (!this.near(car, 0.35) || this.under > 0.3)
      ) {
        this.wake(car);
      }
    } else if (this.phase === 'rise') {
      this.rise(car);
    }
  }

  wake(car) {
    const trapped = this.near(car, 0.35);
    this.free();
    const { Q, root } = this.pose;
    const f = turn(Q[0], [0, 0, -1]);
    const u = turn(Q[0], [0, 1, 0]);
    const back = f[1] > -0.1;
    const way = back ? -1 : 1;
    const city = this.city;
    let hx = u[0] * way;
    let hz = u[2] * way;
    if (Math.hypot(hx, hz) < 0.3) {
      hx = f[0];
      hz = f[2];
    }

    this.face = Math.atan2(hx, -hz);
    this.keys = rise(back ? SIT : FOURS).map(([s, o]) => ({
      s,
      base: mul(heading(this.face), about(o.tilt)),
      L: bend(o),
    }));
    this.from = { base: Q[0], L: Q.map((q, b) => (b ? mul(inv(Q[PARENT[b]]), q) : 0)) };
    this.k = 0;
    this.t = 0;
    this.phase = 'rise';
    this.y0 = root[1];
    this.feet = null;
    if (trapped) {
      this.keys[0].s = 1.8;
    }

    this.shift = [0, 0];
    const [x, z] = [root[0], root[2]];
    const bad = (x, z) =>
      city.inside(x, z) ||
      city.inside(x + 0.3, z) ||
      city.inside(x - 0.3, z) ||
      city.inside(x, z + 0.3) ||
      city.inside(x, z - 0.3) ||
      (trapped && this.near(car, 0.45, [[x, 0, z]]));
    if (bad(x, z)) {
      out: for (let r = 0.2; r < 5; r += 0.2) {
        for (let a = 0; a < 6.28; a += 0.5) {
          if (!bad(x + Math.cos(a) * r, z + Math.sin(a) * r)) {
            this.shift = [Math.cos(a) * r, Math.sin(a) * r];
            break out;
          }
        }
      }
    } // ended up against a wall or under the car: get up beside it
  }

  rise(car) {
    let key = this.keys[this.k];
    if (this.t > key.s) {
      this.t -= key.s;
      this.from = key;
      this.k++;
      key = this.keys[this.k];
      if (!key) {
        this.phase = 'done';
        this.k--;
        this.p.face = this.face;
        return;
      }

      if (this.k === 1) {
        const P = places(this.pose.root, this.pose.Q, this.size);
        this.feet = [(P[11][0] + P[12][0]) / 2, (P[11][2] + P[12][2]) / 2];
      }
    }

    const t = ease(this.t / key.s);
    const base = slerp(this.from.base, key.base, t);
    const L = key.L.map((q, b) => (b ? slerp(this.from.L[b], q, t) : 0));
    const Q = spread(base, L);
    const g = (x, z) => this.city.ground(x, z);
    let [x, , z] = this.pose.root;
    if (this.feet) {
      const P = places([0, 0, 0], Q, this.size);
      x = this.feet[0] - (P[11][0] + P[12][0]) / 2;
      z = this.feet[1] - (P[11][2] + P[12][2]) / 2;
    } else {
      const d = t - (this.was || 0);
      this.was = t;
      x += this.shift[0] * d;
      z += this.shift[1] * d;
    }

    const y = settle(x, z, Q, this.size, g);
    this.pose = {
      root: [x, this.k ? y : this.y0 + (y - this.y0) * ease((this.t / key.s) * 2), z],
      Q,
    };
  }
}
// Any pose: where the pelvis is, which way it faces, and the angles of the joints.
const posed = (at, face, o) => ({
  root: at,
  Q: spread(mul(heading(face), about(o.tilt || 0)), bend(o)),
});

export {
  Doll,
  posed,
  grasp,
  TOAST,
  stride,
  mul,
  about,
  standing,
  riding,
  driving,
  places,
  turn,
  NAMES,
  PARENT,
  TALL,
};
