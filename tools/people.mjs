// Builds the game's people from the MakeHuman base body, its shape targets and dressed with MakeHuman community clothes (all CC0).
//   npm i sharp meshoptimizer
//   node tools/people.mjs <HumanGenWeb>/data <vrm-avatar-maker items and textures> models/people.bin textures/people.webp
// Output: 4 bytes with the header's length, the header (JSON), then the vertex data of each person, near and far version.
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { BONES, HEAD, PARENT, data, hex, item, makePerson } from './makehuman.mjs';
const [outBin, outImage] = process.argv.slice(4);
await MeshoptSimplifier.ready;
const CELL = [512, 1024];
const COLS = 4;
// Colour zones [x0, y0, x1, y1, colour] on a garment picture, first match wins. "print" keeps the
// pattern's own contrast, "bright" and "blue" take only such points.
const PEOPLE = [
  {
    id: 'old suit',
    sex: 'male',
    age: 0.82,
    weight: 0.56,
    muscle: 0.45,
    height: 0.42,
    skin: 'old_caucasian_male',
    outfit: 'male_elegantsuit01',
    zones: [
      [0.355, 0, 0.49, 0.175, null, 'bright'],
      [0, 0, 1, 1, '#6f6a61'],
    ],
    hair: 'short04',
    hairColor: '#8d877c',
    hat: 'fedora01',
    hatColor: '#5d564b',
    shoes: 'shoes03',
    shoeColor: '#2c2320',
  },
  {
    id: 'shirt',
    sex: 'male',
    age: 0.52,
    weight: 0.47,
    muscle: 0.55,
    height: 0.5,
    skin: 'young_caucasian_male',
    outfit: 'male_casualsuit03',
    zones: [
      [0, 0, 0.83, 0.62, '#6d6558', 'blue'],
      [0, 0, 1, 1, '#dfe3e0'],
    ],
    hair: 'short02',
    hairColor: '#2c211a',
    shoes: 'shoes03',
    shoeColor: '#3a2a20',
  },
  {
    id: 'full skirt',
    sex: 'female',
    age: 0.5,
    weight: 0.45,
    muscle: 0.45,
    height: 0.5,
    skin: 'young_caucasian_female',
    outfit: '+toigo_camisole_dress_with_full_skirt',
    zones: [[0, 0, 1, 1, '#a5584b', 'print']],
    hair: '+toigo_curled_under_bob',
    hairColor: '#4a2f20',
    shoes: '+toigo_mj_cloth_shoes',
    shoeColor: '#e6dcc8',
  },
  {
    id: 'overalls',
    sex: 'male',
    age: 0.62,
    weight: 0.55,
    muscle: 0.6,
    height: 0.46,
    skin: 'middleage_caucasian_male',
    outfit: 'male_worksuit01',
    zones: [
      [0.33, 0, 0.675, 0.34, '#ddd5c2'],
      [0, 0, 1, 1, '#5d6f80'],
    ],
    hair: 'short04',
    hairColor: '#3a2d24',
    shoes: 'shoes03',
    shoeColor: '#4a3626',
  },
  {
    id: 'shift dress',
    sex: 'female',
    age: 0.56,
    weight: 0.5,
    muscle: 0.45,
    height: 0.48,
    skin: 'middleage_caucasian_female',
    outfit: '+toigo_shift_dress',
    zones: [[0, 0, 1, 1, '#c79f56']],
    hair: '+toigo_blunt_bob_with_bangs',
    hairColor: '#33231a',
    shoes: '+toigo_mj_cloth_shoes',
    shoeColor: '#6b4a34',
  },
  {
    id: 'suit',
    sex: 'male',
    age: 0.6,
    weight: 0.5,
    muscle: 0.5,
    height: 0.52,
    skin: 'middleage_caucasian_male',
    outfit: 'male_elegantsuit01',
    zones: [
      [0.355, 0, 0.49, 0.175, null, 'bright'],
      [0, 0, 1, 1, '#8b7a62'],
    ],
    hair: 'short02',
    hairColor: '#1f1a17',
    shoes: 'shoes03',
    shoeColor: '#3a2a20',
  },
  {
    id: 'blouse',
    sex: 'female',
    age: 0.78,
    weight: 0.58,
    muscle: 0.45,
    height: 0.4,
    skin: 'old_caucasian_female',
    outfit: 'female_elegantsuit01',
    zones: [
      [0, 0, 0.76, 0.56, '#4b4640'],
      [0, 0, 1, 1, '#d9cdb6'],
    ],
    hair: '+toigo_inverted_bob',
    hairColor: '#a39a8d',
    shoes: '+toigo_mj_cloth_shoes',
    shoeColor: '#2d2724',
  },
  {
    id: 'waistcoat',
    sex: 'male',
    age: 0.74,
    weight: 0.52,
    muscle: 0.48,
    height: 0.44,
    skin: 'old_caucasian_male',
    outfit: 'male_casualsuit05',
    zones: [
      [0, 0, 0.17, 0.24, '#e0d9c9'],
      [0.55, 0, 0.69, 0.3, '#e0d9c9'],
      [0.83, 0.25, 1, 0.56, '#e0d9c9'],
      [0.6, 0.55, 0.805, 0.63, '#e0d9c9'],
      [0, 0.55, 0.62, 1, '#544c42'],
      [0, 0, 1, 1, '#6a5c49'],
    ],
    hair: 'short04',
    hairColor: '#b0a698',
    hat: 'fedora_cocked',
    hatColor: '#7a6a52',
    shoes: 'shoes03',
    shoeColor: '#33271f',
  },
];
// Fewer triangles where the eye does not go. Second number: seen from afar.
const BUDGET = {
  body: [2800, 480],
  outfit: [3000, 950],
  hair: [1000, 300],
  hat: [420, 90],
  shoes: [520, 130],
  eyes: [150, 0],
  brows: [90, 0],
};
// Places in a person's picture, 512 x 1024: x, y, width, height. Pictures of bare skin outside the
// face go to "skin".
const SPOT = {
  outfit: [0, 0, 512, 512],
  head: [0, 512, 256, 512],
  skin: [256, 512, 192, 192],
  hair: [256, 704, 192, 192],
  shoes: [256, 896, 128, 128],
  hat: [384, 896, 128, 128],
  eyes: [448, 512, 64, 64],
  brows: [448, 576, 64, 32],
};

