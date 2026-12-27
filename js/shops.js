// Small shops behind glass: the front with its painted sign, and a lit room with the goods or tables of that trade.
// Everything is built in the shop's own space: x along the front, y up, z out to the street, 0 at the wall and the floor.
(function () {
'use strict';
const T = THREE, Parts = CarModel.Parts, DEEP = 2.7, HIGH = 2.72;
const KIND = { // sign, lettering, board, woodwork, inner walls, floor, who serves
  trattoria: ['TRATTORIA', '#efe3c4', '#5a2a22', '#4b3323', '#d9c49a', '#8d6a4c', 0], bar: ['BAR', '#e9dcc0', '#27443d', '#3c4a42', '#cdbf9f', '#b9aa8c', 6],
  forno: ['FORNO', '#5a3a22', '#dcc896', '#7a5a3a', '#e2d6b8', '#b59a78', 4], alimentari: ['ALIMENTARI', '#efe3c4', '#6b3a26', '#5a4632', '#d8cba8', '#a08a6c', 5],
  frutta: ['FRUTTA E VERDURA', '#eadfbe', '#3d5236', '#41543a', '#d5c9a4', '#94836a', 1], fiori: ['FIORI', '#4a5a3c', '#ddd2b2', '#5d6f56', '#d3d2b4', '#8f8874', 7],
  sartoria: ['SARTORIA', '#d9bf82', '#26262b', '#33302f', '#c9b48c', '#7a5b40', 8], libri: ['LIBRI', '#e8dab4', '#4c2f2a', '#4a3224', '#bfa983', '#6f5138', 9],
  scarpe: ['CALZATURE', '#e6d7b0', '#3b3a4a', '#54402f', '#d2c09a', '#8a6e52', 2], vino: ['VINO E OLIO', '#e2cd9a', '#4a1f26', '#46301f', '#c4a97c', '#83674c', 3]
};
const AWNING = { frutta: ['#e6dcc0', '#5d7a52'], forno: ['#e8dcc0', '#b98a4e'], alimentari: ['#e8dfc8', '#a0503c'] };
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
const ball = (k, x, y, z, r, c, sx = 1, sy = 1, sz = 1, n = 0) => k.add(new T.IcosahedronGeometry(r, n).scale(sx, sy, sz), c, M(x, y, z));
const bottle = (k, x, y, z, c, h = .3) => { k.disc(x, y+h*.33, z, h*.13, h*.66, c, 'y', 7); k.disc(x, y+h*.83, z, h*.045, h*.34, c, 'y', 5); };

// ---------- things to put in a room
function chair(k, x, z, a, wood = '#7a5232') { // faces a, like a person: 0 looks to -z
  const s = Math.sin(a), c = Math.cos(a), at = (u, y, f, w, h, d) => k.box(x+u*c+f*s, y, z+u*s-f*c, w, h, d, wood, -a);
  at(0, .45, 0, .38, .035, .38); for (const u of [-.16, .16]) { at(u, .22, .16, .035, .44, .035); at(u, .46, -.17, .035, .92, .035); } at(0, .84, -.18, .34, .1, .02); at(0, .68, -.18, .34, .05, .02);
}
function table(k, x, z, cloth, w = .72) {
  k.box(x, .72, z, w, .035, w, '#7d5736'); for (const i of [-1, 1]) for (const j of [-1, 1]) k.box(x+i*w*.42, .36, z+j*w*.42, .045, .7, .045, '#6b4a2e');
  if (cloth) { k.box(x, .745, z, w+.03, .012, w+.03, '#efe6d2'); for (let i = 0; i < 4; i++) { k.box(x-w/2+w*(i+.5)/4, .753, z, w/9, .003, w+.034, cloth); k.box(x, .7535, z-w/2+w*(i+.5)/4, w+.034, .003, w/9, cloth); } for (const j of [-1, 1]) { k.box(x+j*(w/2+.014), .66, z, .008, .18, w+.03, '#e6dcc6'); k.box(x, .66, z+j*(w/2+.014), w+.03, .18, .008, '#e6dcc6'); } }
}
function laid(k, x, z, n = 2) { for (let i = 0; i < n; i++) { const s = i ? 1 : -1; k.disc(x+s*.2, .765, z+s*.05, .105, .012, '#f4efe2', 'y', 12); k.disc(x+s*.13, .8, z-s*.17, .028, .09, '#cfd8d2', 'y', 7); } bottle(k, x, .76, z, i2(x) ? '#5a1d22' : '#3b5a34'); k.disc(x+.1, .8, z+.2, .05, .08, '#a8794a', 'y', 8); }
const i2 = x => Math.abs(Math.round(x*7))%2;
function counter(k, x0, x1, z, front, top) { k.box((x0+x1)/2, .5, z, x1-x0, 1, .5, front).box((x0+x1)/2, 1.02, z, x1-x0+.06, .05, .58, top); for (let x = x0+.3; x < x1-.1; x += .55) k.box(x, .5, z+.255, .44, .74, .015, new T.Color(front).multiplyScalar(1.25)); }
// Shelves on the back wall; "fill" is called for every place on them.
function shelves(k, x0, x1, ys, z, d, wood, step, fill) { for (const x of [x0, x1]) k.box(x, (ys.at(-1)+.4)/2, z, .04, ys.at(-1)+.4, d, wood); ys.forEach((y, r) => { k.box((x0+x1)/2, y-.015, z, x1-x0, .03, d, wood); let i = 0; for (let x = x0+step*.6; x < x1-step*.4; x += step) fill(x, y, z, r, i++); }); }
function picture(k, x, y, w, h, c) { k.box(x, y, -DEEP+.03, w, h, .03, '#6a4a2c').box(x, y, -DEEP+.05, w-.07, h-.07, .01, c); }
const dummy = (k, x, z, coat, shirt) => { k.disc(x, .03, z, .16, .04, '#2b2420', 'y', 12).disc(x, .45, z, .02, .85, '#8a7048', 'y', 6); k.add(new T.CylinderGeometry(.19, .15, .34, 10).scale(1, 1, .62), coat, M(x, 1.32, z)); k.add(new T.CylinderGeometry(.15, .21, .42, 10).scale(1, 1, .66), coat, M(x, .98, z)); k.add(new T.SphereGeometry(.19, 10, 5, 0, 6.29, 0, 1.57).scale(1, .5, .62), coat, M(x, 1.49, z)); k.box(x, 1.38, z+.115, .07, .22, .02, shirt).box(x, 1.36, z+.127, .025, .2, .01, '#7a2a28'); k.disc(x, 1.6, z, .045, .08, '#b08d5a', 'y', 8); };

const ROOM = {
  trattoria(k, w, r) {
    for (const [x, z, c] of [[-w*.3, -.75, '#b8483c'], [w*.02, -.95, '#b8483c'], [-w*.2, -1.95, '#b8483c'], [w*.17, -2.05, '#b8483c']]) { table(k, x, z, c); laid(k, x, z); chair(k, x-.62, z, Math.PI/2); chair(k, x+.62, z, -Math.PI/2); }
    k.box(0, .5, -DEEP+.02, w, 1, .03, '#6b4a30').box(0, 1.02, -DEEP+.04, w, .05, .05, '#573a24'); picture(k, -w*.3, 1.65, .6, .42, '#8fa3a0'); picture(k, -w*.06, 1.7, .34, .44, '#b39a6a'); picture(k, w*.12, 1.62, .5, .36, '#7d8a5c');
    shelves(k, w*.24, w*.46, [1.25, 1.62, 1.99], -DEEP+.14, .2, '#573a24', .13, (x, y, z) => bottle(k, x, y, z, r() < .5 ? '#33502e' : '#5a1d22'));
  },
  bar(k, w, r) {
    counter(k, -w*.46, w*.2, -1.55, '#5b3b28', '#d9d3c4'); const m = -w*.26; k.box(m, 1.25, -1.6, .7, .36, .36, '#c9c9c4').disc(m, 1.5, -1.6, .15, .66, '#dcdad2', 'x', 14).box(m, 1.4, -1.41, .6, .05, .02, '#8f2f28'); for (const x of [-.18, .18]) k.disc(m+x, 1.12, -1.38, .035, .06, '#3a2a20', 'y', 8).box(m+x, 1.15, -1.32, .03, .03, .14, '#1f1a17');
    for (const x of [-.02, .1, .22]) k.disc(x, 1.085, -1.45, .055, .012, '#f2ede0', 'y', 10).disc(x, 1.11, -1.45, .032, .05, '#f2ede0', 'y', 8); k.disc(w*.12, 1.2, -1.6, .13, .3, '#dfe6e0', 'y', 12).disc(w*.12, 1.36, -1.6, .135, .02, '#a88a50', 'y', 12);
    k.box(-w*.13, 1.75, -DEEP+.02, w*.62, .95, .01, '#9fb0ac'); shelves(k, -w*.45, w*.19, [1.4, 1.75, 2.1], -DEEP+.13, .18, '#4c3323', .12, (x, y, z) => bottle(k, x, y, z, ['#6b2a1e','#3b5a34','#b98a3a','#d8d2bc','#7a4a1e'][Math.floor(r()*5)], .24+r()*.08));
    for (const x of [-w*.36, -w*.16, w*.04]) k.disc(x, .66, -1.02, .15, .05, '#8d3226', 'y', 12).disc(x, .33, -1.02, .02, .66, '#a9a9a4', 'y', 6).disc(x, .02, -1.02, .15, .03, '#8b8b86', 'y', 12);
    k.disc(w*.34, .72, -1.7, .28, .03, '#d9d3c4', 'y', 16).disc(w*.34, .36, -1.7, .025, .72, '#3b3a38', 'y', 6).disc(w*.34, .02, -1.7, .17, .03, '#3b3a38', 'y', 12); chair(k, w*.34, -2.25, Math.PI);
  },
  forno(k, w, r) {
    const loaf = (x, y, z, big) => ball(k, x, y+.06, z, .1, ['#b5793c','#c48a48','#a86a32'][Math.floor(r()*3)], big ? 1.7 : 1.1, .7, 1.05, 1);
    counter(k, -w*.46, w*.16, -1.5, '#a98a5e', '#e2dac6'); for (let i = 0; i < 6; i++) loaf(-w*.42+i*w*.095, 1.05, -1.5, false); k.box(w*.1, 1.2, -1.55, .26, .28, .24, '#8a8f8a').disc(w*.1, 1.36, -1.55, .13, .02, '#d8d6cc', 'y', 12);
    shelves(k, -w*.45, w*.3, [.95, 1.35, 1.75, 2.12], -DEEP+.2, .36, '#8a6540', .27, (x, y, z, row) => loaf(x, y, z, row%2));
    for (const [y, z] of [[.62, -.62], [.98, -.72]]) { k.box(-w*.14, y, z, w*.56, .03, .34, '#9a7448'); for (let i = 0; i < 7; i++) loaf(-w*.38+i*w*.08, y+.01, z, (i+(y > .8))%2); } for (const x of [-w*.41, w*.13]) k.box(x, .5, -.68, .04, 1, .4, '#8a6540');
    for (const x of [w*.24, w*.4]) { k.add(new T.CylinderGeometry(.2, .16, .46, 12, 1, true), '#a5824e', M(x, .24, -1.9)); k.disc(x, .3, -1.9, .18, .02, '#7a5a34', 'y', 10); for (let i = 0; i < 5; i++) k.disc(x-.08+i*.04, .56, -1.92+i%2*.08, .03, .62, '#c08a4c', 'y', 6); }
  },
  alimentari(k, w, r) {
    k.box(-w*.12, 2.32, -.55, w*.62, .025, .025, '#4a4540'); for (let i = 0; i < 8; i++) { const x = -w*.4+i*w*.08, h = .28+r()*.2, ham = i%3 === 1; k.box(x, 2.24, -.55, .006, .16, .006, '#d8cba8'); if (ham) ball(k, x, 1.98, -.55, .15, '#9c5a3c', .75, 1.45, .55, 1); else k.disc(x, 2.16-h/2, -.55, .042, h, ['#7d3a30','#8f4a3a','#c9a878'][i%3], 'y', 8); }
    k.box(-w*.13, .62, -.6, w*.56, .03, .42, '#8a6a48'); for (const x of [-w*.4, w*.13]) k.box(x, .31, -.6, .04, .62, .4, '#7a5a3c'); for (let i = 0; i < 4; i++) { const x = -w*.35+i*w*.145; if (i%2) for (let j = 0; j < 3; j++) k.disc(x, .69+j*.105, -.6, .17-j*.02, .1, ['#d8b45e','#e2cf98','#c89a48'][j], 'y', 16); else for (let j = 0; j < 7; j++) k.disc(x-.13+j%4*.09+(j > 3)*.045, .7+(j > 3)*.13, -.6, .04, .12, ['#a83a2c','#c9b46a','#4a6a54'][j%3], 'y', 8); }
    counter(k, -w*.46, w*.14, -1.6, '#8c8a7c', '#e6e0d0'); k.box(-w*.28, 1.2, -1.65, .5, .3, .3, '#b43a2e').disc(-w*.28, 1.36, -1.5, .15, .03, '#d8d8d2', 'z', 16); k.disc(w*.04, 1.1, -1.6, .12, .1, '#d8d6cc', 'y', 12).disc(w*.04, 1.36, -1.62, .14, .04, '#efe8d6', 'z', 16);
    shelves(k, -w*.46, w*.46, [.5, .9, 1.3, 1.7, 2.1], -DEEP+.16, .26, '#7a5a3c', .115, (x, y, z, row, i) => { const c = ['#a83a2c','#c9a24a','#3f5f56','#d8cba4','#6b7f8a','#8a4a2c'][(Math.floor(i/3)+row*2)%6]; if (row%2) k.disc(x, y+.075, z, .046, .15, c, 'y', 8); else k.box(x, y+.11, z, .1, .22, .13, c); });
  },
  frutta(k, w, r) {
    const crate = (x, y, z, c, n = 14) => { k.add(new T.BoxGeometry(.5, .16, .36), '#a8834f', M(x, y, z, .35)); for (let i = 0; i < n; i++) { const u = (i%5-2)*.095, v = (Math.floor(i/5)-1)*.11; ball(k, x+u, y+.1-v*.36, z+v, .058, c, 1, 1, 1, 1); } };
    const ALL = ['#c8432f','#d98a2c','#7a9a3c','#e0c04a','#6a2f4c','#4f7a3a','#b5562c','#d8c98a']; for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) crate(-w*.4+i*.55, .38+row*.24, -.42-row*.4, ALL[(i*3+row*5)%8], 15); k.box(-w*.4+1.1, .2, -.85, 2.8, .4, 1.1, '#6f5638');
    k.box(w*.3, .45, -1.9, .9, .9, .5, '#7a5f3e').disc(w*.3, 1.1, -1.9, .1, .3, '#5d605c', 'y', 8).disc(w*.3, 1.28, -1.9, .16, .03, '#d8d4c4', 'y', 14); for (let i = 0; i < 6; i++) { const x = -w*.38+i*.42; k.box(x, 2.45, -1.5, .01, .3, .01, '#c9b88e'); for (let j = 0; j < 5; j++) ball(k, x+(j%2-.5)*.06, 2.3-j*.07, -1.5+(j%3-1)*.03, .045, i%2 ? '#efe6d2' : '#b03a28'); }
    for (let i = 0; i < 4; i++) { k.box(-w*.36+i*.62, .16, -2.4, .52, .3, .38, '#a07c4a'); ball(k, -w*.36+i*.62, .34, -2.4, .2, ['#c9b88a','#6f8f4c','#b7793c','#d8cfae'][i], 1.1, .5, .8, 1); }
  },
  fiori(k, w, r) {
    const green = Object.assign(new Leaves(r, false), { calm: true }), bunch = (x, y, z, c, h = .34) => { k.add(new T.CylinderGeometry(.13, .1, .28, 14), ['#8b8f8a','#a0583c','#6f7f78'][Math.floor(r()*3)], M(x, y+.14, z)); green.add(x, y+.34, z, .16, '#6d8a52', 'broad', 3); for (let i = 0; i < 5; i++) { const a = r()*6.3, q = r()*.1; green.add(x+Math.cos(a)*q, y+.3+h*(.35+r()*.6), z+Math.sin(a)*q, .075+r()*.03, c, i%2 ? 'posy' : 'bloom', 2); } };
    const C = ['#c8485a','#e8e0d0','#e0b83a','#b45a9a','#d8743c','#c9a0b8','#8a5aa0']; for (let row = 0; row < 3; row++) { k.box(-w*.13, .1+row*.22, -.5-row*.36, w*.62, .2+row*.02, .36, '#6b5a42'); for (let i = 0; i < 6; i++) bunch(-w*.39+i*w*.105, .2+row*.23, -.5-row*.36, C[(i*2+row*3)%7]); }
    k.box(w*.12, .45, -2.15, 1.3, .9, .5, '#5d6f56').box(w*.12, .92, -2.15, 1.4, .04, .6, '#c9bb98'); k.add(new T.ConeGeometry(.12, .4, 8), '#e6dcc4', M(w*.05, 1, -2.1, 0, 0, 1.4)); for (let i = 0; i < 5; i++) { const x = -w*.42+i*w*.2; k.add(new T.CylinderGeometry(.13, .09, .2, 9), '#a8603c', M(x, 1.92, -DEEP+.18)); for (let j = 0; j < 5; j++) green.add(x+(r()-.5)*.2, 2.02+(r()-.6)*.3, -DEEP+.24, .12, ['#6d8a52','#7a985c','#5f7a48'][j%3], 'small', 2); } k.box(0, 1.8, -DEEP+.14, w*.94, .03, .26, '#7a6a4c'); return green;
  },
  sartoria(k, w, r) {
    dummy(k, -w*.34, -.6, '#3a3f4c', '#ece6d8'); dummy(k, -w*.13, -.7, '#7a6a4c', '#e8dcc0'); dummy(k, w*.07, -.6, '#4a3a34', '#dfe4e4'); k.box(-w*.13, .02, -.65, w*.66, .06, .7, '#5d4430');
    shelves(k, -w*.46, w*.46, [.4, .8, 1.2, 1.6, 2], -DEEP+.2, .36, '#4c3524', .17, (x, y, z, row, i) => k.disc(x, y+.07, z, .065, .34, ['#4a5564','#7a4438','#8a7a58','#39443c','#a89a7c','#5a4a5c','#2e323c'][(i*3+row*2)%7], 'z', 9).disc(x, y+.19, z, .06, .34, ['#6a5a44','#3a4a5a','#947a5a','#54443c'][(i+row)%4], 'z', 9));
    k.box(w*.1, .76, -1.75, 1.5, .05, .7, '#8a6844'); for (const x of [-.7, .7]) for (const z of [-.3, .3]) k.box(w*.1+x, .38, -1.75+z, .05, .74, .05, '#6b4e32'); k.box(w*.22, .83, -1.7, .4, .08, .18, '#17171a').box(w*.22+.15, .95, -1.7, .09, .24, .1, '#17171a').box(w*.22-.02, 1.06, -1.7, .38, .08, .1, '#17171a').disc(w*.22+.22, 1.02, -1.7, .07, .02, '#b8a060', 'x', 12); k.box(w*.02, .8, -1.72, .5, .03, .4, '#5a6474');
  },
  libri(k, w, r) {
    const C = ['#7a2f28','#2f4a44','#a8884c','#3a3f58','#c9b48a','#5a3a2a','#87553a','#4a5a3a','#d8cba8']; shelves(k, -w*.47, w*.47, [.12, .5, .88, 1.26, 1.64, 2.02], -DEEP+.15, .26, '#543a26', .062, (x, y, z, row, i) => { if ((i*7+row*3)%19 === 0) return; const h = .2+r()*.1; k.box(x, y+h/2, z+.02, .035+r()*.02, h, .18, C[Math.floor(r()*9)]); });
    const pile = (x, z, y, n) => { for (let i = 0; i < n; i++) k.box(x+(r()-.5)*.02, y+.02+i*.036, z, .24, .034, .17, C[Math.floor(r()*9)], (r()-.5)*.3); }; k.box(0-w*.1, .72, -1.55, 1.7, .05, .75, '#7a5836'); for (const x of [-.78, .78]) for (const z of [-.3, .3]) k.box(-w*.1+x, .36, -1.55+z, .05, .7, .05, '#64472b'); for (let i = 0; i < 5; i++) pile(-w*.1-.66+i*.33, -1.45-i%2*.2, .75, 2+Math.floor(r()*6));
    for (const [y, z] of [[.56, -.4], [.8, -.62]]) { k.box(-w*.13, y, z, w*.62, .03, .26, '#6b4a2e'); for (let i = 0; i < 9; i++) k.add(new T.BoxGeometry(.17, .24, .025), C[(i*4+(y > .7)*3)%9], M(-w*.4+i*w*.067, y+.13, z, -.28)); } k.box(-w*.13, .27, -.5, w*.62, .54, .4, '#5a3f28');
  },
  scarpe(k, w, r) {
    const shoe = (x, y, z, c) => { for (const s of [-.055, .055]) k.box(x+s, y+.025, z, .075, .05, .25, c).box(x+s, y+.07, z-.07, .07, .07, .11, c); }, C = ['#3a2418','#1d1a18','#7a4424','#8c2f28','#c9b38c','#54301c'];
    for (let row = 0; row < 3; row++) { k.box(-w*.13, .28+row*.14, -.35-row*.34, w*.62, .5+row*.28-.0, .34, row%2 ? '#cdbd98' : '#d8caa6'); for (let i = 0; i < 6; i++) shoe(-w*.38+i*w*.1, .53+row*.28, -.35-row*.34, C[(i+row*2)%6]); }
    shelves(k, -w*.46, w*.46, [.3, .68, 1.06, 1.44, 1.82, 2.2], -DEEP+.18, .34, '#6b4e34', .34, (x, y, z, row, i) => { for (let j = 0; j < 2; j++) k.box(x, y+.07+j*.13, z, .3, .12, .3, ['#d8caa8','#a89470','#7f8a80','#b8664c','#e2d8bc'][(i*2+row+j)%5]); }); chair(k, w*.3, -1.6, 2.6, '#5a3a26');
  },
  vino(k, w, r) {
    for (let i = 0; i < 3; i++) { const x = -w*.38+i*.62; k.disc(x, .42, -1.9, .3, .8, '#7d5534', 'z', 16); for (const z of [-.3, 0, .3]) k.disc(x, .42, -1.9+z, .306, .04, '#4a4640', 'z', 16); k.disc(x, .42, -1.49, .26, .02, '#9a7044', 'z', 16).box(x, .2, -1.44, .04, .05, .1, '#b89a5a'); }
    shelves(k, -w*.46, w*.46, [1.15, 1.52, 1.89, 2.26], -DEEP+.16, .24, '#553a24', .105, (x, y, z, row) => bottle(k, x, y, z, row%2 ? '#3a4f2c' : r() < .3 ? '#a8a04a' : '#4a1a20'));
    for (const [y, z] of [[.55, -.45], [.82, -.72]]) { k.box(-w*.13, y-.02, z, w*.62, .04, .28, '#7a5636'); for (let i = 0; i < 8; i++) { const x = -w*.4+i*w*.077; if (i%4 === 2) { ball(k, x, y+.14, z, .14, '#5f7a4a', 1, 1, 1, 1); k.disc(x, y+.1, z, .145, .2, '#b8955a', 'y', 10).disc(x, y+.32, z, .03, .16, '#5f7a4a', 'y', 6); } else bottle(k, x, y, z, i%2 ? '#4a1a20' : '#b5a83e', .32); } } k.box(-w*.13, .25, -.6, w*.62, .5, .5, '#5a3f28');
    counter(k, w*.12, w*.45, -1.75, '#6b4a30', '#b99a6c');
  }
};

// ---------- the front and the shell of the room
function front(k, w, kind) {
  const [, , board, wood] = KIND[kind], door = w/2-1.14, a = -w/2, c = new T.Color(wood), pale = c.clone().multiplyScalar(1.35);
  for (const x of [a+.06, door, w/2-.06]) k.box(x, HIGH/2-.35, .0, .12, HIGH+.7, .17, c); k.of('wood'); k.box(0, 2.54, .02, w, .38, .16, board).box(0, 2.75, .05, w+.12, .05, .26, c).box(0, 2.34, .03, w, .04, .2, c);
  k.box((a+door)/2, -.1, 0, door-a, 1.14, .13, c).box((a+door)/2, .485, .03, door-a, .05, .24, pale); const n = Math.max(1, Math.round((door-a)/1.25)); for (let i = 0; i < n; i++) { const p = (door-a-.12)/n; k.box(a+.06+p*(i+.5), .17, .07, p-.2, .4, .02, pale); if (i) k.box(a+.06+p*i, 1.42, 0, .055, 1.86, .1, c); } k.box((a+door)/2, 1.98, 0, door-a, .045, .09, c);
  const m = (door+w/2)/2; k.of('stone').box(m, -.3, .1, 1.1, .64, .42, '#a99c84').box(m, -.5, .3, 1.2, .64, .56, '#9f927b').of();
  if (AWNING[kind]) { k.of('cloth'); const s = 12, l = .82, tilt = .42, f = w/s; for (let i = 0; i < s; i++) { const x = a+f*(i+.5), q = AWNING[kind][i%2]; k.add(new T.BoxGeometry(f, .015, l), q, M(x, 2.33-Math.sin(tilt)*l/2, .1+Math.cos(tilt)*l/2, tilt)); k.box(x, 2.33-Math.sin(tilt)*l-.07, .1+Math.cos(tilt)*l, f, .14, .012, q); } for (const x of [a+.05, w/2-.05]) k.add(new T.BoxGeometry(.02, .02, l), '#4a4640', M(x, 2.0, .1+l*.46, .05)); }
}
// The door leaf, from its hinge at x = 0 towards the shop window.
function leaf(kind) { const c = new T.Color(KIND[kind][3]), pale = c.clone().multiplyScalar(1.35), k = new Parts, m = -.43; k.of('wood').box(m, .24, 0, .86, .44, .06, c).box(m, .25, .035, .62, .26, .02, pale); for (const x of [m-.39, m+.39]) k.box(x, 1.2, 0, .09, 2.3, .06, c); k.box(m, 2.28, 0, .86, .1, .06, c); for (const z of [-.06, .06]) k.box(m-.34, 1.08, z, .03, .2, .05, '#c2a35c'); return k.geo(); }
function shell(k, w, kind) {
  const [, , , , wall, floor] = KIND[kind], g = (W, H, n, m) => new T.PlaneGeometry(W, H, ...n), put = (geo, c, m) => k.add(geo, c, m), h = HIGH;
  k.of('stone'); put(g(w, h, [8, 5]), wall, M(0, h/2, -DEEP)); put(g(DEEP, h, [5, 5]), wall, M(-w/2, h/2, -DEEP/2, 0, Math.PI/2)); put(g(DEEP, h, [5, 5]), wall, M(w/2, h/2, -DEEP/2, 0, -Math.PI/2)); put(g(w, DEEP, [8, 5]), '#d8cdb2', M(0, h, -DEEP/2, Math.PI/2));
  const n = Math.round(w/.45); for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) put(g(w/n, DEEP/6, [1, 1]), new T.Color(floor).multiplyScalar((i+j)%2 ? 1.12 : .82), M(-w/2+w*(i+.5)/n, .004, -DEEP*(j+.5)/6, -Math.PI/2));
  k.of(); k.box(0, h-.28, -1.25, .012, .56, .012, '#2f2a26').add(new T.ConeGeometry(.19, .15, 14, 1, true), '#e9dfc4', M(0, h-.56, -1.25)); ball(k, 0, h-.62, -1.25, .06, '#fff6d8', 1, 1, 1, 1);
}
// Wood grain and stone on what stands in the rooms, although they are lit in advance.
function grained(m) { m.onBeforeCompile = s => { s.uniforms.uDetailA = { value: Surface.maps.detailA }; s.uniforms.uDetailB = { value: Surface.maps.detailB }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float stuff; varying vec3 vOwn, vOwnFacing; varying float vStuff; varying vec2 vSheet;').replace('#include <project_vertex>', '#include <project_vertex>\nvOwn = position; vOwnFacing = normal; vStuff = stuff; vSheet = vec2(0.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>'+Surface.DETAIL).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(1., detailOf(detailAt())*2., vStuff > .5 ? .75 : 0.);'); }; m.customProgramCacheKey = () => 'room'; return m; }
// One lamp and the street's daylight, worked out once per corner so the rooms cost nothing to light.
function lamp(geo, w, dark) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dx = -x, dy = HIGH-.6-y, dz = -1.25-z, d = Math.hypot(dx, dy, dz)||1, f = (dx*n.getX(i)+dy*n.getY(i)+dz*n.getZ(i))/d; const bulb = d < .13; const L = bulb ? 2 : .3+.95*Math.max(0, f*.85+.15)/(1+.16*d*d)+.22*Math.max(0, n.getZ(i))*Math.max(0, 1+z/2.2)+.08*n.getY(i), side = Math.min(1, .55+(w/2-Math.abs(x))*.9), low = Math.min(1, .6+y*.8), deep = dark ? 1 : Math.max(.3, .78+z*.2), G = (bulb ? 1 : side*low)*deep; c.setXYZ(i, c.getX(i)*L*G, c.getY(i)*L*G, c.getZ(i)*L*G); } return geo;
}
let board = null; // all signs on one picture
function signs() {
  if (board) return board; const names = Object.keys(KIND), c = document.createElement('canvas'), W = 1024, H = 84; c.width = W; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((k, i) => { const [text, ink, back] = KIND[k], y = i*H; g.fillStyle = back; g.fillRect(0, y, W, H); g.font = `600 ${text.length > 12 ? 52 : 58}px Georgia, "Noto Serif", "Times New Roman", serif`; g.fillStyle = ink; const wide = 12, total = [...text].reduce((a, l) => a+g.measureText(l).width+wide, -wide); let x = W/2-total/2; g.textAlign = 'left'; for (const l of text) { g.fillText(l, x, y+H/2+3); x += g.measureText(l).width+wide; } g.globalAlpha = .35; g.fillStyle = back; for (let j = 0; j < 260; j++) g.fillRect((j*379)%W, y+(j*37)%H, 1+j%5, 1+j%2); g.globalAlpha = 1; });
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return board = { map, uv: k => { const i = names.indexOf(k); return [0, 1-(i+1)*H/1024, 1, 1-i*H/1024]; } };
}
// "list" has { kind, w, p: [x, floor, z], n: [x, z] } for each shop. Returns one group.
function build(list, dark, random) {
  const root = new T.Group, out = new Parts, S = signs(), glass = [], lit = grained(new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(dark ? '#ffe2b0' : '#c4b8a2').multiplyScalar(dark ? 1.15 : .95) })), outside = Surface.shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), 'plain', { snow: Surface.uniforms.uSnowy.value > 0 }), signPos = [], signUv = [], leaves = root.userData.leaves = [], glazing = Surface.shade(new T.MeshStandardMaterial({ color: '#33403d', roughness: .05, transparent: true, depthWrite: false, side: T.DoubleSide }), 'glass');
  const fill = m => { const f = Crowd.cloth().clone(), base = Crowd.cloth(); f.onBeforeCompile = base.onBeforeCompile; f.customProgramCacheKey = base.customProgramCacheKey; f.defines = { ...base.defines }; f.emissive = new T.Color(dark ? '#ffdca8' : '#cbbca0'); f.emissiveMap = f.map; f.emissiveIntensity = dark ? .62 : .3; return f; }; let who = null; const people = [];
  for (const s of list) {
    const m = new T.Matrix4().makeBasis(new T.Vector3(s.n[1], 0, -s.n[0]), new T.Vector3(0, 1, 0), new T.Vector3(s.n[0], 0, s.n[1])).setPosition(...s.p), w = s.w, k = new Parts, f = new Parts; const r = random(Math.round(Math.abs(s.p[0]*31+s.p[2]*17))+3);
    shell(k, w, s.kind); const plants = ROOM[s.kind](k, w, r); if (plants?.mesh) { const q = plants.mesh(); q.castShadow = false; q.applyMatrix4(m); root.add(q); } const inner = new T.Mesh(lamp(k.geo(), w, dark), lit); inner.applyMatrix4(m); root.add(inner);
    front(f, w, s.kind); const g = f.geo().applyMatrix4(m), col = [...g.attributes.color.array], o = out.p.length/3; for (const v of g.attributes.position.array) out.p.push(v); for (const v of g.attributes.normal.array) out.n.push(v); for (const v of col) out.c.push(v); for (const v of g.attributes.stuff.array) out.s.push(v); for (const v of g.index.array) out.i.push(v+o);
    const door = w/2-1.14; glass.push(new T.PlaneGeometry(door+w/2-.1, 1.86).applyMatrix4(m.clone().multiply(M((door-w/2)/2, 1.42, .01))));
    { const hinge = new T.Group, turnTo = new T.Group; turnTo.matrixAutoUpdate = false; turnTo.matrix.copy(m).multiply(M(w/2-.14, 0, -.03)); const a = new T.Mesh(leaf(s.kind), outside), b = new T.Mesh(new T.PlaneGeometry(.72, 1.8).translate(-.43, 1.36, 0), glazing); a.castShadow = a.receiveShadow = true; b.renderOrder = 1; hinge.add(a, b); turnTo.add(hinge); root.add(turnTo); const at = new T.Vector3(w/2-.57, 0, 0).applyMatrix4(m); leaves.push({ x: at.x, z: at.z, hinge, way: -1 }); }
    { const [u0, v0, u1, v1] = S.uv(s.kind), sw = Math.min(w-.3, 3.7), h = sw*84/1024, q = [[-sw/2, -h/2], [sw/2, -h/2], [sw/2, h/2], [-sw/2, h/2]].map(([x, y]) => new T.Vector3(x, 2.54+y, .106).applyMatrix4(m)), t = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const i of [0, 1, 2, 0, 2, 3]) { signPos.push(...q[i].toArray()); signUv.push(...t[i]); } }
    const at = { trattoria: [w*.36, -1.5], bar: [-w*.02, -2.05], forno: [-w*.05, -2.0], alimentari: [-w*.1, -2.05], frutta: [w*.3, -2.35], fiori: [w*.3, -1.6], sartoria: [w*.32, -1.35], libri: [w*.32, -1.5], scarpe: [w*.34, -2.15], vino: [w*.28, -2.1] }[s.kind];
    const geo = Crowd.seated(KIND[s.kind][6], 1, Doll.standing({ x: at[0], z: at[1], face: Math.PI-.35, state: 'stay', phase: at[0], clock: 1, pace: 0, jump: 0 }, { ground: () => 0, smooth: () => 0, base: () => 0 })); if (geo) { const p = new T.Mesh(geo, who ??= fill()); p.applyMatrix4(m); p.userData.shared = 'geometry'; root.add(p); }
  }
  const o = new T.Mesh(out.geo(), outside); o.castShadow = o.receiveShadow = true; root.add(o);
  const sg = new T.BufferGeometry; sg.setAttribute('position', new T.Float32BufferAttribute(signPos, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(signUv, 2)); sg.computeVertexNormals(); const sm = new T.Mesh(sg, new T.MeshStandardMaterial({ map: S.map, roughness: .75, emissive: '#fff', emissiveMap: S.map, emissiveIntensity: dark ? .16 : 0 })); sm.receiveShadow = true; root.add(sm); sm.userData.shared = 'map';
  const gp = [], gn = []; for (const g of glass) { const q = g.toNonIndexed(); gp.push(...q.attributes.position.array); gn.push(...q.attributes.normal.array); } const gg = new T.BufferGeometry; gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(gn, 3));
  const pane = new T.Mesh(gg, glazing); pane.renderOrder = 1; root.add(pane);
  return root;
}
window.Shops = { build, chair, table, laid, ball, bottle, M, HIGH };
})();
