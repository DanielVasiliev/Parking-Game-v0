// The trees that rise behind the houses, in gardens and yards where nobody comes: cypresses and
// umbrella pines. Nothing in town knows of them, they are only looked at. Those on the squares, which
// can be hit, are in town-things.js.

const cypress = (x, z, height, radius = height * 0.075) => ({
  kind: 'cypress',
  x,
  z,
  height,
  radius,
});
const pine = (x, z, height, radius) => ({ kind: 'pine', x, z, height, radius });

// Each group is drawn as one, so its trees stand near each other.
const groups = [
  // round the church square
  [cypress(102.5, 114.5, 21.5), cypress(99, 115.7, 19), cypress(106.5, 115, 20)],
  [pine(86.5, 113.6, 19.5, 4.2)],
  [cypress(134.8, 72.5, 20), cypress(137.4, 76, 22), cypress(138, 69, 18.5)],
  [cypress(64.5, 92.5, 19), cypress(63.4, 96.4, 21)],
  [cypress(68.5, 56.2, 19), cypress(64.4, 55.4, 21.5), cypress(60, 56.2, 18.5)],
  [cypress(106.6, 44.4, 23)],
  // behind the small car's parking spot and north of the market
  [cypress(250.5, 102.5, 20.5), cypress(254.6, 102.6, 22)],
  [pine(280.5, 96.5, 20, 4)],
  [cypress(306.5, 140.8, 21), cypress(309.8, 137.6, 19)],
  // south of the market
  [cypress(272.4, 230.6, 21), cypress(272.3, 234.6, 22.5)],
  [pine(326.5, 228.5, 20.5, 3.6)],
  // behind the railway
  [cypress(288.5, 340.6, 18), cypress(292.4, 341.2, 20)],
  [pine(306.5, 341.4, 20, 4.6)],
  [cypress(322.5, 341, 17.5), cypress(326.2, 341.4, 20), cypress(330, 341, 18.5)],
  // along the main street, and among the workshops
  [cypress(44.5, 170.5, 21)],
  [cypress(110.5, 156.5, 21)],
  [cypress(68.5, 206.5, 17), cypress(64.7, 207.6, 18.5)],
  [pine(50.5, 208.5, 17, 3)],
  [cypress(110.5, 280.7, 17), cypress(114.2, 281.4, 18)],
  // behind the football ground
  [pine(162.5, 330.5, 23, 6)],
  // the monastery garden
  [cypress(-60.4, 184.8, 14), cypress(-61.3, 182.3, 15.5), cypress(-59.8, 180.1, 13)],
  // behind the wall fountain
  [pine(409, 165.3, 17.5, 4.4), pine(411.6, 174.6, 16, 3.8)],
];

export { groups };
