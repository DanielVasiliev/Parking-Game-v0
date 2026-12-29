// What is inside a car: the place of the driver, and the simple dashboard and seats that show
// through the windows. The dashboard in front of the player is in dashboard.js.

const T = THREE;
const LEATHER = '#6b4a38';
// Where an elbow rests in the open window, [side, height].
const SILLS = { saloon: [0.7, 1.025], other: [0.575, 0.905] };

/**
 * The driver's place in the space of the car, in metres. "side": how far left of the middle; "hip"
 * and "eye": how far back; "height" of the seat; "wheelHeight" and "wheel": the middle of the
 * steering wheel; "sill": where an elbow rests in the open window, [side, height].
 */
function seatOf(spec) {
  const { hood, model, reach, roof, sill, windscreen } = spec.look;
  if (spec.look.bars) {
    const front = -spec.wheelbase * (1 - spec.frontWeight);
    return {
      handlebars: [0.27, 0.035, 0.085], // half as wide, how far above and behind their column
      columnLean: 0.42,
      isUpright: true,
      side: 0,
      wheelHeight: 0.955,
      wheel: front + 0.13,
      hip: front + 0.6,
      eye: front + 0.7,
      height: 0.6,
      sill: [0.6, 0.985],
    };
  }

  const isFiat500 = model === 'fiat500';
  const wheel = windscreen[0] + (reach ?? (isFiat500 ? 0.42 : 0.48));
  return {
    side: spec.width * 0.2,
    wheelHeight: hood,
    wheel,
    hip: wheel + (isFiat500 ? 0.27 : 0.36),
    eye: wheel + (isFiat500 ? 0.45 : 0.47),
    height: roof - 0.98,
    sill: sill || SILLS[model] || (model ? SILLS.other : [spec.width * 0.43, hood + 0.08]),
  };
}

function addSimpleDashboard(shapes, spec) {
  const { hood, model, windscreen } = spec.look;
  shapes.box(0, hood - 0.12, seatOf(spec).wheel - 0.26, spec.width * 0.74, 0.16, 0.3, '#3a332c');
  shapes.box(
    0,
    hood - 0.2 + (model ? 0.06 : 0),
    windscreen[0] + 0.18,
    spec.width * 0.8,
    0.4 + (model ? 0.12 : 0),
    0.03,
    '#1f1b17',
  );
}

const leaning = (angle, x, y, z) => new T.Matrix4().makeRotationX(angle).setPosition(x, y, z);

/** Two front seats and a bench. The player's steering wheel turns, so it is not part of this. */
function addSeats(shapes, spec, hasSteeringWheel) {
  const { side, wheelHeight, wheel, hip, height } = seatOf(spec);
  const width = spec.width * 0.32;
  const benchWidth = spec.width * 0.68;
  const benchBack = Math.min(spec.look.rearWindow[1] - 0.12, hip + 0.62);
  for (const x of [-side, side]) {
    const backrest = new T.BoxGeometry(width * 0.96, 0.5, 0.1);
    shapes.box(x, height - 0.1, hip - 0.1, width, 0.15, 0.46, LEATHER);
    shapes.add(backrest, LEATHER, leaning(0.22, x, height + 0.17, hip + 0.19));
  }

  const benchBackrest = new T.BoxGeometry(benchWidth, 0.36, 0.1);
  shapes.box(0, height - 0.08, benchBack - 0.2, benchWidth, 0.14, 0.34, LEATHER);
  shapes.add(benchBackrest, LEATHER, leaning(0.3, 0, height + 0.12, benchBack));
  if (hasSteeringWheel) {
    const rim = new T.TorusGeometry(0.19, 0.012, 5, 18);
    shapes.add(rim, '#1b1714', leaning(-0.45, -side, wheelHeight, wheel));
  }

  return shapes;
}

export { addSeats, addSimpleDashboard, seatOf };
