// What the two kinds of barber do all day. See shop-work.js, which explains how a task is written.
// Their customers are in shop-customers.js.

const TO_ROOM = 0;
const TO_LEFT = -Math.PI / 2; // as seen from the street

/** Cuts hair with scissors and comb, holds up a mirror to show the neck, and dusts the hair off. */
function salone(w) {
  const left = -w / 2;
  const behind = { x: left + 1.43, z: -1.43, face: TO_LEFT };
  const beside = { x: left + 1.32, z: -1.78, face: TO_LEFT + 0.6 };
  const cabinet = { x: -0.3, z: -2.08, face: TO_ROOM };
  const head = left + 0.95;
  return [
    {
      ...behind,
      lasts: 7,
      right: [head + 0.15, 1.42, -1.5],
      left: [head + 0.12, 1.5, -1.38],
      does: 'snip',
      leftDoes: 'comb',
      bend: 0.12,
      nod: 0.2,
      holds: ['scissors', 'combInLeft'],
    },
    {
      ...beside,
      lasts: 6,
      right: [head + 0.05, 1.42, -1.62],
      left: [head + 0.1, 1.52, -1.5],
      does: 'snip',
      leftDoes: 'comb',
      bend: 0.14,
      nod: 0.2,
      holds: ['scissors', 'combInLeft'],
    },
    {
      ...cabinet,
      lasts: 1.4,
      right: [-0.1, 1.12, -2.42],
      left: [-0.5, 1.1, -2.4],
      bend: 0.12,
      nod: 0.2,
    },
    {
      ...behind,
      lasts: 3.4,
      right: [head + 0.32, 1.46, -1.62],
      left: [head + 0.3, 1.46, -1.24],
      does: 'show',
      leftDoes: 'show',
      nod: 0.1,
      holds: ['handMirror'],
    },
    {
      ...behind,
      lasts: 3.2,
      right: [head + 0.16, 1.27, -1.48],
      left: [head + 0.1, 1.26, -1.24],
      does: 'dust',
      bend: 0.14,
      nod: 0.25,
      holds: ['neckBrush'],
    },
  ];
}

/** Lathers a chin, sharpens the razor on the strap, and shaves. */
function barbiere() {
  const beside = { x: 0.36, z: -1.24, face: TO_LEFT };
  const strap = { x: 0.72, z: -2.16, face: TO_ROOM };
  const crown = [-0.12, 1.36, -1.3];
  return [
    {
      ...beside,
      lasts: 4.5,
      right: [-0.04, 1.22, -1.03],
      left: inFrontOfHim(-0.2, 1.12, 0.26),
      does: 'dab',
      bend: 0.24,
      nod: 0.25,
      holds: ['shavingBrush', 'mugInLeft'],
    },
    {
      ...strap,
      lasts: 4,
      right: [0.8, 1.32, -2.5],
      left: [0.76, 1.06, -2.5],
      does: 'strop',
      nod: 0.2,
      holds: ['razor'],
    },
    {
      ...beside,
      lasts: 8,
      right: [-0.03, 1.21, -1.06],
      left: crown,
      does: 'shave',
      bend: 0.26,
      nod: 0.25,
      holds: ['razor'],
    },
    {
      ...beside,
      lasts: 2.4,
      right: inFrontOfHim(0.06, 1.18, 0.3),
      left: inFrontOfHim(-0.08, 1.16, 0.3),
      does: 'rub',
      nod: 0.3,
      holds: ['razor', 'clothInLeft'],
    },
  ];
}

const inFrontOfHim = (right, up, ahead) => ({ right, up, ahead });

export { barbiere, salone };
