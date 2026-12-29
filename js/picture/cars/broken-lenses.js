// Pictures of a lens that breaks, for headlights, tail lights and turn signals: whole, cracked, with
// pieces missing, and only a jagged rim.

import { dice } from '../../numbers.js';
import { piecesOf } from './pieces.js';

const T = THREE;
const PIXELS = 256;
const BROKEN = 3; // the level
const IN_THE_LAMP = '#2b2a28'; // where the lens is gone
const pictures = [];

/** Every lens of a shape, seen from the front, or from the side if it looks that way, gets the whole picture. */
function layPicture(shape) {
  const { position } = shape.attributes;
  const places = new Float32Array(position.count * 2);
  for (const { max, min, triangles } of piecesOf(shape)) {
    const axis = max[0] - min[0] < (max[2] - min[2]) * 0.6 ? 2 : 0;
    for (const i of triangles) {
      const across = position.array[i * 3 + axis];
      places[i * 2] = (across - min[axis]) / (max[axis] - min[axis]);
      places[i * 2 + 1] = (position.getY(i) - min[1]) / (max[1] - min[1]);
    }
  }

  return new T.Float32BufferAttribute(places, 2);
}

/** The lens at a level. It multiplies the colour of the lamp and its light: white is whole glass. */
function lensPicture(level) {
  if (!pictures[level]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    drawLens(canvas.getContext('2d'), level);
    pictures[level] = new T.CanvasTexture(canvas);
    pictures[level].colorSpace = T.SRGBColorSpace;
  }

  return pictures[level];
}

/** Splinters between cracks that run out from one place; the more damage, the more are gone. */
function drawLens(context, level) {
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PIXELS, PIXELS);
  if (!level) {
    return;
  }

  const random = dice(7 + level);
  const middle = [PIXELS * 0.56, PIXELS * 0.45];
  const rays = Array.from({ length: 11 }, (_, i) => {
    const angle = ((i + random() * 0.8) / 11) * Math.PI * 2;
    return [0.22 + random() * 0.12, 0.42 + random() * 0.1, 1.2].map((out) => [
      middle[0] + Math.cos(angle + (random() - 0.5) * 0.2) * out * PIXELS,
      middle[1] + Math.sin(angle + (random() - 0.5) * 0.2) * out * PIXELS,
    ]);
  });
  const gone = [0, 0, 0.45, 1][level];
  context.strokeStyle = '#4a4640';
  context.lineWidth = 3.5;
  context.fillStyle = IN_THE_LAMP;
  rays.forEach((ray, i) => {
    const next = rays[(i + 1) % rays.length];
    const isGone = random() < gone;
    const far = level === BROKEN && random() < 0.7 ? 2 : 1;
    context.beginPath();
    context.moveTo(...middle);
    ray.slice(0, isGone ? far : 1).forEach((point) => context.lineTo(...point));
    context.lineTo(...next[isGone ? far - 1 : 0]);
    context.closePath();
    if (isGone) {
      context.fill();
    }

    context.stroke();
    context.beginPath();
    ray.forEach((point) => context.lineTo(...point));
    context.stroke();
  });
}

export { layPicture, lensPicture };
