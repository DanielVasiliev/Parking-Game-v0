// Builds the women at the windows: faces of their own, painted eyes, brows and lips, and black hair
// in four styles from hairstyles.mjs. They are only seen from the hips up.
//   npm i sharp meshoptimizer
//   node tools/window-women.mjs <as for tools/people.mjs> models/window-women.bin textures/window-women.webp
// The output is like that of tools/people.mjs.
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { makeHair, strandsPicture } from './hairstyles.mjs';
import { BONES, HEAD, PARENT, data, item, makePerson } from './makehuman.mjs';

const [outBin, outImage] = process.argv.slice(4);
await MeshoptSimplifier.ready;

const both = (name, weight) => ({
  [`${name.replace('/', '/l-')}`]: weight,
  [`${name.replace('/', '/r-')}`]: weight,
});

// What all of them have in common: large almond eyes, high cheekbones, full lips, a fine nose.
const FEATURES = {
  ...both('eyes/eye-scale-incr', 0.35),
  ...both('eyes/eye-corner2-up', 0.45),
  ...both('eyes/eye-height2-decr', 0.5),
  ...both('eyes/eye-bag-decr', 0.6),
  ...both('cheek/cheek-bones-incr', 0.25),
  'eyebrows/eyebrows-angle-down': 0.35,
  'eyebrows/eyebrows-trans-up': 0.4,
  'nose/nose-width2-decr': 0.5,
  'nose/nose-width3-decr': 0.8,
  'nose/nose-point-width-decr': 0.6,
  'nose/nose-scale-horiz-decr': 0.35,
  'nose/nose-hump-decr': 0.3,
  'nose/nose-scale-vert-decr': 0.2,
  'mouth/mouth-upperlip-height-incr': 0.4,
  'mouth/mouth-upperlip-volume-incr': 0.4,
  'mouth/mouth-lowerlip-height-incr': 0.1,
  'mouth/mouth-lowerlip-volume-incr': 0.35,
  'mouth/mouth-cupidsbow-incr': 0.4,
  'mouth/mouth-angles-up': 0.8,
  'head/head-oval': 0.5,
  'chin/chin-width-decr': 0.55,
  'chin/chin-jaw-drop-decr': 0.3,
  'head/head-scale-horiz-decr': 0.3,
  'head/head-fat-decr': 0.2,
};

const WOMEN = [
  {
    id: 'loose bun',
    age: 0.5,
    weight: 0.45,
    height: 0.5,
    outfit: '+toigo_camisole_dress_with_full_skirt',
    spot: 'print',
    hair: 'looseBun',
    features: { 'nose/nose-point-up': 0.15 },
  },
  {
    id: 'low knot',
    age: 0.52,
    weight: 0.5,
    height: 0.48,
    outfit: '+toigo_shift_dress',
    spot: 'shift',
    hair: 'lowKnot',
    features: {
      'nose/nose-greek-incr': 0.3,
      'head/head-oval': 0.8,
      'eyes/l-eye-scale-incr': 0.3,
      'eyes/r-eye-scale-incr': 0.3,
    },
  },
  {
    id: 'over the shoulder',
    age: 0.56,
    weight: 0.52,
    height: 0.4,
    outfit: 'female_elegantsuit01',
    spot: 'blouse',
    hair: 'overShoulder',
    features: {
      'mouth/mouth-scale-horiz-incr': 0.3,
      'head/head-diamond': 0.25,
      'cheek/l-cheek-bones-incr': 0.35,
      'cheek/r-cheek-bones-incr': 0.35,
    },
  },
  {
    id: 'pinned curls',
    age: 0.5,
    weight: 0.5,
    height: 0.48,
    outfit: '+toigo_shift_dress',
    spot: 'shift',
    hair: 'pinnedCurls',
    features: {
      'head/head-round': 0.35,
      'head/head-oval': 0.2,
      'nose/nose-scale-vert-decr': 0.4,
      'mouth/mouth-dimples-in': 0.3,
    },
  },
];

