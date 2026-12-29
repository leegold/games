/* Cinderwire: how computer commanders plan a round. They only use what a person in that seat could see. */
(function (G) {
'use strict';
const CW = G.CW, D = CW.data, W = CW.war, A = CW.ai = {};
A.plan = (s, seat) => {
  const me = s.seats[seat], team = W.teamOf(seat), foeTeam = 1 - team, hard = team !== W.teamOf(s.you) ? s.diff : 1, wob = [.35, .16, .06][hard], R = () => 1 + (W.rnd(s) - .5) * 2 * wob;
  const foesAt = l => W.at(s, l, q => W.teamOf(q.seat) === foeTeam), ours = l => W.teamOf(s.lands[l].owner) === team, isWell = l => D.LANDS[l].kind === 'lumen';
  const guard = l => { const f = s.lands[l], g = W.at(s, l, q => W.teamOf(q.seat) !== team).map(q => q); if (f.ups.includes('turret') && f.owner >= 0) g.push({ job: 'turret', hp: 1 }, { job: 'turret', hp: 1 }); return g; };
  const threat = l => Math.max(0, ...D.LANDS[l].near.map(n => W.might(foesAt(n))));
  const race = s.lumen[foeTeam] - s.lumen[team], late = Math.max(...s.lumen) > D.GOAL * .6;
  // 1. attacks: the best land for the squads that can reach it
  const free = new Set(W.mine(s, seat).map(q => q.id)), sq = id => W.squad(s, id), moves = {};
  const value = l => { const o = s.lands[l].owner, base = isWell(l) ? 6 + (late ? 3 : 0) + (race > 3 ? 1.5 : 0) : D.HOMES.includes(l) ? 3 : 2; return base + (o >= 0 ? 1.2 : 0) + (s.ping === l && seat === W.mate(s.you) ? 9 : 0); };
  const mate = s.seats[W.mate(seat)], mateGoing = l => mate.orders ? mate.orders.moves.filter(m => m.to === l).map(m => sq(m.squad)).filter(Boolean) : [];
  const goals = s.lands.filter(l => !ours(l.id)).map(l => ({ l: l.id, v: value(l.id) * R() })).sort((a, b) => b.v - a.v);
  const hold = q => { // keep one squad behind on a well or home that could be hit
    const l = q.land; if (!ours(l) || s.lands[l].ups.includes('turret')) return false; const stay = W.at(s, l, r => W.teamOf(r.seat) === team && !moves[r.id]).length; return stay <= 1 && (isWell(l) || D.HOMES[seat] === l) && threat(l) > 0; };
  for (const g of goals) {
    const can = [...free].map(sq).filter(q => W.reach(s, seat, q).includes(g.l) && q.hp > .35 && !hold(q)); if (!can.length) continue;
    const foe = guard(g.l), help = mateGoing(g.l), army = []; const near = threat(g.l);
    can.sort((a, b) => b.hp - a.hp);
    const need = foe.length ? [.5, .6, .62][hard] - (late && race > 0 ? .1 : 0) : 0; let odds = 0;
    for (const q of can) { if (hold(q)) continue; army.push(q); moves[q.id] = g.l; odds = foe.length ? W.edge(army.concat(help), foe) : 1; if (odds >= need * R() && (foe.length || W.might(army) >= Math.min(2.2, near * .5))) break; }
    if (odds >= need * .93) { const done = W.move(s, seat, army.map(q => q.id), g.l); army.forEach(q => { if (done.includes(q.id)) free.delete(q.id); else delete moves[q.id]; }); } else army.forEach(q => delete moves[q.id]);
  }
  // 2. defend wells, then bring idle squads forward
  const dist = {}; const q0 = s.lands.filter(l => !ours(l.id)).map(l => l.id); q0.forEach(l => { dist[l] = 0; }); for (let i = 0; i < q0.length; i++) for (const n of D.LANDS[q0[i]].near) if (dist[n] === undefined) { dist[n] = dist[q0[i]] + 1; q0.push(n); }
  if (s.ping !== null && s.ping !== undefined && seat === W.mate(s.you) && ours(s.ping)) for (const id of [...free]) if (W.reach(s, seat, sq(id)).includes(s.ping) && W.planned(s, seat, s.ping) < 3) { if (W.move(s, seat, [id], s.ping).length) free.delete(id); }
  for (const id of [...free]) { const q = sq(id); if (hold(q)) continue; const opts = W.reach(s, seat, q).filter(ours).map(l => ({ l, v: (threat(l) > .5 ? 1.5 : 0) + (isWell(l) ? 1.4 : 0) - dist[l] - W.planned(s, seat, l) * .5 })), here = (threat(q.land) > .5 ? 1.5 : 0) + (isWell(q.land) ? 1.4 : 0) - (dist[q.land] || 0) - (W.planned(s, seat, q.land) - 1) * .5; opts.sort((a, b) => b.v - a.v); if (opts[0] && opts[0].v > here + .4) { moves[id] = opts[0].l; W.move(s, seat, [id], opts[0].l); } }
  // 3. orders: what helps most for the scrap and power in hand
  for (let k = 0; k < D.PLAYS; k++) {
    const opts = []; const all = ['muster', 'build', ...new Set(me.hand)];
    for (const c of all) { if (W.why(s, seat, c)) continue; const card = D.CARDS[c], t = card.aim === 'none' ? [undefined] : W.targets(s, seat, c), cost = D.cost(c, me.cmd), price = cost.scrap + cost.power * 1.3;
      for (const l of t) { let v = 0, up;
        if (card.squads) v = card.squads.length * 5 - price * .55 - W.total(s, seat) * .22 + (threat(l) > 1 ? 1.5 : 0);
        if (c === 'build') { const has = s.lands[l].ups.concat(me.orders.plays.filter(p => p.land === l && p.card === 'build').map(p => p.up)), left = (D.GOAL - Math.max(...s.lumen)) / 3, o = [['factory', s.lands[l].ups.includes('factory') ? 0 : left * .9 - threat(l) * .5], ['reactor', left * .55], ['turret', isWell(l) ? 3.2 + threat(l) * .5 : threat(l) * .6], ['clinic', W.at(s, l, q => q.seat === seat).length > 2 ? 2 : 0]].filter(x => !has.includes(x[0])).sort((a, b) => b[1] - a[1])[0]; if (!o) continue; up = o[0]; v = o[1] - (W.lands(s, seat).some(x => x.ups.includes(up)) ? 1 : 0); }
        if (c === 'drop') v = 5; if (c === 'charge') v = 4; if (c === 'siphon') v = 2.2 + (isWell(l) ? .5 : 0) + (s.lumen[foeTeam] > 13 ? 3 : 0);
        if (c === 'sabotage') v = s.lands[l].ups.length * 1.2 + W.might(foesAt(l)) * .8 + (Object.values(moves).includes(l) ? 1.5 : 0);
        if (c === 'fury') { const going = W.mine(s, seat).filter(q => q.land === l && moves[q.id] !== undefined && guard(moves[q.id]).length).length; v = going * 1.3 + (threat(l) > 1.5 ? 1 : 0); }
        if (c === 'patch') v = W.mine(s, seat).filter(q => q.land === l).reduce((n, q) => n + (1 - q.hp) * 3, 0);
        v *= R(); if (v > 1) opts.push({ c, l, up, v }); } }
    opts.sort((a, b) => b.v - a.v); if (!opts.length || !W.play(s, seat, opts[0].c, opts[0].l, opts[0].up)) break;
  }
};
})(typeof window === 'undefined' ? globalThis : window);
