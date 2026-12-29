/* Cinderwire: a battle, as pure numbers. Squads think for themselves until someone gives them an order.
   The same code runs the battle you command and the ones left on automatic. */
(function (G) {
'use strict';
const CW = G.CW, D = CW.data, B = CW.battle = {}, W_ = B.W = 46, H_ = B.H = 28; B.LIMIT = 120; B.HOLD = 14;
const rng = seed => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
B.rng = rng; const hyp = Math.hypot, cl = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- the ground: ruined blocks that stop shots, and low cover that softens them ---------- */
B.arena = (land, open) => {
  const r = rng(land * 7919 + 13), core = open ? { x: 23, y: 14 } : { x: 35, y: 14 }, walls = [], cover = [];
  const clear = (x, y, m) => hyp(x - core.x, y - core.y) > 4.2 + m && x > 8 + m && x < W_ - 2.5 - m;
  for (let k = 0, n = 0; k < 400 && n < 7; k++) { const w = 2.4 + r() * 3.4, h = 2.4 + r() * 3.2, x = 9 + r() * 32, y = 1.5 + r() * (H_ - 3); if (!clear(x, y, Math.max(w, h) / 2)) continue; if (walls.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 3 && Math.abs(b.y - y) < (b.h + h) / 2 + 3)) continue; if (y - h / 2 < 1.6 && y - h / 2 > -.5) continue; if (y + h / 2 > H_ - 1.6 && y + h / 2 < H_ + .5) continue; walls.push({ x, y, w, h, z: 3 + r() * 5 }); n++; }
  const spots = [[core.x - 5, core.y - 4], [core.x - 5, core.y + 4], [core.x + 1, core.y - 5.5], [core.x + 1, core.y + 5.5]]; if (open) spots.push([core.x + 5, core.y - 4], [core.x + 5, core.y + 4]);
  for (const [x, y] of spots) if (!walls.some(b => Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.y - y) < b.h / 2 + 2)) cover.push({ x, y, r: 1.9 });
  for (let k = 0; k < 300 && cover.length < (open ? 12 : 10); k++) { const x = 8 + r() * 33, y = 2.5 + r() * (H_ - 5); if (hyp(x - core.x, y - core.y) < 4 || cover.some(c => hyp(c.x - x, c.y - y) < 5.5) || walls.some(b => Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.y - y) < b.h / 2 + 2)) continue; cover.push({ x, y, r: 1.9 }); }
  const grid = new Uint8Array(W_ * H_); for (let y = 0; y < H_; y++) for (let x = 0; x < W_; x++) if (walls.some(b => Math.abs(b.x - x - .5) < b.w / 2 + .75 && Math.abs(b.y - y - .5) < b.h / 2 + .75)) grid[y * W_ + x] = 1;
  return { land, core, walls, cover, grid };
};
const sees = (a, x0, y0, x1, y1, m = 0) => { for (const b of a.walls) { const hx = b.w / 2 + m, hy = b.h / 2 + m, dx = x1 - x0, dy = y1 - y0; let t0 = 0, t1 = 1, ok = true; for (const [o, d, c, h] of [[x0, dx, b.x, hx], [y0, dy, b.y, hy]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o - c) > h) { ok = false; break; } } else { let p = (c - h - o) / d, q = (c + h - o) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) { ok = false; break; } } } if (ok) return false; } return true; }; B.sees = sees;
const free = (a, x, y) => x >= 0 && y >= 0 && x < W_ && y < H_ && !a.grid[(y | 0) * W_ + (x | 0)];
const nearestFree = (a, x, y) => { x = cl(x, .6, W_ - .6); y = cl(y, .6, H_ - .6); if (free(a, x, y)) return [x, y]; for (let r = 1; r < 9; r += .7) for (let k = 0; k < 16; k++) { const px = x + Math.cos(k * .3927) * r, py = y + Math.sin(k * .3927) * r; if (px > .5 && py > .5 && px < W_ - .5 && py < H_ - .5 && free(a, px, py)) return [px, py]; } return [x, y]; }; B.nearestFree = nearestFree;
const gs = new Float32Array(W_ * H_), from = new Int32Array(W_ * H_);
const route = (a, x0, y0, x1, y1) => { // A* on one-metre squares, then pulled tight
  if (sees(a, x0, y0, x1, y1, .7)) return [[x1, y1]]; [x0, y0] = nearestFree(a, x0, y0); const S = (y0 | 0) * W_ + (x0 | 0), T = (y1 | 0) * W_ + (x1 | 0); gs.fill(1e9); gs[S] = 0; from[S] = -1; const heap = [[0, S]], hx = i => hyp((i % W_) - (x1 | 0), (i / W_ | 0) - (y1 | 0)); let found = false;
  while (heap.length) { let bi = 0; const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (;;) { let c = bi * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[bi][0]) break; [heap[c], heap[bi]] = [heap[bi], heap[c]]; bi = c; } }
    const i = top[1]; if (i === T) { found = true; break; } if (top[0] > gs[i] + hx(i) + .001) continue; const cx = i % W_, cy = i / W_ | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W_ || ny >= H_) continue; const j = ny * W_ + nx; if (a.grid[j] || (dx && dy && (a.grid[cy * W_ + nx] || a.grid[ny * W_ + cx]))) continue; const g = gs[i] + (dx && dy ? 1.414 : 1); if (g < gs[j] - .001) { gs[j] = g; from[j] = i; heap.push([g + hx(j), j]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } } } }
  if (!found) return [[x1, y1]]; const pts = [[x1, y1]]; let i = from[T]; while (i > 0 && i !== S) { pts.unshift([i % W_ + .5, (i / W_ | 0) + .5]); i = from[i]; }
  const out = []; let cx = x0, cy = y0, k = 0; while (k < pts.length) { let j = pts.length - 1; while (j > k && !sees(a, cx, cy, pts[j][0], pts[j][1], .6)) j--; out.push(pts[j]); [cx, cy] = pts[j]; k = j + 1; } return out;
};

