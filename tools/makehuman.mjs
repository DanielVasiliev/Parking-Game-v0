// People from the MakeHuman base body, its shape targets and MakeHuman community clothes (all CC0).
// For tools/people.mjs and tools/window-women.mjs. The first two arguments of both are the folders
// with the body and with the clothes.
import { readFileSync } from 'node:fs';
const [data, extra] = process.argv.slice(2);
const json = (f) => JSON.parse(readFileSync(f));
// The part of a skin's picture with the head: x0, y0, x1, y1.
const HEAD = [0.71, 0.15, 1, 0.86];
const BONES = [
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
const JOINT = [
  'pelvis',
  'spine_02',
  'neck_01',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'thigh_l',
  'thigh_r',
  'calf_l',
  'calf_r',
  'foot_l',
  'foot_r',
];
const rig = json(`${data}/rigs/game_engine.json`).bones;
const rigWeights = readFileSync(`${data}/rigs/game_engine.bin`);
const boneOf = rig.map((b) => {
  if (/^clavicle/.test(b.name)) {
    return b.name.endsWith('_l') ? 13 : 14;
  }

  let k = b;
  while (true) {
    const i = JOINT.indexOf(k.name);
    if (i >= 0) {
      return i;
    }

    if (/spine_01|Root/.test(k.name)) {
      return 0;
    }

    k = rig.find((r) => r.name === k.parent);
  }
});
const meshInfo = json(`${data}/mesh.json`);
const raw = readFileSync(`${data}/mesh.bin`);
const slice = (T, at, n) =>
  new T(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + at + n * 4));
const nv = meshInfo.vertexCount;
const nr = meshInfo.renderCount;
const base = slice(Float32Array, 0, nv * 3);
const baseMap = slice(Uint32Array, nv * 12, nr);
const baseUV = slice(Float32Array, nv * 12 + nr * 4, nr * 2);
const baseQuads = slice(Uint32Array, nv * 12 + nr * 12, meshInfo.quadCornerCount);

function morph(p) {
  const v = Float32Array.from(base);
  const add = (f, w) => {
    if (w < 0.001) {
      return;
    }

    const b = readFileSync(`${data}/targets/${f}.bin`);
    const n = b.readUInt32LE(0);
    for (let i = 0; i < n; i++) {
      const k = b.readUInt16LE(4 + i * 2);
      for (let c = 0; c < 3; c++) {
        v[k * 3 + c] += (b.readInt16LE(4 + n * 2 + i * 6 + c * 2) / 1000) * w;
      }
    }
  };

  const old = Math.max(0, (p.age - 0.5) * 2);
  const ages = [
    ['young', 1 - old],
    ['old', old],
  ];
  const split = (x, a) =>
    x < 0.5
      ? [
          [a[0], 1 - x * 2],
          [a[1], x * 2],
        ]
      : [
          [a[1], 2 - x * 2],
          [a[2], x * 2 - 1],
        ];
  const muscles = split(p.muscle, ['minmuscle', 'averagemuscle', 'maxmuscle']);
  const weights = split(p.weight, ['minweight', 'averageweight', 'maxweight']);
  for (const [a, wa] of ages) {
    add(`macrodetails/caucasian-${p.sex}-${a}`, wa);
    for (const [m, wm] of muscles) {
      for (const [w, ww] of weights) {
        add(`macrodetails/universal-${p.sex}-${a}-${m}-${w}`, wa * wm * ww);
        add(
          `macrodetails/height/${p.sex}-${a}-${m}-${w}-${p.height < 0.5 ? 'minheight' : 'maxheight'}`,
          wa * wm * ww * Math.abs(p.height - 0.5) * 2,
        );
      }
    }
  }

  for (const [target, weight] of Object.entries(p.features ?? {})) {
    add(target, weight);
  }

  return v;
}

// Bend the fingers a little towards the palm, so hands look at ease and close around a steering
// wheel.
const headOf = (v, name) => {
  const h = rig.find((b) => b.name === name).head;
  const s = [0, 0, 0];
  for (const k of h) {
    for (let c = 0; c < 3; c++) {
      s[c] += v[k * 3 + c] / h.length;
    }
  }

  return s;
};

const spin = (axis, a) => {
  const [x, y, z] = norm(axis);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
};

