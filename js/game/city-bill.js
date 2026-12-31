// What the player's driving costs the city, in lire of the 1960s: everything the car ran into, and
// everything that then fell or rolled into something else. The amounts are rough estimates. A new
// Fiat 500 cost about 450,000 lire. No graphics in here, so it also runs in Node for tests.

import { uprightness } from '../driving/rapier-turns.js';

const ROUNDED_TO = 500; // lire
const SCRATCH = 0.5; // metres per second: a softer touch leaves nothing to repair
const HARDEST = 12; // metres per second: beyond that nothing gets more expensive
const PUSHED_CAR = 12000; // a parked car that another one was shoved into
const MOVED = 0.3; // metres: whatever only shook a little is not on the bill
const TIPPED = 0.8; // uprightness, 1 is upright

// Knocked over: one, several, and lire for each.
const THINGS = {
  stall: ['market stall', 'market stalls', 60000],
  scooter: ['scooter', 'scooters', 45000],
  bike: ['bicycle', 'bicycles', 20000],
  bicycle: ['bicycle', 'bicycles', 20000],
  pot: ['flower pot', 'flower pots', 2000],
  table: ['table', 'tables', 8000],
  chair: ['chair', 'chairs', 2500],
  crate: ['crate', 'crates', 1500],
  board: ['sign board', 'sign boards', 3000],
  bench: ['bench', 'benches', 15000],
  bin: ['bin', 'bins', 3000],
  barrier: ['barrier', 'barriers', 4000],
  warning: ['warning sign', 'warning signs', 3500],
  barrow: ['wheelbarrow', 'wheelbarrows', 6000],
  tyres: ['stack of tyres', 'stacks of tyres', 10000],
  drum: ['oil drum', 'oil drums', 4000],
  cart: ['handcart', 'handcarts', 25000],
};
// Hit but still standing: the same, with lire for each metre per second of the hit.
const REPAIRS = {
  car: ['car', 'cars', 15000],
  wall: ['wall', 'walls', 6000],
  fountain: ['fountain', 'fountains', 30000],
  bollard: ['stone post', 'stone posts', 4000],
  pole: ['lamp post', 'lamp posts', 8000],
  tree: ['tree', 'trees', 3000],
  bed: ['flower bed', 'flower beds', 3000],
  basin: ['water basin', 'water basins', 6000],
  kiosk: ['kiosk', 'kiosks', 12000],
  pump: ['petrol pump', 'petrol pumps', 20000],
  hydrant: ['fire hydrant', 'fire hydrants', 9000],
  mailbox: ['mailbox', 'mailboxes', 4000],
  booth: ['phone booth', 'phone booths', 25000],
  scaffold: ['scaffolding', 'scaffoldings', 8000],
  bus: ['bus', 'buses', 20000],
  wreck: ['car', 'cars', 15000],
  roller: ['steamroller', 'steamrollers', 5000],
};

const roundUp = (lire) => Math.ceil(lire / ROUNDED_TO) * ROUNDED_TO;

class CityBill {
  constructor() {
    this.costs = new Map(); // by obstacle: { kind, lire }
  }

  /** The player's car ran into something. A second hit on the same thing only counts if it is harder. */
  addHit({ kind, obstacle, speed }) {
    if (obstacle.mass) {
      if (obstacle.gone && THINGS[kind]) {
        this.add(obstacle, kind, THINGS[kind][2]);
      }
    } else if (REPAIRS[kind] && speed > SCRATCH) {
      this.add(obstacle, kind, REPAIRS[kind][2] * Math.min(speed, HARDEST));
    }
  }

  add(obstacle, kind, lire) {
    const before = this.costs.get(obstacle)?.lire ?? 0;
    this.costs.set(obstacle, { kind, lire: Math.max(before, roundUp(lire)) });
  }

  /** At the end of the drive: what the car did not touch itself, but something it hit did. */
  addKnockedAlong(obstacles) {
    for (const obstacle of obstacles) {
      const { kind, parked } = obstacle;
      if (this.costs.has(obstacle)) {
        continue;
      }

      if (parked && distance(obstacle, parked) > MOVED) {
        this.add(obstacle, kind, PUSHED_CAR);
      } else if (THINGS[kind] && hasFallen(obstacle)) {
        this.add(obstacle, kind, THINGS[kind][2]);
      }
    }
  }

  /** { total, items }, the most expensive kind first: [{ text: '2 chairs', lire: 5000 }, ...] */
  read() {
    const groups = new Map(); // by name, because some kinds share one
    for (const { kind, lire } of this.costs.values()) {
      const [one, several] = THINGS[kind] ?? REPAIRS[kind];
      const group = groups.get(one) ?? { one, several, count: 0, lire: 0 };
      group.count++;
      group.lire += lire;
      groups.set(one, group);
    }

    const items = [...groups.values()]
      .sort((a, b) => b.lire - a.lire)
      .map(({ one, several, count, lire }) => ({
        text: `${count} ${count === 1 ? one : several}`,
        lire,
      }));
    return { total: items.reduce((sum, { lire }) => sum + lire, 0), items };
  }
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Something from the street that was knocked over or pushed away. "prop" is where it belongs. */
function hasFallen(obstacle) {
  const { gone, pose, prop } = obstacle;
  if (!gone || !prop) {
    return false;
  }

  const [x, y, z, w] = pose?.q ?? [0, 0, 0, 1];
  return distance(obstacle, prop) > MOVED || uprightness({ x, y, z, w }) < TIPPED;
}

export { CityBill };
