// Small textures that are drawn when the game starts instead of loaded: spots of light, the caps
// of the sewers, rain rings.

const T = THREE;

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'));
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** A white spot that fades out. "stops" are [how far from the middle, color]. */
const spotTexture = (size, stops) =>
  canvasTexture(size, (context) => {
    const middle = size / 2;
    const gradient = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
    for (const [distance, color] of stops) {
      gradient.addColorStop(distance, color);
    }

    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });

export { canvasTexture, spotTexture };