async function picture(p, items) {
  // one person's 512 x 1024 picture
  const layers = [];
  const put = async (spot, src, crop, paint) => {
    const [x, y, w, h] = SPOT[spot];
    let im = sharp(src).ensureAlpha();
    const m = await im.metadata();
    if (crop) {
      im = im.extract({
        left: Math.round(crop[0] * m.width),
        top: Math.round(crop[1] * m.height),
        width: Math.floor((crop[2] - crop[0]) * m.width),
        height: Math.floor((crop[3] - crop[1]) * m.height),
      });
    }

    const { data: d } = await im
      .resize(w, h, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (paint) {
      paint(d, w, h);
    }

    layers.push({ input: d, raw: { width: w, height: h, channels: 4 }, left: x, top: y });
  };

  const zones = (list) => (d, w, h) => {
    // dye: keep the folds and seams, change the colour
    const sum = list.map(() => [0, 0]);
    const at = new Int8Array(w * h);
    const lum = (i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    for (let i = 0; i < w * h; i++) {
      const x = ((i % w) + 0.5) / w;
      const y = (Math.floor(i / w) + 0.5) / h;
      const q = i * 4;
      const fits = (z) =>
        z[5] === 'bright'
          ? lum(i) > 52 || d[q + 2] > d[q] + 10
          : z[5] === 'blue'
            ? d[q + 2] > d[q] + 5
            : true;
      const k = list.findIndex((z) => x >= z[0] && x < z[2] && y >= z[1] && y < z[3] && fits(z));
      at[i] = k;
      if (k >= 0 && d[i * 4 + 3] > 128 && lum(i) > 14) {
        sum[k][0] += lum(i);
        sum[k][1]++;
      }
    }

    for (let i = 0; i < w * h; i++) {
      const z = list[at[i]];
      if (!z || !z[4]) {
        continue;
      }

      const mean = sum[at[i]][0] / Math.max(1, sum[at[i]][1]);
      const c = hex(z[4]);
      const k =
        z[5] === 'print'
          ? Math.pow(lum(i) / mean, 0.75)
          : Math.max(0.62, Math.min(1.3, 1 + ((lum(i) - mean) / Math.max(60, mean)) * 0.55));
      for (let j = 0; j < 3; j++) {
        d[i * 4 + j] = Math.min(255, c[j] * k + (z[5] === 'print' ? Math.max(0, k - 1.1) * 90 : 0));
      }
    }
  };

  const opaque = (d) => {
    for (let i = 3; i < d.length; i += 4) {
      d[i] = 255;
    }
  };

  const ease = (x, a, b) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const scalp = (d, w, h) => {
    const c = hex(p.hairColor);
    for (let i = 0; i < w * h; i++) {
      const x = (i % w) / w;
      const y = Math.floor(i / w) / h;
      const m =
        0.85 *
        Math.max(
          1 - ease(x, 0.13, 0.2),
          (1 - ease(x, 0.62, 0.72)) * ease(Math.abs(y - 0.521), 0.245, 0.29),
        );
      for (let j = 0; j < 3; j++) {
        d[i * 4 + j] += (c[j] * 0.8 - d[i * 4 + j]) * m;
      }
    }
  }; // so no skin shows between the locks

  await put('outfit', items.outfit.image, null, (d, w, h) => {
    zones(p.zones)(d, w, h);
    opaque(d);
  });
  const skin = `${data}/skins/${p.skin}.jpg`;
  await put('head', skin, HEAD, (d, w, h) => {
    opaque(d);
    scalp(d, w, h);
  });
  await put('skin', skin);
  await put('eyes', items.eyes.image);
  const tint = (c) => (d, w, h) => {
    let s = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 60) {
        s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        n++;
      }
    }

    s /= n || 1;
    const q = hex(c);
    for (let i = 0; i < d.length; i += 4) {
      const k = Math.max(
        0.35,
        Math.min(1.9, 0.35 + (0.65 * (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11)) / s),
      );
      for (let j = 0; j < 3; j++) {
        d[i + j] = Math.min(255, q[j] * k);
      }
    }
  };

  await put('hair', items.hair.image, null, tint(p.hairColor));
  await put('brows', items.brows.image, null, (d) => {
    tint(p.hairColor)(d);
    for (let i = 3; i < d.length; i += 4) {
      d[i] = Math.min(255, d[i] * 1.7);
    }
  });
  if (items.shoes) {
    await put('shoes', items.shoes.image, null, (d) => {
      tint(p.shoeColor)(d);
      opaque(d);
    });
  }

  if (items.hat) {
    await put('hat', items.hat.image, null, (d) => {
      tint(p.hatColor)(d);
      opaque(d);
    });
  }

  return layers;
}

