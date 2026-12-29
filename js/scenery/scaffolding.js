// A house that is being repaired: steel tubes and planks in front of it, a ladder, canvas against
// the dust, a pulley, and what the masons need. Built around the middle of its foot: x along the
// wall, z out from it. The place comes from town/scaffolding.js.

import { dice } from '../numbers.js';
import { Shapes, placeAt } from '../picture/shapes.js';
import { DECK_HEIGHT, DEPTH } from '../town/scaffolding.js';
import { washing } from './washing.js';

const T = THREE;
const DECKS = 4;
const TOP = DECK_HEIGHT * DECKS + 0.35;
const POSTS = [0.28, DEPTH]; // how far out the inner and the outer posts stand
const STEEL = ['#7d7a72', '#86817a', '#726c62', '#8a7a68'];
const PLANKS = ['#a08258', '#93764f', '#ab8f66', '#86694a'];
const BRICKS = ['#a5583e', '#b06a4c', '#96503a', '#b87a58'];
const CANVAS = ['#b3a37f', '#a89a78', '#bdb08e'];
const RUST = '#6d4a36';
const LADDER = '#8d6c45';
const RUNG = '#94744d';
const UP = new T.Vector3(0, 1, 0);

const at = (x, y, z) => new T.Vector3(x, y, z);

class Scaffolding {
  constructor(city, site) {
    this.city = city;
    this.site = site;
    this.width = site.w;
    this.random = dice(4127);
    this.shapes = new Shapes();
    this.foot = city.ground(site.x + site.n[0] * 0.8, site.z + site.n[1] * 0.8);
    this.turn = Math.atan2(site.n[0], site.n[1]);
    const bays = Math.round(this.width / 2);
    this.posts = Array.from(
      { length: bays + 1 },
      (_, i) => -this.width / 2 + (this.width * i) / bays,
    );
  }

  build(material) {
    const { foot, random, shapes, site, turn } = this;
    const group = new T.Group();
    group.position.set(site.x, foot, site.z);
    group.rotation.y = turn;
    this.addTubes();
    this.addRails();
    this.addBraces();
    this.addDecks();
    this.addLadders();
    this.addPulley();
    this.addThingsOnDecks();
    this.addThingsOnGround();
    shapes.madeOf();
    const mesh = new T.Mesh(shapes.geometry(), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh, ...this.makeCanvas(random));
    return group;
  }

  /** One of a few tones. */
  any(tones) {
    return tones[Math.floor(this.random() * tones.length)];
  }

  /** The height of the ground at a place, from the foot of the scaffolding. */
  groundAt(x, z) {
    const sin = Math.sin(this.turn);
    const cos = Math.cos(this.turn);
    const { site } = this;
    return this.city.ground(site.x + x * cos + z * sin, site.z - x * sin + z * cos) - this.foot;
  }

  /** The place for the ladder up to a deck: at one end, then at the other. */
  ladderAt(deck) {
    return deck % 2 ? this.width / 2 - 1.05 : -this.width / 2 + 1.05;
  }

  tube(from, to, radius = 0.024, color = this.any(STEEL)) {
    const along = to.clone().sub(from);
    const length = along.length();
    const turn = new T.Quaternion().setFromUnitVectors(UP, along.normalize());
    const middle = from.clone().add(to).multiplyScalar(0.5);
    this.shapes.add(
      new T.CylinderGeometry(radius, radius, length, 7),
      color,
      new T.Matrix4().makeRotationFromQuaternion(turn).setPosition(middle),
    );
  }

  /** The rusty joint where two tubes meet. */
  joint(x, y, z) {
    this.shapes.box(x, y, z, 0.075, 0.085, 0.075, RUST);
  }

  /** Posts, and tubes along and across under every deck. */
  addTubes() {
    const { posts, random, shapes, width } = this;
    shapes.madeOf('metal');
    for (const x of posts) {
      for (const z of POSTS) {
        const ground = this.groundAt(x, z);
        const isOuter = z > 1;
        this.tube(at(x, ground, z), at(x, isOuter ? TOP + random() * 0.5 : TOP - 0.5, z));
        shapes.box(x, ground + 0.012, z, 0.16, 0.024, 0.16, RUST);
      }
    }

    for (let deck = 0; deck <= DECKS; deck++) {
      const y = deck ? deck * DECK_HEIGHT - 0.07 : 0.22;
      for (const z of POSTS) {
        this.tube(
          at(-width / 2 - 0.25 - random() * 0.2, y, z),
          at(width / 2 + 0.25 + random() * 0.2, y, z),
        );
        for (const x of posts) {
          this.joint(x, y, z);
        }
      }

      for (const x of posts) {
        this.tube(at(x, y + 0.05, 0.08), at(x, y + 0.05, DEPTH + 0.18 + random() * 0.12));
      }
    }
  }

