// Opens the real game page in a browser, for the tests that need more than Node.js. Needs `npm
// install` once: Playwright brings the browser, and three.js is served from node_modules so that no
// internet is needed.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const REPOSITORY = path.join(import.meta.dirname, '..', '..');
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.mp3': 'audio/mpeg',
};
const SOFTWARE_GRAPHICS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

/** Serves a folder on a free port. Resolves to { url, close }. */
function serve(folder) {
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = path.join(folder, path.normalize(decodeURIComponent(pathname)));
    fs.readFile(file, (error, content) => {
      response.writeHead(error ? 404 : 200, {
        'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      });
      response.end(error ? 'Not found' : content);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() });
    });
  });
}

/**
 * The text of three.js. It draws from Math.random() to number everything it makes; here it uses
 * other dice, so that compare.js still agrees when the game makes one material more or less.
 */
function threeLibrary() {
  const file = path.join(REPOSITORY, 'node_modules/three/build/three.min.js');
  if (!fs.existsSync(file)) {
    throw new Error('three.js is missing. Run: npm install');
  }

  const ownDice = '(crypto.getRandomValues(new Uint32Array(1))[0]/2**32)';
  return fs.readFileSync(file, 'utf8').replaceAll('*Math.random()|0', `*${ownDice}|0`);
}

function launch() {
  return chromium.launch({ args: SOFTWARE_GRAPHICS });
}

/**
 * Opens the game and waits until the start screen can be used. "problems" collects every error the
 * page reports. "prepare" runs before the game loads. "online" may answer requests to other sites:
 * it gets the address and the request, and returns what route.fulfill takes, or nothing.
 */
async function openGame(browser, url, options = {}) {
  const {
    viewport = { width: 900, height: 640 },
    sharpness = 1,
    prepare,
    online = () => null,
  } = options;
  const context = await browser.newContext({ viewport, deviceScaleFactor: sharpness });
  const page = await context.newPage();
  page.setDefaultTimeout(120000); // drawing is slow without a graphics card
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });
  await page.route(/^https:\/\//, (route) => {
    const address = route.request().url();
    const answer = online(address, route.request());
    if (answer) {
      return route.fulfill(answer);
    }

    if (address.includes('three.min.js')) {
      return route.fulfill({ contentType: 'text/javascript', body: threeLibrary() });
    }

    return route.fulfill({ status: 200, body: '' });
  });
  if (prepare) {
    await page.addInitScript(prepare);
  }

  await page.goto(`${url}/index.html`);
  await page.waitForFunction(
    () => window.game && document.querySelector('.go') && !window.game.busy,
    null,
    {
      timeout: 120000,
    },
  );
  return { page, problems, close: () => context.close() };
}

export { REPOSITORY, launch, openGame, serve };