// The picture that they share: x, y, width, height.
const PICTURE = [1536, 1280];
const SPOT = {
  head: [0, 0, 512, 1024],
  hair: [512, 0, 512, 512],
  print: [1024, 0, 512, 512],
  shift: [512, 512, 512, 512],
  blouse: [1024, 512, 512, 512],
  skin: [0, 1024, 256, 256],
  eyes: [256, 1024, 192, 192],
  lashes: [512, 1024, 256, 256],
};
// Triangles near by and far away; none: all there are.
const BUDGET = {
  face: [3200, 600],
  scalp: [260, 100],
  body: [2300, 420],
  outfit: [3000, 700],
  eyes: [260, 60],
  lashes: [null, 0],
};
const SCALP = HEAD[0] + 0.12 * (HEAD[2] - HEAD[0]); // in the skin's picture; hair covers what is before it
const LOWEST = 0.72; // metres above the ground: below it nothing is ever seen
const EDGE = 3; // pixels, so that neighbours in the picture don't mix

// ---------- the picture

const FACE = { left: 100, top: 380, width: 360, height: 300 }; // in the head's part, on its side
const UPRIGHT = [750, 900]; // the same, upright, as "makeUp" draws it

/** Shadow, liner and lips, drawn on the upright face. The right half is the left one mirrored. */
function makeUp() {
  const half = `
    <g filter="url(#wide)">
      <ellipse cx="250" cy="282" rx="62" ry="24" fill="#6b3f2e" opacity=".42"/>
      <ellipse cx="170" cy="470" rx="75" ry="38" fill="#c8543f" opacity=".2" transform="rotate(-28 170 470)"/>
      <ellipse cx="120" cy="560" rx="85" ry="26" fill="#7a4a32" opacity=".12" transform="rotate(35 120 560)"/>
    </g>
    <path d="M304 316C288 289 262 279 236 280C212 283 197 296 185 306L164 299C180 296 192 287 207 279C238 268 280 274 304 316Z" fill="#1a100c" opacity=".8" filter="url(#fine)"/>
    <path d="M300 330C270 348 222 348 188 312" stroke="#2a1812" stroke-width="4" fill="none" opacity=".4" filter="url(#fine)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${UPRIGHT[0]}" height="${UPRIGHT[1]}">
    <filter id="wide" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="13"/></filter>
    <filter id="fine"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="5"/></filter>
    ${half}<g transform="translate(750 0) scale(-1 1)">${half}</g>
    <path d="M300 616C330 575 356 566 375 576C394 566 420 575 450 616C430 690 400 704 375 704C350 704 320 690 300 616Z" fill="#a52a2c" opacity=".5" filter="url(#soft)"/>
    <path d="M298 617Q340 612 375 619Q410 612 452 617" stroke="#3d0d10" stroke-width="7" fill="none" opacity=".75" filter="url(#fine)"/>
    <ellipse cx="375" cy="662" rx="34" ry="10" fill="#ffc9b8" opacity=".3" filter="url(#soft)"/>
  </svg>`;
}

