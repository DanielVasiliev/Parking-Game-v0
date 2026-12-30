// The fence between the street and the training ground: a low wall, iron posts and wire, with a gate
// and the board of the club over it. Places are [to the right, up, out to the street].

import { placeAt } from '../../picture/shapes.js';
import { FRONT, groundPlaceOf } from '../../town/training-ground.js';
import { sign, write } from '../gas-station/station-parts.js';

const T = THREE;
const WALL = { height: 0.5, thick: 0.22 };
const TOP = 2.5; // metres
const POST_SPACING = 2.3;
const RUST = '#5d4a3b';
const IRON = '#4c4a45';
const CONCRETE = '#a39a88';
const CAP = '#8f8675';
const GATE_STARTS = 5; // the corner of FRONT where the gate begins
const NICHE = 8; // this corner of the old walls is only a dent, and the fence runs straight past it
const MESH_SIZE = 0.085; // metres from wire to wire

/**
 * The line of the fence, with the gate marked. "turn" is that of something that looks out to the
 * street there. Everything stands just inside the line.
 */
const pieces = FRONT.map(groundPlaceOf)
  .map((place, corner) => ({ place, corner }))
  .filter(({ corner }) => corner !== NICHE)
  .slice(0, -1)
  .map(({ corner, place }) => {
    const next = corner + 1 === NICHE ? corner + 2 : corner + 1;
    const end = groundPlaceOf(FRONT[next]);
    return {
      a: place,
      b: end,
      length: Math.hypot(end[0] - place[0], end[1] - place[1]),
      turn: Math.atan2(end[1] - place[1], place[0] - end[0]),
      isGate: corner === GATE_STARTS,
    };
  });

