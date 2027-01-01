// What tells of children at the schools and daycares: a warning sign for drivers, hopscotch in chalk,
// paper flowers and drawings in the windows, a round relief and a painted frieze. There are no children
// in the streets on purpose: cars hit people in this game.

import { made, shaded } from '../colors.js';

const T = THREE;
const PAPERS = ['#c8503c', '#d9a036', '#4f7fa3', '#6c9a58', '#c77a94', '#e2c95a'];
const WHITE = made('paper', '#ece5d2');
const IRON = made('metal', '#2b2a27');
const SIGN_SIZE = 0.72; // metres
const CHALK_SIZE = [3.4, 1.1]; // metres along the wall and away from it
const ABOVE_GROUND = 0.018;
const PETALS = 6;

// ---------- on the glass of a window

/** A round patch of paper out of triangles. */
function addDisc(front, [along, up, out], radius, color, corners = 8) {
  const at = (i) => {
    const angle = (i / corners) * Math.PI * 2;
    return [along + Math.cos(angle) * radius, up + Math.sin(angle) * radius, out];
  };

  const middle = [along, up, out];
  for (let i = 0; i < corners; i++) {
    front.sheet('trim', [middle, middle, at(i), at(i + 1)], [0, 0, 1], color);
  }
}

function addPaperFlower(front, [along, up, out], radius, chances) {
  const color = made('paper', chances.pick(PAPERS));
  const turn = chances.random();
  for (let i = 0; i < PETALS; i++) {
    const angle = ((i + turn) / PETALS) * Math.PI * 2;
    const place = [
      along + Math.cos(angle) * radius * 0.62,
      up + Math.sin(angle) * radius * 0.62,
      out,
    ];
    addDisc(front, place, radius * 0.36, color, 6);
  }

  addDisc(front, [along, up, out + 0.002], radius * 0.36, made('paper', '#e8d27a'));
}

/** A house under the sun on a sheet of paper, as every child draws it. */
function addDrawing(front, [along, up, out], chances) {
  const patch = ([left, right], [low, high], color, step) =>
    front.panel(
      'trim',
      [along + left, along + right],
      [up + low, up + high],
      out + step * 0.001,
      color,
    );
  const wall = made('paper', chances.pick(PAPERS));
  const shift = (chances.random() - 0.5) * 0.06;
  patch([-0.17, 0.17], [-0.12, 0.12], WHITE, 0);
  patch([-0.15, 0.15], [-0.1, -0.06], made('paper', '#6c9a58'), 1);
  patch([shift - 0.06, shift + 0.06], [-0.07, 0.01], wall, 2);
  const roof = [
    [along + shift - 0.08, up + 0.01, out + 0.002],
    [along + shift + 0.08, up + 0.01, out + 0.002],
    [along + shift, up + 0.07, out + 0.002],
    [along + shift, up + 0.07, out + 0.002],
  ];
  front.sheet('trim', roof, [0, 0, 1], shaded(made('paper', '#a8452f'), 0.9));
  addDisc(front, [along + 0.115, up + 0.075, out + 0.002], 0.025, made('paper', '#e0b23a'), 6);
}

// ---------- pictures

