// What the weather has left of a paint job of thirty years ago: rows of letters and a large mask,
// worn away almost everywhere.

import { dice } from '../../numbers.js';

const PIXELS = 80; // for a metre
const COLUMNS = 12;
const ROWS = 9;
const FONT = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';
// The outline of the mask, from its middle, in halves of its height.
const HEAD = [
  [-0.42, -0.9],
  [0, -1],
  [0.42, -0.9],
  [0.7, -0.58],
  [0.76, -0.1],
  [0.7, 0.34],
  [0.5, 0.74],
  [0.2, 0.98],
  [-0.2, 0.98],
  [-0.5, 0.74],
  [-0.7, 0.34],
  [-0.76, -0.1],
  [-0.7, -0.58],
];
// Its flat planes: [light above 0, shadow below 0; the corners].
const PLANES = [
  [0.7, HEAD],
  // the dark side
  [
    -0.28,
    [
      [0.42, -0.9],
      [0.7, -0.58],
      [0.76, -0.1],
      [0.7, 0.34],
      [0.5, 0.74],
      [0.2, 0.98],
      [0.3, 0.6],
      [0.52, 0.2],
      [0.5, -0.3],
    ],
  ],
  // the brows
  [
    -0.6,
    [
      [-0.62, -0.26],
      [-0.12, -0.14],
      [-0.1, -0.02],
      [-0.58, -0.1],
    ],
  ],
  [
    -0.6,
    [
      [0.62, -0.26],
      [0.12, -0.14],
      [0.1, -0.02],
      [0.58, -0.1],
    ],
  ],
  // the eyes
  [
    -0.81,
    [
      [-0.52, -0.09],
      [-0.16, -0.03],
      [-0.2, 0.05],
      [-0.46, 0.03],
    ],
  ],
  [
    -0.81,
    [
      [0.52, -0.09],
      [0.16, -0.03],
      [0.2, 0.05],
      [0.46, 0.03],
    ],
  ],
  // the nose, its shadow and what is under it
  [
    0.2,
    [
      [-0.07, -0.12],
      [0.05, -0.12],
      [0.1, 0.3],
      [-0.14, 0.3],
    ],
  ],
  [
    -0.53,
    [
      [0.05, -0.12],
      [0.1, 0.3],
      [0.19, 0.31],
      [0.12, -0.04],
    ],
  ],
  [
    -0.63,
    [
      [-0.17, 0.3],
      [0.19, 0.3],
      [0.1, 0.37],
      [-0.08, 0.37],
    ],
  ],
  // the mouth and the chin
  [
    -0.73,
    [
      [-0.34, 0.55],
      [-0.05, 0.5],
      [0.05, 0.5],
      [0.34, 0.55],
      [0.04, 0.59],
      [-0.04, 0.59],
    ],
  ],
  [
    -0.42,
    [
      [-0.2, 0.68],
      [0.2, 0.68],
      [0.12, 0.74],
      [-0.12, 0.74],
    ],
  ],
  // a cheek and the forehead
  [
    -0.16,
    [
      [-0.68, 0.08],
      [-0.34, 0.3],
      [-0.4, 0.7],
      [-0.58, 0.6],
    ],
  ],
  [
    -0.39,
    [
      [-0.36, -0.5],
      [0.36, -0.5],
      [0.34, -0.47],
      [-0.34, -0.47],
    ],
  ],
  [
    0.14,
    [
      [-0.4, -0.84],
      [0.1, -0.92],
      [-0.05, -0.55],
      [-0.5, -0.5],
    ],
  ],
];
// Where the mask came off least: [across, down, size, how much is left].
const KEPT = [
  [-0.45, -0.1, 0.8, 1],
  [-0.45, -0.1, 0.8, 0.8],
  [-0.3, 0.6, 0.62, 0.9],
  [-0.35, 0.55, 0.6, 0.7],
  [-0.4, -0.7, 0.55, 0.7],
  [0.35, -0.1, 0.6, 0.75],
  [0.4, 0.55, 0.5, 0.4],
];

