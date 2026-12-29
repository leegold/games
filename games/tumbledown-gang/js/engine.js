/* Tumbledown Gang: the rules. No drawing here, so it also runs in Node for the tests.
   Rows count downwards. Rows 0 to 2 are above the shaft; 3 to 19 are the 17 rows the player sees. */
(function (root) {
'use strict';
const TG = root.TG = root.TG || {};
const W = 9, H = 20, TOP = 3;

/* Each outlaw is four blocks. gun: which block holds the gun; dir: where it points before turning. */
const KINDS = {
  I: { name: 'Long Sal', gun: 'rifle', n: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], at: 3, dir: [1, 0] },
  O: { name: 'Big Dutch', gun: 'cannon', n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], at: 2, dir: [0, 1] },
  T: { name: 'Widow Tam', gun: 'shotgun', n: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]], at: 2, dir: [0, 1] },
  L: { name: 'Lefty', gun: 'sixgun', n: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]], at: 1, dir: [0, 1] },
  J: { name: 'Jubilee', gun: 'sixgun', n: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], at: 3, dir: [0, 1] },
  S: { name: 'Slim', gun: 'twin', n: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]], at: 3, dir: [0, 1] },
  Z: { name: 'Zeke', gun: 'twin', n: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], at: 2, dir: [0, 1] },
};
const GUNS = {
  rifle: { name: 'Rifle', does: 'Goes through four blocks', kick: 1, boss: 3 },
  cannon: { name: 'Cannon', does: 'Blows up a 3 by 3 square', kick: 2, boss: 3 },
  shotgun: { name: 'Shotgun', does: 'Hits three lanes at once', kick: 1, boss: 1 },
  sixgun: { name: 'Six-gun', does: 'Goes through two blocks', kick: 1, boss: 2 },
  twin: { name: 'Twin pistols', does: 'Fires both ways, no kick', kick: 0, boss: 2 },
};
const FOES = {
  gopher: { name: 'Gopher', tip: 'It digs holes in your stack. Shoot it, or land on it.', pay: 100, speed: 1.3 },
  buzzard: { name: 'Buzzard', tip: 'It drops rocks, and only a bullet can reach it.', pay: 150, speed: 1.7 },
  rat: { name: 'Powder rat', tip: 'Shoot it and it blows up what is around it. Leave it and the floor rises.', pay: 150, speed: 1.6 },
};
/* speed: rows a second. rock: rows of rubble at the start. every: seconds between varmints. */
const STAGES = [
  { land: 0, goal: 5, speed: .9, rock: 2, every: 13, max: 1, foes: ['gopher'] },
  { land: 0, goal: 7, speed: 1.1, rock: 3, every: 11, max: 2, foes: ['gopher', 'buzzard'] },
  { land: 0, boss: 10, speed: 1.1, rock: 2, every: 17, max: 1, foes: ['gopher'], drop: 6.5 },
  { land: 1, goal: 8, speed: 1.4, rock: 3, every: 11, max: 2, foes: ['rat', 'gopher'] },
  { land: 1, goal: 9, speed: 1.7, rock: 4, every: 10, max: 2, foes: ['rat', 'buzzard', 'gopher'] },
  { land: 1, boss: 15, speed: 1.5, rock: 3, every: 15, max: 2, foes: ['rat', 'gopher'], drop: 5.6 },
  { land: 2, goal: 10, speed: 2.1, rock: 4, every: 9, max: 3, foes: ['gopher', 'buzzard', 'rat'] },
  { land: 2, goal: 10, speed: 2.5, rock: 5, every: 8.5, max: 3, foes: ['gopher', 'buzzard', 'rat'] },
  { land: 2, boss: 20, speed: 2.1, rock: 3, every: 13, max: 2, foes: ['rat', 'buzzard', 'gopher'], drop: 4.8 },
];
const LANDS = ['Dustwater', 'Kiln Canyon', 'Moonlight Gulch'];
const PERKS = {
  belt: ['Long belt', 'Carry three more shells, and fill up now.'],
  scav: ['Brass collector', 'One extra shell for every row you clear.'],
  hollow: ['Hot loads', 'Six-guns go through four blocks, not two.'],
  choke: ['Sawn-off', 'Shotguns hit five lanes, not three.'],
  powder: ['Extra powder', 'Cannon blasts are 5 by 5.'],
  steel: ['Steel core', 'Rifles go through everything in the way.'],
  twin: ['Matched pair', 'Twin pistols go two blocks deep each way.'],
  free: ['Quick draw', 'Every third shot costs no shell.'],
  calm: ['Steady nerves', 'Outlaws fall a fifth slower.'],
  wanted: ['Wanted posters', 'Varmints and the Baron pay double.'],
  shoe: ['Lucky horseshoe', 'Once, when the shaft fills up, the top half is blown clear.'],
};

