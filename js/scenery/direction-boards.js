// Direction signs: white enamel with black letters on an iron bracket, chipped and rusty where the
// screws are. Where they hang and what they say: js/town/direction-signs.js.

import { dice } from '../numbers.js';
import { Shapes } from '../picture/shapes.js';
import { TEXT } from '../town/direction-signs.js';

const T = THREE;
const WIDTH = 1.36;
const HEIGHT = 0.27;
const TIP = 0.17; // how long the point is
const STEP = 0.3; // from one board to the next
const LOWEST = 2.75; // metres above the ground
const LOWEST_AT_LIGHTS = 3.6; // higher up beside a traffic light
const FROM_WALL = 0.3;
const THICKNESS = 0.014;
const IRON = '#2f2d2a';

// All boards are on one picture: a row for every text and arrow.
const TEXTS = Object.values(TEXT);
const ARROWS = ['left', 'on', 'right'];
const PICTURE_WIDTH = 1024;
const PICTURE_HEIGHT = 2048;
const ROW = 204;
const PICTURE_TIP = (PICTURE_WIDTH * TIP) / WIDTH;
const INK = '#24221f';
const FONT =
  '700 112px "Arial Narrow", "Liberation Sans Narrow", "Roboto Condensed", Arial, sans-serif';

// ---------- the picture

class BoardPainter {
  constructor(context) {
    this.context = context;
    this.random = dice(7);
  }

  paint(text, arrow, top) {
    const { context } = this;
    context.fillStyle = '#e6dfcd';
    context.fillRect(0, top, PICTURE_WIDTH, ROW);
    this.drawBorder(arrow, top);
    this.writeText(text, arrow, top);
    if (arrow === 'on') {
      this.drawArrowUp(92, top);
    }

    this.drawScrews(top);
    for (let i = 0; i < 11; i++) {
      this.drawChip(top);
    }
  }

  /** A line inside the edge that follows the point of the board. */
  drawBorder(arrow, top) {
    const { context } = this;
    const INSET = 15;
    const right = PICTURE_WIDTH;
    const isLeft = arrow === 'left';
    const isRight = arrow === 'right';
    const point = isLeft || isRight ? INSET * 1.25 : INSET;
    const start = isLeft ? PICTURE_TIP : INSET;
    const end = right - (isRight ? PICTURE_TIP : INSET);
    context.beginPath();
    context.moveTo(isLeft ? point : INSET, top + ROW / 2);
    context.lineTo(start, top + INSET);
    context.lineTo(end, top + INSET);
    context.lineTo(right - (isRight ? point : INSET), top + ROW / 2);
    context.lineTo(end, top + ROW - INSET);
    context.lineTo(start, top + ROW - INSET);
    context.closePath();
    context.strokeStyle = INK;
    context.lineWidth = 9;
    context.stroke();
  }

  writeText(text, arrow, top) {
    const { context } = this;
    const beside = { left: PICTURE_TIP * 0.8, on: 150, right: 64 };
    const from = beside[arrow];
    const to = PICTURE_WIDTH - (arrow === 'right' ? PICTURE_TIP * 0.8 : 64);
    context.fillStyle = INK;
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.font = FONT;
    const narrow = Math.min(0.92, (to - from) / context.measureText(text).width);
    context.save();
    context.translate((from + to) / 2, top + ROW / 2 + 7);
    context.scale(narrow, 1);
    context.fillText(text, 0, 0);
    context.restore();
  }

  drawArrowUp(x, top) {
    const { context } = this;
    context.fillRect(x - 10, top + 74, 20, 92);
    context.beginPath();
    context.moveTo(x, top + 32);
    context.lineTo(x + 40, top + 92);
    context.lineTo(x - 40, top + 92);
    context.fill();
  }

  /** Screws, and what the rain has washed out of them. */
  drawScrews(top) {
    const { context, random } = this;
    for (const x of [PICTURE_WIDTH * 0.27, PICTURE_WIDTH * 0.73]) {
      for (const y of [top + 24, top + (ROW - 24)]) {
        context.fillStyle = '#5a3d28';
        context.beginPath();
        context.arc(x, y, 6, 0, 7);
        context.fill();
        context.fillStyle = '#7b4a2a40';
        context.fillRect(x - 3, y, 6, 20 + random() * 46);
      }
    }
  }

  /** Where the enamel has come off, mostly along the edges. */
  drawChip(top) {
    const { context, random } = this;
    const CORNERS = 7;
    const x = random() * PICTURE_WIDTH;
    const isOnEdge = random() < 0.6;
    const y = isOnEdge ? (random() < 0.5 ? 3 : ROW - 3) : random() * ROW;
    const radius = 3 + random() * 9;
    context.fillStyle = '#4d3524';
    context.beginPath();
    for (let i = 0; i < CORNERS; i++) {
      const cornerX = x + Math.cos(i * 0.9) * radius * (0.6 + random() * 0.6);
      const cornerY = y + Math.sin(i * 0.9) * radius * (0.6 + random() * 0.5);
      context.lineTo(cornerX, top + Math.min(ROW - 1, Math.max(1, cornerY)));
    }

    context.fill();
  }
}

let picture = null;

