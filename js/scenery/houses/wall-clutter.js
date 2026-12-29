// What collects on and at the foot of a wall: electric cables, posters and weeds.

import { made, plain } from '../colors.js';

const CABLE = plain('#2f2b26');
const FITTING = made('stone', '#d8d2c4');

/** Along the wall under the first floor, with a fitting every now and then. */
function addCables(house) {
  const { chances, front, groundFloor, left, right, style } = house;
  if (!chances.chance(0.6 - 0.6 * style.rich)) {
    return;
  }

  const up = groundFloor - 0.2;
  let from = left;
  while (from < right - 0.01) {
    const to = Math.min(right, from + 1.3 + chances.random() * 1.4);
    const lowest = [(from + to) / 2, up - (0.02 + chances.random() * 0.05), 0.025];
    front.tube([from, up, 0.025], lowest, 0.009, CABLE, 4);
    front.tube(lowest, [to, up, 0.025], 0.009, CABLE, 4);
    front.box('trim', [to - 0.025, to + 0.025], [up - 0.03, up + 0.03], [0, 0.04], FITTING);
    from = to;
  }

  if (chances.chance(0.5)) {
    addMeterBox(house, up);
  }
}

/** For the electric meter, with a cable down to it. */
function addMeterBox(house, cableHeight) {
  const { chances, front, left, own, width } = house;
  const along = left + width * 0.93;
  if (own.some((thing) => thing.b > along - 0.2)) {
    return;
  }

  const street = house.streetAt(along);
  const up = [street + 1.35, street + 1.75];
  front.tube([along, cableHeight, 0.02], [along, street + 1.75, 0.02], 0.009, CABLE, 4);
  const color = chances.made('metal', '#8a867a', 0.08);
  front.box('trim', [along - 0.11, along + 0.11], up, [0, 0.1], color);
}

/** Three of them, pasted over each other. */
function addPosters(house) {
  const { chances, front, left, openings, style, width } = house;
  const middle = left + width * (0.15 + chances.random() * 0.7);
  const street = house.streetAt(middle);
  const isFree = !openings.some(
    (hole) =>
      middle + 0.35 > hole.left - 0.2 && middle - 0.35 < hole.right + 0.2 && hole.bottom < 2.4,
  );
  if (!isFree || !chances.chance(0.6 - 0.6 * style.rich)) {
    return;
  }

  const papers = ['#c9b27c', '#a8685a', '#7f9293', '#d8cba4', '#98a078', '#cfc6b2'];
  for (let i = 0; i < 3; i++) {
    const along = middle + (chances.random() - 0.5) * 0.34;
    const bottom = street + 1.3 + chances.random() * 0.25;
    const half = 0.17 + chances.random() * 0.07;
    const color = chances.made('paper', chances.pick(papers), 0.06);
    const up = [bottom, bottom + half * 2.7];
    front.panel('trim', [along - half, along + half], up, 0.006 + i * 0.003, color, [0, 0, 1, 1]);
  }
}

function addWeeds(house) {
  const { chances, left, openings, right, style } = house;
  const share = 0.55 - 0.5 * style.rich + 0.3 * style.poor;
  for (let along = left + 0.2; along < right; along += 0.5 + chances.random() * 2.6) {
    const isAtDoor = openings.some(
      (hole) => hole.bottom < 0.3 && along > hole.left - 0.25 && along < hole.right + 0.25,
    );
    if (!isAtDoor && chances.chance(share)) {
      const size = 0.06 + chances.random() * 0.08;
      const color = chances.pick(['#7c8a4e', '#66794a', '#8a9058']);
      house.addLeaf([along, house.streetAt(along) + 0.05, 0.07], size, color, 'grass', 2);
    }
  }
}

/** All of the above, in the order of the dice. */
function addWallClutter(house) {
  addCables(house);
  addPosters(house);
  addWeeds(house);
}

export { addWallClutter };
