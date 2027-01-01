// Tools for laying tram tracks: round bends, and where the wire over them is held.

const FINE = 0.5; // metres between two points in a bend
const WIRE_OFF = 0.33; // metres that the wire may hang beside the middle of the track
const LONGEST_SPAN = 14; // metres of wire

/** The points of a bend at a corner [x, z, radius] on the way from one place to another. */
function roundCorner(from, [x, z, radius], to) {
  const into = Math.atan2(x - from[0], from[1] - z);
  const out = Math.atan2(to[0] - x, z - to[1]);
  const turn = Math.atan2(Math.sin(out - into), Math.cos(out - into));
  const side = Math.sign(turn);
  const cut = radius * Math.tan(Math.abs(turn) / 2); // from where the bend begins to the corner
  const middleX = x - Math.sin(into) * cut + Math.cos(into) * radius * side;
  const middleZ = z + Math.cos(into) * cut + Math.sin(into) * radius * side;
  const pieces = Math.ceil((radius * Math.abs(turn)) / FINE);
  return Array.from({ length: pieces + 1 }, (_, k) => {
    const heading = into + (turn * k) / pieces;
    return [
      middleX - Math.cos(heading) * radius * side,
      middleZ - Math.sin(heading) * radius * side,
    ];
  });
}

/**
 * Where the wire is held: close together in the bends, so that it stays over the track. "fixed" are
 * places along the track where it is held in any case.
 */
function hangersAlong(track, fixed = []) {
  const isStraightEnough = (from, to) => {
    const [x1, z1] = track.at(from);
    const [x2, z2] = track.at(to);
    const length = Math.hypot(x2 - x1, z2 - z1);
    const [x, z] = track.at((from + to) / 2);
    return Math.abs((x2 - x1) * (z - z1) - (z2 - z1) * (x - x1)) / length < WIRE_OFF;
  };

  const hangers = [];
  let s = 0;
  while (s < track.len - 2) {
    hangers.push({ s });
    const from = s;
    do {
      s += 0.5;
    } while (
      s + 0.5 - from < LONGEST_SPAN &&
      !fixed.includes(s) &&
      isStraightEnough(from, s + 0.5)
    );
  }

  return hangers;
}

export { hangersAlong, roundCorner };
