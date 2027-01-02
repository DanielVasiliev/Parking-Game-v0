// Draws docs/map.png, the town seen from above, from the same data the game is built from
// (js/town/town.js).
//
//     node tools/map.js        needs Playwright (npm install playwright) for the picture; docs/map.svg is written without it

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { SCENARIOS } from '../js/town/city.js';
import { isInside } from '../js/town/curves.js';
import * as Plan from '../js/town/street-plan.js';
import { PLAN as P, stationFrame } from '../js/town/station-plan.js';
import { BACK, PITCH, placeOnGround } from '../js/town/training-ground.js';
import { GAUGE, STOP, TRAM, atTrack, placeAlong, tramPose } from '../js/town/tram-line.js';
import { tramLink } from '../js/town/tram-link.js';
import { tramLoop } from '../js/town/tram-loop.js';
import { tramTurn } from '../js/town/tram-route.js';

const sc = SCENARIOS[0];
const c = sc.city;
const K = 5;
const [x0, z0, x1, z1] = [-72, 0, 414, 332];
const W = (x1 - x0) * K;
const H = (z1 - z0) * K;
const foot = 150;
const X = (x) => ((x - x0) * K).toFixed(1);
const Z = (z) => ((z - z0) * K).toFixed(1);
const pts = (l) => l.map(([x, z]) => X(x) + ',' + Z(z)).join(' ');
const poly = (l, attrs) => `<polygon points="${pts(l)}" ${attrs}/>`;
const line = (l, attrs) =>
  `<polyline points="${pts(l)}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${attrs}/>`;
const dot = (x, z, r, attrs) => `<circle cx="${X(x)}" cy="${Z(z)}" r="${r * K}" ${attrs}/>`;
const box = (x, z, a, w, l, attrs) =>
  `<rect x="${(-w * K) / 2}" y="${(-l * K) / 2}" width="${w * K}" height="${l * K}" transform="translate(${X(x)} ${Z(z)}) rotate(${((a * 180) / Math.PI).toFixed(1)})" ${attrs}/>`;
