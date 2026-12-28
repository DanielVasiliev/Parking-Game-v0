// Turns a detailed car model (GLB) into the small file the game loads.
//   npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer
//   node tools/cars.mjs fiat500 original.glb models/fiat500.bin
// Output: 4 bytes with the header's length, the header (JSON), then positions, normals, colours and indices of each part.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
const CARS = {
  // The model faces +z in its own units. "wheels" gives the axle positions there; everything is
  // moved so the front axle is at 0 and scaled to the real wheelbase.
  fiat500: {
    front: 2.725,
    rear: -2.145,
    wheelbase: 1.84,
    skip: /Tire|Logo|Steering|Rollbar|Interior Black_|Bumper Screws|Holders|Plate Blue|(FR|BL|BR)-/,
    part: (node, mat) =>
      /^FL-/.test(node)
        ? 'wheel'
        : /Body_Color/.test(mat)
          ? 'paint'
          : /^Headlight_Glass$/.test(mat)
            ? 'head'
            : /Glass_Rear/.test(mat)
              ? /Hazard/.test(mat)
                ? 'trim'
                : 'tail'
              : mat === 'Glass'
                ? 'glass'
                : /Chrome|Mirror/.test(mat)
                  ? 'chrome'
                  : /Seat|Steering/.test(mat)
                    ? 'seats'
                    : 'trim',
    color: (mat) =>
      ({
        Tires: '#1b1a19',
        Rims: '#cfccc0',
        Orange_Glass: '#d9782e',
        Hazard_Light_Glass_Rear: '#d9782e',
        License_Plate: '#23211f',
        License_Plate_Border: '#141414',
        Metal: '#8f8d88',
        Black_Plastic: '#191817',
        Interior_Black_Seat: '#5a3b2c',
        Interior_Black_Steering_Wheel: '#1b1714',
      })[mat] || '#ffffff',
    triangles: {
      paint: [9000, 2600],
      chrome: [6500, 1000],
      trim: [1100, 350],
      head: [1100, 260],
      tail: [220, 80],
      glass: [700, 300],
      seats: [500, 0],
      wheel: [1300, 260],
    },
    tyre: { rim: 0.148, radius: 0.255, half: 0.055 },
  },
};
const [name, input, output] = process.argv.slice(2);
const car = CARS[name];
const scale = car.wheelbase / (car.front - car.rear);
await MeshoptSimplifier.ready;
const root = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(input)).getRoot();
const parts = {};
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh || car.skip.test(node.getName())) {
    continue;
  }

  const m = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const mat = prim.getMaterial().getName();
    const P = prim.getAttribute('POSITION');
    const N = prim.getAttribute('NORMAL');
    const idx = prim.getIndices().getArray();
    const list = (parts[car.part(node.getName(), mat)] ??= []);
    const pos = [];
    const nor = [];
    const map = new Map();
    const index = [];
    const v = [];
    const q = [];
    for (const i of idx) {
      P.getElement(i, v);
      N.getElement(i, q);
      const key = v.map((a) => a.toFixed(4)).join() + q.map((a) => a.toFixed(1)).join();
      let k = map.get(key);
      if (k === undefined) {
        map.set(key, (k = pos.length / 3));
        const p = [0, 1, 2].map((r) => m[r] * v[0] + m[r + 4] * v[1] + m[r + 8] * v[2] + m[r + 12]);
        const n = [0, 1, 2].map((r) => m[r] * q[0] + m[r + 4] * q[1] + m[r + 8] * q[2]);
        const l = Math.hypot(...n) || 1;
        pos.push(-p[0] * scale, p[1] * scale, (car.front - p[2]) * scale);
        nor.push(-n[0] / l, n[1] / l, -n[2] / l);
      }

      index.push(k);
    }

    list.push({ node: node.getName(), pos, nor, index, color: car.color(mat) });
  }
}

const chunks = [];
const header = { parts: {}, source: root.getAsset().extras };
let at = 0;
const put = (a) => {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const pad = (4 - (b.length % 4)) % 4;
  chunks.push(b, Buffer.alloc(pad));
  const o = at;
  at += b.length + pad;
  return o;
};

