// A climbing plant: stems that wander up and fork, leaves along them, thick at the top and hanging
// over. It may frame a door, but never hangs in front of one.

import { blocksDoor } from '../../town/doors.js';
import { waves } from '../../town/unevenness.js';
import { made } from '../colors.js';

const T = THREE;
const BARK = made('bark', '#6a5644');
const IVY = { deep: '#2c4226', leaves: ['#587f45', '#66904f', '#4b6f3b', '#76975a'] };
const BLOOMING = { deep: '#35492a', leaves: ['#6d8f52', '#5c7f48', '#7c9a5a'] };
const BLOSSOMS = ['#c2579a', '#cf6cab', '#b04a8c'];
const STEMS = 3;
const FROM_DOOR = 0.24; // metres
const BARE = 0.9; // metres of stem without leaves

function addClimbingPlant(house) {
  const { chances, own, style } = house;
  chances.startPart(400);
  if (chances.chance(style.climbingPlants) && !own.length) {
    new ClimbingPlant(house).grow();
  }
}

class ClimbingPlant {
  constructor(house) {
    const { chances, front, groundFloor, left, openings, right, storey, top } = house;
    this.house = house;
    this.chances = chances;
    this.isBlooming = chances.chance(0.3);
    this.colors = this.isBlooming ? BLOOMING : IVY;
    this.outwards = new T.Vector3(...front.dir(0, 0, 1));
    const isLeft = chances.chance(0.5);
    this.doorways = openings.filter(
      (hole) => hole.bottom < house.streetAt((hole.left + hole.right) / 2) + 0.3,
    );
    this.root = this.findRoot(isLeft); // where along the wall, or undefined
    this.top = Math.min(top - 0.6, groundFloor + 0.4 + chances.random() * storey * 1.6);
    this.foot = house.streetAt(this.root ?? left);
    this.leansTo = this.root < (left + right) / 2 ? 1 : -1;
    this.seed = chances.random() * 50;
  }

  grow() {
    if (this.root === undefined) {
      return;
    }

    for (let i = 0; i < STEMS; i++) {
      this.addStem(i);
    }

    this.addLeaves();
    this.addHangingStrands();
    if (this.isBlooming) {
      this.addBlossoms();
    }
  }

  // ---------- where it grows

  findRoot(isLeft) {
    const { left, right } = this.house;
    const ends = [left + 0.25, right - 0.45];
    return [
      ...(isLeft ? ends : ends.reverse()),
      ...this.doorways.flatMap((door) => [door.right + 0.5, door.left - 0.5]),
    ].find((along) => along > left + 0.2 && along < right - 0.2 && this.canRootAt(along));
  }

  canRootAt(along) {
    const { front, town, wall } = this.house;
    const isAtOwnDoor = this.doorways.some(
      (door) => along >= door.left - 0.42 && along <= door.right + 0.42,
    );
    if (isAtOwnDoor) {
      return false;
    }

    const [x, z] = front.pointAt(along);
    const box = { x: x + wall.n[0] * 0.1, z: z + wall.n[1] * 0.1, hx: 0.5, hz: 0.5 };
    return !town.doorsInTown.some(
      (door) => Math.abs(door.x - x) < 3 && Math.abs(door.z - z) < 3 && blocksDoor(door, box),
    );
  }

  /** How far it has spread to both sides at this height, in metres. The rim is ragged. */
  spreadAt(up) {
    const part = (up - this.foot - BARE) / (this.top - this.foot - BARE);
    if (part < 0) {
      return 0;
    }

    const full = 0.14 + Math.min(1, part * part * 1.6) * (0.55 + this.house.width * 0.27);
    const ragged = 0.35 + 1.15 * waves(up * 0.9, this.seed);
    const round = part > 0.8 ? Math.sqrt(Math.max(0, 1 - (part - 0.8) * 4.2)) : 1;
    return full * ragged * round;
  }

  /** The middle of the plant at this height. */
  middleAt(up) {
    const { foot, leansTo, root, seed } = this;
    const lean = leansTo * Math.max(0, up - foot - 1) * 0.13;
    return root + lean + (waves(up * 0.5 + seed, 3) - 0.5) * 0.5;
  }

