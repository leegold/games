/* Copied from Ninth Salvo (js/voxels.js): every model in that game, built from code as little cubes.
   A colour that starts with "!" glows. All models face +z and stand on y = 0. */
(function () {
'use strict';
const NS = window.NS = window.NS || {};
const S = 1 / 12; // size of one voxel in world units

class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { this.m.set(Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z), c); return this; }
  cut(x, y, z) { this.m.delete(x + ',' + y + ',' + z); }
  box(x, y, z, w, h, d, c) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(x + i, y + j, z + k, typeof c === 'function' ? c(i, j, k) : c); return this; }
  ball(cx, cy, cz, rx, ry, rz, c) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.max(0, Math.floor(cy - ry)); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
      if (d <= 1) { const q = typeof c === 'function' ? c(x, y, z, d) : c; if (q) this.set(x, y, z, q); }
    } return this;
  }
  line(x0, y0, z0, x1, y1, z1, c, t = 1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))) || 1;
    for (let i = 0; i <= n; i++) { const f = i / n; this.box(Math.round(x0 + (x1 - x0) * f), Math.round(y0 + (y1 - y0) * f), Math.round(z0 + (z1 - z0) * f), t, t, t, c); }
    return this;
  }
  mirror() { for (const [k, c] of [...this.m]) { const [x, y, z] = k.split(',').map(Number); this.set(-x, y, z, c); } return this; }
  /* Only the faces you can see become triangles. Two meshes: one lit, one glowing. */
  mesh(scale = S) {
    const out = { lit: { p: [], n: [], c: [] }, glow: { p: [], n: [], c: [] } }, col = new THREE.Color();
    const F = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
    for (const [k, c] of this.m) {
      const [x, y, z] = k.split(',').map(Number), glow = c[0] === '!', o = glow ? out.glow : out.lit;
      col.set(glow ? c.slice(1) : c);
      if (!glow) { const h = Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1; col.multiplyScalar(.94 + h * .1); }
      for (const [n, q] of F) {
        if (this.m.has((x + n[0]) + ',' + (y + n[1]) + ',' + (z + n[2]))) continue;
        for (const i of [0, 1, 2, 0, 2, 3]) { o.p.push((x + q[i][0] - .5) * scale, (y + q[i][1]) * scale, (z + q[i][2] - .5) * scale); o.n.push(...n); o.c.push(col.r, col.g, col.b); }
      }
    }
    const g = new THREE.Group();
    for (const kind of ['lit', 'glow']) {
      const o = out[kind]; if (!o.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
      const m = new THREE.Mesh(geo, kind === 'lit' ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true }));
      m.castShadow = kind === 'lit'; m.receiveShadow = kind === 'lit'; g.add(m);
    }
    return g;
  }
}
const INK = '#1b1a24', STEEL = '#6d7a80', PALE = '#efe3c8', DARK = '#33363f';