for (const [part, list] of Object.entries(parts)) {
  for (const level of [0, 1]) {
    const want = car.triangles[part][level];
    if (!want) {
      continue;
    }

    const total = list.reduce((a, m) => a + m.index.length / 3, 0);
    const weight = list.map((m) => Math.sqrt(m.index.length / 3));
    const sum = weight.reduce((a, b) => a + b);
    const P = [];
    const N = [];
    const C = [];
    const I = [];
    list.forEach((m, k) => {
      let ids = new Uint32Array(m.index);
      const goal = Math.max(24, Math.floor((want * weight[k]) / sum) * 3);
      if (ids.length > goal) {
        const pos = new Float32Array(m.pos);
        let out = MeshoptSimplifier.simplifyWithAttributes(
          ids,
          pos,
          3,
          new Float32Array(m.nor),
          3,
          [0.4, 0.4, 0.4],
          null,
          goal,
          level ? 0.08 : 0.03,
        )[0];
        if (level && out.length > goal * 1.6) {
          out = MeshoptSimplifier.simplifySloppy(ids, pos, 3, null, goal, 0.05)[0];
        }

        ids = out;
      }

      const seen = new Map();
      const c = [1, 3, 5].map((i) => parseInt(m.color.slice(i, i + 2), 16));
      for (const i of ids) {
        let j = seen.get(i);
        if (j === undefined) {
          seen.set(i, (j = P.length / 3));
          P.push(...m.pos.slice(i * 3, i * 3 + 3));
          N.push(...m.nor.slice(i * 3, i * 3 + 3));
          C.push(...c, 255);
        }

        I.push(j);
      }
    });
    if (part === 'wheel') {
      let lo = [9, 9, 9];
      let hi = [-9, -9, -9];
      for (let i = 0; i < P.length; i++) {
        lo[i % 3] = Math.min(lo[i % 3], P[i]);
        hi[i % 3] = Math.max(hi[i % 3], P[i]);
      }

      const mid = lo.map((a, i) => (a + hi[i]) / 2);
      for (let i = 0; i < P.length; i++) {
        P[i] -= mid[i % 3];
      }
    }

    if (part === 'wheel') {
      // the original tread is too fine for a game: a plain rounded tyre instead
      const { rim, radius: R, half: h } = car.tyre;
      const seg = level ? 18 : 36;
      const ring = [
        [-h * 0.8, rim, -0.5, -0.86],
        [-h, rim + (R - rim) * 0.45, -1, 0],
        [-h * 0.86, R * 0.97, -0.75, 0.66],
        [-h * 0.5, R, 0, 1],
        [h * 0.5, R, 0, 1],
        [h * 0.86, R * 0.97, 0.75, 0.66],
        [h, rim + (R - rim) * 0.45, 1, 0],
        [h * 0.8, rim, 0.5, -0.86],
      ];
      const o = P.length / 3;
      header.wheelRadius = R;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const y = Math.cos(a);
        const z = Math.sin(a);
        for (const [x, r, nx, nr] of ring) {
          P.push(x, y * r, z * r);
          N.push(nx, y * nr, z * nr);
          C.push(27, 26, 25, 255);
        }
      }

      for (let i = 0; i < seg; i++) {
        for (let k = 0; k < 7; k++) {
          const a = o + i * 8 + k;
          const b = a + 8;
          I.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }

    (header.parts[part] ??= []).push({
      vertices: P.length / 3,
      indices: I.length,
      p: put(Int16Array.from(P, (a) => Math.round(a * 8000))),
      n: put(
        Int8Array.from(
          N.flatMap((a, i) => (i % 3 === 2 ? [Math.round(a * 127), 0] : [Math.round(a * 127)])),
        ),
      ),
      c: put(Uint8Array.from(C)),
      i: put(P.length / 3 > 65535 ? Uint32Array.from(I) : Uint16Array.from(I)),
    });
    console.log(part, level, total | 0, '->', I.length / 3);
  }
}

let head = Buffer.from(JSON.stringify(header));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, ' ')]);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
writeFileSync(output, Buffer.concat([size, head, ...chunks]));
console.log(output, 4 + head.length + at, 'bytes, wheel radius', header.wheelRadius.toFixed(3));
