/* Roar Deal: the rules. No drawing here, so this file also runs in Node (tools/sim.js).
   RD.rules.act(S, p, a) changes the game and returns the list of events that the table then acts out, or null if the
   move isn't allowed. RD.rules.view(S, i) is all that player i may see (i = -1 for a shared screen). */
(function () {
'use strict';
const RD = globalThis.RD = globalThis.RD || {}, U = RD.rules = {};
U.COLS = ['Ember', 'Lagoon', 'Orchid', 'Sun'];
/* The dinosaurs. soft: the wording when dinosaurs are gentle. many: how many in the pack (per colour, unless wild). dur: seconds the attack takes on the table. */
U.DINO = {
  stomp: { name: 'Stomper', many: 2, dur: 3.3, text: 'The next player gets flattened and misses their turn.', soft: 'Stamps a happy dance that bounces the next player so high they miss their turn.' },
  club: { name: 'Clubtail', many: 2, dur: 3.2, text: 'Whacks the next player into a spin. Play goes back the other way.', soft: 'Swishes its tail and twirls the next player like a dancer. Play goes back the other way.' },
  raptor: { name: 'Raptors', many: 2, dur: 3.1, text: 'The next player is pounced on, takes 2 cards and misses their turn.', soft: 'The next player gets a tickle, takes 2 cards and is giggling too much to have their turn.' },
  herd: { name: 'Stampede', many: 1, dur: 4.3, text: 'Everyone else is bowled over and takes 1 card.', soft: 'A dinosaur parade! Everyone else jumps for joy and takes 1 card.' },
  honk: { name: 'Honker', many: 4, wild: 1, dur: 2.6, text: 'Goes on anything. You choose the next colour.' },
  rex: { name: 'Rex', many: 4, wild: 1, dur: 4.4, text: 'Goes on anything. The next player is chomped, takes 4 cards and misses their turn. You choose the colour.', soft: 'Goes on anything. The next player gets a big sloppy lick, takes 4 cards and misses their turn. You choose the colour.' },
  snatch: { name: 'Snatcher', many: 3, wild: 1, dur: 4.4, text: 'Goes on anything. Swaps your hand with a player you choose. The colour stays.' } };
U.TOP = 8; U.HAND = 7; U.MAX = 6;
U.DUR = { deal: 1.9, play: .6, draw: .55, compy: 2.8, roar: .5, win: 3.4 };
U.dur = e => e.t === 'dino' ? U.DINO[e.k].dur : U.DUR[e.t] || 0;
U.PACK = []; const add = (c, k, n) => U.PACK.push({ id: U.PACK.length, c, k, n });
for (let c = 0; c < 4; c++) { for (let n = 1; n <= U.TOP; n++) { add(c, 'n', n); add(c, 'n', n); } for (const k in U.DINO) if (!U.DINO[k].wild) for (let i = 0; i < U.DINO[k].many; i++) add(c, k); }
for (const k in U.DINO) if (U.DINO[k].wild) for (let i = 0; i < U.DINO[k].many; i++) add(-1, k);
const C = id => U.PACK[id]; U.card = C;

const rnd = S => { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = Math.imul(S.seed ^ S.seed >>> 15, 1 | S.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; U.rnd = rnd;
const mix = (S, a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(S) * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* seats: [{ name, ai }] */
U.create = (seats, seed) => { const S = { seed: seed | 0, seats: seats.map(s => ({ name: s.name, ai: !!s.ai, look: s.look | 0, hand: [], eggs: s.eggs | 0, called: false })), round: 0, first: 0, turn: 0 }; S.first = rnd(S) * S.seats.length | 0; U.deal(S); return S; };
U.deal = S => { S.round++; S.deck = mix(S, U.PACK.map(c => c.id)); S.seats.forEach(s => { s.hand = S.deck.splice(0, U.HAND); s.called = false; }); const i = S.deck.findIndex(id => C(id).k === 'n'); S.pile = S.deck.splice(i, 1); S.colour = C(S.pile[0]).c; S.dir = 1; S.at = S.first % S.seats.length; S.first = S.at + 1; S.phase = 'play'; S.drawn = -1; S.turn++; S.mark = -1; S.winner = -1; return [ev(S, { t: 'deal' })]; };
const top = S => C(S.pile[S.pile.length - 1]), step = (S, p, n = 1) => { const N = S.seats.length; return (((p + S.dir * n) % N) + N) % N; };
/* Every event also says how things stand just after it, so the table never has to work that out. */
const ev = (S, e) => ({ ...e, n: S.seats.map(s => s.hand.length), dir: S.dir, col: S.colour });
/* v may be a full game or a view of one */
U.can = (v, id) => { const c = C(id), t = v.top !== undefined ? C(v.top) : top(v); return c.c < 0 || c.c === v.colour || (c.k === t.k && (c.k !== 'n' || c.n === t.n)); };
const take = (S, p, n) => { const got = []; while (got.length < n) { if (!S.deck.length) { if (S.pile.length < 2) break; const t = S.pile.pop(); S.deck = mix(S, S.pile); S.pile = [t]; } got.push(S.deck.pop()); } S.seats[p].hand.push(...got); if (S.seats[p].hand.length > 1) S.seats[p].called = false; if (S.mark === p) S.mark = -1; return got; };
const pass = (S, n = 1) => { S.at = step(S, S.at, n); S.phase = 'play'; S.drawn = -1; S.turn++; };

U.act = (S, p, a) => {
  const N = S.seats.length, me = S.seats[p]; if (!me || !a || S.phase === 'over') return null;
  if (a.k === 'roar') { if (me.called || !(S.mark === p || (S.at === p && me.hand.length === 2))) return null; me.called = true; if (S.mark === p) S.mark = -1; return [ev(S, { t: 'roar', p })]; }
  if (a.k === 'catch') { const w = a.who; if (w === p || S.mark !== w || w < 0) return null; const got = take(S, w, 2); return [ev(S, { t: 'compy', p, to: w, ids: got })]; }
  if (S.at !== p || a.turn !== S.turn) return null;
  if (a.k === 'draw') { if (S.phase !== 'play') return null; S.mark = -1; const got = take(S, p, 1), E = [ev(S, { t: 'draw', p, ids: got })]; if (got.length && U.can(S, got[0])) { S.phase = 'drawn'; S.drawn = got[0]; } else pass(S); return E; }
  if (a.k === 'keep') { if (S.phase !== 'drawn') return null; pass(S); return []; }
  if (a.k !== 'play') return null;
  const i = me.hand.indexOf(a.id); if (i < 0 || !U.can(S, a.id) || (S.phase === 'drawn' && a.id !== S.drawn)) return null; const c = C(a.id), last = me.hand.length === 1;
  if ((c.k === 'honk' || c.k === 'rex') && !last && ![0, 1, 2, 3].includes(a.c)) return null; if (c.k === 'snatch' && !last && !(Number.isInteger(a.to) && a.to >= 0 && a.to < N && a.to !== p)) return null;
  me.hand.splice(i, 1); S.pile.push(a.id); S.colour = c.c >= 0 ? c.c : c.k === 'snatch' ? S.colour : (a.c ?? S.colour); S.mark = -1; const E = [ev(S, { t: 'play', p, id: a.id })];
  if (!me.hand.length) { S.phase = 'over'; S.winner = p; me.eggs++; S.turn++; E.push(ev(S, { t: 'win', p })); return E; }
  if (me.hand.length === 1 && !me.called) S.mark = p; const to = step(S, p); let hop = 1;
  if (c.k === 'stomp') { E.push(ev(S, { t: 'dino', k: 'stomp', from: p, to })); hop = 2; }
  else if (c.k === 'club') { S.dir *= -1; E.push(ev(S, { t: 'dino', k: 'club', from: p, to })); if (N === 2) hop = 2; }
  else if (c.k === 'raptor' || c.k === 'rex') { const ids = take(S, to, c.k === 'rex' ? 4 : 2); E.push(ev(S, { t: 'dino', k: c.k, from: p, to, ids })); hop = 2; }
  else if (c.k === 'herd') { const all = []; for (let j = 1; j < N; j++) { const q = step(S, p, j); all.push([q, take(S, q, 1)]); } E.push(ev(S, { t: 'dino', k: 'herd', from: p, to, all })); }
  else if (c.k === 'honk') E.push(ev(S, { t: 'dino', k: 'honk', from: p, to }));
  else if (c.k === 'snatch') { const o = S.seats[a.to]; [me.hand, o.hand] = [o.hand, me.hand]; S.mark = -1; me.called = o.called = false; if (o.hand.length === 1) o.called = true; if (me.hand.length === 1) me.called = true; E.push(ev(S, { t: 'dino', k: 'snatch', from: p, to: a.to })); }
  pass(S, hop); return E;
};
/* What player i may see. Other players' cards are only ever counted. */
U.view = (S, i) => ({ you: i, seats: S.seats.map(s => ({ name: s.name, ai: s.ai, look: s.look, n: s.hand.length, eggs: s.eggs, called: s.called })), hand: i >= 0 ? S.seats[i].hand.slice() : [], top: S.pile[S.pile.length - 1], colour: S.colour, dir: S.dir, at: S.at, phase: S.phase, drawn: S.at === i ? S.drawn : -1, turn: S.turn, mark: S.mark, winner: S.winner, round: S.round });
U.hide = (E, i) => E.map(e => e.ids ? { ...e, ids: e.to === i || (e.to === undefined && e.p === i) ? e.ids : e.ids.length } : e.all ? { ...e, all: e.all.map(([q, ids]) => [q, q === i ? ids : ids.length]) } : e);

/* ---------- computer players ---------- */
U.best = (S, p) => { const n = [0, 0, 0, 0]; S.seats[p].hand.forEach(id => { const c = C(id); if (c.c >= 0) n[c.c]++; }); return n.indexOf(Math.max(...n)); };
U.bot = (S, p) => {
  const me = S.seats[p], N = S.seats.length, ok = me.hand.filter(id => U.can(S, id) && (S.phase !== 'drawn' || id === S.drawn)); if (!ok.length) return { k: S.phase === 'drawn' ? 'keep' : 'draw', turn: S.turn };
  const near = S.seats[step(S, p)].hand.length, least = Math.min(...S.seats.filter((s, i) => i !== p).map(s => s.hand.length)), fav = U.best(S, p); let win = -1, best;
  for (const id of ok) { const c = C(id); let v = rnd(S) * 3; if (c.c === fav) v += 2; if (c.k === 'n') v += 3; else if (c.k === 'snatch') v += me.hand.length - 1 - least >= 2 ? 9 : -4; else if (c.k === 'honk') v += -1; else if (c.k === 'rex') v += near < 4 ? 7 : -1; else v += near < 4 ? 6 : 2.5; if (v > win || best === undefined) { win = v; best = id; } }
  let to = -1; S.seats.forEach((s, i) => { if (i !== p && (to < 0 || s.hand.length < S.seats[to].hand.length)) to = i; }); if (C(best).k === 'snatch' && me.hand.length > 1 && me.hand.length - 1 - least < 1 && S.phase === 'play' && ok.length === 1) return { k: 'draw', turn: S.turn }; void N;
  return { k: 'play', id: best, c: fav, to, turn: S.turn };
};
if (typeof module !== 'undefined') module.exports = U;
})();
