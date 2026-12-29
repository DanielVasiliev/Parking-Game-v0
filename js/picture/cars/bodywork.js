// The skin of a car without a model, drawn from the few numbers in "look" in driving/cars.js. It is
// stretched over cross-sections, one every few centimetres from the nose to the tail.

import { between, clamp, ease } from '../../numbers.js';
import { axlesOf } from './axles.js';

const T = THREE;
const BETWEEN_SECTIONS = 0.055;
const POINTS = 10; // of one half of a cross-section, from the sill to the middle of the roof
const SIDE_WINDOW = 4; // the strip after this point is the side window
const WINDSCREEN = 5; // the strips after this one belong to the windscreen and the rear window

/** The heights and widths along a car, by z: the place along the car, minus is forwards. */
class Outline {
  constructor(spec) {
    const { look, length, radius, wheelbase, width } = spec;
    this.look = look;
    this.halfWidth = width / 2;
    this.widthOfRoof = width * 0.5 * 0.76;
    this.radius = radius;
    this.sill = radius * 0.72;
    this.axles = axlesOf(spec);
    this.start = this.axles[0] - ((length - wheelbase) / 2) * 0.98;
    this.end = this.start + length;
    this.length = length;
  }

  /** The height of the bonnet, the waist and the boot. */
  deckAt(z) {
    const { deck, hood, nose, rearWindow, square, tail, windscreen } = this.look;
    const front = clamp((z - this.start) / 0.55, 0, 1);
    const rear = clamp((this.end - z) / 0.5, 0, 1);
    const along = clamp((z - windscreen[0]) / (rearWindow[1] - windscreen[0]), 0, 1);
    const drop = square ? 0.35 : 1;
    return (
      between(hood, deck, along) -
      (hood - nose) * (1 - Math.sqrt(1 - (1 - front) ** 2)) * drop * 1.6 -
      (deck - tail) * (1 - Math.sqrt(1 - (1 - rear) ** 2)) * drop * 1.6
    );
  }

  /** How far the roof has risen: 0 over the bonnet, 1 over the seats. */
  cabinAt(z) {
    const [foot, top] = this.look.windscreen;
    const [rearTop, rearFoot] = this.look.rearWindow;
    if (z < foot || z > rearFoot) {
      return 0;
    }

    if (z < top) {
      return Math.sin((((z - foot) / (top - foot)) * Math.PI) / 2);
    }

    return z > rearTop ? Math.cos((((z - rearTop) / (rearFoot - rearTop)) * Math.PI) / 2) : 1;
  }

  /** Half the width: narrower towards both ends. */
  halfWidthAt(z) {
    const front = clamp((z - this.start) / 0.6, 0, 1);
    const rear = clamp((this.end - z) / 0.6, 0, 1);
    const round = this.look.square ? 0.13 : 0.24;
    return this.halfWidth * (1 - round * (1 - front) ** 2.2 - round * (1 - rear) ** 2.2);
  }

  /** The height of the wheel arch, 0 away from the wheels. */
  archAt(z) {
    const reach = this.radius * 1.2;
    let height = 0;
    for (const axle of this.axles) {
      if (Math.abs(z - axle) < reach) {
        height = this.radius * 0.96 + Math.sqrt(reach * reach - (z - axle) ** 2) * 0.97;
      }
    }

    return height;
  }

