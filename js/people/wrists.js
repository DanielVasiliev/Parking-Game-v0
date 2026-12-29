// The driver's skin once more, with the hands on bones of their own, so that another hand can take
// their place for a gesture.

import { picture } from './looks.js';
import { LIMB, LIMBS } from './skeleton.js';

const T = THREE;

/** The bone of the left hand; the right one comes after it. */
const LEFT_HAND = LIMBS.length;
const TO_HAND = LEFT_HAND - LIMB.leftForearm;

const HAND_BELOW = 0.9; // metres: where the arm of the standing figure ends and the wrist begins
const WRIST_ABOVE = 0.87;
const SHADE = [0.86 * 0.95, 0.71 * 0.95, 0.6 * 0.95]; // skin is darker than in the picture

const done = new Map(); // by shape

/** The limb that a corner of the skin follows most. */
function mainLimb({ skinIndex, skinWeight }, i) {
  let limb = 0;
  let most = 0;
  for (let slot = 0; slot < 4; slot++) {
    const weight = skinWeight.getComponent(i, slot);
    if (weight > most) {
      most = weight;
      limb = skinIndex.getComponent(i, slot);
    }
  }

  return limb;
}

/** The middle of a list of points. */
function average(points) {
  const sum = points[0].map(() => 0);
  for (const point of points) {
    point.forEach((value, i) => (sum[i] += value));
  }

  return sum.map((value) => value / points.length);
}

/** The colour of the picture around the point [u, v]. */
function skinColour([u, v]) {
  const image = picture().image;
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  pen.canvas.width = 1;
  pen.canvas.height = 1;
  pen.drawImage(image, u * image.width - 6, v * image.height - 6, 12, 12, 0, 0, 1, 1);
  const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
  const colour = new T.Color().setRGB(red / 255, green / 255, blue / 255, T.SRGBColorSpace);
  colour.r *= SHADE[0];
  colour.g *= SHADE[1];
  colour.b *= SHADE[2];
  return colour;
}

/** Returns { shape, wrists, skin }: the new shape, the place of each wrist, the skin's colour. */
function withWrists(shape) {
  if (!done.has(shape)) {
    done.set(shape, cutHands(shape));
  }

  return done.get(shape);
}

function cutHands(shape) {
  const { position, skinIndex, uv } = shape.attributes;
  const limbs = new Uint8Array(skinIndex.array);
  const atWrist = [[], []]; // corners of the skin around the left and the right wrist
  const onHands = []; // places in the picture
  for (let i = 0; i < position.count; i++) {
    const limb = mainLimb(shape.attributes, i);
    const y = position.getY(i);
    const isForearm = limb === LIMB.leftForearm || limb === LIMB.rightForearm;
    if (!isForearm || y > HAND_BELOW) {
      continue;
    }

    if (y > WRIST_ABOVE) {
      atWrist[limb - LIMB.leftForearm].push([position.getX(i), y, position.getZ(i)]);
    } else {
      onHands.push([uv.getX(i), uv.getY(i)]);
    }

    if (shape.userData.cloth[i]) {
      continue; // the cuff stays on the arm
    }

    for (let slot = i * 4; slot < i * 4 + 4; slot++) {
      if (limbs[slot] === limb) {
        limbs[slot] = limb + TO_HAND;
      }
    }
  }

  const result = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) {
    result.setAttribute(name, attribute);
  }

  result.setAttribute('skinIndex', new T.BufferAttribute(limbs, 4));
  result.setIndex(shape.index);
  return { shape: result, wrists: atWrist.map(average), skin: skinColour(average(onHands)) };
}

export { LEFT_HAND, withWrists };
