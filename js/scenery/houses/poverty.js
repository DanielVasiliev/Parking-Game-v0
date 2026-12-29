// What poverty leaves on a wall: cement slapped over the holes, boards for a window, a sheet nailed
// on, wires strung as needed.

import { made, plain } from '../colors.js';
import { ROOF_SHEETS } from './house.js';

const WIRE = plain('#2b2824');
const PATCH_CORNERS = 11;
const WIRE_PIECES = 5;

function addSignsOfPoverty(house) {
  if (house.style.poor <= 0.1) {
    return;
  }

  house.chances.startPart(500);
  for (let i = 0; i < 3; i++) {
    addCementPatch(house);
  }

  if (!house.isHut) {
    boardUpWindows(house);
  }

  addNailedSheet(house);
  addWires(house);
}

/** Is there nothing but wall here? */
const isBareWall = ({ left, openings, right }, [from, to], [bottom, top]) =>
  from > left + 0.05 &&
  to < right - 0.05 &&
  !openings.some(
    (hole) =>
      from < hole.right + 0.14 &&
      to > hole.left - 0.14 &&
      bottom < hole.top + 0.12 &&
      top > hole.bottom - 0.12,
  );

function addCementPatch(house) {
  const { chances, coat, front, left, style, top, width } = house;
  const halfWidth = 0.3 + chances.random() * 0.55;
  const halfHeight = 0.22 + chances.random() * 0.4;
  const along = left + chances.random() * width;
  const up = 0.7 + chances.random() * (top - 0.6 - 1.2);
  const color = chances.pick(['#8f897c', '#9d9484', '#857f74']);
  const ragged = chances.random() * 9;
  const across = [along - halfWidth, along + halfWidth];
  if (
    chances.random() > style.poor * 0.75 ||
    coat ||
    !isBareWall(house, across, [up - halfHeight, up + halfHeight])
  ) {
    return;
  }

  const outline = Array.from({ length: PATCH_CORNERS }, (_, i) => {
    const angle = (i / PATCH_CORNERS) * 6.283;
    const size = 0.72 + 0.28 * Math.sin(i * 2.3 + ragged) * Math.cos(i * 1.1 + ragged);
    return front.at(
      along + Math.cos(angle) * halfWidth * size,
      up + Math.sin(angle) * halfHeight * size,
      0.006,
    );
  });
  front.skins.trim.fan(
    front.isMirrored ? outline.reverse() : outline,
    front.dir(0, 0, 1),
    chances.made('stone', color, 0.06),
    outline.map(() => [0, 0]),
  );
}

function boardUpWindows({ chances, front, openings, style }) {
  for (const { bottom, isShop, left, right, top } of openings) {
    const isWindow = !isShop && bottom > 1 && right - left < 1.3;
    if (!isWindow || !chances.chance(style.poor * 0.1)) {
      continue;
    }

    for (let i = 0; i < 4; i++) {
      const up = bottom + 0.12 + (i * (top - bottom - 0.3)) / 3;
      const across = [left - 0.1 - chances.random() * 0.08, right + 0.06 + chances.random() * 0.1];
      const color = chances.made('boards', chances.pick(['#8a7658', '#75634a', '#9a8768']), 0.06);
      front.box('trim', across, [up, up + 0.15], [0.07, 0.095], color);
    }
  }
}

function addNailedSheet(house) {
  const { chances, front, groundFloor, left, seed, style, width } = house;
  if (!chances.chance(style.poor * 0.4)) {
    return;
  }

  const from = left + chances.random() * (width - 1);
  const bottom = 0.1 + chances.random() * Math.max(0.3, groundFloor - 1.7);
  const across = [from, from + 0.8 + chances.random() * 0.5];
  const up = [bottom, bottom + 0.95];
  if (isBareWall(house, across, up)) {
    front.clad(across, up, 0.02, made('ribs', chances.pick(ROOF_SHEETS)), 0.5, seed);
  }
}

function addWires({ chances, front, groundFloor, left, right, style, top, width }) {
  const count = Math.round(style.poor * (1 + chances.random() * 2.4));
  for (let i = 0; i < count; i++) {
    const from = left + chances.random() * width * 0.3;
    const to = right - chances.random() * width * 0.3;
    const room = Math.max(0.3, Math.min(1.1, top - groundFloor));
    const start = groundFloor - 0.5 + chances.random() * room;
    const end = start + (chances.random() - 0.5) * 0.7;
    const sag = 0.1 + chances.random() * 0.3;
    const place = (piece) => {
      const part = piece / WIRE_PIECES;
      return [
        from + (to - from) * part,
        start + (end - start) * part - sag * 4 * part * (1 - part),
        0.05 + 0.04 * i,
      ];
    };

    for (let piece = 0; piece < WIRE_PIECES; piece++) {
      front.tube(place(piece), place(piece + 1), 0.008, WIRE, 4);
    }
  }
}

export { addSignsOfPoverty };