/* ---------- setting up ---------- */
B.create = set => {
  const a = B.arena(set.land, set.open), r = rng(set.seed), b = { set, arena: a, t: 0, r, units: [], ev: [], zones: [], drops: [], hold: 0, over: null, seats: {}, atk: set.atk, def: set.def };
  const put = (list, side) => { const n = list.filter(q => q.job !== 'turret').length; let k = 0, g = 0; list.forEach(q => { const T = D.TEAMS[side === 'a' ? set.atk : set.def] || D.TEAMS[0], wild = q.seat < 0, J = D.JOB[q.job]; let x, y;
    if (q.job === 'turret') { x = a.core.x - 2.6; y = a.core.y + (g++ ? 3.4 : -3.4); } else { const per = n > 10 ? 7 : 5, rows = Math.ceil(n / per), row = Math.floor(k / per), inRow = Math.min(per, n - row * per), c = k % per, back = 3.4 + Math.max(0, rows - 2) * 2 - row * 2; k++; y = H_ / 2 + (c - (inRow - 1) / 2) * (per > 5 ? 3.7 : 4.2); x = side === 'a' ? back : set.open ? W_ - back : a.core.x + .6 + row * 2.4; if (!set.open && side === 'd') y = H_ / 2 + (y - H_ / 2) * .8; }
    [x, y] = nearestFree(a, x, y); const max = J.hp * (wild ? .85 : T.hp); const u = { id: q.id, seat: q.seat, side, team: wild ? -1 : T.id, job: q.job, x, y, max, hp: max * Math.max(.08, q.hp), dps: J.dps * (.83 + r() * .34) * (q.fury ? 1.25 : 1) * (wild ? .8 : 1), range: J.range, speed: J.speed * (wild ? 1 : T.speed), n: J.n, face: side === 'a' ? 0 : Math.PI, cd: r() * J.cd, order: { k: 'auto' }, path: null, pt: 0, tgt: null, slow: 0, fast: 0, extra: q.extra, fury: q.fury, think: r() * .5, hurt: 0, home: [x, y], still: 0 };
    if (set.diff === 0 && u.team >= 0 && u.team !== set.you >> 1) u.dps *= .85; b.units.push(u); }); };
  put(set.a, 'a'); put(set.d, 'd'); for (const u of b.units) if (u.seat >= 0 && !b.seats[u.seat]) b.seats[u.seat] = { cds: D.POWERS[u.team].map(p => p.first), auto: true, rate: D.CMDS[u.seat].id === 'choir' ? 1.1 : 1, wait: 2 + r() * 4 };
  b.big = set.d.length > 8; b.alarm = -9; return b;
};
const alive = b => b.units.filter(u => u.hp > 0); B.alive = alive;
B.order = (b, ids, o) => { const us = b.units.filter(u => ids.includes(u.id) && u.hp > 0 && u.job !== 'turret'); us.forEach((u, i) => { u.path = null; if (o.k === 'move') { let dx = 0, dy = 0; if (us.length > 1) { const a = i / us.length * 6.283; dx = Math.cos(a) * 1.5; dy = Math.sin(a) * 1.5; } const [x, y] = nearestFree(b.arena, o.x + dx, o.y + dy); u.order = { k: 'move', x, y }; } else if (o.k === 'attack') u.order = { k: 'attack', id: o.id }; else if (o.k === 'hold') u.order = { k: 'hold' }; else u.order = { k: 'auto' }; }); };
B.power = (b, seat, i, x, y) => { const S = b.seats[seat]; if (!S || S.cds[i] > 0 || b.over) return false; const P = D.POWERS[D.CMDS[seat].team][i]; S.cds[i] = P.cd; x = cl(x, 0, W_); y = cl(y, 0, H_); const team = D.CMDS[seat].team, side = b.units.find(u => u.seat === seat).side; b.ev.push({ t: 'power', id: P.id, seat, x, y, r: P.r });
  if (P.id === 'mortar' || P.id === 'lance') b.drops.push({ id: P.id, x, y, r: P.r, at: b.t + (P.id === 'mortar' ? 1.5 : 1.7), side, team, seat }); else b.zones.push({ id: P.id, x, y, r: P.r, to: b.t + (P.id === 'smoke' ? 9 : P.id === 'jam' ? 4 : 6), side, team }); return true; };
