// Twelve pictures of leaves and flowers on one sheet, in grey: plants.js gives them their colour.

import { clamp, dice } from '../numbers.js';
import { TwigPainter } from './trees/twig-pictures.js';

const T = THREE;
const SIZE = 640; // pixels of one picture
const FULL_TURN = 6.283;

const COLUMNS = 4;
const ROWS = 3;

// Where each picture is on the sheet: [left, bottom] in texture coordinates. The lowest row is for
// trees: twigs that grow up from the lower edge.
const PICTURES = {
  ivy: [0, 2 / 3],
  broad: [0.25, 2 / 3],
  small: [0.5, 2 / 3],
  strand: [0.75, 2 / 3],
  bloom: [0, 1 / 3],
  fallen: [0.25, 1 / 3],
  grass: [0.5, 1 / 3],
  posy: [0.75, 1 / 3],
  oak: [0, 0],
  plane: [0.25, 0],
  needles: [0.5, 0],
  cypress: [0.75, 0],
};

let sheet = null;

function leafSheet() {
  if (!sheet) {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE * COLUMNS;
    canvas.height = SIZE * ROWS;
    const context = canvas.getContext('2d');
    new LeafPainter(context).drawAll();
    new TwigPainter(context).drawAll();
    sheet = new T.CanvasTexture(canvas);
    sheet.colorSpace = T.SRGBColorSpace;
    sheet.anisotropy = 4;
  }

  return sheet;
}

/** From 0 (black) to 1 (white). */
function grey(light) {
  const value = Math.round(255 * clamp(light, 0, 1));
  return `rgb(${value},${value},${value})`;
}

class LeafPainter {
  constructor(context) {
    this.context = context;
    this.random = dice(11);
  }

  drawAll() {
    const ivy = { slim: 0.46, isLobed: true };
    const broad = { slim: 0.28 };
    const small = { slim: 0.5 };
    this.picture(0, 0, () =>
      this.twigs({ count: 44, leaves: 9, step: 23, length: 48, droop: 2 }, ivy),
    );
    this.picture(1, 0, () =>
      this.twigs({ count: 26, leaves: 5, step: 34, length: 118, reach: 205 }, broad),
    );
    this.picture(2, 0, () =>
      this.twigs({ count: 46, leaves: 7, step: 24, length: 50, droop: 1 }, small),
    );
    this.picture(3, 0, () => this.strands());
    this.picture(0, 1, () => this.blossom());
    this.picture(2, 1, () => this.grass());
    this.picture(3, 1, () => this.cutFlowers());
  }

  /** Draws in one of the fields, with 0, 0 in its middle. */
  picture(column, row, draw) {
    const { context } = this;
    context.save();
    context.beginPath();
    context.rect(column * SIZE + 2, row * SIZE + 2, SIZE - 4, SIZE - 4);
    context.clip();
    context.translate(column * SIZE + SIZE / 2, row * SIZE + SIZE / 2);
    draw();
    context.restore();
  }

  /** A leaf that grows from x, y. "slim" is its width for its length; ivy has lobes. */
  leaf(x, y, length, angle, light, { isLobed, slim }) {
    const { context } = this;
    const width = length * slim;
    const shine = context.createLinearGradient(-width, 0, width, 0);
    shine.addColorStop(0, grey(light * 0.78));
    shine.addColorStop(0.49, grey(light * 0.9));
    shine.addColorStop(0.51, grey(light * 1.04));
    shine.addColorStop(1, grey(light * 0.88));
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = shine;
    context.beginPath();
    context.moveTo(0, 0);
    if (isLobed) {
      this.lobedOutline(length, width);
    } else {
      this.smoothOutline(length, width);
    }

    context.fill();
    context.strokeStyle = grey(light * 1.2);
    context.lineWidth = Math.max(1, length * 0.02);
    this.veins(length, width);
    context.restore();
  }

  smoothOutline(l, w) {
    const { context } = this;
    context.bezierCurveTo(-w * 1.15, -l * 0.25, -w * 0.8, -l * 0.75, 0, -l);
    context.bezierCurveTo(w * 0.8, -l * 0.75, w * 1.15, -l * 0.25, 0, 0);
  }

  lobedOutline(l, w) {
    const { context } = this;
    context.bezierCurveTo(-w * 0.4, -l * 0.02, -w * 1.25, -l * 0.1, -w, -l * 0.4);
    context.quadraticCurveTo(-w * 0.5, -l * 0.42, -w * 0.62, -l * 0.66);
    context.quadraticCurveTo(-w * 0.2, -l * 0.66, 0, -l);
    context.quadraticCurveTo(w * 0.2, -l * 0.66, w * 0.62, -l * 0.66);
    context.quadraticCurveTo(w * 0.5, -l * 0.42, w, -l * 0.4);
    context.bezierCurveTo(w * 1.25, -l * 0.1, w * 0.4, -l * 0.02, 0, 0);
  }

  veins(length, width) {
    const { context } = this;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -length * 0.93);
    if (length > 60) {
      for (const part of [0.3, 0.5, 0.7]) {
        for (const side of [-1, 1]) {
          context.moveTo(0, -length * part * 0.8);
          context.lineTo(side * width * 0.55, -length * part - length * 0.08);
        }
      }
    }