/** How far out the fence is at a place to the right of the middle. */
function fenceAt(right) {
  const { a, b } =
    pieces.find(({ a: [from], b: [to] }) => right <= from && right >= to) ??
    (right > 0 ? pieces[0] : pieces.at(-1));
  const part = Math.min(1, Math.max(0, (right - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * part;
}

let wire = null;

/** Wire in diamonds, white on nothing. */
function wirePicture() {
  if (!wire) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    context.strokeStyle = '#ffffff';
    context.lineWidth = 5;
    context.beginPath();
    for (const start of [-64, 0, 64]) {
      context.moveTo(start, 0);
      context.lineTo(start + 64, 64);
      context.moveTo(start + 64, 0);
      context.lineTo(start, 64);
    }

    context.stroke();
    wire = new T.CanvasTexture(canvas);
    wire.wrapS = wire.wrapT = T.RepeatWrapping;
    wire.anisotropy = 8;
  }

  return wire;
}

/** Flat pieces of wire or net: { corners: 4 places, width, height } in metres. */
function wireMesh(sheets, color, size, opacity) {
  const [places, uvs, triangles] = [[], [], []];
  for (const { corners, height, width } of sheets) {
    const first = places.length / 3;
    corners.forEach((corner) => places.push(...corner));
    const [u, v] = [width / size, height / size];
    uvs.push(0, 0, u, 0, u, v, 0, v);
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(places, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map: wirePicture(),
    color,
    depthWrite: false,
    opacity,
    roughness: 0.8,
    side: T.DoubleSide,
    transparent: true,
  });
  const mesh = new T.Mesh(shape, material);
  mesh.userData.shared = 'map';
  return mesh;
}

/** Builds it. "shapes" gets what is solid; gives back the meshes that need more than colors. */
function addFence(shapes, heightAt, isDark) {
  const sheets = [];
  for (const piece of pieces) {
    const { a, b, isGate, length, turn } = piece;
    const at = (part) => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
    const [x, out] = at(0.5);
    const foot = heightAt([x, out]);
    const inside = WALL.thick / 2;
    const [wallX, wallOut] = [x - Math.sin(turn) * inside, out - Math.cos(turn) * inside];
    if (isGate) {
      addGate(shapes, sheets, piece, heightAt);
    } else {
      const { height, thick } = WALL;
      const wide = length + thick * 0.7;
      shapes
        .madeOf('stone')
        .box(wallX, foot + height / 2 - 0.1, wallOut, wide, height + 0.2, thick, CONCRETE, turn)
        .box(wallX, foot + height + 0.02, wallOut, wide, 0.05, thick + 0.06, CAP, turn);
      sheets.push(sheetBetween(a, b, foot + height, foot + TOP, length));
    }

    const count = isGate ? 1 : Math.max(1, Math.ceil(length / POST_SPACING));
    for (let i = 0; i < count; i++) {
      const [postX, postOut] = at(i / count);
      const post = heightAt([postX, postOut]);
      const lean = Math.sin(postX * 7.3) * 0.018; // none is quite straight
      const pole = new T.CylinderGeometry(0.032, 0.036, TOP + 0.15, 8);
      shapes
        .madeOf('metal')
        .add(pole, RUST, placeAt(postX, post + TOP / 2 + 0.05, postOut - 0.09, 0, 0, lean));
    }

    // the wires that hold it at the top and halfway up
    for (const up of isGate ? [TOP] : [TOP, 1.5]) {
      const rail = new T.CylinderGeometry(up === TOP ? 0.018 : 0.006, 0.006, length, 6);
      rail.rotateZ(Math.PI / 2);
      shapes.madeOf('metal').add(rail, RUST, placeAt(x, foot + up, out - 0.09, 0, turn));
    }
  }

  addBoardPosts(shapes, heightAt);
  return [wireMesh(sheets, '#8a8378', MESH_SIZE, 0.85), clubSign(shapes, heightAt, isDark)];
}

const sheetBetween = ([x0, z0], [x1, z1], low, high, width) => ({
  corners: [
    [x0, low, z0 - 0.09],
    [x1, low, z1 - 0.09],
    [x1, high, z1 - 0.09],
    [x0, high, z0 - 0.09],
  ],
  width,
  height: high - low,
});

/** Two leaves of pipe and wire, held shut with a chain. */
function addGate(shapes, sheets, { a, b, length, turn }, heightAt) {
  const foot = heightAt(a) + 0.08;
  const high = 2.1;
  const at = (along, out = 0) => {
    const part = along / length;
    return [
      a[0] + (b[0] - a[0]) * part - Math.sin(turn) * out,
      a[1] + (b[1] - a[1]) * part - 0.09 - Math.cos(turn) * out,
    ];
  };

  shapes.madeOf('metal');
  const middle = length / 2;
  for (const [from, to] of [
    [0.09, middle - 0.03],
    [middle + 0.03, length - 0.09],
  ]) {
    for (const along of [from, to]) {
      const [x, out] = at(along);
      shapes.disc(x, foot + high / 2, out, 0.024, high, IRON, 'y', 8);
    }

    for (const up of [0.03, 0.95, high]) {
      const [x, out] = at((from + to) / 2);
      const bar = new T.CylinderGeometry(0.022, 0.022, to - from, 8).rotateZ(Math.PI / 2);
      shapes.add(bar, IRON, placeAt(x, foot + up, out, 0, turn));
    }

    sheets.push(sheetBetween(at(from), at(to), foot, foot + high, to - from));
  }

  const [x, out] = at(middle);
  for (let i = 0; i < 5; i++) {
    const link = new T.TorusGeometry(0.045, 0.009, 5, 10);
    shapes.add(link, '#77736a', placeAt(x, foot + 1.02 - i * 0.035, out + 0.03, i % 2, i * 0.9));
  }

  shapes.box(x, foot + 0.84, out + 0.05, 0.06, 0.07, 0.03, '#8c7a3e', turn);
}

/** The club has the name of the quarter, painted by hand. */
function clubSign(shapes, heightAt, isDark) {
  const gate = pieces.find(({ isGate }) => isGate);
  const [x, out] = [(gate.a[0] + gate.b[0]) / 2, (gate.a[1] + gate.b[1]) / 2 - 0.09];
  const up = heightAt([x, out]) + TOP + 0.42;
  const [width, height] = [2.5, 0.62];
  shapes.madeOf('boards').box(x, up, out, width, height, 0.04, '#cfc4a8', gate.turn);
  shapes.madeOf('metal');
  for (const side of [-1, 1]) {
    const postX = x + side * (width / 2 - 0.12) * Math.cos(gate.turn);
    const postOut = out - side * (width / 2 - 0.12) * Math.sin(gate.turn) - 0.05;
    const long = TOP + 0.6;
    shapes.disc(postX, up + 0.18 - long / 2, postOut, 0.028, long, RUST, 'y', 8);
  }

  const draw = (context, wide, high) => {
    context.fillStyle = '#d6cbb0';
    context.fillRect(0, 0, wide, high);
    context.fillStyle = '#8f3a30';
    context.fillRect(0, 0, wide, high * 0.07);
    context.fillRect(0, high * 0.93, wide, high * 0.07);
    write(context, 'U. S.  BORGATA', [wide / 2, high * 0.36], high * 0.4, '#8f3a30', wide * 0.9);
    write(context, 'CAMPO SPORTIVO', [wide / 2, high * 0.74], high * 0.25, '#3b352c', wide * 0.8);
    // weather
    for (let i = 0; i < 240; i++) {
      context.fillStyle = `rgba(${i % 3 ? '205,192,164' : '92,74,54'},.28)`;
      const [spotX, spotY] = [(i * 97.3) % wide, (i * 57.7) % high];
      context.fillRect(spotX, spotY, 3 + (i % 9), 2 + (i % 5));
    }
  };

  const board = sign([x, up, out + 0.024], [width, height], draw, { isDark, turn: gate.turn });
  board.material.roughness = 0.9;
  return board;
}

/** The sign to the station hung on the wall of a shack. Now two longer posts carry it. */
function addBoardPosts(shapes, heightAt) {
  const [right, out] = groundPlaceOf([141.271, 301.19]);
  shapes.madeOf('wood');
  for (const side of [-0.45, 0.45]) {
    const foot = heightAt([right + side, out]);
    shapes.box(right + side, foot + 1.6, out - 0.05, 0.08, 3.2, 0.07, '#6b5845');
  }
}

export { addFence, fenceAt, pieces, wireMesh };
