// Round enamel signs with a red rim on an iron bracket: no trucks, handcarts and horse carts, and
// a limit of 40. Where they hang: js/town/round-signs.js.

import { dice } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';
import { canvasTexture } from './drawn-textures.js';

const T = THREE;
const RADIUS = 0.31; // metres
const MIDDLE = 2.75; // metres above the ground
const FROM_WALL = 0.5; // to the middle of the sign
const SIDES = 32;
const IRON = '#2f2d2a';
const BACK = '#77756e';
const RED = '#a8231c';
const WHITE = '#e9e2d0';
const INK = '#1f1d1b';

// Both signs are on one picture, side by side.
const KINDS = ['noCarts', 'limit'];
const TILE = 512; // pixels

// ---------- the picture

function wheel(context, x, y, radius, spokes = 0) {
  context.lineWidth = 5;
  context.beginPath();
  context.arc(x, y, radius, 0, 7);
  if (!spokes) {
    context.fill();
    return;
  }

  context.stroke();
  for (let i = 0; i < spokes; i++) {
    const angle = (i / spokes) * Math.PI * 2;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    context.stroke();
  }
}

function line(context, width, ...points) {
  context.lineWidth = width;
  context.beginPath();
  points.forEach(([x, y]) => context.lineTo(x, y));
  context.stroke();
}

function shape(context, ...points) {
  context.beginPath();
  points.forEach(([x, y]) => context.lineTo(x, y));
  context.fill();
}

function drawTruck(context) {
  context.fillRect(168, 104, 122, 62); // the box
  shape(context, [296, 116], [326, 116], [344, 140], [350, 144], [350, 168], [296, 168]);
  context.fillRect(168, 166, 182, 7);
  context.fillStyle = WHITE;
  shape(context, [304, 123], [323, 123], [334, 139], [304, 139]);
  context.fillStyle = INK;
  wheel(context, 202, 176, 14);
  wheel(context, 322, 176, 14);
}

/** A man who leans into the handles of a cart. */
function drawHandcart(context) {
  wheel(context, 212, 270, 25, 8);
  line(context, 9, [150, 250], [246, 252], [300, 238]);
  shape(context, [160, 247], [168, 224], [236, 226], [244, 250]);
  wheel(context, 322, 206, 11);
  line(context, 20, [322, 224], [334, 258]);
  line(context, 8, [322, 226], [308, 244], [290, 240]);
  line(context, 10, [333, 258], [318, 276], [312, 298]);
  line(context, 10, [334, 258], [350, 276], [366, 294]);
}

function drawHorseCart(context) {
  wheel(context, 306, 372, 25, 8);
  shape(context, [262, 350], [262, 326], [356, 326], [364, 350]);
  line(context, 6, [212, 346], [270, 348]);
  wheel(context, 284, 296, 9);
  line(context, 16, [284, 308], [288, 328]);
  line(context, 3, [280, 312], [238, 322], [186, 326]);
  context.beginPath();
  context.ellipse(206, 340, 31, 14, 0, 0, 7);
  context.fill();
  shape(context, [168, 340], [160, 316], [172, 306], [190, 330], [192, 346]);
  shape(context, [174, 302], [178, 314], [154, 332], [146, 326], [160, 308]);
  line(context, 7, [184, 348], [176, 368], [182, 394]);
  line(context, 7, [190, 350], [194, 372], [190, 394]);
  line(context, 7, [226, 348], [234, 368], [228, 394]);
  line(context, 7, [230, 346], [246, 368], [246, 394]);
  line(context, 6, [234, 336], [244, 346], [242, 362]);
}

/** Where the enamel has come off, and what the rain has washed out of it. */
function drawWear(context, random) {
  for (let i = 0; i < 9; i++) {
    const angle = random() * 7;
    const far = random() < 0.7 ? 244 : 90 + random() * 130;
    const x = 256 + Math.cos(angle) * far;
    const y = 256 + Math.sin(angle) * far;
    context.fillStyle = '#4d3524';
    context.beginPath();
    context.ellipse(x, y, 3 + random() * 8, 3 + random() * 6, random() * 3, 0, 7);
    context.fill();
    context.fillStyle = '#7b4a2a38';
    context.fillRect(x - 3, y, 6, 14 + random() * 40);
  }
}

