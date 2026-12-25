/* Ninth Salvo: the screens, the controls, and playing back what the rules engine says happened. */
(function () {
'use strict';
const NS = window.NS, { world: W, cards: C, audio: A, glyph } = NS;
const el = id => document.getElementById(id);
const KEY = 'ninth-salvo-1';
let run = null, opts = { sound: true, fast: false, taught: 0, threat: 0, unlocked: 3, wins: 0, best: 0 };
let sel = [], busy = false, sortBy = 'number', disp = null, sheetName = null, infoKey = null, drawFrom = null;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- saving ---------- */
const state = () => ({ run: run && !/won|lost/.test(run.phase) ? run : null, opts });
function save() { try { localStorage.setItem(KEY, JSON.stringify(state())); } catch (e) { /* private window: play on without saving */ } }
function load(data) { let d = data && data.opts ? data : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; } if (d) { Object.assign(opts, d.opts); opts.unlocked = Math.max(3, opts.unlocked); if (d.run && (d.run.v === 1 || d.run.v === 2)) run = NS.migrate(d.run); } }

/* ---------- small helpers ---------- */
const wait = ms => W.wait(ms);
const modArt = new Map();
function modPic(m, size = 48) { const k = m + size; if (!modArt.has(k)) modArt.set(k, W.art(NS.vox.gadget(m), size, size, { zoom: 2.25, y: .95, angle: .6, tilt: .35 })); const src = modArt.get(k), c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(src, 0, 0); return c; }
function pic(group, w, h, o) { const c = W.art(group, w, h, o); c.className = 'pic'; return c; }
function info(html, key) { infoKey = key || null; el('info').innerHTML = `<span>${html}</span>`; }
function banner(t) { const b = el('banner'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
function float(x, y, text, cls = '', col = '#fff8e6') { const r = el('field').getBoundingClientRect(), s = document.createElement('span'); s.className = 'fl ' + cls; s.textContent = text; s.style.cssText = `left:${Math.max(50, Math.min(r.width - 50, x - r.left))}px;top:${Math.max(28, y - r.top)}px;color:${col}`; el('float').append(s); setTimeout(() => s.remove(), 1050); }
const cardInfo = c => `<b>${NS.cardName(c)}${c.r ? ' ' + c.r : ''}</b>${c.s ? ' (' + NS.SUITS[c.s].nick + ')' : ''}: ${NS.cardText(c)}`;

/* ---------- top bar ---------- */
function drawTop() {
  const hp = disp ? disp.hp : run.hp;
  el('hp').innerHTML = `${glyph('heart')}<span class="meter"><i style="width:${hp / run.maxHp * 100}%"></i></span><b>${hp}/${run.maxHp}</b>`; el('hp').setAttribute('aria-label', `Health ${hp} of ${run.maxHp}`);
  el('scrap').innerHTML = `${glyph('scrap')}${run.scrap}`; el('scrap').setAttribute('aria-label', `${run.scrap} scrap`);
  el('b-deck').innerHTML = glyph('deck'); el('b-squad').innerHTML = glyph('squad') + (run.stash.length ? `<i>${run.stash.length}</i>` : ''); el('b-pat').innerHTML = glyph('grid'); el('b-snd').innerHTML = glyph(opts.sound ? 'sound' : 'mute'); el('b-menu').innerHTML = glyph('menu'); el('b-snd').setAttribute('aria-pressed', opts.sound);
  const rack = el('rack'); if (rack.dataset.k !== run.modules.join()) { rack.dataset.k = run.modules.join(); rack.replaceChildren(...run.modules.map(m => { const b = document.createElement('button'); b.className = 'mod'; b.dataset.m = m; b.setAttribute('aria-label', NS.MODULES[m].name + '. ' + NS.MODULES[m].text); b.title = NS.MODULES[m].name; b.append(modPic(m)); b.onclick = () => modInfo(m); return b; })); el('top').classList.toggle('nomods', !run.modules.length); }
}
function modInfo(m) {
  const M = NS.MODULES[m]; if (!M) return; info(`<b>${M.name}</b>: ${M.text}`, 'm' + m); A.play('pick');
  if (sheetName) { toast(`${M.name}: ${M.text}`); return; }
  const b = document.createElement('button'); b.className = 'btn alt'; b.textContent = `Sell for ${NS.sellValue(m)}`; b.onclick = () => { if (busy) return; NS.sellModule(run, m); A.play('buy'); info(`Sold ${M.name}.`); save(); refresh(); relayout(); }; el('info').append(b);
}
function toast(t) { const p = document.querySelector('.head p'); if (p) p.textContent = t; }

/* ---------- hand ---------- */
function sorted(ids) { const o = NS.SUIT_KEYS; return ids.slice().sort((a, b) => { const x = NS.getCard(run, a), y = NS.getCard(run, b), s = o.indexOf(x.s) - o.indexOf(y.s); return sortBy === 'number' ? y.r - x.r || s : s || y.r - x.r; }); }
let handEls = new Map(), cardW = 84;
function drawHand() {
  const host = el('hand'), b = run.battle; if (!b) return; const ids = sorted(b.hand), W0 = host.clientWidth, dock = matchMedia('(min-width:1000px), (orientation:landscape) and (max-height:520px)').matches;
  const tall = innerHeight; cardW = dock ? (tall < 520 ? 66 : Math.min(128, Math.max(96, tall * .155))) : Math.min(W0 / 4.3, tall < 640 ? 76 : tall < 760 ? 88 : 104);
  const H = cardW * 1.4, gap = ids.length > 1 ? Math.min(cardW + 8, (W0 - cardW) / (ids.length - 1)) : 0, x0 = (W0 - gap * (ids.length - 1) - cardW) / 2;
  host.style.height = H + 4 + 'px';
  for (const [id, e] of handEls) if (!ids.includes(id)) { e.remove(); handEls.delete(id); }
  ids.forEach((id, i) => {
    let e = handEls.get(id); const c = NS.getCard(run, id);
    if (!e) { e = document.createElement('button'); e.className = 'card'; e.dataset.id = id; e.onclick = () => toggle(id); e.onpointerenter = ev => { if (ev.pointerType !== 'touch' && !busy) info(cardInfo(c), id); }; e.onfocus = () => { if (!busy) info(cardInfo(c), id); }; handEls.set(id, e); }
    const on = sel.includes(id), mid = i - (ids.length - 1) / 2; e.setAttribute('aria-pressed', on); e.setAttribute('aria-label', `${NS.cardName(c)} ${c.r || ''}, ${c.s ? NS.SUITS[c.s].nick : ''}. ${NS.cardText(c)}`);
    e.style.cssText = `left:${x0 + i * gap}px;top:${(on ? -cardW * .24 : Math.abs(mid) * Math.abs(mid) * .9)}px;width:${cardW}px;height:${H}px;z-index:${i}`; if (host.children[i] !== e) host.insertBefore(e, host.children[i] || null);
  });
  const face = id => { const c = NS.getCard(run, id), n = b.bonus[id]; return n ? { ...c, r: c.r + n, up: 1 } : c; };
  const muted = id => { const c = NS.getCard(run, id); return !!c.s && b.silenced === c.s && !Object.values(run.gear[c.s]).includes('cancel'); };
  if (!sheetName) C.sync(ids.map((id, i) => ({ key: id, card: face(id), frozen: b.frozen.includes(id), el: handEls.get(id), fluid: true, fan: (i - (ids.length - 1) / 2) * .022, muted: muted(id), from: drawFrom && { x: innerWidth + 60, y: innerHeight - 60, w: 40 }, delay: drawFrom ? i * .045 : 0 })));
  drawFrom = null;
}
function toggle(id) {
  if (busy || !run.battle) return;
  if (sel.includes(id)) { sel = sel.filter(x => x !== id); A.play('unpick'); } else if (run.battle.frozen.includes(id)) { A.play('no'); info('<b>Frozen.</b> You can’t play or cycle this card this turn.'); return; } else if (NS.room(run, [...sel, id]) > NS.limit(run)) { A.play('no'); info(`A salvo holds ${NS.limit(run)} cards here. Tap one to put it back.`); return; } else { sel.push(id); A.play('pick'); }
  info(cardInfo(NS.getCard(run, id)), id); refresh(); coach();
}

/* ---------- readout ---------- */
function drawRead(o) { // o overrides the numbers while a salvo is being counted up
  const b = run.battle; if (!b) return; const sc = NS.score(run, sel), n = sel.length, box = (c, g, v, off) => `<span class="num ${c} ${off ? 'off' : ''}" data-n="${c}">${g ? glyph(g) : ''}${v}</span>`;
  const v = o || { atk: sc.atk, def: sc.def, multi: n ? sc.multi : 0 }, name = n || o ? NS.PATTERNS[o ? o.pattern : sc.pattern].name : 'Pick your cards';
  let out = '';
  if (!o) { const inc = NS.incoming(run, b, n && sc.jam ? b.target : null), sh = b.shield + (n ? sc.shield : 0), pre = predict(sc), dead = b.enemies.filter(e => pre[e.id] >= e.hp && e.hp > 0), left = inc - dead.reduce((t, e) => t + NS.hitSize(run, e) * (e.move.x || 1), 0);
    out = (n && sc.damage ? `<b>${sc.damage}</b> damage${dead.length ? ', <span class="ok">' + (dead.length > 1 ? dead.length + ' kills' : 'a kill') + '</span>' : ''}. ` : '') + (b.type === 'range' ? `Salvo <b>${b.turn}</b> of 3.` : b.hazard === 'blackout' ? `<b>${sh}</b> shield. You can’t see what’s coming.` : left > 0 ? `<b>${sh}</b> shield against <span class="${sh >= left ? 'ok' : 'bad'}">${left} incoming</span>.` : `<span class="ok">No attack coming.</span>`); }
  else out = o.note || '&nbsp;';
  el('read').innerHTML = `<div class="pat">${name}</div><div class="sum">${box('a', 'atk', v.atk, !v.atk)}${box('d', 'def', v.def, !v.def)}<span aria-hidden="true">×</span>${box('x', '', v.multi, !v.multi)}</div><div class="out">${out}</div>`;
}
function predict(sc) { // damage each enemy would take from the current pick
  const r = {}; if (!sel.length || !run.battle) return r; const t = NS.clone(run), ev = NS.playSalvo(t, sel);
  for (const e of ev) { if (e.e === 'phase') break; if (e.e === 'hit') r[e.id] = (r[e.id] || 0) + e.n; if (e.e === 'die') r[e.id] = 1e9; } return r;
}
const bump = c => { const e = document.querySelector(`#read [data-n="${c}"]`); if (e) e.classList.add('bump'); };

/* ---------- enemy labels ---------- */
function snap() { const b = run.battle; return { hp: run.hp, shield: b ? b.shield : 0, foes: b ? Object.fromEntries(b.enemies.filter(e => e.hp > 0).map(e => [e.id, NS.clone(e)])) : {} }; }
function drawFoes(pre) {
  const host = el('tags'), b = run.battle; if (!b) { host.replaceChildren(); return; } const list = Object.values((disp || snap()).foes), fr = el('field').getBoundingClientRect();
  const old = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.foe : null;
  host.replaceChildren(...list.map(e => {
    const D = NS.ENEMIES[e.key], g = e.move, x = document.createElement('button'), s = W.foeScreen(e.id); x.className = 'foe' + (D.boss ? ' boss' : ''); x.dataset.foe = e.id;
    const dark = b.hazard === 'blackout', n = dark ? '' : NS.HITS.test(g.t) ? NS.hitSize(run, e) + (g.x > 1 ? '×' + g.x : '') : g.n || '', shown = dark ? 'event' : e.stun ? 'shock' : g.t, need = D.boss ? 5 : 3;
    if (D.dummy) { const dealt = e.max - e.hp, top = b.tiers[2], pr = pre && pre[e.id] ? pre[e.id] : 0, w = v => Math.min(100, v / top * 100); x.innerHTML = `<span class="want">${dealt + pr >= b.tiers[0] ? b.tiers.filter(t => dealt + pr >= t).length + ' of 3' : 'Aim for ' + b.tiers[0]}</span><span class="life"><span class="meter" style="display:block"><i style="width:calc((100% - 6px)*${w(dealt) / 100})"></i>${pr ? `<u style="left:calc(3px + (100% - 6px)*${w(dealt) / 100});width:calc((100% - 6px)*${(w(dealt + pr) - w(dealt)) / 100})"></u>` : ''}<b>${dealt}/${top}</b></span><span class="marks"></span></span>`; x.setAttribute('aria-label', `Target drone. ${dealt} damage so far. Targets: ${b.tiers.join(', ')}.`); placeFoe(x, s, fr); x.onclick = () => { infoKey = null; foeInfo(e.id); }; return x; }
    const p = pre && pre[e.id] ? Math.min(e.hp, pre[e.id]) : 0;
    x.innerHTML = `${busy ? '<span></span>' : `<span class="want ${dark ? '' : NS.HITS.test(g.t) ? 'atk' : g.t}">${glyph(shown)}${n}</span>`}<span class="life"><span class="meter" style="display:block"><i style="width:calc((100% - 6px)*${e.hp / e.max})"></i>${p ? `<u style="left:calc(3px + (100% - 6px)*${(e.hp - p) / e.max});width:calc((100% - 6px)*${p / e.max})"></u>` : ''}<b>${e.hp}</b></span><span class="marks">${e.cover ? `<span class="m-cover">${glyph('cover')}${e.cover}</span>` : ''}${e.burn ? `<span class="m-burn">${glyph('burn')}${e.burn}</span>` : ''}${e.exposed ? `<span class="m-exposed">${glyph('exposed')}</span>` : ''}${e.jam ? `<span class="m-jam">${glyph('jam')}</span>` : ''}${e.shock ? `<span class="m-shock">${glyph('shock')}${e.shock}/${need}</span>` : ''}${e.doom ? `<span class="m-doom">${glyph('doom')}${e.doom}</span>` : ''}</span></span>`;
    x.setAttribute('aria-label', `${D.name}, ${e.hp} health. ${dark ? 'Plans hidden.' : intent(e)}${b.target === e.id ? ' Targeted.' : ''}`);
    placeFoe(x, s, fr);
    x.onclick = ev => aimAt(ev.detail ? nearest(ev) || e.id : e.id); x.onpointerenter = ev => { if (ev.pointerType !== 'touch' && !busy) foeInfo(e.id); }; x.onfocus = () => { if (!busy) foeInfo(e.id); }; return x;
  }));
  if (old) { const q = host.querySelector(`[data-foe="${old}"]`); if (q) q.focus({ preventScroll: true }); }
  for (const e of list) { W.setCover(e.id, e.cover > 0); W.setBurn(e.id, e.burn); } W.setTarget(b.target); W.setShield(disp ? disp.shield : b.shield);
}
/* enemies can overlap on a small screen, so a tap picks the one whose middle is closest */
function nearest(ev) { let best = null, d0 = 1e9; for (const e of NS.alive(run.battle)) { const s = W.foeScreen(e.id); if (!s) continue; const y = Math.max(s.top - 20, Math.min(s.foot + 20, ev.clientY)), d = Math.hypot(ev.clientX - s.x, (ev.clientY - y) * 2, (ev.clientY - (s.top + s.foot) / 2) * .4); if (d < d0) { d0 = d; best = e.id; } } return best; }
const intent = e => NS.INTENT[e.move.t]({ ...e.move, n: NS.HITS.test(e.move.t) ? NS.hitSize(run, e) : e.move.n });
function placeFoe(x, s, fr) { if (!s) return; const top = Math.max(2, s.top - fr.top - 30), foot = Math.min(fr.height - 6, s.foot - fr.top + 44); x.style.cssText = `left:${Math.max(48, Math.min(fr.width - 48, s.x))}px;top:${top}px;height:${Math.max(70, foot - top)}px`; }
function foeInfo(id) { const e = run.battle && run.battle.enemies.find(x => x.id === id); if (!e || infoKey === id) return; const D = NS.ENEMIES[e.key], bits = [D.dummy ? `Hit it for ${run.battle.tiers.join(', ')} in 3 salvos. Each mark pays a better prize.` : e.stun ? 'Stunned: loses its turn.' : run.battle.hazard === 'blackout' ? 'You can’t see its plans.' : intent(e)]; if (D.note) bits.push(D.note);
  if (D.rule) bits.push(NS.RULES[D.rule]); if (e.cover) bits.push(`Cover soaks up the first ${e.cover} damage of each hit.`); if (e.burn) bits.push(`Burning for ${e.burn}.`); if (e.exposed) bits.push('Exposed: takes half as much again.'); if (e.doom) bits.push(`Falls once its health is ${e.doom} or less.`); info(`<b>${D.name}</b>: ${bits.join(' ')}`, id); }
function aimAt(id) { if (busy || !run.battle) return; const b = run.battle; infoKey = null; if (b.target !== id) { b.target = id; A.play('pick'); refresh(); } foeInfo(id); }

/* ---------- chips that say which special rules apply right now ---------- */
function drawState() {
  const b = run.battle, list = []; if (b && run.phase === 'battle') {
    const boss = b.enemies.find(e => e.hp > 0 && NS.ENEMIES[e.key].boss);
    if (b.hazard) list.push(['hazard', NS.HAZARDS[b.hazard].name, NS.HAZARDS[b.hazard].text]);
    if (boss) list.push(['boss', { repeat: 'No repeats', silence: 'Silencer', toll: 'Cycle toll', limit: 'Short salvos', freeze: 'Deep freeze', grow: 'Growing' }[b.rule], NS.RULES[b.rule]]);
    if (b.banned) list.push(['ban', `No ${NS.PATTERNS[b.banned].name}`, `${NS.PATTERNS[b.banned].name} doesn’t count this turn. Your next best pattern does.`]);
    if (b.crack) list.push(['crack', 'Cracked', 'Your shield is a third weaker this turn.']);
    if (b.silenced) list.push(['silence', NS.SUITS[b.silenced].nick, `${NS.SUITS[b.silenced].nick}’s cards add nothing this turn, unless they wear a Noise Canceller.`]);
    if (NS.has(run, 'dice')) list.push(['event', `Dice +${b.roll}`, 'Loaded Dice: this turn’s bonus Multi.']);
  }
  el('state').replaceChildren(...list.map(([g, t, d]) => { const x = document.createElement('button'); x.className = 'chip c-' + g; x.innerHTML = glyph(g) + t; x.setAttribute('aria-label', t + '. ' + d); x.onclick = x.onfocus = () => info(`<b>${t}</b>: ${d}`); return x; }));
}

/* ---------- refresh everything from the engine ---------- */
function refresh() {
  document.body.classList.toggle('map', run.phase === 'map'); disp = null; drawTop(); drawState();
  if (run.phase === 'battle') {
    const b = run.battle, sc = NS.score(run, sel); drawHand(); drawRead(); drawFoes(predict(sc));
    el('b-fire').innerHTML = 'Fire salvo'; el('b-fire').disabled = busy || !sel.length; el('b-cycle').innerHTML = `Cycle <small>${b.cycles} left</small>`; el('b-cycle').disabled = busy || !b.cycles || !sel.length; el('b-sort').innerHTML = glyph('sort'); el('b-sort').title = 'Sort by number or operative (S)'; el('b-sort').setAttribute('aria-label', 'Sort hand by ' + (sortBy === 'number' ? 'operative' : 'number'));
  }
}

/* ---------- layout ---------- */
function relayout() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return; C.layout(w, h);
  if (run && !el('game').hidden) { if (run.phase === 'battle') drawHand(); const f = el('field').getBoundingClientRect(), pad = run.phase === 'battle' ? 14 : 0; W.layout(w, h, { x: f.left, y: f.top + pad, w: f.width, h: f.height - pad }); if (run.phase === 'battle') refresh(); if (run.phase === 'map') mapPads(); }
  else W.layout(w, h, { x: 0, y: h * .22, w, h: h * .42 });
}

/* ---------- battle flow ---------- */
function showBattle(fresh) {
  closeSheet(true); el('game').hidden = false; dockFor('battle'); const b = run.battle; W.setBiome(run.sector); W.setMode('battle'); sel = []; busy = false; handEls.forEach(e => e.remove()); handEls.clear(); C.sync([]);
  relayout(); for (const e of b.enemies) if (e.hp > 0) W.addFoe(e); drawFrom = true; relayout();
  const boss = b.enemies.find(e => NS.ENEMIES[e.key].boss); A.mode = boss ? 'boss' : 'battle';
  if (fresh) banner(boss ? NS.ENEMIES[boss.key].name : b.type === 'elite' ? 'Elite' : b.type === 'range' ? 'Three salvos' : b.hazard ? NS.HAZARDS[b.hazard].name : 'Contact');
  if (boss) { infoKey = null; foeInfo(boss.id); } else if (b.type === 'range') { infoKey = null; foeInfo(b.enemies[0].id); } else if (b.hazard) info(`<b>${NS.HAZARDS[b.hazard].name}</b>: ${NS.HAZARDS[b.hazard].text}`); else info(b.silenced ? silencedText() : 'Matching numbers, runs and same-operative sets raise your Multi.'); coach();
}
const silencedText = () => `<b>${NS.SUITS[run.battle.silenced].nick} is silenced.</b> Their cards add nothing this turn.`;

async function fire() {
  if (busy || !sel.length || run.phase !== 'battle') return; const ids = sorted(sel); disp = snap(); busy = true; const ev = NS.playSalvo(run, ids); sel = []; save(); setBusy(); if (opts.taught < 3) { opts.taught = 3; el('coach').hidden = true; }
  await play(ev);
}
async function cycle() {
  if (busy || !sel.length || run.phase !== 'battle' || !run.battle.cycles) return; const ev = NS.cycle(run, sel); sel = []; save(); A.play('deal'); busy = true; setBusy();
  for (const id of ev[0].ids) C.free(id, { x: innerWidth + 90, y: innerHeight - 120, w: 50 }); await wait(130); ev[0].ids.forEach(C.drop); drawFrom = true; busy = false; if (ev.some(e => e.e === 'toll')) { A.play('hurt'); const s = W.squadScreen('scope'); float(s.x, s.top, '-3', '', '#ff8a6e'); } refresh(); A.play('deal'); info('Fresh cards. Pick your salvo.');
}
function setBusy() { for (const b of ['b-fire', 'b-cycle']) el(b).disabled = true; drawFoes(); }

async function play(ev) {
  let shotsDone = false, dead = false;
  for (const e of ev) {
    const f = e.id && disp.foes[e.id], at = e.id && W.foeScreen(e.id), sq = W.squadScreen('scope');
    if (e.e === 'salvo') await countUp(e);
    else if (e.e === 'hit') {
      if (e.how === 'shot' && !shotsDone) { shotsDone = true; const s = play.sc, who = s.steps.filter(x => x.k === 'atk' && !x.mute).map(x => x.s); for (const w of who) { A.play('shot'); W.fire(w, e.id, s.multi > 5); await wait(120); } }
      if (e.how === 'blast') { W.blast(e.id); A.play('boom'); } else { if (e.how !== 'shot') { W.hitFoe(e.id, e.how); A.play(e.how === 'burn' ? 'boom' : 'shot'); } else A.play('boom'); }
      if (e.soak) { W.soak(e.id); if (at) float(at.x, at.foot, `Cover -${e.soak}`, 'small', '#d9c7b4'); A.play('block'); }
      if (f) { f.hp = e.hp; if (e.how === 'burn') { f.burn = Math.floor(f.burn / 2); if (f.burn < 3) f.burn = 0; } } if (at) float(at.x, (at.top + at.foot) / 2, e.n, e.n > 99 ? 'big' : '', e.how === 'burn' ? '#ff9a5c' : e.how === 'watch' ? '#fff3b0' : e.how === 'thorns' ? '#b7e06a' : e.weak ? '#c98fb8' : '#ffffff'); drawFoes(); await wait(260);
    }
    else if (e.e === 'die') { A.play('boom'); delete disp.foes[e.id]; drawFoes(); W.die(e.id); await wait(240); }
    else if (e.e === 'shield') { disp.shield = e.shield; W.setShield(e.shield); A.play('shield'); float(sq.x, sq.top, `+${e.n} shield`, 'small', '#8fe8dc'); await wait(280); }
    else if (e.e === 'heal') { disp.hp = e.hp; W.healFx(); A.play('heal'); float(sq.x, sq.top - 24, `+${e.n} health`, 'small', '#ff8a6e'); drawTop(); await wait(200); }
    else if (e.e === 'mark') { if (f) { if (e.what === 'Exposed') f.exposed = 2; if (e.what === 'Jammed') f.jam = 1; if (e.what === 'Burning') f.burn = e.n; if (e.what === 'Shocked' || e.what === 'Stunned') { f.shock = e.n; f.stun = e.what === 'Stunned'; W.zap(e.id, f.stun); A.play('zap'); } if (e.what === 'Doom') { f.doom = e.n; W.doomFx(e.id); A.play('alien'); } if (e.what === 'Doomed') { W.doomFx(e.id); A.play('boom'); } if (e.what === 'Corroded') f.cover = e.n; } if (at) float(at.x, at.top + 16, e.what, 'small', '#fff3b0'); drawFoes(); await wait(160); }
    else if (e.e === 'phase') { info('The Murmur moves.'); await wait(180); }
    else if (e.e === 'attack') { if (e.id) await W.foeAttack(e.id, e.n, e.how); disp.hp = e.hp; disp.shield = e.shield; W.setShield(e.shield); const k = W.squadScreen(NS.SUIT_KEYS[Math.floor(Math.random() * 4)]); if (e.n) { A.play('hurt'); float(k.x, k.top + 20, '-' + e.n, e.n > 20 ? 'big' : '', '#ff8a6e'); } else { A.play('block'); float(k.x, k.top + 20, 'Blocked', 'small', '#8fe8dc'); } drawTop(); await wait(210); }
    else if (e.e === 'cover') { if (f) f.cover = e.cover; A.play('block'); drawFoes(); W.foeAct(e.id); if (at) float(at.x, at.top, `+${e.n} cover`, 'small', '#d9c7b4'); await wait(260); }
    else if (e.e === 'mend') { if (f) f.hp = e.hp; W.mendFx(e.id); A.play('alien'); if (at) float(at.x, at.top + 10, `+${e.n}`, '', '#d4f552'); drawFoes(); await wait(220); }
    else if (e.e === 'act') { W.foeAct(e.id); A.play('alien'); if (at) float(at.x, at.top + 6, e.what, 'small', '#d4f552'); await wait(330); }
    else if (e.e === 'spawn') { W.foeAct(e.from); A.play('alien'); disp.foes[e.id] = e.enemy; W.addFoe(e.enemy, e.from); await wait(260); drawFoes(); }
    else if (e.e === 'scrap') { float(sq.x + 70, sq.top + 10, `+${e.n} scrap`, 'small', '#f0b43c'); A.play('buy'); drawTop(); await wait(90); }
    else if (e.e === 'lost') { float(innerWidth / 2, el('field').getBoundingClientRect().bottom - 60, `${e.name} burned up`, 'small', '#ff9a5c'); await wait(260); }
    else if (e.e === 'back') { float(at ? at.x : sq.x, at ? at.top : sq.top, 'Card returned', 'small', '#fff3b0'); await wait(120); }
    else if (e.e === 'snatch') { W.foeAct(e.id); A.play('alien'); if (at) { C.free(e.card, { x: at.x, y: (at.top + at.foot) / 2, w: 34 }); float(at.x, at.top + 6, 'Snatched!', 'small', '#ff8a6e'); } const h = handEls.get(e.card); if (h) { h.remove(); handEls.delete(e.card); } await wait(420); C.drop(e.card); }
    else if (e.e === 'meteor') { banner('Incoming'); await wait(300); A.play('boom'); await W.meteors(); A.play('boom'); }
    else if (e.e === 'saved') { disp.hp = e.hp; W.healFx(); A.play('win'); banner('Lifeline'); drawTop(); await wait(900); }
    else if (e.e === 'mirror') { A.play('shield'); await wait(120); }
    else if (e.e === 'lose') dead = true;
    else if (e.e === 'win') { A.mode = 'title'; A.play('win'); W.cheer(); banner(run.phase === 'won' ? 'Silence' : 'All clear'); await wait(1050); }
  }
  busy = false; disp = null; for (const id of play.used || []) C.drop(id);
  if (dead) { A.mode = 'title'; A.play('lose'); banner('Squad lost'); await wait(1000); return finish(); }
  if (run.phase === 'won') return finish(); if (run.phase === 'reward') { save(); return screens.reward(); }
  drawFrom = true; relayout(); if (run.battle.silenced) info(silencedText()); else if (infoKey || /Murmur moves/.test(el('info').textContent)) info(`Turn ${run.battle.turn}. Pick your next salvo.`); A.play('deal'); coach();
}
async function countUp(e) {
  const f = el('field').getBoundingClientRect(), n = e.ids.length, w = Math.min(cardW * 1.05, (innerWidth - 24) / Math.max(5, n) - 6), y = f.bottom - w * .85, x0 = innerWidth / 2 - (n - 1) * (w + 6) / 2; play.sc = e.sc; play.used = e.ids;
  e.ids.forEach((id, i) => { C.free(id, { x: x0 + i * (w + 6), y, w }); }); for (const id of e.ids) { const h = handEls.get(id); if (h) { h.remove(); handEls.delete(id); } }
  A.play('go'); const base = NS.patternMulti(run, e.sc.pattern); drawRead({ atk: 0, def: 0, multi: base, pattern: e.sc.pattern }); bump('x'); await wait(330); let k = 0;
  for (const s of e.sc.steps) {
    if (s.held) C.pop(s.held);
    const o = { atk: s.atk, def: s.def, multi: s.multi, pattern: e.sc.pattern };
    if (s.id) { C.pop(s.id); const v = C.get(s.id); if (v) { if (s.mute) float(v.free.x, y - w * .8, 'Silenced', 'small', '#cba8ff'); else if (s.k !== 'junk') float(v.free.x, y - w * .8, '+' + s.n, '', s.k === 'atk' ? '#ffb39e' : '#8fe8dc'); if (s.m) float(v.free.x, y - w * 1.25, `+${s.m} Multi`, 'small', '#f0b43c'); } A.play(s.mute ? 'no' : 'tick', k++); drawRead(o); bump(s.k === 'atk' ? 'a' : 'd'); if (s.m) bump('x'); await wait(150); }
    else { const M = s.mod ? NS.MODULES[s.mod] : s.gear ? NS.GEAR[s.gear] : s.held ? { name: 'Steady card in hand' } : s.say ? { name: s.say } : null, b = s.mod && document.querySelector(`.mod[data-m="${s.mod}"]`); if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 400); } A.play('multi', k++ % 9); drawRead({ ...o, note: M ? `<b>${M.name}</b>: ${s.times ? '×' + s.times : '+' + s.m} Multi` : '<b>Repeat pattern</b>: Multi halved' }); bump('x'); await wait(260); }
  }
  const s = e.sc; drawRead({ atk: s.atk, def: s.def, multi: s.multi, pattern: s.pattern, note: `<b>${s.damage}</b> damage, <b>${s.shield}</b> shield` }); A.play('multi', 9); for (const id of e.ids) C.pop(id); await wait(320);
  for (const id of e.ids) C.free(id, { y: y - 70, fade: true }); await wait(120);
}

