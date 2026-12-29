// A path through the town that somebody follows: points [x, z], and places on it, counted in metres
// from its start.

class Line {
  constructor(points) {
    this.points = points;
    this.distances = [0]; // from the start to each point
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i];
      const [lastX, lastZ] = points[i - 1];
      this.distances.push(this.distances[i - 1] + Math.hypot(x - lastX, z - lastZ));
    }

    this.len = this.distances[points.length - 1];
    const [startX, startZ] = points[0];
    const [endX, endZ] = points.at(-1);
    this.closed = points.length > 9 && Math.hypot(startX - endX, startZ - endZ) < 0.01;
  }

  /** The place on the line that is closest to a spot. */
  nearest([x, z]) {
    let least = 1e9;
    let place = 0;
    for (let s = 0; s < this.len; s += 0.5) {
      const [lineX, lineZ] = this.at(s);
      const distance = Math.hypot(lineX - x, lineZ - z);
      if (distance < least) {
        least = distance;
        place = s;
      }
    }

    return place;
  }

  /** The spot [x, z] at a place on the line. Before the start and after the end it goes straight on. */
  at(place) {
    const { points, distances } = this;
    const s = this.closed ? ((place % this.len) + this.len) % this.len : place;
    let next = 1;
    while (next < points.length - 1 && distances[next] < s) {
      next++;
    }

    const [x, z] = points[next - 1];
    const [nextX, nextZ] = points[next];
    const part = (s - distances[next - 1]) / (distances[next] - distances[next - 1]);
    return [x + (nextX - x) * part, z + (nextZ - z) * part];
  }

  /** The heading of the line from one place to another. */
  heading(from, to) {
    const [x, z] = this.at(from);
    const [toX, toZ] = this.at(to);
    return Math.atan2(toX - x, z - toZ);
  }
}

export { Line };
