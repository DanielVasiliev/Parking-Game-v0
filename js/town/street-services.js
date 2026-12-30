// Fire hydrants, mailboxes and phone booths: where they stand and what of them is solid. No graphics
// here: js/scenery/street-services/ draws them.
//
// Every place leaves the doors, the windows, the traffic and both scored routes free, see
// test/street-services.js. They are not in the town of drives from before they came, see
// js/game/recording.js.

// Half the width along the wall, half the depth, and how far the middle is from the wall, in metres.
const SIZES = {
  hydrant: { halfWidth: 0.17, halfDepth: 0.17, fromWall: 0.42 },
  mailbox: { halfWidth: 0.24, halfDepth: 0.11, fromWall: 0.11 }, // hangs on the wall
  booth: { halfWidth: 0.47, halfDepth: 0.47, fromWall: 0.56 },
};

// Places on the walls of the houses: x, z, and the way out of the wall.
const PLACES = {
  hydrant: [
    // the main street and its squares
    [64.48, 193.57, -0.204, -0.979],
    [97.62, 155.12, -0.999, 0.043],
    [117.54, 170.38, 0.086, 0.996],
    [160.23, 172.02, -0.182, 0.983],
    [221.05, 179.09, -0.35, -0.937],
    [262.78, 178.45, 0.165, -0.986],
    [322.05, 202.16, -0.999, 0.047],
    [337.7, 182.68, -0.217, -0.976],
    // up the hill
    [10.47, 147.19, -1, 0.023],
    [39.74, 82.5, -0.693, -0.721],
    [75.96, 81.03, 0.988, 0.155],
    [126.96, 109.17, 0.986, 0.167],
    [183.14, 38.53, 0.963, -0.268],
    [221.16, 47.2, 0.686, -0.728],
    [260.94, 30.13, 0.171, -0.985],
    [317.4, 103.86, -1, 0],
    [228.64, 121.9, 0.896, -0.445],
    [257.06, 128.59, -0.107, -0.994],
    [179.86, 166.9, -0.972, 0.234],
    // the south
    [132.59, 190.02, -0.986, 0.169],
    [157.83, 253.31, -0.99, 0.138],
    [83.36, 227.11, -0.877, -0.481],
    [188.44, 231.42, -0.966, -0.258],
    [297.16, 242.52, 0.925, 0.381],
    [346.64, 218.79, -0.953, 0.304],
    [326.55, 284, 0, 1],
  ],
  mailbox: [
    [47.38, 184.82, -0.012, 1],
    [95.96, 185.78, -0.288, -0.958],
    [190.13, 174.52, 0.066, 0.998],
    [255.59, 177.25, 0.165, -0.986],
    [339.94, 194.8, 0.957, 0.289],
    [58.93, 69.75, 0.01, 1],
    [122.41, 48.62, 0.819, 0.574],
    [205.76, 27.75, -0.374, 0.927],
    [129.77, 142.62, 0.914, -0.407],
    [230, 93.27, 0.969, 0.248],
    [317.78, 121.24, 0.826, -0.564],
    [242.5, 158.54, -0.958, -0.287],
    [147.58, 263.43, 1, 0.016],
    [65.63, 265.46, 0.999, -0.04],
    [226.26, 228.47, -0.73, -0.684],
    [295.16, 270.53, 0.937, -0.348],
  ],
  booth: [
    [25.07, 175.55, -0.958, 0.288], // the western square
    [58.16, 161.24, 0.997, 0.075], // in front of the bank
    [143, 193.36, 1, 0], // the theatre
    [121.11, 72.7, -0.988, 0.154], // the church
    [163.79, 124.31, 0.994, 0.106], // the fountain
    [267.72, 209.15, 0.999, -0.036], // the market
    [132.4, 252.2, -0.999, 0.039], // the workshops
    [319.48, 284, 0, 1], // the station
  ],
};

/** All of them: { kind, x, z, n, heading }, with the middle, the way out of the wall and its heading. */
const services = Object.entries(PLACES).flatMap(([kind, places]) =>
  places.map(([wallX, wallZ, outX, outZ]) => ({
    kind,
    x: wallX + outX * SIZES[kind].fromWall,
    z: wallZ + outZ * SIZES[kind].fromWall,
    n: [outX, outZ],
    heading: Math.atan2(outX, -outZ),
  })),
);

/** What a car runs into, and what people walk round, as in obstacles.js. */
function serviceObstacle(service) {
  const { heading, kind, x, z } = service;
  const { halfDepth, halfWidth } = SIZES[kind];
  return { x, z, hx: halfWidth, hz: halfDepth, a: heading, kind, service };
}

/** Puts them into the town. Call it before the crash library and the traffic are started. */
function addStreetServices(city) {
  city.services = services.map(serviceObstacle);
  city.obstacles.push(...city.services);
}

export { SIZES, addStreetServices, serviceObstacle, services };
