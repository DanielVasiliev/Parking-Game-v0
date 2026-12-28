// Opens the real game page in a browser, for the tests that need more than Node.js. Needs `npm
// install` once: Playwright brings the browser, and three.js is served from node_modules so that no
// internet is needed.

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const REPOSITORY = path.join(__dirname, '..', '..');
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

function threeFile() {
  const file = path.join(REPOSITORY, 'node_modules/three/build/three.min.js');
  if (!fs.existsSync(file)) {
    throw new Error('three.js is missing. Run: npm install');
  }

  return file;
}

function launch() {
  return require('playwright').chromium.launch({ args: SOFTWARE_GRAPHICS });
}

/** Opens the game and waits until the start screen can be used. "problems" collects every error the page reports. */
async function openGame(browser, url, { viewport = { width: 900, height: 640 }, prepare } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });
  await page.route(/^https:\/\//, (route) => {
    if (!route.request().url().includes('three')) {
      return route.fulfill({ status: 200, body: '' });
    }

    return route.fulfill({ contentType: 'text/javascript', path: threeFile() });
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

module.exports = { REPOSITORY, launch, openGame, serve };
