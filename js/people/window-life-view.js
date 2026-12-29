// Draws the women at the windows and what they do there. window-life.js decides who, where and
// when, window-things.js has the parts of the window.
//
// Everything here is in the space of the window: x along the wall (to the left when you look out),
// y up from the sill, z out of the wall.

import { clamp } from '../numbers.js';
import { withSurface } from '../picture/surfaces.js';
import { Figure } from './figure.js';
import { putHand } from './hands.js';
import { women } from './looks.js';
import { poseOf } from './skeleton.js';
import { PER_PIECE, WindowLife, during, progressAt } from './window-life.js';
import { Drops, Panes, Shutters, isShared, makeWateringCan } from './window-things.js';

const T = THREE;
const mix = (from, to, part) => from + (to - from) * part;

const FOLDED_BACK = Math.PI - 0.09; // radians: the shutters lie against the wall
const HANDS_ON_SILL = [
  [0.27, 0.035, 0.05],
  [-0.27, 0.035, 0.05],
];
const HANDS_READY = [
  [0.2, 0.2, 0.12],
  [-0.2, 0.2, 0.12],
]; // before they take the washing

/**
 * What the woman does right now: where her hands are ([left, right], each [x, y, z] or null), and
 * how she stands. The four "…At" functions below fill it in.
 */
const newPosture = (lean, down) => ({
  hands: [null, null],
  x: 0, // along the sill
  lean, // out of the window
  down, // how far she bends down, 0 to 1
  yaw: 0, // where she looks
  nod: 0,
});

/** One window and what happens there. */
class Scene {
  constructor(now, looks, material) {
    const { place } = now;
    this.now = now;
    this.place = place;
    this.material = material;
    this.movesShutters = place.kind === 'open' || place.kind === 'close';
    this.group = new T.Group();
    this.group.position.set(place.x, place.y, place.z);
    this.group.rotation.y = Math.atan2(place.n[0], place.n[1]);
    this.panes = new Panes(place, material);
    this.group.add(this.panes.group);
    hideBuiltIn(place.glass, true);
    if (this.movesShutters) {
      hideBuiltIn(place.leaves, true);
      this.shutters = new Shutters(place, material);
      this.group.add(this.shutters.group);
    }

    if (place.kind === 'water') {
      this.can = makeWateringCan(material);
      this.drops = new Drops();
      this.group.add(this.can, this.drops.mesh);
    }

    if (place.kind === 'wash') {
      this.takeWashing();
    }

    this.woman = looks.length ? new Figure(this.group, looks[now.look % looks.length]) : null;
  }

  /** The washing hangs on a line that belongs to the front of the house. */
  takeWashing() {
    const { line, n, x, y, z } = this.place;
    const { position } = line.group;
    const apartX = position.x - x;
    const apartZ = position.z - z;
    this.toLine = [apartX * n[1] - apartZ * n[0], position.y - y, apartX * n[0] + apartZ * n[1]];
    this.washing = piecesOn(line);
    for (const piece of this.washing) {
      piece.userData.home ??= piece.position.clone();
      piece.geometry.computeBoundingBox();
      piece.userData.width = piece.geometry.boundingBox.max.x;
    }
  }

  update(time) {
    const { kind } = this.place;
    const progress = progressAt(kind, time, this.now.duration);
    const lean = 0.06 + progress.lean * (kind === 'wash' ? 1 : 0.8);
    const posture = newPosture(lean, kind === 'wash' ? progress.lean : 0);
    this.panes.open(progress.panes);
    if (this.movesShutters) {
      this.shuttersAt(time, progress, posture);
    }

    if (kind === 'wash') {
      this.washing.forEach((piece, i) => this.pieceAt(time - 2.2 - i * PER_PIECE, piece, posture));
    } else if (kind === 'water') {
      this.wateringAt(time, posture);
    } else if (kind === 'open') {
      this.lookingOutAt(time, posture);
    }

    if (this.woman) {
      this.showWoman(time, progress, posture);
    }
  }

  // ---------- what she does

