// What else the ground floor has: workshop gates, windows behind bars, and the doors and windows of
// the huts.

import { shaded } from '../colors.js';
import { addHouseDoor, announceDoor } from './house-door.js';
import { addCasement, addStoneFrame } from './window-parts.js';

function addGroundFloor(house) {
  house.groundFloorPlan.openings.forEach((plan, i) => {
    if (!plan) {
      return; // a shop is there, or a passage
    }

    house.chances.startPart(200 + i);
    if (plan.kind === 'gate') {
      addGate(house, plan.c);
    } else if (house.isHut) {
      addHutOpening(house, plan);
    } else if (plan.kind === 'door') {
      addHouseDoor(house, plan);
    } else {
      addBarredWindow(house, plan.c);
    }
  });
}

/** Knocked together from planks. */
function addHutOpening(house, { c: along, kind }) {
  const { chances, front, plaster, shutterWood } = house;
  const isDoor = kind === 'door';
  const half = isDoor ? 0.48 : 0.34;
  const street = house.streetAt(along);
  const paints = ['#5d6a5e', '#6b5744', '#54616a', '#7a6248'];
  const color = chances.made('wood', chances.pick(paints), 0.06);
  const opening = house.addOpening({
    left: along - half,
    right: along + half,
    bottom: isDoor ? street - 0.35 : street + 1.05,
    top: street + (isDoor ? 1.92 : 1.68),
  });
  front.lineOpening(opening, 0.1, 'trim', shaded(plaster, 0.6));
  if (isDoor) {
    const leaf = { opensAt: along + half, hingeAt: along - half, behindWall: 0.012 };
    announceDoor(house, { along, color, half, height: 1.92, street, isPlanked: true, ...leaf });
    addHutDoor(house, opening, street, color);
  } else {
    addHutWindow(house, opening);
  }

  const { bottom, left, right, top } = opening;
  const boards = [
    [left - 0.08, left, bottom, top + 0.08],
    [right, right + 0.08, bottom, top + 0.08],
    [left, right, top, top + 0.08],
  ];
  if (!isDoor) {
    boards.push([left - 0.08, right + 0.08, bottom - 0.07, bottom]);
  }

  for (const [from, to, low, high] of boards) {
    front.box('trim', [from, to], [low, high], [0, 0.03], shaded(shutterWood, 0.9));
  }
}

function addHutDoor({ front, greyStone, iron, seed }, { left, right, top }, street, color) {
  front.clad([left, right], [street - 0.35, top], -0.06, color, 0.17, seed);
  for (const up of [0.35, 1.5]) {
    const plank = [street + up, street + up + 0.1];
    const across = [left + 0.04, right - 0.04];
    front.box('trim', across, plank, [-0.06, -0.035], shaded(color, 0.8), 'tbf');
  }

  const latch = [street + 0.9, street + 1.02];
  front.box('trim', [right - 0.14, right - 0.1], latch, [-0.06, -0.02], iron);
  const step = [street - 0.4, street + 0.04];
  front.box('trim', [left - 0.1, right + 0.1], step, [-0.1, 0.22], greyStone);
}

function addHutWindow(house, opening) {
  const { chances, town } = house;
  const isLit = chances.chance(town.isDark ? 0.45 : 0);
  addCasement(house, opening, 0.09, { curtain: chances.random(), isLit, rows: 2 });
}

