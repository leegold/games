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
