// The canvas everything is drawn on, how sharp it is, and the faded film look over it all.

import { finishFilm } from '../picture/film-finish.js';
import { quality } from '../picture/photo-textures.js';
import { saveSettings, settings } from './settings.js';
import { game } from './state.js';

// "ratio" caps how many real pixels are drawn per screen pixel.
const LEVELS = {
  auto: {
    name: 'Auto',
    note: 'Sharp, and eases off if your device slows down',
    ratio: 1.75,
    film: true,
    relief: true,
    shadow: 2048,
    sharp: 8,
    eases: true,
  },
  low: {
    name: 'Low',
    note: 'Flat surfaces and simple shadows, for older phones',
    ratio: 1,
    film: false,
    relief: false,
    shadow: 1024,
    sharp: 2,
  },
  medium: {
    name: 'Medium',
    note: 'Cracks and stones catch the light',
    ratio: 1.5,
    film: true,
    relief: true,
    shadow: 2048,
    sharp: 8,
  },
  high: {
    name: 'High',
    note: 'Full screen sharpness and the finest shadows',
    ratio: 3,
    film: true,
    relief: true,
    shadow: 4096,
    sharp: 16,
  },
};

// Faded, slightly yellow film look, added to the end of every material.
THREE.ShaderChunk.colorspace_pars_fragment += `
  vec3 faded(vec3 c) {
    vec3 k = min(c, 1.);
    float l = dot(k, vec3(.3, .59, .11));
    k = mix(k, vec3(l) * vec3(1.085, .99, .83), .28);
    k = mix(k, k * k * (3. - 2. * k), .22);
    return k * vec3(1.012, .966, .885) * .975 + vec3(.032, .028, .021);
  }
`;
THREE.ShaderChunk.colorspace_fragment += '\ngl_FragColor.rgb = faded(gl_FragColor.rgb);';

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('view'),
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.12, 900);

let pixelRatio;
let hasFilmFinish;
let isTooSlow = false; // Auto has found this device too slow for the full look

function applyLevel() {
  const level = LEVELS[settings.level === 'auto' && isTooSlow ? 'low' : settings.level];
  hasFilmFinish = level.film;
  pixelRatio = Math.min(devicePixelRatio || 1, level.ratio);
  Object.assign(quality, {
    relief: level.relief,
    sharp: Math.min(level.sharp, renderer.capabilities.getMaxAnisotropy()),
    shadow: Math.min(level.shadow, renderer.capabilities.maxTextureSize),
  });
}

function chooseLevel(level) {
  settings.level = level;
  applyLevel();
  saveSettings();
}

/** The town has to be built again when this changes. */
const levelKey = () => settings.level + isTooSlow;

function fitToWindow() {
  if (game.loading) {
    return; // the old picture stays; build-town.js calls this when it is done
  }

  const isUpright = innerWidth < innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = isUpright ? 66 : 50;
  camera.updateProjectionMatrix();
}

let frames = 0;
let frameTime = 0; // seconds, a running average

/** Called after each frame. Auto draws fewer pixels on a slow device, and in the end goes to Low. */
function easeOffIfSlow(seconds) {
  if (document.visibilityState !== 'visible' || ++frames <= 20) {
    return;
  }

  frameTime = frameTime * 0.95 + seconds * 0.05;
  if (!LEVELS[settings.level].eases || frames <= 90 || frameTime <= 0.027 || isTooSlow) {
    return;
  }

  if (pixelRatio > 0.8) {
    pixelRatio *= 0.82;
  } else {
    isTooSlow = true;
    applyLevel();
  }

  frames = 0;
  fitToWindow();
}

/** The first frames after building the town are always slow and don't count. */
function restartFrameCount() {
  frames = 0;
}

/** Soft leaf edges leave holes in the picture's alpha, through which the page would shine. */
function closeHoles() {
  const context = renderer.getContext();
  context.colorMask(false, false, false, true);
  context.clearColor(0, 0, 0, 1);
  context.clear(context.COLOR_BUFFER_BIT);
  context.colorMask(true, true, true, true);
}

/** Glow around lights, and film grain. */
function addFilmFinish() {
  if (!hasFilmFinish) {
    return;
  }

  if (game.town.isDark) {
    finishFilm(renderer, { glow: 0.3, wideGlow: 0.3, from: 0.76 });
  } else if (game.pick.weather === 'snow') {
    finishFilm(renderer, { glow: 0.05, wideGlow: 0.03, from: 0.8 });
  } else {
    finishFilm(renderer, { glow: 0.16, wideGlow: 0.1, from: 0.76 });
  }
}

if (!LEVELS[settings.level]) {
  settings.level = 'auto';
}

applyLevel();
addEventListener('resize', fitToWindow);
fitToWindow();

export {
  LEVELS,
  renderer,
  scene,
  camera,
  chooseLevel,
  levelKey,
  fitToWindow,
  easeOffIfSlow,
  restartFrameCount,
  closeHoles,
  addFilmFinish,
};
