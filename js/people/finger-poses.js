// How the fingers of a driver bend: closed round a bar, loose, open ("wave") or with the tips
// together ("purse"). A pose is a list of turns, three for each finger, from the thumb to the little finger.
// Everything is in the hand's own space, see arm-models.js, in metres and radians.

const T = THREE;
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

const PALM = vector(0, 0, -1);
const TO_SIDE = vector(0, 0, 1); // the axis that fingers spread round
const STEP = 0.06;
const LEAST = -0.15; // fingers bend back a little
const MOST = [1.45, 1.75, 1.05]; // how far each joint closes
// How far round the bar the last joint of the thumb goes, from the back of the hand, in radians.
const LEAST_ROUND = 1.75;
const MOST_ROUND = 2.5;
const STRETCHED = 0.92; // of the length of the thumb
const PARTS = [0.3, 0.55, 0.8, 1]; // of a piece of a finger, where it may touch the bar

/** The turns of a finger from its angles: how far to the side, and how much each joint is bent. */
function bend({ joints }, side, angles) {
  return angles.map((angle, i) => {
    const way = joints[i + 1].clone().sub(joints[i]);
    const hinge = vector().crossVectors(way, PALM).normalize();
    const turn = new T.Quaternion().setFromAxisAngle(hinge, angle);
    if (i === 0 && side) {
      turn.premultiply(new T.Quaternion().setFromAxisAngle(TO_SIDE, side));
    }

    return turn;
  });
}

/** Where the joints and the tip are with these turns. */
function placesOf({ joints }, turns) {
  const places = [joints[0].clone()];
  const all = new T.Quaternion();
  turns.forEach((turn, i) => {
    all.multiply(turn);
    places.push(joints[i + 1].clone().sub(joints[i]).applyQuaternion(all).add(places[i]));
  });
  return places;
}

/**
 * Metres from a point to the middle of a bar: { point, thumb, centre, radius } as in wheel-grip.js.
 * A round bar is near enough to a parabola as far as the hand reaches.
 */
function toBar({ centre, point, thumb }, place) {
  const way = place.clone().sub(point);
  const along = way.dot(thumb);
  way.addScaledVector(thumb, -along);
  if (centre) {
    way.addScaledVector(centre, (-along * along) / 2);
  }

  return way.length();
}

/** The middle of the bar, "along" metres from where the hand holds it. */
function onBar({ centre, point, thumb }, along) {
  const place = point.clone().addScaledVector(thumb, along);
  return centre ? place.addScaledVector(centre, (along * along) / 2) : place;
}

/** Closes joint after joint until the skin of the finger touches the bar. */
function wrap(finger, bar) {
  const angles = [LEAST, 0, 0];
  for (let joint = 0; joint < 3; joint++) {
    const gap = (angle) => {
      angles[joint] = angle;
      const places = placesOf(finger, bend(finger, 0, angles));
      const reach = bar.radius + finger.radii[joint];
      return Math.min(
        ...PARTS.map(
          (part) => toBar(bar, places[joint].clone().lerp(places[joint + 1], part)) - reach,
        ),
      );
    };

    let open = joint ? 0 : LEAST;
    let closed = open;
    while (closed < MOST[joint] && gap(closed) > 0) {
      open = closed;
      closed += STEP;
    }

    for (let i = 0; i < 5 && closed > open; i++) {
      const middle = (open + closed) / 2;
      if (gap(middle) > 0) {
        open = middle;
      } else {
        closed = middle;
      }
    }

    angles[joint] = open;
  }

  return bend(finger, 0, angles);
}

/** How long the pieces of a finger are. */
const pieces = ({ joints }) => [0, 1, 2].map((i) => joints[i].distanceTo(joints[i + 1]));

/** Turns joint after joint so that each piece points to its place in "targets". */
function pointAt({ joints }, targets) {
  const all = new T.Quaternion();
  const from = joints[0].clone();
  return targets.map((target, i) => {
    const straight = joints[i + 1].clone().sub(joints[i]);
    const way = straight.clone().applyQuaternion(all).normalize();
    const wanted = target.clone().sub(from).normalize();
    const turn = new T.Quaternion().setFromUnitVectors(way, wanted);
    const before = all.clone();
    all.premultiply(turn);
    from.add(straight.applyQuaternion(all));
    return before.invert().multiply(all);
  });
}

/** The angle between two sides of a triangle, "far" is the third side. */
const cornerOf = (one, other, far) =>
  Math.acos(T.MathUtils.clamp((one ** 2 + other ** 2 - far ** 2) / (2 * one * other), -1, 1));

/** The knuckle of a thumb whose next joint is at "end": it stands out to where it is when at rest. */
function knuckleTo({ joints: [root, rest] }, end, near, far) {
  const way = end.clone().sub(root);
  const reach = Math.min(way.length(), near + far);
  way.normalize();
  const outwards = rest.clone().sub(root);
  outwards.addScaledVector(way, -outwards.dot(way)).normalize();
  const angle = cornerOf(near, reach, far);
  return root
    .clone()
    .addScaledVector(way, near * Math.cos(angle))
    .addScaledVector(outwards, near * Math.sin(angle));
}

/**
 * The thumb goes round the other side of the bar, against the fingers, until its tip lies beside
 * that of the first finger. "fingertip" is the middle of that tip and "thickness" half as thick as it.
 */
