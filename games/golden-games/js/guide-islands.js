/* Golden Games: the guide's four islands. A small lantern robot describes, plays, refines and releases a game.
   Each island returns { group, tick(t), glints }, the same as the game islands in islands.js. */
(function () {
'use strict';
const GG = window.GG, Vox = window.NS.vox.Vox, U = .085;
const INK = '#33283c', CREAM = '#fff0d2', GOLD = '#f2b04a', PLUM = '#8a3f78', TEAL = '#2fa39a', CORAL = '#ef6a4c';
const rnd = (a, b = 0) => Math.abs(Math.sin(a * 91.7 + b * 47.3) * 9973.7) % 1;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const ROCK = ['#a5705f', '#8a5a62', '#6c4a63'];
const ground = (a, b, rim, seed) => GG.land(4.5, (i, j, d) => d > .88 ? rim : rnd(i >> 1, j >> 1) > .5 ? a : b, ROCK, seed);
const put = (g, o, x, y, z, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; g.add(o); return o; };
// Draws rows of text as cubes, one per #, with the picture's bottom left at x, y.
const pix = (v, rows, x, y, z, c) => { rows.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') v.set(x + i, y + rows.length - 1 - j, z, c); })); return v; };

function robot() {
  const g = new THREE.Group(), b = new Vox();
  b.box(-4, 0, -2, 3, 2, 5, INK).box(2, 0, -2, 3, 2, 5, INK).box(-5, 2, -4, 11, 9, 8, (i, j) => j === 0 ? '#c97f3a' : GOLD);
  b.box(-4, 4, 4, 9, 6, 1, INK).box(-2, 6, 5, 1, 3, 1, '!#fff3b0').box(2, 6, 5, 1, 3, 1, '!#fff3b0').box(0, 5, 5, 1, 1, 1, '!#ffb48a');
  b.box(-4, 11, -3, 9, 1, 6, '#ffd98a').box(0, 12, 0, 1, 3, 1, INK).box(-1, 15, -1, 3, 3, 3, '!#ffe08a');
  g.add(b.mesh(U));
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 6 * U, 8 * U, 0); a.add(new Vox().box(-1, -6, -1, 2, 6, 3, '#c97f3a').mesh(U)); g.add(a); return a; });
  return Object.assign(g, { arms });
}
const tree = (h, a, b) => { const v = new Vox().box(-1, 0, -1, 3, 6, 3, '#7a4b45'); for (let k = 0; k < 3; k++) { const r = 6 - k * 2; v.box(-r, 5 + k * h, -r, r * 2 + 1, h, r * 2 + 1, (i, j) => j === 0 ? b : a); } return v.mesh(U); };
const flower = c => new Vox().box(0, 0, 0, 1, 3, 1, '#4f7f5a').box(-1, 3, -1, 3, 1, 3, c).set(0, 4, 0, '!#ffe08a').mesh(U);
const garden = (g, spots, colours) => spots.forEach(([x, z], i) => put(g, flower(colours[i % colours.length]), x, 0, z, i));