/* ---------- first-battle hints ---------- */
const TIPS = ['Tap cards to build a salvo. Two cards with the same number make a Twin, which doubles everything.', 'Red Attack cards hurt the target. Teal Shield cards protect the squad. Multi boosts both. The tag above an enemy shows what it will do next.', 'Poor hand? Pick the cards you don’t want and Cycle them. Then hit Fire salvo.'];
function coach() { const c = el('coach'); if (!run || run.phase !== 'battle' || opts.taught >= 3) { c.hidden = true; return; } if (opts.taught === 0 && sel.length >= 2) opts.taught = 1; c.hidden = false; c.innerHTML = `<p>${TIPS[opts.taught]}</p><button>${opts.taught < 2 ? 'Next' : 'Got it'}</button>`; c.querySelector('button').onclick = () => { opts.taught++; save(); coach(); }; }

/* ---------- map ---------- */
const NODE = { fight: 'Battle', elite: 'Elite', shop: 'Shop', camp: 'Rest stop', event: 'Signal', boss: 'Boss', hazard: 'Hazard', workshop: 'Workshop', salvage: 'Salvage', lab: 'Splice lab', market: 'Black market', range: 'Range' };
const NOTE = { fight: 'Win scrap and a new card.', elite: 'A tougher fight that also pays a module.', shop: 'Spend scrap on cards, modules and drills.', camp: 'Heal, or train your squad.', event: 'Something unexpected.', boss: 'Beat it to reach the next sector.', hazard: 'A battle with a twist. Pays equipment.', workshop: 'Fit a modifier to a card.', salvage: 'Dig for loot. Stop before it caves in.', lab: 'Fuse two cards, or copy one.', market: 'Rare goods, paid for in health.', range: 'Three salvos at a target. Hit harder, win more.' };
const DOCK = {}; ['read', 'info', 'hand', 'bar'].forEach(i => DOCK[i] = el(i));
function dockFor(m) { const d = el('dock'); if (m === 'battle') d.replaceChildren(DOCK.read, DOCK.info, DOCK.hand, DOCK.bar); else { const x = document.createElement('div'); x.className = 'maphint'; x.innerHTML = `<div><h2>${NS.SECTORS[run.sector].name}</h2><p id="info">Choose where to land next. Sector ${run.sector + 1} of 3${run.map.length > 5 ? ', drag to look ahead' : ''}.</p></div>`; d.replaceChildren(x); } }
function showMap() { closeSheet(true); C.sync([]); el('game').hidden = false; el('coach').hidden = true; W.setBiome(run.sector); W.setMode('map'); W.clearFoes(); dockFor('map'); refresh(); A.mode = 'title'; W.mapData = run; relayout(); W.scroll = W.scrollTo = W.clampScroll(run.row + (W.portrait ? 1.5 : 2)); relayout(); const f = document.querySelector('.pad.open'); if (f && keys) f.focus(); }
function mapPads() {
  const fr = el('field').getBoundingClientRect(); W.showMap(run); const can = NS.reachable(run);
  el('tags').replaceChildren(...run.map.flatMap((row, y) => row.map((n, x) => { if (!n) return null; const s = W.padScreen(y, x), b = document.createElement('button'), open = y === run.row + 1 && can.includes(x), u = W.ppu(); b.className = 'pad' + (open ? ' open' : '') + (y <= run.row ? ' done' : ''); b.disabled = !open; b.dataset.lane = x;
    b.innerHTML = `<div style="height:${u * 1.35}px"></div><span>${n.type === 'boss' ? NS.ENEMIES[n.foes[0]].name : NODE[n.type]}</span>`; b.dataset.row = y; b.style.width = Math.min(116, u * 1.8) + 'px'; const say = () => { el('info').textContent = `${NODE[n.type]}: ${n.foes && n.type !== 'range' ? n.foes.map(k => NS.ENEMIES[k].name).join(', ') + '. ' : ''}${n.hazard ? NS.HAZARDS[n.hazard].name + ': ' + NS.HAZARDS[n.hazard].text : NOTE[n.type]}`; }; b.onpointerenter = say; b.onfocus = say; b.onclick = () => { if (!drag || !drag.moved) land(x); }; return b; })).filter(Boolean)); movePads();
}
function movePads() { const f = el('field').getBoundingClientRect(), u = W.ppu(); for (const b of el('tags').querySelectorAll('.pad')) { const s = W.padScreen(+b.dataset.row, +b.dataset.lane), y = s.y - f.top; b.style.left = s.x + 'px'; b.style.top = y - u * 1.05 + 'px'; b.style.display = s.x < -40 || s.x > f.width + 40 || y < -60 || y > f.height + 60 ? 'none' : ''; } }
W.onScroll = movePads;
let drag = null; // drag, or turn the wheel, to look along the map
el('field').addEventListener('pointerdown', e => { drag = run && run.phase === 'map' ? { x: e.clientX, y: e.clientY, s: W.scrollTo, moved: false } : null; });
addEventListener('pointermove', e => { if (!drag || !e.buttons && e.pointerType === 'mouse') return; const d = W.portrait ? e.clientY - drag.y : drag.x - e.clientX; if (Math.abs(d) > 8) drag.moved = true; if (drag.moved) W.scrollTo = W.clampScroll(drag.s + d / W.rowPx()); });
addEventListener('pointerup', () => { const d = drag; setTimeout(() => { if (drag === d) drag = null; }, 0); });
el('field').addEventListener('wheel', e => { if (run && run.phase === 'map') W.scrollTo = W.clampScroll(W.scrollTo - (W.portrait ? 1 : -1) * Math.sign(e.deltaY || e.deltaX) * .6); }, { passive: true });
function land(x) { if (busy) return; A.play('go'); NS.enterNode(run, x); save(); resume(true); }
function resume(fresh) { const p = run.phase; el('tags').replaceChildren(); if (p === 'battle') showBattle(fresh); else if (p === 'map') showMap(); else { el('game').hidden = false; W.setBiome(run.sector); W.setMode('title'); if (p !== 'battle') dockFor('map'); refresh(); relayout(); A.mode = 'title'; screens[p](); } }
function next() { NS.leaveNode(run); save(); if (run.phase === 'won') finish(); else showMap(); }

