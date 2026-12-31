// Pictures of twigs, in grey, for the lowest row of the sheet in leaf-pictures.js. Each grows from
// the middle of the lower edge to the top. The leaves in front are lighter than those behind.

import { clamp, dice } from '../../numbers.js';

const SIZE = 640; // pixels of one picture, as in leaf-pictures.js
const ROW = 2;
const FALLEN = [1, 1]; // column and row
const FOOT = SIZE / 2 - 4;
const WOOD = 0.3; // how light the wood is

function grey(light) {
  const value = Math.round(255 * clamp(light, 0, 1));
  return `rgb(${value},${value},${value})`;
}

class TwigPainter {
  constructor(context) {
    this.context = context;
    this.random = dice(29);
  }

  drawAll() {
    this.picture(0, ROW, () => this.oak());
    this.picture(1, ROW, () => this.plane());
    this.picture(2, ROW, () => this.needles());
    this.picture(3, ROW, () => this.cypress());
    this.picture(...FALLEN, () => this.fallen());
  }

  picture(column, row, draw) {
    const { context } = this;
    context.save();
    context.beginPath();
    context.rect(column * SIZE + 3, row * SIZE + 3, SIZE - 6, SIZE - 6);
    context.clip();
    context.translate((column + 0.5) * SIZE, (row + 0.5) * SIZE);
    draw();
    context.restore();
  }

  /** From -1 to 1. */
  either() {
    return this.random() * 2 - 1;
  }

  /** A twig from x, y that wanders. Draws the wood and gives back points [x, y, angle] along it. */
  wander(x, y, angle, length, thick, bend = 0.22) {
    const { context } = this;
    const step = 16;
    const points = [[x, y, angle]];
    context.strokeStyle = grey(WOOD);
    context.lineCap = 'round';
    for (let gone = 0; gone < length; gone += step) {
      const [fromX, fromY, before] = points[points.length - 1];
      const next = before + this.either() * bend;
      const to = [fromX + Math.sin(next) * step, fromY - Math.cos(next) * step, next];
      context.lineWidth = Math.max(1.5, thick * (1 - gone / length));
      context.beginPath();
      context.moveTo(fromX, fromY);
      context.lineTo(to[0], to[1]);
      context.stroke();
      points.push(to);
    }

    return points;
  }

  /** The main twig and those at its sides, as lists of points. */
  boughs(count, reach, thick) {
    const main = this.wander(0, FOOT, this.either() * 0.12, 470, thick, 0.12);
    const boughs = [];
    for (let i = 0; i < count; i++) {
      const part = 0.1 + (0.78 * i) / count;
      const [x, y, angle] = main[Math.floor(part * main.length)];
      const side = i % 2 ? 1 : -1;
      const length = reach * (1.1 - Math.abs(part - 0.35) * 1.1) * (0.8 + this.random() * 0.35);
      boughs.push(
        this.wander(x, y, angle + side * (0.75 + this.random() * 0.4), length, thick / 2),
      );
    }

    return [main, ...boughs];
  }

  /**
   * Draws leaves from the back to the front; "draw" gets how far in front each is, 0 to 1. A shadow
   * under each (a number below 0) sets it off from those behind.
   */
  layer(leaves, draw, hasShadows = false) {
    const { context } = this;
    const put = (leaf, down, front) => {
      context.save();
      context.translate(leaf.x + down * 0.5, leaf.y + down);
      context.rotate(leaf.angle);
      draw(leaf, front);
      context.restore();
    };

    leaves.sort((a, b) => a.depth - b.depth);
    leaves.forEach((leaf, i) => {
      if (hasShadows) {
        put(leaf, 9, -1);
      }

      put(leaf, 0, i / leaves.length);
    });
  }

  /** Small stiff leaves, dense along each twig. */
  oak() {
    const leaves = [];
    for (const bough of this.boughs(8, 250, 9)) {
      bough.forEach(([x, y, angle], i) => {
        if (i % 3 === 1) {
          return; // gaps, so that one sees single leaves
        }

        for (const side of i === bough.length - 1 ? [-1, 0, 1] : [-1, 1]) {
          const turn = angle + side * (0.6 + this.random() * 0.7);
          leaves.push({ x, y, angle: turn, depth: this.random(), length: 44 + this.random() * 26 });
        }
      });
    }

    const draw = ({ length }, front) =>
      this.blade(length, length * 0.22, this.lightOf(front, 0.4, 0.4));
    this.layer(leaves, draw, true);
  }