function turned(kind, rot) {
  const K = KINDS[kind]; let c = K.cells.map(p => p.slice()), d = K.dir.slice();
  for (let i = 0; i < rot; i++) { c = c.map(([x, y]) => [K.n - 1 - y, x]); d = [-d[1] || 0, d[0]]; }
  return { cells: c, gun: c[K.at], dir: d };
}
const SHAPE = {}; for (const k in KINDS) SHAPE[k] = [0, 1, 2, 3].map(r => turned(k, r));

class Game {
  constructor(o = {}) {
    let s = (o.seed ?? (Math.random() * 2 ** 32)) >>> 0;
    this.rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.score = 0; this.perks = new Set(); this.ev = []; this.max = 8; this.shells = 6; this.ids = 1; this.fired = 0; this.stats = { shots: 0, kills: 0, rows: 0, best: 0 };
    this.shoe = false; this.queue = []; this.hold = null; this.begin(o.stage || 0);
  }
  say(type, o = {}) { this.ev.push({ type, ...o }); }
  has(p) { return this.perks.has(p); }
  begin(stage) {
    this.stage = stage; this.def = STAGES[stage]; this.board = Array.from({ length: H }, () => Array(W).fill(null)); this.rows = 0; this.foes = []; this.t = 0; this.phase = 'play'; this.wait = 0;
    for (let i = 0; i < this.def.rock; i++) this.board[H - 1 - i] = this.rubble(2);
    this.boss = this.def.boss ? { hp: this.def.boss, full: this.def.boss, x: 4, y: 3, t: 0, drop: 5, mark: -1, hurt: 0 } : null;
    this.next = this.boss ? 9 : 5; this.shells = Math.max(this.shells, 6); this.said = this.said || {}; this.cur = null; this.say('stage', { stage }); this.spawn();
  }
  rubble(holes) { const r = Array.from({ length: W }, () => ({ k: 'R', id: 0, v: this.rnd() })); while (holes--) r[Math.floor(this.rnd() * W)] = null; if (r.every(Boolean)) r[0] = null; return r; }
  refill() { while (this.queue.length < 5) { const b = Object.keys(KINDS); for (let i = 6; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } this.queue.push(...b); } }
  spawn(kind) {
    if (!kind) { this.refill(); kind = this.queue.shift(); this.refill(); this.held = false; }
    const n = KINDS[kind].n; this.cur = { k: kind, rot: 0, x: Math.floor((W - n) / 2), y: n === 2 ? 2 : 2, id: this.ids++, fall: 0, lock: 0, resets: 0 };
    while (this.cur.y > 0 && this.hits(this.cur)) this.cur.y--;
    if (this.hits(this.cur)) this.full();
  }
  full() {
    if (this.has('shoe') && !this.shoe) { this.shoe = true; for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) this.breakAt(x, y); this.say('shoe'); if (this.cur) this.cur.y = 1; return; }
    this.phase = 'over'; this.say('over');
  }
  shape(c = this.cur) { return SHAPE[c.k][c.rot]; }
  cells(c = this.cur) { return this.shape(c).cells.map(([x, y]) => [x + c.x, y + c.y]); }
  hits(c) { return this.cells(c).some(([x, y]) => x < 0 || x >= W || y >= H || y < 0 || this.board[y][x]); }
  shift(dx, dy) { const c = this.cur, t = { ...c, x: c.x + dx, y: c.y + dy }; if (this.hits(t)) return false; c.x = t.x; c.y = t.y; if (dx || dy < 0) this.touch(); this.bump(); return true; }
  touch() { const c = this.cur; if (c.resets < 14) { c.lock = 0; c.resets++; } }
  get live() { return this.phase === 'play' && !!this.cur; }
  move(d) { if (!this.live) return false; const ok = this.shift(d, 0); if (ok) this.say('move'); return ok; }
  turn(d = 1) {
    if (!this.live) return false; const c = this.cur, rot = (c.rot + d + 4) % 4;
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, 1], [0, -2]]) { const t = { ...c, rot, x: c.x + dx, y: c.y + dy }; if (!this.hits(t)) { Object.assign(c, { rot, x: t.x, y: t.y }); this.touch(); this.bump(); this.say('turn'); return true; } }
    return false;
  }
  land(c = this.cur) { const t = { ...c }; do t.y++; while (!this.hits(t)); return t.y - 1; }
  drop() { if (!this.live) return; const from = this.cur.y, to = this.land(); while (this.cur.y < to) this.shift(0, 1); this.score += (to - from); this.say('slam', { cells: this.cells(), d: to - from }); this.lock(); }
  swap() { if (!this.live || this.held) return false; const k = this.cur.k, h = this.hold; this.hold = k; if (h) this.spawn(h); else this.spawn(); this.held = true; this.say('swap'); return true; }
  lock() {
    const c = this.cur, s = this.shape(), list = this.cells(); this.cur = null;
    list.forEach(([x, y], i) => { this.board[y][x] = { k: c.k, id: c.id, face: i === KINDS[c.k].at, v: 0 }; }); this.say('lock', { cells: list, k: c.k, hat: [s.gun[0] + c.x, s.gun[1] + c.y] });
    this.foes = this.foes.filter(f => !(f.type !== 'buzzard' && list.some(([x, y]) => x === f.cx && y === f.cy) && this.kill(f, 'squash')));
    if (this.boss) this.gain(1);
    if (list.every(([, y]) => y < TOP)) { this.full(); if (this.phase === 'over') return; }
    this.check() || this.spawn();
  }
  check() { const full = []; this.board.forEach((r, y) => r.every(Boolean) && full.push(y)); if (!full.length) return false; this.full_ = full; this.phase = 'clear'; this.wait = .34; const n = full.length; this.say('rows', { rows: full, n, pay: this.pay([0, 100, 300, 500, 800][Math.min(4, n)]) }); this.rows += n; this.stats.rows += n; this.gain(n * (this.has('scav') ? 2 : 1) + n); return true; }
  collapse() { for (const y of this.full_) { this.board.splice(y, 1); this.board.unshift(Array(W).fill(null)); } for (const f of this.foes) if (f.type !== 'buzzard') f.cy = Math.min(H - 1, f.cy + this.full_.filter(y => y > f.cy).length); this.foes = this.foes.filter(f => f.type === 'buzzard' || !this.board[f.cy][f.cx] || !this.kill(f, 'squash')); }
  gain(n) { const was = this.shells; this.shells = Math.min(this.max, this.shells + n); if (this.shells > was) this.say('shells', { n: this.shells - was }); }
  pay(n) { n *= this.stage + 1; this.score += n; return n; }
  breakAt(x, y, why) { const b = y >= 0 && y < H && x >= 0 && x < W && this.board[y][x]; if (!b) return false; this.board[y][x] = null; this.say('break', { x, y, k: b.k, face: b.face, why }); return true; }

  /* Guns */
  ray(x, y, dx, dy, power, range = 99) {
    const r = { x0: x, y0: y, x1: x, y1: y, blocks: [], foes: [], boss: false };
    for (let i = 1; i <= range; i++) { const cx = x + dx * i, cy = y + dy * i; if (cx < 0 || cx >= W || cy < 0 || cy >= H) break; r.x1 = cx; r.y1 = cy;
      if (this.boss && this.boss.hp > 0 && Math.abs(cx - this.boss.x) < 1.6 && cy >= this.boss.y && cy <= this.boss.y + 2) { r.boss = true; break; }
      for (const f of this.foes) if (f.cy === cy && Math.abs(f.fx - cx) < .8 && !r.foes.includes(f) && power > 0) { r.foes.push(f); power--; }
      if (power > 0 && this.board[cy][cx]) { r.blocks.push([cx, cy]); power--; }
      if (power <= 0) { r.stop = true; break; } }
    return r;
  }
  aim() {
    const c = this.cur, s = this.shape(), gx = s.gun[0] + c.x, gy = s.gun[1] + c.y, [dx, dy] = s.dir, gun = KINDS[c.k].gun, lanes = []; let blast = null;
    if (gun === 'rifle') lanes.push(this.ray(gx, gy, dx, dy, this.has('steel') ? 99 : 4));
    if (gun === 'sixgun') lanes.push(this.ray(gx, gy, dx, dy, this.has('hollow') ? 4 : 2));
    if (gun === 'twin') { const p = this.has('twin') ? 2 : 1, own = this.cells(); lanes.push(this.ray(gx, gy, dx, dy, p)); let bx = gx, by = gy; while (own.some(([x, y]) => x === bx - dx && y === by - dy)) { bx -= dx; by -= dy; } lanes.push(this.ray(bx, by, -dx, -dy, p)); }
    if (gun === 'shotgun') { const w = this.has('choke') ? 2 : 1; for (let o = -w; o <= w; o++) { const x = gx + (dy ? o : 0), y = gy + (dx ? o : 0); if (x >= 0 && x < W && y >= 0 && y < H) lanes.push(this.ray(x, y, dx, dy, 1, 7)); } }
    if (gun === 'cannon') { const r = this.ray(gx, gy, dx, dy, 1); lanes.push(r); if (!r.boss) blast = [r.x1, r.y1, this.has('powder') ? 2 : 1]; }
    const blocks = new Map(), foes = new Set(); let boss = 0;
    for (const l of lanes) { l.blocks.forEach(([x, y]) => blocks.set(x + y * W, [x, y])); l.foes.forEach(f => foes.add(f)); if (l.boss) boss += GUNS[gun].boss; }
    if (blast) { const [bx, by, r] = blast; for (let y = by - r; y <= by + r; y++) for (let x = bx - r; x <= bx + r; x++) if (y >= 0 && y < H && x >= 0 && x < W && this.board[y][x]) blocks.set(x + y * W, [x, y]); for (const f of this.foes) if (Math.abs(f.fx - bx) <= r + .4 && Math.abs(f.cy - by) <= r) foes.add(f); }
    return { gun, dir: [dx, dy], at: [gx, gy], lanes, blast, blocks: [...blocks.values()], foes: [...foes], boss };
  }
  fire() {
    if (!this.live) return false; const free = this.has('free') && this.fired % 3 === 2;
    if (!free && this.shells <= 0) { this.say('dry'); return false; }
    if (!free) this.shells--; this.fired++; this.stats.shots++;
    const a = this.aim(), g = GUNS[a.gun]; this.say('fire', { ...a, id: this.cur.id, free });
    for (const [x, y] of a.blocks) this.breakAt(x, y, 'shot');
    let n = 0; for (const f of a.foes) if (this.foes.includes(f)) { this.foes.splice(this.foes.indexOf(f), 1); this.kill(f, 'shot'); n++; }
    if (a.boss) this.hurt(a.boss);
    if (this.live) for (let i = 0; i < g.kick; i++) if (!this.shift(-a.dir[0], -a.dir[1])) break;
    return true;
  }
  kill(f, how) { const pay = this.pay(FOES[f.type].pay * (how === 'shot' ? 1.5 : 1) * (this.has('wanted') ? 2 : 1)); this.stats.kills++; f.dead = true; this.say('kill', { foe: f.type, x: f.fx, y: f.cy, how, pay }); if (how === 'shot') { this.gain(f.type === 'buzzard' ? 2 : 1); if (f.type === 'rat') this.blast(f.cx, f.cy); } return true; }
  blast(bx, by) { this.say('boom', { x: bx, y: by, r: 1 }); for (let y = by - 1; y <= by + 1; y++) for (let x = bx - 1; x <= bx + 1; x++) this.breakAt(x, y, 'boom'); for (const f of this.foes.slice()) if (this.foes.includes(f) && Math.abs(f.cx - bx) <= 1 && Math.abs(f.cy - by) <= 1) { this.foes.splice(this.foes.indexOf(f), 1); this.kill(f, 'shot'); } }
  hurt(n) { const b = this.boss; if (!b || b.hp <= 0) return; b.hp = Math.max(0, b.hp - n); b.hurt = .4; this.say('hurt', { n, x: b.x, y: b.y }); if (!b.hp) { this.say('bossdown', { x: b.x, y: b.y, pay: this.pay(1000 * (this.has('wanted') ? 2 : 1)) }); this.finish(); } }
  bump() { const own = this.cells(); for (const f of this.foes.slice()) if (f.type !== 'buzzard' && own.some(([x, y]) => x === f.cx && y === f.cy)) { this.foes.splice(this.foes.indexOf(f), 1); this.kill(f, 'squash'); } }
  finish() { this.phase = 'done'; this.wait = 1.8; let n = 0; for (const r of this.board) for (const c of r) if (!c) n++; const pay = this.pay(this.shells * 20); this.foes = []; this.say('cleared', { pay, last: this.stage === STAGES.length - 1 }); }

  /* Varmints */
  addFoe(type) {
    const side = this.rnd() < .5 ? 0 : W - 1, f = { type, id: this.ids++, dir: side ? -1 : 1, t: 0, age: 0, rest: .5 };
    if (type === 'buzzard') { f.cx = side; f.fx = side ? W + 1 : -2; f.cy = f.fy = TOP + 2 + Math.floor(this.rnd() * 3); f.t = 5; }
    else { let cy = TOP; if (this.board[cy][side]) return; while (cy < H - 1 && !this.board[cy + 1][side]) cy++; if (this.cur && this.cells().some(([x, y]) => x === side && y <= cy + 1 && y >= cy - 1)) return; f.cx = f.fx = side; f.cy = f.fy = cy; f.tx = side; f.t = type === 'rat' ? 13 : 7; }
    this.foes.push(f); this.say('foe', { foe: type, x: f.fx, y: f.cy, first: !this.said[type] }); this.said[type] = true;
  }
  rockOn(x, why) { let y = 0; if (this.board[0][x]) return; while (y < H - 1 && !this.board[y + 1][x]) y++; if (y < TOP) return; const own = this.cur && this.cells().some(([a, b]) => a === x && b === y); if (own) return;
    this.board[y][x] = { k: 'R', id: 0, v: this.rnd() }; this.say('rock', { x, y, why }); this.foes = this.foes.filter(f => f.type === 'buzzard' || f.cx !== x || f.cy !== y || !this.kill(f, 'squash')); if (this.phase === 'play') { const c = this.cur; if (c && this.hits(c)) c.y--; this.check(); } }
  rise() { if (this.board[0].some(Boolean)) return; this.board.shift(); this.board.push(this.rubble(1)); for (const f of this.foes) if (f.type !== 'buzzard') { f.cy--; } if (this.cur) while (this.cur.y > 0 && this.hits(this.cur)) this.cur.y--; this.say('rise'); }
  walk(f, dt) {
    const B = this.board; while (f.cy < H - 1 && !B[f.cy + 1][f.cx]) f.cy++; f.fy += Math.sign(f.cy - f.fy) * Math.min(Math.abs(f.cy - f.fy), dt * 11);
    if (f.rest > 0) { f.rest -= dt; return; }
    if (Math.abs(f.fx - f.cx) > .001) { f.fx += Math.sign(f.cx - f.fx) * Math.min(Math.abs(f.cx - f.fx), dt * FOES[f.type].speed); return; }
    if (f.type === 'gopher' && f.t < 1.4) return; const nx = f.cx + f.dir, up = f.cy - 1;
    if (nx >= 0 && nx < W && !B[f.cy][nx]) f.cx = nx; else if (nx >= 0 && nx < W && up >= TOP && !B[up][nx] && !B[up][f.cx]) { f.cx = nx; f.cy = up; } else { f.dir *= -1; f.rest = .35; }
  }
  foeStep(dt) {
    for (const f of this.foes.slice()) { if (f.dead) continue; f.age += dt; f.t -= dt;
      if (f.type === 'buzzard') { f.fx += f.dir * FOES.buzzard.speed * dt; if (f.fx < 0 && f.dir < 0) f.dir = 1; if (f.fx > W - 1 && f.dir > 0) f.dir = -1; f.cx = Math.max(0, Math.min(W - 1, Math.round(f.fx))); if (f.t <= 0) { f.t = 6.5; this.rockOn(f.cx, 'buzzard'); if (this.phase !== 'play') return; } }
      else { this.walk(f, dt); if (f.t <= 0) { if (f.type === 'gopher') { f.t = 7; const y = f.cy + 1; if (y < H && this.board[y][f.cx]) { this.say('dig', { x: f.cx, y }); this.breakAt(f.cx, y, 'dig'); } } else { this.foes.splice(this.foes.indexOf(f), 1); this.say('boom', { x: f.cx, y: f.cy, r: 1, bad: true }); this.rise(); } } } }
    this.next -= dt; if (this.next <= 0) { this.next = this.def.every * (.8 + this.rnd() * .4); if (this.foes.length < this.def.max) { const fresh = this.def.foes.filter(k => !this.said[k]); const l = fresh.length ? fresh : this.def.foes; this.addFoe(l[Math.floor(this.rnd() * l.length)]); } }
    const b = this.boss; if (b && b.hp > 0) { b.t += dt; b.hurt = Math.max(0, b.hurt - dt); b.x = 4 + Math.sin(b.t * (.45 + (1 - b.hp / b.full) * .25)) * 2.9; b.drop -= dt; if (b.drop < 1.3 && b.mark < 0) { b.mark = Math.max(0, Math.min(W - 1, Math.round(b.x))); this.say('mark', { x: b.mark }); } if (b.drop <= 0) { const x = b.mark; b.mark = -1; b.drop = this.def.drop; this.rockOn(x, 'baron'); } }
  }
  step(dt, soft) {
    this.t += dt;
    if (this.phase === 'clear') { this.wait -= dt; if (this.wait <= 0) { this.collapse(); this.phase = 'play'; if (!this.boss && this.rows >= this.def.goal) this.finish(); else if (!this.cur) this.spawn(); else while (this.cur.y > 0 && this.hits(this.cur)) this.cur.y--; } return; }
    if (this.phase === 'done') { if (this.wait > 0 && (this.wait -= dt) <= 0) { this.phase = this.stage === STAGES.length - 1 ? 'won' : 'pick'; this.say(this.phase); } return; }
    if (this.phase !== 'play') return;
    this.foeStep(dt); if (this.phase !== 'play') return; const c = this.cur, v = this.def.speed * (this.has('calm') ? .8 : 1);
    if (this.hits({ ...c, y: c.y + 1 })) { c.fall = 0; c.lock += dt * (soft ? 2.2 : 1); if (c.lock > .55) { this.say('set'); this.lock(); } }
    else { c.fall += dt * (soft ? Math.max(16, v * 2) : v); while (c.fall >= 1) { c.fall--; if (!this.shift(0, 1)) { c.fall = 0; break; } if (soft) this.score++; } }
  }
  offers() { const l = Object.keys(PERKS).filter(p => !this.has(p)), out = []; while (out.length < 3 && l.length) out.push(...l.splice(Math.floor(this.rnd() * l.length), 1)); return out; }
  pick(p) { if (this.phase !== 'pick') return; if (p) this.perks.add(p); if (p === 'belt') { this.max += 3; this.shells = this.max; } this.begin(this.stage + 1); }
}
Object.assign(TG, { Game, W, H, TOP, KINDS, GUNS, FOES, STAGES, LANDS, PERKS, SHAPE });
if (typeof module !== 'undefined') module.exports = TG;
})(typeof window !== 'undefined' ? window : globalThis);