/* ---------- sheets ---------- */
let keys = false, backTo = null;
function sheet(name, html, cls = '') { const s = el('sheet'); sheetName = name; s.className = cls; s.innerHTML = html; s.hidden = false; C.clip(s.querySelector('.body')); W.dim(cls ? 0 : .35); el('coach').hidden = true; if (keys) { const b = s.querySelector('button:not(:disabled)'); if (b) b.focus(); } return s; }
function closeSheet(quiet) { W.dimTo = 0; el('sheet').hidden = true; el('sheet').innerHTML = ''; sheetName = null; backTo = null; C.clip(null); W.dim(0); if (!quiet && run && run.phase === 'battle') { C.sync([]); refresh(); coach(); } else if (!quiet) C.sync([]); }
const slots = root => C.sync([...root.querySelectorAll('[data-card]')].map(e => ({ key: 's' + e.dataset.card, card: JSON.parse(e.dataset.json), el: e })));
const slot = c => `<div class="slot" data-card="${c.id}" data-json='${JSON.stringify(c)}'></div>`;
const cardTile = (c, extra = '', attr = '') => `<button class="tile" ${attr}>${slot(c)}<b>${NS.cardName(c)}</b><span>${c.s ? NS.SUITS[c.s].nick + '. ' : ''}${NS.cardText(c)}</span>${extra}</button>`;
const modTile = (m, extra = '', attr = '') => `<button class="tile" data-pic="${m}" ${attr}><b>${NS.MODULES[m].name}</b><span>${NS.MODULES[m].text}</span>${extra}</button>`;
const RARE = ['', 'Rare. ', 'Prototype. '], gearTile = (g, extra = '', attr = '') => `<button class="tile" data-pic="${g}" ${attr}><b>${NS.GEAR[g].name}</b><span>${RARE[NS.GEAR[g].rare]}${NS.GEAR[g].slot === 'w' ? 'Weapon' : 'Kit'}. ${NS.GEAR[g].text}</span>${extra}</button>`;
const health = n => `<em class="hpc">${glyph('heart')}${n}</em>`;
function pics(root) { root.querySelectorAll('[data-pic]').forEach(t => { const c = modPic(t.dataset.pic); c.className = 'pic'; t.prepend(c); }); }
const price = n => `<em>${glyph('scrap')}${n}</em>`;
const full = () => run.modules.length >= NS.MAX_MODULES;
const wallet = () => `<div class="stat" style="color:var(--gold)">${glyph('scrap')}${run.scrap}</div>`;

