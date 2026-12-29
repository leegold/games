/* Golden Games: the islands. Each game's island returns { group, tick(t), glints } and loops a small scene from its game. */
(function () {
'use strict';
const GG = window.GG, V = window.NS.vox, Vox = V.Vox, M4 = new THREE.Matrix4(), C = new THREE.Color();
const rnd = (a, b = 0, c = 0) => Math.abs(Math.sin(a * 91.7 + b * 47.3 + c * 13.1) * 9973.7) % 1;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/* A floating lump of ground: a cap in the game's colours over layers of rock that taper to points. */
function land(R, cap, rock, seed, height = () => 0) {
  const cell = .4, n = Math.ceil(R / cell) + 1, boxes = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = i * cell, z = j * cell, a = Math.atan2(z, x), edge = R * (1 + Math.sin(a * 3 + seed) * .06 + Math.sin(a * 5 + seed * 2) * .05), d = Math.hypot(x, z * 1.12) / edge + (rnd(i >> 1, j >> 1, seed) - .5) * .1;
    if (d > 1) continue;
    const y = height(x, z, d), deep = .5 + Math.pow(1 - d, .75) * R * .95 + rnd(i >> 1, j >> 1, seed + 3) * 1.1;
    boxes.push([x, y, z, .34, cap(i, j, d)]);
    let top = y - .34, k = 0; while (top > -deep) { const h = Math.min(.55 + rnd(i >> 1, k, seed) * .5, top + deep); boxes.push([x, top, z, h, rock[Math.min(rock.length - 1, k >> 1)], .9 + rnd(i, j, k) * .16]); top -= h + .001; k++; }
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(cell, 1, cell), new THREE.MeshLambertMaterial(), boxes.length);
  boxes.forEach(([x, y, z, h, c, s = 1], k) => { m.setMatrixAt(k, M4.makeScale(1, h, 1).setPosition(x, y - h / 2, z)); m.setColorAt(k, C.set(c).multiplyScalar(s)); });
  m.castShadow = m.receiveShadow = true; return m;
}

GG.land = land; // the guide's islands use it too

/* ---------- Ninth Salvo: nine shots, then the next wave lands ---------- */
const LOOP = 13;
GG.ISLANDS = {
  'ninth-salvo'() {
    const g = new THREE.Group(), glints = [];
    const floor = ['#5d8587', '#52797d', '#6a9492'];
    g.add(land(4.7, (i, j, d) => d > .9 ? '#7d8f6a' : Math.abs(d - .8) < .045 ? ((i - j + 90) % 4 < 2 ? '#e9a820' : '#33283c') : (i + 60) % 4 === 0 || (j + 60) % 4 === 0 ? '#456a70' : floor[Math.floor(rnd(i >> 2, j >> 2) * 3)], ['#a5705f', '#8a5a62', '#6c4a63'], 1.3));
    const put = (o, x, z, r = 0, s = 1, y = 0) => { o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); g.add(o); return o; };
    put(V.prop('crane'), -2.9, -2.5, 1.5, .95); put(V.prop('crate'), 3.4, -1.7, .3, .8); put(V.prop('crate', '#0f8f86'), 2.6, -2.5, .9, .7); put(V.prop('crate', '#e8492f'), -3.7, .7, .2, .7);
    put(V.prop('tank'), 1.1, -3.2, 0, .85); put(V.prop('lamp'), .1, -3.6); put(V.prop('lamp'), 3.9, .9); put(V.prop('lamp'), -2.8, 2.6);
    const face = Math.PI / 2, squad = {}, foes = [];
    for (const [s, x, z] of [['breach', -.75, .95], ['scope', -3, -1.15], ['forge', -2.5, 1.35], ['echo', -1.2, -1.15]]) squad[s] = Object.assign(put(V.operative(s), x, z, face - .55, .92), { home: x });
    for (const [k, x, z] of [['husk', 1.55, -1.05], ['skitter', 1.75, 1.6], ['spitter', 2.85, .35]]) { const o = put(V.foe(k), x, z, -face + .6, .9); o.home = [x, z]; o.mid = o.userData.h * .5; foes.push(o); }
    // [time, who shoots, which foe, colour, last hit?]
    const SHOTS = [[.8, 'breach', 1, '#ffd9a0'], [1.5, 'scope', 0, '#fff3b0'], [2.3, 'echo', 2, '#e3c2ff'], [3.4, 'forge', 1, '#b6fff2'], [4.1, 'breach', 1, '#ffd9a0', 1], [5.2, 'echo', 0, '#e3c2ff'], [5.9, 'scope', 0, '#fff3b0', 1], [7, 'forge', 2, '#b6fff2'], [7.9, 'scope', 2, '#fff3b0', 1]];
    const beams = SHOTS.map(([, who, f, c]) => {
      const a = squad[who].position.clone(), b = foes[f].position.clone(); a.y = who === 'echo' ? 1.05 : .92; b.y = foes[f].mid; const v = b.clone().sub(a); a.addScaledVector(v, .24);
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: c })); m.a = a; m.b = b; m.lookAt(v); m.visible = false; g.add(m); return m;
    });
    const BITS = 16, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), BITS * 3); bits.frustumCulled = false; g.add(bits);
    for (let i = 0; i < BITS * 3; i++) bits.setColorAt(i, C.set(['#ffe08a', '#d4f552', '#d9c7b4', '#f0602f'][i % 4]));
    const flash = new THREE.PointLight('#ffd9a0', 0, 5, 1.2); g.add(flash);
    glints.push([-2.6, 3.55, -2.2], [-3.4, 3.6, -3.1], [-.1, 2.2, -3.6], [3.8, 2.2, .9], [-2.9, 2.2, 2.6], [-4.4, .1, .6], [-4.2, .1, 1.6], [-3.9, .1, -1.9], [-.9, 1.95, .95], [-3.1, 1.9, -1.15], [-2.6, 1.9, 1.35], [1, 1.2, -3.2], [-3.4, .1, 2.9], [-1.4, .1, 3.9], [3.2, .75, -1.8], [.6, .1, 3.6]);
    const tick = t => {
      const u = t % LOOP; let light = 0;
      for (const s in squad) { const o = squad[s]; o.kick = 0; o.position.y = Math.max(0, Math.sin(t * 2.2 + o.home * 3)) * .035; if (o.userData.orb) o.userData.orb.position.y = (s === 'echo' ? 13 : 25) * V.S + Math.sin(t * 2.4) * .07; }
      for (const o of foes) { o.hit = 0; o.dead = -1; }
      SHOTS.forEach(([at, who, f, , last], i) => {
        const d = u - at, m = beams[i]; m.visible = d >= 0 && d < .2;
        if (m.visible) { const h = Math.min(1, d / .1), tail = Math.max(0, (d - .08) / .12), l = m.a.distanceTo(m.b); m.position.lerpVectors(m.a, m.b, (h + tail) / 2); m.scale.set(.09, .09, Math.max(.01, l * (h - tail))); flash.position.copy(m.a); flash.color.copy(m.material.color); light = 5 * (1 - d / .2); }
        if (d >= 0 && d < .5) squad[who].kick = Math.max(squad[who].kick, Math.exp(-d * 9));
        if (d > .1) { if (last) foes[f].dead = d - .1; else if (d < .6) foes[f].hit = Math.exp(-(d - .1) * 8); }
      });
      flash.intensity = light;
      for (const s in squad) { const o = squad[s]; o.position.x = o.home - o.kick * .13; o.userData.arm.position.z = -o.kick * .16; }
      foes.forEach((o, i) => {
        const back = u - 10 - i * .45, drop = ease(back / .7), alive = o.dead < 0 && u < 10 || back > 0; o.visible = alive;
        const lunge = o.dead < 0 ? Math.max(0, Math.sin((u - 2.6 - i * 1.7) * 3)) * (u > 2.6 + i * 1.7 && u < 3.65 + i * 1.7 ? .5 : 0) : 0;
        o.position.set(o.home[0] + o.hit * .22 - lunge, (back > 0 && u >= 10 ? (1 - drop) * 5 : 0) + Math.max(0, Math.sin(t * 2.6 + i * 2)) * .04 + lunge * .3, o.home[1]);
        for (let k = 0; k < BITS; k++) {
          const a = o.dead, n = i * BITS + k, s = a >= 0 && a < 1.1 && u < 10 ? .17 * (1 - a / 1.1) * (.6 + rnd(k, i)) : 0, q = k / BITS * 6.283, sp = 1.4 + rnd(k, i, 2) * 2;
          bits.setMatrixAt(n, M4.makeScale(s, s, s).setPosition(o.home[0] + Math.cos(q) * sp * a, Math.max(.06, o.mid + (2 + rnd(k, i, 5) * 3) * a - 6 * a * a), o.home[1] + Math.sin(q) * sp * a));
        }
      });
      bits.instanceMatrix.needsUpdate = true;
    };
    return { group: g, tick, glints };
  },

  /* ---------- Tumbledown Gang: five outlaws, two shots, three clearances, and the shaft is empty again ---------- */
  'tumbledown-gang'() {
    const g = new THREE.Group(), LOOP = 12, A = .5, sand = ['#e0a35a', '#d99650', '#e8b069'];
    g.add(land(4.7, (i, j, d) => (j === 6 || j === 8) && d < .97 ? '#6b5560' : j === 7 && d < .97 && (i & 1) ? '#7a4a33' : d > .9 ? '#c4713f' : sand[Math.floor(rnd(i >> 1, j >> 1) * 3)], ['#c0583a', '#a0463a', '#743543'], 2.4));
    const put = (v, x, y, z, r = 0, s = 1 / 12) => { const o = v.mesh(s); o.position.set(x, y, z); o.rotation.y = r; g.add(o); return o; };
    /* the shaft: six blocks wide, eight high, in a timber frame */
    const WOOD = '#8a5a35', WOOD2 = '#a87245', shaft = new Vox();
    shaft.box(-18, 0, -5, 37, 51, 2, (i, j) => Math.floor((i - .5) / 6) + Math.floor(j / 6) & 1 ? '#4a2738' : '#5a3044');
    for (const x of [-22, 19]) shaft.box(x, 0, -5, 4, 54, 9, (i, j) => j % 13 > 10 ? '#5f3b2a' : WOOD);
    shaft.box(-24, 51, -5, 49, 4, 9, (i, j) => j === 3 ? WOOD2 : WOOD); put(shaft, -.04, 0, -.6);
    /* the town end of the island */
    const shop = new Vox(); shop.box(-9, 0, -7, 19, 17, 12, (i, j) => j % 4 === 3 ? '#a86f48' : '#c98a5a').box(-10, 17, 3, 21, 8, 2, (i, j) => i > 2 && i < 18 && j > 1 && j < 6 ? '#f4d9a4' : '#7b4630').box(-10, 11, 5, 21, 1, 6, '#7b4630').box(-10, 0, 10, 1, 11, 1, '#7b4630').box(10, 0, 10, 1, 11, 1, '#7b4630').box(-2, 0, 5, 5, 9, 1, '#4a2a22').box(-8, 4, 5, 4, 5, 1, '!#ffe08a').box(5, 4, 5, 4, 5, 1, '!#ffe08a'); put(shop, -3.15, 0, -1.7, .35, .075);
    const cactus = (x, z, s) => { const v = new Vox(), c = (i, j) => i % 2 ? '#4f8a4a' : '#5f9c55'; v.box(-2, 0, -2, 4, 21, 4, c).box(-7, 9, -1, 5, 3, 3, c).box(-7, 12, -1, 3, 5, 3, c).box(2, 6, -1, 5, 3, 3, c).box(4, 9, -1, 3, 6, 3, c).box(-1, 21, -1, 2, 1, 2, '#f08aa6'); put(v, x, 0, z, .3, s); }; cactus(3.6, .4, .08); cactus(-3.9, .7, .055);
    const keg = new Vox().box(-4, 0, -4, 8, 9, 8, (i, j) => j % 4 === 1 ? '#33252b' : '#cf3f45').box(0, 9, 0, 1, 3, 1, '#f7e7c8'); put(keg, 2.55, 0, .45, .4, .07); put(keg, 3, 0, -.35, .1, .07);
    const cart = put(new Vox().box(-7, 3, -4, 14, 7, 8, (i, j) => j === 6 ? '#8b7468' : '#5f4d5a').box(-6, 10, -3, 12, 2, 6, (i, j, k) => (i + k) % 3 ? '#ffcf4d' : '#fff0a8').box(-5, 0, -4, 3, 3, 8, '#33252b').box(3, 0, -4, 3, 3, 8, '#33252b'), 0, .02, 2.8);
    const balloon = put(new Vox().ball(0, 31, 0, 13, 13, 12, x => Math.abs(x + 26) % 8 < 4 ? '#cf3f45' : '#f7e7c8').box(-4, 16, -4, 9, 2, 9, '#e9b23a').line(-4, 10, 4, -4, 16, 3, '#3b2620').line(4, 10, 4, 4, 16, 3, '#3b2620').box(-6, 1, -4, 13, 7, 9, (i, j) => j === 6 ? '#7a4527' : (i + j) % 4 ? '#a86b38' : '#8c5530').box(-3, 8, -1, 7, 5, 4, (i, j) => i === 1 || i === 5 ? '#2f2a33' : '#e9e4dc').box(-2, 10, 3, 1, 1, 1, '!#fff3b0').box(2, 10, 3, 1, 1, 1, '!#fff3b0').box(-4, 13, -2, 9, 1, 6, '#1f1b26').box(-2, 14, -1, 5, 3, 4, '#1f1b26'), 3.5, 1.7, -1.9, 0, .058);

    /* What happens in the shaft, worked out once: each block knows its heights over time and when it goes. */
    const LOOK = { I: ['#cf3f45', '#8f2531', '#33252b', '#f4d9a4'], O: ['#26a69a', '#15706c', '#6b4226', '#ffce5c'], T: ['#f2b63c', '#b97a1b', '#4a2a57', '#f7e7c8'], J: ['#f08aa6', '#b9506f', '#f7efe0', '#26a69a'], Z: ['#9d62c8', '#673a90', '#3a3f4a', '#f08a3c'], R: ['#9b8478', '#6f5a55'] };
    const blocks = []; let gangs = 0;
    const alive = () => blocks.filter(b => b.end > 90), key = (b, t, y) => b.keys.push([t, y]);
    const add = (k, list, face, dir) => { const id = ++gangs, born = list.map(([x, y], i) => ({ k, id, x, y, face: i === face, dir, keys: [], end: 99, joins: [list.some(c => c[0] === x + 1 && c[1] === y), list.some(c => c[0] === x && c[1] === y + 1)], top: face >= 0 && x === list[face][0] && !list.some(c => c[0] === x && c[1] > y) })); blocks.push(...born); return born; };
    const fall = (bs, t, land) => { for (const b of bs) { key(b, t, b.y + 6.4); key(b, land - .16, b.y + 2.2); key(b, land, b.y); } };
    const clear = (rows, t) => { for (const b of alive()) { if (rows.includes(b.y)) { b.end = t + .3; b.flash = t; } else { const n = rows.filter(r => r < b.y).length; if (n) { key(b, t + .3, b.y); key(b, t + .45, b.y -= n); b.joins = [b.joins[0], false]; } } } };
    fall(add('I', [[0, 0], [1, 0], [2, 0], [3, 0]], 3, [1, 0]), .1, 1.5);
    fall(add('J', [[4, 0], [5, 0], [5, 1], [5, 2]], 3, [-1, 0]), 2.5, 3.7); clear([0], 3.7);
    fall(add('T', [[0, 0], [1, 0], [2, 0], [1, 1]], 3, [0, 1]), 4.2, 5.4);
    fall(add('Z', [[3, 0], [4, 0], [2, 1], [3, 1]], 2, [-1, 0]), 5.6, 6.8); clear([0], 6.8);
    for (const b of alive()) { b.end = 8.62 + Math.abs(b.x - 3) * .03; b.shot = true; }
    const dutch = add('O', [[3, 0], [2, 0], [2, 1], [3, 1]], 0, [0, -1]); for (const b of dutch) { key(b, 7.3, b.y + 6.4); key(b, 8.3, b.y + 4); key(b, 8.55, b.y + 3.8); key(b, 8.68, b.y + 5); key(b, 9.7, b.y + 4.6); key(b, 10.2, b.y + 2.4); key(b, 10.36, b.y); }
    for (const [i, x] of [0, 1, 4, 5].entries()) for (const y of [0, 1]) for (const b of add('R', [[x, y]], -1)) { key(b, 9 + i * .05, y - 2.3); key(b, 9.6 + i * .05, y); }
    clear([0, 1], 10.4);
    const SHOTS = [[1.95, 3, 0, 1, 0, 2.2], [8.55, 3, 3.6, 0, -1, 3.4]];

    /* two sets of little boxes, lit and glowing, placed again every frame */
    const kit = (n, mat) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n); m.frustumCulled = false; m.setColorAt(0, C.set('#fff')); m.castShadow = !mat.isMeshBasicMaterial; m.bright = m.castShadow ? 1.55 : 1; m.position.set(-2.5 * A, A / 2, -.28); g.add(m); return m; };
    const lit = kit(420, new THREE.MeshLambertMaterial()), glow = kit(170, new THREE.MeshBasicMaterial()), flash = new THREE.PointLight('#ffb35c', 0, 6, 1.1); g.add(flash);
    const box = (m, x, y, z, w, h, d, c) => { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M4.makeScale(w * A, h * A, d * A).setPosition(x * A, y * A, z * A)); m.setColorAt(m.count++, C.set(c).multiplyScalar(m.bright)); }; // brighter, since the frame shades them
    const yAt = (b, u) => { const k = b.keys; if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u < k[i][0]) { const [t0, y0] = k[i - 1], [t1, y1] = k[i]; return y0 + (y1 - y0) * (u - t0) / (t1 - t0); } return k[k.length - 1][1]; };
    const bits = (x, y, age, n, seed, fire) => { if (age < 0 || age > .75) return; for (let k = 0; k < n; k++) { const q = k / n * 6.283 + rnd(seed, k), v = 1.5 + rnd(k, seed, 2) * 4, s = (.12 + rnd(k, seed) * .2) * (1 - age / .75); box(glow, x + Math.cos(q) * v * age, y + Math.sin(q) * v * age + 2 * age - 6 * age * age, .6 + rnd(k, 3, seed) * age * 3, s, s, s, fire ? ['#fff0b0', '#ffb53c', '#f0602f'][k % 3] : ['#fff3c8', '#ffcf4d'][k & 1]); } };
    const tick = t => {
      const u = t % LOOP; lit.count = glow.count = 0; let light = 0;
      for (const b of blocks) {
        const L = LOOK[b.k], x = b.x, y = yAt(b, u); if (u < b.keys[0][0]) continue;
        if (u >= b.end) { bits(x, y, u - b.end, b.shot ? 7 : 4, b.id * 7 + x, b.shot); continue; }
        const white = b.flash && u > b.flash, m = white ? glow : lit, s = Math.min(1, (u - b.keys[0][0]) / .12) * (white ? 1 - (u - b.flash) * 1.4 : 1), c = white ? '#fff3c8' : L[0];
        box(m, x, y, 0, .94 * s, .94 * s, .92 * s, c); if (white) continue;
        if (b.joins[0]) box(lit, x + .5, y, 0, .3, .9, .88, c); if (b.joins[1]) box(lit, x, y + .5, 0, .9, .3, .88, c);
        if (b.face) {
          const blink = (u + b.id) % 2.7 < .12, [dx, dy] = b.dir;
          for (const q of [-.22, .22]) { box(lit, x + q, y + .14, .48, .27, blink ? .06 : .32, .06, '#fffaf0'); if (!blink) box(lit, x + q + dx * .05, y + .12 + dy * .06, .52, .13, .18, .05, '#2a161b'); }
          box(lit, x, y - .26, .48, .94, .26, .1, L[3]);
          const shot = SHOTS.find(q => q[1] === x && Math.abs(q[0] - u) < .5 && q[3] === dx), kick = shot && u > shot[0] ? Math.exp(-(u - shot[0]) * 9) * .25 : 0, big = b.k === 'O';
          box(lit, x + dx * (.4 - kick), y - .05 + dy * (.45 - kick), .68, dx ? (big ? .8 : .95) : big ? .46 : .2, dy ? (big ? .8 : .8) : .2, big ? .46 : .2, '#4b505c'); box(lit, x + dx * .05, y - .05 + dy * .1, .68, .26, .26, .26, '#7a4527');
        } else box(lit, x, y, .47, b.k === 'R' ? .5 : .34, b.k === 'R' ? .4 : .34, .06, L[1]);
        if (b.top) { box(lit, x, y + .54, .04, 1.2, .1, 1.1, L[2]); box(lit, x, y + .67, .02, .68, .14, .66, L[3]); box(lit, x, y + .86, .02, .66, .28, .64, L[2]); }
      }
      // the gopher digs its way up, and Long Sal's rifle is waiting
      const hit = 2.02; if (u > .5 && u < hit) { const y = -1 + ease((u - .5) / .5) + Math.abs(Math.sin(u * 9)) * .06; box(lit, 4, y - .1, 0, .7, .74, .6, '#a9673a'); box(lit, 4, y - .2, .3, .4, .4, .1, '#efcf9d'); for (const q of [-.18, .18]) { box(lit, 4 + q, y + .1, .32, .2, .22, .06, '#fffaf0'); box(lit, 4 + q - .04, y + .1, .35, .1, .12, .05, '#1d1015'); } box(lit, 4, y + .3, 0, .82, .16, .74, '#ffc531'); box(glow, 4, y + .34, .4, .2, .2, .08, '#fffbe0'); } else bits(4, 0, u - hit, 12, 5, true);
      for (const [at, x, y, dx, dy, len] of SHOTS) { const d = u - at; if (d < 0 || d > .22) continue; const a = Math.max(0, (d - .06) / .16) * len, b = Math.min(1, d / .06) * len, mid = (a + b) / 2 + .8, l = Math.max(.02, b - a), w = dy ? .3 : .16; box(glow, x + dx * mid, y + dy * mid, .68, dx ? l : w, dy ? l : w, .16, '#fff3b0'); box(glow, x + dx * .95, y + dy * .95, .7, .5 - d * 2, .5 - d * 2, .3, '#ffb53c'); light = 7 * (1 - d / .22); flash.position.set((x + dx - 2.5) * A, (y + dy + .5) * A, .9); }
      bits(3, .3, u - 8.62, 26, 9, true); if (u > 8.62 && u < 8.95) { light = 14 * (1 - (u - 8.62) / .33); flash.position.set(.25, .7, 1); }
      flash.intensity = light;
      for (const m of [lit, glow]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      cart.position.x = Math.sin(t * .35) * 2.7; balloon.position.y = 1.7 + Math.sin(t * .9) * .16; balloon.rotation.z = Math.sin(t * .7) * .04;
    };
    const glints = [[-1.8, 4.6, -.3], [.2, 4.6, -.3], [1.8, 4.6, -.3], [2.2, 5.2, -1.6], [-3.8, 1.95, -1.5], [-2.6, 1.95, -1.9], [-4.3, .1, .4], [-3.9, .1, 1.7], [-3, .1, 2.6], [-1.2, .1, 3.7], [1.4, .1, 3.7], [3.6, 1.8, .4], [2.5, .7, .5], [-1.9, 2.4, -.2]];
    return { group: g, tick, glints };
  },

  /* ---------- Cinderwire: a few lands, one lumen well, and two armies who both want it ---------- */
  'cinderwire'() {
    const g = new THREE.Group(), LOOP = 14, R = 4.7, SEED = 5.1, UP = .2;
    g.add(land(R, () => '#33232f', ['#7c566b', '#64465e', '#4c3850'], SEED));
    /* the lands: everything nearer to one middle than to any other, as on the game's map */
    const MID = [[0, .1], [-2.95, -1.35], [-2.95, 1.6], [2.95, -1.35], [2.95, 1.6], [0, -3], [0, 3.1]];
    const PAINT = { you: ['#ff9238', '#c04e28'], ally: ['#ffcb4a', '#a8682a'], bot: ['#45c8ff', '#2f7fae'], bot2: ['#a3a6ff', '#6660b4'], none: ['#a3949a', '#5a414c'] };
    const shape = (i, gap, rim) => {
      let p = []; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832, d = R * rim * (1 + Math.sin(a * 3 + SEED) * .06 + Math.sin(a * 5 + SEED * 2) * .05); p.push([Math.cos(a) * d, Math.sin(a) * d / 1.12]); }
      MID.forEach((m, j) => { if (j === i) return; const [ax, az] = MID[i], l = Math.hypot(m[0] - ax, m[1] - az), nx = (m[0] - ax) / l, nz = (m[1] - az) / l, side = q => (q[0] - ax) * nx + (q[1] - az) * nz - l / 2 + gap, out = []; p.forEach((q, k) => { const w = p[(k + 1) % p.length], a = side(q), b = side(w); if (a <= 0) out.push(q); if (a * b < 0) out.push([q[0] + (w[0] - q[0]) * a / (a - b), q[1] + (w[1] - q[1]) * a / (a - b)]); }); p = out; });
      return new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    };
    const slab = (i, gap, rim, h, c) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(i, gap, rim), { depth: h, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m); return m.material.color; };
    const lands = ['bot', 'you', 'ally', 'bot2', 'bot', 'none', 'none'].map((k, i) => [slab(i, .07, .93, UP - .015, PAINT[k][0]), slab(i, .22, .88, UP, PAINT[k][1])]);
    for (let i = 1; i < 7; i++) { const [x, z] = MID[i], [cx, cz] = MID[0], m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x - cx, z - cz), .03, .15), new THREE.MeshLambertMaterial({ color: '#d9b9a4' })); m.position.set((x + cx) / 2, UP + .005, (z + cz) / 2); m.rotation.y = -Math.atan2(z - cz, x - cx); m.receiveShadow = true; g.add(m); }

    /* Squads: who, where they walk [time, x, z], when each of the three joins, and when each falls. */
    const W = [-1.05, -.45], X = [-1.05, 1.05], Y = [1.05, -.45], Z = [1.05, 1.05], H = i => [MID[i][0], MID[i][1]], C0 = [.95, .4];
    const SQUADS = [
      { k: 'you', walk: [[.6, ...H(1)], [2.5, ...W]], end: [9.72, 4.1, 10.3] }, { k: 'ally', walk: [[.8, ...H(2)], [2.7, ...X]], end: [10.6, 9.1, 11] },
      { k: 'you', walk: [[0, ...H(1)]], from: 12.3 }, { k: 'ally', walk: [[0, ...H(2)]], from: 12.7 },
      { k: 'bot', walk: [[0, ...C0]], end: [4.36, 3.5, 5.2] },
      { k: 'bot2', walk: [[6.3, ...H(3)], [8.2, ...Y], [11.9, ...Y], [13.6, ...H(3)]], end: [99, 9.4, 99] }, { k: 'bot', walk: [[6.5, ...H(4)], [8.4, ...Z], [11.9, ...Z], [12.7, ...C0]], end: [10.1, 99, 99] },
      { k: 'bot', walk: [[0, ...H(4)]], from: 13 }, { k: 'bot2', walk: [[0, ...H(3)]], from: 13.6, only: 1 }, { k: 'bot', walk: [[0, ...C0]], from: 13.2, only: 0 },
    ];
    const SPOT = [[.42, 0], [-.3, -.44], [-.26, .46]], FIGHTS = [[2.6, 5.2], [8.3, 11]];
    const kit = (n, mat, bright) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n); m.frustumCulled = false; m.setColorAt(0, C.set('#fff')); m.castShadow = bright > 1; m.bright = bright; g.add(m); return m; };
    const lit = kit(330, new THREE.MeshLambertMaterial(), 1.8), glow = kit(240, new THREE.MeshBasicMaterial(), 1), flash = new THREE.PointLight('#ffb35c', 0, 6, 1.1); g.add(flash);
    const box = (m, x, y, z, w, h, d, c) => { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M4.makeScale(w, h, d).setPosition(x, y + UP, z)); m.setColorAt(m.count++, C.set(c).multiplyScalar(m.bright)); };
    const bits = (x, z, age, n, seed, cols, big = 1) => { if (age < 0 || age > .7) return; for (let k = 0; k < n; k++) { const q = k / n * 6.283 + rnd(seed, k), v = (.5 + rnd(k, seed, 2) * 1.5) * big, s = (.09 + rnd(k, seed) * .12) * big ** .5 * (1 - age / .7); box(glow, x + Math.cos(q) * v * age, .3 + (1.6 + rnd(k, 5, seed) * 1.6) * age * big ** .5 - 3.4 * age * age, z + Math.sin(q) * v * age, s, s, s, cols[k % cols.length]); } };
    const FIRE = ['#fff0b0', '#ffb53c', '#f0602f'], ICE = ['#ffffff', '#a8ecff', '#4cc4ff'];
    const at = (w, u) => { if (u <= w[0][0]) return [w[0][1], w[0][2], 0]; for (let i = 1; i < w.length; i++) if (u < w[i][0]) { const a = w[i - 1], b = w[i], k = (u - a[0]) / (b[0] - a[0]), move = Math.hypot(b[1] - a[1], b[2] - a[2]) > .01; return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, move ? Math.sign(b[1] - a[1]) || 1 : 0]; } const e = w[w.length - 1]; return [e[1], e[2], 0]; };
    /* a person in a coat and hat with a long rifle, or a thin machine with a visor. dir: 1 faces the Robots */
    const person = (x, y, z, s, dir, step, kick, c) => { const b = (m, dx, dy, dz, w, h, d, q) => box(m, x + dx * dir * s, y + dy * s, z + dz * s, w * s, h * s, d * s, q); b(lit, step * .1, .17, .1, .15, .34, .15, '#3b2b30'); b(lit, -step * .1, .17, -.1, .15, .34, .15, '#3b2b30'); b(lit, 0, .52, 0, .32, .42, .42, c); b(lit, -.21, .56, 0, .14, .3, .3, '#5f6b45'); b(lit, .02, .84, 0, .25, .22, .25, '#e0a27a'); b(lit, .02, .97, 0, .42, .07, .42, '#8a5a42'); b(lit, 0, 1.03, 0, .26, .1, .26, '#8a5a42'); b(lit, .3 - kick, .56, .17, .66, .09, .09, '#33282e'); };
    const robot = (x, y, z, s, dir, step, kick, c) => { const b = (m, dx, dy, dz, w, h, d, q) => box(m, x + dx * dir * s, y + dy * s, z + dz * s, w * s, h * s, d * s, q); b(lit, step * .1, .2, .11, .1, .4, .1, '#3f5268'); b(lit, -step * .1, .2, -.11, .1, .4, .1, '#3f5268'); b(lit, 0, .46, 0, .18, .14, .26, '#3f5268'); b(lit, .02, .68, 0, .34, .32, .5, c); b(lit, .08, .97, 0, .26, .2, .24, '#eef7ff'); b(glow, .22, .97, 0, .05, .08, .24, '#46e0ff'); b(lit, .28 - kick, .6, -.24, .56, .13, .13, '#50647c'); };
    const COAT = { you: '#ff8a34', ally: '#ffc94a', bot: '#4fc4ff', bot2: '#a4a8ff' };
    const well = new THREE.Group(); for (const [x, y, z, s] of [[0, .62, 0, .5], [-.34, .3, .18, .28], [.36, .34, .1, .3]]) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(s), new THREE.MeshLambertMaterial({ color: '#f4e2ff', emissive: '#a070d8' })); m.scale.y = 1.35; m.position.set(x, y, z); m.castShadow = true; well.add(m); } well.position.set(0, UP, -1.05); g.add(well);

    const tick = t => {
      const u = t % LOOP; lit.count = glow.count = 0; let light = 0; const warm = ease((u - 5.4) / .5) - ease((u - 11.2) / .5);
      lands[0].forEach((c, i) => c.set(PAINT.bot[i]).lerp(C.set(PAINT.you[i]), warm));
      for (const [at, cols] of [[5.4, FIRE], [11.2, ICE]]) bits(0, -1.05, u - at, 18, at, cols, 2);
      // the well's light climbs in thin slices, in the colour of whoever holds it
      const beam = '#' + C.set('#9fd8ff').lerp(new THREE.Color('#ffc27a'), warm).getHexString(); for (let k = 0; k < 9; k++) { const y = (k + t * .9 % 1) / 9; box(glow, 0, 1.4 + y * 2.3, -1.05, .5 * (1 - y), .1, .5 * (1 - y), k % 3 ? beam : '#f6e6ff'); }
      well.children[0].position.y = .66 + Math.sin(t * 1.3) * .06;
      SQUADS.forEach((q, n) => {
        const from = q.from || 0; if (u < from) return; const res = q.k === 'you' || q.k === 'ally', dir = res ? 1 : -1, [x, z, go] = at(q.walk, u);
        SPOT.forEach(([sx, sz], i) => {
          if (q.only !== undefined && q.only !== i) return;
          const px = x + sx * dir, pz = z + sz, end = q.end ? q.end[i] : 99, born = from ? Math.min(1, (u - from - i * .08) / .2) : 1; if (born <= 0) return;
          if (u >= end) { bits(px, pz, u - end, 8, n * 5 + i, res ? FIRE : ICE); return; }
          const face = go || dir, fight = !go && Math.abs(x) < 1.3 && FIGHTS.find(f => u > f[0] && u < f[1]); let kick = 0;
          if (fight) { const beat = u * 1.7 + rnd(n, i) , age = (beat % 1) / 1.7, shot = Math.floor(beat); if (age < .16 && rnd(shot, n, i) < .75) {
            kick = .1 * (1 - age / .16); const tx = -px * 1.05 - .1 * dir, tz = pz * .5 + (rnd(shot, i, n) - .5) * 1.1, a = age / .16; box(glow, px + dir * .56, .5, pz + (res ? .15 : -.2), .17 * (1 - a), .17 * (1 - a), .17, '#fff6d0');
            for (const e of [0, .07, .14]) { const k = Math.min(1, a + e); box(glow, px + dir * .5 + (tx - px - dir * .5) * k, .5, pz + (tz - pz) * k, .15, .06, .06, res ? '#ffd45c' : '#b8f3ff'); } } }
          (res ? person : robot)(px, go ? Math.abs(Math.sin(u * 9 + i)) * .05 : 0, pz, 1.12 * born, face, go ? Math.sin(u * 9 + i * 1.7) : 0, kick, COAT[q.k]);
        });
      });
      // a mortar shell from the Resistance, then a sky lance from the Robots
      const m = (u - 3.3) / 1.05; if (m > 0 && m < 1) { const x = -2.9 + 3.6 * m, y = .5 + Math.sin(m * Math.PI) * 2.6; box(glow, x, y, 1.2 - .6 * m, .2, .2, .2, '#ffb53c'); for (let k = 1; k < 5; k++) { const a = m - k * .035; if (a > 0) box(glow, -2.9 + 3.6 * a, .5 + Math.sin(a * Math.PI) * 2.6, 1.2 - .6 * a, .13 - k * .02, .13 - k * .02, .13, '#e88a54'); } }
      bits(.75, .5, u - 4.35, 26, 9, FIRE, 2.2); if (u > 4.35 && u < 4.7) { light = 9 * (1 - (u - 4.35) / .35); flash.color.set('#ffb35c'); flash.position.set(.7, 1, 1); }
      const l = u - 9.65; if (l > -.6 && l < 0) for (let k = 0; k < 10; k++) { const a = k * .628 + u * 2; box(glow, -1.2 + Math.cos(a) * .75, .03, -.4 + Math.sin(a) * .62, .1, .04, .1, '#7fe6ff'); }
      if (l > 0 && l < .4) { const w = .42 * (1 - l / .4); box(glow, -1.2, 2.1, -.4, w, 4.2, w, '#dcf8ff'); light = 9 * (1 - l / .4); flash.color.set('#6fd8ff'); flash.position.set(-1.2, 1, .2); } bits(-1.2, -.4, l, 22, 4, ICE, 2);
      flash.intensity = light;
      for (const k of [lit, glow]) { k.instanceMatrix.needsUpdate = true; k.instanceColor.needsUpdate = true; }
    };
    const glints = [[0, 1.5, -1.05], [-.3, .7, -.8], [.4, .8, -.9], [-4, .25, -.4], [-4.1, .25, .9], [-3.4, .25, 2.4], [-1.5, .25, 3.5], [.6, .25, 3.8], [2.4, .25, 3.1], [-2.6, .25, -2.8], [-1, .25, -3.8], [1.3, .25, -3.6], [3.7, .25, .2]];
    tick(0); return { group: g, tick, glints };
  },

  /* ---------- Roar Deal: a card game on a tree stump, until somebody plays the Rex ---------- */
  'roar-deal'() {
    const g = new THREE.Group(), LOOP = 16, S = .075, COL = ['#ff5f33', '#12b5ae', '#a55ce6', '#ffc62a'], REX = 4, PAPER = '#fffaf0', BACK = '#52338a';
    const pick = (a, i, j) => a[Math.floor(rnd(i, j) * a.length)];
    g.add(land(4.7, (i, j, d) => d < .5 ? pick(['#f3d892', '#ecca80'], i, j) : d < .58 ? '#c8cc6c' : d > .92 ? '#3f9152' : pick(['#7cc257', '#6db550', '#8ccb62'], i >> 1, j >> 1), ['#a8764c', '#8a5d44', '#66453f'], 3.3));
    const put = (v, x, y, z, r = 0, s = S, into = g) => { const o = v.mesh(s); o.position.set(x, y, z); o.rotation.y = r; into.add(o); return o; };
    /* the clearing */
    const stump = new Vox(); stump.ball(0, 0, 0, 16, 1, 16, '#7a4d33'); for (let y = 0; y < 9; y++) stump.ball(0, y, 0, 14.4, .9, 14.4, (x, _, z) => y === 8 ? (Math.hypot(x, z) > 12.8 ? '#8f5d3c' : Math.floor(Math.hypot(x, z) / 2.2) % 2 ? '#f0c98a' : '#e0b172') : (Math.floor(Math.atan2(z, x) * 7) & 1) ? '#8f5d3c' : '#7a4d33'); put(stump, 0, 0, 0);
    const TOP = 9 * S, palm = (x, z, h, r) => { const v = new Vox(); for (let y = 0; y < h; y++) v.box(Math.round(y * y / h * .22) - 1, y, -1, 3, 1, 3, y % 4 ? '#a8744c' : '#865639'); const tx = Math.round(h * .22), leaf = ['#49a857', '#2f8a4c']; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + r; for (let q = 0; q < 15; q++) v.box(Math.round(tx + Math.cos(a) * q) - 1, Math.round(h + 2 + q * .55 - q * q * .075), Math.round(Math.sin(a) * q) - 1, q > 12 ? 1 : 3, 1, q > 12 ? 1 : 3, leaf[q >> 1 & 1]); } put(v, x, 0, z, 0, .085); };
    palm(-2.2, -3.35, 34, .3); palm(-3.35, -2.35, 24, .8);
    const fern = (x, z, c, s = .08) => { const v = new Vox(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + x; for (let q = 0; q < 8; q++) v.box(Math.round(Math.cos(a) * q), Math.round(q * 1.1 - q * q * .1), Math.round(Math.sin(a) * q), 2, 1, 2, c[q >> 1 & 1]); } put(v, x, 0, z, 0, s); };
    const G1 = ['#2fa88a', '#1f8570'], G2 = ['#ff7a9e', '#d94a7c'], G3 = ['#5fbb52', '#3e9447']; fern(.4, -3.7, G1); fern(3.95, .5, G3, .06); fern(-4, -.9, G2, .06); fern(2.6, 2.95, G1, .06); fern(-2.9, 2.75, G3, .06); fern(-1.2, -3.6, G2, .06);
    put(new Vox().ball(0, 0, 0, 7, 6, 5, (x, y) => y > 3 ? '#b5b8ac' : '#92958c'), 1.7, 0, -3.45, .5, .07); put(new Vox().ball(0, 0, 0, 5, 4, 4, (x, y) => y > 2 ? '#b5b8ac' : '#92958c'), -3.6, 0, 1.75, .2, .07);

    /* cards: a cream edge round a colour, with an egg or the Rex on the front. The Rex card glows, so it reads against the sun */
    const HEADART = ['..rrrrr..', '.rryrrrrr', '.rrrrrrrr', 'rrrwrwrw.', 'rrr......', 'rrrrrrrr.', '.rrr.....'], card = (c, s) => { const v = new Vox(); v.box(-7, 0, 0, 15, 21, 1, (i, j) => (i === 0 || i === 14) && (j === 0 || j === 20) ? PAPER : i === 0 || i === 14 || j === 0 || j === 20 ? PAPER : c === REX ? (i > 10 && j < 6 ? COL[0] : i < 4 && j < 6 ? COL[1] : i > 10 && j > 14 ? COL[2] : i < 4 && j > 14 ? COL[3] : '#3a2458') : COL[c]); if (c === REX) for (const [k, q] of v.m) v.m.set(k, '!' + q); v.box(-7, 0, -1, 15, 21, 1, (i, j) => i === 0 || i === 14 || j === 0 || j === 20 ? PAPER : (i + j) % 5 ? BACK : '#6a48a8');
      if (c === REX) HEADART.forEach((r, j) => [...r].forEach((q, i) => q !== '.' && v.box(i - 4, 14 - j, 1, 1, 1, 1, { r: '!#ff6a3c', y: '!#fff04d', w: '!#ffffff' }[q]))); else v.ball(0, 10, 1, 4, 6, .5, '#fff4dc'); const m = new THREE.Group(), q = v.mesh(s); q.position.y = -10.5 * s; m.add(q); g.add(m); return m; };
    const flying = [0, 1, 2, 3, REX].map(c => card(c, .034)), tops = [0, 1, 2, 3, REX].map(c => { const m = card(c, .034); m.rotation.set(-Math.PI / 2, 0, .15); m.position.set(.42, TOP + .1, .05); return m; }), dealt = [0, 1, 2, 3].map(() => card(0, .03));
    put(new Vox().box(-7, 0, -10, 15, 6, 21, (i, j, k) => j < 5 ? (j & 1 ? '#e6d6bd' : PAPER) : i === 0 || i === 14 || k === 0 || k === 20 ? PAPER : (i + k) % 5 ? BACK : '#6a48a8'), -.42, TOP, 0, -.1, .034);

    /* four players. Each sits facing the stump: Pip in front, then Moss, Bramble and Tuck, in the order they play */
    const animal = (fur, belly, hat) => { const v = new Vox(); v.box(-6, 0, -6, 13, 2, 12, '#7a4d33').ball(0, 8, 0, 6.4, 7, 5.6, (x, y, z) => z > 3 && y < 11 && Math.abs(x) < 4 ? belly : fur).ball(0, 14, 1, 5.6, 4.6, 5, fur); for (const s of [-1, 1]) { v.box(s * 5 - 1, 16, 0, 3, 4, 2, fur).box(s * 5, 17, 2, 1, 2, 1, '#f7a9a0').box(s * 3 - 1, 13, 5, 3, 4, 2, '#ffffff').box(s * 3 - (s > 0 ? 1 : 0), 13, 7, 2, 3, 1, '#1c1220').box(s * 6 - 1, 8, 3, 3, 3, 5, fur); } v.box(-1, 11, 6, 2, 1, 2, '#3a2024').box(-1, 5, -10, 3, 3, 5, fur); hat(v); const o = new THREE.Group(), fan = new Vox(); o.add(v.mesh(.068)); for (let k = -2; k <= 2; k++) fan.box(k * 3 - 2, 9 - Math.abs(k), 9 + (k & 1), 5, 7, 1, (i, j) => i === 0 || i === 4 || j === 0 || j === 6 ? PAPER : BACK); o.fan = fan.mesh(.068); o.add(o.fan); g.add(o); return o; };
    const SEAT = [[.15, 2.05], [-1.95, .15], [-.1, -2], [1.95, .15]], who = [
      animal('#ee9a4e', '#ffe9c4', v => v.ball(0, 19, 0, 5.5, 3.5, 5.2, '#fffdf2')),
      animal('#7fa2d6', '#eef4fb', v => { v.ball(0, 19, 0, 7.6, 4, 7.2, (x, y, z) => y < 19 ? '#fff3dc' : (x + 9) % 5 < 2 && (z + 9) % 5 < 2 ? '#fffdf4' : '#ec3f3f'); }),
      animal('#9c6242', '#f0c998', v => { v.box(3, 18, 2, 6, 6, 1, (i, j) => i > 1 && i < 4 && j > 1 && j < 4 ? '#ffd23d' : '#ff7fae'); }),
      animal('#f1ddb4', '#fffaf0', v => { v.ball(0, 19, 0, 6.6, 3, 6.2, (x, y) => (x + y) & 1 ? '#a8743c' : '#8a5a2c').box(0, 21, 0, 1, 3, 1, '#6d4420'); }),
    ]; who.forEach((o, i) => { o.home = SEAT[i]; o.turn = Math.atan2(-SEAT[i][0], -SEAT[i][1]); });

    /* the Rex: loose parts that turn about their joints. Forward is +x */
    const RED = '#ea5a35', DARK = '#7a2333', SAND = '#ffd9a0', rex = new THREE.Group(), trunk = new THREE.Group(); g.add(rex); rex.add(trunk);
    const joint = (v, x, y, z, into) => { const o = new THREE.Group(), m = v.mesh(S); m.position.set(-x * S, -y * S, -z * S); o.add(m); o.position.set(x * S, y * S, z * S); into.add(o); return o; };
    const hide = low => (x, y) => y < low + x * .25 ? SAND : (x + 60) % 6 < 2 && y > low + 6 + x * .3 ? DARK : RED;
    const chest = new Vox().ball(0, 17, 0, 10, 7, 5.6, hide(13)).ball(8, 22, 0, 5.5, 7, 4.4, hide(17)); for (const s of [-1, 1]) chest.box(9, 15, s * 5 - 1, 5, 2, 2, RED).box(13, 13, s * 5 - 1, 2, 2, 2, SAND); joint(chest, 0, 15, 0, trunk);
    const rear = new Vox(); for (let k = 0; k < 22; k++) { const r = 5.4 * (1 - k / 23); rear.ball(-7 - k, 17 + k * k * .012, 0, 1.2, r, r * .85, hide(15)); } const tail = joint(rear, -7, 17, 0, trunk);
    const top = new Vox().ball(11, 29, 0, 5.4, 5, 4.6, RED).box(11, 26, -4, 13, 5, 9, RED).box(11, 31, -3, 13, 1, 7, RED).box(24, 26, -3, 2, 5, 7, RED).box(9, 34, -4, 6, 1, 2, DARK).box(9, 34, 3, 6, 1, 2, DARK).box(25, 30, -3, 1, 1, 2, DARK).box(25, 30, 2, 1, 1, 2, DARK); for (const s of [-1, 1]) { top.box(12, 30, s * 5 - (s < 0 ? 0 : 1), 4, 4, 1, '#fff04d').box(14, 30, s * 5 + (s < 0 ? -1 : 0), 2, 3, 1, '#1a1016').box(11, 33, s * 5 + (s < 0 ? -1 : 0), 5, 1, 1, DARK); for (let x = 14; x < 25; x += 3) top.box(x, 24, s * 4, 1, 2, 1, '#ffffff'); } for (let z = -3; z < 5; z += 2) top.box(25, 24, z, 1, 2, 1, '#ffffff'); const head = joint(top, 10, 26, 0, trunk);
    const chin = new Vox().box(9, 21, -4, 14, 3, 9, (i, j, k) => j === 2 ? '#d8455c' : j ? RED : SAND); for (const s of [-1, 1]) for (let x = 13; x < 23; x += 3) chin.box(x, 24, s * 3, 1, 1, 1, '#ffffff'); const jaw = new THREE.Group(); { const m = chin.mesh(S); m.position.set(-10 * S, -25 * S, 0); jaw.add(m); jaw.position.set(0, -S, 0); head.add(jaw); }
    const legs = [-1, 1].map(s => joint(new Vox().ball(0, 13, s * 5, 5, 6, 3, RED).box(-3, 3, s * 5 - 1, 4, 7, 3, RED).box(-3, 0, s * 5 - 2, 8, 3, 5, (i) => i > 6 ? PAPER : RED), 0, 15, s * 5, rex));

    const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 90); dust.frustumCulled = false; dust.setColorAt(0, C.set('#fff')); g.add(dust);
    const speck = (x, y, z, s, c) => { if (dust.count >= 90) return; dust.setMatrixAt(dust.count, M4.makeScale(s, s, s).setPosition(x, y, z)); dust.setColorAt(dust.count++, C.set(c)); };
    const puff = (x, y, z, age, n, seed, cols) => { if (age < 0 || age > .6) return; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + seed, v = 1 + rnd(k, seed) * 1.6; speck(x + Math.cos(a) * v * age, y + (1.4 + rnd(seed, k)) * age - 2.4 * age * age, z + Math.sin(a) * v * age, .2 * (1 - age / .6), cols[k % cols.length]); } };
    /* turns: [time, player, card]. Moss is chomped, so misses a turn */
    const TURNS = [[.3, 2, 1], [1.4, 3, 1], [2.5, 0, REX], [12.3, 2, 0], [13.4, 3, 3], [14.5, 0, 3], [15.2, 1, 1]], span = (u, a, b) => ease((u - a) / (b - a)), P = new THREE.Vector3();
    const bump = (u, a, b) => u > a && u < b ? Math.sin((u - a) / (b - a) * Math.PI) : 0;
    const tick = t => {
      const u = t % LOOP; dust.count = 0; flying.forEach(m => { m.visible = false; }); dealt.forEach(m => { m.visible = false; });
      let last = TURNS[TURNS.length - 1][2]; const act = [0, 0, 0, 0];
      for (const [at, p, c] of TURNS) {
        const land = at + (c === REX ? 2 : .55); act[p] += bump(u, at - .2, at + .35); if (u >= land) last = c; if (u < at || u >= land) continue;
        const m = flying[c], [x, z] = SEAT[p], k = (u - at) / (land - at); m.visible = true;
        if (c !== REX) { const e = ease(k); m.scale.setScalar(1); m.position.set(x * .7 + (.42 - x * .7) * e, .8 + (TOP - .7) * e + Math.sin(k * Math.PI) * 1.1, z * .7 + (.05 - z * .7) * e); m.rotation.set(-Math.PI / 2 * e, 0, k * 6.4); }
        else { const up = span(k, 0, .25), down = span(k, .8, 1), big = up - down; m.scale.setScalar(1 + big * 1.7); m.position.set(x * .7 * (1 - up) + .42 * down, .8 + (TOP - .7) * down + big * 2.1, z * .7 * (1 - up) + big * .4 + .05 * down); m.rotation.set(-Math.PI / 2 * down - .12 * big, up * 6.283, .15 * down); }
      }
      tops.forEach((m, c) => { m.visible = c === last; }); puff(.4, TOP, .1, u - 4.5, 12, 3, ['#fff6e2', '#ffc62a', '#ff5f33']);

      // where the Rex is on its lap of the table, and what each part is doing
      const lap = span(u, 5.1, 7.3) * 3.85 + span(u, 9.9, 11.7) * 2.433, phi = -.72 + lap, run = Math.max(bump(u, 5, 7.4), bump(u, 9.8, 11.8)) > .12 ? 1 : 0, stop = span(u, 7, 7.4) - span(u, 9.6, 10), nap = 1 - span(u, 3.9, 4.4) + span(u, 11.9, 12.8), roar = bump(u, 4.35, 5.05) ? Math.min(1, bump(u, 4.35, 5.05) * 2) : 0, w = u * 13;
      const lunge = bump(u, 7.35, 7.85), held = u > 7.62 && u < 9.1, shake = held ? span(u, 7.8, 8) * (1 - span(u, 8.8, 9.05)) : 0, spit = bump(u, 8.95, 9.35), R = 1 + stop * .02;
      rex.position.set(Math.cos(phi) * 3.12 * R, Math.abs(Math.sin(w)) * .1 * run, Math.sin(phi) * 2.85 * R); rex.rotation.y = -phi - Math.PI / 2 * (1 + stop + nap * .22);
      trunk.position.y = -nap * .52 + Math.sin(t * 1.6) * .02; trunk.position.x = lunge * .3; trunk.rotation.z = -nap * .1 + roar * .2 - run * .1 - lunge * .42 + (span(u, 7.62, 7.95) - span(u, 9, 9.5)) * .16 - spit * .2; trunk.rotation.y = Math.sin(u * 19) * .16 * shake;
      head.rotation.set(0, Math.sin(u * 19) * .3 * shake, -nap * .42 + roar * .25 + shake * .15); jaw.rotation.z = -Math.max(roar * .75 + Math.sin(u * 50) * .05 * roar, u > 7.1 && u < 7.62 ? .7 : 0, held ? .3 : 0, spit * .8, run * .15); tail.rotation.y = Math.sin(t * 1.7) * .16 + Math.sin(w * .5) * .18 * run;
      legs.forEach((l, i) => { l.rotation.z = run * Math.sin(w + i * Math.PI) * .65; l.scale.y = 1 - nap * .5; l.position.y = 15 * S * (1 - nap * .5); });
      if (run) for (let k = 0; k < 4; k++) { const age = (u * 6 + k / 4) % 1; speck(rex.position.x + (rnd(k, 3) - .5) * .8, .1 + age * .4, rex.position.z + (rnd(k, 5) - .5) * .7, .2 * (1 - age), '#f3e3b8'); }
      if (roar) for (let k = 0; k < 9; k++) { const age = (u * 2.6 + k / 9) % 1, a = rex.rotation.y + (rnd(k, 8) - .5) * .9; speck(rex.position.x + Math.cos(a) * (2 + age * 1.6), 2.3 + (rnd(k, 2) - .5) * 1.4 * age, rex.position.z - Math.sin(a) * (2 + age * 1.6), .13 * (1 - age * .6), '#fff6e2'); }

      const fear = span(u, 4.3, 4.6) * (1 - span(u, 9.6, 10.4)); rex.updateWorldMatrix(true, true);
      who.forEach((o, i) => {
        const [x, z] = o.home; o.position.set(x, act[i] * .28 + Math.abs(Math.sin(u * 11 + i * 1.4)) * .1 * fear, z); o.rotation.set(0, o.turn + Math.sin(t * .8 + i * 2) * .1, 0); o.scale.setScalar(1); o.fan.visible = true;
        if (i !== 1) return;
        if (u > 7.6 && u < 9.6) { P.set(15 * S, -5 * S, 0); head.localToWorld(P); g.worldToLocal(P); P.y -= 1.2; }
        if (held) { o.position.lerp(P, span(u, 7.62, 7.85)); o.rotation.set(0, o.turn - 1 * span(u, 7.62, 7.9), Math.sin(u * 19 - .8) * .45 * shake); o.fan.visible = false; }
        else if (u >= 9.1 && u < 9.6) { const k = (u - 9.1) / .5; o.position.set(x, 0, z).lerp(P, 1 - k); o.position.y += Math.sin(k * Math.PI) * .5 + .65 * (1 - Math.cos(k * 6.283)); o.position.x += .65 * Math.sin(k * 6.283); o.rotation.set(0, o.turn - 1 + k, k * 6.283); o.fan.visible = false; }
        else if (u >= 9.6 && u < 10) { const k = Math.sin((u - 9.6) * 24) * .25 * (1 - (u - 9.6) / .4); o.scale.set(1 + k, 1 - k, 1 + k); }
      });
      puff(-1.7, .9, .2, u - 7.62, 12, 5, ['#ffffff', '#ffc62a', '#fff6e2']); puff(-1.95, .1, .15, u - 9.6, 10, 8, ['#f3e3b8', '#ffffff']);
      dealt.forEach((m, i) => { const k = (u - 10 - i * .22) / .5; if (k < 0 || k > 1) return; const e = ease(k); m.visible = true; m.position.set(-.42 - 1.1 * e, TOP + .3 + Math.sin(k * Math.PI) * 1 + .1 * e, .12 * e); m.rotation.set(Math.PI / 2 * (1 - e), Math.PI / 2 * e, k * 6.28); });
      dust.instanceMatrix.needsUpdate = true; dust.instanceColor.needsUpdate = true;
    };
    const glints = [[-1.9, 3.4, -3.3], [-2.6, 3.1, -3.2], [-3, 2.5, -2.3], [-.9, .8, .5], [.9, .8, -.5], [-.4, 1, .1], [-4.1, .1, .3], [-3.5, .5, 1.8], [-1.9, .1, 3.2], [.2, .1, 3.7], [1.9, .1, 3.3], [3.7, .1, 1.5], [1.7, .5, -3.4]];
    tick(0); return { group: g, tick, glints };
  },
};