  shuttersAt(time, { lean, shutters }, posture) {
    const { kind, w: width } = this.place;
    const isOpening = kind === 'open';
    const angles = this.place.angles.map(
      (angle, i) => (isOpening ? FOLDED_BACK - i * 0.05 : angle) * shutters,
    );
    this.shutters.turn(angles);
    const isPushing = isOpening && time > 0.2 && angles[0] < 1.75;
    const isPulling = !isOpening && lean > 0.2 && angles[0] > 0.5 && time < 3.9;
    if (isPushing || isPulling) {
      angles.forEach((angle, i) => {
        const hand = this.shutters.gripPlace(i, angle, (width / 2) * 0.72, 0.42);
        posture.hands[1 - i] = hand;
      });
    } else if (isOpening) {
      posture.hands = HANDS_ON_SILL;
    }
  }

  /** One piece of washing, "time" seconds after its turn has come. */
  pieceAt(time, piece, posture) {
    if (time <= 0) {
      return;
    }

    if (time >= PER_PIECE) {
      piece.visible = false;
      return;
    }

    const { home, width } = piece.userData;
    const [lineX, lineY, lineZ] = this.toLine;
    const slide = during(time, 0.45, 0.85); // along the line, to where she can reach it
    const up = during(time, 0.85, 1.3);
    const inside = during(time, 1.25, 1.75);
    const reach = during(time, 0, 0.4) * (1 - during(time, 1.5, 1.8));
    const hangsAt = lineX + home.x + width / 2;
    const middle = mix(hangsAt, clamp(hangsAt, -0.2, 0.2), slide) * (1 - up * 0.8);
    const scale = 1 - 0.45 * up; // it is gathered up
    piece.scale.set(scale, 1 - 0.55 * up, 1);
    piece.position.set(
      middle - lineX - (width * scale) / 2,
      mix(0, 0.42, up) - 0.3 * inside,
      mix(0, -lineZ + 0.13, up) - 0.62 * inside,
    );

    const y = lineY + piece.position.y;
    const z = lineZ + piece.position.z;
    const apart = Math.min(0.24, width * scale * 0.42);
    posture.hands = [apart, -apart].map((side, hand) =>
      [middle + side, y + 0.015, z].map((value, i) => mix(HANDS_READY[hand][i], value, reach)),
    );
    const rise = Math.max(up, 1 - reach) * 0.8;
    posture.x = clamp(middle, -0.16, 0.16) * reach;
    posture.lean = mix(posture.lean, 0.3, rise);
    posture.down *= 1 - rise;
    posture.nod = -0.25 * (1 - up);
  }

  wateringAt(time, posture) {
    const { duration } = this.now;
    const pour = during(time, 2.2, 3) * (1 - during(time, duration - 3, duration - 2.3));
    const round = clamp((time - 2.8) / (duration - 5.6), 0, 1) * Math.PI * 1.5 - Math.PI / 2;
    const along = Math.sin(round) * 0.5 + 0.5; // to and fro over the flowers
    const hand = [
      mix(-0.2, mix(-0.4, 0.02, along), pour),
      mix(0.3, 0.68, pour),
      mix(-0.05, 0.2, pour),
    ];
    posture.hands = [[0.27, 0.24, 0.1], hand];
    posture.x = mix(0, 0.06 + 0.1 * (along - 0.5), pour);
    posture.nod = -0.35 * pour;
    posture.yaw = -0.12 * pour * (along - 0.5);
    this.pour = pour;
    this.canPlace = hand;
  }

  lookingOutAt(time, posture) {
    const { duration } = this.now;
    const part = during(time, 2.6, 3.4) * (1 - during(time, duration - 3, duration - 2.2));
    posture.yaw = Math.sin((time - 2.6) * 1.35) * 0.75 * part;
  }

  // ----------

  showWoman(time, { atSill, lean }, posture) {
    const { can, drops, woman } = this;
    if (atSill < 0.002) {
      woman.hide();
      if (can) {
        can.visible = false;
        drops.mesh.visible = false;
      }

      return;
    }

    const isInReach = atSill > 0.5;
    const pose = this.poseFor(time, 1 - atSill, 1 - lean, posture);
    if (isInReach) {
      posture.hands.forEach((hand, i) => hand && putHand(pose, hand, 1, Math.PI, i ? 1 : -1));
    }

    woman.show(pose, 0);
    woman.showShadows(false);
    if (can) {
      this.showCan(time, 1 - atSill < 0.9);
    }
  }