/* a module goes in the rack, or if that is full you choose one to sell first */
function takeModule(m, done, cancel) { if (!full()) { NS.addModule(run, m); return done(); }
  const s = sheet('swap', `<div class="head"><h2>Your rack is full</h2><p>Sell a module to make room for ${NS.MODULES[m].name}.</p></div><div class="body"><div class="tiles wide">${run.modules.map(x => modTile(x, price('+' + NS.sellValue(x)), `data-x="${x}"`)).join('')}</div></div><div class="foot"><button class="btn alt" id="keep">Keep what you have</button></div>`); C.sync([]); pics(s);
  s.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { NS.sellModule(run, b.dataset.x); NS.addModule(run, m); drawTop(); done(); }); el('keep').onclick = cancel; }
/* choose cards from the deck */
function chooseCard(title, note, done, cancel, skip) { const s = sheet('choose', `<div class="head"><h2>${title}</h2><p id="ci">${note}</p></div><div class="body"><div class="deck">${deckHtml(skip)}</div></div><div class="foot"><button class="btn alt" id="no">Back</button><button class="btn main" id="yes" disabled>Choose a card</button></div>`); slots(s); let id = null;
  s.querySelectorAll('.deck button').forEach(b => b.onclick = () => { id = b.dataset.card; s.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); const c = NS.getCard(run, id); el('ci').innerHTML = skip ? 'You’ll get: ' + cardInfo(NS.spliced(skip, c)) : cardInfo(c); el('yes').disabled = false; el('yes').textContent = title; A.play('pick'); }); el('yes').onclick = () => done(NS.getCard(run, id)); el('no').onclick = cancel; }
