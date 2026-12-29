// The dark lines that sliding tyres leave on the road. When there are too many, the oldest go.

import { scene } from './graphics.js';
import { game } from './state.js';

const PIECES = 700;
const NUMBERS_PER_PIECE = 12; // four corners, x y z each
const SLIDING = 1.7; // metres per second between rubber and road

const corners = new Float32Array(PIECES * NUMBERS_PER_PIECE);
const geometry = new THREE.BufferGeometry();
let nextPiece = 0;
let lastEdges = []; // for each wheel where its line stopped, or null when it wasn't sliding

function makeMesh() {
  const index = [];
  for (let piece = 0; piece < PIECES; piece++) {
    const first = piece * 4;
    index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({
    color: '#15120f',
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

function clearSkidMarks() {
  corners.fill(0);
  geometry.attributes.position.needsUpdate = true;
  lastEdges = [];
}

function drawSkidMarks() {
  const { car, city } = game;
  const halfWidth = car.spec.width * 0.045;
  const right = Math.cos(car.heading) * halfWidth;
  const forward = Math.sin(car.heading) * halfWidth;
  car.wheels.forEach((wheel, i) => {
    const isSliding = wheel.ground && wheel.slip > SLIDING && wheel.load > 200;
    const { placeX: x, placeZ: z } = wheel;
    const y = city.smooth(x, z) + 0.04;
    const edge = [x - right, y, z - forward, x + right, y, z + forward];
    if (isSliding && lastEdges[i]) {
      corners.set([...lastEdges[i], ...edge], nextPiece * NUMBERS_PER_PIECE);
      nextPiece = (nextPiece + 1) % PIECES;
      geometry.attributes.position.needsUpdate = true;
    }

    lastEdges[i] = isSliding ? edge : null;
  });
}

scene.add(makeMesh());

export { clearSkidMarks, drawSkidMarks };