/* ---------- the squad ---------- */
function operative(s) {
  const body = new Vox(), arm = new Vox(), g = new THREE.Group();
  const C = { breach: ['#e8492f', '#9c2a22', '!#ffd9a0'], scope: ['#e9a820', '#9a6512', '!#fff3b0'], forge: ['#1aa79b', '#0b625f', '!#b6fff2'], echo: ['#a77be6', '#5f3f9a', '!#f3dcff'] }[s];
  const [a, b, v] = C;
  // legs and boots
  const wide = s === 'breach' ? 1 : 0;
  if (s === 'echo') body.box(-3, 0, -2, 7, 9, 5, (i, j, k) => j < 1 ? INK : (i === 3 && k === 4 ? PALE : b));
  else for (const x of [-4 - wide, 1 + wide]) body.box(x, 0, -2, 4, 2, 6, INK).box(x, 2, -1, 4, 6, 4, (i, j) => j === 3 ? STEEL : DARK);
  // torso
  body.box(-4, 8, -2, 9, 8, 5, (i, j, k) => j === 0 ? INK : (j > 4 && k === 4 && i > 1 && i < 7 ? PALE : a));
  body.box(-1, 12, 3, 3, 2, 1, v);
  // head
  if (s === 'scope') { // hood and long cloak
    body.box(-3, 16, -2, 7, 7, 6, b).box(-2, 17, 3, 5, 4, 1, INK).box(1, 18, 4, 2, 2, 1, v);
    body.box(-5, 5, -4, 11, 12, 2, (i, j) => (i + j) % 7 === 0 ? a : b).box(-5, 14, -3, 11, 3, 7, b);
  } else if (s === 'echo') { // bare head, pale hair and big listening cups
    body.box(-3, 16, -2, 7, 6, 6, '#8a5a42').box(-3, 20, -3, 7, 3, 6, PALE).box(-3, 17, -3, 7, 4, 2, PALE);
    body.box(-5, 17, -1, 2, 4, 4, a).box(4, 17, -1, 2, 4, 4, a).box(-6, 18, 0, 1, 2, 2, v).box(6, 18, 0, 1, 2, 2, v).box(-4, 23, 0, 9, 1, 2, a);
    body.box(-1, 18, 4, 1, 1, 1, INK).box(2, 18, 4, 1, 1, 1, INK);
  } else {
    body.box(-3, 16, -2, 7, 6, 6, s === 'forge' ? PALE : a).box(-2, 17, 4, 5, 3, 1, v).box(-2, 22, -1, 5, 1, 4, s === 'forge' ? PALE : a);
    if (s === 'breach') body.box(0, 22, -3, 1, 3, 8, INK);
    if (s === 'forge') body.box(4, 19, 0, 1, 7, 1, STEEL).box(4, 26, 0, 1, 1, 1, '!#ff7a4a');
  }
  // shoulders and backpack
  if (s === 'breach') body.box(-8, 12, -3, 4, 6, 7, a).box(5, 12, -3, 4, 6, 7, a).box(-8, 12, -3, 4, 1, 7, b).box(5, 12, -3, 4, 1, 7, b);
  else if (s !== 'scope') body.box(-6, 13, -2, 2, 3, 5, b).box(5, 13, -2, 2, 3, 5, b);
  if (s === 'forge') body.box(-4, 8, -7, 9, 9, 5, (i, j) => j % 3 === 0 ? INK : '#c98a2a').box(-3, 10, -8, 2, 4, 1, v);
  else if (s === 'breach') body.box(-3, 9, -5, 7, 7, 3, DARK);
  // arms and weapon: their own piece, so they can kick back when they fire
  arm.box(-6, 9, -1, 2, 5, 3, b).box(-5, 8, 2, 3, 2, 3, INK).box(5, 9, -1, 2, 5, 3, b).box(4, 8, 2, 2, 2, 3, INK);
  if (s === 'breach') arm.box(-3, 8, 3, 8, 4, 5, DARK).box(-2, 9, 8, 2, 2, 5, STEEL).box(2, 9, 8, 2, 2, 5, STEEL).box(-3, 12, 4, 8, 1, 3, a);
  if (s === 'scope') arm.box(3, 9, 0, 2, 3, 9, DARK).box(3, 10, 9, 1, 1, 13, STEEL).box(3, 12, 3, 2, 2, 4, INK).box(3, 12, 7, 1, 1, 1, v).box(3, 9, 21, 2, 2, 2, INK);
  if (s === 'forge') arm.box(2, 8, 2, 4, 5, 7, '#c98a2a').box(3, 9, 9, 2, 2, 3, STEEL).box(2, 13, 4, 4, 1, 2, INK);
  if (s === 'echo') arm.box(-6, 10, 3, 2, 2, 3, '#8a5a42').box(5, 10, 3, 2, 2, 3, '#8a5a42');
  const B = body.mesh(), A = arm.mesh(); g.add(B, A);
  if (s === 'echo') { const o = new Vox().ball(0, 0, 0, 2.4, 2.4, 2.4, '!#e3c2ff').mesh(); o.position.set(0, 13 * S, 9 * S); g.add(o); g.userData.orb = o; }
  if (s === 'forge') { const d = new Vox().box(-2, 0, -2, 5, 3, 5, PALE).box(-1, 1, 3, 3, 1, 1, v).box(-4, 3, -1, 9, 1, 2, INK).mesh(); d.position.set(-9 * S, 25 * S, 0); g.add(d); g.userData.orb = d; }
  g.userData.arm = A; g.userData.muzzle = s === 'scope' ? 1.7 : 1.05; g.userData.h = 25 * S;
  return g;
}

