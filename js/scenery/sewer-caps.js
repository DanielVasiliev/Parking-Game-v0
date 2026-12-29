// The iron caps of the sewers. They follow the slope of the street.

import { canvasTexture } from './drawn-textures.js';
import { slopeNormal } from './paving.js';
import { Skin } from './skin.js';

const T = THREE;
const CAP_HEIGHT = 0.03; // metres above the ground
const CAP_RADIUS = 0.42;

function drawCap(context, isSnowy) {
  context.translate(128, 128);
  const drawDisc = (radius, color) => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(0, 0, radius, 0, 7);
    context.fill();
  };

  drawDisc(126, isSnowy ? '#c3c7ca' : '#a59a86');
  drawDisc(108, '#12100e');
  drawDisc(104, '#6b6660');
  drawDisc(94, '#2b2825');
  drawDisc(91, '#5b5650');
  drawStuds(context);
  drawDisc(27, '#26231f');
  drawDisc(24, '#77716a');
  context.fillStyle = '#1b1917';
  for (const x of [-60, 60]) {
    context.fillRect(x - 9, -4, 18, 8); // where it is lifted
  }

  if (isSnowy) {
    context.fillStyle = '#f2f5f755';
    context.beginPath();
    context.arc(10, 8, 100, 0, 7);
    context.fill();
  }
}

function drawStuds(context) {
  context.save();
  context.beginPath();
  context.arc(0, 0, 88, 0, 7);
  context.clip();
  for (let y = -96; y < 96; y += 16) {
    const shift = ((y / 16) & 1) * 8;
    for (let x = -96; x < 96; x += 16) {
      context.fillStyle = '#26231f';
      context.fillRect(x + shift, y, 14, 14);
      context.fillStyle = '#8b847a';
      context.fillRect(x + shift + 1, y + 1, 11, 10);
    }
  }

  context.restore();
}

function addCap(skin, city, middleX, middleZ) {
  const CELLS = 4;
  for (let i = 0; i < CELLS; i++) {
    for (let k = 0; k < CELLS; k++) {
      const first = skin.count;
      for (const [column, row] of [
        [i, k],
        [i, k + 1],
        [i + 1, k + 1],
        [i + 1, k],
      ]) {
        const x = middleX + (column / 2 - 1) * CAP_RADIUS;
        const z = middleZ + (row / 2 - 1) * CAP_RADIUS;
        skin.addPoint({
          place: [x, city.smooth(x, z) + CAP_HEIGHT, z],
          normal: slopeNormal(city, x, z),
          color: [1, 1, 1],
          shade: [1, 0],
          uv: [column / CELLS, 1 - row / CELLS],
        });
      }

      skin.addQuadTriangles(first);
    }
  }
}

function sewerCaps(city, { isSnowy, isWet }) {
  const skin = new Skin();
  for (const [x, z] of city.def.drains) {
    addCap(skin, city, x, z);
  }

  const picture = canvasTexture(256, (context) => drawCap(context, isSnowy));
  picture.wrapS = picture.wrapT = T.ClampToEdgeWrapping;
  const mesh = skin.mesh(
    new T.MeshStandardMaterial({
      map: picture,
      transparent: true,
      roughness: isWet ? 0.25 : 0.5,
      metalness: 0.35,
      depthWrite: false,
    }),
  );
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  return mesh;
}

export { sewerCaps };