const deckHtml = skip => run.deck.filter(c => c !== skip).sort((a, b) => NS.SUIT_KEYS.indexOf(a.s) - NS.SUIT_KEYS.indexOf(b.s) || a.r - b.r).map(c => `<button data-card="${c.id}" data-json='${JSON.stringify(c)}' aria-label="${NS.cardName(c)} ${c.r}. ${NS.cardText(c)}"></button>`).join('');

const screens = {
  title() {
    run && (run = /won|lost/.test(run.phase) ? null : run); el('game').hidden = true; C.sync([]); W.setBiome(0); W.setMode('title'); relayout(); A.mode = 'title';
    const s = sheet('title', `<h1 class="logo">Ninth<br> Salvo</h1><div class="title"><p>Four operatives. Three sectors. An alien signal called the Murmur. Build a deck, stack your Multi, and be louder.</p>
      ${opts.unlocked ? `<div class="threat"><span>Threat</span>${[0, 1, 2, 3, 4, 5, 6].slice(0, opts.unlocked + 1).map(i => `<button data-t="${i}" class="${i === opts.threat ? 'on' : ''}" aria-pressed="${i === opts.threat}">${i}</button>`).join('')}</div>` : ''}
      ${run ? '<button class="btn main" id="go">Continue run</button><div class="row"><button class="btn alt" id="new">New run</button><button class="btn alt" id="how">How to play</button></div>' : '<button class="btn main" id="new">Start a run</button><button class="btn alt" id="how">How to play</button>'}</div>`, 'clear');
    if (el('go')) el('go').onclick = () => { A.start(); A.play('go'); resume(); };
    let sure = !run; el('new').onclick = e => { A.start(); if (!sure) { sure = true; e.currentTarget.textContent = 'Erase old run?'; return; } A.play('go'); run = NS.newRun((Math.random() * 2 ** 31) | 0, opts.threat); save(); resume(); };
    el('how').onclick = () => { A.start(); screens.help(); }; s.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { opts.threat = +b.dataset.t; save(); screens.title(); });
  },
  draft() { const s = sheet('draft', `<div class="head"><h2>Pick a starting module</h2><p>Modules work all run long. This one will shape your deck.</p></div><div class="body"><div class="tiles wide">${run.offer.modules.map(m => modTile(m, '', `data-x="${m}"`)).join('')}</div><h3>Your squad</h3><div class="crew">${crew()}</div></div>`); C.sync([]); pics(s); crewPics(s);
    s.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { NS.addModule(run, b.dataset.x); A.play('buy'); next(); }); },
  reward() { const o = run.offer, need = () => (o.cards.length && !o.card) || (o.modules.length && !o.mod) || (o.gear.length && !o.worn); drawTop();
    const s = sheet('reward', `<div class="head"><h2>${o.tier == null ? 'Battle won' : ['Missed the mark', 'Fair shooting', 'Sharp shooting', 'Perfect score'][o.tier]}</h2><p>+${o.scrap} scrap${o.healed ? `, and the squad recovered ${o.healed} health` : ''}.</p>${wallet()}</div><div class="body">${o.modules.length ? `<h3>${o.mod ? 'Module sorted' : 'Take one module'}</h3><div class="tiles wide">${o.modules.map(m => modTile(m, '', `data-x="${m}" ${o.mod ? 'disabled' : ''}`)).join('')}</div>` : ''}${o.gear.length ? `<h3>${o.worn ? 'Equipment sorted' : 'Take one piece of equipment'}</h3><div class="tiles wide">${o.gear.map(g => gearTile(g, '', `data-g="${g}" ${o.worn ? 'disabled' : ''}`)).join('')}</div>` : ''}${o.cards.length ? `<h3>${o.card ? 'Card sorted' : 'Add one card to your deck'}</h3><div class="tiles">${o.cards.map((c, i) => cardTile(c, '', `data-c="${i}" ${o.card ? 'disabled' : ''}`)).join('')}</div>` : ''}</div><div class="foot"><button class="btn ${need() ? 'alt' : 'main'}" id="on">${!need() ? 'Continue' : o.cards.length && !o.card ? 'Skip card, +10 scrap' : 'Skip the rest'}</button></div>`);
    pics(s); slots(s); if (o.card) s.querySelectorAll('[data-c]').forEach(b => b.dataset.c === String(o.card.i) && b.classList.add('got')); if (o.mod) s.querySelectorAll('[data-x]').forEach(b => b.dataset.x === o.mod && b.classList.add('got'));
    if (o.worn) s.querySelectorAll('[data-g]').forEach(b => b.dataset.g === o.worn && b.classList.add('got'));
    const again = () => { save(); if (!need()) next(); else screens.reward(); };
    s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { o.worn = b.dataset.g; run.stash.push(o.worn); A.play('buy'); again(); });
    s.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const i = +b.dataset.c; run.deck.push(o.cards[i]); o.card = { i }; A.play('buy'); again(); });
    s.querySelectorAll('[data-x]').forEach(b => b.onclick = () => takeModule(b.dataset.x, () => { o.mod = b.dataset.x; A.play('buy'); again(); }, screens.reward)); el('on').onclick = () => { if (o.cards.length && !o.card) run.scrap += 10; A.play('go'); next(); }; },
  shop() { const o = run.offer, can = p => run.scrap >= p; drawTop(); const cp = NS.cullPrice(run), sold = x => x.sold ? 'disabled' : can(x.price) ? '' : 'disabled', tag = x => x.sold ? '<em>Sold</em>' : price(x.price);
    const s = sheet('shop', `<div class="head"><h2>Shop</h2><p>Everything here fell off the back of a freighter.</p>${wallet()}</div><div class="body"><h3>Cards</h3><div class="tiles">${o.cards.map((x, i) => cardTile(x.card, tag(x), `data-c="${i}" ${sold(x)}`)).join('')}</div><h3>Modules</h3><div class="tiles wide">${o.modules.map((x, i) => modTile(x.module, tag(x), `data-x="${i}" ${sold(x)}`)).join('')}</div>${o.gear.length ? `<h3>Equipment</h3><div class="tiles wide">${o.gear.map((x, i) => gearTile(x.gear, tag(x), `data-g="${i}" ${sold(x)}`)).join('')}</div>` : ''}<h3>Services</h3><div class="tiles">${o.drills.map((x, i) => `<button class="tile" data-d="${i}" ${sold(x)}><b>${NS.PATTERNS[x.drill].name} drill</b><span>${NS.PATTERNS[x.drill].name} gives +1 Multi for good (now ${NS.patternMulti(run, x.drill)}).</span>${tag(x)}</button>`).join('')}<button class="tile" id="heal" ${o.heal.sold || !can(o.heal.price) || run.hp >= run.maxHp ? 'disabled' : ''}><b>Medkit</b><span>Restore 20 health. You have ${run.hp} of ${run.maxHp}.</span>${tag(o.heal)}</button><button class="tile" id="cull" ${can(cp) && !o.culled ? '' : 'disabled'}><b>Scrap a card</b><span>Remove one card from your deck.</span>${o.culled ? '<em>Done</em>' : price(cp)}</button></div></div><div class="foot"><button class="btn main" id="on">Leave shop</button></div>`);
    pics(s); slots(s); const keep = s.querySelector('.body'), again = () => { const y = keep.scrollTop; A.play('buy'); save(); screens.shop(); el('sheet').querySelector('.body').scrollTop = y; };
    s.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const x = o.cards[b.dataset.c]; run.scrap -= x.price; x.sold = true; run.deck.push(x.card); again(); });
    s.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const x = o.modules[b.dataset.x]; takeModule(x.module, () => { run.scrap -= x.price; x.sold = true; again(); }, screens.shop); });
    s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const x = o.gear[b.dataset.g]; run.scrap -= x.price; x.sold = true; run.stash.push(x.gear); again(); });
    s.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const x = o.drills[b.dataset.d]; run.scrap -= x.price; x.sold = true; NS.drill(run, x.drill); again(); });
    el('heal').onclick = () => { run.scrap -= o.heal.price; o.heal.sold = true; NS.heal(run, 20); again(); };
    el('cull').onclick = () => chooseCard('Scrap a card', 'A thinner deck finds its patterns sooner.', c => { run.scrap -= cp; run.culls++; o.culled = true; run.deck = run.deck.filter(x => x !== c); again(); }, screens.shop); el('on').onclick = () => { A.play('go'); next(); }; },
  camp() { const h = Math.round(run.maxHp * .35), s = sheet('camp', `<div class="head"><h2>Rest stop</h2><p>One night. Choose one.</p></div><div class="body"><div class="story"><button class="tile" id="rest"><b>Sleep</b><span>Restore ${Math.min(h, run.maxHp - run.hp)} health. You have ${run.hp} of ${run.maxHp}.</span></button><button class="tile" id="train"><b>Train</b><span>Raise one card’s number by 2, up to 9.</span></button><button class="tile" id="strip"><b>Lighten the load</b><span>Remove one card from your deck.</span></button></div></div>`); C.sync([]);
    s.querySelector('.story').prepend(pic(NS.vox.prop('tent'), 60, 60, { zoom: 2, y: .5 }));
    el('rest').onclick = () => { NS.heal(run, h); A.play('heal'); next(); }; el('train').onclick = () => chooseCard('Train this card', 'Its number goes up by 2, to 9 at most.', c => { c.r = Math.max(c.r, Math.min(9, c.r + 2)); A.play('buy'); next(); }, screens.camp); el('strip').onclick = () => chooseCard('Remove this card', 'It leaves your deck for good.', c => { run.deck = run.deck.filter(x => x !== c); A.play('buy'); next(); }, screens.camp); },
  event() { const E = NS.EVENTS[run.offer.event], done = run.offer.out, s = sheet('event', `<div class="head"><h2>${E.title}</h2></div><div class="body"><div class="story"><p>${done ? done.join('<br>') : E.text}</p>${done ? '' : E.options.map((o, i) => `<button class="tile" data-o="${i}" ${o.need && run.scrap < o.need ? 'disabled' : ''}><b>${o.label}</b><span>${o.note}</span></button>`).join('')}</div></div>${done ? '<div class="foot"><button class="btn main" id="on">Move on</button></div>' : ''}`); C.sync([]);
    s.querySelector('.story').prepend(pic(NS.vox.prop('beacon'), 60, 60, { zoom: 2.4, y: 1 })); s.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { run.offer.out = NS.eventChoice(run, +b.dataset.o); A.play('buy'); save(); drawTop(); screens.event(); }); if (done) el('on').onclick = () => { A.play('go'); next(); }; },
  workshop() { const o = run.offer, p = NS.workshopPrice(o); drawTop();
    const s = sheet('workshop', `<div class="head"><h2>Workshop</h2><p>${o.used ? 'Another one? The bench isn’t free twice.' : 'Pick a modifier, then the card to fit it to. The first is free.'}</p>${wallet()}</div><div class="body"><div class="story"><div class="tiles one">${o.mods.map(m => `<button class="tile" data-m="${m}" ${run.scrap < p ? 'disabled' : ''}><b><i class="dot" style="background:${NS.MODS[m].col}"></i>${NS.MODS[m].name}</b><span>${NS.MODS[m].text}</span>${p ? price(p) : ''}</button>`).join('')}</div></div></div><div class="foot"><button class="btn ${o.used ? 'main' : 'alt'}" id="on">Leave</button></div>`); C.sync([]);
    s.querySelector('.story').prepend(pic(NS.vox.prop('bench'), 60, 60, { zoom: 2.2, y: .8 })); s.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const m = b.dataset.m; chooseCard(`Fit ${NS.MODS[m].name}`, `${NS.MODS[m].text} It replaces any modifier already there.`, c => { NS.fitMod(run, m, c.id); A.play('buy'); save(); screens.workshop(); }, screens.workshop); }); el('on').onclick = () => { A.play('go'); next(); }; },
  salvage() { const o = run.offer, risk = Math.round(NS.salvageRisk(o) * 100); drawTop();
    const found = h => h.scrap ? `<div class="tile"><b>${h.scrap} scrap</b></div>` : h.card ? cardTile(h.card).replace('<button', '<div').replace('</button>', '</div>') : h.gear ? gearTile(h.gear).replace('<button', '<div').replace('</button>', '</div>') : modTile(h.module).replace('<button', '<div').replace('</button>', '</div>');
    const s = sheet('salvage', `<div class="head"><h2>${o.over ? 'It caves in' : 'Salvage site'}</h2><p>${o.over ? `Everything you dug up is buried again, and you lose ${o.hurt} health.` : o.pulls ? (full() && o.haul.some(h => h.module) ? 'Your module rack is full, so the module will be sold for scrap.' : 'Take what you have, or dig deeper. A cave-in buries the lot.') : 'A freighter, folded in half. The first dig is safe.'}</p></div><div class="body">${o.haul.length ? `<h3>Your haul</h3><div class="tiles">${o.haul.map(found).join('')}</div>` : '<div class="story"></div>'}</div><div class="foot">${o.over ? '<button class="btn main" id="on">Climb out</button>' : `${o.pulls ? '<button class="btn main" id="on">Take the haul</button>' : ''}<button class="btn ${o.pulls ? 'alt' : 'main'}" id="dig">Dig${risk ? ` <small>${risk}% cave-in</small>` : ''}</button>`}</div>`); pics(s); slots(s);
    const st = s.querySelector('.story'); if (st) st.prepend(pic(NS.vox.prop(o.over ? 'rock' : 'wreck'), 60, 60, { zoom: 2.2, y: .5 })); if (el('dig')) el('dig').onclick = () => { NS.salvagePull(run); A.play(o.over ? 'boom' : 'buy'); save(); screens.salvage(); }; if (el('on')) el('on').onclick = () => { NS.salvageLeave(run); A.play('go'); next(); }; },
  lab() { const s = sheet('lab', `<div class="head"><h2>Splice lab</h2><p>The tanks still work. Mostly. Choose one.</p></div><div class="body"><div class="story"><button class="tile" id="l-fuse"><b>Splice two cards</b><span>Keep the first and feed it the second. It gains half the second card’s number, up to 12, and any trait or modifier it lacks.</span></button><button class="tile" id="l-copy"><b>Clone a card</b><span>Add an exact copy to your deck. Lose 10 health.</span></button><button class="tile" id="on"><b>Touch nothing</b><span>Restore 10 health on the way out.</span></button></div></div>`); C.sync([]);
    s.querySelector('.story').prepend(pic(NS.vox.prop('tubes'), 60, 60, { zoom: 2.2, y: .8 })); el('on').onclick = () => { NS.heal(run, 10); A.play('heal'); next(); };
    el('l-copy').onclick = () => chooseCard('Clone this card', 'You lose 10 health and gain an exact copy.', c => { NS.cloneCard(run, c.id); A.play('buy'); next(); }, screens.lab);
    el('l-fuse').onclick = () => chooseCard('Keep this card', 'First, the card that stays. It keeps its operative and kind.', a => chooseCard('Feed it this card', `Now the card to use up. It feeds your ${NS.cardName(a)} ${a.r}.`, b => { NS.splice(run, a.id, b.id); A.play('win'); next(); }, screens.lab, a), screens.lab); },
  market() { const o = run.offer, can = x => !x.sold && run.hp > x.hp; drawTop();
    const t = (x, i) => { const a = `data-i="${i}" ${can(x) ? '' : 'disabled'}`, e = x.sold ? '<em>Yours</em>' : health(x.hp); return x.gear ? gearTile(x.gear, e, a) : x.module ? modTile(x.module, e, a) : cardTile(x.card, e, a); };
    const s = sheet('market', `<div class="head"><h2>Black market</h2><p>No scrap here. The trader takes health, and doesn’t say why.</p><div class="stat" style="color:#ff8a6e">${glyph('heart')}${run.hp}/${run.maxHp}</div></div><div class="body"><div class="tiles wide">${o.goods.map((x, i) => x.card ? '' : t(x, i)).join('')}</div><h3>One card</h3><div class="tiles">${o.goods.map((x, i) => x.card ? t(x, i) : '').join('')}</div></div><div class="foot"><button class="btn main" id="on">Walk away</button></div>`); pics(s); slots(s);
    s.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = o.goods[b.dataset.i], pay = () => { NS.modHp(run, x.hp); x.sold = true; A.play('hurt'); save(); screens.market(); }; if (x.module) takeModule(x.module, pay, screens.market); else { NS.give(run, x); pay(); } }); el('on').onclick = () => { A.play('go'); next(); }; },
  squad() { const lock = run.phase === 'battle'; let pick = null; const s = over('squad', ''), draw = () => {
      s.innerHTML = `<div class="head"><h2>Your squad</h2><p id="ci">${lock ? 'You can change equipment between battles.' : pick ? `Choose who gets the ${NS.GEAR[pick].name}.` : run.stash.length ? 'Tap something in your stash, then tap who should wear it.' : 'Each operative has one weapon and one kit slot. Tap a piece to take it off.'}</p></div><div class="body"><h3>Stash</h3>${run.stash.length ? `<div class="tiles wide row">${run.stash.map(g => gearTile(g, '', `data-g="${g}" ${lock ? 'disabled' : ''}`)).join('')}</div>` : '<p>Empty. Hazard battles, bosses, shops and black markets have equipment.</p>'}<h3>Wearing</h3><div class="kit">${NS.SUIT_KEYS.map(k => `<div data-crew="${k}"><div class="who"><b style="color:${TINT[k]}">${glyph(k)} ${NS.SUITS[k].nick}</b><p>${run.deck.filter(c => c.s === k).length} cards</p></div>${['w', 'k'].map(sl => { const g = run.gear[k][sl], hot = pick && NS.GEAR[pick].slot === sl; return `<button class="tile wear ${hot ? 'hot' : ''}" data-k="${k}" data-sl="${sl}" ${g ? `data-pic="${g}"` : ''} ${lock || (pick && !hot) || (!pick && !g) ? 'disabled' : ''}><b>${g ? NS.GEAR[g].name : sl === 'w' ? 'No weapon' : 'No kit'}</b><span>${g ? NS.GEAR[g].text : ''}</span></button>`; }).join('')}</div>`).join('')}</div></div>${CLOSE}`;
      pics(s); s.querySelectorAll('[data-crew]').forEach(d => d.prepend(W.art(NS.vox.operative(d.dataset.crew), 38, 44, { zoom: 2.5, y: 1.1, angle: .55, tilt: .2 }))); if (el('close')) el('close').onclick = shut;
      if (pick) { const b = s.querySelector(`[data-g="${pick}"]`); if (b) b.classList.add('got'); } if (lock) s.querySelectorAll('.wear[data-pic]').forEach(b => b.classList.add('keep'));
      s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { pick = pick === b.dataset.g ? null : b.dataset.g; A.play('pick'); draw(); });
      s.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (pick) { NS.equip(run, b.dataset.k, pick); pick = null; A.play('shield'); } else { NS.unequip(run, b.dataset.k, b.dataset.sl); A.play('unpick'); } save(); drawTop(); draw(); });
    }; draw(); C.sync([]); },
  deck() { const s = over('deck', `<div class="head"><h2>Your deck</h2><p id="ci">${run.deck.length} cards${run.battle ? `, ${run.battle.draw.length} still to draw` : ''}. Tap one to read it.</p></div><div class="body"><div class="deck">${deckHtml()}</div></div>${CLOSE}`); slots(s); s.querySelectorAll('.deck button').forEach(b => b.onclick = b.onfocus = () => { el('ci').innerHTML = cardInfo(NS.getCard(run, b.dataset.card)); }); },
  patterns() { over('patterns', `<div class="head"><h2>Patterns</h2><p>The best match in your salvo sets the Multi. Every card you play still counts.</p></div><div class="body"><div class="pats">${Object.entries(NS.PATTERNS).reverse().map(([k, p]) => `<div><span class="num x">×${run ? NS.patternMulti(run, k) : p.multi}</span><span><b>${p.name}</b><p>${p.how}</p></span><span class="eg">${p.eg.map(n => `<i class="${p.same ? 'same' : ''}">${n}</i>`).join('')}</span></div>`).join('')}</div></div>${CLOSE}`); C.sync([]); },
  help() { const s = over('help', `<div class="head"><h2>How to play</h2></div><div class="body"><p>Each turn you fire one salvo of up to 5 cards. Attack numbers add up, shield numbers add up, and the pattern you made multiplies both.</p><ul><li>Two cards with the same number make a Twin (×2). Five in a row make a Relay (×5). Five from one operative make an Overdrive (×6).</li><li>Tap an enemy to target it. Damage left over after a kill carries on to the next enemy.</li><li>The tag above an enemy shows its next move. Shield soaks up attacks, then fades at the start of your next turn.</li><li>Cards you don’t play stay in your hand. Cycle swaps the cards you pick for new ones.</li><li>Win battles for new cards. Modules, drills and shops make your patterns hit harder.</li><li>Each operative wears one weapon and one kit. Open the squad screen between battles to equip what you find.</li></ul><h3>Your squad</h3><div class="crew">${crew()}</div><h3>Card traits</h3><div class="pats">${Object.values(NS.TRAITS).map(t => `<div style="grid-template-columns:110px minmax(0,1fr)"><b>${t.name}</b><p>${t.text}</p></div>`).join('')}</div><h3>Card modifiers</h3><div class="pats">${Object.values(NS.MODS).map(t => `<div style="grid-template-columns:110px minmax(0,1fr)"><b style="color:${t.col}">${t.name}</b><p>${t.text}</p></div>`).join('')}</div><h3>Places</h3><div class="pats">${Object.keys(NODE).map(k => `<div style="grid-template-columns:110px minmax(0,1fr)"><b>${NODE[k]}</b><p>${NOTE[k]}</p></div>`).join('')}</div><h3>Keyboard</h3><p><kbd>1</kbd> to <kbd>9</kbd> pick cards. <kbd>←</kbd> <kbd>→</kbd> move along your hand and <kbd>Space</kbd> picks. <kbd>↑</kbd> <kbd>↓</kbd> change target. <kbd>Enter</kbd> fires, <kbd>C</kbd> cycles, <kbd>S</kbd> sorts. <kbd>D</kbd> deck, <kbd>Q</kbd> squad, <kbd>P</kbd> patterns, <kbd>M</kbd> sound, <kbd>Esc</kbd> menu.</p></div>${CLOSE}`); C.sync([]); crewPics(s); },
  menu() { over('menu', `<div class="head"><h2>Paused</h2><p>Your run saves by itself in this browser.</p></div><div class="body"><div class="story"><button class="tile" id="m-help"><b>How to play</b></button><button class="tile" id="m-fast"><b>Battle speed: ${opts.fast ? 'fast' : 'normal'}</b></button><button class="tile" id="m-snd"><b>Sound: ${opts.sound ? 'on' : 'off'}</b></button><button class="tile" id="m-title"><b>Back to title</b></button></div></div>${CLOSE}`); C.sync([]);
    el('m-help').onclick = () => screens.help(); el('m-fast').onclick = () => { opts.fast = !opts.fast; speed(); save(); screens.menu(); }; el('m-snd').onclick = () => { sound(); screens.menu(); }; el('m-title').onclick = () => { closeSheet(true); W.clearFoes(); screens.title(); }; },
};
const TINT = { breach: '#ff8a6e', scope: '#ffc94d', forge: '#6fe0d2', echo: '#cba8ff' };
const CLOSE = '<div class="foot"><button class="btn main" id="close">Close</button></div>';
const crew = () => NS.SUIT_KEYS.map(s => `<div data-crew="${s}"><span><b style="color:${{ breach: '#ff8a6e', scope: '#ffc94d', forge: '#6fe0d2', echo: '#cba8ff' }[s]}">${glyph(s)} ${NS.SUITS[s].name}</b><p>${NS.SUITS[s].role}. ${NS.SUITS[s].bio}</p></span></div>`).join('');
const crewPics = s => s.querySelectorAll('[data-crew]').forEach(d => d.prepend(W.art(NS.vox.operative(d.dataset.crew), 38, 44, { zoom: 2.5, y: 1.1, angle: .55, tilt: .2 })));
/* a sheet you can close to get back to where you were */
function over(name, html) { if (!backTo) backTo = sheetName && !['deck', 'patterns', 'help', 'menu', 'squad'].includes(sheetName) ? (screens[sheetName] ? sheetName : run.phase) : 'game'; const b = backTo, s = sheet(name, html); backTo = b; if (el('close')) el('close').onclick = shut; return s; }
function shut() { const b = backTo; A.play('unpick'); if (!b || b === 'game') { closeSheet(); if (!run) screens.title(); } else { closeSheet(true); screens[b](); } }
const isOver = () => ['deck', 'patterns', 'help', 'menu', 'squad'].includes(sheetName);