const mult = (b, u, v) => { // everything that changes how hard a hit lands
  let m = 1; const T = D.TEAMS[v.team]; if (v.cover) m *= T ? T.cover : .7; if (v.smoke) m *= .4;
  if (v.job !== 'turret') { let d = Math.abs(Math.atan2(u.y - v.y, u.x - v.x) - v.face) % 6.2832; if (d > 3.1416) d = 6.2832 - d; if (d > 1.9) { m *= 1.45; u.flank = b.t; } }
  if (u.team === 1 && b.units.some(w => w !== u && w.team === 1 && w.side === u.side && w.hp > 0 && hyp(w.x - u.x, w.y - u.y) < 5)) m *= D.TEAMS[1].link; return m; };
const hit = (b, v, dmg, by) => { if (v.hp <= 0) return; v.hp -= dmg; v.hurt = b.t; if (v.side === 'd') b.alarm = b.t; if (by) v.from = by.id; if (v.hp <= 0) { v.hp = 0; b.ev.push({ t: 'dead', id: v.id, x: v.x, y: v.y }); } };

/* ---------- automatic play: march, shoot whoever is nearest, hold the ground ---------- */
function auto(b, u, foes) {
  const far = u.side === 'a' ? 60 : 13; let best = null, bd = 1e9; for (const v of foes) { const d = hyp(v.x - u.x, v.y - u.y) + (sees(b.arena, u.x, u.y, v.x, v.y) ? 0 : 5); if (d < bd) { bd = d; best = v; } }
  if (best && (bd < Math.max(u.range + 3, 11) || (far > 50 && b.t > 70))) return { k: 'attack', id: best.id };
  if (u.side === 'd' && !b.set.open && best && (b.hold > 2 || (b.big && b.alarm > b.t - 3 && bd < 24))) return { k: 'attack', id: best.id }; // the back rows of a big army join in, and nobody watches the ring fall
  if (u.hurt > b.t - 3 && best && bd < 22) return { k: 'attack', id: best.id };
  const c = b.arena.core; if (u.side === 'a' || b.set.open) return hyp(u.x - c.x, u.y - c.y) > 2.4 ? { k: 'move', x: c.x + (u.home[1] % 3) - 1.5, y: c.y + (u.home[1] - 14) * .16 } : { k: 'hold' };
  return hyp(u.x - u.home[0], u.y - u.home[1]) > 1.5 ? { k: 'move', x: u.home[0], y: u.home[1] } : { k: 'hold' };
}
/* ---------- good play: used by hard opponents, and to measure how much control is worth ---------- */
B.skill = (b, seats, every = .4) => { b.sk = b.sk || {}; const key = seats.join(); if ((b.sk[key] || 0) > b.t) return; b.sk[key] = b.t + every; const mine = alive(b).filter(u => seats.includes(u.seat) && u.job !== 'turret'), side = mine[0] && mine[0].side, foes = alive(b).filter(u => u.side !== side); if (!mine.length || !foes.length) return;
  const cx = mine.reduce((n, u) => n + u.x, 0) / mine.length, cy = mine.reduce((n, u) => n + u.y, 0) / mine.length, C = b.arena.core;
  const focus = foes.map(v => ({ v, s: hyp(v.x - cx, v.y - cy) + v.hp / 22 + (v.cover ? 2 : 0) })).sort((a, z) => a.s - z.s)[0].v;
  for (const u of mine) { const danger = b.drops.find(d => d.side !== side && hyp(d.x - u.x, d.y - u.y) < d.r + 1.2) || b.zones.find(z => z.id === 'jam' && z.side !== side && hyp(z.x - u.x, z.y - u.y) < z.r + .5); if (danger) { const a = Math.atan2(u.y - danger.y, u.x - danger.x); B.order(b, [u.id], { k: 'move', x: danger.x + Math.cos(a) * (danger.r + 2.5), y: danger.y + Math.sin(a) * (danger.r + 2.5) }); continue; }
    const prey = foes.map(v => ({ v, d: hyp(v.x - u.x, v.y - u.y) })).map(o => ({ v: o.v, d: o.d, s: o.d - (o.v === focus ? 4 : 0) + o.v.hp / 40 })).sort((a, z) => a.s - z.s)[0];
    if (prey.d < u.range + 2) { if (!u.cover && prey.d < u.range + 1) { const c = b.arena.cover.filter(c => hyp(c.x - u.x, c.y - u.y) < 6 && hyp(c.x - prey.v.x, c.y - prey.v.y) < u.range - .5 && hyp(c.x - prey.v.x, c.y - prey.v.y) > 4 && sees(b.arena, c.x, c.y, prey.v.x, prey.v.y) && !mine.some(w => w !== u && hyp(w.x - c.x, w.y - c.y) < 1.6))[0]; if (c) { B.order(b, [u.id], { k: 'move', x: c.x, y: c.y }); continue; } } B.order(b, [u.id], { k: 'attack', id: prey.v.id }); }
    else if (side === 'a') { const ahead = u.x - cx; if (ahead > 4 && mine.length > 2) B.order(b, [u.id], { k: 'hold' }); else B.order(b, [u.id], { k: 'attack', id: prey.v.id }); } else B.order(b, [u.id], prey.d < 16 ? { k: 'attack', id: prey.v.id } : { k: 'auto' }); }
  for (const s of seats) { const S = b.seats[s]; if (S) usePowers(b, s, S, true); } };