    context.globalAlpha = 0.5;
    context.stroke();
  }

  /** A place in a round field, spread evenly over it: [x, y, angle]. */
  spot(radius) {
    const angle = this.random() * FULL_TURN;
    const distance = Math.sqrt(this.random()) * radius;
    return [Math.cos(angle) * distance, Math.sin(angle) * distance, angle];
  }

  /**
   * Leaves grow along little twigs that wander over the card, so the outline is ragged, there are
   * gaps, and no leaf points at the middle.
   */
  twigs({ count, droop = 0, leaves, length, reach = 250, step }, kind) {
    const { random } = this;
    const all = [];
    for (let twig = 0; twig < count; twig++) {
      let [x, y] = this.spot(reach * 0.62);
      let angle = random() * FULL_TURN;
      for (let i = 0; i < leaves; i++) {
        angle += (random() - 0.5) * 0.9;
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step + droop;
        if (Math.hypot(x, y) > reach) {
          break;
        }

        const side = i % 2 ? 1 : -1;
        all.push({
          x,
          y,
          angle: angle + side * (0.7 + random() * 0.6) + Math.PI / 2,
          length: length * (0.65 + random() * 0.6),
          inFront: twig / count,
        });
      }
    }

    for (const { angle, inFront, length: l, x, y } of all) {
      this.leaf(x + 3, y + 7, l, angle, 0.2 + inFront * 0.12, kind); // its shadow
      this.leaf(x, y, l, angle, 0.46 + inFront * 0.3 + random() * 0.26, kind);
    }
  }

  /** Five strands of ivy that hang down, with smaller leaves towards their ends. */
  strands() {
    const { context, random } = this;
    for (let strand = 0; strand < 5; strand++) {
      let x = (strand - 2) * 95 + (random() - 0.5) * 40;
      const end = -40 + random() * 330;
      for (let y = -300; y < end; y += 21) {
        x += (random() - 0.5) * 15;
        const along = (y + 300) / (end + 300);
        const length = 46 * (1 - along * 0.45) * (0.8 + random() * 0.4);
        context.strokeStyle = grey(0.3);
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(x, y - 12);
        context.lineTo(x, y + 14);
        context.stroke();
        const side = random() < 0.5 ? -1 : 1;
        const angle = side * (1.5 + random() * 1.2);
        this.leaf(x, y, length, angle, 0.5 + random() * 0.4, { slim: 0.46, isLobed: true });
      }
    }
  }

  petal(x, y, angle, long, wide, light) {
    const { context } = this;
    context.fillStyle = grey(light);
    context.beginPath();
    context.ellipse(x, y, long, wide, angle, 0, 7);
    context.fill();
  }

  /** Small flowers with five petals and a white dot. */
  blossom() {
    const { context, random } = this;
    for (let i = 0; i < 64; i++) {
      const [left, up, direction] = this.spot(235);
      const x = left * (1 + 0.2 * Math.sin(direction * 3));
      const y = up * 0.85;
      const size = 22 + random() * 12;
      const turn = random() * 6;
      for (let petal = 0; petal < 5; petal++) {
        const angle = turn + petal * 1.257;
        const light = 0.5 + (i / 64) * 0.35 + random() * 0.16;
        this.petal(
          x + Math.cos(angle) * size * 0.62,
          y + Math.sin(angle) * size * 0.62,
          angle,
          size * 0.62,
          size * 0.42,
          light,
        );
      }

      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(x, y, size * 0.18, 0, 7);
      context.fill();
    }
  }

  grass() {
    const { context, random } = this;
    const bottom = 312;
    for (let i = 0; i < 60; i++) {
      const x = (random() - 0.5) * 290;
      const height = 250 + random() * 320;
      const bend = (random() - 0.5) * 320;
      context.strokeStyle = grey(0.45 + (i / 60) * 0.45 + random() * 0.1);
      context.lineCap = 'round';
      context.lineWidth = 6 + random() * 8;
      context.beginPath();
      context.moveTo(x * 0.5, bottom);
      context.quadraticCurveTo(x * 0.6, bottom - height * 0.6, x + bend * 0.6, bottom - height);
      context.stroke();
    }
  }

  /** A posy of flowers with four rings of petals each. */
  cutFlowers() {
    const { context, random } = this;
    for (let i = 0; i < 17; i++) {
      const direction = i * 2.4;
      const out = Math.sqrt(1 - i / 17) * 225;
      const x = Math.cos(direction) * out;
      const y = Math.sin(direction) * out;
      const size = 58 + random() * 22;
      const light = 0.72 + random() * 0.2;
      for (let ring = 0; ring < 4; ring++) {
        const petals = 8 - ring;
        const width = size * (1 - ring * 0.23);
        for (let petal = 0; petal < petals; petal++) {
          const angle = (petal / petals) * FULL_TURN + ring * 0.5 + random() * 0.25;
          this.petal(
            x + Math.cos(angle) * width * 0.55,
            y + Math.sin(angle) * width * 0.55,
            angle,
            width * 0.5,
            width * 0.42,
            light * (1 - ring * 0.1) * (0.82 + random() * 0.3),
          );
          context.strokeStyle = grey(light * 0.55);
          context.lineWidth = 1.5;
          context.stroke();
        }
      }
    }
  }
}

export { COLUMNS, PICTURES, ROWS, leafSheet };