const text = (x, y, s, size, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${s}</text>`;
const SHOP = {
  bar: 'Café',
  alimentari: 'Grocer',
  fiori: 'Flowers',
  sartoria: 'Tailor',
  libri: 'Books',
  frutta: 'Fruit',
  forno: 'Bakery',
  scarpe: 'Shoes',
  trattoria: 'Trattoria',
  vino: 'Wine',
  cantina: 'Winery',
  pesce: 'Fish',
  macelleria: 'Butcher',
  norcineria: 'Butcher',
  officina: 'Garage',
  gommista: 'Tyres',
  garage: 'Garage',
  falegname: 'Carpenter',
  fabbro: 'Smith',
  friggitoria: 'Fried food',
  spaccio: 'Grocer',
  osteria: 'Tavern',
  romazza: 'Coffee',
  daggia: 'Coffee gear',
  salone: 'Barber',
  barbiere: 'Barber',
  gelateria: 'Gelato',
  posta: 'Post',
  farmacia: 'Pharmacy',
  tabacchi: 'Tobacco',
  drogheria: 'Dry goods',
  ferramenta: 'Hardware',
  elettrodomestici: 'Appliances',
  calzolaio: 'Cobbler',
  abiti: 'Suits',
  orologeria: 'Watches',
  biciclette: 'Bicycles',
  tappezziere: 'Upholstery',
  cartoleria: 'Paper',
  giocattoli: 'Toys',
};
const ink = '#4a3b2c';
const road = '#e9dcbc';
const red = '#a8402f';
const out = [];
out.push(`<rect width="${W}" height="${H + foot}" fill="#efe4ca"/><g clip-path="url(#town)">`);
// the houses around the town, cut off at the edge of the data
const edge = (b) => b.some(([x, z]) => x < x0 - 20 || x > x1 + 20 || z < z0 - 20 || z > z1 + 20);
for (const b of c.blocks) {
  if (!edge(b)) {
    out.push(poly(b, 'fill="#c9b98a"'));
  }
} // gardens and yards behind the houses

out.push(`<g mask="url(#near)"><rect width="${W}" height="${H}" fill="${road}"/>`);
for (const s of c.surfaces) {
  if (s.path) {
    out.push(line(s.path, `stroke="#c9bfa8" stroke-width="${s.wide * K}" stroke-linecap="butt"`));
  }
}

for (const s of c.surfaces) {
  if (s.r) {
    out.push(
      `<ellipse cx="${X(s.x)}" cy="${Z(s.z)}" rx="${s.r[0] * K}" ry="${s.r[1] * K}" fill="#d3c094"/>`,
    );
  }
}

for (const s of c.surfaces) {
  if (!s.r && s.type === 'gravel') {
    out.push(
      `<rect x="${X(s.x0)}" y="${Z(s.z0)}" width="${(s.x1 - s.x0) * K}" height="${(s.z1 - s.z0) * K}" fill="#d3c094"/>`,
    );
  }
}

for (const w of c.walks) {
  out.push(
    poly(
      [...w.wall, ...w.kerb.slice().reverse()],
      'fill="#f6eed9" stroke="#cdbb95" stroke-width="1"',
    ),
  );
}

for (const l of c.landmarks) {
  if (l.kind === 'palazzo') {
    c.blocks = c.blocks.map((b) =>
      b.filter((p) => {
        const x = p[0] - l.x;
        const z = p[1] - l.z;
        const [a, b] = l.n;
        return Math.abs(x * b - z * a) > l.w / 2 + 0.3 || Math.abs(x * a + z * b) > l.step - 0.2;
      }),
    );
  }
} // a plain wall

for (const b of c.blocks) {
  out.push(poly(b, `fill="#cf9f6e" stroke="#8d6440" stroke-width="2.5" stroke-linejoin="round"`));
} // houses

for (const [z, l] of [
  [18.8, 15.4],
  [306, 13],
]) {
  out.push(box(150, z, 0, 1.4, l, 'fill="#cf9f6e"'));
} // where the houses around the town were cut in two

for (const b of c.blocks) {
  out.push(poly(b, 'fill="url(#tiles)"'));
}

out.push('</g>');
for (const { coat, heading, kind, length, width, x, z } of c.markings) {
  if (kind === 'zebra' && coat !== 'ghost') {
    out.push(box(x, z, heading, width, length, 'fill="#fffaf0"'));
  }
}

for (const p of c.parked) {
  out.push(
    box(
      p.x,
      p.z,
      p.heading,
      1.7,
      3.4,
      `rx="5" fill="${p.paint}" stroke="${ink}" stroke-width="1.5"`,
    ),
  );
}

const T = c.trench;
out.push(
  `<rect x="${X(T.x0 - 0.2)}" y="${Z(T.z0 - 2)}" width="${1.9 * K}" height="${(T.z1 - T.z0 + 4.5) * K}" fill="#6d4f33" stroke="${red}" stroke-width="4" stroke-dasharray="9 7"/>`,
);
for (const p of c.props) {
  if (p.type === 'tree') {
    out.push(dot(p.x, p.z, 1.7, 'fill="#7f8f58" stroke="#5c6b3e" stroke-width="2"'));
  }

  if (p.type === 'bed') {
    out.push(dot(p.x, p.z, 1.9, 'fill="#8c9b62" stroke="#5c6b3e" stroke-width="2"'));
  }

  if (p.type === 'fountain') {
    out.push(dot(p.x, p.z, 1.35, `fill="#8fb1bd" stroke="${ink}" stroke-width="2.5"`));
  }

  if (p.type === 'table') {
    out.push(dot(p.x, p.z, 0.45, 'fill="#b8483c"'));
  }
}

for (const p of c.props) {
  if (p.type === 'stall') {
    out.push(
      box(
        p.x,
        p.z,
        p.heading,
        2.6,
        1.7,
        `fill="${['#5d7a52', '#a8503c', '#b98a4e', '#5f7480'][p.cloth]}" stroke="${ink}" stroke-width="1.5"`,
      ),
    );
  }
}

// The station: its house, the platform, the track between two tunnels and the railcar.
function rails(l) {
  const { at, front: way } = stationFrame(l);
  const E = P.end;
  const bar = (o, w, more) =>
    out.push(line([at(-E, o), at(E, o)], `stroke-width="${w * K}" ${more}`));
  out.push(
    poly(
      [at(-E, 0), at(E, 0), at(E, P.wall), at(-E, P.wall)],
      'fill="#d9cba6" stroke="#8d6440" stroke-width="2.5"',
    ),
  );
  bar(P.track, 2.5, 'stroke="#8a7a5c" stroke-dasharray="3 5"');
  for (const g of [-0.75, 0.75]) {
    bar(P.track + g, 0.2, `stroke="${ink}"`);
  }

  const [x, z] = at(P.stop, P.track);
  const [u, v] = at(-14.6, -2.4);
  const [a, b] = at(6, -3.8);
  out.push(
    box(x, z, way, P.halfLength * 2, 3, `rx="8" fill="#7a4634" stroke="${ink}" stroke-width="2"`),
  );
  out.push(box(u, v, way, 12.8, 5, `fill="#b9774a" stroke="${ink}" stroke-width="3"`));
  out.push(text(X(a), +Z(b) + 7, 'Station', 20));
}

for (const l of [...c.landmarks, ...c.publicBuildings]) {
  if (l.kind === 'palazzo') {
    continue;
  }

  if (l.kind === 'station') {
    rails(l);
    continue;
  }

  const [a, b] = l.n;
  const deep = { church: 24, mostra: 4, school: 9 }[l.kind] || (l.w < 11.5 ? 10 : 14);
  const x = l.x - (a * deep) / 2;
  const z = l.z - (b * deep) / 2;
  out.push(
    box(x, z, Math.atan2(a, -b), l.w, deep, `fill="#b9774a" stroke="${ink}" stroke-width="3"`),
  );
  if (l.kind === 'church') {
    out.push(
      `<path d="M${X(x)} ${+Z(z) - 20}v40M${+X(x) - 12} ${+Z(z) - 8}h24" stroke="#fff6df" stroke-width="5"/>`,
    );
  } else {
    const rows = {
      theatre: ['Theatre'],
      office: ['Intendenza', 'di Finanza'],
      bank: ['Banco dei', 'Commerci'],
      convent: ['Convento'],
      mostra: ['Fontana'],
      police: ['Police'],
      fire: ['Fire', 'station'],
      clinic: ['Medical', 'center'],
      school: ['School'],
      middleSchool: ['Middle', 'school'],
      nursery: ['Nursery'],
      kindergarten: ['Kinder-', 'garten'],
    }[l.kind];
    rows.forEach((r, i) =>
      out.push(
        text(
          X(l.kind === 'mostra' ? x - 11 : x),
          +Z(z) + (rows.length > 1 ? -6 : 7) + (i - (rows.length - 1) / 2) * 18,
          r,
          rows.length > 1 || l.kind === 'school' || (l.w < 20 && l.kind !== 'theatre') ? 15 : 20,
          'text-anchor="middle" font-weight="bold" fill="#fff6df"',
        ),
      ),
    );
  }
}

// the tram at its last stop, with its rails as far as the map shows the street
const RAILS = 40; // metres
for (const side of [-GAUGE / 2, GAUGE / 2]) {
  const rail = Array.from({ length: RAILS }, (_, s) => atTrack(s, side));
  out.push(line(rail, `fill="none" stroke-width="${0.25 * K}" stroke="${ink}"`));
}

// the loop between the station and the market with its stops, and the tracks along the main street
for (const { track } of [tramLoop, tramLink, tramTurn]) {
  for (const side of [-GAUGE / 2, GAUGE / 2]) {
    const rail = Array.from({ length: Math.ceil(track.len) + 1 }, (_, s) =>
      placeAlong(track, Math.min(s, track.len), side),
    );
    out.push(line(rail, `fill="none" stroke-width="${0.25 * K}" stroke="${ink}"`));
  }
}

for (const { place } of tramLoop.signs) {
  out.push(dot(...place, 1.3, `fill="#fff" stroke="${ink}" stroke-width="2.5"`));
}

const tram = tramPose(STOP);
out.push(
  box(
    tram.x,
    tram.z,
    tram.heading,
    TRAM.halfWidth * 2,
    TRAM.halfLength * 2,
    `rx="5" fill="#5f7d62" stroke="${ink}" stroke-width="2"`,
  ),
);
out.push(
  text(
    X(tram.x) - 48,
    +Z(tram.z) - 12,
    'Tram',
    15,
    `text-anchor="middle" font-weight="bold" fill="${ink}"`,
  ),
);

// the gas station: the kiosk and the pumps
for (const { a, hx, hz, x, z } of c.gasStation.solids.slice(0, 2)) {
  out.push(box(x, z, a, hx * 2, hz * 2, `fill="#b9774a" stroke="${ink}" stroke-width="2.5"`));
}

out.push(
  text(
    X(c.gasStation.x + 1),
    +Z(c.gasStation.z) + 50,
    'Gas station',
    15,
    `text-anchor="middle" font-weight="bold" fill="${ink}"`,
  ),
);

// the football ground among the shacks: the earth, the lines and its name below
{
  const { far, left, near, right } = PITCH;
  const corners = [
    [left, near],
    [right, near],
    [right, far],
    [left, far],
  ];
  const half = [
    [0, near],
    [0, far],
  ];
  out.push(poly(c.trainingGround.area, `fill="#c9ab7c" stroke="${ink}" stroke-width="2"`));
  for (const line of [corners, half]) {
    out.push(poly(line.map(placeOnGround), 'fill="none" stroke="#fff8e8" stroke-width="2"'));
  }

  const [x, z] = placeOnGround([0, BACK]);
  out.push(
    text(
      X(x),
      +Z(z) + 22,
      'Football ground',
      15,
      `text-anchor="middle" font-weight="bold" fill="${ink}"`,
    ),
  );
}

for (const q of c.stairs) {
  const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
  const u = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
  const w = q.wide / 2;
  for (let s = 3; s < L - 3; s += 1.7) {
    const x = q.a[0] + u[0] * s;
    const z = q.a[1] + u[1] * s;
    out.push(
      line(
        [
          [x + u[1] * w, z - u[0] * w],
          [x - u[1] * w, z + u[0] * w],
        ],
        'stroke="#a08a68" stroke-width="2.5"',
      ),
    );
  }
}

for (const a of c.arches) {
  out.push(
    line(
      [a.a, a.b],
      `stroke="#8d6440" stroke-width="${a.deep * K}" stroke-opacity=".55" stroke-linecap="butt"`,
    ),
  );
}

out.push(
  line(sc.path, 'stroke="#fff6df" stroke-width="11" stroke-opacity=".9"'),
  line(sc.path, `stroke="${red}" stroke-width="6"`),
);
{
  const j = SCENARIOS[1];
  const D = j.bay;
  out.push(
    line(j.path, 'stroke="#fff6df" stroke-width="11" stroke-opacity=".9"'),
    line(j.path, `stroke="#3f6f8f" stroke-width="6"`),
    box(
      D.x,
      D.z,
      D.heading,
      D.width,
      D.length,
      `fill="#3f6f8f" fill-opacity=".25" stroke="#3f6f8f" stroke-width="4" stroke-dasharray="8 5"`,
    ),
  );
}

for (const h of c.holes) {
  out.push(
    dot(
      h[0],
      h[1],
      0.62,
      `fill="${h[4] ? '#7f9fae' : '#8a7a5e'}" stroke="${ink}" stroke-width="1.5"`,
    ),
  );
}

const B = c.bay;
out.push(
  box(
    B.x,
    B.z,
    B.heading,
    B.width,
    B.length,
    `fill="${red}" fill-opacity=".25" stroke="${red}" stroke-width="4" stroke-dasharray="8 5"`,
  ),
);
for (const f of c.flags) {
  out.push(
    `<path d="M${X(f.x)} ${Z(f.z)}v-20h15l-5 5 5 5h-15" fill="#55775a" stroke="${ink}" stroke-width="1.5"/>`,
  );
}

out.push('</g>');
// Shop names lie on the house side of the nearest wall.
const house = (x, z) => c.blocks.some((b) => isInside(b, x, z));
const into = (x, z) => {
  let best = [9];
  for (const b of c.blocks) {
    b.forEach(([p, q], i) => {
      const [r, t] = b[(i + 1) % b.length];
      const l = Math.hypot(r - p, t - q);
      const u = [(r - p) / l, (t - q) / l];
      const k = Math.min(l, Math.max(0, (x - p) * u[0] + (z - q) * u[1]));
      const d = Math.hypot(x - p - u[0] * k, z - q - u[1] * k);
      if (d < best[0]) {
        best = [d, u];
      }
    });
  }

  const [, u] = best;
  return Math.abs(u[0]) > Math.abs(u[1])
    ? house(x, z - 2)
      ? [0, -1]
      : [0, 1]
    : house(x - 2, z)
      ? [-1, 0]
      : [1, 0];
};

// Every shop has a dot. The small ones get a name only where it covers no other name.
const SIZE = 15;
const named = [];
const hasRoom = (x, y, width) =>
  !named.some(
    (other) => Math.abs(other.y - y) < SIZE && x < other.to + 4 && x + width > other.x - 4,
  );

const mark = (x, z, tx, tz, title, note, side = 'start') => {
  const near = side === 'end' ? 1 : -1;
  out.push(
    `<path d="M${X(x)} ${Z(z)}L${+X(tx) + near * 6} ${+Z(tz) - 6}" stroke="${ink}" stroke-width="1.8"/>`,
    dot(x, z, 0.42, `fill="${ink}"`),
    text(X(tx), Z(tz), title, 25, `text-anchor="${side}" font-weight="bold"`),
  );
  const left = side === 'end' ? +X(tx) - 130 : +X(tx);
  named.push({ x: left, to: left + 130, y: +Z(tz) }, { x: left, to: left + 130, y: +Z(tz) - 12 });
  if (note) {
    out.push(text(X(tx), +Z(tz) + 23, note, 18, `text-anchor="${side}"`));
  }
};

mark(sc.start.x, sc.start.z + 1, 108, 207, 'Start', 'wait at the red light', 'end');
mark(B.x, B.z, 266, 96, 'Home', "the small car's parking spot");
{
  const D = SCENARIOS[1].bay;
  mark(D.x, D.z, 324, 141, 'Delivery', 'at the grocer');
}

const F = c.props.find((p) => p.type === 'fountain');
const A = c.arches[0];
mark(T.x0, (T.z0 + T.z1) / 2, 160, 70, 'Road works', '', 'end');
{
  const at = (k) => c.shut.find((q) => q.type === k);
  const r = at('roller');
  const b = at('bus');
  mark(r.x, r.z, -22, 236, 'Closed', 'road works', 'middle');
  mark(b.x, b.z, 384, 226, 'Closed', 'bus accident', 'middle');
}

mark((A.a[0] + A.b[0]) / 2, (A.a[1] + A.b[1]) / 2, 117, 137, 'Arch', '', 'end');
mark(F.x, F.z, 155, 139, 'Fountain', '', 'end');

for (const q of c.stairs) {
  mark((q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2, 132, 88, 'Stairs');
}

for (const s of c.shops) {
  // One name goes on the street, because the police stand behind that shop.
  const isOutside = Math.hypot(s.x - 178.3, s.z - 187.3) < 1;
  const [dx, dz] = isOutside ? [1, 0] : into(s.x, s.z);
  const x = +X(s.x + dx * 2);
  const y = +Z(s.z + dz * (dz ? 2.3 : 0)) + 6 + (dz > 0 ? 6 : 0);
  const width = SHOP[s.kind].length * SIZE * 0.5;
  const left = dx > 0 ? x : x - width / (dx < 0 ? 1 : 2);
  out.push(dot(s.x + dx * 0.9, s.z + dz * 0.9, s.isNew ? 0.4 : 0.55, `fill="${ink}"`));
  if (s.isNew && !hasRoom(left, y, width)) {
    continue;
  }

  named.push({ x: left, to: left + width, y });
  const anchor = dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle';
  out.push(
    text(x, y.toFixed(1), SHOP[s.kind], SIZE, `text-anchor="${anchor}" font-style="italic"`),
  );
}

for (const [x, z, s] of [
  [62, 118, 'Church hill'],
  [270, 47, 'Upper town'],
  [260, 240, 'Market'],
  [104, 230, 'Workshops'],
]) {
  out.push(
    text(
      X(x),
      Z(z),
      s,
      40,
      'text-anchor="middle" font-weight="bold" fill="#fff6df" stroke="#8d6440" stroke-width="7" paint-order="stroke" stroke-linejoin="round"',
    ),
  );
}

const y = H + 34;
const item = (x, art, s) => `<g transform="translate(${x} ${y})">${art}${text(42, 7, s, 20)}</g>`;
out.push(
  `<path d="M0 ${H}H${W}" stroke="${ink}" stroke-width="3"/>`,
  item(40, `<path d="M0 0h32" stroke="${red}" stroke-width="6"/>`, 'The way home'),
  item(250, '<path d="M0 0h32" stroke="#3f6f8f" stroke-width="6"/>', 'The delivery'),
  item(
    480,
    '<rect y="-10" width="30" height="20" fill="#cf9f6e" stroke="#8d6440" stroke-width="2.5"/>',
    'Houses',
  ),
  item(640, `<circle cx="16" r="6" fill="#8a7a5e" stroke="${ink}"/>`, 'Pothole'),
  item(800, `<circle cx="16" r="6" fill="#7f9fae" stroke="${ink}"/>`, 'Pothole with water'),
  item(
    1050,
    `<path d="M10 12v-24h17l-5 6 5 6h-17" fill="#55775a" stroke="${ink}" stroke-width="1.5"/>`,
    'Flag',
  ),
  item(
    1180,
    '<path d="M2-10v20M10-10v20M18-10v20M26-10v20" stroke="#fffaf0" stroke-width="4.5"/>',
    'Crossing',
  ),
  item(
    1360,
    `<rect x="2" y="-7" width="28" height="14" rx="4" fill="#8c9a7c" stroke="${ink}" stroke-width="1.5"/>`,
    'Parked car',
  ),
);
out.push(
  text(
    40,
    H + 104,
    'Nearly every street leads on to another, so you can also drive around and explore: the whole town is about 390 by 300 metres. The main street goes on out of town, but both ends are closed. The narrow alleys are for people on foot, but a small car fits.',
    20,
  ),
  `<path d="M${W - 240} ${H + 96}v10h${(50 * K) / 2}v-10" fill="none" stroke="${ink}" stroke-width="2.5"/>`,
  text(W - 240 + (50 * K) / 4, H + 90, '25 m', 18, 'text-anchor="middle"'),
);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + foot}" width="${W}" height="${H + foot}" font-family="Georgia, 'Liberation Serif', serif" fill="${ink}"><defs><mask id="near" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${[...Object.entries(Plan.path).map(([k, p]) => (Plan.ways[k].out ? p.slice(0, 7) : p)), Plan.yard, Plan.stationPlot, Plan.squares.largo, Plan.squares.stazione, Plan.squares.officine].map((p) => line(p, `stroke="#fff" stroke-width="${34 * K}"`)).join('')}${Object.values(
  Plan.squares,
)
  .map((p) => poly(p, `fill="#fff" stroke="#fff" stroke-width="${30 * K}" stroke-linejoin="round"`))
  .join(
    '',
  )}</mask><clipPath id="town"><rect width="${W}" height="${H}"/></clipPath><pattern id="tiles" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0H9" stroke="#8d6440" stroke-opacity=".22" stroke-width="2"/></pattern></defs>${out.join('\n')}</svg>`;
const docs = path.join(import.meta.dirname, '../docs');
fs.mkdirSync(docs, { recursive: true });
fs.writeFileSync(path.join(docs, 'map.svg'), svg + '\n');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H + foot } });
  await p.setContent(`<body style="margin:0">${svg}`);
  await p.screenshot({ path: path.join(docs, 'map.png') });
  await b.close();
})();
