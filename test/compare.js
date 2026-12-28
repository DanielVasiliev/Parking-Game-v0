// Compares the game in this folder with an older version of it, both in the real page and with the
// same dice and controls: every shape and colour in the town, where everyone is during a drive and
// after a crash, each sound, and pictures. For changes to the code that should not change the game.
//
//     node test/compare.js                  against origin/main
//     node test/compare.js <branch, tag or commit> [folder for the pictures]

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPOSITORY, launch, openGame, serve } from './support/browser.js';
import { fixChance, playScene } from './support/scene.js';

// "controls": 'route' follows the marked way, 'crash' drives straight on at full speed into
// whatever is there.
const SCENES = [
  {
    name: 'home-noon-clear',
    pick: { car: 'city65', time: 'noon', weather: 'clear' },
    controls: 'route',
  },
  {
    name: 'delivery-sunset-rain',
    pick: { car: 'truck64', time: 'sunset', weather: 'rain' },
    controls: 'route',
  },
  {
    name: 'home-night-snow',
    pick: { car: 'city65', time: 'night', weather: 'snow' },
    controls: 'crash',
  },
  {
    name: 'delivery-sunrise-fog',
    pick: { car: 'truck64', time: 'sunrise', weather: 'fog' },
    controls: 'crash',
  },
];
const PICTURE = /^data:image\/png;base64,/;

function unpackVersion(version) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'parking-game-'));
  const archive = execFileSync('git', ['archive', version], {
    cwd: REPOSITORY,
    maxBuffer: 2 ** 30,
  });
  execFileSync('tar', ['-x', '-C', folder], { input: archive });
  return folder;
}

/** Recordings of older versions are kept, so that comparing with the same version again takes half the time. */
async function recordOnce(browser, version, folder, scene) {
  const commit = execFileSync('git', ['rev-parse', version], {
    cwd: REPOSITORY,
    encoding: 'utf8',
  }).trim();
  const method = digest([scene, String(playScene), String(fixChance)]);
  const file = path.join(os.tmpdir(), 'parking-game-recordings', `${commit}-${method}.json`);
  if (fs.existsSync(file)) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }

  const recording = await record(browser, folder, scene);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(recording));
  return recording;
}

/** The driver for scenes along the route. */
async function addPilot(page, folder) {
  const before91 = path.join(folder, 'js/pilot.js');
  if (fs.existsSync(before91)) {
    await page.addScriptTag({ path: before91 });
    return;
  }

  await page.evaluate(async () => {
    window.Pilot = (await import('/test/support/pilot.js')).Pilot;
  });
}

async function record(browser, folder, scene) {
  const server = await serve(folder);
  const game = await openGame(browser, server.url, {
    prepare: fixChance,
    viewport: { width: 600, height: 420 },
  });
  try {
    await addPilot(game.page, folder);
    return { ...(await game.page.evaluate(playScene, scene)), problems: game.problems };
  } finally {
    await game.close();
    server.close();
  }
}

const digest = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 10);

/** The start screen shows the version number, which is meant to change. */
const withoutVersion = (list) =>
  list.map((entry) => (typeof entry === 'string' ? entry.replace(/Version \d+/, '') : entry));

/** Names what differs between two recordings of a scene. */
function differences(before, after) {
  const found = [];
  if (after.problems.length) {
    found.push(`errors on the page: ${after.problems.slice(0, 3).join(' | ')}`);
  }

  for (const part of ['shapes', 'moments', 'sounds', 'texts']) {
    const [old, now] = [before[part], after[part]].map(withoutVersion);
    if (digest(old) === digest(now)) {
      continue;
    }

    const at = old.findIndex((entry, i) => JSON.stringify(entry) !== JSON.stringify(now[i]));
    const show = (entry) => (JSON.stringify(entry) ?? 'nothing').slice(0, 300);
    found.push(
      `${part} (${old.length} before, ${now.length} now), number ${at}:\n       ${show(old[at])}\n       ${show(now[at])}`,
    );
  }

  const changed = after.pictures.filter((picture, i) => picture !== before.pictures[i]).length;
  if (changed) {
    found.push(`${changed} of ${after.pictures.length} pictures`);
  }

  return found;
}

function savePictures(folder, name, side, pictures) {
  pictures.forEach((picture, i) => {
    fs.writeFileSync(
      path.join(folder, `${name}-${i + 1}-${side}.png`),
      picture.replace(PICTURE, ''),
      'base64',
    );
  });
}

async function main() {
  const [version = 'origin/main', pictureFolder = path.join(os.tmpdir(), 'parking-game-pictures')] =
    process.argv.slice(2);
  const oldFolder = unpackVersion(version);
  fs.mkdirSync(pictureFolder, { recursive: true });
  const browser = await launch();
  let failed = 0;

  await Promise.all(
    SCENES.map(async (scene) => {
      const before = await recordOnce(browser, version, oldFolder, scene);
      const after = await record(browser, REPOSITORY, { ...scene, controls: before.controls });
      savePictures(pictureFolder, scene.name, 'before', before.pictures);
      savePictures(pictureFolder, scene.name, 'after', after.pictures);
      const found = differences(before, after);
      if (found.length) {
        failed++;
      }

      const counts = `${after.shapes.length} shapes, ${after.moments.length} moments, ${after.sounds.length} sounds, ${after.pictures.length} pictures`;
      console.log(
        found.length
          ? `FAIL ${scene.name}\n     ${found.join('\n     ')}`
          : `ok   ${scene.name}: the same ${counts}`,
      );
    }),
  );

  await browser.close();
  fs.rmSync(oldFolder, { recursive: true });
  console.log(failed ? `${failed} scenes differ. Pictures: ${pictureFolder}` : 'all the same');
  process.exitCode = failed ? 1 : 0;
}

main();
