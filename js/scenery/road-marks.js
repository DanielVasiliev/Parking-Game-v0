// What is painted on the road and the iron caps of the sewers. Both follow the slope.

import { canvasTexture } from './drawn-textures.js';
import { slopeNormal } from './paving.js';
import { Skin } from './skin.js';

const T = THREE;
const PAINT_HEIGHT = 0.02; // metres above the ground
const CAP_HEIGHT = 0.03;
const CAP_RADIUS = 0.42;

/** A town's paint: stop lines and zebra crossings. "colorOf" makes a color a little uneven. */
class RoadPaint {
  constructor(city, color, colorOf) {
    this.city = city;
    this.color = color;
    this.colorOf = colorOf;
    this.skin = new Skin();
  }

  addAll() {
    const { marks = [], zebras } = this.city.def;
    for (const { a, l, w, x, z } of marks) {
      this.addStripe(x, z, w, l, a);
    }

    for (const { a, hx, hz, x, z } of zebras) {
      for (let across = 0.5 - hx; across < hx; across += 1) {
        this.addStripe(x + across * Math.cos(a), z + across * Math.sin(a), 0.5, hz * 1.8, a);
      }
    }
  }

  addStripe(middleX, middleZ, width, length, heading) {
    const { city } = this;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const color = this.colorOf(this.color);
    const normal = slopeNormal(city, middleX, middleZ);
    const pieces = Math.max(1, Math.ceil(length));
    const pointAt = (right, forward) => {
      const x = middleX + right * cos + forward * sin;
      const z = middleZ + right * sin - forward * cos;
      return [x, city.smooth(x, z) + PAINT_HEIGHT, z];
    };

    for (let i = 0; i < pieces; i++) {
      const from = -length / 2 + (length * i) / pieces;
      const to = from + length / pieces;
      this.skin.quad(
        pointAt(-width / 2, from),
        pointAt(width / 2, from),
        pointAt(width / 2, to),
        pointAt(-width / 2, to),
        normal,
        color,
      );
    }
  }

  mesh(isWet) {
    const paint = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: isWet ? 0.35 : 0.85,
      side: T.DoubleSide,
    });
    const mesh = this.skin.mesh(paint);
    mesh.castShadow = false;
    return mesh;
  }
}

// ---------- the caps of the sewers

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

export { RoadPaint, sewerCaps };