const raw = async (image) => {
  const { data: bytes, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { bytes, width: info.width, height: info.height };
};

const BROWS_UP = 0.0035; // metres above where MakeHuman has them

/** Lays "brows" on the skin: finds the place in the skin's picture under each of their points. */
async function paintBrows(head, brows, body, file) {
  const picture = await raw(sharp(file).resize(512, 512).blur(1.6));
  const [, , width, height] = SPOT.head;
  const skin = [];
  const isBrow = (point) =>
    brows.pos.some((other) => Math.hypot(...other.map((v, i) => v - point[i])) < 0.02);
  for (let i = 0; i < body.tri.length; i += 3) {
    const ids = body.tri.slice(i, i + 3);
    if (body.nor[ids[0]][2] < -0.2 && isBrow(body.pos[ids[0]])) {
      skin.push(ids);
    }
  }

  const inHead = ([u, v]) => [
    ((u - HEAD[0]) / (HEAD[2] - HEAD[0])) * width,
    ((v - HEAD[1]) / (HEAD[3] - HEAD[1])) * height,
  ];
  // From the front both are flat enough: x and y decide.
  const find = (list, uvs, points, x, y) => {
    for (const [a, b, c] of list) {
      const [p, q, r] = [points[a], points[b], points[c]];
      const size = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
      const s = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / size;
      const t = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / size;
      if (s >= -0.001 && t >= -0.001 && s + t <= 1.001) {
        return [0, 1].map((k) => uvs[a][k] * (1 - s - t) + uvs[b][k] * s + uvs[c][k] * t);
      }
    }

    return null;
  };

  const browTriangles = [];
  for (let i = 0; i < brows.tri.length; i += 3) {
    browTriangles.push(brows.tri.slice(i, i + 3));
  }

  // The other way round: for every pixel of the skin, what brow is over it?
  for (const ids of skin) {
    const corners = ids.map((j) => inHead(body.uv[j]));
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    for (let py = Math.floor(Math.min(...ys)); py <= Math.max(...ys); py++) {
      for (let px = Math.floor(Math.min(...xs)); px <= Math.max(...xs); px++) {
        const spot = find(
          [[0, 1, 2]],
          ids.map((j) => body.pos[j]),
          corners,
          px + 0.5,
          py + 0.5,
        );
        if (!spot) {
          continue;
        }

        const at = [0, 1, 2].map((k) => {
          const [p, q, r] = corners;
          const size = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
          const s = ((px + 0.5 - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (py + 0.5 - p[1])) / size;
          const t = ((q[0] - p[0]) * (py + 0.5 - p[1]) - (px + 0.5 - p[0]) * (q[1] - p[1])) / size;
          return [body.pos[ids[0]][k], body.pos[ids[1]][k], body.pos[ids[2]][k]].reduce(
            (sum, value, n) => sum + value * [1 - s - t, s, t][n],
            0,
          );
        });
        const uv = find(browTriangles, brows.uv, brows.pos, at[0], at[1] - BROWS_UP);
        if (!uv) {
          continue;
        }

        const bx = Math.min(511, Math.max(0, Math.floor(uv[0] * 512)));
        const by = Math.min(511, Math.max(0, Math.floor(uv[1] * 512)));
        const strength = Math.min(0.85, (picture.bytes[(by * 512 + bx) * 4 + 3] / 255) * 1.05);
        const q = (py * width + px) * 4;
        [24, 16, 13].forEach((value, k) => {
          head.bytes[q + k] += (value - head.bytes[q + k]) * strength;
        });
      }
    }
  }
}

/** Skin of the head: even and warm, dark under the hair, with make-up. */
async function headPicture({ body, brows }, browFile) {
  const [, , width, height] = SPOT.head;
  const skin = sharp(`${data}/skins/young_caucasian_female2.jpg`);
  const { width: w, height: h } = await skin.metadata();
  const crop = {
    left: Math.round(HEAD[0] * w),
    top: Math.round(HEAD[1] * h),
    width: Math.floor((HEAD[2] - HEAD[0]) * w),
    height: Math.floor((HEAD[3] - HEAD[1]) * h),
  };
  const head = await raw(skin.extract(crop).resize(width, height, { fit: 'fill' }));
  const paint = await sharp(Buffer.from(makeUp()))
    .resize(FACE.height, FACE.width, { fit: 'fill' })
    .rotate(270)
    .png()
    .toBuffer();
  const painted = await raw(
    sharp(head.bytes, { raw: { width, height, channels: 4 } }).composite([
      { input: paint, left: FACE.left, top: FACE.top },
    ]),
  );
  const ease = (x, a, b) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  await paintBrows(painted, brows, body, browFile);
  for (let i = 0; i < width * height; i++) {
    const x = (i % width) / width;
    const y = Math.floor(i / width) / height;
    const isHair = Math.max(
      1 - ease(x, 0.12, 0.2),
      (1 - ease(x, 0.62, 0.72)) * ease(Math.abs(y - 0.515), 0.245, 0.29),
    );
    [26, 20, 17].forEach((value, k) => {
      painted.bytes[i * 4 + k] += (value - painted.bytes[i * 4 + k]) * 0.9 * isHair;
    });
  }

  return painted;
}

/** Dye that keeps folds and seams, like "zones" in tools/people.mjs. */
async function clothPicture(file, zones) {
  const cloth = await raw(sharp(file).resize(512, 512, { fit: 'fill' }));
  const { bytes } = cloth;
  const light = (i) => bytes[i] * 0.3 + bytes[i + 1] * 0.59 + bytes[i + 2] * 0.11;
  const inside = ([x0, y0, x1, y1], n) => {
    const x = (n % 512) / 512;
    const y = Math.floor(n / 512) / 512;
    return x >= x0 && x < x1 && y >= y0 && y < y1;
  };

  const which = Array.from({ length: 512 * 512 }, (_, n) =>
    zones.findIndex((z) => inside(z.area, n)),
  );
  zones.forEach(({ colour, isPrint }, k) => {
    const mine = which.flatMap((zone, n) => (zone === k ? [n * 4] : []));
    const mean = mine.reduce((sum, i) => sum + light(i), 0) / mine.length;
    for (const i of mine) {
      const bright = light(i);
      const times = isPrint
        ? (bright / mean) ** 0.75
        : Math.max(0.62, Math.min(1.3, 1 + ((bright - mean) / Math.max(60, mean)) * 0.55));
      const more = isPrint ? Math.max(0, times - 1.1) * 90 : 0;
      colour.forEach((value, c) => (bytes[i + c] = Math.min(255, value * times + more)));
      bytes[i + 3] = 255;
    }
  });
  return cloth;
}

/** Clear whites and dark brown. */
async function eyePicture() {
  const eye = await raw(sharp(`${data}/textures/eye_brown.png`).resize(192, 192));
  const middles = [
    [55, 136],
    [135, 57],
  ];
  for (let i = 0; i < eye.bytes.length; i += 4) {
    const [r, g, b] = eye.bytes.slice(i, i + 3);
    const [x, y] = [(i / 4) % 192, Math.floor(i / 4 / 192)];
    const isIris = middles.some((middle) => Math.hypot(x - middle[0], y - middle[1]) < 24);
    const grey = (r + g + b) / 3;
    const colour = isIris
      ? [r * 0.62, g * 0.9 + r * 0.12, b + r * 0.03]
      : [grey * 0.84, grey * 0.8, grey * 0.76];
    colour.forEach((value, k) => (eye.bytes[i + k] = Math.min(250, value))); // the front of the eye is clear
  }

  return eye;
}

async function lashPicture() {
  const lash = await raw(sharp(`${data}/proxies/eyelashes/eyelashes01.webp`).resize(256, 256));
  for (let i = 0; i < lash.bytes.length; i += 4) {
    lash.bytes.set([14, 10, 9, Math.min(255, lash.bytes[i + 3] * 1.5)], i);
  }

  return lash;
}

async function drawPicture(person, items, browFile) {
  const strands = await raw(sharp(Buffer.from(strandsPicture(1024))).resize(512, 512));
  for (let i = 0; i < strands.bytes.length; i += 4) {
    if (strands.bytes[i + 3] < 8) {
      strands.bytes.set([26, 21, 18, 0], i); // no bright edges
    }
  }

  const skin = await raw(sharp(`${data}/skins/young_caucasian_female2.jpg`).resize(256, 256));
  const parts = {
    head: await headPicture(person, browFile),
    hair: strands,
    print: await clothPicture(items.print.image, [
      { area: [0, 0, 1, 1], colour: [165, 88, 75], isPrint: true },
    ]),
    shift: await clothPicture(items.shift.image, [{ area: [0, 0, 1, 1], colour: [226, 214, 190] }]),
    blouse: await clothPicture(items.blouse.image, [
      { area: [0, 0, 0.76, 0.51], colour: [75, 70, 64] },
      { area: [0.15, 0.51, 0.76, 0.56], colour: [75, 70, 64] },
      { area: [0, 0, 1, 1], colour: [217, 205, 182] },
    ]),
    skin,
    eyes: await eyePicture(),
    lashes: await lashPicture(),
  };
  const sheet = Buffer.alloc(PICTURE[0] * PICTURE[1] * 4, Buffer.from([26, 21, 18, 0]));
  for (const [name, { bytes, width, height }] of Object.entries(parts)) {
    const [left, top] = SPOT[name];
    for (let y = 0; y < height; y++) {
      bytes.copy(sheet, ((top + y) * PICTURE[0] + left) * 4, y * width * 4, (y + 1) * width * 4);
    }
  }

  await sharp(sheet, { raw: { width: PICTURE[0], height: PICTURE[1], channels: 4 } })
    .webp({ quality: 86, alphaQuality: 90, exact: true })
    .toFile(outImage);
}

// ---------- the shapes

const isOnHead = ([u, v]) => u >= HEAD[0] && v >= HEAD[1] && v <= HEAD[3];

/** Arms and hands hang lower than what is left out. */
const isArm = (weights) => weights[3] + weights[4] + weights[5] + weights[6] > 0.5;

/** Splits the body: the face needs its points, the head under the hair, arms and chest don't. */
function splitBody({ tri, uv, pos, wt }) {
  const face = [];
  const scalp = [];
  const body = [];
  for (let i = 0; i < tri.length; i += 3) {
    const ids = tri.slice(i, i + 3);
    if (ids.some((j) => pos[j][1] < LOWEST && !isArm(wt[j]))) {
      continue;
    }

    if (!ids.every((j) => isOnHead(uv[j]) && pos[j][1] > 1.2)) {
      body.push(...ids);
    } else {
      (ids.every((j) => uv[j][0] < SCALP) ? scalp : face).push(...ids);
    }
  }

  return { body, face, scalp };
}

/** The lower ones would be a row of dots. */
const upperLashes = ({ tri, uv }) =>
  tri.filter((_, i) => {
    const [across, down] = uv[tri[i - (i % 3)]]; // where they are in their picture
    return down < 0.5 || (down < 0.59 && across < 0.7);
  });

/** Fewer triangles, keeping seams of the picture and folds. */
function simplify(part, tri, count, flags) {
  if (count === null || tri.length <= count * 3) {
    return tri;
  }

  const points = new Float32Array(part.pos.flat());
  const extras = new Float32Array(
    part.uv.flatMap((uv, i) => [...uv, ...part.nor[i].map((x) => x * 0.3)]),
  );
  const [result] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(tri),
    points,
    3,
    extras,
    5,
    [1, 1, 0.3, 0.3, 0.3],
    null,
    count * 3,
    0.2,
    flags,
  );
  return [...result];
}

const chunks = [];
let written = 0;

function write(array) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
  chunks.push(bytes, padding);
  const start = written;
  written += bytes.length + padding.length;
  return start;
}

