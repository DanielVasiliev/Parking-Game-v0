// The glow in the air around the lamps of a car.

const T = THREE;

// "full": how brightly the lamp burns when its glow is as strong as it gets. "facing": -1 forwards,
// 1 backwards.
const LAMP_GLOW = {
  head: { color: '#ffdf9c', size: 0.62, strength: 0.5, full: 2.2, facing: -1 },
  tail: { color: '#ff2a12', size: 0.42, strength: 0.5, full: 1.1, facing: 1 },
};
const pictures = {};

/** A round picture that fades out from the middle, in a tone such as '255,255,255'. */
function glowPicture(tone) {
  if (!pictures[tone]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, `rgba(${tone},1)`);
    fade.addColorStop(0.25, `rgba(${tone},.36)`);
    fade.addColorStop(1, `rgba(${tone},0)`);
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
    pictures[tone] = new T.CanvasTexture(canvas);
    pictures[tone].colorSpace = T.SRGBColorSpace;
  }

  return pictures[tone];
}

const glowMaterial = (tone, options) =>
  new T.SpriteMaterial({
    map: glowPicture(tone),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0,
    ...options,
  });

/** The points of a shape for which a test is true, as [x, y, z]. */
function pointsWhere(shape, test) {
  const { position } = shape.attributes;
  const points = [];
  for (let i = 0; i < position.count; i++) {
    const point = [position.getX(i), position.getY(i), position.getZ(i)];
    if (test(point)) {
      points.push(point);
    }
  }

  return points;
}

const middleOf = (points, axis) =>
  points.reduce((total, point) => total + point[axis], 0) / points.length;

/**
 * Puts a glow in front of each lamp of a pair. The function it returns makes the glow as strong as
 * the lamps burn, or switches it off. "lamps" has a { material } for each, from left to right.
 */
function addLampGlow(parent, shape, kind) {
  if (!shape) {
    return () => {};
  }

  const { color, facing, full, size, strength } = LAMP_GLOW[kind];
  const sprites = [];
  shape.computeBoundingBox();
  const { max, min } = shape.boundingBox;
  const isSingle = max.x - min.x < 0.4; // one lamp in the middle
  for (const side of isSingle ? [0] : [-1, 1]) {
    const points = pointsWhere(shape, ([x]) => isSingle || x * side > 0);
    if (!points.length) {
      continue;
    }

    const end = points.reduce((far, point) => Math.max(far, point[2] * facing), -Infinity);
    const sprite = new T.Sprite(glowMaterial('255,255,255', { color }));
    sprite.position.set(middleOf(points, 0), middleOf(points, 1), facing * (end + 0.05));
    sprite.scale.setScalar(size);
    parent.add(sprite);
    sprites.push(sprite);
  }

  return (isOff, lamps) => {
    sprites.forEach((sprite, i) => {
      const brightness = isOff ? 0 : lamps[i % lamps.length].material.emissiveIntensity;
      sprite.material.opacity = Math.min(1, brightness / full) * strength;
      sprite.visible = sprite.material.opacity > 0.01;
    });
  };
}

export { addLampGlow, glowMaterial, middleOf, pointsWhere };