  /** "margin" is how far it stays away from windows; from doors it always stays further. */
  isFree(along, up, margin) {
    return this.house.openings.every((hole) => {
      const inside = this.doorways.includes(hole) ? -0.22 : margin;
      return (
        along < hole.left + inside ||
        along > hole.right - inside ||
        up < hole.bottom + margin ||
        up > hole.top - inside
      );
    });
  }

  /** The same place, or beside the door if one is there. */
  besideDoors(along, up) {
    for (const door of this.doorways) {
      const left = door.left - FROM_DOOR;
      const right = door.right + FROM_DOOR;
      if (up < door.top + 0.2 && along > left && along < right) {
        return along < (door.left + door.right) / 2 ? left : right;
      }
    }

    return along;
  }

  // ---------- what grows

  addStem(number) {
    const { chances, foot, house, root, top } = this;
    const side = number - 1;
    const end = top * (0.95 - number * 0.2);
    let along = root + side * 0.07;
    for (let up = foot; up < end; up += 0.3) {
      const nextUp = up + 0.3;
      const fork = side * (0.06 + Math.min(0.5, (nextUp - foot) * 0.1));
      const wander = this.middleAt(nextUp) + fork + (chances.random() - 0.5) * 0.1;
      const next = this.besideDoors(wander, nextUp);
      const radius = (0.03 - number * 0.006) * (1 - (0.6 * (up - foot)) / (top - foot));
      house.front.tube([along, up, 0.035], [next, nextUp, 0.035], radius, BARK, 5);
      along = next;
    }
  }

  addLeaf([along, up, out], size, color, picture, count = 1) {
    const { left, right } = this.house;
    const onWall = Math.min(right - 0.05, Math.max(left + 0.05, along));
    this.house.addLeaf([onWall, up, out], size, color, picture, count, this.outwards);
  }

  /** A carpet that hugs the wall: a dark layer, and a lighter one that stands out in the middle. */
  addLeaves() {
    const { chances, colors, foot, top } = this;
    for (let height = foot + 0.55; height < top + 0.35; height += 0.2) {
      const spread = this.spreadAt(height);
      const middle = this.middleAt(height);
      for (let place = middle - spread; place <= middle + spread + 0.05; place += 0.24) {
        const along = place + (chances.random() - 0.5) * 0.18;
        const up = height + (chances.random() - 0.5) * 0.16;
        const fullness = spread ? 1 - Math.abs(place - middle) / (spread + 0.1) : 0;
        if (chances.random() > 0.35 + fullness * 1.3 || !this.isFree(along, up, 0.1)) {
          continue;
        }

        this.addLeaf([along, up, 0.055], 0.2 + chances.random() * 0.05, colors.deep, 'ivy');
        const above = [
          along + (chances.random() - 0.5) * 0.12,
          up + (chances.random() - 0.5) * 0.1,
          0.1 + fullness * (0.07 + chances.random() * 0.13),
        ];
        const size = 0.2 + chances.random() * 0.07;
        this.addLeaf(above, size, chances.pick(colors.leaves), 'ivy');
      }
    }
  }

  addHangingStrands() {
    const { chances, colors, foot, house, top } = this;
    for (let i = 0; i < 5 + Math.round(house.width); i++) {
      const up = top - chances.random() * (top - foot - 1.6) * 0.8;
      const spread = this.spreadAt(up);
      const along = this.middleAt(up) + (chances.random() * 2 - 1) * spread;
      if (this.isFree(along, up - 0.3, -0.05) && this.isFree(along, up - 0.55, -0.05)) {
        const place = [along, up - 0.32, 0.16 + chances.random() * 0.1];
        const size = 0.24 + chances.random() * 0.12;
        this.addLeaf(place, size, chances.pick(colors.leaves), 'strand');
      }
    }
  }

  addBlossoms() {
    const { chances, foot, top } = this;
    for (let i = 0; i < 34; i++) {
      const up = top - chances.random() * chances.random() * (top - foot) * 0.62;
      const spread = this.spreadAt(up) * 1.05;
      const along = this.middleAt(up) + (chances.random() * 2 - 1) * spread;
      if (this.isFree(along, up, 0.1)) {
        const place = [along, up, 0.2 + chances.random() * 0.18];
        const size = 0.13 + chances.random() * 0.09;
        this.addLeaf(place, size, chances.pick(BLOSSOMS), 'bloom', 2);
      }
    }
  }
}

export { addClimbingPlant };