/* ---------- the Murmur ---------- */
const CH = '#5b4660', CH2 = '#3a2c42', BONE = '#d9c7b4', GL = '!#d4f552', GLD = '!#9fbf2a';
const shell = (x, y, z) => (Math.abs(x) + y) % 5 === 0 ? CH2 : CH;
const FOES = {
  skitter(v) { v.ball(0, 6, -1, 5.5, 4, 7, shell).ball(0, 9, -2, 3.5, 2.5, 5, BONE).box(1, 6, 5, 2, 2, 2, GL); for (const z of [-5, 0, 4]) v.line(5, 6, z, 9, 8, z, CH2).line(9, 8, z, 10, 0, z + 1, CH2); v.line(2, 5, 6, 3, 3, 10, BONE).mirror(); return 13; },
  husk(v) { v.ball(0, 9, -1, 7, 9, 6, shell).ball(0, 12, 4, 8.5, 9, 2.6, (x, y) => (y + Math.abs(x)) % 6 === 0 ? '#a8917f' : BONE).box(1, 17, 6, 3, 1, 2, GL).box(3, 0, -2, 4, 4, 5, CH2).line(6, 20, 3, 9, 26, 1, BONE, 2).mirror(); return 25; },
  spitter(v) { v.ball(0, 6, -2, 5, 5, 6, shell).ball(0, 11, -5, 4.5, 5, 4.5, (x, y) => y % 3 ? GL : GLD).line(0, 8, 1, 0, 19, 5, CH, 3).ball(1, 21, 6, 4, 3, 5, shell).box(0, 20, 10, 3, 2, 2, GLD).box(2, 23, 7, 2, 1, 2, GL).line(4, 5, 0, 8, 0, 3, CH2, 2).line(4, 5, -4, 8, 0, -7, CH2, 2).mirror(); return 25; },
  mender(v) { v.ball(0, 19, 0, 7.5, 6, 7.5, (x, y, z, d) => y < 17 && d < .7 ? null : (y > 22 ? BONE : shell(x, y))).ball(0, 16, 0, 4, 3, 4, GL); for (const [x, z] of [[2, 3], [5, 0], [2, -4]]) for (let y = 4; y < 15; y++) v.set(x + Math.round(Math.sin(y * .7 + z)), y, z, y < 7 ? GLD : BONE); v.mirror(); return 26; },
  lancer(v) { v.ball(0, 10, -3, 5.5, 6, 7, shell).line(0, 12, 0, 0, 16, 17, BONE, 2).line(0, 17, 0, 0, 19, 12, CH, 2).box(0, 14, 13, 1, 2, 3, GL).box(2, 13, 2, 2, 2, 2, GL).line(4, 8, 0, 8, 12, 0, CH2, 2).line(8, 12, 0, 9, 0, 3, CH2, 2).line(4, 8, -6, 8, 11, -8, CH2, 2).line(8, 11, -8, 9, 0, -10, CH2, 2).mirror(); return 22; },
  pod(v) { v.ball(0, 10, 0, 8, 11, 8, (x, y, z) => (Math.abs(x * 2 + z) + y) % 9 < 2 ? GLD : shell(x, y)).ball(0, 20, 0, 4, 3, 4, BONE); for (let a = 0; a < 7; a++) v.line(Math.cos(a) * 7, 4, Math.sin(a) * 7, Math.cos(a) * 11, 0, Math.sin(a) * 11, CH2, 2); return 24; },
  hexer(v) { v.ball(0, 17, 0, 4.5, 9, 3.5, shell).box(0, 14, 3, 3, 7, 2, BONE).box(0, 17, 5, 2, 3, 1, GL).box(0, 6, 0, 2, 4, 2, CH2); for (let a = 0; a < 6.28; a += .12) v.set(Math.cos(a) * 9, 18 + Math.sin(a) * 9, -3, a % .8 < .4 ? GLD : BONE); v.mirror(); return 29; },
  bulwark(v) { v.ball(0, 11, -4, 10, 11, 7, shell).box(0, 1, 4, 13, 22, 3, (i, j) => i > 10 || j < 2 || j > 19 ? '#a8917f' : (i % 5 === 4 ? CH2 : BONE)).box(0, 14, 7, 5, 2, 1, GL).line(8, 20, -4, 13, 29, -6, BONE, 2).box(5, 0, -8, 5, 4, 6, CH2).mirror(); return 30; },
  reaver(v) { v.ball(0, 18, -1, 5, 7, 4, shell).ball(0, 28, 2, 3.5, 4, 4, BONE).box(1, 28, 6, 2, 1, 1, GL).box(0, 16, 3, 1, 5, 1, GL).line(4, 22, 0, 11, 27, 2, CH, 2).line(11, 27, 2, 12, 11, 12, BONE, 2).line(12, 11, 12, 11, 7, 16, BONE).line(2, 12, -1, 6, 7, -4, CH2, 2).line(6, 7, -4, 5, 0, 0, CH2, 2).mirror(); return 33; },
  warden(v) { for (let a = 0; a <= 3.15; a += .03) { const x = Math.cos(a) * 15, y = 17 + Math.sin(a) * 15; v.box(Math.round(x) - 2, Math.round(y) - 2, -3, 5, 5, 7, (i, j, k) => k === 6 ? BONE : CH); } v.box(12, 0, -4, 7, 18, 9, (i, j, k) => j % 6 === 0 ? CH2 : k === 8 ? BONE : CH).ball(0, 18, 0, 7, 7, 3.5, (x, y, z, d) => x * x + (y - 18) ** 2 < 7 ? INK : x * x + (y - 18) ** 2 < 22 ? GL : BONE); for (const y of [12, 18, 24]) v.line(7, y, 0, 13, y, 0, GLD); v.box(14, 20, 3, 2, 6, 3, GL).mirror(); return 37; },
  lathe(v) { v.ball(0, 17, -8, 12, 11, 12, (x, y, z) => (Math.abs(x) + z + 40) % 8 < 2 && y > 12 ? GLD : shell(x, y)).ball(0, 16, 6, 7, 7, 6, shell).ball(0, 20, 8, 5, 5, 5, BONE).box(1, 19, 12, 2, 2, 2, GL).box(4, 21, 11, 1, 1, 2, GL).line(3, 14, 11, 4, 8, 15, BONE, 2); for (const [z, e] of [[8, 14], [1, 4], [-7, -8], [-13, -18]]) v.line(8, 16, z, 17, 24, (z + e) / 2, CH2, 2).line(17, 24, (z + e) / 2, 21, 0, e, BONE, 2); v.mirror(); return 32; },
  quiet(v) { v.ball(0, 27, 0, 13, 17, 9, (x, y, z) => z < 1 ? shell(x, y) : (y > 24 && y < 31 && Math.abs(Math.abs(x) - 5.5) < 3.2) ? (Math.abs(y - 27) < 2 && Math.abs(Math.abs(x) - 5.5) < 1.6 ? GL : INK) : (Math.abs(x) < 3 && y > 13 && y < 20 ? INK : BONE)).box(0, 12, 6, 1, 4, 2, GLD); for (let i = 0; i < 6; i++) v.line(i * 2.2, 11, -2, i * 2.6, 2 + (i * 5) % 7, -1, i % 2 ? CH : BONE, 2); for (let a = 0; a < 6.28; a += .05) v.set(Math.cos(a) * 20, 30 + Math.sin(a) * 20, -5, a % .52 < .16 ? GL : CH2); v.mirror(); return 48; },
  leech(v) { for (let i = 0; i < 9; i++) v.ball(0, 5 + Math.sin(i * .7) * 2 + (i > 6 ? (i - 6) * 4 : 0), i * 2 - 9, 4.5 - Math.abs(i - 4) * .3, 4.5 - Math.abs(i - 4) * .3, 2, i % 2 ? CH : '#7a3f52'); v.ball(0, 17, 9, 4.5, 4.5, 2.5, (x, y, z, d) => d < .45 && z > 9 ? GL : '#7a3f52'); for (let a = 0; a < 6.28; a += .8) v.set(Math.cos(a) * 4, 17 + Math.sin(a) * 4, 12, BONE); return 22; },
  burster(v) { v.ball(0, 11, 0, 8, 8, 8, (x, y, z) => (Math.abs(x) % 4 === 0 || y % 5 === 0) ? CH2 : (x + y + z) % 3 ? '!#ff9a4a' : '!#ffe08a').ball(0, 19, 0, 3, 2, 3, BONE).line(2, 4, 3, 6, 0, 6, CH2, 2).line(2, 4, -3, 6, 0, -6, CH2, 2).mirror(); return 21; },
  refractor(v) { for (let y = 3; y < 25; y++) { const r = y < 14 ? (y - 2) * .62 : (25 - y) * .66; v.box(-Math.round(r), y, -Math.round(r), Math.round(r) * 2 + 1, 1, Math.round(r) * 2 + 1, (i, j, k) => (i + k + y) % 6 === 0 ? '#f4fffb' : (i + y) % 4 ? '#c98fb8' : '#9a5f96'); } v.box(-2, 13, 5, 5, 3, 4, GL); for (const [x, y] of [[10, 8], [-11, 17], [11, 20], [-10, 6]]) v.box(x, y, 0, 2, 4, 2, '#c98fb8'); return 26; },
  conductor(v) { v.ball(0, 9, -1, 5, 8, 5, shell).ball(0, 19, 1, 3.5, 3.5, 3.5, BONE).box(1, 19, 4, 2, 1, 1, GL).line(4, 13, 0, 10, 20, 4, CH, 2).line(10, 20, 4, 11, 29, 4, BONE).ball(11, 30, 4, 1.6, 1.6, 1.6, GL).line(3, 3, 0, 6, 0, 3, CH2, 2).mirror(); for (let x = -9; x < 10; x += 2) v.set(x, 30 + (x & 2 ? 1 : -1), 4, GLD); return 32; },
  snatcher(v) { v.ball(0, 13, -2, 5, 5, 6, shell).ball(0, 17, 4, 4, 4, 4, BONE).box(1, 17, 8, 2, 2, 1, GL).line(4, 14, 0, 11, 17, 6, CH, 2).line(11, 17, 6, 9, 12, 15, CH, 2).line(9, 12, 15, 5, 14, 19, BONE).line(9, 12, 15, 11, 10, 20, BONE).line(9, 12, 15, 7, 9, 19, BONE).line(3, 10, -3, 6, 0, -5, CH2, 2).line(3, 10, 0, 5, 0, 3, CH2, 2).mirror(); return 22; },
  choir(v) { v.ball(0, 9, 0, 9, 10, 7, shell); for (const [x, y, z] of [[0, 27, 0], [8, 22, 1], [5, 16, 6]]) { v.ball(x, y, z, 4, 5, 4, (a, b, c) => c > z + 1 && Math.abs(a - x) < 2 && b < y ? (b < y - 1 ? GL : INK) : BONE); v.line(0, 12, 0, x, y - 4, z - 1, CH, 2); } v.mirror(); return 33; },
  siege(v) { v.ball(0, 11, -2, 11, 9, 11, shell).box(0, 16, -6, 5, 6, 12, CH).box(0, 19, 4, 3, 3, 16, (i, j, k) => k % 5 === 0 ? CH2 : BONE).box(0, 20, 20, 2, 1, 1, GL).box(3, 10, 9, 3, 2, 2, GL); for (const z of [-9, 0, 8]) v.box(9, 0, z - 2, 5, 9, 5, (i, j) => j < 2 ? INK : j % 4 ? CH2 : BONE); v.mirror(); return 25; },
  colossus(v) { v.box(0, 14, -5, 11, 14, 10, (i, j, k) => j % 7 === 6 ? INK : k === 9 && i < 5 && j > 4 && j < 10 ? GL : '#c98a2a').box(3, 0, -4, 6, 14, 8, (i, j) => j < 3 ? INK : j % 5 ? STEEL : CH2).box(12, 8, -4, 6, 20, 9, (i, j) => j < 5 ? BONE : j % 6 ? '#e8492f' : INK).box(0, 28, -3, 5, 6, 7, CH).box(1, 30, 4, 3, 2, 1, GL).line(5, 29, 0, 12, 37, -2, BONE, 2).mirror(); return 39; },
  oracle(v) { for (let y = 0; y < 26; y++) { const r = 10 - y * .28 + Math.sin(y) * .6; v.ball(0, y, 0, r, .6, r * .8, (x, yy, z) => (Math.abs(x) + y) % 7 === 0 ? '#f4fffb' : y % 5 ? '#6fb7c4' : '#4a8fa6'); } v.ball(0, 32, 1, 6, 7, 5, BONE).box(1, 32, 6, 3, 2, 1, GL).box(0, 36, 5, 1, 2, 2, GL); for (let i = 0; i < 5; i++) v.line(i * 2.4, 37, -1, i * 4, 44 - i * 2.5, -3, '#bdf4ff', 2); v.line(7, 24, 2, 14, 18, 8, '#6fb7c4', 3).ball(14, 18, 11, 3, 3, 3, GL).mirror(); return 46; },
  engine(v) { v.box(0, 0, -7, 13, 6, 15, (i, j, k) => (i + k) % 6 === 0 ? CH2 : CH).ball(0, 17, 0, 9, 11, 8, (x, y, z, d) => z > 3 && Math.abs(x) < 5 && y > 11 && y < 22 ? (y % 3 ? INK : GL) : (y % 5 ? '#7a3f52' : BONE)); for (const [x, h] of [[11, 34], [15, 26], [7, 41]]) v.box(x, 4, -5, 3, h - 4, 3, (i, j) => j % 8 === 0 ? BONE : '#a8434d').box(x, h, -5, 3, 2, 3, GL); v.box(0, 28, -2, 3, 9, 4, BONE).mirror(); return 43; },
  dummy(v) { v.box(-4, 0, -4, 9, 2, 9, INK).box(0, 2, 0, 1, 7, 1, STEEL).box(-1, 24, -1, 3, 2, 3, STEEL); for (let z = 0; z < 3; z++) v.ball(0, 16, z, 9, 9, .6, (x, y) => { const r = Math.hypot(x, y - 16); return r < 2.5 ? '!#ffd98a' : r < 5 ? '#efe3c8' : r < 7.2 ? '#e8492f' : '#efe3c8'; }); return 27; },
};
function foe(key) { const v = new Vox(), h = FOES[key](v), g = v.mesh(); g.userData.h = h * S; g.userData.float = /mender|hexer|quiet/.test(key); return g; }