GG.ISLANDS = {
  /* ---------- describe: dots, then an idea for a game ---------- */
  say() {
    const g = new THREE.Group(); g.add(ground('#6fa06a', '#7fae6c', '#93b56e', 1.1));
    const bot = put(g, robot(), -1.9, 0, 1.5, .5), talk = put(g, new THREE.Group(), .75, 1.75, -.4, -.12), v = new Vox();
    for (const [x, y, w, h] of [[-21, 2, 43, 24], [-20, 1, 41, 26], [-19, 0, 39, 28]]) v.box(x, y, -2, w, h, 3, CREAM).box(x, y, 1, w, h, 1, '!#fbe3c0'); // the front glows, as the sun is behind it
    for (let k = 0; k < 9; k++) v.box(-19 + k, -k, -2, Math.max(1, 9 - k), 1, 4, '!#fbe3c0');
    talk.add(v.mesh(U));
    const dots = [-10, 0, 10].map(x => { const d = new Vox().box(x - 2, 11, 2, 5, 5, 1, PLUM).mesh(U); talk.add(d); return d; });
    const ideas = [
      [['.....###########.....', '..#################..', '.####.#######...####.', '####...######...#####', '###.....#####...#####', '####...##############', '#####.###...##...####', '#########...##...####', '#####################', '######.........######', '#####...........#####', '.###.............###.'], TEAL],
      [['.........##..........', '........####.........', '.......##..##........', '......##....##...#...', '.....####..####.###..', '....###########.####.', '...#################.', '..###################', '.####################', '#####################', '#####################'], CORAL],
      [['...###.......###...', '..#####.....#####..', '.#######...#######.', '###################', '###################', '.#################.', '..###############..', '...#############...', '.....#########.....', '.......#####.......', '.........#.........'], PLUM],
    ].map(([rows, c]) => { const m = pix(new Vox(), rows, -(rows[0].length >> 1), 8, 2, c).mesh(U); talk.add(m); return m; });
    put(g, tree(5, '#3f8a6a', '#2f6f5e'), 3, 0, -1.9); put(g, tree(4, '#58a06a', '#3f7f5a'), -3, 0, -1.7);
    garden(g, [[-3.4, .6], [2.9, 1.2], [1.6, 2.7], [.2, 3.2], [-.6, 2.7], [3.6, .2]], [CORAL, CREAM, '#d58fc0']);
    const tick = t => {
      const u = t % 4, n = Math.floor(t / 4) % 3, shown = u > 1.7;
      dots.forEach((d, i) => { d.visible = !shown && u > .25 + i * .35; d.position.y = Math.max(0, Math.sin((u - .25 - i * .35) * 6)) * .1; });
      ideas.forEach((m, i) => { m.visible = shown && i === n; m.scale.setScalar(.2 + .8 * ease((u - 1.7) / .25)); m.position.y = (1 - m.scale.y) * 13 * U; });
      talk.position.y = 1.75 + Math.sin(t * 1.3) * .07;
      bot.position.y = Math.max(0, Math.sin(t * 7)) * (shown ? 0 : .06); bot.arms[1].rotation.z = shown ? 2.5 + Math.sin(t * 9) * .15 : .25 + Math.sin(t * 7) * .12; bot.arms[0].rotation.z = -.2;
    };
    return { group: g, tick, glints: [[-1.9, 1.4, 1.6], [-1.1, 4.1, -.1], [2.5, 3.9, -.2], [-3.9, .1, .8], [3.7, .1, .9], [-.5, .1, 3.7], [3, 1.9, -1.8]] };
  },

  /* ---------- play: a jumping game on a giant phone ---------- */
  play() {
    const g = new THREE.Group(); g.add(ground('#4f8f98', '#5b9ca0', '#7fb3a0', 2.4));
    const phone = put(g, new THREE.Group(), .5, .1, -.5, -.22); phone.rotation.x = -.1;
    phone.add(new Vox().box(-14, 0, -2, 29, 47, 4, INK).box(-12, 5, 2, 25, 37, 1, (i, j) => j < 7 ? '!#5a8f6a' : j < 9 ? '!#8cc07a' : j > 27 ? '!#8f86c8' : j > 18 ? '!#c79ac8' : '!#f0b8a4').box(-2, 2, 2, 5, 1, 1, '#8d7396').box(-15, 28, -1, 1, 7, 2, GOLD).mesh(U));
    const inner = new THREE.Group(); inner.position.z = 3 * U; phone.add(inner);
    const sun = new Vox().box(-2, 0, 0, 5, 5, 1, '!#ffe9a0').mesh(U); sun.position.set(6 * U, 33 * U, 0); inner.add(sun);
    const hero = new Vox().box(-2, 0, 0, 5, 5, 1, '!#ffcf4a').box(1, 3, 1, 1, 1, 1, '!#33283c').box(-2, 0, 1, 2, 1, 1, '!#d5803a').mesh(U); inner.add(hero);
    const blocks = [0, 1].map(i => { const m = new Vox().box(-1, 0, 0, 3, 4 + i * 2, 1, i ? '!#7a3f78' : '!#d8503e').mesh(U); inner.add(m); return m; });
    const coins = [0, 1].map(() => { const m = new Vox().box(-1, 0, 0, 2, 3, 1, '!#fff3b0').mesh(U); inner.add(m); return m; });
    const bot = put(g, robot(), -2.2, 0, 1.7, 2.5);
    put(g, tree(5, '#d9786a', '#a8505c'), 3.3, 0, -1.2); put(g, tree(4, '#e39a5a', '#b56a48'), -3, 0, -1.8);
    garden(g, [[2.8, 1.8], [1.4, 3], [-.4, 3.3], [3.7, .4], [-3.8, .4]], ['#ffd98a', CREAM, CORAL]);
    const X = [-7 * U, 17], SPAN = 30, tick = t => {
      const run = t * 8; let up = 0;
      blocks.forEach((m, i) => { const x = 14 - ((run + i * SPAN / 2) % SPAN); m.position.set(x * U, 14 * U, 0); m.visible = x > -11.5 && x < 11.5; const d = Math.abs(x + 7) / 6.5; if (d < 1) up = Math.max(up, 1 - d * d); });
      coins.forEach((m, i) => { const x = 14 - ((run + i * SPAN / 2) % SPAN); m.position.set(x * U, 27 * U, 0); m.visible = x > -5 && x < 11.5; });
      hero.position.set(X[0], (14 + up * 10) * U, 0); hero.rotation.z = -up * .25;
      bot.arms[0].rotation.x = bot.arms[1].rotation.x = -1.25 - (up > .1 ? .35 : 0); bot.position.y = up * .12;
    };
    return { group: g, tick, glints: [[-.5, 4.1, -.3], [1.7, 4.1, -.5], [-2.2, 1.4, 1.7], [-3.9, .1, 1.2], [3.8, .1, 1], [.4, .1, 3.7], [3.3, 1.9, -1.1]] };
  },

  /* ---------- refine: a brush gives everything a new colour ---------- */
  change() {
    const g = new THREE.Group(); g.add(ground('#a98a9c', '#b795a2', '#c9a59c', 3.2));
    const SETS = [['#8f8598', '#756c82'], [CORAL, '#b84a48'], [TEAL, '#1f7c80'], [GOLD, '#c97f3a']];
    const make = [
      (a, b) => tree(6, a, b),
      (a, b) => new Vox().box(-9, 0, -7, 19, 12, 14, a).box(-2, 0, 7, 5, 8, 1, INK).box(-7, 5, 7, 3, 4, 1, '!#ffe9a0').box(5, 5, 7, 3, 4, 1, '!#ffe9a0').box(-10, 12, -8, 21, 3, 16, b).box(-7, 15, -6, 15, 3, 12, b).box(-4, 18, -4, 9, 3, 8, b).mesh(U),
      (a, b) => new Vox().box(-1, 0, -1, 2, 20, 2, INK).box(1, 12, 0, 12, 8, 1, (i, j) => (i >> 2) + (j >> 2) & 1 ? a : b).box(-4, 0, -4, 8, 2, 8, b).mesh(U),
    ], at = [[-2.5, -.6], [0, -1.3], [2.3, -.3]];
    const things = make.map((f, i) => SETS.map(c => put(g, f(...c), at[i][0], 0, at[i][1])));
    const brush = new THREE.Group(), tip = {}; g.add(brush);
    brush.add(new Vox().box(-1, 13, -1, 3, 22, 3, (i, j) => j > 18 ? CREAM : PLUM).box(-2, 8, -2, 5, 5, 5, '#d9cbe0').mesh(U));
    for (let k = 1; k < 4; k++) { tip[k] = new Vox().box(-2, 3, -2, 5, 5, 5, SETS[k][0]).box(-1, 0, -1, 3, 3, 3, SETS[k][0]).mesh(U); brush.add(tip[k]); }
    const bot = put(g, robot(), -.6, 0, 2, .15);
    [[-3.3, 1.6, CORAL], [2.6, 1.8, TEAL], [1.4, 2.9, GOLD], [-2.1, 2.9, PLUM]].forEach(([x, z, c], i) => put(g, new Vox().box(-4 + i % 2, 0, -3, 8, 1, 6, c).box(-3, 0, -4, 5, 1, 8, c).mesh(U), x, .002, z));
    // Five seconds a round: over each thing in turn, then up while the next colour is loaded.
    const tick = t => {
      const u = t % 5, round = Math.floor(t / 5), next = round % 3 + 1, old = round ? (round + 2) % 3 + 1 : 0;
      things.forEach((set, i) => { const hit = u - (.9 + i * 1.3), c = hit > 0 ? next : old, pop = hit > 0 && hit < .4 ? Math.sin(hit / .4 * Math.PI) * .16 : 0; set.forEach((m, k) => { m.visible = k === c; m.scale.set(1 + pop * .5, 1 + pop, 1 + pop * .5); }); });
      const w = Math.max(0, Math.min(2, (u - .9) / 1.3)), i = Math.min(1, Math.floor(w)), f = ease(w - i), a = at[i], b = at[i + 1], tops = [2, 1.85, 1.75], off = u > 4 ? ease((u - 4) / .5) : u < .5 ? 1 - ease(u / .5) : 0;
      let x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, y = tops[i] + (tops[i + 1] - tops[i]) * f + Math.sin(f * Math.PI) * .7;
      x += (-.2 - x) * off; y += (2.6 - y) * off; z += (.4 - z) * off;
      brush.position.set(x, y, z); brush.rotation.z = -.35 + Math.sin(u * 5) * .08; for (const k in tip) tip[k].visible = +k === (u > 4.4 ? next % 3 + 1 : next);
      bot.rotation.y = Math.PI + (x * -.3); bot.arms[1].rotation.z = 2.3 + Math.sin(t * 5) * .2; bot.arms[0].rotation.z = -.25;
    };
    return { group: g, tick, glints: [[-.6, 1.4, 2], [-3.9, .1, .3], [3.8, .1, .6], [0, 2, -.6], [3, 1.7, -.2], [-.2, .1, 3.8]] };
  },

  /* ---------- release: up and away, then the next one ---------- */
  launch() {
    const g = new THREE.Group(); g.add(ground('#7d8f9a', '#8a9ba2', '#a3ae9c', 4.3));
    put(g, new Vox().box(-14, 0, -12, 28, 1, 24, (i, k, j) => (i + j) % 8 < 4 && (i < 2 || i > 25 || j < 2 || j > 21) ? GOLD : '#4a4258').mesh(U), .7, 0, -.4);
    put(g, new Vox().box(0, 0, 0, 4, 40, 4, (i, j, k) => (j + i + k) % 6 < 2 ? CORAL : '#b84a48').box(-8, 26, 1, 8, 2, 2, INK).box(-8, 12, 1, 8, 2, 2, INK).mesh(U), 2.1, .08, -1.1);
    const ship = put(g, new THREE.Group(), .7, .5, -.4), v = new Vox();
    for (let y = 0; y < 34; y++) { const r = y < 22 ? 5.5 + Math.sin(y / 22 * Math.PI) * 1.2 : 5.5 * Math.sqrt(1 - ((y - 22) / 12.5) ** 2); v.ball(0, y, 0, r, .6, r, y > 25 ? CORAL : y === 4 || y === 5 ? PLUM : CREAM); }
    v.box(-2, 14, 5, 5, 5, 2, PLUM).box(-1, 15, 7, 3, 3, 1, '!#9ff0e4'); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 5; k++) v.box(x * (6 + k) - (z ? 1 : 0), -4 + (4 - k), z * (6 + k) - (x ? 1 : 0), x ? 1 : 2, 8, z ? 1 : 2, CORAL);
    ship.add(v.mesh(U));
    const fire = new THREE.Group(); fire.add(new Vox().box(-3, -5, -3, 6, 5, 6, '!#ffcf4a').box(-2, -10, -2, 4, 5, 4, '!#ff9a3c').box(-1, -14, -1, 2, 4, 2, '!#f0602f').mesh(U)); ship.add(fire);
    const puffs = Array.from({ length: 12 }, () => { const m = new Vox().ball(0, 3, 0, 3.4, 3.4, 3.4, '#f3dccb').mesh(U); g.add(m); return m; });
    const bot = put(g, robot(), -2.3, 0, 1.6, .5);
    put(g, tree(4, '#3f8a6a', '#2f6f5e'), -3, 0, -1.6); garden(g, [[-3.7, .5], [2.9, 2.1], [.4, 3.2], [-.9, 3]], [CREAM, CORAL, '#ffd98a']);
    const tick = t => {
      const u = t % 9, go = u - 2.2, back = u - 6.2, up = back > 0 ? (1 - ease(back / 2.2)) * 6 : go > 0 ? Math.min(9, go * go * 1.5) : 0;
      ship.visible = !(go > 2.6 && back < 0); ship.position.set(.7 + (go > -.8 && go < .5 ? Math.sin(t * 60) * .02 : 0), .5 + up, -.4);
      fire.visible = go > -.5 && back < 2.1; fire.scale.y = (back > 0 ? .7 : 1) * (1 + Math.sin(t * 40) * .2);
      puffs.forEach((m, i) => {
        const a = i / 12 * 6.283 + .3, start = i < 6 ? go + .4 : back - 1.6, q = (start - (i % 6) * .05) / 1.8; m.visible = q > 0 && q < 1; if (!m.visible) return;
        const r = .7 + ease(q) * 2 * (.7 + rnd(i) * .5); m.position.set(.7 + Math.cos(a * (i < 6 ? 2 : 2)) * r, .05 + q * .5, -.4 + Math.sin(a * 2) * r); m.scale.setScalar(Math.max(.01, Math.sin(q * Math.PI) * 1.1));
      });
      const happy = go > .2 && go < 3; bot.position.y = happy ? Math.abs(Math.sin(t * 7)) * .22 : 0; bot.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (happy ? 2.5 + Math.sin(t * 14) * .25 : .2); });
    };
    return { group: g, tick, glints: [[-2.3, 1.4, 1.6], [2.3, 3.6, -1], [-3.9, .1, 1], [3.8, .1, .6], [.7, .1, 3.7], [-3, 1.7, -1.5]] };
  },
};
})();