  /** Two hand rails on each deck. */
  addRails() {
    const end = this.width / 2 + 0.15;
    for (let deck = 1; deck <= DECKS; deck++) {
      for (const height of [0.5, 1]) {
        const y = deck * DECK_HEIGHT + height;
        if (y >= TOP + 0.2) {
          continue;
        }

        this.tube(at(-end, y, DEPTH), at(end, y, DEPTH), 0.02);
        for (const x of this.posts) {
          this.joint(x, y, DEPTH);
        }
      }
    }
  }

  /** Slanting tubes in every other bay. */
  addBraces() {
    const { posts } = this;
    const z = DEPTH + 0.05;
    for (let deck = 0; deck < DECKS; deck++) {
      for (let bay = deck % 2; bay < posts.length - 1; bay += 2) {
        this.tube(
          at(posts[bay], deck * DECK_HEIGHT + 0.1, z),
          at(posts[bay + 1], (deck + 1) * DECK_HEIGHT - 0.15, z),
          0.02,
        );
      }
    }
  }

  /** Loose planks, no two alike, with a gap for the ladder, and a board along the edge. */
  addDecks() {
    const { random, shapes, width } = this;
    shapes.madeOf('wood');
    for (let deck = 1; deck <= DECKS; deck++) {
      for (let row = 0; row < 4; row++) {
        const z = 0.36 + row * 0.235;
        for (let x = -width / 2 - 0.1; x < width / 2 - 0.2;) {
          const end = x + Math.min(width / 2 + 0.2 - x, 2 + random() * 2);
          this.addPlank(deck, x, end, z, row < 2);
          x = end;
        }
      }
    }

    for (let deck = 1; deck <= DECKS; deck++) {
      const y = deck * DECK_HEIGHT + 0.11;
      shapes.box(0, y, DEPTH - 0.045, width + 0.2, 0.18, 0.025, this.any(PLANKS));
    }
  }

  addPlank(deck, from, to, z, isBesideLadder) {
    const { random, shapes } = this;
    const gap = this.ladderAt(deck);
    const add = (start, end) => {
      if (end - start > 0.15) {
        shapes.box(
          (start + end) / 2,
          deck * DECK_HEIGHT + random() * 0.012,
          z,
          end - start - 0.015,
          0.042,
          0.222,
          this.any(PLANKS),
          (random() - 0.5) * 0.012,
        );
      }
    };

    if (isBesideLadder && from < gap + 0.4 && to > gap - 0.4) {
      add(from, gap - 0.4);
      add(gap + 0.4, to);
    } else {
      add(from, to);
    }
  }

  addLadders() {
    const RUNGS = 9;
    for (let deck = 0; deck < DECKS; deck++) {
      const x = this.ladderAt(deck + 1);
      const foot = at(x, deck ? deck * DECK_HEIGHT + 0.02 : this.groundAt(x, 0.7), 0.92);
      const top = at(x, (deck + 1) * DECK_HEIGHT + 0.85, 0.36);
      const along = top.clone().sub(foot);
      const beside = (point, side) => point.clone().add(at(side, 0, 0));
      for (const side of [-0.19, 0.19]) {
        this.tube(beside(foot, side), beside(top, side), 0.026, LADDER);
      }

      for (let i = 0; i < RUNGS; i++) {
        const middle = foot.clone().addScaledVector(along, (i + 0.6) / RUNGS);
        this.tube(beside(middle, -0.2), beside(middle, 0.2), 0.015, RUNG);
      }
    }
  }

  /** A beam with a pulley, the rope and a bucket on its way up. */
  addPulley() {
    const x = this.width / 2 - 0.35;
    const y = TOP + 0.1;
    const wheel = DEPTH + 0.7;
    const bucket = DEPTH + 0.6;
    this.shapes.madeOf('metal');
    this.tube(at(x, y, 0.1), at(x, y, DEPTH + 0.85), 0.028);
    this.shapes.disc(x, y - 0.13, wheel, 0.1, 0.035, '#4d4a45', 'x', 14);
    for (const [side, end] of [
      [-0.1, 3.1],
      [0.1, 0.9],
    ]) {
      this.tube(at(x, y - 0.13, wheel + side), at(x, end, wheel + side), 0.009, '#b7a47c');
    }

    this.shapes
      .add(new T.CylinderGeometry(0.15, 0.115, 0.26, 12, 1), '#5c5f5b', placeAt(x, 2.86, bucket))
      .add(new T.TorusGeometry(0.14, 0.006, 4, 12, Math.PI), '#3a3a37', placeAt(x, 2.98, bucket));
  }