/* ---------- scenery ---------- */
const PROPS = {
  crate: c => new Vox().box(-5, 0, -5, 10, 9, 10, (i, j, k) => (i % 9 === 0) + (j % 8 === 0) + (k % 9 === 0) > 1 ? INK : c || '#b8863b'),
  tank: () => new Vox().ball(0, 6, 0, 5, 6, 5, '#e8492f').box(-4, 0, -4, 9, 2, 9, INK).box(-1, 12, -1, 3, 2, 3, STEEL).box(-5, 6, -5, 11, 1, 11, PALE),
  lamp: () => new Vox().box(-1, 0, -1, 3, 1, 3, INK).box(0, 1, 0, 1, 22, 1, STEEL).box(-1, 23, -1, 3, 3, 3, '!#ffe7a8'),
  crane: () => new Vox().box(-3, 0, -3, 7, 3, 7, INK).box(-1, 3, -1, 3, 38, 3, (i, j) => (i + j) % 6 < 3 ? '#e9a820' : INK).box(-1, 41, -10, 3, 3, 34, (i, j, k) => (i + k) % 6 < 3 ? '#e9a820' : INK).box(0, 26, 20, 1, 15, 1, STEEL).box(-2, 22, 18, 5, 4, 5, '#e8492f'),
  crystal: (c, h = 24) => { const v = new Vox(); for (let y = 0; y < h; y++) { const r = Math.max(1, Math.min(4, (h - y) * .5)); v.box(Math.round(-r + y * .12), y, Math.round(-r), Math.round(r * 2), 1, Math.round(r * 2), (i, j, k) => (i + k) % 5 === 0 ? '#f4fffb' : '#8fd6cf'); } return v; },
  drift: () => new Vox().ball(0, 0, 0, 9, 4, 6, '#f0f7f0'),
  rib: () => { const v = new Vox(); for (let a = 0; a < 1.9; a += .03) v.box(Math.round(16 - Math.cos(a) * 16), Math.round(Math.sin(a) * 26), 0, 3, 3, 3, a % .4 < .06 ? CH2 : BONE); return v; },
  polyp: () => new Vox().box(-1, 0, -1, 3, 9, 3, '#7a2f3d').ball(0, 12, 0, 4, 4, 4, (x, y) => y > 12 ? GL : '#a8434d'),
  wall: () => new Vox().box(-8, 0, -1, 17, 9, 3, (i, j) => j > 6 ? BONE : (i + j * 2) % 7 === 0 ? CH2 : CH),
  tent: () => { const v = new Vox(); for (let y = 0; y < 10; y++) v.box(-9 + y, y, -7, 19 - 2 * y, 1, 14, (i, j, k) => k === 13 && Math.abs(i - (9 - y)) < 3 ? '!#ffd98a' : k % 5 === 0 ? PALE : '#0f8f86'); return v; },
  shop: () => new Vox().box(-8, 0, -6, 17, 7, 11, (i, j, k) => j === 6 ? PALE : '#8a5a34').box(-9, 15, -7, 19, 2, 15, i => i % 6 < 3 ? '#e8492f' : PALE).box(-8, 7, -6, 1, 8, 1, INK).box(8, 7, -6, 1, 8, 1, INK).box(-8, 7, 5, 1, 8, 1, INK).box(8, 7, 5, 1, 8, 1, INK).box(-5, 7, -1, 4, 3, 4, '!#ffd98a').box(2, 7, -1, 3, 5, 3, '#1aa79b'),
  beacon: () => new Vox().box(-4, 0, -4, 9, 3, 9, INK).box(-1, 3, -1, 3, 9, 3, STEEL).ball(0, 16, 0, 5, 5, 5, (x, y, z) => z > 2 ? '!#f3dcff' : '#8a5bd0').box(0, 21, 0, 1, 5, 1, STEEL),
  ship: () => new Vox().box(-3, 3, -11, 7, 5, 20, (i, j, k) => k > 15 && j > 1 ? '!#b6fff2' : j === 0 ? INK : PALE).box(-3, 3, 9, 7, 3, 4, '#e8492f').box(-13, 4, -8, 27, 2, 8, (i, j, k) => i < 4 || i > 22 ? '#e8492f' : PALE).box(-1, 8, -11, 3, 5, 5, '#e8492f').box(-10, 2, -10, 4, 4, 5, DARK).box(7, 2, -10, 4, 4, 5, DARK).box(-9, 3, -11, 2, 2, 1, '!#ffb36b').box(8, 3, -11, 2, 2, 1, '!#ffb36b'),
  bench: () => new Vox().box(-9, 0, -5, 19, 7, 10, (i, j) => j === 6 ? PALE : j % 3 ? '#c98a2a' : INK).box(-6, 7, -2, 6, 3, 5, STEEL).box(-5, 10, -1, 4, 1, 3, '!#ff9a4a').box(5, 7, -3, 2, 12, 2, STEEL).line(6, 18, -2, -2, 20, 0, '#e8492f', 2).box(-3, 14, 0, 2, 6, 2, STEEL).box(-3, 13, 0, 2, 1, 2, '!#bdf4ff'),
  wreck: () => new Vox().box(-9, 0, -4, 13, 6, 8, (i, j, k) => (i * 3 + j * 5 + k) % 7 === 0 ? null || INK : i % 5 === 0 ? '#e8492f' : PALE).line(4, 3, 0, 11, 9, -3, STEEL, 2).box(5, 0, 2, 5, 5, 5, '#b8863b').box(-4, 6, -1, 4, 3, 3, STEEL).box(-10, 0, 5, 4, 3, 3, INK).box(6, 5, 3, 3, 1, 3, '!#ffe08a'),
  tubes: () => { const v = new Vox().box(-10, 0, -4, 21, 3, 9, INK); for (const [x, c] of [[-6, '!#7ff0df'], [6, '!#ff9ecb']]) v.box(x - 3, 3, -3, 7, 12, 7, (i, j, k) => (i % 6 === 0 && k % 6 === 0) ? STEEL : i > 1 && i < 5 && k > 1 && k < 5 ? c : (j % 5 === 4 ? '#bdf4ff' : c)).box(x - 3, 15, -3, 7, 2, 7, PALE); return v.line(-6, 18, 0, 6, 18, 0, STEEL, 2); },
  tarp: () => { const v = new Vox().box(-8, 0, -4, 17, 6, 8, (i, j) => j === 5 ? '#5f3f9a' : '#3a2c42'); for (let y = 0; y < 7; y++) v.box(-10 + y, 14 + y, -7, 21 - y * 2, 1, 14, (i, j, k) => k % 4 ? '#5f3f9a' : '#3a2c42'); return v.box(-9, 0, -6, 1, 14, 1, INK).box(9, 0, -6, 1, 14, 1, INK).box(-9, 0, 5, 1, 14, 1, INK).box(9, 0, 5, 1, 14, 1, INK).box(-1, 9, 2, 3, 4, 3, '!#ff7a4a').box(4, 6, 0, 3, 3, 3, '!#d4f552'); },
  sign: () => new Vox().box(0, 0, 0, 1, 9, 1, STEEL).box(-5, 9, 0, 11, 10, 2, (i, j) => Math.abs(i - 5) > 5.4 - j * .52 ? '!#f0b43c' : i === 5 && j > 1 && j !== 3 && j < 7 ? INK : '#f0b43c'),
  rock: () => new Vox().ball(0, 6, 0, 6, 6, 6, (x, y, z, d) => d + Math.sin(x * 2 + y) * .2 > 1 ? null : (x + y + z) % 5 ? '#7a5a4a' : '!#ff9a4a'),
  shieldart: () => new Vox().ball(0, 13, 0, 15, 15, 3, (x, y, z, d) => d > .86 ? '!#b6fff2' : y % 7 === 3 && z === 0 && (x + 30) % 3 ? '!#6fd9cc' : null),
  boom: () => new Vox().ball(0, 13, 0, 13, 13, 13, (x, y, z, d) => { const n = Math.sin(x * 1.3) * Math.cos(y * 1.1) * Math.sin(z * 1.7 + 1); return d + n * .5 > 1 ? null : d > .5 ? '!#f0602f' : '!#ffe08a'; }),
};
const prop = (k, ...a) => PROPS[k](...a).mesh();

