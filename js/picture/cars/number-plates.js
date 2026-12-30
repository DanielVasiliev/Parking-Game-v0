// Number plates: black with pale digits, as in Rome in the 1960s.

import { withSurface } from '../surfaces.js';
import { FRONT, axlesOf } from './axles.js';
import { modelParts } from './car-files.js';

const T = THREE;

// Where they sit on each model: the middle, measured from the front axle, the size, how far they
// lean back, whether they face the front (-1) or the rear (1), and in how many lines they are
// written.
const PLATES = {
  truck: [{ y: 0.455, z: 2.445, width: 0.3, height: 0.085, lean: 0, facing: 1, lines: 1 }],
  saloon: [
    { y: 0.63, z: 3.321, width: 0.32, height: 0.1, lean: 0, facing: 1, lines: 1 },
    { y: 0.4, z: -0.88, width: 0.29, height: 0.075, lean: 0, facing: -1, lines: 1 },
  ],
  fiat500: [{ y: 0.526, z: 2.337, width: 0.235, height: 0.165, lean: 0.42, facing: 1, lines: 2 }],
};

// All numbers are written on one picture: one row for each, in one line on the left and in two
// lines on the right.
const NUMBERS = 16;
const ROW = 64;
const WIDTH = 512;
const FONT = '"Helvetica Neue", Arial, sans-serif';
const PART_OF_PICTURE = { 1: [0.03, 0.595], 2: [0.7, 0.925] };
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
let material = null;

function plateMaterial() {
  if (!material) {
    const map = new T.CanvasTexture(drawNumbers());
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    material = withSurface(new T.MeshStandardMaterial({ map, roughness: 0.55 }));
  }

  return material;
}

function drawNumbers() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = NUMBERS * ROW;
  const context = canvas.getContext('2d');
  context.fillStyle = '#121211';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#dcd8c8';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (let i = 0; i < NUMBERS; i++) {
    const number = String(214037 + ((i * 48611) % 700000)).padStart(6, '0');
    const first = number.slice(0, 2);
    const rest = number.slice(2);
    const y = i * ROW + 34;
    context.font = `700 50px ${FONT}`;
    context.fillText(`${first} ${rest}`, 160, y, 280);
    context.font = `700 31px ${FONT}`;
    context.fillText(first, 416, y - 17);
    context.fillText(rest, 416, y + 14, 92);
  }

  return canvas;
}

/** The plates of a car in one mesh, or null for a body that has no place for them. */
function numberPlates(spec, number) {
  const plates = modelParts(spec.look.model) && PLATES[spec.look.model];
  return plates ? platesMesh(plates, axlesOf(spec)[FRONT], number) : null;
}

/** "plates" as in PLATES, with their z measured from "start". */
function platesMesh(plates, start, number) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const triangles = [];
  const row = 1 - ((number % NUMBERS) + 1) / NUMBERS;
  for (const { facing, height, lean, lines, width, y, z } of plates) {
    const first = positions.length / 3;
    const sin = Math.sin(lean);
    const cos = Math.cos(lean);
    const middle = start + z;
    const [left, right] = PART_OF_PICTURE[lines];
    for (const [across, up] of CORNERS) {
      positions.push(
        (across * facing * width) / 2,
        y + ((up * height) / 2) * cos,
        middle - ((up * height) / 2) * sin * facing,
      );
      normals.push(0, sin, cos * facing);
      uvs.push(across < 0 ? left : right, row + (1 / NUMBERS) * (up < 0 ? 0.03 : 0.97));
    }

    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  shape.setIndex(triangles);
  const mesh = new T.Mesh(shape, plateMaterial());
  mesh.userData.shared = true;
  return mesh;
}

export { numberPlates, platesMesh };
