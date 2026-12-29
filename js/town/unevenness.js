// Soft random waves for uneven ground: always the same height at the same place.

function chanceAt(column, row) {
  let bits = (column * 374761393 + row * 668265263) | 0;
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

/** From 0 to 1, with one hill or dip about every metre. Multiply x and z for smaller ones. */
export function waves(x, z) {
  const column = Math.floor(x);
  const row = Math.floor(z);
  const partX = x - column;
  const partZ = z - row;
  const easeX = partX * partX * (3 - 2 * partX);
  const easeZ = partZ * partZ * (3 - 2 * partZ);
  return (
    (chanceAt(column, row) * (1 - easeX) + chanceAt(column + 1, row) * easeX) * (1 - easeZ) +
    (chanceAt(column, row + 1) * (1 - easeX) + chanceAt(column + 1, row + 1) * easeX) * easeZ
  );
}