function disc(context, x, y, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

/** Glazed clay in blue and white: an infant in swaddling bands with open arms. */
function drawInfant(context, size) {
  const middle = size / 2;
  disc(context, middle, middle, size * 0.49, '#d9d2bd');
  disc(context, middle, middle, size * 0.43, '#33618f');
  context.strokeStyle = '#efeadb';
  context.lineCap = 'round';
  context.lineWidth = size * 0.07;
  context.beginPath();
  context.moveTo(size * 0.27, size * 0.4);
  context.quadraticCurveTo(middle, size * 0.52, size * 0.73, size * 0.4);
  context.stroke();
  context.fillStyle = '#efeadb';
  context.beginPath();
  context.ellipse(middle, size * 0.62, size * 0.105, size * 0.23, 0, 0, Math.PI * 2);
  context.fill();
  disc(context, middle, size * 0.3, size * 0.085, '#efeadb');
  context.lineWidth = size * 0.012;
  context.strokeStyle = '#a9a48f';
  for (let i = 0; i < 5; i++) {
    const y = size * (0.52 + i * 0.065);
    context.beginPath();
    context.moveTo(size * 0.41, y);
    context.lineTo(size * 0.59, y + size * (i % 2 ? 0.035 : -0.035));
    context.stroke();
  }
}

/** One child from the front, "height" pixels high, with the feet at [x, y]. */
function drawChild(context, [x, y], height, color, hasSkirt) {
  const line = (width, ...points) => {
    context.lineWidth = height * width;
    context.beginPath();
    points.forEach(([along, up]) => context.lineTo(x + along * height, y - up * height));
    context.stroke();
  };

  context.lineCap = 'round';
  context.strokeStyle = color;
  line(0.08, [-0.07, 0.04], [-0.06, 0.35]);
  line(0.08, [0.07, 0.04], [0.06, 0.35]);
  line(0.07, [-0.4, 0.5], [0, 0.66], [0.4, 0.5]);
  const hem = hasSkirt ? 0.2 : 0.12;
  context.fillStyle = color;
  context.beginPath();
  for (const [along, up] of [
    [-0.1, 0.7],
    [0.1, 0.7],
    [hem, 0.27],
    [-hem, 0.27],
  ]) {
    context.lineTo(x + along * height, y - up * height);
  }

  context.fill();
  disc(context, x, y - height * 0.85, height * 0.12, color);
}

/** Children hand in hand along the whole front, painted on the plaster long ago. */
function drawRing(context, width, height) {
  const colors = ['#8c4a38', '#3f6a7c', '#a8802f', '#55754a', '#8a5670'];
  const size = height * 0.94;
  const count = Math.floor(width / (size * 0.8));
  const start = (width - (count - 1) * size * 0.8) / 2;
  context.globalAlpha = 0.85;
  for (let i = 0; i < count; i++) {
    const foot = [start + i * size * 0.8, height * 0.98];
    drawChild(context, foot, size, colors[(i * 3) % colors.length], i % 2 === 0);
  }
}

/** A white triangle with a red rim and two running children: slow down. */
function drawWarning(context, size) {
  const triangle = (inset, color) => {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(size / 2, size * (0.06 + inset * 2));
    context.lineTo(size * (0.98 - inset * 1.73), size * (0.9 - inset));
    context.lineTo(size * (0.02 + inset * 1.73), size * (0.9 - inset));
    context.fill();
  };

  triangle(0, '#a8231c');
  triangle(0.075, '#e9e2d0');
  for (const [along, height, hasSkirt] of [
    [0.41, 0.34, true],
    [0.6, 0.4, false],
  ]) {
    drawChild(context, [size * along, size * 0.8], size * height, '#1f1d1b', hasSkirt);
  }
}

/** Sticks out from the wall, so that drivers see it from both sides. */
function addSchoolSign(front, [along, up]) {
  const middle = 0.3 + SIGN_SIZE / 2;
  for (const height of [up - 0.2, up + 0.05]) {
    front.box([along - 0.012, along + 0.012], [height - 0.012, height + 0.012], [0, middle], IRON);
  }

  for (const side of [-1, 1]) {
    const turn = (side * front.toRight * Math.PI) / 2;
    const place = [along + side * 0.016, up, middle];
    front.hangPicture(place, [SIGN_SIZE, SIGN_SIZE], drawWarning, { turn });
  }
}

// ---------- on the ground

/** The squares of the game, from 1 to 8 and home, a little crooked. */
function drawHopscotch(context, width, height) {
  const size = height * 0.44;
  const top = height * 0.06;
  const middle = height / 2 - size / 2;
  const squares = [
    [0, middle],
    [1, middle],
    [2, top],
    [2, top + size],
    [3, middle],
    [4, top],
    [4, top + size],
    [5, middle],
  ];
  context.strokeStyle = '#eee8d8';
  context.fillStyle = '#eee8d8';
  context.globalAlpha = 0.75;
  context.lineWidth = height * 0.022;
  context.font = `${size * 0.5}px Georgia, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const left = width * 0.03;
  squares.forEach(([column, y], i) => {
    const x = left + column * size;
    const skew = ((i * 37) % 5) - 2;
    context.beginPath();
    context.moveTo(x, y + skew);
    context.lineTo(x + size, y - skew);
    context.lineTo(x + size + skew, y + size);
    context.lineTo(x - skew, y + size + skew);
    context.closePath();
    context.stroke();
    context.save();
    context.translate(x + size / 2, y + size / 2);
    context.rotate(Math.PI / 2);
    context.fillText(String(i + 1), 0, 0);
    context.restore();
  });
  context.beginPath();
  context.arc(left + 6 * size, height / 2, size * 0.8, -Math.PI / 2, Math.PI / 2);
  context.closePath();
  context.stroke();
}

/** In chalk on the stones of the square. Rain has washed it away, and snow covers it. */
function addHopscotch(front, [along, out]) {
  const { city, washing } = front.house.town;
  if (!washing) {
    return; // rain or snow
  }

  front.hangPicture([along, 0, out], CHALK_SIZE, drawHopscotch);
  const mesh = front.pictures.at(-1);
  const [length, depth] = CHALK_SIZE;
  const geometry = new T.PlaneGeometry(length, depth, 34, 11);
  const place = geometry.attributes.position;
  const [x, , z] = front.front.at(along, 0, out);
  const { n, u } = front.house.wall;
  for (let i = 0; i < place.count; i++) {
    const right = place.getX(i) * front.toRight;
    const far = -place.getY(i); // the top of the picture is at the wall
    const pointX = x + u[0] * right + n[0] * far;
    const pointZ = z + u[1] * right + n[1] * far;
    place.setXYZ(i, pointX, city.ground(pointX, pointZ) + ABOVE_GROUND, pointZ);
  }

  geometry.computeVertexNormals();
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  Object.assign(mesh.material, {
    alphaTest: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export { addDrawing, addHopscotch, addPaperFlower, addSchoolSign, drawInfant, drawRing };