/** Puts parts, each { part, tri, spot, isCloth }, together in the lists of the file. */
function pack(list) {
  const lists = { p: [], n: [], u: [], b: [], w: [], k: [], i: [] };
  for (const { part, tri, spot, isCloth } of list) {
    const [left, top, width, height] = SPOT[spot];
    const places = new Map();
    for (const j of tri) {
      if (!places.has(j)) {
        places.set(j, lists.p.length / 3);
        lists.p.push(...part.pos[j]);
        lists.n.push(...part.nor[j].map((x) => Math.round(x * 127)), 0);
        const uv =
          spot === 'head'
            ? [
                (part.uv[j][0] - HEAD[0]) / (HEAD[2] - HEAD[0]),
                (part.uv[j][1] - HEAD[1]) / (HEAD[3] - HEAD[1]),
              ]
            : part.uv[j];
        const inside = (value, size) => Math.min(size - EDGE, Math.max(EDGE, value * size));
        lists.u.push(
          (left + inside(uv[0], width)) / PICTURE[0],
          (top + inside(uv[1], height)) / PICTURE[1],
        );
        const best = [...part.wt[j]]
          .map((x, bone) => [x, bone])
          .sort((a, b) => b[0] - a[0])
          .slice(0, 4);
        const sum = best.reduce((total, [x]) => total + x, 0) || 1;
        const weights = best.map(([x]) => Math.round((x / sum) * 255));
        weights[0] += 255 - weights.reduce((total, x) => total + x, 0);
        lists.b.push(...best.map(([, bone]) => bone));
        lists.w.push(...weights);
        lists.k.push(isCloth ? 255 : 0);
      }

      lists.i.push(places.get(j));
    }
  }

  return {
    vertices: lists.p.length / 3,
    indices: lists.i.length,
    p: write(Int16Array.from(lists.p, (x) => Math.round(x * 12000))),
    n: write(Int8Array.from(lists.n)),
    u: write(Uint16Array.from(lists.u, (x) => Math.round(x * 65535))),
    b: write(Uint8Array.from(lists.b)),
    w: write(Uint8Array.from(lists.w)),
    k: write(Uint8Array.from(lists.k)),
    i: write(Uint16Array.from(lists.i)),
  };
}