const chunks = [];
const header = { bones: BONES, parent: PARENT, people: [] };
let at = 0;
const put = (a) => {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const pad = (4 - (b.length % 4)) % 4;
  chunks.push(b, Buffer.alloc(pad));
  const o = at;
  at += b.length + pad;
  return o;
};

const cells = [];
for (const [n, p] of PEOPLE.entries()) {
  const items = {
    outfit: item(p.outfit),
    hair: item(p.hair),
    eyes: item('eye'),
    brows: item('eyebrow001'),
    ...(p.shoes && { shoes: item(p.shoes) }),
    ...(p.hat && { hat: item(p.hat) }),
  };
  const { parts, joints } = makePerson(p, items);
  const levels = [];
  for (const level of [0, 1]) {
    const P = [];
    const N = [];
    const U = [];
    const B = [];
    const W = [];
    const K = [];
    const I = [];
    for (const [k, g] of Object.entries(parts)) {
      const want = BUDGET[k][level];
      if (!want) {
        continue;
      }

      const pos = new Float32Array(g.pos.flat());
      const atr = new Float32Array(g.uv.flatMap((u, i) => [...u, ...g.nor[i].map((x) => x * 0.3)]));
      let ids = new Uint32Array(g.tri);
      if (ids.length > want * 3) {
        const uvs = k === 'outfit' ? 1.5 : 0.5;
        const fold = k === 'body' ? 0.35 : 0.1;
        const soft = [uvs, uvs, fold, fold, fold];
        ids = MeshoptSimplifier.simplifyWithAttributes(
          ids,
          pos,
          3,
          atr,
          5,
          soft,
          null,
          want * 3,
          0.2,
          [],
        )[0];
        if (ids.length > want * 3.6) {
          ids = MeshoptSimplifier.simplifySloppy(
            new Uint32Array(g.tri),
            pos,
            3,
            null,
            want * 3,
            0.2,
          )[0];
        }
      }

      const inHead = (u) => u[0] >= HEAD[0] && u[1] >= HEAD[1] && u[1] <= HEAD[3];
      const seen = new Map();
      for (let i = 0; i < ids.length; i += 3) {
        const t = [ids[i], ids[i + 1], ids[i + 2]];
        const spot =
          k === 'body'
            ? t.every((j) => inHead(g.uv[j]) && g.wt[j][1] + g.wt[j][2] > 0.5)
              ? 'head'
              : 'skin'
            : k;
        const [sx, sy, sw, sh] = SPOT[spot];
        for (const j of t) {
          const name = spot + j;
          let e = seen.get(name);
          if (e === undefined) {
            seen.set(name, (e = P.length / 3));
            P.push(...g.pos[j]);
            N.push(...g.nor[j]);
            let [u, w] = g.uv[j];
            if (spot === 'head') {
              u = (u - HEAD[0]) / (HEAD[2] - HEAD[0]);
              w = (w - HEAD[1]) / (HEAD[3] - HEAD[1]);
            }

            u = Math.max(0.004, Math.min(0.996, u));
            w = Math.max(0.004, Math.min(0.996, w));
            U.push(
              ((n % COLS) + (sx + u * sw) / CELL[0]) / COLS,
              (Math.floor(n / COLS) + (sy + w * sh) / CELL[1]) / Math.ceil(PEOPLE.length / COLS),
            );
            const best = [...g.wt[j]]
              .map((x, b) => [x, b])
              .sort((a, b) => b[0] - a[0])
              .slice(0, 4);
            const sum = best.reduce((a, x) => a + x[0], 0) || 1;
            let left = 255;
            best.forEach(([x, b]) => {
              B.push(b);
              W.push(Math.round((x / sum) * 255));
              left -= W.at(-1);
            });
            W[W.length - 4] += left;
            K.push(k === 'outfit' ? 255 : 0);
          }

          I.push(e);
        }
      }
    }

    levels.push({
      vertices: P.length / 3,
      indices: I.length,
      p: put(Int16Array.from(P, (x) => Math.round(x * 12000))),
      n: put(
        Int8Array.from(
          N.flatMap((x, i) => (i % 3 === 2 ? [Math.round(x * 127), 0] : [Math.round(x * 127)])),
        ),
      ),
      u: put(Uint16Array.from(U, (x) => Math.round(x * 65535))),
      b: put(Uint8Array.from(B)),
      w: put(Uint8Array.from(W)),
      k: put(Uint8Array.from(K)),
      i: put(Uint16Array.from(I)),
    });
  }

  const top = Math.max(...parts.body.pos.map((x) => x[1]));
  header.people.push({
    id: p.id,
    sex: p.sex,
    tall: +top.toFixed(3),
    joints: joints.map((j) => j.map((x) => +x.toFixed(4))),
    levels,
  });
  cells.push(await picture(p, items));
  console.log(p.id, top.toFixed(2), 'm', levels.map((l) => l.indices / 3).join(' / '), 'triangles');
}

const rows = Math.ceil(PEOPLE.length / COLS);
const W = CELL[0] * COLS;
const H = CELL[1] * rows;
const sheet = Buffer.alloc(W * H * 4, Buffer.from([120, 100, 85, 255]));
for (const [n, layers] of cells.entries()) {
  for (const l of layers) {
    for (let y = 0; y < l.raw.height; y++) {
      l.input.copy(
        sheet,
        ((Math.floor(n / COLS) * CELL[1] + l.top + y) * W + (n % COLS) * CELL[0] + l.left) * 4,
        y * l.raw.width * 4,
        (y + 1) * l.raw.width * 4,
      );
    }
  }
}

await sharp(sheet, { raw: { width: W, height: H, channels: 4 } })
  .webp({ quality: 82, alphaQuality: 80 })
  .toFile(outImage);
let head = Buffer.from(JSON.stringify(header));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, ' ')]);
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
writeFileSync(outBin, Buffer.concat([size, head, ...chunks]));
