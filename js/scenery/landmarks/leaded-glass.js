// The windows of the church: small panes of old glass in strips of lead. From outside they are
// dark by day and glow by night. The pictures are drawn in metres, with 0, 0 in the middle.

import { arcSteps } from './masonry.js';

const PIXELS = 240; // for a metre
const LEAD = '#191613';
const GOLD = '#c9a24a';
const PALE = ['#93a07c', '#a8a878', '#b7a466', '#8d9a86', '#a39a72', '#9ea88c', '#b39a5c'];
const DEEP = ['#8e2f24', '#2f4f78', '#a8752a', '#3f6a4c'];
const [RED, BLUE] = DEEP;
const PANE_WIDTH = 0.115;
const PANE_HEIGHT = 0.165;
const SPOKES = 12; // of the round window

/** One of the list that looks picked by chance, always the same for the same number. */
const pick = (list, number) =>
  list[Math.abs(Math.floor(Math.sin(number * 12.9898) * 43758.5)) % list.length];

function addLeadedGlass(house, [width, height], place, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width * PIXELS;
  canvas.height = height * PIXELS;
  const context = canvas.getContext('2d');
  context.setTransform(PIXELS, 0, 0, PIXELS, (width * PIXELS) / 2, (height * PIXELS) / 2);
  context.lineJoin = 'round';
  draw(context);
  const { isDark } = house;
  house.hangPicture(canvas, [width, height], place, {
    color: isDark ? '#777' : '#a8a498',
    roughness: 0.22,
    metalness: 0.1,
    emissive: '#ffd9a0',
    emissiveIntensity: isDark ? 1.15 : 0.06,
  });
}

function drawLine(context, [from, to], width, color) {
  context.beginPath();
  context.moveTo(...from);
  context.lineTo(...to);
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function drawDisc(context, x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, 7);
  context.fillStyle = color;
  context.fill();
}

/** Small panes on the slant, each of a slightly different glass, side by side. */
function drawSmallPanes(context, width, height, seed) {
  context.lineWidth = 0.013;
  context.strokeStyle = LEAD;
  const down = height / PANE_HEIGHT;
  const across = width / PANE_WIDTH;
  for (let i = -Math.ceil(across) - 1; i <= across + 1; i++) {
    for (let j = -Math.ceil(down) - 1; j <= down + 1; j++) {
      if ((i + j) % 2) {
        continue;
      }

      const x = (i * PANE_WIDTH) / 2;
      const y = (j * PANE_HEIGHT) / 2;
      context.beginPath();
      context.moveTo(x, y - PANE_HEIGHT / 2);
      context.lineTo(x + PANE_WIDTH / 2, y);
      context.lineTo(x, y + PANE_HEIGHT / 2);
      context.lineTo(x - PANE_WIDTH / 2, y);
      context.closePath();
      context.fillStyle = pick(PALE, i * 7.1 + j * 3.3 + seed);
      context.fill();
      context.stroke();
    }
  }
}

/**
 * A narrow window with a round top: a border of deep colors all the way round, and a small
 * roundel. "straight" is the height of the part below the arch, "side" is -1 or 1.
 */
function drawTallWindow(context, { height, radius, side, straight }) {
  drawSmallPanes(context, radius * 2, height, side * 3);
  const border = borderPoints(height, radius, straight);
  for (let i = 1; i < border.length; i++) {
    const line = [border[i - 1], border[i]];
    drawLine(context, line, 0.115, LEAD);
    drawLine(context, line, 0.085, pick(DEEP, i * 2.7 + side));
  }

  for (const [x, y] of border) {
    const line = [
      [x * 0.88, y],
      [x * 1.12, y],
    ];
    drawLine(context, line, 0.016, LEAD);
  }

  const middle = (height / 2 - straight) * 0.25;
  drawDisc(context, 0, middle, 0.215, LEAD);
  drawDisc(context, 0, middle, 0.198, side < 0 ? RED : BLUE);
  drawDisc(context, 0, middle, 0.15, LEAD);
  drawDisc(context, 0, middle, 0.136, GOLD);
  context.fillStyle = LEAD;
  context.fillRect(-0.014, middle - 0.1, 0.028, 0.2);
  context.fillRect(-0.07, middle - 0.05, 0.14, 0.028);
}

/** Up one side, round the top and down the other side. */
function borderPoints(height, radius, straight) {
  const edge = radius - 0.045;
  const spring = height / 2 - straight;
  const upTo = (step) => height / 2 - (step / 6) * straight;
  const points = [];
  for (let step = 0; step <= 6; step++) {
    points.push([-edge, upTo(step)]);
  }

  for (let step = 1; step < 9; step++) {
    const angle = (Math.PI * step) / 9;
    points.push([-Math.cos(angle) * edge, spring - Math.sin(angle) * edge]);
  }

  for (let step = 6; step >= 0; step--) {
    points.push([edge, upTo(step)]);
  }

  return points;
}

/** The big round window over the door, in rings of glass between the stone spokes. */
function drawRoundWindow(context) {
  const drawPiece = (inner, outer, from, to, color) => {
    context.beginPath();
    context.arc(0, 0, outer, from, to);
    context.arc(0, 0, inner, to, from, true);
    context.closePath();
    context.fillStyle = color;
    context.fill();
    context.lineWidth = 0.016;
    context.strokeStyle = LEAD;
    context.stroke();
  };

  const wide = (Math.PI * 2) / SPOKES;
  for (let i = 0; i < SPOKES; i++) {
    const start = i * wide;
    drawPiece(0.92, 1.06, start, start + wide / 2, BLUE);
    drawPiece(0.92, 1.06, start + wide / 2, start + wide, RED);
    drawPiece(0.74, 0.92, start, start + wide, pick(PALE, i + 2));
    arcSteps(2, wide).forEach(([from, to], j) => {
      const outer = (i + j) % 2 ? '#b38a3a' : pick(PALE, i * 3 + j);
      drawPiece(0.52, 0.74, start + from, start + to, outer);
      drawPiece(0.27, 0.52, start + from, start + to, i % 2 ? BLUE : pick(DEEP.slice(2), i));
    });
  }

  drawDisc(context, 0, 0, 0.25, GOLD);
  context.lineWidth = 0.03;
  context.stroke();
  context.fillStyle = LEAD;
  context.fillRect(-0.018, -0.15, 0.036, 0.3);
  context.fillRect(-0.1, -0.07, 0.2, 0.036);
}

export { SPOKES, addLeadedGlass, drawRoundWindow, drawSmallPanes, drawTallWindow };
