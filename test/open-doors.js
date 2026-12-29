// node test/open-doors.js : doors really open in the picture. Looks at one door of each kind on the real
// page, shut and then open, and checks that the picture of it changes and that it shuts again.

import { REPOSITORY, launch, openGame, serve } from './support/browser.js';

const LEAST_CHANGE = 0.1; // of the points around the handle; before version 126 huts had 0
let failures = 0;

function check(passed, text) {
  if (!passed) {
    failures++;
  }

  console.log((passed ? 'ok   ' : 'FAIL ') + text);
}

/** Runs in the page: how much of the picture of each door changes when it is open, and shut again. */
async function lookAtDoors() {
  const { game } = window;
  game.paused = true;
  const { camera, car, gl, scene, town, traffic } = game;
  const doors = town.movingDoors;
  const homes = traffic.errands.places.filter(({ type }) => type === 'home');
  const kinds = {
    'a house door': homes.find(({ door }) => !door.isShop && !door.isPlanked),
    'the door of a hut': homes.find(({ door }) => door.isPlanked),
    'the door of a coffee shop': homes.find(({ door }) => door.isShop),
    'a shop door': traffic.errands.places.find(({ type }) => type === 'shop'),
  };
  const SIZE = 64;
  const sheet = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const paper = sheet.getContext('2d', { willReadFrequently: true });
  const lookAt = ({ n, x, z }) => {
    const ground = car.world.ground(x + n[0], z + n[1]);
    const eye = camera.position.set(x + n[0] * 3, ground + 1.6, z + n[1] * 3);
    town.update(1, eye, eye);
    camera.lookAt(x, ground + 1.1, z);
    camera.fov = 20;
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
    paper.drawImage(gl.domElement, 0, 0, SIZE, SIZE);
    return paper.getImageData(0, 0, SIZE, SIZE).data;
  };

  const difference = (one, other) => {
    let changed = 0;
    for (let i = 0; i < one.length; i += 4) {
      const apart = [0, 1, 2].map((k) => Math.abs(one[i + k] - other[i + k]));
      changed += Math.max(...apart) > 12 ? 1 : 0;
    }

    return changed / (SIZE * SIZE);
  };

  const swing = (place, isWanted) => {
    for (let time = 0; time < 1.5; time += 0.05) {
      doors.update([Object.assign(place, { wanted: isWanted })], 0.05);
    }
  };

  return Object.entries(kinds).map(([name, place]) => {
    const shut = lookAt(place);
    swing(place, true);
    const open = lookAt(place);
    swing(place, false);
    return { name, opened: difference(shut, open), left: difference(shut, lookAt(place)) };
  });
}

const server = await serve(REPOSITORY);
const browser = await launch();
const { page, problems } = await openGame(browser, server.url, {
  viewport: { width: 256, height: 256 },
});
for (const { left, name, opened } of await page.evaluate(lookAtDoors)) {
  const percent = `${Math.round(opened * 100)}% of its picture changes`;
  check(opened > LEAST_CHANGE, `${name} opens: ${percent}`);
  check(left < 0.02, `${name} shuts again`);
}

check(!problems.length, `no errors on the page ${problems.join('; ')}`);
await browser.close();
server.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