/* ---------- module gadgets, one shape per family ---------- */
const GADGETS = {
  coil: (v, c) => { v.box(-7, 0, -4, 15, 2, 9, INK); for (let i = -6; i < 7; i += 3) for (let a = 0; a < 6.3; a += .15) v.set(i, 8 + Math.sin(a) * 5, Math.cos(a) * 5, c); v.box(-7, 7, 0, 15, 2, 2, STEEL); },
  dish: (v, c) => { v.box(-4, 0, -4, 9, 2, 9, INK).box(0, 2, 0, 1, 5, 1, STEEL); v.ball(0, 15, 0, 9, 9, 9, (x, y, z, d) => d > .74 && z < -1 ? c : null).box(0, 14, -6, 1, 1, 9, STEEL).box(-1, 13, 3, 3, 3, 2, '!#fff3b0'); },
  chip: (v, c) => { v.box(-7, 3, -2, 15, 15, 4, INK).box(-5, 5, 2, 11, 11, 1, c).box(-2, 8, 3, 5, 5, 1, '!#fff3b0'); for (let i = -6; i < 8; i += 3) v.box(i, 0, 0, 1, 21, 1, PALE).box(-10, i + 10, 0, 21, 1, 1, PALE); },
  lens: (v, c) => { v.box(-3, 0, -5, 7, 3, 10, INK); for (let z = -7; z < 8; z++) v.ball(0, 11, z, 7, 7, .6, (x, y) => { const r = Math.hypot(x, y - 11); return r > 5 ? (z > 5 ? PALE : c) : z === 6 ? '!#bdf4ff' : null; }); },
  cell: (v, c) => { v.ball(0, 10, 0, 6, 40, 6, (x, y) => y > 18 || y < 1 ? null : y < 4 || y > 15 ? INK : y % 4 === 0 ? '!#fff3b0' : c).box(-2, 19, -2, 5, 3, 5, STEEL); },
  plate: (v, c) => { v.ball(0, 12, 0, 9, 12, 3, (x, y, z) => Math.abs(x) > 6 - Math.max(0, 6 - y) || y > 21 ? INK : Math.abs(x) < 2 ? PALE : c); },
  core: (v, c) => { v.ball(0, 11, 0, 7, 7, 7, (x, y, z, d) => Math.abs(y - 11) < 2 ? INK : d > .55 ? c : '!#fff3b0').box(0, 9, 5, 2, 4, 3, '!#fff3b0').box(-2, 9, 5, 2, 4, 3, '!#fff3b0'); for (const x of [-9, 8]) v.box(x, 1, -1, 2, 20, 3, INK); v.box(-9, 0, -4, 19, 2, 9, INK); },
  magnet: (v, c) => { for (let a = 0; a < 3.15; a += .05) v.box(Math.round(Math.cos(a) * 6) - 1, Math.round(12 + Math.sin(a) * 6), -2, 4, 4, 5, c); v.box(-7, 5, -2, 4, 8, 5, c).box(5, 5, -2, 4, 8, 5, c).box(-7, 2, -2, 4, 4, 5, PALE).box(5, 2, -2, 4, 4, 5, PALE).box(-1, 3, 0, 3, 1, 1, '!#fff3b0'); },
  blade: (v, c) => { v.line(-7, 2, 0, 6, 19, 0, PALE, 3).line(-8, 1, 0, -4, 6, 0, INK, 4).line(-7, 9, 0, 0, 3, 0, c, 3).box(6, 19, 0, 2, 2, 2, '!#fff3b0'); },
};
Object.assign(GADGETS, {
  gun: (v, c) => { v.box(-2, 8, -9, 5, 5, 11, c).box(-1, 9, 2, 3, 3, 11, STEEL).box(-1, 3, -7, 3, 5, 3, INK).box(-1, 13, -5, 3, 2, 5, INK).box(-1, 10, 13, 3, 1, 1, '!#fff3b0').box(-2, 6, -1, 5, 2, 3, PALE); },
  axe: (v, c) => { v.line(0, 1, -5, 0, 20, 3, '#8a5a34', 2).box(-1, 14, 3, 4, 8, 6, c).box(0, 13, 9, 2, 10, 2, PALE); },
  vest: (v, c) => { v.box(-6, 4, -3, 13, 12, 6, (i, j) => j % 4 === 0 ? INK : c).box(-6, 16, -3, 4, 3, 6, c).box(3, 16, -3, 4, 3, 6, c).box(-3, 8, 3, 7, 4, 1, PALE).box(-1, 9, 4, 3, 2, 1, '!#fff3b0'); },
  boots: (v, c) => { for (const x of [-6, 2]) v.box(x, 0, -3, 5, 3, 9, INK).box(x, 3, -3, 5, 8, 5, c).box(x, 1, 6, 5, 1, 1, '!#bdf4ff'); },
  pin: (v, c) => { for (let a = 0; a < 5; a++) { const q = a * 1.2566 + 1.57; v.line(0, 12, 0, Math.cos(q) * 9, 12 + Math.sin(q) * 9, 0, c, 3); } v.ball(0.5, 12.5, 1, 3.5, 3.5, 2, '!#fff3b0'); },
});
const WEAR = { scatter: ['gun', '#e8492f'], rail: ['gun', '#6fc7d8'], nozzle: ['gun', '#f08a3c'], heavy: ['gun', '#6d7a80'], barrel: ['gun', '#c98a00'], acid: ['gun', '#9fbf2a'], baton: ['blade', '#6fc7d8'], fangs: ['blade', '#e8492f'], trigger: ['gun', '#ff9ecb'], over: ['gun', '#8a5bd0'], dirge: ['blade', '#8a5bd0'], axe: ['axe', '#e8492f'], tower: ['plate', '#6d7a80'], gel: ['cell', '#ff9ecb'], weave: ['vest', '#9fbf2a'], charm: ['pin', '#f0b43c'], reserve: ['cell', '#c98a00'], cancel: ['dish', '#6fc7d8'], pin: ['pin', '#e8492f'], radio: ['dish', '#c98a00'], visor: ['plate', '#6fc7d8'], boots: ['boots', '#8a5bd0'] };
function gadget(m) { const v = new Vox(), M = NS.MODULES[m] || { shape: WEAR[m][0], col: WEAR[m][1] }; GADGETS[M.shape](v, M.col); return v.mesh(); }

NS.vox = { Vox, S, operative, foe, prop, gadget };
})();