  /** One pointed leaf that grows upwards from 0, 0. One half catches more light. */
  blade(length, half, light) {
    const { context } = this;
    for (const side of [-1, 1]) {
      context.fillStyle = grey(light * (side < 0 ? 0.84 : 1.04));
      context.beginPath();
      context.moveTo(0, 0);
      context.bezierCurveTo(
        side * half * 1.3,
        -length * 0.25,
        side * half * 1.1,
        -length * 0.75,
        0,
        -length,
      );
      context.closePath();
      context.fill();
    }

    context.strokeStyle = grey(light * 1.25);
    context.lineWidth = Math.max(1, length * 0.022);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -length * 0.92);
    context.stroke();
  }

  /** Few large leaves on long stalks, like open hands. */
  plane() {
    const leaves = [];
    for (const bough of this.boughs(7, 240, 9)) {
      for (let i = 1; i < bough.length; i += 2) {
        const [x, y, angle] = bough[i];
        const turn = angle + (i % 4 === 1 ? 1 : -1) * (0.5 + this.random() * 0.8);
        leaves.push({ x, y, angle: turn, depth: this.random(), size: 42 + this.random() * 24 });
      }
    }

    this.layer(leaves, ({ size }, front) => this.hand(size, this.lightOf(front, 0.42, 0.38)), true);
  }

  /** How light a leaf is. "front" is from layer(). */
  lightOf(front, darkest, range) {
    return front < 0 ? 0.13 : darkest + front * range + this.random() * 0.26;
  }

  /** A leaf with five points, seen a little from the side. */
  hand(size, light) {
    const { context } = this;
    const stalk = size * 0.5;
    context.strokeStyle = grey(light * 0.9);
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -stalk);
    context.stroke();
    context.translate(0, -stalk);
    context.scale(0.85, 1);
    const points = [
      [-2.05, 0.62],
      [-1.05, 0.95],
      [0, 1.18],
      [1.05, 0.95],
      [2.05, 0.62],
    ];
    const at = (angle, out) => [Math.sin(angle) * out * size, -Math.cos(angle) * out * size];
    context.fillStyle = grey(light);
    context.beginPath();
    context.moveTo(0, size * 0.12);
    points.forEach(([angle, out], i) => {
      context.lineTo(...at(angle - 0.27, out * 0.72)); // a tooth on each side of the point
      context.lineTo(...at(angle, out));
      context.lineTo(...at(angle + 0.27, out * 0.72));
      if (i < points.length - 1) {
        context.lineTo(...at(angle + 0.52, 0.5));
      }
    });
    context.closePath();
    context.fill();
    context.strokeStyle = grey(light * 1.22);
    context.lineWidth = 2;
    context.beginPath();
    for (const [angle, out] of points) {
      context.moveTo(0, 0);
      context.lineTo(...at(angle, out * 0.88));
    }

    context.stroke();
  }

  /** Brushes of long needles at the ends of the twigs. */
  needles() {
    const { context } = this;
    const brushes = [];
    for (const bough of this.boughs(8, 230, 11)) {
      for (let i = Math.floor(bough.length * 0.35); i < bough.length; i += 2) {
        const [x, y, angle] = bough[i];
        brushes.push({ x, y, angle, depth: this.random() });
      }
    }

    this.layer(brushes, (_, front) => {
      context.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const angle = this.either() * 1.35;
        const length = (78 + this.random() * 34) * (1 - Math.abs(angle) * 0.22);
        context.strokeStyle = grey(0.4 + front * 0.3 + this.random() * 0.3);
        context.lineWidth = 3 + this.random() * 1.6;
        context.beginPath();
        context.moveTo(0, 0);
        context.quadraticCurveTo(
          Math.sin(angle) * length * 0.5,
          -Math.cos(angle) * length * 0.6,
          Math.sin(angle * 1.1) * length,
          -Math.cos(angle * 1.1) * length,
        );
        context.stroke();
      }
    });
  }

  /** Loose upright shoots of different length, thin and scaly, with a few round cones. */
  cypress() {
    const shoots = [];
    const main = this.wander(0, FOOT, 0, 440, 11, 0.07);
    main.forEach(([x, y, angle], i) => {
      const part = i / main.length;
      for (const side of [-1, -0.45, 0.45, 1]) {
        const turn = angle + side * (0.16 + this.random() * 0.55);
        const length = (80 + this.random() * 170) * (1 - part * 0.4);
        shoots.push({ x, y, angle: turn, depth: this.random(), length });
      }
    });
    this.layer(shoots, ({ length }, front) => {
      this.shoot(length, 0.2 + front * 0.55 + this.random() * 0.12);
    });
    for (let i = 0; i < 4; i++) {
      this.cone(this.either() * 95, 170 - this.random() * 330);
    }
  }

  /** Twiglets one above the other, all close to the stem and lighter towards its tip. */
  shoot(length, light) {
    const { context } = this;
    context.lineCap = 'round';
    for (let up = 0; up < length; up += 9) {
      const part = up / length;
      const reach = 28 * (1 - part * 0.6);
      for (const side of [-1, 1]) {
        const angle = side * (0.3 + this.random() * 0.45);
        const long = reach * (0.6 + this.random() * 0.7);
        context.strokeStyle = grey(light * (0.65 + part * 0.35 + this.random() * 0.45));
        context.lineWidth = 3.5 + this.random() * 2;
        context.beginPath();
        context.moveTo(0, -up);
        context.lineTo(Math.sin(angle) * long, -up - Math.cos(angle) * long);
        context.stroke();
      }
    }
  }

  cone(x, y) {
    const { context } = this;
    context.fillStyle = grey(0.42);
    context.beginPath();
    context.arc(x, y, 12, 0, 7);
    context.fill();
    context.fillStyle = grey(0.8);
    context.beginPath();
    context.arc(x - 3, y - 3, 6, 0, 7);
    context.fill();
  }

  /** Single leaves that lie on the ground. */
  fallen() {
    for (let i = 0; i < 26; i++) {
      const { context } = this;
      context.save();
      context.translate(this.either() * 260, this.either() * 260);
      context.rotate(this.random() * 6.3);
      const light = 0.45 + this.random() * 0.5;
      if (i % 3) {
        this.blade(58 + this.random() * 26, 15, light);
      } else {
        this.hand(34 + this.random() * 16, light);
      }

      context.restore();
    }
  }
}

export { TwigPainter };