function usePowers(b, seat, S, sharp) {
  const team = D.CMDS[seat].team, me = alive(b).filter(u => u.seat === seat); if (!me.length) return; const side = me[0].side, foes = alive(b).filter(u => u.side !== side), us = alive(b).filter(u => u.side === side); if (!foes.length) return;
  const clump = (list, r, f) => { let best = null, n = 0; for (const v of list) { const s = list.reduce((k, w) => k + (hyp(w.x - v.x, w.y - v.y) < r ? f(w) : 0), 0); if (s > n) { n = s; best = v; } } return [best, n]; };
  D.POWERS[team].forEach((P, i) => { if (S.cds[i] > 0) return;
    if (P.id === 'mortar' || P.id === 'lance') { const [v, n] = clump(foes, P.r, w => sharp ? (w.tgt && !w.moving ? 1.6 : .8) : 1); if (v && (n > (sharp ? 2.4 : 1.5) || (sharp ? foes.length < 3 : b.t > 40)) && us.some(u => hyp(u.x - v.x, u.y - v.y) < 18)) B.power(b, seat, i, v.x + (sharp && v.moving ? Math.cos(v.face) * v.speed * 1.3 : 0), v.y + (sharp && v.moving ? Math.sin(v.face) * v.speed * 1.3 : 0)); }
    else if (P.id === 'jam') { const [v, n] = clump(foes.filter(w => w.tgt), P.r, () => 1); if (v && n > (sharp ? 1.5 : 1.5)) B.power(b, seat, i, v.x, v.y); }
    else if (P.id === 'smoke') { const [v, n] = clump(us.filter(w => w.hurt > b.t - 1.5 && w.hurt), P.r, () => 1); if (v && n > 1.5) B.power(b, seat, i, v.x, v.y); }
    else { const [v, n] = clump(us, P.r, w => 1 - w.hp / w.max); if (v && n > (sharp ? .9 : .8)) B.power(b, seat, i, v.x, v.y); } });
}