function curl(v) {
  const move = new Map();
  const times = (a, b) =>
    a.map((r) => [0, 1, 2].map((c) => r[0] * b[0][c] + r[1] * b[1][c] + r[2] * b[2][c]));
  for (const s of ['l', 'r']) {
    const hand = headOf(v, `hand_${s}`);
    let palm = norm(
      cross(sub(headOf(v, `index_01_${s}`), hand), sub(headOf(v, `pinky_01_${s}`), hand)),
    );
    if (palm[1] > 0) {
      palm = palm.map((x) => -x);
    }

    for (const [f, bend] of [
      ['index', [0.45, 0.65, 0.4]],
      ['middle', [0.5, 0.7, 0.45]],
      ['ring', [0.55, 0.75, 0.45]],
      ['pinky', [0.6, 0.75, 0.45]],
      ['thumb', [0.1, 0.25, 0.3]],
    ]) {
      let R = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ];
      let at = null;
      let was = null;
      for (let j = 1; j < 4; j++) {
        const name = `${f}_0${j}_${s}`;
        const h = headOf(v, name);
        const dir =
          j < 3 ? sub(headOf(v, `${f}_0${j + 1}_${s}`), h) : sub(h, headOf(v, `${f}_02_${s}`));
        const to = at ? mulV(R, sub(h, was)).map((x, c) => x + at[c]) : h;
        R = times(R, spin(cross(dir, palm), bend[j - 1]));
        at = to;
        was = h;
        move.set(
          rig.findIndex((b) => b.name === name),
          { R, h, to },
        );
      }
    }
  }

  for (let k = 0; k < nv; k++) {
    const x = [...v.slice(k * 3, k * 3 + 3)];
    const s = [0, 0, 0];
    let any = false;
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const w = rigWeights[k * 8 + 4 + i];
      if (!w) {
        continue;
      }

      const m = move.get(rigWeights[k * 8 + i]);
      sum += w;
      if (m) {
        any = true;
      }

      const q = m ? mulV(m.R, sub(x, m.h)).map((c, j) => c + m.to[j]) : x;
      for (let c = 0; c < 3; c++) {
        s[c] += q[c] * w;
      }
    }

    if (any) {
      for (let c = 0; c < 3; c++) {
        v[k * 3 + c] = s[c] / sum;
      }
    }
  }

  return v;
}

/** What moves a point of the body: [name of the bone, weight] each. */
const bonesAt = (k) =>
  [0, 1, 2, 3]
    .filter((i) => rigWeights[k * 8 + 4 + i])
    .map((i) => [rig[rigWeights[k * 8 + i]].name, rigWeights[k * 8 + 4 + i]]);

function weightsOf(refs) {
  const s = new Float64Array(15);
  for (const [k, w] of refs) {
    for (let i = 0; i < 4; i++) {
      s[boneOf[rigWeights[k * 8 + i]]] += Math.max(0, w) * rigWeights[k * 8 + 4 + i];
    }
  }

  return s;
}

// A garment, hair or shoes laid on the body: every point hangs on three points of the body.
function item(name) {
  if (name[0] !== '+') {
    const dir = /^(short|bob|long)/.test(name)
      ? 'hair'
      : /^eyebrow/.test(name)
        ? 'eyebrows'
        : /^eyelash/.test(name)
          ? 'eyelashes'
          : 'clothes';
    const f = name === 'eye' ? `${data}/eye` : `${data}/proxies/${dir}/${name}`;
    const d = json(`${f}.json`);
    const tri = [];
    for (let i = 0; i < d.quads.length; i += 4) {
      const [a, b, c, e] = d.quads.slice(i, i + 4);
      tri.push(a, b, c);
      if (e !== c && e !== a) {
        tri.push(a, c, e);
      }
    }

    return { ...d, tri, image: name === 'eye' ? `${data}/textures/eye_brown.png` : `${f}.webp` };
  }

  const f = `${extra}/${name.slice(1)}`;
  const d = json(`${f}.json`);
  const b = readFileSync(`${f}.bin`);
  const L = d.layout;
  const get = (k) => {
    const [at, n, t] = L[k];
    return new (t === 'I' ? Uint32Array : Float32Array)(
      b.buffer.slice(b.byteOffset + at, b.byteOffset + at + n * 4),
    );
  };

  const r = get('refs');
  const w = get('weights');
  const o = get('offsets');
  const fit = [];
  for (let i = 0; i < r.length; i += 3) {
    fit.push([r[i], r[i + 1], r[i + 2], w[i], w[i + 1], w[i + 2], o[i], o[i + 1], o[i + 2]]);
  }

  const gone = [...get('delete')];
  const jpg =
    readFileSync(`${extra}/${name.slice(1)}.json`) &&
    ['jpg', 'webp']
      .map((e) => `${f}.${e}`)
      .find((x) => {
        try {
          return readFileSync(x);
        } catch {
          return 0;
        }
      });
  return {
    fit,
    scale: d.scale,
    map: [...get('source')],
    uv: [...get('uv')],
    tri: [...get('indices')],
    hide: gone.flatMap((k) => [k, k]),
    image: jpg,
  };
}

