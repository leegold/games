/* Cinderwire: the war. Rounds, orders, moves, fights and the lumen race. Pure rules, no drawing, so it runs in Node
   and can later run on a server. Every commander, person or computer, sends the same small list of orders. */
(function (G) {
'use strict';
const CW = G.CW, D = CW.data, W = CW.war = {};
const rnd = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
W.rnd = rnd; const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
const shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const teamOf = W.teamOf = seat => seat < 0 ? -1 : seat >> 1;
W.mate = seat => seat ^ 1;
W.at = (s, land, f) => s.squads.filter(q => q.land === land && (!f || f(q)));
W.mine = (s, seat) => s.squads.filter(q => q.seat === seat);
W.lands = (s, seat) => s.lands.filter(l => l.owner === seat);
W.wells = (s, team) => s.lands.filter(l => D.LANDS[l.id].kind === 'lumen' && teamOf(l.owner) === team);
W.rival = (s, team) => s.multi ? !s.sides[team] : team !== teamOf(s.you); // a team with no people on it, which the difficulty applies to
W.pinged = (s, seat) => s.multi ? s.pings[W.mate(seat)] : seat === W.mate(s.you) ? s.ping : null; // the land a person asked this computer ally about
W.squad = (s, id) => s.squads.find(q => q.id === id);
W.might = qs => qs.reduce((a, q) => a + D.JOB[q.job].worth * (.35 + .65 * q.hp) * (q.fury ? 1.18 : 1), 0);
const spawn = (s, seat, job, land, hp = 1) => { const q = { id: s.nid++, seat, job, land, hp }; s.squads.push(q); return q; };

W.create = ({ seed = 1, you = 0, diff = 1, names } = {}) => { // names: for a war with several people, who sits in each seat, or null for a computer commander
  const s = { v: 2, seed, rng: seed | 0, diff, you, round: 0, phase: 'plan', lumen: [0, 0], nid: 1, squads: [], fights: [], seen: [], log: [], stats: { won: 0, lost: 0, led: 0 } };
  s.lands = D.LANDS.map((l, i) => ({ id: i, owner: -1, ups: [] }));
  // seats 0,1 are the Resistance and 2,3 the Robots; the chosen commander always keeps their own seat
  s.seats = D.CMDS.map((c, i) => ({ id: i, cmd: c.id, ai: names ? !names[i] : i !== you, scrap: 4, power: c.id === 'choir' ? 2 : 1, income: { scrap: 0, power: 0 }, draw: shuffle(s, D.deck()), hand: [], trash: [], orders: null }));
  s.seats.forEach((p, i) => { const [h, o] = D.STARTS[i]; s.lands[h].owner = i; s.lands[o].owner = i; [h, h, h, o, o].forEach(l => spawn(s, i, 'line', l));
    if (p.cmd === 'juno') spawn(s, i, 'line', o); if (p.cmd === 'warden') p.income.scrap = 2; if (p.cmd === 'pike') s.lands[h].ups.push('turret'); if (p.cmd === 'choir') s.lands[h].ups.push('reactor'); });
  s.lands.forEach(l => { if (l.owner < 0) { const k = D.LANDS[l.id].kind; spawn(s, -1, 'line', l.id, .7); if (k === 'lumen') for (let n = l.id === 16 ? 2 : 1; n--;) spawn(s, -1, 'line', l.id, .6); } });
  if (names) { s.multi = true; s.names = names.slice(); s.sides = [0, 1].map(t => !!(names[t * 2] || names[t * 2 + 1])); }
  W.nextRound(s); return s;
};
W.migrate = s => { // wars saved when there were four kinds of squad: every squad becomes the one kind, and cards that no longer exist are swapped or refunded
  if (s.v !== 1) return s.v === 2 ? s : null; s.v = 2; s.squads.forEach(q => { q.job = 'line'; }); const ok = c => !!D.CARDS[c];
  s.seats.forEach(p => { p.orders.plays = p.orders.plays.filter(o => ok(o.card) || (p.scrap += 3, p.power += 1, false)); for (const k of ['draw', 'hand', 'trash']) p[k] = p[k].filter(ok); if (p.cmd === 'warden') p.income.scrap += 2; while (p.hand.length < D.HAND - p.orders.plays.filter(o => !D.CARDS[o.card].always).length && (p.draw.length || p.trash.length)) p.hand.push((p.draw.length ? p.draw : p.trash).pop()); }); return s; };
const dealHand = (s, p) => { p.trash.push(...p.hand); p.hand = []; while (p.hand.length < D.HAND) { if (!p.draw.length) { p.draw = shuffle(s, p.trash); p.trash = []; } p.hand.push(p.draw.pop()); } };
W.income = (s, seat) => { const p = s.seats[seat], r = { scrap: 2 + p.income.scrap, power: 0 + p.income.power }; for (const l of W.lands(s, seat)) { const y = D.YIELD[D.LANDS[l.id].kind]; r.scrap += y.scrap || 0; r.power += y.power || 0; for (const u of l.ups) { if (u === 'factory') r.scrap += 2; if (u === 'reactor') r.power += 1; } }
  if (W.rival(s, teamOf(seat)) && p.ai) { if (s.diff === 0) r.scrap = Math.max(3, r.scrap - 2); if (s.diff === 2) r.scrap += 5; } return r; };
W.nextRound = s => {
  s.round++; s.phase = 'plan'; s.fights = []; s.blocked = []; s.siphon = []; s.event = null; s.scouted = []; s.ping = null; if (s.multi) { s.pings = [null, null, null, null]; s.told = []; s.gift = []; }
  for (const q of s.squads) { q.fury = 0; q.reach = 1; }
  s.seats.forEach((p, i) => {
    if (!W.lands(s, i).length && !W.mine(s, i).length) { const m = W.lands(s, W.mate(i)); const h = (m.find(l => l.id === D.HOMES[W.mate(i)]) || m[0] || s.lands[D.HOMES[i]]); for (let n = 3; n--;) spawn(s, i, 'line', h.id); p.back = s.round; }
    const r = s.round > 1 ? W.income(s, i) : { scrap: 0, power: 0 }; p.scrap += r.scrap; p.power += r.power; p.orders = { moves: [], plays: [] }; dealHand(s, p);
  });
  if (s.round > 1 && s.round % 2 === 0) { const left = D.EVENTS.filter(e => !s.seen.includes(e.id)); if (left.length) { const e = pick(s, left); s.seen.push(e.id); s.event = e.id; } }
  s.seats.forEach((p, i) => { if (p.ai) CW.ai.plan(s, i); });
};

/* ---------- checking and giving orders ---------- */
W.bases = (s, seat) => s.lands.filter(l => l.owner === seat && (l.id === D.HOMES[seat] || l.ups.includes('factory')));
W.canStart = (s, seat) => { const b = W.bases(s, seat); if (b.length) return b; const own = W.lands(s, seat); if (own.length) return own; const at = W.mine(s, seat)[0]; return at ? [s.lands[at.land]] : []; };
W.slots = land => land === 16 || D.HOMES.includes(land) ? 3 : 2;
W.queued = (s, seat, land) => s.seats[seat].orders.plays.reduce((n, p) => n + (p.land === land && D.CARDS[p.card].squads ? D.CARDS[p.card].squads.length : 0), 0);
W.planned = (s, seat, land) => { const mv = s.seats[seat].orders.moves; return W.mine(s, seat).filter(q => { const m = mv.find(m => m.squad === q.id); return (m ? m.to : q.land) === land; }).length + W.queued(s, seat, land); };
W.total = (s, seat) => W.mine(s, seat).length + s.seats[seat].orders.plays.reduce((n, p) => n + (D.CARDS[p.card].squads || []).length, 0);
W.targets = (s, seat, card) => { // lands (or paths) a card can be aimed at
  const c = D.CARDS[card], t = teamOf(seat), own = W.lands(s, seat);
  if (c.aim === 'base') return W.total(s, seat) + c.squads.length > D.MAX ? [] : W.canStart(s, seat).map(l => l.id);
  if (c.aim === 'own') return own.filter(l => l.ups.length + s.seats[seat].orders.plays.filter(p => p.card === 'build' && p.land === l.id).length < W.slots(l.id)).map(l => l.id);
  if (c.aim === 'army') return [...new Set(W.mine(s, seat).map(q => q.land))];
  if (c.aim === 'enemy') { const close = new Set(); s.lands.forEach(l => { if (teamOf(l.owner) === t) D.LANDS[l.id].near.forEach(a => { close.add(a); D.LANDS[a].near.forEach(b => close.add(b)); }); }); return s.lands.filter(l => close.has(l.id) && teamOf(l.owner) === 1 - t).map(l => l.id); }
  if (c.aim === 'enode') return W.wells(s, 1 - t).map(l => l.id);
  if (c.aim === 'path') return D.PATHS.filter(p => !s.blocked.includes(p.id)).map(p => p.id);
  return [];
};
W.afford = (s, seat, card) => { const c = D.cost(card, s.seats[seat].cmd), p = s.seats[seat]; return p.scrap >= c.scrap && p.power >= c.power; };
W.why = (s, seat, card) => { const p = s.seats[seat], c = D.CARDS[card]; if (p.orders.plays.length >= D.PLAYS) return `You can give ${D.PLAYS} orders a round.`; const k = D.cost(card, p.cmd); if (p.scrap < k.scrap) return 'Not enough scrap.'; if (p.power < k.power) return 'Not enough power.';
  if (c.aim !== 'none' && !W.targets(s, seat, card).length) return c.aim === 'base' ? (W.total(s, seat) + c.squads.length > D.MAX ? `You can lead ${D.MAX} squads at most.` : 'You need a land or a squad to call them to.') : c.aim === 'own' ? 'All your lands are fully built.' : c.aim === 'enode' ? 'The enemy holds no lumen wells.' : 'Nothing to aim at yet.'; return ''; };
W.play = (s, seat, card, aim, up) => { // returns false if it can't be done
  const p = s.seats[seat], c = D.CARDS[card]; if (W.why(s, seat, card)) return false; if (!c.always && !p.hand.includes(card)) return false; if (c.aim !== 'none' && !W.targets(s, seat, card).includes(aim)) return false;
  const l = s.lands[aim]; if (card === 'build' && (!D.UPS[up] || l.ups.includes(up) || p.orders.plays.some(q => q.card === 'build' && q.land === aim && q.up === up))) return false;
  const k = D.cost(card, p.cmd); p.scrap -= k.scrap; p.power -= k.power; if (!c.always) { p.hand.splice(p.hand.indexOf(card), 1); p.trash.push(card); }
  const o = { card, land: c.aim === 'path' ? undefined : aim, path: c.aim === 'path' ? aim : undefined, up }; p.orders.plays.push(o);
  if (c.gain) { p.scrap += c.gain.scrap || 0; p.power += c.gain.power || 0; }
  if (card === 'patch') W.mine(s, seat).forEach(q => { if (q.land === aim) q.hp = 1; });
  if (card === 'march') W.mine(s, seat).forEach(q => { if (q.land === aim) q.reach = 2; });
  if (card === 'fury') W.mine(s, seat).forEach(q => { if (q.land === aim) q.fury = 1; });
  if (card === 'scout') s.scouted.push({ team: teamOf(seat), lands: [aim, ...D.LANDS[aim].near] });
  return true;
};
W.unplay = (s, seat, i) => { const p = s.seats[seat], o = p.orders.plays[i]; if (!o || D.CARDS[o.card].now) return false; const c = D.CARDS[o.card], k = D.cost(o.card, p.cmd); p.orders.plays.splice(i, 1); p.scrap += k.scrap; p.power += k.power; if (!c.always) { p.trash.splice(p.trash.lastIndexOf(o.card), 1); p.hand.push(o.card); }
  if (o.card === 'march') W.mine(s, seat).forEach(q => { if (q.land === o.land) { q.reach = 1; p.orders.moves = p.orders.moves.filter(m => m.squad !== q.id || D.LANDS[q.land].near.includes(m.to)); } });
  if (o.card === 'fury') W.mine(s, seat).forEach(q => { if (q.land === o.land) q.fury = 0; }); return true; };
W.reach = (s, seat, q) => { // where a squad can go: one path, or two after a march card (not through enemies)
  const open = (a, b) => !(s.seats[seat].orders.plays.some(p => p.path === D.path(a, b).id)), one = D.LANDS[q.land].near.filter(b => open(q.land, b)), out = new Set(one);
  if (q.reach > 1) for (const a of one) if (teamOf(s.lands[a].owner) === teamOf(seat)) D.LANDS[a].near.forEach(b => { if (b !== q.land && open(a, b)) out.add(b); }); return [...out];
};
W.move = (s, seat, ids, to) => { const p = s.seats[seat], done = []; for (const id of ids) { const q = W.squad(s, id); if (!q || q.seat !== seat || q.land === to || !W.reach(s, seat, q).includes(to)) continue; const old = p.orders.moves.find(m => m.squad === id); if (old && old.to === to) { done.push(id); continue; } p.orders.moves = p.orders.moves.filter(m => m.squad !== id); p.orders.moves.push({ squad: id, to }); done.push(id); } return done; };
W.stay = (s, seat, ids) => { const p = s.seats[seat]; p.orders.moves = p.orders.moves.filter(m => !ids.includes(m.squad)); };
W.spied = (s, team, land) => s.scouted.some(x => x.team === team && x.lands.includes(land)) || s.lands.some(l => teamOf(l.owner) === team && l.ups.includes('radar') && (l.id === land || D.LANDS[l.id].near.includes(land)));
W.event = (s, k, seat = s.you) => { const e = D.EVENTS.find(e => e.id === s.event); if (!e || (s.multi && s.told.includes(seat))) return; const f = k ? e.be : e.ae, p = s.seats[seat], t = teamOf(seat); if (s.multi) s.told.push(seat); else s.event = null; if (f.scrap) p.scrap += f.scrap; if (f.power) p.power += f.power; if (f.lumen) { if (s.multi && s.gift.includes(t)) p.scrap += 4; else { s.lumen[t] = Math.max(s.lumen[t], Math.min(D.GOAL - 1, s.lumen[t] + f.lumen)); if (s.multi) s.gift.push(t); } } if (f.income) p.income.scrap += f.income.scrap; if (f.heal) W.mine(s, seat).forEach(q => { q.hp = 1; });
  if (f.homeTurret) { const h = s.lands[D.HOMES[seat]]; if (h.owner === seat && !h.ups.includes('turret') && h.ups.length < 3) h.ups.push('turret'); else p.scrap += 5; }
  if (f.squads) for (const j of f.squads) { const l = W.canStart(s, seat)[0]; if (l && W.mine(s, seat).length < D.MAX) spawn(s, seat, j, l.id); else p.scrap += 4; } };
W.ask = (s, land, seat = s.you) => { const m = W.mate(seat); if (!s.seats[m].ai) return; if (s.multi) s.pings[seat] = s.pings[seat] === land ? null : land; else s.ping = s.ping === land ? null : land; W.clear(s, m); CW.ai.plan(s, m); };
W.clear = (s, seat) => { const p = s.seats[seat]; for (let i = p.orders.plays.length - 1; i >= 0; i--) W.unplay(s, seat, i); p.orders.moves = []; };

/* ---------- several people in one war: the shared screen runs it, and each phone sends what its commander does ---------- */
W.seat = (s, seat, name) => { s.names[seat] = name; s.seats[seat].ai = !name; if (name) s.sides[teamOf(seat)] = true; }; // someone sits down or gets up in the middle of a war
W.act = (s, seat, a) => { // one thing a commander did on their phone; anything that isn't allowed changes nothing
  if (s.phase !== 'plan' || !a) return false; const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), land = l => Number.isInteger(l) && l >= 0 && l < D.LANDS.length, ids = l => Array.isArray(l) && l.length <= 40;
  if (a.a === 'play') return has(D.CARDS, a.c) && (a.u === undefined || a.u === null || has(D.UPS, a.u)) && W.play(s, seat, a.c, a.l === null ? undefined : a.l, a.u === null ? undefined : a.u);
  if (a.a === 'move') return ids(a.q) && land(a.l) && W.move(s, seat, a.q, a.l).length > 0; if (a.a === 'stay') { if (ids(a.q)) W.stay(s, seat, a.q); return true; }
  if (a.a === 'undo') return Number.isInteger(a.i) && W.unplay(s, seat, a.i); if (a.a === 'ask') { if (land(a.l)) W.ask(s, a.l, seat); return true; } if (a.a === 'event') { W.event(s, a.k ? 1 : 0, seat); return true; } return false; };
W.view = (s, seat) => { // what one commander may know: their own cards, their ally's plan, and enemy orders only where someone is watching
  const t = teamOf(seat), v = JSON.parse(JSON.stringify(s)); v.you = seat; v.rng = 0; v.seed = 0; v.log = v.phase === 'over' ? v.log : []; v.ping = s.pings[seat]; v.pings = [null, null, null, null]; v.scouted = v.scouted.filter(x => x.team === t); if (s.told.includes(seat)) v.event = null;
  v.seats.forEach((p, i) => { p.draw = []; if (i === seat) return; p.hand = []; p.trash = []; if (teamOf(i) === t) return; p.scrap = p.power = 0; p.orders = { plays: [], moves: v.phase !== 'plan' ? [] : p.orders.moves.filter(m => W.squad(s, m.squad)).filter(m => W.spied(s, t, m.to) || W.spied(s, t, W.squad(s, m.squad).land)) }; });
  v.squads.forEach(q => { if (q.seat >= 0 && teamOf(q.seat) !== t) { q.fury = 0; q.reach = 1; } q.hp = Math.round(q.hp * 100) / 100; }); return v; };

/* ---------- the reveal ---------- */
W.reveal = s => {
  const ev = []; s.phase = 'fights';
  s.seats.forEach((p, i) => p.orders.plays.forEach(o => { const c = D.CARDS[o.card], l = s.lands[o.land];
    if (o.card === 'block') { s.blocked.push(o.path); ev.push({ t: 'block', seat: i, path: o.path }); }
    if (o.card === 'siphon') { s.siphon.push(o.land); ev.push({ t: 'siphon', seat: i, land: o.land }); }
    if (o.card === 'build' && l.owner === i) { l.ups.push(o.up); ev.push({ t: 'build', seat: i, land: o.land, up: o.up }); }
    if (c.squads) c.squads.forEach(j => { const q = spawn(s, i, j, o.land); q.fresh = 1; ev.push({ t: 'new', seat: i, land: o.land, squad: q.id }); });
    if (o.card === 'sabotage') { if (l.ups.length) { const u = l.ups.pop(); ev.push({ t: 'sabotage', seat: i, land: o.land, up: u }); } else { W.at(s, o.land, q => teamOf(q.seat) === 1 - teamOf(i)).forEach(q => { q.hp = Math.max(.2, q.hp - .4); }); ev.push({ t: 'sabotage', seat: i, land: o.land }); } } }));
  // gather moves into columns
  const cols = []; s.seats.forEach((p, i) => p.orders.moves.forEach(m => { const q = W.squad(s, m.squad); if (!q) return; let via = [q.land, m.to]; if (!D.path(q.land, m.to)) { const mid = D.LANDS[q.land].near.find(a => D.LANDS[a].near.includes(m.to) && teamOf(s.lands[a].owner) === teamOf(i) && !s.blocked.includes(D.path(q.land, a).id) && !s.blocked.includes(D.path(a, m.to).id)); if (mid === undefined) return; via = [q.land, mid, m.to]; }
    let c = cols.find(c => c.seat === i && c.from === q.land && c.to === m.to); if (!c) cols.push(c = { seat: i, from: q.land, to: m.to, via, ids: [] }); c.ids.push(q.id); }));
  const might = c => W.might(c.ids.map(id => W.squad(s, id))); const team = c => teamOf(c.seat);
  for (const c of cols) if (c.via.length === 2 && s.blocked.includes(D.path(c.from, c.to).id)) c.stop = 'blocked';
  // two armies meeting on one path: the smaller side turns back to defend
  for (const c of cols) if (!c.stop) { const foe = cols.filter(d => !d.stop && team(d) !== team(c) && d.from === c.to && d.to === c.from); if (foe.length) { const a = cols.filter(d => !d.stop && team(d) === team(c) && d.from === c.from && d.to === c.to).reduce((n, d) => n + might(d), 0), b = foe.reduce((n, d) => n + might(d), 0); (a > b || (a === b && team(c) === s.round % 2) ? foe : cols.filter(d => team(d) === team(c) && d.from === c.from && d.to === c.to)).forEach(d => { d.stop = 'met'; }); } }
  for (const c of cols) { ev.push({ t: 'move', seat: c.seat, ids: c.ids, via: c.via, stop: c.stop }); if (!c.stop) c.ids.forEach(id => { const q = W.squad(s, id); q.from = q.land; q.land = c.to; }); }
  // who fights where
  for (const l of s.lands) { const here = W.at(s, l.id), sides = [0, 1].map(t => here.filter(q => teamOf(q.seat) === t)), wild = here.filter(q => q.seat < 0), own = teamOf(l.owner), guns = l.ups.includes('turret') && l.owner >= 0;
    let def, atk; if (own >= 0) { def = own; atk = 1 - own; if (!sides[atk].length) continue; if (!sides[def].length && !guns) { take(s, l, sides[atk], ev); continue; } }
    else { if (sides[0].length && sides[1].length) { s.squads = s.squads.filter(q => !wild.includes(q)); atk = W.might(sides[0]) >= W.might(sides[1]) ? 0 : 1; def = 1 - atk; } else { atk = sides[0].length ? 0 : sides[1].length ? 1 : -1; if (atk < 0) continue; if (!wild.length) { take(s, l, sides[atk], ev); continue; } def = -1; } }
    s.fights.push({ land: l.id, atk, def, a: sides[atk].map(q => q.id), d: (def < 0 ? wild : sides[def]).map(q => q.id), guns, open: own < 0 && def >= 0 }); }
  s.fights.forEach(f => { f.size = W.might(f.a.concat(f.d).map(i => W.squad(s, i))) + (f.def >= 0 ? 6 : 0); }); s.fights.sort((a, b) => b.size - a.size); return ev;
};
function take(s, l, qs, ev) { const by = {}; qs.forEach(q => { by[q.seat] = (by[q.seat] || 0) + D.JOB[q.job].worth * q.hp; }); const seat = +Object.keys(by).sort((a, b) => by[b] - by[a] || W.lands(s, +a).length - W.lands(s, +b).length)[0]; const was = l.owner; l.owner = seat; if (was >= 0 && l.ups.length) l.ups.pop(); ev && ev.push({ t: 'take', land: l.id, seat, was }); return seat; }

/* ---------- fights: how likely, and what follows ---------- */
W.side = (s, f, team, lead) => { // the squads one side brings to a battle, with reserves when it is the main one
  const ids = team === f.atk ? f.a : f.d, qs = ids.map(i => W.squad(s, i)).map(q => ({ id: q.id, seat: q.seat, job: q.job, hp: q.hp, fury: q.fury })); if (team === f.def && f.guns) { const o = s.lands[f.land].owner; qs.push({ id: 'g1', seat: o, job: 'turret', hp: 1 }, { id: 'g2', seat: o, job: 'turret', hp: 1 }); }
  if (lead && f.def >= 0) [team * 2, team * 2 + 1].forEach(seat => { if (!qs.some(q => q.seat === seat && q.job !== 'turret')) { qs.push({ id: 'r' + seat + 'a', seat, job: 'line', hp: 1, extra: 1 }, { id: 'r' + seat + 'b', seat, job: 'line', hp: 1, extra: 1 }); } }); return qs; };
W.edge = (a, b) => { // how likely a is to beat b, going by numbers and health
  const x = W.might(a), y = W.might(b); return Math.pow(x, 8) / (Math.pow(x, 8) + Math.pow(y, 8) || 1); };
W.odds = (s, f, team, lead) => { const e = W.edge(W.side(s, f, team, lead), W.side(s, f, team === f.atk ? f.def : f.atk, lead)); return e; };
W.word = p => p > .78 ? 'Very likely win' : p > .6 ? 'Likely win' : p > .42 ? 'Even fight' : p > .24 ? 'Risky' : 'Very risky';
W.battle = (s, i, lead) => { const f = s.fights[i]; return { seed: s.seed * 31 + s.round * 1009 + f.land * 17, land: f.land, atk: f.atk, def: f.def, a: W.side(s, f, f.atk, lead), d: W.side(s, f, f.def, lead), round: s.round, diff: s.multi && !W.rival(s, 0) && !W.rival(s, 1) ? 1 : s.diff, you: s.multi ? (s.sides[0] ? 0 : 2) : s.you, open: f.open, choir: s.seats.some((p, k) => k === 3) }; };
W.settle = (s, i, res) => { // res: { win: 'a'|'d', hp: { id: 0..1 } }
  const f = s.fights[i], l = s.lands[f.land], ev = [], won = res.win === 'a'; f.done = true; f.win = res.win; f.lost = 0;
  for (const id of f.a.concat(f.d)) { const q = W.squad(s, id), h = res.hp[id] || 0; if (h <= 0.02) { s.squads.splice(s.squads.indexOf(q), 1); f.lost++; ev.push({ t: 'die', id, land: l.id, seat: q.seat }); } else q.hp = h; }
  const back = (ids, t) => ids.forEach(id => { const q = W.squad(s, id); if (!q) return; const ok = b => teamOf(s.lands[b].owner) === t && !s.fights.some(g => g.land === b && !g.done); const to = [q.from, ...D.LANDS[l.id].near].find(b => b !== undefined && b !== l.id && ok(b)); if (to === undefined || q.seat < 0) { s.squads.splice(s.squads.indexOf(q), 1); ev.push({ t: 'die', id, land: l.id, seat: q.seat }); } else { q.land = to; ev.push({ t: 'back', id, from: l.id, to }); } });
  const winners = (won ? f.a : f.d).map(id => W.squad(s, id)).filter(Boolean); back(won ? f.d : f.a, won ? f.def : f.atk);
  if (won) { if (winners.length) take(s, l, winners, ev); else if (l.owner >= 0 && f.def >= 0) { l.owner = -1; l.ups = []; ev.push({ t: 'take', land: l.id, seat: -1, was: 0 }); } } else if (f.open && winners.length) take(s, l, winners, ev);
  const me = teamOf(s.you); if (f.def >= 0 && (f.a.concat(f.d).some(id => id !== undefined) )) { const w = (won ? f.atk : f.def) === me; if (res.led) { s.stats.led++; s.stats[w ? 'won' : 'lost']++; } } return ev;
};
W.finish = s => { // heal, pay lumen, check for a winner
  const ev = [];
  for (const q of s.squads.slice()) { q.from = undefined; q.fresh = 0; if (q.seat < 0) continue; const l = s.lands[q.land]; if (teamOf(l.owner) === teamOf(q.seat)) q.hp = l.ups.includes('clinic') ? 1 : Math.min(1, q.hp + .25); }
  const pay = [[], []]; for (const t of [0, 1]) for (const l of W.wells(s, t)) if (!s.siphon.includes(l.id)) { pay[t].push(l.id); s.lumen[t]++; } ev.push({ t: 'pay', pay }); s.pay = pay;
  const [a, b] = s.lumen; if ((a >= D.GOAL || b >= D.GOAL) && a !== b) { s.phase = 'over'; s.winner = a > b ? 0 : 1; }
  for (const t of [0, 1]) if (s.phase !== 'over' && !s.lands.some(l => teamOf(l.owner) === t) && !s.squads.some(q => teamOf(q.seat) === t)) { s.phase = 'over'; s.winner = 1 - t; }
  s.log.push({ r: s.round, lumen: s.lumen.slice() }); return ev;
};
})(typeof window === 'undefined' ? globalThis : window);
