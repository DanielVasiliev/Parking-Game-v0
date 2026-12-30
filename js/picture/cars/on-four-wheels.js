// How a car stands on the street with each of its wheels on the ground: some of them may be up on
// the sidewalk.

/**
 * "heightAt" gives the height under a wheel: right and ahead are -1 or 1. "across" and "along" are
 * metres from the middle to a wheel. Returns the height, and how far it tips back and to the left.
 */
function standOnWheels(heightAt, across, along) {
  const [frontLeft, frontRight] = [heightAt(-1, 1), heightAt(1, 1)];
  const [backLeft, backRight] = [heightAt(-1, -1), heightAt(1, -1)];
  return {
    height: (frontLeft + frontRight + backLeft + backRight) / 4,
    climb: Math.atan((frontLeft + frontRight - backLeft - backRight) / (4 * along)),
    lean: Math.atan((frontRight + backRight - frontLeft - backLeft) / (4 * across)),
  };
}

/** Where a wheel touches the ground, as [x, z]. */
function wheelPlace({ a: heading, x, z }, right, ahead) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return [x + cos * right + sin * ahead, z + sin * right - cos * ahead];
}

export { standOnWheels, wheelPlace };