function dress(v, d) {
  const S = ['x', 'y', 'z'].map((c, i) => {
    const [a, b, r] = d.scale[c];
    return Math.abs(v[a * 3 + i] - v[b * 3 + i]) / r;
  });
  return {
    pos: d.map.map((k) => {
      const f = d.fit[k];
      return [0, 1, 2].map(
        (c) =>
          f[3] * v[f[0] * 3 + c] +
          f[4] * v[f[1] * 3 + c] +
          f[5] * v[f[2] * 3 + c] +
          f[6 + c] * S[c],
      );
    }),
    key: d.map,
    wt: d.map.map((k) => {
      const f = d.fit[k];
      return weightsOf([
        [f[0], f[3]],
        [f[1], f[4]],
        [f[2], f[5]],
      ]);
    }),
    uv: d.map.map((_, i) => [d.uv[i * 2], 1 - d.uv[i * 2 + 1]]),
    tri: d.tri,
  };
}

const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((x) => x / l);
};

const sub = (a, b) => a.map((x, i) => x - b[i]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function turnTo(a, b) {
  a = norm(a);
  b = norm(b);
  const c = cross(a, b);
  const d = dot(a, b);
  const k = 1 / (1 + d);
  return [
    [c[0] * c[0] * k + d, c[0] * c[1] * k - c[2], c[0] * c[2] * k + c[1]],
    [c[1] * c[0] * k + c[2], c[1] * c[1] * k + d, c[1] * c[2] * k - c[0]],
    [c[2] * c[0] * k - c[1], c[2] * c[1] * k + c[0], c[2] * c[2] * k + d],
  ];
}

const mulV = (m, v) => m.map((r) => dot(r, v));

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/**
 * A person with everything in "items" on, standing at ease and facing -z, in metres.
 * { parts, joints, hands }: each part has pos, nor, uv, wt (weights of the bones), key and tri. "hands"
 * has the places of the wrists and of all joints of the fingers, by name. With "straightFingers" they
 * are not bent.
 */
function makePerson(p, items, { straightFingers = false } = {}) {
  const v = straightFingers ? morph(p) : curl(morph(p));
  const joint = [...JOINT, 'clavicle_l', 'clavicle_r'].map((j) => {
    const h = rig.find((b) => b.name === j).head;
    const s = [0, 0, 0];
    for (const k of h) {
      for (let c = 0; c < 3; c++) {
        s[c] += v[k * 3 + c] / h.length;
      }
    }

    return s;
  });
  const hidden = new Uint8Array(nv);
  for (const k in items) {
    const h = items[k].hide;
    for (let i = 0; i < h.length; i += 2) {
      for (let j = h[i]; j <= h[i + 1]; j++) {
        hidden[j] = 1;
      }
    }
  }

  const body = { pos: [], key: [], wt: [], uv: [], tri: [] };
  for (let i = 0; i < nr; i++) {
    const k = baseMap[i];
    body.pos.push([...v.slice(k * 3, k * 3 + 3)]);
    body.key.push(k);
    body.wt.push(weightsOf([[k, 1]]));
    body.uv.push([baseUV[i * 2], 1 - baseUV[i * 2 + 1]]);
  }

  for (let i = 0; i < baseQuads.length; i += 4) {
    const q = [...baseQuads.slice(i, i + 4)];
    const k = q.map((j) => baseMap[j]);
    if (
      k.some((j) => j >= 13380) ||
      k.every((j) => hidden[j]) ||
      q.every((j) => baseUV[j * 2] > 0.72 && baseUV[j * 2 + 1] < 0.135)
    ) {
      continue;
    } // the last one: inside of the mouth

    body.tri.push(q[0], q[1], q[2]);
    if (q[3] !== q[2] && q[3] !== q[0]) {
      body.tri.push(q[0], q[2], q[3]);
    }
  }

  const parts = { body };
  for (const k in items) {
    parts[k] = dress(v, items[k]);
  }

  // Stand easy: arms and legs hang straight down, then turn to face -z in metres.
  const up = [...PARENT, 1, 1];
  up[3] = 13;
  up[4] = 14;
  const M = up.map(() => [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]);
  const now = joint.map((j) => [...j]);
  const tip = { 3: 5, 4: 6, 7: 9, 8: 10 };
  const hand = (k) => {
    const h = rig.find((b) => b.name === `hand_${k === 5 ? 'l' : 'r'}`).head;
    const s = [0, 0, 0];
    for (const j of h) {
      for (let c = 0; c < 3; c++) {
        s[c] += v[j * 3 + c] / h.length;
      }
    }

    return s;
  };

  const foot = { 9: 11, 10: 12 };
  for (const b of [3, 4, 5, 6, 7, 8, 9, 10]) {
    const end = b === 5 || b === 6 ? hand(b) : joint[tip[b] ?? foot[b]];
    const side = Math.sign(joint[b][0]);
    const d =
      b === 3 || b === 4
        ? [side * 0.1, -1, -0.02]
        : b === 5 || b === 6
          ? [side * 0.02, -1, 0.1]
          : [side * 0.015, -1, 0];
    M[b] = turnTo(sub(end, joint[b]), d);
  }

  for (const c of [13, 14]) {
    const s = joint[c][0] > 0 ? -0.2 : 0.2;
    M[c] = [
      [Math.cos(s), -Math.sin(s), 0],
      [Math.sin(s), Math.cos(s), 0],
      [0, 0, 1],
    ];
  }

  for (const f of [11, 12]) {
    M[f] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
  }

  for (const b of [1, 2, 13, 14, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const q = up[b];
    const r = mulV(M[q], sub(joint[b], joint[q]));
    now[b] = now[q].map((x, c) => x + r[c]);
  }

  let low = 9e9;
  for (const k in parts) {
    const g = parts[k];
    g.pos = g.pos.map((x, i) => {
      const w = g.wt[i];
      const s = [0, 0, 0];
      let sum = 0;
      for (let b = 0; b < 15; b++) {
        if (w[b]) {
          const r = mulV(M[b], sub(x, joint[b]));
          for (let c = 0; c < 3; c++) {
            s[c] += (r[c] + now[b][c]) * w[b];
          }

          sum += w[b];
        }
      }

      return s.map((c) => c / sum);
    });
    for (const i of new Set(g.tri)) {
      low = Math.min(low, g.pos[i][1]);
    }
  }

  for (const k in parts) {
    for (const w of parts[k].wt) {
      w[1] += w[13] + w[14];
      w[13] = w[14] = 0;
    }
  }

  if (parts.hat) {
    let brim = 9e9;
    for (const x of parts.hat.pos) {
      brim = Math.min(brim, x[1]);
    }

    const g = parts.hair;
    const t = [];
    for (let i = 0; i < g.tri.length; i += 3) {
      if ([0, 1, 2].some((j) => g.pos[g.tri[i + j]][1] < brim + 0.35)) {
        t.push(g.tri[i], g.tri[i + 1], g.tri[i + 2]);
      }
    }

    g.tri = t;
  } // no hair through the hat

  const place = (x) => [-x[0] / 10, (x[1] - low) / 10, -x[2] / 10];
  for (const k in parts) {
    const g = parts[k];
    g.pos = g.pos.map(place);
    const s = new Map();
    for (let i = 0; i < g.tri.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => g.tri[i + j]);
      const q = cross(sub(g.pos[b], g.pos[a]), sub(g.pos[c], g.pos[a]));
      for (const j of [a, b, c]) {
        const t = s.get(g.key[j]) ?? [0, 0, 0];
        s.set(
          g.key[j],
          t.map((x, c) => x + q[c]),
        );
      }
    }

    g.nor = g.key.map((j) => norm(s.get(j) ?? [0, 1, 0]));
  }

  const hands = {};
  for (const { name } of rig) {
    const side = /^(hand|thumb|index|middle|ring|pinky).*_([lr])$/.exec(name)?.[2];
    if (side) {
      const fore = side === 'l' ? 5 : 6;
      const at = mulV(M[fore], sub(headOf(v, name), joint[fore]));
      hands[name] = place(at.map((x, c) => x + now[fore][c]));
    }
  }

  return { parts, joints: now.slice(0, 13).map(place), hands };
}

export { BONES, HEAD, PARENT, bonesAt, cross, data, dot, extra, hex, item, makePerson, norm, sub };