const header = { bones: BONES, parent: PARENT, people: [] };
const items = {};
const BROWS = 'eyebrow010';
let first = null;
for (const { features, hair, id, outfit, spot, ...shape } of WOMEN) {
  const worn = {
    outfit: item(outfit),
    eyes: item('eye'),
    brows: item(BROWS),
    lashes: item('eyelashes01'),
  };
  items[spot] = worn.outfit;
  const person = { sex: 'female', muscle: 0.45, ...shape, features: { ...FEATURES, ...features } };
  // shoes, so that she stands as high as the women in the street
  const { joints, parts } = makePerson(person, { ...worn, shoes: item('+toigo_mj_cloth_shoes') });
  first ??= parts;
  const bare = splitBody(parts.body);
  const cloth = [];
  for (let i = 0; i < parts.outfit.tri.length; i += 3) {
    const ids = parts.outfit.tri.slice(i, i + 3);
    if (ids.every((j) => parts.outfit.pos[j][1] > LOWEST || isArm(parts.outfit.wt[j]))) {
      cloth.push(...ids);
    }
  }

  const levels = [0, 1].map((level) => {
    const style = makeHair(hair, parts, joints[2], level);
    const less = (part, tri, name) =>
      simplify(part, tri, BUDGET[name][level], part === parts.body ? ['LockBorder'] : []);
    return pack([
      { part: parts.body, tri: less(parts.body, bare.face, 'face'), spot: 'head' },
      { part: parts.body, tri: less(parts.body, bare.scalp, 'scalp'), spot: 'head' },
      { part: parts.body, tri: less(parts.body, bare.body, 'body'), spot: 'skin' },
      { part: parts.outfit, tri: less(parts.outfit, cloth, 'outfit'), spot, isCloth: true },
      { part: parts.eyes, tri: less(parts.eyes, parts.eyes.tri, 'eyes'), spot: 'eyes' },
      ...(level ? [] : [{ part: parts.lashes, tri: upperLashes(parts.lashes), spot: 'lashes' }]),
      { part: style, tri: style.tri, spot: 'hair' },
    ]);
  });
  const tall = Math.max(...parts.body.pos.map(([, y]) => y));
  header.people.push({
    id,
    sex: 'female',
    tall: +tall.toFixed(3),
    joints: joints.map((j) => j.map((x) => +x.toFixed(4))),
    levels,
  });
  console.log(
    id,
    tall.toFixed(2),
    'm',
    levels.map((l) => l.indices / 3).join(' / '),
    'triangles, face',
    bare.face.length / 3,
  );
}

await drawPicture(first, items, `${data}/proxies/eyebrows/${BROWS}.webp`);
const text = Buffer.from(JSON.stringify(header));
const table = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
const size = Buffer.alloc(4);
size.writeUInt32LE(table.length);
writeFileSync(outBin, Buffer.concat([size, table, ...chunks]));
