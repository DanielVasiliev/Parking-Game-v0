// The tables in front of the bars and trattorias, with their chairs and guests.

import { SOUTH } from './directions.js';

/**
 * A table with its chairs and, now and then, a guest: { props, people }. "chairs" are [angle
 * around the table, look of the guest, if there is one]. At a table with "toast" the guests have a
 * bottle of Prosecco.
 */
function table(x, z, chairs, options = {}) {
  const props = [{ type: 'table', x, z, ...options }];
  const people = [];
  const distance = options.toast ? 0.62 : 0.68;
  for (const [angle, look] of chairs) {
    const place = { x: x + distance * Math.sin(angle), z: z - distance * Math.cos(angle) };
    const face = angle + Math.PI;
    props.push({ type: 'chair', ...place, heading: face });
    if (look !== undefined) {
      people.push({ ...place, face, pose: 'sit', look, ...(options.toast && { toast: [x, z] }) });
    }
  }

  return { props, people };
}

const RED_CLOTH = { cloth: '#b8483c' };
const GREEN_CLOTH = { cloth: '#5a7a58' };
const outsideTables = [
  table(
    195.2,
    113.5,
    [
      [-1.57, 4],
      [1.57, 2],
      [0, 7],
    ],
    { ...RED_CLOTH, toast: true },
  ),
  table(193.1, 111.9, [[-1.2], [1.9, 5]], RED_CLOTH),
  table(
    191,
    110.3,
    [
      [-1.57, 1],
      [0, 9],
    ],
    { ...RED_CLOTH, toast: true },
  ),
  table(192.9, 132.2, [[1.2, 0], [-1.6]]),
  table(195.6, 129.6, [[-0.6, 2], [2.4]]), // the fountain
  table(96.8, 98.6, [[1.73, 0], [-1.1]]),
  table(100.6, 98.2, [[-1.74, 2], [1.6]]),
  table(103.6, 97.6, [[2.6], [-1]]), // the church
  table(
    270,
    181.4,
    [
      [0, 3],
      [SOUTH, 1],
    ],
    { ...RED_CLOTH, toast: true },
  ),
  table(270, 184.2, [[0], [SOUTH]], RED_CLOTH),
  table(270.2, 187, [[0, 8], [SOUTH]], RED_CLOTH),
  table(319.4, 193.4, [[0], [SOUTH, 7]], GREEN_CLOTH),
  table(
    319.4,
    196.2,
    [
      [0, 4],
      [SOUTH, 0],
    ],
    GREEN_CLOTH,
  ),
  table(319.6, 199.2, [[0], [SOUTH]], GREEN_CLOTH),
  table(317, 164.2, [[1.2, 9], [-1.6]]),
  table(317.2, 167.6, [[0.3]]), // the market
];

export { outsideTables, table };