function finish() {
  const won = run.phase === 'won', S = run.stats; opts.best = Math.max(opts.best, S.best); let note = ''; if (won) { opts.wins++; if (opts.unlocked < 6 && run.threat >= opts.unlocked) { opts.unlocked++; note = ` Threat ${opts.unlocked} unlocked.`; } } save(); el('tags').replaceChildren(); el('state').replaceChildren(); W.setMode('title');
  sheet('end', `<div class="head"><h2>${won ? 'The Murmur is silent' : 'Signal lost'}</h2><p>${won ? 'You brought all four of them home.' + note : `The squad fell in ${NS.SECTORS[run.sector].name}.`}</p></div><div class="body"><div class="stats"><div><b>${S.best}</b>Biggest salvo (${NS.PATTERNS[S.bestPattern].name})</div><div><b>${run.won}</b>Battles won</div><div><b>${S.kills}</b>Enemies destroyed</div><div><b>${S.salvos}</b>Salvos fired</div></div><h3>Your modules</h3><div class="tiles wide">${run.modules.map(m => modTile(m, '', 'disabled')).join('')}</div></div><div class="foot"><button class="btn alt" id="home">Title screen</button><button class="btn main" id="again">New run</button></div>`); C.sync([]); pics(el('sheet'));
  el('sheet').querySelectorAll('.tile').forEach(t => t.classList.add('got')); el('home').onclick = () => { run = null; screens.title(); }; el('again').onclick = () => { run = NS.newRun((Math.random() * 2 ** 31) | 0, opts.threat); save(); resume(); };
}

