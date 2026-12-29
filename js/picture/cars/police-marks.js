// What makes a parked car one of the police: a blue lamp on the roof and the word on its doors.

import { Shapes } from '../shapes.js';

const T = THREE;
const BLUE = '#1f4f9c';
const [WIDTH, HEIGHT] = [0.78, 0.17]; // metres of the word
const LETTERS_UP = 0.72; // metres above the road
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });

/** The highest point of the roof near the middle, and how far the sides stand out at the doors. */
function measure(paint) {
  const { position } = paint.attributes;
  const roof = { up: 0, z: 0 };
  let side = 0;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (y > roof.up) {
      Object.assign(roof, { up: y, z });
    }

    if (Math.abs(y - LETTERS_UP) < 0.2 && Math.abs(z) < 0.9) {
      side = Math.max(side, Math.abs(x));
    }
  }

  return { roof, side };
}

function wordMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 84;
  const context = canvas.getContext('2d');
  context.font = '700 74px "Trebuchet MS", "Noto Sans", sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#ece8da';
  context.fillText('POLIZIA', 192, 45, 372);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.5 });
}

/** "paint" is the shape of the painted body. The front of a car looks towards -z. */
function policeMarks(paint) {
  const { roof, side } = measure(paint);
  const group = new T.Group();
  const lamp = new Shapes()
    .madeOf('metal')
    .disc(0, roof.up + 0.015, 0, 0.085, 0.04, '#b9b6ab', 'y')
    .disc(0, roof.up + 0.09, 0, 0.066, 0.12, BLUE, 'y')
    .ball(0, roof.up + 0.15, 0, 0.066, BLUE, [1, 0.6, 1], 2)
    .geometry();
  const mesh = new T.Mesh(lamp, material);
  mesh.position.z = roof.z;
  mesh.castShadow = true;
  group.add(mesh);
  const look = wordMaterial();
  for (const way of [-1, 1]) {
    const word = new T.Mesh(new T.PlaneGeometry(WIDTH, HEIGHT), look);
    word.position.set(way * (side + 0.006), LETTERS_UP, 0);
    word.rotation.y = (way * Math.PI) / 2;
    group.add(word);
  }

  return group;
}

export { policeMarks };
