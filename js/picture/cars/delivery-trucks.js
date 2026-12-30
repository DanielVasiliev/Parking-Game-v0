// Draws the delivery trucks that stand beside shops in this drive, see js/town/deliveries.js.

import { TRUCKS } from '../../town/deliveries.js';
import { contactShadow } from '../contact-shadows.js';
import { shaderValues } from '../shader-values.js';
import { withSurface } from '../surfaces.js';
import { platesMesh } from './number-plates.js';
import { buildTruck } from './truck-kinds.js';

const T = THREE;
const VIEW = 150; // metres
const AXLE = 1.35; // metres from the middle to an axle, roughly
const WHEEL_INSET = 0.12; // metres from the side to the middle of a wheel
const PLATE = { width: 0.32, height: 0.1, lean: 0, lines: 1 };

// What is painted on them: the lines, the colour, and the size of the picture they are drawn on.
const WORDS = {
  bread: { lines: ['Panificio Morelli'], ink: '#6e2a22', size: [768, 128] },
  produce: { lines: ['ORTOFRUTTA', 'F.lli Sabatini'], ink: '#e9dfc2', size: [384, 192] },
  meat: { lines: ['CARNI E PESCE', 'trasporti Ruggeri · Roma'], ink: '#8e2b24', size: [1024, 288] },
  wine: { lines: ['VINI DEI CASTELLI'], ink: '#ecdfb9', size: [1024, 128] },
  canvas: { lines: ['TRASPORTI', 'A. Colasanti'], ink: '#e9dfc2', size: [384, 192] },
};
const SANS = '"Gill Sans", "Trebuchet MS", "Liberation Sans", Arial, sans-serif';
const SCRIPT = 'Georgia, "Noto Serif", serif';

const kits = {}; // by kind and colour: building one takes a moment
// These stay too: with new ones, the graphics card would have to prepare them again for each drive.
const wordMaterials = {}; // by kind
const materialsFor = {}; // by whether snow lies on them

function drawWords(type) {
  const { ink, lines, size } = WORDS[type];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  const context = canvas.getContext('2d');
  const [width, height] = size;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = ink;
  const rows =
    lines.length === 1
      ? [[0.5, 0.74]]
      : [
          [0.32, 0.5],
          [0.78, 0.3],
        ]; // [middle, height]
  lines.forEach((line, i) => {
    const [middle, part] = rows[i];
    const isScript = line !== line.toUpperCase();
    const letters = isScript
      ? `italic 700 ${part * height}px ${SCRIPT}`
      : `700 ${part * height}px ${SANS}`;
    context.font = letters;
    context.fillText(line, width / 2, middle * height, width * 0.96);
  });
  // small flakes of the paint are gone
  context.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    context.globalAlpha = 0.2 + ((i * 37) % 50) / 100;
    context.fillRect((i * 379) % width, (i * i * 13 + i * 71) % height, 1 + (i % 5), 1 + (i % 2));
  }

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function wordsShape(type, { up, wide, x, z }) {
  const [width, height] = WORDS[type].size;
  const high = (wide * height) / width;
  const positions = [];
  for (const side of [-1, 1]) {
    const at = (along, level) => [
      side * (x + 0.004),
      up + (level * high) / 2,
      z - (side * along * wide) / 2,
    ];
    const corners = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
    positions.push(...[0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]));
  }

  const uvs = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute([...uvs, ...uvs], 2));
  shape.computeVertexNormals();
  return shape;
}

/** All shapes of one kind in one colour. Call it early: the first time takes a moment. */
function kitFor(type, paint) {
  const key = type + paint;
  if (!kits[key]) {
    const spec = TRUCKS[type];
    const kit = buildTruck(type, spec, paint);
    kits[key] = {
      ...kit,
      letters: wordsShape(type, kit.words),
      shadow: contactShadow(spec.width * 1.4, spec.length * 1.12),
    };
  }

  return kits[key];
}