/** The rolling shutter of a workshop, some with an awning. */
function addGate(house, along) {
  const { chances, front, greyStone, iron } = house;
  const half = 0.95;
  const height = 2.35;
  const street = house.streetAt(along);
  const opening = house.addOpening({
    left: along - half,
    right: along + half,
    bottom: street - 0.35,
    top: street + height,
  });
  const { bottom, left, right, top } = opening;
  front.lineOpening(opening, 0.16, 'trim', shaded(greyStone, 0.75));
  const paints = ['#55564e', '#5c5348', '#46514b', '#6a6252'];
  const color = chances.made('ribs', chances.pick(paints), 0.05);
  const ribs = [0, 0, 1, height + 0.35];
  front.panel('trim', [left, right], [bottom, top], -0.14, color, ribs);
  front.box('trim', [left, right], [top - 0.22, top], [-0.16, -0.03], shaded(color, 0.8));
  const handle = [street + 0.28, street + 0.31];
  front.box('trim', [along - 0.09, along + 0.09], handle, [-0.14, -0.1], iron);
  front.box('trim', [left - 0.1, right + 0.1], [top, top + 0.17], [0, 0.03], greyStone);
  if (chances.chance(0.5)) {
    addAwning(house, opening);
  }
}

function addAwning({ chances, front, iron }, opening) {
  const paints = ['#8a4a3e', '#bfae88', '#56695a', '#7a6a50'];
  const cloth = chances.made('cloth', chances.pick(paints), 0.04);
  const under = shaded(cloth, 0.7);
  const left = opening.left - 0.12;
  const right = opening.right + 0.12;
  const top = opening.top + 0.12;
  const edge = top - 0.42;
  const depth = 0.8;
  const [outX, , outZ] = front.dir(0, 0, 1);
  const upwards = [outX * 0.45, 0.89, outZ * 0.45];
  const downwards = upwards.map((value) => -value);
  const sheet = (places, normal, color) => {
    const corners = places.map((place) => front.at(...place));
    front.quad('trim', corners, normal, color);
  };

  sheet(
    [
      [left, top, 0.02],
      [right, top, 0.02],
      [right, edge, depth],
      [left, edge, depth],
    ],
    upwards,
    cloth,
  );
  sheet(
    [
      [left, edge, depth],
      [right, edge, depth],
      [right, top - 0.012, 0.02],
      [left, top - 0.012, 0.02],
    ],
    downwards,
    under,
  );
  for (let i = 0; i < 9; i++) {
    const from = left + ((right - left) * i) / 9;
    const to = left + ((right - left) * (i + 1)) / 9;
    const low = top - 0.6 + (i % 2) * 0.02;
    const flap = (one, other, outBelow, outAbove) => [
      [one, low, outBelow],
      [other, low, outBelow],
      [other, edge, outAbove],
      [one, edge, outAbove],
    ];
    front.sheet('trim', flap(from, to, depth + 0.005, depth), [0, 0, 1], cloth);
    front.sheet('trim', flap(to, from, depth, depth - 0.005), [0, 0, -1], under);
  }

  for (const along of [left + 0.02, right - 0.02]) {
    front.tube([along, edge, depth - 0.01], [along, top - 0.75, 0.02], 0.012, iron, 5);
  }
}

function addBarredWindow(house, along) {
  const { chances, front, iron, plaster, town } = house;
  const street = house.streetAt(along);
  const opening = house.addOpening({
    left: along - 0.38,
    right: along + 0.38,
    bottom: street + 1.25,
    top: street + 2.35,
  });
  const { bottom, left, right, top } = opening;
  front.lineOpening(opening, 0.22, 'wall', shaded(plaster, 0.86));
  const isLit = chances.chance(town.isDark ? 0.3 : 0);
  addCasement(house, opening, 0.2, { curtain: chances.random(), isLit, rows: 3 });
  addStoneFrame(house, opening, 0.11, 0.04);
  for (let i = 0; i < 6; i++) {
    const bar = left + 0.07 + i * 0.124;
    front.tube([bar, bottom - 0.02, 0.055], [bar, top + 0.02, 0.055], 0.0095, iron, 5);
  }

  for (let i = 0; i < 4; i++) {
    const up = bottom + 0.1 + i * 0.3;
    front.box('trim', [left - 0.02, right + 0.02], [up, up + 0.022], [0.045, 0.06], iron);
  }
}

export { addBarredWindow, addGroundFloor };
