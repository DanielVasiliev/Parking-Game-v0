// Draws docs/map.png, the town seen from above, from the same data the game is built from (js/city.js).
//
//     node tools/map.js        needs Playwright (npm install playwright) for the picture; docs/map.svg is written without it
const fs = require('fs'), path = require('path'), { SCENARIOS } = require('../js/city.js').City, sc = SCENARIOS[0], c = sc.city;
const K = 8, [x0, z0, x1, z1] = [-74, -112, 150, 62], W = (x1-x0)*K, H = (z1-z0)*K, foot = 150, X = x => ((x-x0)*K).toFixed(1), Z = z => ((z-z0)*K).toFixed(1);
const pts = l => l.map(([x, z]) => X(x)+','+Z(z)).join(' '), poly = (l, attrs) => `<polygon points="${pts(l)}" ${attrs}/>`, line = (l, attrs) => `<polyline points="${pts(l)}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${attrs}/>`, dot = (x, z, r, attrs) => `<circle cx="${X(x)}" cy="${Z(z)}" r="${r*K}" ${attrs}/>`;
const box = (x, z, a, w, l, attrs) => `<rect x="${-w*K/2}" y="${-l*K/2}" width="${w*K}" height="${l*K}" transform="translate(${X(x)} ${Z(z)}) rotate(${(a*180/Math.PI).toFixed(1)})" ${attrs}/>`;
const text = (x, y, s, size, attrs = '') => `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${s}</text>`;
const SHOP = { bar: 'Café', alimentari: 'Grocer', fiori: 'Flowers', sartoria: 'Tailor', libri: 'Books', frutta: 'Fruit', forno: 'Bakery', scarpe: 'Shoes', trattoria: 'Trattoria', vino: 'Wine' }, ink = '#4a3b2c', road = '#e9dcbc', red = '#a8402f';
const out = [];
out.push(`<rect width="${W}" height="${H+foot}" fill="#efe4ca"/><g clip-path="url(#town)"><rect width="${W}" height="${H}" fill="${road}"/>`);
for (const s of c.surfaces) if (s.r) out.push(`<ellipse cx="${X(s.x)}" cy="${Z(s.z)}" rx="${s.r[0]*K}" ry="${s.r[1]*K}" fill="#d3c094"/>`);
for (const w of c.walks) out.push(poly([...w.wall, ...w.kerb.slice().reverse()], 'fill="#f6eed9" stroke="#cdbb95" stroke-width="1"'));
for (const b of c.blocks) out.push(poly(b, 'fill="#cf9f6e" stroke="#8d6440" stroke-width="2.5" stroke-linejoin="round"')); // houses
for (const b of c.blocks) out.push(poly(b, 'fill="url(#tiles)"'));
for (const z of c.zebras) { const wide = z.hx > z.hz, n = Math.floor((wide ? z.hx : z.hz)*2/1); for (let i = 0; i < n; i++) { const d = -(wide ? z.hx : z.hz)+.5+i; out.push(wide ? box(z.x+d, z.z, 0, .5, z.hz*2, 'fill="#fffaf0"') : box(z.x, z.z+d, 0, z.hx*2, .5, 'fill="#fffaf0"')); } }
for (const p of c.parked) out.push(box(p.x, p.z, p.heading, 1.7, 3.4, `rx="5" fill="${p.paint}" stroke="${ink}" stroke-width="1.5"`));
const T = c.trench; out.push(`<rect x="${X(T.x0-.2)}" y="${Z(T.z0-2)}" width="${1.9*K}" height="${(T.z1-T.z0+4.5)*K}" fill="#6d4f33" stroke="${red}" stroke-width="4" stroke-dasharray="9 7"/>`);
for (const p of c.props) { if (p.type === 'tree') out.push(dot(p.x, p.z, 1.7, 'fill="#7f8f58" stroke="#5c6b3e" stroke-width="2"')); if (p.type === 'bed') out.push(dot(p.x, p.z, 1.9, 'fill="#8c9b62" stroke="#5c6b3e" stroke-width="2"')); if (p.type === 'fountain') out.push(dot(p.x, p.z, 1.35, `fill="#8fb1bd" stroke="${ink}" stroke-width="2.5"`)); if (p.type === 'table') out.push(dot(p.x, p.z, .45, 'fill="#b8483c"')); }
for (const a of c.arches) out.push(line([a.a, a.b], `stroke="#8d6440" stroke-width="${a.deep*K}" stroke-opacity=".55" stroke-linecap="butt"`));
out.push(line(sc.path, 'stroke="#fff6df" stroke-width="13" stroke-opacity=".9"'), line(sc.path, `stroke="${red}" stroke-width="6"`));
for (const h of c.holes) out.push(dot(h[0], h[1], .62, `fill="${h[4] ? '#7f9fae' : '#8a7a5e'}" stroke="${ink}" stroke-width="1.5"`));
const B = c.bay; out.push(box(B.x, B.z, B.heading, B.width, B.length, `fill="${red}" fill-opacity=".25" stroke="${red}" stroke-width="4" stroke-dasharray="8 5"`));
for (const f of c.flags) out.push(`<path d="M${X(f.x)} ${Z(f.z)}v-20h15l-5 5 5 5h-15" fill="#55775a" stroke="${ink}" stroke-width="1.5"/>`);
out.push('</g>');
// Shop names lie on the house side of the nearest wall.
const within = (p, x, z) => { let k = false; for (let i = 0, j = p.length-1; i < p.length; j = i++) { const [a, b] = p[i], [q, r] = p[j]; if ((b > z) !== (r > z) && x < (q-a)*(z-b)/(r-b)+a) k = !k; } return k; }, house = (x, z) => c.blocks.some(b => within(b, x, z));
const into = (x, z) => { let best = [9]; for (const b of c.blocks) b.forEach(([p, q], i) => { const [r, t] = b[(i+1)%b.length], l = Math.hypot(r-p, t-q), u = [(r-p)/l, (t-q)/l], k = Math.min(l, Math.max(0, (x-p)*u[0]+(z-q)*u[1])), d = Math.hypot(x-p-u[0]*k, z-q-u[1]*k); if (d < best[0]) best = [d, u]; }); const [, u] = best; return Math.abs(u[0]) > Math.abs(u[1]) ? (house(x, z-2) ? [0, -1] : [0, 1]) : (house(x-2, z) ? [-1, 0] : [1, 0]); };
for (const s of c.shops) { const [dx, dz] = into(s.x, s.z); out.push(dot(s.x+dx*.9, s.z+dz*.9, .55, `fill="${ink}"`), text(X(s.x+dx*2), (+Z(s.z+dz*(dz ? 2.3 : 0))+6+(dz > 0 ? 6 : 0)).toFixed(1), SHOP[s.kind], 19, `text-anchor="${dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle'}" font-style="italic"`)); }
const mark = (x, z, tx, tz, title, note, side = 'start') => { const near = side === 'end' ? 1 : -1; out.push(`<path d="M${X(x)} ${Z(z)}L${+X(tx)+near*6} ${+Z(tz)-6}" stroke="${ink}" stroke-width="1.8"/>`, dot(x, z, .42, `fill="${ink}"`), text(X(tx), Z(tz), title, 25, `text-anchor="${side}" font-weight="bold"`)); if (note) out.push(text(X(tx), +Z(tz)+23, note, 18, `text-anchor="${side}"`)); };
mark(sc.start.x, sc.start.z+1, 14, 8, 'Start', 'wait at the red light');
mark(B.x, B.z, 64, -72, 'Your parking spot', 'the officer tickets the cars beside it');
mark(T.x0, -68, -14, -64, 'Road works', '', 'end'); mark(-1.8, -37.2, -14, -40, 'Arch', '', 'end'); mark(44.4, -96.5, 26, -91, 'Fountain', '', 'end');
const y = H+34, item = (x, art, s) => `<g transform="translate(${x} ${y})">${art}${text(42, 7, s, 20)}</g>`;
out.push(`<path d="M0 ${H}H${W}" stroke="${ink}" stroke-width="3"/>`, item(40, `<path d="M0 0h32" stroke="${red}" stroke-width="6"/>`, 'The scored route'), item(290, '<rect y="-10" width="30" height="20" fill="#cf9f6e" stroke="#8d6440" stroke-width="2.5"/>', 'Houses'), item(450, `<circle cx="16" r="6" fill="#8a7a5e" stroke="${ink}"/>`, 'Pothole'), item(610, `<circle cx="16" r="6" fill="#7f9fae" stroke="${ink}"/>`, 'Pothole with water'), item(860, `<path d="M10 12v-24h17l-5 6 5 6h-17" fill="#55775a" stroke="${ink}" stroke-width="1.5"/>`, 'Flag'), item(990, '<path d="M2-10v20M10-10v20M18-10v20M26-10v20" stroke="#fffaf0" stroke-width="4.5"/>', 'Crossing'), item(1170, `<rect x="2" y="-7" width="28" height="14" rx="4" fill="#8c9a7c" stroke="${ink}" stroke-width="1.5"/>`, 'Parked car'));
out.push(text(40, H+104, 'The streets form a closed loop, so you can also drive on and explore: a full lap takes about two minutes.', 20), `<path d="M${W-240} ${H+96}v10h${50*K/2}v-10" fill="none" stroke="${ink}" stroke-width="2.5"/>`, text(W-240+50*K/4, H+90, '25 m', 18, 'text-anchor="middle"'));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H+foot}" width="${W}" height="${H+foot}" font-family="Georgia, 'Liberation Serif', serif" fill="${ink}"><defs><clipPath id="town"><rect width="${W}" height="${H}"/></clipPath><pattern id="tiles" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0H9" stroke="#8d6440" stroke-opacity=".22" stroke-width="2"/></pattern></defs>${out.join('\n')}</svg>`;
const docs = path.join(__dirname, '../docs'); fs.mkdirSync(docs, { recursive: true }); fs.writeFileSync(path.join(docs, 'map.svg'), svg+'\n');
(async () => { const b = await require('playwright').chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H+foot } }); await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: path.join(docs, 'map.png') }); await b.close(); })();
