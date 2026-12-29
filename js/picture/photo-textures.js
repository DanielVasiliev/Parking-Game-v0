// The photos of stones, plaster and so on that cover the town: loads them from textures/.

const T = THREE;

// Each has a photo and a "relief", which says how the light falls on it. The colour stands in for
// a photo that did not arrive.
const PHOTOS = {
  cobble: [70, 66, 60],
  slab: [125, 120, 108],
  asphalt: [130, 127, 124],
  gravel: [165, 160, 150],
  roof: [140, 78, 44],
  plaster: [168, 168, 168],
  peel: [168, 168, 168],
  brick: [150, 130, 112],
};
const FLAT_RELIEF = [128, 128, 255];
const NO_DETAIL = [128, 128, 128];

/** What has been loaded: "cobble", "cobbleRelief" and so on, "detailA" and "detailB". */
const textures = {};

/** Set by the graphics option in js/game/graphics.js. */
const quality = { relief: true, shadow: 2048, sharp: 8 };

/** A texture of a single colour. */
function plainTexture([red, green, blue], isColour) {
  const texture = new T.DataTexture(new Uint8Array([red, green, blue, 255]), 1, 1);
  if (isColour) {
    texture.colorSpace = T.SRGBColorSpace;
  }

  texture.needsUpdate = true;
  return texture;
}

async function fetchTexture(address, isColour) {
  const answer = await fetch(window.fresh(address));
  if (!answer.ok) {
    throw new Error(answer.status);
  }

  const picture = await createImageBitmap(await answer.blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const texture = new T.Texture(picture);
  texture.flipY = false;
  texture.needsUpdate = true;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  if (isColour) {
    texture.colorSpace = T.SRGBColorSpace;
  }

  return texture;
}

/** Loads all of them. "onProgress" gets the part that is done, from 0 to 1. */
async function loadTextures(onProgress) {
  const files = [
    ...Object.entries(PHOTOS).flatMap(([name, colour]) => [
      { key: name, address: `textures/${name}.webp`, isColour: true, instead: colour },
      {
        key: name + 'Relief',
        address: `textures/${name}-relief.jpg`,
        isColour: false,
        instead: FLAT_RELIEF,
      },
    ]),
    { key: 'detailA', address: 'textures/detail-a.jpg', isColour: false, instead: NO_DETAIL },
    { key: 'detailB', address: 'textures/detail-b.jpg', isColour: false, instead: NO_DETAIL },
  ];
  let done = 0;
  await Promise.all(
    files.map(async ({ key, address, isColour, instead }) => {
      try {
        textures[key] = await fetchTexture(address, isColour);
      } catch (error) {
        console.warn('Texture missing:', address, error);
        textures[key] = plainTexture(instead, isColour);
      }

      onProgress?.(++done / files.length);
    }),
  );
}

/** Makes them as sharp at a slant as the graphics option asks for. */
function sharpenTextures() {
  for (const texture of Object.values(textures)) {
    if (texture.anisotropy !== quality.sharp) {
      texture.anisotropy = quality.sharp;
      texture.needsUpdate = true;
    }
  }
}

export { loadTextures, plainTexture, quality, sharpenTextures, textures };