  bricks(x, y, z, columns, layers) {
    const { random, shapes } = this;
    shapes.madeOf('stone');
    for (let layer = 0; layer < layers; layer++) {
      for (let i = 0; i < columns; i++) {
        shapes.box(
          x + i * 0.13 + random() * 0.01,
          y + 0.035 + layer * 0.066,
          z + (random() - 0.5) * 0.02,
          0.118,
          0.058,
          0.25,
          this.any(BRICKS),
          (random() - 0.5) * 0.05,
        );
      }
    }
  }

  bucket(x, y, z) {
    this.shapes
      .madeOf('metal')
      .add(new T.CylinderGeometry(0.14, 0.11, 0.24, 12), '#62645f', placeAt(x, y + 0.12, z))
      .disc(x, y + 0.238, z, 0.125, 0.01, '#b9b2a2', 'y', 12);
  }

  sack(x, y, z, turn) {
    const shape = new T.SphereGeometry(0.26, 9, 6).scale(1.25, 0.42, 0.85);
    this.shapes.madeOf('cloth').add(shape, '#c9bda2', placeAt(x, y + 0.1, z, 0, turn));
  }

  addThingsOnDecks() {
    const deck = (number) => DECK_HEIGHT * number + 0.03;
    this.bricks(-1.6, deck(1), 1.0, 4, 3);
    this.bucket(0.9, deck(1), 0.95);
    this.bucket(-2.4, deck(2), 0.9);
    this.sack(1.5, deck(2), 0.98, 0.2);
    this.bricks(2.2, deck(3), 1.0, 3, 2);
  }

  /** A tub for the mortar, sacks of lime, bricks and spare planks. */
  addThingsOnGround() {
    const { random, shapes, width } = this;
    this.addTub(-width / 2 + 1.1, this.groundAt(-width / 2 + 1.2, 2), 2.15);
    for (const [x, y, turn] of [
      [0, 0, 0.1],
      [0.52, 0, -0.12],
      [0.24, 0.19, 0.06],
    ]) {
      this.sack(1.6 + x, this.groundAt(1.8, 1.75) + y, 1.8, turn);
    }

    this.bricks(-0.4, this.groundAt(0, 1.8), 1.75, 6, 5);
    shapes.madeOf('wood');
    for (let i = 0; i < 4; i++) {
      shapes.box(
        0.2 + random() * 0.15,
        this.groundAt(0.2, 0.75) + 0.03 + i * 0.045,
        0.72 + (i % 2) * 0.1,
        3.1 + random() * 0.4,
        0.04,
        0.2,
        this.any(PLANKS),
        (random() - 0.5) * 0.04,
      );
    }
  }

  addTub(x, y, z) {
    const { shapes } = this;
    shapes.madeOf('wood');
    for (const [right, back, width, length] of [
      [0, -0.36, 1.25, 0.035],
      [0, 0.36, 1.25, 0.035],
      [-0.62, 0, 0.035, 0.72],
      [0.62, 0, 0.035, 0.72],
    ]) {
      shapes.box(x + right, y + 0.13, z + back, width, 0.26, length, '#8a7150');
    }

    const heap = new T.SphereGeometry(0.3, 10, 6, 0, 7, 0, 1.4).scale(1.4, 0.5, 0.9);
    shapes.madeOf('stone').box(x, y + 0.15, z, 1.2, 0.02, 0.68, '#b0a897');
    shapes.add(heap, '#b8b09e', placeAt(x + 0.12, y + 0.13, z));
    this.bucket(x + 0.95, y, z + 0.15);
  }

  /** Canvas tied to the rails on the upper floors, against the dust. */
  makeCanvas(random) {
    const { width } = this;
    return [
      { x: -width / 2 + 0.12, deck: 3, wide: 1.75 },
      { x: -width / 2 + 2.05, deck: 4, wide: 1.85 },
      { x: 0.15, deck: 3, wide: 1.75 },
      { x: width / 2 - 1.95, deck: 4, wide: 1.7 },
    ].map(({ x, deck, wide }) => {
      const canvas = washing('sheet', wide, random, this.any(CANVAS));
      canvas.scale.y = 1.35;
      canvas.position.set(x, deck * DECK_HEIGHT + (deck === DECKS ? 0.95 : 1), DEPTH + 0.05);
      return canvas;
    });
  }
}

/** The scaffolding for a "site" from town/scaffolding.js, as one group. */
const makeScaffolding = (city, site, material) => new Scaffolding(city, site).build(material);

export { makeScaffolding };
