// A short mark for the streets a scenario leads through. It is saved with each shared replay. When
// the way or a house beside it is moved the mark changes, and older replays are no longer offered,
// because the car would drive through walls in them.

const BESIDE = 30; // metres

/** Metres from a point to the nearest place on the way. */
function distanceToPath([x, z], path) {
  let nearest = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [fromX, fromZ] = path[i - 1];
    const dx = path[i][0] - fromX;
    const dz = path[i][1] - fromZ;
    const along = ((x - fromX) * dx + (z - fromZ) * dz) / (dx * dx + dz * dz || 1);
    const part = Math.min(1, Math.max(0, along));
    nearest = Math.min(nearest, Math.hypot(x - fromX - dx * part, z - fromZ - dz * part));
  }

  return nearest;
}

function hash(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }

  return (value >>> 0).toString(16).padStart(8, '0');
}

/** Eight letters and digits. Only corners of houses close to the way count. */
function routeMark({ start, bay, path, city }) {
  const corners = city.blocks.flat().filter((corner) => distanceToPath(corner, path) < BESIDE);
  // Whole centimetres, so that every browser gets the same.
  return hash(
    JSON.stringify([start, bay, path, corners], (_, value) =>
      typeof value === 'number' ? Math.round(value * 100) : value,
    ),
  );
}

export { routeMark };