  /** One half of the cross-section as [distance from the middle, height]. */
  sectionAt(z, toEnd) {
    const width = this.halfWidthAt(z);
    const deck = this.deckAt(z);
    const cabin = this.cabinAt(z);
    const roof = between(deck + 0.02, this.look.roof, cabin);
    const low = this.sill + 0.1 * (1 - ease(toEnd / 0.3));
    const roofWidth = between(width * 0.8, Math.min(this.widthOfRoof, width * 0.8), cabin);
    const arch = Math.min(this.archAt(z), deck - 0.05);
    const waist = this.look.square ? 0.95 : 0.9;
    return [
      [width * 0.9, low],
      [width * 0.985, low + 0.1],
      [width, between(low, deck, 0.55)],
      [width * 0.985, deck - 0.07],
      [width * waist, deck - 0.005],
      [between(width * 0.82, roofWidth * 1.02, cabin), between(deck + 0.008, roof - 0.13, cabin)],
      [between(width * 0.66, roofWidth * 0.93, cabin), between(deck + 0.014, roof - 0.045, cabin)],
      [between(width * 0.45, roofWidth * 0.68, cabin), between(deck + 0.018, roof - 0.008, cabin)],
      [between(width * 0.2, roofWidth * 0.3, cabin), between(deck + 0.02, roof, cabin)],
      [0, between(deck + 0.021, roof + 0.004, cabin)],
    ].map(([x, y]) => {
      const isDoor = x > width * 0.8 && y < deck - 0.02;
      return [x, Math.max(y, isDoor ? arch : 0)];
    });
  }

  /** Whether the strip after a point is glass at this place. */
  isGlass(point, z, cabin) {
    const { rearWindow, windscreen } = this.look;
    const isScreen = z < windscreen[1] || z > rearWindow[0];
    if (point === SIDE_WINDOW) {
      const doorPost = between(windscreen[1], rearWindow[0], 0.62);
      return (
        !isScreen &&
        cabin > 0.9 &&
        Math.abs(z - doorPost) >= 0.045 &&
        z > windscreen[1] + 0.06 &&
        z < rearWindow[0] - 0.05
      );
    }

    const lowest = z > rearWindow[0] ? 0.42 : 0.14;
    return point > WINDSCREEN && isScreen && cabin > lowest && cabin < 0.93;
  }
}

/** { paint, glass } and the outline they were made from. */
function bodywork(spec) {
  const outline = new Outline(spec);
  const { end, length, start } = outline;
  const last = Math.round(length / BETWEEN_SECTIONS);
  const positions = [];
  const sections = []; // where each one is, and how far the roof has risen there
  for (let i = 0; i <= last; i++) {
    const z = between(start, end, i / last);
    const toEnd = (Math.min(i, last - i) / last) * length;
    for (const [x, y] of outline.sectionAt(z, toEnd)) {
      positions.push(x, y, z);
    }

    sections.push({ z, cabin: outline.cabinAt(z) });
  }

  const half = positions.length / 3; // the other half of the car is its mirror image
  for (let i = 0; i < half; i++) {
    positions.push(-positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
  }

  const paint = [];
  const glass = [];
  for (let i = 0; i < last; i++) {
    const z = (sections[i].z + sections[i + 1].z) / 2;
    const cabin = (sections[i].cabin + sections[i + 1].cabin) / 2;
    for (let point = 0; point < POINTS - 1; point++) {
      const a = i * POINTS + point;
      const b = a + 1;
      const c = a + POINTS;
      const d = c + 1;
      const triangles = outline.isGlass(point, z, cabin) ? glass : paint;
      triangles.push(a, b, c, b, d, c);
      triangles.push(a + half, c + half, b + half, b + half, c + half, d + half);
    }
  }

  closeEnd(paint, 0, half, false);
  closeEnd(paint, last, half, true);
  return { ...toShapes(positions, paint, glass), outline };
}

/** Closes the car at the nose or at the tail, from one half to the other. */
function closeEnd(triangles, section, half, isRear) {
  for (let point = 0; point < POINTS - 1; point++) {
    const a = section * POINTS + point;
    const b = a + 1;
    const c = a + half;
    const d = b + half;
    triangles.push(...(isRear ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
  }
}

/** Paint and glass share their points, so that the light runs smoothly from one to the other. */
function toShapes(positions, paint, glass) {
  const shapeOf = (triangles) => {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    shape.setIndex(triangles);
    return shape;
  };

  const whole = shapeOf(paint.concat(glass));
  whole.computeVertexNormals();
  const [paintShape, glassShape] = [paint, glass].map((triangles) =>
    shapeOf(triangles).setAttribute('normal', whole.attributes.normal),
  );
  return { paint: paintShape, glass: glassShape };
}

export { bodywork };