/* ---------- one tick ---------- */
B.step = (b, dt) => {
  if (b.over) return; b.t += dt; const live = alive(b), A = b.arena, C = A.core;
  for (const u of live) { u.cover = A.cover.some(c => hyp(c.x - u.x, c.y - u.y) < c.r) || (b.set.land >= 0 && u.job === 'turret'); u.smoke = b.zones.some(z => z.id === 'smoke' && hyp(z.x - u.x, z.y - u.y) < z.r); u.jam = b.zones.some(z => z.id === 'jam' && z.side !== u.side && hyp(z.x - u.x, z.y - u.y) < z.r); u.fast = 0;
    for (const z of b.zones) if ((z.id === 'rally' || z.id === 'mend') && z.side === u.side && hyp(z.x - u.x, z.y - u.y) < z.r) { u.hp = Math.min(u.max, u.hp + (z.id === 'mend' ? 6 : 4.6) * dt); if (z.id === 'rally') u.fast = 1; } }
  b.zones = b.zones.filter(z => z.to > b.t);
  for (const d of b.drops) if (d.at <= b.t) { b.ev.push({ t: 'blast', id: d.id, x: d.x, y: d.y, r: d.r }); for (const v of live) if (v.side !== d.side) { const k = hyp(v.x - d.x, v.y - d.y); if (k < d.r + .4) hit(b, v, 46 * (1 - .4 * k / d.r) * (v.cover ? .8 : 1)); } }
  b.drops = b.drops.filter(d => d.at > b.t);
  for (const s in b.seats) { const S = b.seats[s]; S.cds = S.cds.map(c => Math.max(0, c - dt * S.rate)); if (S.auto) { S.wait -= dt; if (S.wait <= 0) { S.wait = 1.5 + b.r() * 3; usePowers(b, +s, S, false); } } }
  const sides = { a: live.filter(u => u.side === 'a'), d: live.filter(u => u.side === 'd') };
  for (const u of live) { if (u.hp <= 0) continue; const foes = sides[u.side === 'a' ? 'd' : 'a'].filter(v => v.hp > 0); u.think -= dt; u.moving = false; if (!foes.length) { u.tgt = null; continue; }
    if (u.think <= 0 || !u.act) { u.think = .45; u.act = u.order.k === 'auto' ? auto(b, u, foes) : u.order; }
    if (u.order.k !== 'auto') u.act = u.order; let act = u.act, v = null;
    if (act.k === 'attack') { v = foes.find(f => f.id === act.id); if (!v) { if (u.order.k === 'attack') u.order = { k: 'auto' }; u.act = null; continue; } }
    const sp = u.speed * (u.jam ? .35 : 1) * (u.fast ? 1.3 : 1); let gx, gy, go = false;
    if (v) { const d = hyp(v.x - u.x, v.y - u.y); if (d > u.range * .94 || !sees(A, u.x, u.y, v.x, v.y)) { go = true; gx = v.x; gy = v.y; } }
    if (act.k === 'move') { if (hyp(act.x - u.x, act.y - u.y) > .5) { go = true; gx = act.x; gy = act.y; } else if (u.order.k === 'move') { u.order = { k: 'hold' }; } }
    if (go && sp > 0) { u.pt -= dt; if (!u.path || u.pt <= 0 || (u.path.gx - gx) ** 2 + (u.path.gy - gy) ** 2 > 4) { const [tx, ty] = nearestFree(A, gx, gy); u.path = route(A, u.x, u.y, tx, ty); u.path.gx = gx; u.path.gy = gy; u.pt = 1.2; }
      const p = u.path[0]; if (p) { const d = hyp(p[0] - u.x, p[1] - u.y), k = sp * dt; if (d <= k) { u.x = p[0]; u.y = p[1]; u.path.shift(); } else { u.x += (p[0] - u.x) / d * k; u.y += (p[1] - u.y) / d * k; } if (d > .05) turn(u, Math.atan2(p[1] - u.y, p[0] - u.x), dt * 7); u.moving = true; } }
    // shoot: the ordered target if it can be hit, otherwise whoever is nearest
    let t = v && hyp(v.x - u.x, v.y - u.y) <= u.range && sees(A, u.x, u.y, v.x, v.y) ? v : null; if (!t) { let bd = u.range; for (const f of foes) { const d = hyp(f.x - u.x, f.y - u.y); if (d < bd && sees(A, u.x, u.y, f.x, f.y)) { bd = d; t = f; } } }
    u.tgt = t ? t.id : null; u.cd -= dt; if (t) { if (!u.moving) turn(u, Math.atan2(t.y - u.y, t.x - u.x), dt * 6);
      if (u.cd <= 0 && !u.jam) { const J = D.JOB[u.job]; u.cd = J.cd * (.92 + b.r() * .16); const out = u.dps * J.cd * (.4 + .6 * u.hp / u.max) * (u.moving ? .6 : 1), dmg = out * mult(b, u, t) * (.8 + b.r() * .4); hit(b, t, dmg, u); b.ev.push({ t: 'shot', job: u.job, team: u.team, from: u.id, to: t.id, x: u.x, y: u.y, x1: t.x, y1: t.y, flank: u.flank === b.t }); } } }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const u = live[i], v = live[j], dx = v.x - u.x, dy = v.y - u.y, d = hyp(dx, dy) || .01, m = 1.7; if (d < m) { const k = (m - d) * .5 * Math.min(1, dt * 6), ux = dx / d * k, uy = dy / d * k; if (u.job !== 'turret') push(A, u, -ux, -uy); if (v.job !== 'turret') push(A, v, ux, uy); } }
  // holding the middle wins the ground
  const on = s => live.some(u => u.hp > 0 && u.side === s && hyp(u.x - C.x, u.y - C.y) < 3.4), a = on('a'), d = on('d'); if (a && !d) b.hold = Math.min(B.HOLD, b.hold + dt); else if (!a) b.hold = Math.max(0, b.hold - dt * .7);
  const na = live.some(u => u.side === 'a' && u.hp > 0), nd = live.some(u => u.side === 'd' && u.hp > 0);
  if (!na || !nd) end(b, na ? 'a' : 'd', 'wiped'); else if (!b.set.open && b.hold >= B.HOLD) end(b, 'a', 'held'); else if (b.t >= B.LIMIT) { const h = s => live.filter(u => u.side === s).reduce((n, u) => n + u.hp, 0); end(b, b.set.open && h('a') > h('d') ? 'a' : 'd', 'time'); }
};
const turn = (u, a, k) => { let d = (a - u.face) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; u.face += cl(d, -k, k); };
const push = (A, u, dx, dy) => { const x = cl(u.x + dx, .5, W_ - .5), y = cl(u.y + dy, .5, H_ - .5); if (free(A, x, y)) { u.x = x; u.y = y; } };
const end = (b, win, how) => { b.over = { win, how }; b.ev.push({ t: 'end', win, how }); };
B.retreat = (b, team) => { const u = b.units.find(u => u.team === team); if (u && !b.over) end(b, u.side === 'a' ? 'd' : 'a', 'retreat'); };
B.result = b => ({ win: b.over.win, how: b.over.how, hp: Object.fromEntries(b.units.map(u => [u.id, u.hp / u.max])), t: b.t });
B.run = (set, brain) => { const b = B.create(set); while (!b.over) { if (brain) brain(b); B.step(b, .1); b.ev.length = 0; } return B.result(b); };
})(typeof window === 'undefined' ? globalThis : window);
