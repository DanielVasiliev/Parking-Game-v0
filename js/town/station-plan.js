// The measurements of the little station. Places are (s, o): metres along the station's front from
// its middle, and out from it towards the square. The platform is behind the front, so "o" is below
// 0 there.

const PLAN = {
  end: 27.5, // where the track goes into the hill on either side
  edge: -8.2, // of the platform
  platformHeight: 0.42,
  track: -9.9, // its middle
  railHeight: -0.12,
  wall: -12.7, // behind the track
  stop: 7, // where the middle of the railcar stops
  halfLength: 12.28, // of the railcar
  carFloor: 1.1,
  doors: [-9.3, 9.3], // of the railcar, from its middle
  hall: [-14.2, -4.75], // the door from the platform into the building
};

/**
 * Turns places at the station into places in the town: "at" gives [x, z], "heading" the heading of
 * a direction, "front" the way the front looks. "station" is its entry in the town's data.
 */
function stationFrame(station) {
  const [outX, outZ] = station.n;
  const alongX = outZ;
  const alongZ = -outX;
  return {
    at: (s, o) => [station.x + alongX * s + outX * o, station.z + alongZ * s + outZ * o],
    heading: (s, o) => Math.atan2(alongX * s + outX * o, -(alongZ * s + outZ * o)),
    front: Math.atan2(outX, outZ),
  };
}

/** The platform as one of the town's sidewalks. */
function platform(station) {
  const { at } = stationFrame(station);
  const end = PLAN.end + 0.5;
  return {
    height: PLAN.platformHeight,
    wall: [at(-end, -0.05), at(end, -0.05)],
    kerb: [at(-end, PLAN.edge), at(end, PLAN.edge)],
  };
}

export { PLAN, stationFrame, platform };