  /** "back": how far back in the room she is, "upright": how little she leans out, 0 to 1. */
  poseFor(time, back, upright, { down, lean, nod, x, yaw }) {
    const height = this.place.kind === 'water' ? 0.22 : 0.08 - 0.08 * down;
    const root = [
      x,
      height - 0.006 * Math.sin(time * 2),
      -0.17 + 0.1 * down - 0.8 * back - 0.05 * upright,
    ];
    return poseOf(root, Math.PI, {
      tilt: -0.5 * down,
      chest: [-lean * (1 - 0.4 * down), -yaw * 0.25, 0],
      head: [lean * 0.55 + nod, yaw, 0],
      leftArm: [0.12, 0, -0.06],
      rightArm: [0.12, 0, 0.06],
      leftForearm: 0.35,
      rightForearm: 0.35,
    });
  }

  showCan(time, isVisible) {
    const { can, canPlace, drops, pour } = this;
    const tilt = -0.62 * pour;
    can.visible = isVisible;
    can.position.set(...canPlace);
    can.rotation.z = tilt;
    drops.mesh.visible = isVisible && pour > 0.8;
    if (drops.mesh.visible) {
      drops.fall(canPlace, tilt, time);
    }
  }

  /** Shows the window as it was built again. */
  restore() {
    hideBuiltIn([...this.place.glass, ...(this.place.leaves || [])], false);
  }

  dispose() {
    this.group.traverse(({ geometry, isMesh, material, userData }) => {
      if (isMesh && !userData.shared) {
        geometry.dispose();
        if (material !== this.material && ![material].flat().some(isShared)) {
          material.dispose();
        }
      }
    });
  }
}

/**
 * Windows and shutters built into the front share one shape with half a street, so their triangles
 * are blanked out and put back. Each part is { skin, part: [from, to] }, places in its index.
 */
function hideBuiltIn(parts, isHidden) {
  for (const built of parts) {
    const index = built.skin.builtMesh?.geometry.index;
    if (!index || isHidden === !!built.saved) {
      continue;
    }

    const [from, to] = built.part;
    if (isHidden) {
      built.saved = index.array.slice(from, to);
      index.array.fill(0, from, to);
    } else {
      index.array.set(built.saved, from);
      built.saved = null;
    }

    index.addUpdateRange(from, to - from);
    index.needsUpdate = true;
  }
}

const piecesOn = (line) => (line.group?.children || []).filter(({ isMesh }) => isMesh);

function hangBack(line) {
  for (const piece of piecesOn(line)) {
    if (piece.userData.home) {
      piece.position.copy(piece.userData.home);
      piece.scale.set(1, 1, 1);
      piece.visible = true;
    }
  }
}

class WindowLifeView {
  /** "places" are windows from scenery/houses/upper-windows.js, "options" those of WindowLife. */
  constructor(root, city, places, options) {
    this.places = places.filter((place) => {
      place.pieces = place.line ? piecesOn(place.line).length : undefined;
      return !place.line || place.pieces;
    });
    this.root = root;
    this.group = new T.Group();
    this.looks = women();
    this.life = new WindowLife(city, this.places, options);
    this.scenes = []; // all windows that were changed
    this.current = null; // the one where something happens now
    this.material = withSurface(
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
      'plain',
    );
    root.add(this.group);
    if (this.places.length) {
      this.warmUp();
    }
  }

  /** Never seen: it makes the graphics card ready before the drive. */
  warmUp() {
    const { material, places } = this;
    const hidden = new T.Group();
    hidden.visible = false;
    hidden.add(new Panes(places[0], material).group, makeWateringCan(material), new Drops().mesh);
    this.group.add(hidden);
  }

  update(dt, car, isDriving) {
    const { life } = this;
    if (isDriving) {
      life.step(dt, car);
    }

    if (this.current && this.current.now !== life.now) {
      this.finish(this.current);
      this.current = null;
    }

    if (life.now && !this.current) {
      this.current = new Scene(life.now, this.looks, this.material);
      this.group.add(this.current.group);
      this.scenes.push(this.current);
    }

    this.current?.update(life.now.time);
  }

  /** Shutters that were moved stay as they are; other windows get back what was built there. */
  finish(scene) {
    scene.update(scene.now.duration);
    if (scene.movesShutters) {
      scene.woman?.hide();
      return;
    }

    scene.restore();
    scene.dispose();
    this.group.remove(scene.group);
    this.scenes = this.scenes.filter((other) => other !== scene);
  }

  dispose() {
    for (const scene of this.scenes) {
      scene.restore();
      scene.dispose();
    }

    for (const { line } of this.places) {
      if (line) {
        hangBack(line);
      }
    }

    this.root.remove(this.group);
  }
}

export { WindowLifeView };
