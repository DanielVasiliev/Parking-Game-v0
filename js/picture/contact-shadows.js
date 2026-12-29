// Soft dark patches on the ground where something touches it: under cars, people, feet and wheels.

const T = THREE;

let picture = null;

function patchPicture() {
  if (!picture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const fade = context.createRadialGradient(32, 32, 6, 32, 32, 32);
    fade.addColorStop(0, '#080604f4');
    fade.addColorStop(0.5, '#080604c0');
    fade.addColorStop(1, '#0a070500');
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
    picture = new T.CanvasTexture(canvas);
  }

  return picture;
}

/** One patch as a shape and a material: { geo, mat }. y is its height above the ground. */
function contactShadow(width, length, y = 0.045, strength = 1) {
  return {
    geo: new T.PlaneGeometry(width, length).rotateX(-Math.PI / 2).translate(0, y, 0),
    mat: new T.MeshBasicMaterial({
      map: patchPicture(),
      transparent: true,
      opacity: strength,
      depthWrite: false,
    }),
  };
}

/**
 * Many small patches in one mesh. Each is [x, y, z, width, length, turn], where y can also be the
 * heights of the four corners.
 */
function contactShadows(patches, strength = 0.8) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const triangles = [];
  for (const [x, y, z, width, length, turn = 0] of patches) {
    const first = positions.length / 3;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([i, j], corner) => {
      const right = (i * width) / 2;
      const back = (j * length) / 2;
      positions.push(
        x + right * cos - back * sin,
        Array.isArray(y) ? y[corner] : y,
        z + right * sin + back * cos,
      );
      uvs.push((i + 1) / 2, (j + 1) / 2);
      normals.push(0, 1, 0);
    });
    triangles.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }

  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  shape.setIndex(triangles);
  const material = new T.MeshBasicMaterial({
    map: patchPicture(),
    transparent: true,
    opacity: strength,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new T.Mesh(shape, material);
  mesh.userData.shared = 'map';
  return mesh;
}

export { contactShadow, contactShadows };
