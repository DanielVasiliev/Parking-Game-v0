// How a crown grows: buds are scattered where the crown will be, and the wood grows step by step
// towards the buds that are nearest, until each is reached. Boughs find their own way like this and
// share out the space as in a real tree.

const T = THREE;
const STEP = 0.24; // metres that a twig grows at a time
const REACHED = 0.42; // metres; a bud this near to wood is used up
const LONGEST = 70; // steps
const TIP = 0.009; // metres, the thickness of the last twigs

/** Points in "lobes" ([x, y, z, radius, flatness]), most of them towards the outside. */
function scatterBuds(lobes, count, random) {
  const volume = lobes.reduce((total, [, , , radius]) => total + radius ** 2, 0);
  return lobes.flatMap(([x, y, z, radius, flatness = 1]) =>
    Array.from({ length: Math.round((count * radius ** 2) / volume) }, () => {
      const up = random() * 2 - 1;
      const angle = random() * Math.PI * 2;
      const out = radius * Math.pow(random(), 0.4);
      const wide = Math.sqrt(1 - up * up) * out;
      return new T.Vector3(
        x + Math.cos(angle) * wide,
        y + up * out * flatness,
        z + Math.sin(angle) * wide,
      );
    }),
  );
}

function nearestNode(nodes, bud) {
  let best = null;
  let shortest = Infinity;
  for (const node of nodes) {
    const distance = node.place.distanceToSquared(bud);
    if (distance < shortest) {
      shortest = distance;
      best = node;
    }
  }

  return { best, distance: Math.sqrt(shortest) };
}

/**
 * Lets the trunk (a list of points) branch out into the lobes. Gives back all pieces of wood, from
 * the root to the tips: { place, parent, children, radius }.
 */
function growCrown({ base, budCount, lobes, random, trunk }) {
  const nodes = [];
  const addNode = (place, parent) => {
    const node = { place, parent, children: [], radius: TIP, tips: 0 };
    parent?.children.push(node);
    nodes.push(node);
    return node;
  };

  trunk.reduce((parent, place) => addNode(place, parent), null);
  const stem = nodes.length;
  // For each bud the wood that is nearest. Only new wood can be nearer.
  let buds = scatterBuds(lobes, budCount, random).map((place) => ({
    place,
    ...nearestNode(nodes.slice(Math.floor(stem * 0.55)), place),
  }));
  for (let step = 0; step < LONGEST && buds.length; step++) {
    const pulls = new Map();
    for (const { best, place } of buds) {
      const pull = pulls.get(best) || pulls.set(best, new T.Vector3()).get(best);
      pull.add(place.clone().sub(best.place).normalize());
    }

    const grown = [];
    for (const [node, pull] of pulls) {
      const way = node.parent ? node.place.clone().sub(node.parent.place).normalize() : pull;
      pull.normalize().addScaledVector(way, 0.35);
      pull.x += (random() - 0.5) * 0.45;
      pull.y += (random() - 0.4) * 0.35;
      pull.z += (random() - 0.5) * 0.45;
      const place = node.place.clone().addScaledVector(pull.normalize(), STEP);
      grown.push(addNode(place, node));
    }

    for (const bud of buds) {
      const { best, distance } = nearestNode(grown, bud.place);
      if (distance < bud.distance) {
        Object.assign(bud, { best, distance });
      }
    }

    buds = buds.filter(({ distance }) => distance > REACHED);
  }

  thicken(nodes, base);
  return nodes;
}

/** A bough is as thick as all twigs on it need. "base" is the radius of the trunk at its foot. */
function thicken(nodes, base) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    node.tips = Math.max(1, node.tips);
    if (node.parent) {
      node.parent.tips += node.tips;
    }
  }

  const power = Math.log(base / TIP) / Math.log(nodes[0].tips);
  for (const node of nodes) {
    node.radius = TIP * Math.pow(node.tips, power);
  }
}

/** The wood cut into limbs, each a list of nodes that runs on along the thickest twig. */
function limbsOf(nodes) {
  const limbs = [];
  const starts = [[nodes[0]]];
  while (starts.length) {
    const limb = starts.pop();
    let node = limb[limb.length - 1];
    while (node.children.length) {
      const [next, ...others] = [...node.children].sort((a, b) => b.tips - a.tips);
      const fork = node;
      others.forEach((other) => starts.push([fork, other]));
      limb.push(next);
      node = next;
    }

    limbs.push(limb);
  }

  return limbs;
}

export { growCrown, limbsOf };