function makeMaterials(isSnowy) {
  const standard = (options) => new T.MeshStandardMaterial({ vertexColors: true, ...options });
  return {
    metal: withSurface(standard({ roughness: 0.52, metalness: 0.1 }), 'car', { dust: true }),
    trim: withSurface(standard({ roughness: 0.62, metalness: 0.08, side: T.DoubleSide }), 'plain', {
      snow: isSnowy,
    }),
    glass: new T.MeshStandardMaterial({
      color: '#263032',
      roughness: 0.12,
      metalness: 0.35,
      side: T.DoubleSide,
    }),
  };
}

/** The materials of all trucks: { metal, trim, glass }. */
function truckMaterials() {
  const isSnowy = shaderValues.uSnowy.value > 0;
  return (materialsFor[isSnowy] ??= makeMaterials(isSnowy));
}

function wordsMaterial(type) {
  wordMaterials[type] ??= new T.MeshStandardMaterial({
    map: drawWords(type),
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  return wordMaterials[type];
}

class DeliveryTrucks {
  constructor(city) {
    this.city = city;
    this.group = new T.Group();
    this.materials = truckMaterials();
    this.plates = []; // the only shapes that are not shared
    this.trucks = city.deliveries.map((obstacle, i) => ({
      obstacle,
      root: this.build(obstacle, i),
    }));
    for (const { root } of this.trucks) {
      this.group.add(root);
    }

    this.follow(true);
  }

  build({ parked: { paint, type } }, number) {
    const kit = kitFor(type, paint);
    const { length } = TRUCKS[type];
    const root = new T.Group();
    const add = (shape, material, hasShadow) => {
      const mesh = new T.Mesh(shape, material);
      mesh.castShadow = hasShadow;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };

    add(kit.metal, this.materials.metal, true);
    add(kit.trim, this.materials.trim, true);
    add(kit.glass, this.materials.glass, false);
    add(kit.letters, wordsMaterial(type), false);
    add(kit.shadow.geo, kit.shadow.mat, false);
    const { front, frontUp = 0.45, low } = kit.plates;
    const plates = [
      { ...PLATE, y: low, z: length + 0.006, facing: 1 },
      { ...PLATE, height: 0.08, y: frontUp, z: front - 0.006, facing: -1 },
    ];
    const plate = platesMesh(plates, -length / 2, 3 + number * 5);
    this.plates.push(plate);
    root.add(plate);
    return root;
  }

  /** Moves the trucks that something has pushed, or all of them. */
  follow(isAll) {
    for (const { obstacle, root } of this.trucks) {
      if (!isAll && !obstacle.moved && !obstacle.body.awake) {
        continue;
      }

      obstacle.moved = false;
      if (obstacle.pose) {
        root.position.set(...obstacle.pose.p);
        root.quaternion.set(...obstacle.pose.q);
      } else {
        this.placeOnRoad(root, obstacle);
      }
    }
  }

  /** With all four wheels on the ground: two of them may be up on the sidewalk. */
  placeOnRoad(root, { a: heading, hx, x, z }) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const across = hx - WHEEL_INSET;
    const heightAt = (right, ahead) =>
      this.city.ground(
        x + cos * across * right + sin * AXLE * ahead,
        z + sin * across * right - cos * AXLE * ahead,
      );
    const [frontLeft, frontRight] = [heightAt(-1, 1), heightAt(1, 1)];
    const [backLeft, backRight] = [heightAt(-1, -1), heightAt(1, -1)];
    const climb = (frontLeft + frontRight - backLeft - backRight) / (4 * AXLE);
    const lean = (frontRight + backRight - frontLeft - backLeft) / (4 * across);
    const height = (frontLeft + frontRight + backLeft + backRight) / 4;
    root.position.set(x, height, z);
    root.rotation.set(Math.atan(climb), -heading, Math.atan(lean), 'YXZ');
  }

  /** "sees" tells whether a place is in view of the "eye". */
  show(sees, eye) {
    for (const { root } of this.trucks) {
      const { x, z } = root.position;
      root.visible = Math.hypot(x - eye.x, z - eye.z) < VIEW && sees(x, z);
    }
  }

  dispose() {
    for (const { geometry } of this.plates) {
      geometry.dispose();
    }
  }
}

export { DeliveryTrucks, kitFor, truckMaterials };