function drawSign(context, kind, random) {
  context.fillStyle = RED;
  context.fillRect(0, 0, TILE, TILE);
  context.fillStyle = WHITE;
  context.beginPath();
  context.arc(256, 256, 196, 0, 7);
  context.fill();
  context.fillStyle = context.strokeStyle = INK;
  context.lineCap = context.lineJoin = 'round';
  if (kind === 'limit') {
    context.font = '700 250px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('40', 256, 270);
  } else {
    drawTruck(context);
    drawHandcart(context);
    drawHorseCart(context);
  }

  drawWear(context, random);
}

let picture = null;

const signPicture = () =>
  (picture ??= canvasTexture(TILE * KINDS.length, (context) => {
    const random = dice(40);
    KINDS.forEach((kind, i) => {
      context.save();
      context.translate(i * TILE, 0);
      context.beginPath();
      context.rect(0, 0, TILE, TILE);
      context.clip();
      drawSign(context, kind, random);
      context.restore();
    });
  }));

// ---------- the signs

/** The enamel fronts of all signs in one shape. */
function frontsShape(signs, middleOf) {
  const positions = [];
  const normals = [];
  const uvs = [];
  for (const sign of signs) {
    const { kind, to } = sign;
    const [x, y, z] = middleOf(sign);
    const corner = (i) => {
      const angle = (i / SIDES) * Math.PI * 2;
      return [Math.cos(angle), Math.sin(angle)];
    };

    for (let i = 0; i < SIDES; i++) {
      for (const [right, up] of [[0, 0], corner(i), corner(i + 1)]) {
        // The reader looks along "to", so their right is [-to[1], to[0]].
        positions.push(x - to[1] * right * RADIUS, y + up * RADIUS, z + to[0] * right * RADIUS);
        normals.push(-to[0], 0, -to[1]);
        uvs.push(
          (KINDS.indexOf(kind) + 0.5 + right * 0.49) / KINDS.length,
          1 - (0.5 - up * 0.49) / KINDS.length,
        );
      }
    }
  }

  const fronts = new T.BufferGeometry();
  fronts.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  fronts.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  fronts.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return fronts;
}

/** The back of a sign, and two bars that hold it to the wall. */
function addHolder(shapes, { n, to }, [x, y, z]) {
  const turn = Math.atan2(to[0], to[1]);
  const back = new T.CylinderGeometry(RADIUS + 0.006, RADIUS + 0.006, 0.014, SIDES)
    .rotateX(Math.PI / 2)
    .rotateY(turn)
    .translate(x + to[0] * 0.009, y, z + to[1] * 0.009);
  shapes.add(back, BACK);
  const length = FROM_WALL + 0.1;
  const middle = FROM_WALL - length / 2 + 0.05;
  for (const up of [-0.14, 0.14]) {
    shapes.box(
      x - n[0] * middle + to[0] * 0.03,
      y + up,
      z - n[1] * middle + to[1] * 0.03,
      length,
      0.03,
      0.02,
      IRON,
      Math.atan2(-n[1], n[0]),
    );
  }
}

/** A list of meshes for the signs from placeRoundSigns() in js/town/round-signs.js. */
function makeRoundSigns(signs, city, ironMaterial) {
  if (!signs.length) {
    return [];
  }

  const middleOf = ({ n, x, z }) => [
    x + n[0] * FROM_WALL,
    city.ground(x + n[0] * FROM_WALL, z + n[1] * FROM_WALL) + MIDDLE,
    z + n[1] * FROM_WALL,
  ];
  const shapes = new Shapes().madeOf('metal');
  signs.forEach((sign) => addHolder(shapes, sign, middleOf(sign)));
  const fronts = new T.Mesh(
    frontsShape(signs, middleOf),
    new T.MeshStandardMaterial({ map: signPicture(), roughness: 0.42 }),
  );
  fronts.material.userData.keep = true;
  fronts.userData.shared = true;
  const holders = new T.Mesh(shapes.geometry(), ironMaterial);
  holders.castShadow = true;
  return [fronts, holders];
}

export { makeRoundSigns };