function addWallPainting(house, [left, right], [bottom, top]) {
  const width = Math.round((right - left) * PIXELS);
  const height = Math.round((top - bottom) * PIXELS);
  const painting = newSheet(width, height);
  drawLetters(painting);
  drawMask(painting);
  painting.globalCompositeOperation = 'destination-in';
  painting.drawImage(drawWear(width, height, dice(1934)), 0, 0);
  const place = [(left + right) / 2, (bottom + top) / 2, 0.006];
  const picture = house.hangPicture(painting.canvas, [right - left, top - bottom], place, {
    roughness: 0.95,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  picture.receiveShadow = true;
}

function newSheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function drawLetters(context) {
  const { height, width } = context.canvas;
  const across = width / COLUMNS;
  const down = height / ROWS;
  context.fillStyle = 'rgba(62,50,38,.38)';
  context.fillRect(0, 0, width, height);
  context.font = `700 ${down * 0.74}px ${FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'rgba(240,226,190,.8)';
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      context.fillText('SI', (column + 0.5) * across, (row + 0.54) * down);
    }
  }
}

function drawMask(context) {
  context.save();
  context.globalCompositeOperation = 'destination-out'; // no letters behind it
  context.fillStyle = '#000';
  tracePlane(context, HEAD);
  context.fill();
  context.restore();
  for (const [light, corners] of PLANES) {
    tracePlane(context, corners);
    context.closePath();
    context.fillStyle = light > 0 ? `rgba(236,220,184,${light})` : `rgba(48,38,30,${-light})`;
    context.fill();
  }
}

function tracePlane(context, corners) {
  const { height, width } = context.canvas;
  const size = height * 0.47;
  context.beginPath();
  corners.forEach(([x, y], i) => {
    const point = [width * 0.5 + x * size, height * 0.5 + y * size];
    if (i) {
      context.lineTo(...point);
    } else {
      context.moveTo(...point);
    }
  });
}

/**
 * What is left of the paint: soft blotches over most of it, then flakes and streaks of rain. One
 * upper corner and one side of the mask came off best.
 */
function drawWear(width, height, random) {
  const context = newSheet(width, height);
  const addBlotch = (x, y, radius, strength) => {
    const fade = context.createRadialGradient(x, y, 0, x, y, radius);
    fade.addColorStop(0, `rgba(0,0,0,${strength})`);
    fade.addColorStop(0.55, `rgba(0,0,0,${strength * 0.6})`);
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = fade;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };

  context.fillStyle = 'rgba(0,0,0,.1)';
  context.fillRect(0, 0, width, height);
  const size = height * 0.47;
  for (const [x, y, radius, strength] of KEPT) {
    addBlotch(width * 0.5 + x * size, height * 0.5 + y * size, radius * size, strength);
  }

  addBlotch(width * 0.17, height * 0.2, height * 0.42, 0.75);
  addBlotch(width * 0.86, height * 0.72, height * 0.32, 0.5);
  addBlotch(width * 0.8, height * 0.12, height * 0.22, 0.35);
  for (let i = 0; i < 26; i++) {
    const place = [random() * width, random() * height];
    addBlotch(...place, height * (0.05 + 0.12 * random()), 0.1 + 0.22 * random());
  }

  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1100; i++) {
    drawFlake(context, random);
  }

  for (let i = 0; i < 70; i++) {
    const x = random() * width;
    const y = random() * height * 0.7;
    context.fillStyle = `rgba(0,0,0,${0.12 + 0.3 * random()})`;
    context.fillRect(x, y, 1 + random() * 5, height * (0.1 + 0.4 * random()));
  }

  return context.canvas;
}

/** A flake with seven ragged corners. Most are small. */
function drawFlake(context, random) {
  const x = random() * context.canvas.width;
  const y = random() * context.canvas.height;
  const size = 2 + random() ** 5 * 30;
  context.beginPath();
  for (let corner = 0; corner < 7; corner++) {
    const angle = (corner / 7) * Math.PI * 2;
    const reach = size * (0.55 + 0.6 * random());
    const point = [x + Math.cos(angle) * reach * 1.2, y + Math.sin(angle) * reach];
    if (corner) {
      context.lineTo(...point);
    } else {
      context.moveTo(...point);
    }
  }

  context.closePath();
  context.fillStyle = `rgba(0,0,0,${0.3 + 0.7 * random()})`;
  context.fill();
}

export { addWallPainting };
