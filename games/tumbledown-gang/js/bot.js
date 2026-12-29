/* A computer player. It plays behind the title screen, and the tests use it. */
(function (root) {
'use strict';
const TG = root.TG;
class Bot {
  constructor(g, pace = .14, slip = 0) { this.g = g; this.pace = pace; this.slip = slip; this.t = 0; this.id = 0; }
  plan() {
    const g = this.g, c = g.cur; let best = null;
    for (let rot = 0; rot < 4; rot++) for (let x = -2; x < TG.W; x++) { const t = { ...c, rot, x }; if (g.hits(t)) continue; t.y = g.land(t); const s = this.rate(g.cells(t)) + g.rnd() * this.slip; if (!best || s > best.s) best = { s, rot, x }; }
    return best;
  }
  rate(cells) {
    const B = this.g.board, own = new Set(cells.map(([x, y]) => x + y * 9)), at = (x, y) => B[y][x] || own.has(x + y * 9); let rows = 0; const full = [];
    for (let y = 0; y < TG.H; y++) { let n = 0; for (let x = 0; x < 9; x++) if (at(x, y)) n++; full[y] = n === 9; if (n === 9) rows++; }
    let sum = 0, holes = 0, rough = 0, prev = -1, high = 0; for (let x = 0; x < 9; x++) { let h = 0; for (let y = 0; y < TG.H; y++) { if (full[y]) continue; if (at(x, y)) { if (!h) h = TG.H - y; } else if (h) holes++; } if (h) h -= rows; sum += h; high = Math.max(high, h); if (prev >= 0) rough += Math.abs(h - prev); prev = h; }
    return rows * .9 - sum * .45 - holes * .75 - rough * .18 - (high > 13 ? (high - 13) * 1.5 : 0);
  }
  step(dt) {
    const g = this.g; if (!g.live) return; this.t -= dt; if (this.t > 0) return; this.t = this.pace; const c = g.cur;
    if (c.id !== this.id) { this.id = c.id; this.want = this.plan(); this.tries = 0; this.shot = 0; this.t += this.pace; return; }
    if (g.shells > 0 && this.shot < 2) { const a = g.aim(); if (a.foes.length || a.boss) { g.fire(); this.shot++; this.want = this.plan(); return; }
      if (g.boss && c.y >= 6 && this.tries < 8 && TG.KINDS[c.k].gun !== 'twin') { this.tries++; const s = g.shape(); if (s.dir[1] !== -1) { g.turn(); return; } const d = Math.sign(Math.round(g.boss.x) - (c.x + s.gun[0])); if (d && g.move(d)) return; } else if (g.boss && c.y < 6 && this.tries < 8) return; }
    const w = this.want; if (!w) return g.drop(); if (c.rot !== w.rot) { if (g.turn((w.rot - c.rot + 4) % 4 === 3 ? -1 : 1)) return; return g.drop(); }
    if (c.x !== w.x) { if (g.move(Math.sign(w.x - c.x))) return; }
    g.drop();
  }
}
TG.Bot = Bot;
})(typeof window !== 'undefined' ? window : globalThis);
