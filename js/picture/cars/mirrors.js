// The side mirrors of the player's car. First they are only knocked out of place, then they hang on
// their cable beside the door and swing, and in the end the glass is gone too.

import { HangingPart } from './hanging-part.js';
import { boxOf, takeOut } from './pieces.js';
import { Shapes, placeAt } from '../shapes.js';

const T = THREE;
const HANGS = 2; // the levels
const BROKEN = 3;
const DROP = [0, 0, 0.05, 0.13]; // metres of cable that show, by level
const TWISTED = [0.35, 0.75]; // radians downwards and round the upright axis, at level 1
const SWINGS = { farthest: 0.45, stiffness: 70 };
const PUSH = 7; // how much more than other loose parts it feels braking
const GLASS = { color: '#cdd8d6', count: 10 }; // the splinters

// On the left, seen from the car's middle: which "part" of the model they belong to, the box they
// are in, and the "foot" that holds them, as [distance from the middle, y, z].
const PLACES = {
  fiat500: {
    part: 'chrome',
    min: [0.5, 0.88, -0.69],
    max: [0.63, 1, -0.57],
    foot: [0.52, 0.9, -0.65],
  },
  saloon: {
    part: 'chrome',
    min: [0.69, 0.93, -0.55],
    max: [0.88, 1.09, -0.41],
    foot: [0.72, 0.95, -0.48],
  },
  truck: {
    part: 'trim',
    min: [0.46, 0.98, -1.46],
    max: [0.73, 1.23, -1.3],
    foot: [0.55, 1.01, -1.4],
  },
};

/** The model of the saloon has no mirrors: these are added to its chrome. */
function withMirrors(chrome, { look }) {
  if (look.model !== 'saloon') {
    return chrome;
  }

  const shapes = new Shapes().join(chrome);
  for (const side of [-1, 1]) {
    const stalk = new T.CylinderGeometry(0.007, 0.011, 0.1, 8);
    const shell = new T.SphereGeometry(0.047, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const face = new T.CylinderGeometry(0.047, 0.047, 0.006, 20);
    const [x, y, z] = [side * 0.785, 1.03, -0.462];
    shapes
      .add(stalk, '#ccc', placeAt(side * 0.745, 0.985, -0.475, 0, 0, side * -0.7))
      .add(shell.scale(1, 0.6, 1), '#ccc', placeAt(x, y, z, -Math.PI / 2))
      .add(face, '#ccc', placeAt(x, y, z, Math.PI / 2));
  }

  return shapes.geometry();
}

class Mirror {
  /** "side" is -1 or 1, "pieces" are those of the part it belongs to, "mesh" is that part. */
  constructor(mesh, triangles, { foot, side, paint, cloth }) {
    this.side = side;
    this.paint = paint;
    this.level = 0;
    this.foot = [foot[0] * side, foot[1], foot[2]];
    this.mesh = takeOut(mesh, triangles);
    this.holder = new T.Group();
    this.holder.add(this.mesh);
    this.cable = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 1, 6), cloth);
    this.cable.visible = false;
    this.shell = new T.Mesh(new T.CircleGeometry(1, 18), cloth); // what is behind the glass
    this.shell.visible = false;
    this.holder.add(this.shell);
    this.hanging = new HangingPart([this.holder, this.cable], this.foot, [1, 0, 0], SWINGS);
  }

  get group() {
    return this.hanging.group;
  }

  /** Returns the pane when it has just broken. */
  show(level) {
    if (level <= this.level) {
      return [];
    }

    this.level = level;
    if (level < HANGS) {
      this.twist();
    } else {
      this.hang(DROP[level]);
    }

    if (level < BROKEN) {
      return [];
    }

    const box = this.breakGlass();
    return [{ ...GLASS, mesh: this.mesh, min: box.min, max: box.max }];
  }

  /** Turns the mirror round its foot and then moves it. */
  place(turn, [x, y, z] = this.foot) {
    const back = new T.Matrix4().makeTranslation(...this.foot.map((value) => -value));
    placeAt(x, y, z, ...turn)
      .multiply(back)
      .decompose(this.holder.position, this.holder.quaternion, this.holder.scale);
    this.holder.updateMatrix();
  }

  twist() {
    const [down, round] = TWISTED;
    this.place([0, this.side * round, -this.side * down]);
  }

  /** Upside down beside the door, a cable's length below its foot. */
  hang(drop) {
    const { side } = this;
    const [, y, z] = this.foot;
    this.place([0.15, side * 0.5, -side * 2.3], [0, 0, 0]);
    const { max, min } = boxOf(this.mesh.geometry, this.holder.matrix);
    const height = max.y - min.y;
    const skin = this.skinAt(y - drop - height / 2, z);
    const x = side > 0 ? skin + 0.012 - min.x : -skin - 0.012 - max.x;
    this.holder.position.add(new T.Vector3(x, y - drop - max.y, z - (min.z + max.z) / 2));

    const top = new T.Vector3(side * (skin + 0.03), y - drop - 0.015, z);
    const foot = new T.Vector3(...this.foot);
    this.cable.position.lerpVectors(foot, top, 0.5);
    this.cable.scale.y = foot.distanceTo(top);
    this.cable.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      top.clone().sub(foot).normalize(),
    );
    this.cable.visible = true;
  }

  /** How far the bodywork reaches out at a height. */
  skinAt(y, z) {
    const { array, count } = this.paint.geometry.attributes.position;
    let skin = 0;
    for (let i = 0; i < count; i++) {
      const isNear = Math.abs(array[i * 3 + 1] - y) < 0.08 && Math.abs(array[i * 3 + 2] - z) < 0.1;
      if (isNear) {
        skin = Math.max(skin, array[i * 3] * this.side);
      }
    }

    return skin;
  }

  /** The glass looks backwards, at the outer end. */
  breakGlass() {
    const box = boxOf(this.mesh.geometry);
    const radius = Math.min(box.max.y - box.min.y, 0.1) * 0.42;
    const outer = this.side > 0 ? box.max.x : box.min.x;
    this.shell.position.set(
      outer - this.side * radius * 1.15,
      box.max.y - radius * 1.15,
      box.max.z,
    );
    this.shell.position.z += 0.002;
    this.shell.scale.setScalar(radius);
    this.shell.visible = true;
    return box;
  }

  swing(dt, push) {
    if (this.level >= HANGS) {
      this.hanging.swing(dt, push * PUSH);
    }
  }
}

/** { left, right } for the sides that have one. "meshes" and "pieces" are by name of the part. */
function makeMirrors(meshes, pieces, { look }, cloth) {
  const place = PLACES[look.model];
  const mirrors = {};
  if (!place) {
    return mirrors;
  }

  const { foot, max, min, part } = place;
  for (const [name, side] of [
    ['left', -1],
    ['right', 1],
  ]) {
    const isInBox = (piece) => {
      const inner = side > 0 ? piece.min[0] : -piece.max[0];
      const outer = side > 0 ? piece.max[0] : -piece.min[0];
      const low = [inner, piece.min[1], piece.min[2]];
      const high = [outer, piece.max[1], piece.max[2]];
      return low.every((v, i) => v >= min[i]) && high.every((v, i) => v <= max[i]);
    };

    const triangles = pieces[part].filter(isInBox).flatMap((piece) => piece.triangles);
    if (triangles.length) {
      const options = { foot, side, paint: meshes.paint, cloth };
      mirrors[name] = new Mirror(meshes[part], triangles, options);
    }
  }

  return mirrors;
}

export { makeMirrors, withMirrors };