function thumbRound(thumb, bar, fingertip, thickness) {
  const [root] = thumb.joints;
  const [near, middle, last] = pieces(thumb);
  const [, atJoint, atTip] = thumb.radii.map((radius) => bar.radius + radius);
  const back = vector(0, 0, 1).addScaledVector(bar.thumb, -bar.thumb.z).normalize();
  const below = vector(0, -1, 0).addScaledVector(bar.thumb, bar.thumb.y);
  below.addScaledVector(back, -below.dot(back)).normalize();
  const along = fingertip.clone().sub(bar.point).dot(bar.thumb) + thickness + thumb.radii[2];
  const beside = (angle, distance) =>
    onBar(bar, along)
      .addScaledVector(back, Math.cos(angle) * distance)
      .addScaledVector(below, Math.sin(angle) * distance);

  // As far round as it takes for the thumb to be nearly stretched.
  let angle = LEAST_ROUND;
  while (
    angle < MOST_ROUND &&
    beside(angle, atJoint).distanceTo(root) < STRETCHED * (near + middle)
  ) {
    angle += STEP;
  }

  const joint = beside(angle, atJoint);
  const tip = beside(angle + cornerOf(atJoint, atTip, last), atTip);
  return pointAt(thumb, [knuckleTo(thumb, joint, near, middle), joint, tip]);
}

/** The closed hand round a bar in the hand's space, the thumb against the fingers. */
function gripPose([thumb, ...others], bar) {
  const [first] = others;
  const closed = others.map((finger) => wrap(finger, bar));
  const fingertip = placesOf(first, closed[0])[3];
  return [...thumbRound(thumb, bar, fingertip, first.radii[2]), ...closed.flat()];
}

const ofAngles = (fingers, list) =>
  fingers.flatMap((finger, i) => bend(finger, list[i][0], list[i].slice(1)));

/** Hanging down loosely. */
const loosePose = (fingers) =>
  ofAngles(fingers, [
    [0.02, 0.05, 0.15, 0.25],
    [0, 0.28, 0.42, 0.22],
    [0, 0.38, 0.5, 0.28],
    [0, 0.46, 0.56, 0.3],
    [0, 0.5, 0.55, 0.3],
  ]);

/** Open, the fingers a little apart. */
const openPose = (fingers) =>
  ofAngles(fingers, [
    [0.12, -0.1, 0, 0.05],
    [0.03, 0.02, 0.1, 0.06],
    [0, 0.08, 0.12, 0.08],
    [-0.02, 0.1, 0.14, 0.09],
    [-0.05, 0.08, 0.16, 0.1],
  ]);

// Where the tips meet, from the wrist: parts of the length of the palm.
const MEETING = vector(-0.1, 1.24, -0.6);
// Where each fingertip is from there, in finger widths.
const TIPS = [
  vector(-0.1, -0.3, -0.55),
  vector(-0.65, 0.1, 0.35),
  vector(0, 0.45, 0.5),
  vector(0.55, 0.2, 0.3),
  vector(0.75, -0.2, -0.3),
];
const FINGER_WIDTH = 0.0135;

/** All fingertips together. */
function pursedPose(fingers) {
  const palm = fingers[2].joints[0].y;
  return fingers.flatMap((finger, i) => {
    const target = MEETING.clone().multiplyScalar(palm).addScaledVector(TIPS[i], FINGER_WIDTH);
    return i ? reachWith(finger, target) : thumbTo(finger, target);
  });
}

/** Looks for the angles that bring the tip of a finger nearest to a place, evenly bent. */
function reachWith(finger, target) {
  let best = [0, 0.6, 0.6];
  const turnsFor = ([side, first, second]) => bend(finger, side, [first, second, second * 0.55]);
  const farOff = (angles) => {
    const [, , , tip] = placesOf(finger, turnsFor(angles));
    return tip.distanceTo(target) + 0.002 * Math.abs(angles[1] - angles[2]);
  };

  for (let step = 0.3; step > 0.004; step /= 1.6) {
    for (let round = 0; round < 8; round++) {
      for (const change of [-step, step]) {
        for (let i = 0; i < 3; i++) {
          const other = best.map((angle, k) => (k === i ? angle + change : angle));
          if (other[2] > 0.1 && farOff(other) < farOff(best)) {
            best = other;
          }
        }
      }
    }
  }

  return turnsFor(best);
}

/** The thumb reaches there in a soft arch. */
function thumbTo(thumb, target) {
  const [root] = thumb.joints;
  const lengths = pieces(thumb);
  const way = target.clone().sub(root);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  // The arch bends away from the fingers, as much as is needed to make up for the length.
  const arch = Math.sqrt(Math.max(0, total * total - way.lengthSq())) * 0.42;
  const outwards = vector(-0.75, 0, -0.65);
  outwards.addScaledVector(way, -outwards.dot(way) / way.lengthSq()).normalize();
  const at = (part) =>
    root
      .clone()
      .addScaledVector(way, part)
      .addScaledVector(outwards, arch * 4 * part * (1 - part));
  return pointAt(thumb, [at(lengths[0] / total), at((lengths[0] + lengths[1]) / total), target]);
}

/** A pose that has gone "part" of the way (0 to 1) from one to another. */
const between = (from, to, part) => from.map((turn, i) => turn.clone().slerp(to[i], part));

export { between, gripPose, loosePose, openPose, placesOf, pursedPose };
