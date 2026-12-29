// The painted signs above the shops, all on one picture: a row for every kind of shop.

import { SHOPS } from './shop-kinds.js';

const T = THREE;
const WIDTH = 1024;
const ROW = 84;
const KINDS = Object.keys(SHOPS);
const HEIGHT = Math.ceil((KINDS.length * ROW) / 512) * 512;
const LETTER_GAP = 12;
const DETAIL_SIZE = 34;
const DETAIL_GAP = 40; // between the sign and the smaller words beside it
const BRUSH = 'italic 700 58px "Trebuchet MS", Verdana, sans-serif';
const serif = (size) => `600 ${size}px Georgia, "Noto Serif", "Times New Roman", serif`;

let picture = null;

function paintSign(context, shop, row) {
  const { board, detail, ink, isPaintedByNeighbour, sign } = shop;
  const top = row * ROW;
  const baseline = top + ROW / 2 + 3;
  context.fillStyle = board;
  context.fillRect(0, top, WIDTH, ROW);
  context.font = isPaintedByNeighbour ? BRUSH : serif(sign.length > 12 ? 52 : 58);
  context.fillStyle = ink;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  const letters = [...sign];
  const widthOf = (letter) => context.measureText(letter).width + LETTER_GAP;
  const total = letters.reduce((sum, letter) => sum + widthOf(letter), -LETTER_GAP);
  const detailFont = serif(DETAIL_SIZE);
  let detailWidth = 0;
  if (detail) {
    detailWidth = widthWith(context, detailFont, detail) + DETAIL_GAP;
  }

  let x = WIDTH / 2 - (total + detailWidth) / 2;
  for (const [i, letter] of letters.entries()) {
    if (isPaintedByNeighbour) {
      drawCrookedLetter(context, letter, x, baseline, i, row);
    } else {
      context.fillText(letter, x, baseline);
    }

    x += widthOf(letter);
  }

  if (detail) {
    context.font = detailFont;
    context.fillText(detail, x - LETTER_GAP + DETAIL_GAP, baseline + 6);
  }

  wearOff(context, board, top);
}

/** The width of a text in another font than the one in use. */
function widthWith(context, font, text) {
  const before = context.font;
  context.font = font;
  const { width } = context.measureText(text);
  context.font = before;
  return width;
}

function drawCrookedLetter(context, letter, x, y, i, row) {
  context.save();
  context.translate(x, y + Math.sin(i * 2.7 + row) * 2.6);
  context.rotate(Math.sin(i * 1.9 + row * 3) * 0.045);
  context.scale(1, 1 + Math.sin(i * 4.1) * 0.05);
  context.fillText(letter, 0, 0);
  context.restore();
}

/** Small flakes of paint have come off. */
function wearOff(context, board, top) {
  context.globalAlpha = 0.35;
  context.fillStyle = board;
  for (let i = 0; i < 260; i++) {
    context.fillRect((i * 379) % WIDTH, top + ((i * 37) % ROW), 1 + (i % 5), 1 + (i % 2));
  }

  context.globalAlpha = 1;
}

function signPicture() {
  if (!picture) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    KINDS.forEach((kind, row) => paintSign(context, SHOPS[kind], row));
    picture = new T.CanvasTexture(canvas);
    picture.colorSpace = T.SRGBColorSpace;
    picture.anisotropy = 8;
  }

  return picture;
}

let shutSign = null;

/** "Closed", on a small enamel plate. */
function shutPicture() {
  if (!shutSign) {
    const canvas = document.createElement('canvas');
    canvas.width = 272;
    canvas.height = 120;
    const context = canvas.getContext('2d');
    context.fillStyle = '#e4dcc4';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = context.fillStyle = '#7a2a24';
    context.lineWidth = 6;
    context.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    context.font = serif(52);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('CHIUSO', canvas.width / 2, canvas.height / 2 + 4);
    shutSign = new T.CanvasTexture(canvas);
    shutSign.colorSpace = T.SRGBColorSpace;
    shutSign.anisotropy = 8;
  }

  return shutSign;
}

/** The lower and the upper edge of a sign on the picture. */
function signRow(kind) {
  const row = KINDS.indexOf(kind);
  return [1 - ((row + 1) * ROW) / HEIGHT, 1 - (row * ROW) / HEIGHT];
}

const SIGN_SHAPE = ROW / WIDTH; // height for each metre of width

export { SIGN_SHAPE, shutPicture, signPicture, signRow };