/* ---------- controls ---------- */
function speed() { W.speed = opts.fast ? 1.8 : 1; }
function sound() { opts.sound = !opts.sound; A.start(); A.set(opts.sound); save(); if (run) drawTop(); }
el('b-fire').onclick = fire; el('b-cycle').onclick = cycle; el('b-sort').onclick = () => { if (busy) return; sortBy = sortBy === 'number' ? 'suit' : 'number'; A.play('deal'); refresh(); };
const openOver = n => { if (busy) return; if (sheetName === n) return shut(); if (sheetName === 'swap' || sheetName === 'choose' || sheetName === 'end') return; if (!run && n !== 'help' && n !== 'patterns') return; screens[n](); };
el('b-deck').onclick = () => openOver('deck'); el('b-squad').onclick = () => openOver('squad'); el('b-pat').onclick = () => openOver('patterns'); el('b-snd').onclick = sound; el('b-menu').onclick = () => openOver('menu');
addEventListener('pointerdown', () => { keys = false; }, { capture: true });
addEventListener('click', () => A.start(), { capture: true }); // phones only allow sound after a finished tap
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; keys = true; A.start(); const k = e.key, l = k.toLowerCase(), f = document.activeElement, stop = () => e.preventDefault();
  if (k === 'Escape') { stop(); if (isOver()) shut(); else openOver('menu'); return; }
  if (l === 'm') return sound(); if (l === 'd') return openOver('deck'); if (l === 'q') return openOver('squad'); if (l === 'p') return openOver('patterns');
  if (!sheetName && run && run.phase === 'battle') {
    const cs = [...handEls.values()].sort((a, b) => a.style.zIndex - b.style.zIndex);
    if (k >= '1' && k <= '9') { const c = cs[k - 1]; if (c) { c.focus({ preventScroll: true }); toggle(c.dataset.id); } }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { stop(); const i = cs.indexOf(f), n = i < 0 ? (k === 'ArrowRight' ? 0 : cs.length - 1) : (i + (k === 'ArrowRight' ? 1 : -1) + cs.length) % cs.length; if (cs[n]) cs[n].focus(); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { stop(); const a = NS.alive(run.battle), i = a.findIndex(x => x.id === run.battle.target); if (a.length) aimAt(a[(i + (k === 'ArrowUp' ? 1 : a.length - 1)) % a.length].id); }
    else if (k === 'Enter' && !(f && f.matches && f.matches('nav button, .mod, #b-cycle, #b-sort, #coach button, #info button'))) { stop(); fire(); } else if (l === 'c') cycle(); else if (l === 's') el('b-sort').click();
    return;
  }
  if (/^Arrow/.test(k)) { const scope = sheetName ? el('sheet') : el('tags'), bs = [...scope.querySelectorAll('button:not(:disabled)')]; if (!bs.length) return; stop(); const i = bs.indexOf(f), d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1; const b = bs[i < 0 ? 0 : (i + d + bs.length) % bs.length]; b.focus(); b.scrollIntoView({ block: 'nearest' }); }
});
addEventListener('resize', () => { clearTimeout(relayout.t); relayout.t = setTimeout(() => { if (run || sheetName) relayout(); }, 60); });
document.addEventListener('visibilitychange', () => A.hush(document.hidden));
const calm = () => { W.quiet = C.quiet = reduce.matches; }; reduce.addEventListener('change', calm); calm();

