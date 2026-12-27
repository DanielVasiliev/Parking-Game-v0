// The outer quarters of the old town, joined to the first one (see city.js): a church on the hill in the north-east, the market in the
// south-east, workshops and garages in the south-west. Same rules: blocks of houses, and whatever is left between them is street.
(function (root) {
'use strict';
const { curve, beside, cut, blunt, pieces, bender, fine } = (root.Layout||require('./layout.js').Layout);
const E = Math.PI/2, S = Math.PI;
// A closed way for traffic through these corner points, with every corner rounded off. A third number is the radius of that corner.
function loop(pts, r = 5) {
  const out = [], n = pts.length; for (let i = 0; i < n; i++) { const [x, z, R = r] = pts[i], p = pts[(i+n-1)%n], q = pts[(i+1)%n], a = Math.hypot(p[0]-x, p[1]-z), b = Math.hypot(q[0]-x, q[1]-z), u = [(p[0]-x)/a, (p[1]-z)/a], v = [(q[0]-x)/b, (q[1]-z)/b], half = Math.acos(Math.max(-1, Math.min(1, u[0]*v[0]+u[1]*v[1])))/2, d = Math.min(R/Math.tan(half), a*.48, b*.48);
    if (d < .05) { out.push([x, z]); continue; } const A = [x+u[0]*d, z+u[1]*d], B = [x+v[0]*d, z+v[1]*d], m = Math.max(2, Math.ceil((S-2*half)/.22)); for (let k = 0; k <= m; k++) { const t = k/m, w = 1/Math.cos((S-2*half)/2), g = (1-t)**2+2*t*(1-t)/w+t*t, f = [(1-t)**2/g, 2*t*(1-t)/w/g, t*t/g]; out.push([A[0]*f[0]+x*f[1]+B[0]*f[2], A[1]*f[0]+z*f[1]+B[1]*f[2]]); } }
  out.push(out[0]); return out;
}
// A sidewalk along a wall: "w" metres wide, to the right of the way the points run (to the left if negative).
function strip(wall, w, height = .11) { const side = (a, b) => { const l = Math.hypot(b[0]-a[0], b[1]-a[1]); return [-(b[1]-a[1])/l, (b[0]-a[0])/l]; }; return { height, wall, kerb: wall.map((p, i) => { const a = i ? side(wall[i-1], p) : null, b = i < wall.length-1 ? side(p, wall[i+1]) : null, n = a && b ? [a[0]+b[0], a[1]+b[1]] : a||b, k = a && b ? w*2/(n[0]**2+n[1]**2) : w; return [p[0]+n[0]*k, p[1]+n[1]*k]; }) }; }
const shop = (a, b, t, kind, w = 4.2) => ({ x: +(a[0]+(b[0]-a[0])*t).toFixed(2), z: +(a[1]+(b[1]-a[1])*t).toFixed(2), w, kind });
const row = (type, list) => list.map(([x, z, heading = 0, o]) => ({ type, x, z, heading, ...o })), car = (x, z, heading, type, paint) => ({ x, z, heading, type, paint });

const plain = [
  // the hill with the church
  [[130.6,-92.8],[150,-92.8],[168,-91.8],[169.5,-82],[164,-81.6],[164,-53],[172,-52.5],[172.5,-26],[160,-25],[137,-23.8],[133,-25],[131,-28],[130.8,-42],[130.4,-60],[130.2,-78]],
  [[178,-91],[215,-88.4],[228,-89.2],[229,-60],[227.5,-27],[200,-26],[180.5,-26],[180,-52.5],[204,-52.5],[204.1,-59.5],[202.4,-59.5],[202.4,-75.5],[204.3,-75.5],[204.5,-82],[178.4,-82]],
  [[236,-90],[262,-90.6],[300,-87],[330,-82.5],[331.8,-78],[332,-60],[331.5,-27],[290,-27.5],[236,-26.5],[237,-60]],
  [[140,-14.6],[142,-15.9],[180,-17.5],[228,-17],[229,10],[227.6,41.5],[180,42.5],[131.5,41.5],[132.5,20],[133,1],[140,-1]],
  [[236,-17.6],[290,-18.6],[331.5,-18],[332,10],[330.8,42],[280,41.6],[236,42],[237,10]],
  // the market
  [[130.5,50.5],[180,50.6],[227.8,49.8],[229,75],[228,99.5],[208,100],[207.5,119.5],[170,118.5],[130.6,119],[131,85]],
  [[236,50],[280,49.8],[331,50],[330.5,85],[331.8,119.4],[295,120],[258.5,119.4],[258,100],[236.4,99.6],[237,75]],
  [[130.6,127.6],[170,126.8],[207.6,128],[208,146.5],[228.5,146],[227.6,170],[228.6,196.6],[180,197.4],[130.4,196.4],[129.6,160]],
  [[258.5,128],[295,128.6],[331.8,127.8],[332,160],[331,196],[280,196],[236.6,196.6],[235.6,170],[236.6,146.2],[258,146]],
  // the workshops
  [[-52.5,51],[-40,50.2],[-20,49.8],[-5,50],[-4.2,70],[-5.5,95],[-5,119],[-30,120],[-52.5,119.5],[-52,90]],
  [[5,50],[40,50.6],[80,51],[120,50],[121.5,75],[120,100],[121,118.5],[84,119.5],[40,119],[4.5,119.5],[3.6,95],[4.6,70]],
  [[-52.5,128],[-30,128.5],[-5.5,127.6],[-4.5,150],[-5.6,196],[-30,197],[-52,196],[-51.7,170],[-51.6,160]],
  [[4,127.8],[42,127.6],[42.5,145],[86,145.5],[86.5,127.8],[121,127],[120,160],[121.5,196],[60,197],[4.2,196.5],[3.8,160]],
  // the edge of town
  [[330,204.6],[336,200],[339,192],[340.2,160],[340,124],[338.8,90],[339,45],[340.4,10],[339.6,-20],[340.2,-60],[340,-79],[337,-86.5],[331,-90.5],[331,-140],[390,-140],[390,240],[330,240]],
  [[-60,199],[-56,204.4],[0,205],[60,204.6],[130,205],[230,204.5],[300,205],[330,204.6],[330,262],[-90,262],[-90,199]]
];

// ---------- new ways through the blocks. All of this is written down as if the streets were still straight; they are bent at the very end.
const ways = { // the middle of each new street
  slant: curve([[107,43],[90,66],[64,80],[46,98],[28,126]]), // down from the avenue's back street to the workshops
  toMarket: curve([[123,57],[150,64],[176,86],[196,101],[214,106.4]]), // comes out between the market houses
  crescent: curve([[257,-19],[262,-44],[280,-60],[306,-62],[338,-52]]),
  swerve: curve([[175,-19],[169,0],[187,22],[181,46]]),
  slope: curve([[270,122],[284,142],[306,157],[338,165]]),
  lane: curve([[126,173],[96,166],[64,174],[34,162],[-1,167]])
};
const alleys = [ // for people on foot: a small car fits through, and nobody else drives here
  curve([[233,71],[254,75],[272,66],[292,81],[312,77],[336,89]]), curve([[126,148],[150,153],[168,165],[190,160],[210,172],[232,171]]), curve([[166,122],[161,140],[167,164]]),
  curve([[-56,62],[-36,70],[-22,90],[-1,102]]), curve([[300,-23],[295,0],[306,20],[298,46]])
];
let blocks = plain; for (const k in ways) blocks = cut(blocks, ways[k], k === 'slope' || k === 'lane' ? 6 : 6.8); for (const a of alleys) blocks = cut(blocks, a, 3.2);
const bent = bender([ // which streets wind, and how far
  { x: 126, from: 50, to: 120, by: 7 }, { x: 126, from: 127, to: 198, by: -7, waves: 2 }, { x: 0, from: 51, to: 118, by: 6, waves: 2 }, { x: 0, from: 128, to: 198, by: -7 },
  { x: 232, from: -88, to: -26, by: 7, reach: 26 }, { x: 232, from: -17, to: 42, by: -6, waves: 2 }, { x: 232, from: 50, to: 98, by: 6 }, { x: 232, from: 148, to: 197, by: -6 }, { x: 335.5, from: -78, to: 196, by: 6.5, waves: 5 },
  { z: 46, from: 131, to: 232, by: 6, waves: 2 }, { z: 46, from: 237, to: 330, by: -8 }, { z: 123, from: 131, to: 206, by: 6 }, { z: 123, from: 260, to: 331, by: -7, waves: 2 }, { z: 201, from: -50, to: 330, by: 6, waves: 7 }, { z: -22, from: 236, to: 331, by: 6, waves: 2 }
]);

// An alley that goes nowhere: it opens into a yard wide enough to turn a car. It takes the place of one point of a wall, and is not bent.
const yard = { at: [-51.7,170], walls: [[-51.75,172.7],[-44.2,173],[-44.4,178.3],[-29.6,178.2],[-29.6,178.15],[-31.2,178.15],[-31.2,161.25],[-29.6,161.25],[-29.6,161.2],[-44.2,161.3],[-44,167.3],[-51.7,167]] };
// The station square on the southern edge: a gap in the long row of houses. The houses behind its fence are not built (see railway.js).
const Railway = (root.Railway||require('./railway.js').Railway), station = { x: 249, z: 216.4, n: [0, -1] };
const square = b => { const [x0, z0] = [station.x-22, station.z], x1 = station.x+22, out = b.filter(([x, z]) => !(x > x0-7 && x < x1+9 && z < z0)); if (out.length === b.length || !b.some(p => p[1] > z0+20)) return b; const i = out.findIndex((p, k) => p[0] < x0 && out[k+1]?.[0] > x1 && p[1] < z0); const e = .4; out.splice(i+1, 0, [x0-5,203.5],[x0,202.9],[x0,z0],[x0+.05,z0],[x0+.05,z0-e],[x1-.05,z0-e],[x1-.05,z0],[x1,z0],[x1,203.2],[x1+5,203.7]); return out; };
// What stands on it, and behind the wall of the track. These are not bent either.
const forecourt = [{ type: 'bed', x: 247, z: 206.6 }, ...row('bench', [[250.2,206.8,E],[243.8,206.6,-E]]), ...row('bollard', [[258.6,214.6],[262.6,214.6],[266.6,214.6],[268.6,214.4]]), ...row('bicycle', [[256.2,215.6,E],[255.1,215.7,E+.1],[253.6,215.6,E,{ paint: '#6b2f2a' }]]), ...row('cart', [[244.6,214.4,.5]]), ...row('scooter', [[240.6,215,.15,{ paint: '#a8b49a' }]]), ...row('bin', [[251.6,215.4]]),
  ...row('tree', [[227.6,232.6],[230.3,234.4],[254.6,233],[257.4,231.4],[269,233]]), ...row('pot', [[269.9,206.4],[270,212.2],[228,208]])], cabs = [car(232.2, 213.2, 0, 'saloon66', '#35473d'), car(235.4, 213.3, .04, 'city65', '#cfc4a6')];
const mk = { nw: [208,119.5], n0: [208,100], n1: [228,99.5], n2: [236.4,99.6], n3: [258,100], ne: [258.5,119.4], se: [258.5,128], s3: [258,146], s2: [236.6,146.2], s1: [228.5,146], s0: [208,146.5], sw: [207.6,128] };
const shops = [
  // round the market
  shop(mk.n0, [207.5,119.5], .8, 'trattoria', 5), shop(mk.n0, mk.n1, .5, 'alimentari'), shop(mk.n2, mk.n3, .5, 'forno'), shop(mk.n3, mk.ne, .5, 'bar'), shop(mk.se, mk.s3, .5, 'trattoria', 5), shop(mk.s2, mk.s3, .5, 'pesce', 4.4), shop(mk.s0, mk.s1, .3, 'frutta'), shop(mk.s0, mk.s1, .75, 'vino'), shop(mk.sw, mk.s0, .5, 'macelleria', 4.4),
  shop([170,126.8], [207.6,128], .7, 'scarpe'), shop([170,118.5], [207.5,119.5], .5, 'sartoria'), shop([258.5,119.4], [295,120], .4, 'fiori'), shop([228,99.5], [229,75], .5, 'libri'),
  // workshops: open fronts with the work inside
  shop([42.5,145], [86,145.5], .16, 'officina', 5), shop([42.5,145], [86,145.5], .39, 'gommista', 4.8), shop([42.5,145], [86,145.5], .62, 'officina', 5), shop([42.5,145], [86,145.5], .85, 'falegname', 4.8), shop([42,127.6], [42.5,145], .55, 'fabbro', 4.6), shop([86,145.5], [86.5,127.8], .5, 'gommista', 4.6),
  shop([4.5,119.5], [40,119], .5, 'fabbro', 4.6), shop([40,119], [84,119.5], .25, 'falegname', 4.8), shop([40,119], [84,119.5], .7, 'officina', 5), shop([84,119.5], [121,118.5], .5, 'bar'), shop([-30,120], [-5,119], .4, 'officina', 5), shop([-30,128.5], [-5.5,127.6], .6, 'falegname', 4.8), shop([4,127.8], [42,127.6], .3, 'alimentari'), shop([86.5,127.8], [121,127], .4, 'officina', 5),
  // the hill: a baker, a wine seller, a café on the square
  shop([178.4,-82], [204.5,-82], .8, 'bar'), shop([180,-52.5], [204,-52.5], .35, 'forno'), shop([236,-26.5], [290,-27.5], .3, 'alimentari'), shop([178,-91], [215,-88.4], .55, 'libri'), shop([180,-17.5], [228,-17], .5, 'vino'),
  // on the way
  shop([131.5,41.5], [132.5,20], .4, 'fiori'), shop([40,50.6], [80,51], .5, 'trattoria', 5), shop([236,42], [280,41.6], .5, 'bar')
];

// Market stalls stand back to back in four rows, with a way through the middle.
const GOODS = ['frutta','verdura','formaggi','fiori','pane','pesce','panni','vasi'], stalls = []; [[116.2, 0], [119.4, S], [127.4, 0], [130.6, S]].forEach(([z, h], r) => [224.6, 228.4, 238, 241.8].forEach((x, i) => stalls.push({ type: 'stall', x: x+(r*7%3-1)*.12, z, heading: h+((i*3+r)%5-2)*.012, goods: GOODS[(i+r*3)%8], cloth: (i+r*2)%4 })));
const props = [
  ...stalls, { type: 'bed', x: 233.2, z: 123.4 }, ...row('crate', [[226.5,122.9,.2,{ fill: '#c8432f' }],[227.1,123.6,.5,{ fill: '#7a9a3c' }],[240,123.2,1.2,{ fill: '#d98a2c' }],[243.4,122.6,.1,{ fill: '#8a9a5c' }],[222.6,122.8,.6,{ fill: '#d8c98a' }]]), ...row('cart', [[243.8,125,.3],[221.8,125.2,2.9]]), ...row('bench', [[233.2,113.4,0],[233.2,133.6,S]]), ...row('bin', [[230.6,113.6],[236,133.4],[209,112.6],[257.6,142]]), ...row('basin', [[227.6,100.6,S]]),
  ...row('bicycle', [[215.4,100.35,E,{ paint: '#3a4f48' }],[245,145.7,E,{ paint: '#6b2f2a' }]]), ...row('scooter', [[209,103.4,E,{ paint: '#b9c8bd' }],[257,103.6,-E,{ paint: '#c0473a' }],[218.5,145.4,.1,{ paint: '#d8cfb4' }]]), ...row('pot', [[208.7,101.2],[208.6,113.4],[257.6,133.4],[257.5,140.8],[251.4,100.6],[221.6,100.4]]),
  // the yard between the workshops
  ...row('tyres', [[55.3,144.4,0],[56.3,144.6,1,{ n: 3 }],[55.7,143.4,2,{ n: 2 }],[85.3,132.6,0],[85.2,140.4,.7,{ n: 3 }],[84.6,141.4,2,{ n: 2 }]]), ...row('drum', [[66.2,144.6],[66.9,144.5,1,{ paint: '#7a4434' }],[66.5,143.9,2,{ paint: '#50606a' }],[43.3,130.8],[43.4,131.6,1,{ paint: '#7a4434' }],[57.6,120.3,0]]), ...row('timber', [[75,144.3,E],[53,120.4,E],[-11.6,129.1,E]]), ...row('cart', [[72.4,140.6,.6],[19,120.9,1.5]]), ...row('crate', [[47.4,144.3,.2,{ fill: '#6a665e' }],[43.4,142.4,1.4,{ fill: '#5c564c' }],[29,120.4,.2,{ fill: '#6a665e' }]]), ...row('barrow', [[80.4,143.6,2.4]]), ...row('pump', [[89.4,121.2,0],[91.2,121.2,0]]), ...row('cat', [[64,144.7,1]]), ...row('bin', [[100.4,120.2],[-6.2,129]]), ...row('bicycle', [[38.4,119.6,E,{ paint: '#54443a' }],[43.05,139.4,0,{ paint: '#33404f' }]]), ...row('scooter', [[106.4,126.4,E,{ paint: '#8fa3a0' }],[-18.4,121,E,{ paint: '#c9bfa2' }]]),
  // the church square
  ...row('bed', [[190.5,-75.8]]), ...row('bench', [[190.5,-73,0],[187.7,-75.8,E],[190.6,-54,S],[197.4,-54,S]].map(([x, z, h]) => [x, z, h])), ...row('tree', [[184,-57.8],[196.4,-57.8]]), ...row('bollard', [[199.4,-61],[199.4,-64.2],[199.4,-70.8],[199.4,-74]]), ...row('basin', [[164.4,-80.6,E]]), ...row('pot', [[164.7,-78.8],[164.7,-54.2],[186,-53.2],[181.6,-53.2],[201.2,-60.2],[201.2,-74.8]]), ...row('bin', [[180.4,-81.2]]), ...row('bicycle', [[186.6,-81.55,E,{ paint: '#4a4036' }]]), ...row('cat', [[190,-81.4,1.4]]),
  // quiet streets
  ...row('pot', [[236.9,-70],[237,-69],[228.4,-40],[228.3,-41],[331.2,-50],[331.2,-49],[252,-27.2],[262,-27.4],[171.8,-40],[181,-36],[331.6,20],[229.2,0],[140.6,-24.6],[131.6,70],[330.2,80],[4.8,80],[4.4,81],[-5,80],[120.4,90],[227.2,176],[236.4,176],[-51.4,150],[4.6,150]]),
  ...row('scooter', [[228.2,-68,0,{ paint: '#5f7f8c' }],[331,-66,0,{ paint: '#a8b49a' }],[130.4,100,0,{ paint: '#c9bfa2' }]]), ...row('bicycle', [[180.7,-44,0,{ paint: '#3a4f48' }],[236.7,66,0,{ paint: '#6b2f2a' }]]), ...row('bench', [[339.2,-40,-E],[338.2,70,-E],[180,204,0].map((v, i) => i === 2 ? 0 : v),[40,204,0]]), ...row('bin', [[228,60],[339,-10]]),
  ...[[[228.8,-52],[237,-52.4]],[[172.2,-34],[180.4,-34.6]],[[331.9,-10],[339.8,-9.6]],[[228.6,28],[236.5,28.4]],[[130.8,92],[120.5,92.6]],[[-5.2,86],[4.1,86.4]],[[228,160],[236,160.4]],[[-4.8,160],[3.8,160.2]],[[290,41.7],[290,49.9]],[[60,43.5],[60.2,50.8]],[[300,196],[300.2,205]]].map(([a, b]) => ({ type: 'line', a, b }))
];
const parked = [
  car(165.2, -60.2, S, 'city65', '#e8dcb8'), car(165.2, -56.3, S, 'city65', '#6f8f6b'), car(182.2, -79.9, E, 'saloon66', '#8a8f7c'),
  car(46.6, 137.6, .1, 'saloon66', '#8d857a'), car(63, 139.6, S-.12, 'city65', '#a59b8a'), car(79.6, 137.4, .3, 'city65', '#7a5a4c'), car(69.6, 131.4, E+.05, 'saloon66', '#4e5f73'), car(104, 126.6, E, 'city65', '#c9b26a'),
  car(211.4, 132.4, S, 'city65', '#8c9a7c'), car(255, 113.4, 0, 'saloon66', '#c9c2b0'), car(245.4, 102.2, E, 'city65', '#a63e33'),
  car(331.0, -36, 0, 'city65', '#5f7a86'), car(237.8, -44, S, 'city65', '#d8cdb0'), car(329.6, 100, 0, 'city65', '#b7a98a'), car(5.2, 176, 0, 'city65', '#7e8f96'), car(100, 195.4, E, 'saloon66', '#6d5a4c'), car(280, 194, E, 'city65', '#c98f4e')
];

const lines = { // more circuits, each a loop of its own: clockwise or not, always on the right of the street
  hill: loop([[131.6,-21.6,3.4],[128.4,-34],[129,-42],[128.4,-56],[128.2,-64],[127.9,-78],[128.2,-95.3,5],[150,-95.4],[172,-94.1],[215,-91.1],[230.9,-92.2,5.5],[231.6,-60],[230.4,-22.8,5],[200,-22.9],[176,-23],[150,-21.4]]),
  church: loop([[230.7,-20.2,6],[255,-20.6,5],...beside(ways.crescent, 1.6).slice(1, -1),[337.4,-50.6,5],[337.9,-62],[337.5,-80],[331,-88.4],[300,-92.8],[262,-96.4],[230.7,-95.3,6],[231.6,-60]]),
  market: loop([[134.6,-15.2,3],[137.4,-19.2,4],[146,-19.6],[180,-20.2],[230.7,-19.8,5.5],[231.5,10],[230.3,45],[231.5,75],[230.6,99],[229.6,103,3],[218.4,110.6,6],[218.4,134.6,5],[228.6,139.6,5],[230.8,146],[230.1,170],[231,199.2,5.5],[180,199.8],[128.6,199.2,5.5],[127.6,160],[128.6,127],[128.3,85],[128.4,45],[130.2,0],[130.6,-3.4,3],[134.4,-5.6,3],[136,-10.4,4]]),
  works: loop([[-57.8,122,5.5],[-58,160],[-56.6,201.6,5.5],[0,202.2],[60,201.8],[127.8,202,5.5],[127.4,174.4,5],...beside(ways.lane, 1.4).slice(1, -1),[1.8,165.4,5],[1.7,150],[1.8,122,5],[-30,122.8]]),
  edge: loop([[-30,48.3],[0,48.3],[60,48.9],[123,48.3],[180,48.4],[232,48.3],[280,48],[334.6,48.4,5.5],[333.8,85],[335,124],[335.2,160],[334.2,199.2,5.5],[280,199],[180,200],[60,199.4],[0,199.4],[-55,199,5.5],[-54.8,160],[-55.6,124],[-55,90],[-55.4,48.6,5]]),
  stalls: loop([[125.4,124.9,5.5],[170,124.2],[207,125.4],[213,128.4,5],[219.6,137.6,6],[246.8,137.6,6],[252.6,128,5],[266,125.4,5],...beside(ways.slope, 1.4).slice(1, -1),[336.9,166.4,5],[336.8,140],[335.6,90],[336,45.4,5.5],[280,45],[232,45.4],[180,46],[125.4,45,5.5],[126.2,75],[124.6,100]]),
  slant: loop([[111,45.2,4],...beside(ways.slant, 1.3).slice(1, -2),[33.5,124.9,6],[84,125],[128.4,124.8,5.5],[128.3,85],[128.4,45.2,5.5]]),
  swerve: loop([[173,-23,5],...beside(ways.swerve, 1.6).slice(1, -1),[180.4,48.2,5],[234,48.1,5],[234.6,10],[233.9,-22.8,5],[200,-22.9]]),
  bazaar: loop([[125.4,45,5.5],[124.4,53,3],...beside(ways.toMarket, 1.6).slice(1, -1),[215.6,107.6,4],[218.2,134,5],[208,125.5,3],[170,124.4],[128.6,124.6,5.5],[128.3,85],[128.4,45,3]]),
  patrol: [[233.9,34],[234.6,10],[234.2,-12],...loop([[234,-22.9,5.5],[182,-23],[234,0]]).slice(0, 8),[214,-23.2],[186,-23.1],[182,-23.6],[179.4,-25],[178.2,-28],[177.9,-40],[177.6,-48],[176,-51.4],[172.6,-54],[169.4,-56.2],[168.2,-58.4],[168,-59.6]],
  beat: [[168.6,-57.6],[168.1,-59.6],[168.2,-62.6],[169.4,-68],[172.6,-75],[175.2,-82],[175.4,-88],[174.4,-92.4],[171.4,-95.6],[166,-97.1],[150,-98.3],[138,-98.4],[122,-98.4],[104,-97.6],[94,-94.9],[86,-93],[80.8,-92.7],[73,-92.65],[66,-92.7],[59,-92.8],[53,-92.9],[49,-92.6],[45.5,-91.7],[42.5,-90.7],[40.4,-90.2]] // back to the first square
};
const riders = [
  { line: 'hill', type: 'city65', paint: '#7d8f86', at: [150,-95.4], speed: 6 }, { line: 'hill', type: 'scooter', paint: '#c9bfa2', look: 1, at: [200,-22.9], speed: 6 },
  { line: 'church', type: 'saloon66', paint: '#a59b84', at: [290,-21.4], speed: 6.4 }, { line: 'church', type: 'city65', paint: '#6a4a44', at: [262,-96.4], speed: 6 },
  { line: 'market', type: 'city65', paint: '#d8cdb0', at: [231.5,30], speed: 6 }, { line: 'market', type: 'scooter', paint: '#8a3f36', look: 5, at: [180,199.8], speed: 6.2 },
  { line: 'works', type: 'saloon66', paint: '#5a6a5c', at: [84,122.6], speed: 6 }, { line: 'works', type: 'city65', paint: '#b98a5a', at: [0,202.2], speed: 6.6 },
  { line: 'edge', type: 'city65', paint: '#8fa0a6', at: [60,49.2], speed: 7 }, { line: 'edge', type: 'saloon66', paint: '#74463c', at: [280,199], speed: 7 },
  { line: 'slant', type: 'city65', paint: '#6f7f5e', at: ways.slant[4], speed: 6 }, { line: 'swerve', type: 'saloon66', paint: '#b0a68e', at: ways.swerve[5], speed: 6 }, { line: 'swerve', type: 'bike', paint: '#3c4a44', look: 2, at: [205,48.2], speed: 3.8 },
  { line: 'stalls', type: 'city65', paint: '#c7b489', at: [170,124.2], speed: 5.6 }, { line: 'stalls', type: 'bike', paint: '#4a4036', look: 4, at: [335.6,90], speed: 3.8 }
];
const people = [
  { path: [[210,118],[222,122.9],[244,122.9],[256,122]], look: 3 }, { path: [[230.8,112],[230.8,135]], look: 6 }, { path: [[235.4,134],[235.4,112]], look: 1 }, { x: 224.7, z: 117.9, face: S, look: 5, act: 'talk' }, { x: 241.7, z: 117.9, face: S, look: 4, act: 'talk' }, { x: 228.4, z: 129, face: S, look: 7, act: 'talk' }, { path: [[210,143],[227,144]], look: 9 }, { path: [[256,102],[238,101]], look: 2 },
  { path: [[48,141],[84,141.6]], look: 8 }, { path: [[6,120.4],[80,120.3]], look: 6 }, { path: [[-10,126.6],[-48,127]], look: 3 },
  { path: alleys[0].slice(1, -1), look: 7 }, { path: alleys[1].slice(1, -1).reverse(), look: 2 }, { path: alleys[2].slice(1, -2), look: 0 }, { path: alleys[3].slice(1, -1), look: 5 }, { path: alleys[4].slice(1, -1), look: 1 },
  { path: [[180,-55],[199,-56]], look: 4 }, { path: [[198,-63],[198,-72]], look: 9 }, { path: [[166,-79],[166,-68.6]], look: 0 }, { path: [[238,-24.9],[300,-25.7]], look: 2 }, { path: [[229.2,-34],[229.6,-80]], look: 5 }, { path: [[140,43.4],[220,43.6]], look: 7 }, { path: [[62,2],[80,1.6]], look: 2 }
];
// Now bend it all: walls in short pieces, everything that stands or moves along them, and its heading.
const { bend, turn, line } = bent, put = p => { const [x, z] = bend(p.x, p.z), heading = p.heading ? turn(p.x, p.z, p.heading) : p.heading; return { ...p, x: +x.toFixed(2), z: +z.toFixed(2), ...(p.heading ? { heading } : {}), ...(p.face ? { face: turn(p.x, p.z, p.face) } : {}) }; }, spot = q => { const [x, z] = bend(q[0], q[1]); return [+x.toFixed(2), +z.toFixed(2), ...q.slice(2)]; };
const along = (wall, w) => strip(beside(line(wall), -Math.sign(w)*.2), w+Math.sign(w)*.2); // reaches a little into the houses, whose walls are straight pieces
root.Quarters = { loop, strip, blocks: blocks.map(b => pieces(b, shops).flatMap(p => p[0] === yard.at[0] && p[1] === yard.at[1] ? yard.walls : [bend(...p)])).map(square), shops: shops.map(put), props: [...props.map(p => p.type === 'line' ? { ...p, a: spot(p.a), b: spot(p.b) } : put(p)), ...forecourt], parked: [...parked.map(put), ...cabs],
  lines: Object.fromEntries(Object.entries(lines).map(([k, l]) => [k, line(l)])), riders: riders.map(r => ({ ...r, at: spot(r.at) })), people: people.map(p => p.path ? { ...p, path: line(p.path) } : put(p)),
  walks: [Railway.platform(station), along([[227.6,-17],[190,-17.4]], 1.2), along([[331,-27],[290,-27.5],[268,-27.1]], -1.2), along([[121,118.5],[84,119.5],[41,119]], -1.2), along([[-5,119],[-30,120],[-52.4,119.5]], -1.2)],
  landmarks: [{ kind: 'church', x: 204.2, z: -67.5, w: 16, n: [-1, 0], step: 1.8 }, { kind: 'theatre', x: 71, z: 7, w: 18, n: [0, -1], step: 1.6 }, { kind: 'palazzo', x: -29.6, z: 169.7, w: 17, n: [-1, 0], step: 1.6 }, { kind: 'station', ...station, w: 44, step: .4 }], station, // the middle of the front, how wide it is and how far its steps come out
  flags: [{ x: 60.2, z: 7, y: 4.6, kind: 'country' }, { x: 81.8, z: 7, y: 4.6, kind: 'town' }, { x: 208, z: 143, y: 4.6, kind: 'town' }],
  surfaces: [{ type: 'cobble', x0: 57.9, x1: 84.1, z0: -6.4, z1: 8 }, { type: 'asphalt', x0: -52, x1: 131, z0: 118, z1: 128.6 }, { type: 'gravel', x0: 42, x1: 87, z0: 128.6, z1: 146 }],
  sunk: [[174,-88,1.5,1.3,.05],[205,-22,1.8,1.4,.05],[232,-50,1.5,1.8,.05],[214,136,1.6,1.6,.05],[232,72,1.6,1.8,.05],[60,134,2,2,.06],[78,132,1.6,1.4,.06],[-56,140,1.5,1.9,.05],[128,160,1.6,2,.05],[336,60,1.6,2,.05]].map(spot),
  holes: [[120,-96.2,.48,.075],[216,-22.6,.5,.08,1],[232.4,18,.5,.08,1],[250,139,.5,.075],[52,133,.55,.085,1],[73.6,135.4,.5,.08,1],[90,47.4,.48,.075],[-1,104,.5,.08,1],[180,125.6,.5,.075],[127,176,.5,.08],[336,-50,.5,.08,1]].map(spot),
  drains: [[150,-96.6],[174.4,-70],[205,-21.4],[231.8,-70],[336,-8],[180,47.2],[128,70],[215,123.6],[262,123.4],[232,180],[60,123.8],[-1,70],[-56.4,100],[64,200.6],[290,200.4]].map(spot) };
})(typeof module === 'undefined' ? window : module.exports);