function boardPicture() {
  if (picture) {
    return picture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_WIDTH;
  canvas.height = PICTURE_HEIGHT;
  const painter = new BoardPainter(canvas.getContext('2d'));
  TEXTS.forEach((text, i) =>
    ARROWS.forEach((arrow, j) => painter.paint(text, arrow, (i * ARROWS.length + j) * ROW)),
  );
  picture = new T.CanvasTexture(canvas);
  picture.colorSpace = T.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** The lower and the upper edge of a board on the picture. */
function rowOf({ arrow, text }) {
  const top = (TEXTS.indexOf(text) * ARROWS.length + ARROWS.indexOf(arrow)) * ROW;
  return [1 - (top + ROW - 1) / PICTURE_HEIGHT, 1 - (top + 1) / PICTURE_HEIGHT];
}

// ---------- the boards

class DirectionBoards {
  constructor(city) {
    this.city = city;
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.iron = new Shapes().madeOf('metal');
  }

  addSign(sign) {
    const { city } = this;
    const { boards, n, to, x, z } = sign;
    const light = city.def.signals.find((signal) => Math.hypot(signal.x - x, signal.z - z) < 4);
    const lowest = light ? (light.signsFrom ?? LOWEST_AT_LIGHTS) : LOWEST;
    const bottom = city.ground(x + n[0] * 0.6, z + n[1] * 0.6) + lowest;
    // out of the wall, up, and away from the reader
    const pointAt = (out, up, away = 0) => [
      x + n[0] * out + to[0] * away,
      bottom + up,
      z + n[1] * out + to[1] * away,
    ];
    const tall = boards.length * STEP;
    this.addBracket(pointAt, tall);
    boards.forEach((board, i) => {
      this.addBoard(board, tall - (i + 1) * STEP + 0.015, pointAt, to);
    });
  }

  addBracket(pointAt, tall) {
    const addBar = (from, to, radius) => {
      const start = new T.Vector3(...from);
      const along = new T.Vector3(...to).sub(start);
      const bar = new T.CylinderGeometry(radius, radius, along.length(), 6);
      const matrix = new T.Matrix4().compose(
        start.addScaledVector(along, 0.5),
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), along.clone().normalize()),
        new T.Vector3(1, 1, 1),
      );
      this.iron.add(bar, IRON, matrix);
    };

    const BEHIND = 0.03;
    for (const out of [0.42, WIDTH * 0.85]) {
      addBar(pointAt(out, -0.02, BEHIND), pointAt(out, tall + 0.07, BEHIND), 0.014);
    }

    addBar(pointAt(-0.05, tall + 0.05, BEHIND), pointAt(WIDTH + 0.24, tall + 0.05, BEHIND), 0.017);
    addBar(pointAt(-0.03, tall + 0.46, BEHIND), pointAt(WIDTH * 0.85, tall + 0.05, BEHIND), 0.01);
    addBar(pointAt(-0.05, -0.01, BEHIND), pointAt(0.42, -0.01, BEHIND), 0.014);
  }

  /** Front and back of one board. For the reader the wall is on the right. */
  addBoard(board, bottom, pointAt, to) {
    const top = bottom + HEIGHT;
    const middle = (bottom + top) / 2;
    const [low, high] = rowOf(board);
    const half = (low + high) / 2;
    const left = board.arrow === 'left' ? TIP : 0;
    const right = WIDTH - (board.arrow === 'right' ? TIP : 0);
    const outline = [
      { x: 0, y: middle, v: half },
      { x: left, y: bottom, v: low },
      { x: right, y: bottom, v: low },
      { x: WIDTH, y: middle, v: half },
      { x: right, y: top, v: high },
      { x: left, y: top, v: high },
    ];
    for (const isFront of [true, false]) {
      const side = isFront ? -1 : 1;
      const light = isFront ? 1 : 0.32;
      for (let i = 1; i < outline.length - 1; i++) {
        const next = isFront ? [i, i + 1] : [i + 1, i];
        for (const corner of [0, ...next]) {
          const { v, x, y } = outline[corner];
          this.positions.push(...pointAt(FROM_WALL + WIDTH - x, y, isFront ? 0 : THICKNESS));
          this.normals.push(to[0] * side, 0, to[1] * side);
          this.uvs.push(isFront ? x / WIDTH : 0.004, isFront ? v : low + 0.001);
          this.colors.push(light, light, light);
        }
      }
    }
  }

  meshes(ironMaterial) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2));
    shape.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    const boards = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({ map: boardPicture(), vertexColors: true, roughness: 0.42 }),
    );
    boards.material.userData.keep = true;
    boards.userData.shared = true;
    const brackets = new T.Mesh(this.iron.geometry(), ironMaterial);
    boards.castShadow = brackets.castShadow = true;
    return [boards, brackets];
  }
}

/** A list of meshes for the signs from placeSigns() in js/town/direction-signs.js. */
function makeDirectionBoards(signs, city, ironMaterial) {
  const used = signs.filter(({ boards }) => boards.length);
  if (!used.length) {
    return [];
  }

  const all = new DirectionBoards(city);
  for (const sign of used) {
    all.addSign(sign);
  }

  return all.meshes(ironMaterial);
}

export { makeDirectionBoards };