/* ---------- islands with no game yet: only a shape ---------- */
const SHAPES = [
  g => { const v = new Vox(); for (let y = 0; y < 52; y++) { const r = Math.max(1, 9 - y * .16 + Math.sin(y * .5)); v.box(Math.round(-r - 4), y, Math.round(-r), Math.round(r * 2), 1, Math.round(r * 2), '#8d7396'); } for (let y = 0; y < 30; y++) { const r = Math.max(1, 7 - y * .2); v.box(Math.round(14 - r), y, Math.round(4 - r), Math.round(r * 2), 1, Math.round(r * 2), '#8d7396'); } g.add(v.mesh(.085)); },
  g => { const v = new Vox(); for (let a = 0; a <= 3.15; a += .02) v.box(Math.round(Math.cos(a) * 21) - 3, Math.round(Math.sin(a) * 30), -3, 7, 6, 7, '#8d7396'); v.box(-24, 0, -4, 7, 9, 8, '#8d7396').box(18, 0, -4, 7, 14, 8, '#8d7396'); g.add(v.mesh(.085)); },
];
GG.mistIsland = i => {
  const g = new THREE.Group(); g.add(land(4.1 - i * .3, () => '#8f7f92', ['#80688a', '#6e5880'], 4 + i * 2.7, (x, z, d) => Math.max(0, .7 - d) * .8)); SHAPES[i % SHAPES.length](g);
  const glints = []; for (let k = 0; k < 4; k++) glints.push([-3.4 + rnd(k, i) * 2, .3 + rnd(k, i, 4) * 2.4, -1 + rnd(k, i, 7) * 3]);
  return { group: g, tick() {}, glints };
};
})();
