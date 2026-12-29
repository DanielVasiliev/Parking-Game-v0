// The name and trade of the owner, painted by hand on both sides of the pickup's bed.

import { withSurface } from '../surfaces.js';
import { FRONT, axlesOf } from './axles.js';

const T = THREE;
const WIDTH = 1024;
const HEIGHT = 200;

function drawWords([name, trade]) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#6e2a22';
  context.font = 'italic 700 104px Georgia, "Noto Serif", serif';
  context.fillText(name, 512, 58, 940);
  context.font = '700 66px "Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif';
  context.fillText(trade, 512, 156, 900);
  wearOff(context);
  return canvas;
}

/** Takes small flakes of the paint away. */
function wearOff(context) {
  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 700; i++) {
    context.globalAlpha = 0.25 + ((i * 37) % 50) / 100;
    const x = (i * 379) % WIDTH;
    const y = (i * i * 13 + i * 71) % HEIGHT;
    context.fillRect(x, y, 1 + (i % 6), 1 + (i % 2));
  }
}

/** Null for a car without words. */
function makeLettering(spec) {
  if (!spec.look.words) {
    return null;
  }

  const map = new T.CanvasTexture(drawWords(spec.look.words));
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const material = withSurface(
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    'car',
  );
  const bothSides = new T.Group();
  for (const side of [-1, 1]) {
    const shape = new T.PlaneGeometry(1.2, 0.234).rotateY((side * Math.PI) / 2);
    const words = new T.Mesh(shape, material);
    // on the ribs of the bed, see tools/truck.py
    words.position.set(side * 0.639, 0.695, axlesOf(spec)[FRONT] + 1.7);
    bothSides.add(words);
  }

  return bothSides;
}

export { makeLettering };