/* ---------- loop and start ---------- */
let last = 0;
function tick(dt) { W.step(dt); C.step(dt * (opts.fast ? 1.5 : 1)); }
function frame(now) { if (!NS.hold) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; tick(dt); W.render(); C.render(); } requestAnimationFrame(frame); }
NS.debug = { get run() { return run; }, set run(r) { run = r; }, get sel() { return sel; }, get busy() { return busy; }, opts, resume: () => resume(true), relayout, tick, screens, finish, draw() { W.render(); C.render(); } }; // used by the play-test scripts
async function start(data) {
  try {
    load(data); A.on = opts.sound; W.init(el('world')); C.init(el('cards')); speed();
    const fonts = document.fonts ? Promise.all(['40px "Jersey 15"', '600 16px "Chakra Petch"'].map(f => document.fonts.load(f))) : null;
    let late = true; await Promise.race([fonts && fonts.then(() => { late = false; }).catch(() => {}), new Promise(r => setTimeout(r, 2500))]); if (late && fonts) fonts.then(() => { C.repaint(); relayout(); }).catch(() => {});
    screens.title(); requestAnimationFrame(frame); el('boot').style.opacity = 0; setTimeout(() => el('boot').remove(), 450);
  } catch (e) { console.error(e); el('bootmsg').textContent = 'This game needs WebGL, and your browser didn’t start it. Try a recent version of Chrome, Safari, Edge or Firefox.'; }
}
if (!window.THREE) el('bootmsg').textContent = 'The 3D library didn’t load. Check your connection and refresh.';
else { const h = window.claude && window.claude.hot; try { h && h.snapshot && h.snapshot(state); } catch (e) { /* fine without it */ } if (h && h.ready) h.ready(start); else start(h && h.data); }
})();
