/* Ninth Salvo: rules engine. No drawing here, so tools/sim.js can run it in Node.
   A run is plain JSON (safe to save at any time). Functions that change a battle
   return a list of events, which main.js plays back as animation. */
(function (root) {
'use strict';
if (typeof require === 'function' && typeof module !== 'undefined') require('./content.js');
const NS = root.NS = root.NS || {}, DATA = NS.DATA;

/* ---------- data ---------- */
const SUITS = {
  breach: { name: 'Tamsin Okoro', nick: 'Tamsin', role: 'Breacher', col: '#e8492f', bio: 'Kicks doors. Then kicks whatever was behind them.' },
  scope:  { name: 'Idris Vale', nick: 'Idris', role: 'Marksman', col: '#c98a00', bio: 'Has never missed. Has never let anyone forget it.' },
  forge:  { name: 'Wren Halloran', nick: 'Wren', role: 'Engineer', col: '#0f8f86', bio: 'Built the ship’s shields out of the old ship’s kitchen.' },
  echo:   { name: 'Pax Moreau', nick: 'Pax', role: 'Listener', col: '#8a5bd0', bio: 'Hears the Murmur think. Answers back.' },
};
const SUIT_KEYS = Object.keys(SUITS);

const PATTERNS = {
  scatter:  { name: 'Scatter', multi: 1, how: 'No pattern at all.', eg: [2, 5, 7] },
  twin:     { name: 'Twin', multi: 2, how: 'Two cards with the same number.', eg: [4, 4] },
  dtwin:    { name: 'Double Twin', multi: 3, how: 'Two different pairs.', eg: [3, 3, 6, 6] },
  trio:     { name: 'Trio', multi: 4, how: 'Three cards with the same number.', eg: [5, 5, 5] },
  relay:    { name: 'Relay', multi: 5, how: 'Five numbers in a row.', eg: [2, 3, 4, 5, 6] },
  overdrive:{ name: 'Overdrive', multi: 6, how: 'Five cards from one operative.', eg: [2, 3, 5, 6, 7], same: true },
  crossfire:{ name: 'Crossfire', multi: 6, how: 'A Trio and a Twin.', eg: [4, 4, 4, 7, 7] },
  quad:     { name: 'Quad Lock', multi: 8, how: 'Four cards with the same number.', eg: [6, 6, 6, 6] },
  ninth:    { name: 'Ninth Salvo', multi: 12, how: 'A Relay from one operative.', eg: [3, 4, 5, 6, 7], same: true },
  unison:   { name: 'Unison', multi: 14, how: 'Five cards with the same number.', eg: [7, 7, 7, 7, 7] },
};

const TRAITS = {
  blast:   { name: 'Blast', suits: ['breach', 'forge'], kind: 'atk', text: 'Also hits every other enemy.' },
  rend:    { name: 'Rend', suits: ['breach'], kind: 'atk', text: 'Exposes the target for 2 turns. Exposed enemies take half as much again.' },
  pierce:  { name: 'Pierce', suits: ['scope'], kind: 'atk', text: 'This card’s damage ignores cover.' },
  focus:   { name: 'Focus', suits: ['scope', 'echo'], kind: 'any', text: '+2 Multi.' },
  watch:   { name: 'Overwatch', suits: ['scope', 'breach'], kind: 'def', text: 'Shoots each enemy that attacks this turn for 4 times this card’s number.' },
  burn:    { name: 'Burn', suits: ['forge', 'breach'], kind: 'atk', text: 'Sets the target alight for 3 times this card’s number. Fire halves each turn.' },
  plated:  { name: 'Plated', suits: ['forge'], kind: 'def', text: 'Counts double.' },
  repeat:  { name: 'Repeat', suits: ['echo', 'scope'], kind: 'atk', text: 'Counts double.' },
  repair:  { name: 'Repair', suits: ['forge', 'echo'], kind: 'def', text: 'Restores 4 health.' },
  jam:     { name: 'Jam', suits: ['echo'], kind: 'any', text: 'Halves the target’s attack this turn.' },
  uplink:  { name: 'Uplink', suits: ['echo', 'scope'], kind: 'def', text: 'Next turn, draw 1 extra card and get 1 extra cycle.' },
  liaison: { name: 'Liaison', suits: ['breach', 'scope', 'forge', 'echo'], kind: 'any', text: 'Counts as every operative when making patterns.' },
};

/* Modules: passive upgrades. Hooks: card(c,x) per scored card, salvo(x) adds, times(x) multiplies last. */
const MODULES = {
  coupler:  { name: 'Twin Coupler', rare: 0, shape: 'coil', col: '#e8492f', text: 'Twin and Double Twin get +3 Multi.', salvo: x => /^d?twin$/.test(x.pattern) ? 3 : 0 },
  antenna:  { name: 'Relay Antenna', rare: 0, shape: 'dish', col: '#0f8f86', text: 'Relay and Ninth Salvo get +5 Multi.', salvo: x => /relay|ninth/.test(x.pattern) ? 5 : 0 },
  solo:     { name: 'Solo Protocol', rare: 0, shape: 'chip', col: '#c98a00', text: 'Overdrive and Ninth Salvo get +5 Multi.', salvo: x => /overdrive|ninth/.test(x.pattern) ? 5 : 0 },
  tripod:   { name: 'Tripod Mount', rare: 0, shape: 'lens', col: '#8a5bd0', text: 'Trio, Crossfire and Quad Lock get +4 Multi.', salvo: x => /trio|crossfire|quad/.test(x.pattern) ? 4 : 0 },
  breachkit:{ name: 'Door Charge', rare: 0, shape: 'cell', col: '#e8492f', text: 'Tamsin’s cards count for 3 more.', card: (c, x) => c.s === 'breach' ? { n: 3 } : 0 },
  scopekit: { name: 'Long Glass', rare: 1, shape: 'lens', col: '#c98a00', text: 'Each of Idris’s cards adds +1 Multi.', card: (c, x) => c.s === 'scope' ? { m: 1 } : 0 },
  forgekit: { name: 'Galley Plating', rare: 0, shape: 'plate', col: '#0f8f86', text: 'Wren’s cards count for 3 more.', card: (c, x) => c.s === 'forge' ? { n: 3 } : 0 },
  echokit:  { name: 'Choir Mic', rare: 0, shape: 'dish', col: '#8a5bd0', text: 'Each of Pax’s cards you play restores 1 health.', card: (c, x) => c.s === 'echo' ? { h: 1 } : 0 },
  cold:     { name: 'Cold Reactor', rare: 1, shape: 'core', col: '#6fc7d8', text: 'Your first salvo in each battle gets double Multi.', times: x => x.b.turn === 1 ? 2 : 1 },
  spite:    { name: 'Spite Engine', rare: 1, shape: 'core', col: '#e8492f', text: '+1 Multi for every 10 health you are missing.', salvo: x => Math.floor((x.run.maxHp - x.run.hp) / 10) },
  magnet:   { name: 'Scrap Magnet', rare: 0, shape: 'magnet', col: '#e8492f', text: 'Battles pay half as much scrap again.' },
  chamber:  { name: 'Spare Chamber', rare: 0, shape: 'cell', col: '#c98a00', text: '+1 cycle every turn.' },
  net:      { name: 'Wider Net', rare: 1, shape: 'dish', col: '#efe3c8', text: 'Hold 1 more card.' },
  damper:   { name: 'Shock Dampers', rare: 0, shape: 'coil', col: '#0f8f86', text: 'Every enemy attack hits for 3 less.' },
  ballast:  { name: 'Ballast Tank', rare: 0, shape: 'cell', col: '#0f8f86', text: 'Start each battle with 30 shield.' },
  odd:      { name: 'Odd Socket', rare: 0, shape: 'chip', col: '#e8492f', text: 'Odd numbers count for 3 more.', card: (c, x) => c.r % 2 ? { n: 3 } : 0 },
  even:     { name: 'Even Keel', rare: 0, shape: 'chip', col: '#0f8f86', text: 'Even numbers count for 3 more.', card: (c, x) => c.r % 2 ? 0 : { n: 3 } },
  small:    { name: 'Small Arms', rare: 1, shape: 'blade', col: '#c98a00', text: 'Salvos of 3 cards or fewer get +6 Multi.', salvo: x => x.cards.length <= 3 ? 6 : 0 },
  kindling: { name: 'Kindling', rare: 1, shape: 'core', col: '#f08a3c', text: 'Burn starts twice as strong.' },
  tally:    { name: 'Tally Counter', rare: 1, shape: 'chip', col: '#efe3c8', text: 'Every kill gives +2 Multi until the battle ends.', salvo: x => x.b.kills * 2 },
  glass:    { name: 'Glass Barrel', rare: 1, shape: 'blade', col: '#6fc7d8', text: 'Your attack gets half as much again. Your shield is a quarter weaker.' },
  eater:    { name: 'Static Eater', rare: 0, shape: 'magnet', col: '#8a5bd0', text: 'Static cards give +4 Multi each when played.', card: (c, x) => c.k === 'junk' ? { m: 4 } : 0 },
  memory:   { name: 'Long Memory', rare: 1, shape: 'plate', col: '#c98a00', text: '+1 Multi for every 2 battles won this run.', salvo: x => Math.floor(x.run.won / 2) },
  roster:   { name: 'Full Roster', rare: 0, shape: 'plate', col: '#e8492f', text: 'All four operatives in one salvo: +4 Multi.', salvo: x => new Set(x.cards.filter(c => c.s).map(c => c.s)).size === 4 ? 4 : 0 },
  mirror:   { name: 'Mirror Plate', rare: 1, shape: 'plate', col: '#6fc7d8', text: 'Shield left after the enemy turn is fired back at the weakest enemy.' },
  night:    { name: 'Steady Hands', rare: 0, shape: 'lens', col: '#0f8f86', text: 'Each cycle you have left gives +2 Multi.', salvo: x => x.b.cycles * 2 },
  heavy:    { name: 'Heavy Rounds', rare: 1, shape: 'blade', col: '#e8492f', text: 'Cards numbered 7 or higher add +1 Multi each.', card: (c, x) => c.r >= 7 ? { m: 1 } : 0 },
  tight:    { name: 'Tight Crew', rare: 1, shape: 'coil', col: '#efe3c8', text: 'Relay and Overdrive only need 4 cards.' },
};
const MAX_MODULES = 5;

/* Enemies. Numbers are for sector 1; scale() grows them. */
const ENEMIES = {
  skitter: { name: 'Skitter', hp: 34, moves: [['atk', 7], ['atk', 4, 2], ['atk', 9]] },
  husk:    { name: 'Husk', hp: 62, cover: 12, moves: [['atk', 9], ['cover', 10], ['atk', 13]] },
  spitter: { name: 'Spitter', hp: 46, moves: [['static', 1], ['atk', 11], ['atk', 8]] },
  mender:  { name: 'Mender', hp: 40, moves: [['heal', 16], ['atk', 7], ['heal', 16]] },
  lancer:  { name: 'Lancer', hp: 58, cover: 6, moves: [['charge'], ['atk', 25]] },
  pod:     { name: 'Brood Pod', hp: 70, moves: [['spawn', 'skitter'], ['atk', 6], ['atk', 6]] },
  hexer:   { name: 'Hexer', hp: 54, moves: [['silence'], ['atk', 13], ['atk', 5, 2]] },
  bulwark: { name: 'Bulwark', hp: 140, cover: 22, elite: true, moves: [['atk', 16], ['cover', 14], ['atk', 7, 3]] },
  reaver:  { name: 'Reaver', hp: 125, elite: true, moves: [['atk', 7, 2], ['rage', 3], ['atk', 20]] },
  warden:  { name: 'The Gatewarden', hp: 230, cover: 14, boss: true, rule: 'repeat', moves: [['atk', 17], ['cover', 12], ['atk', 6, 3], ['static', 2]] },
  lathe:   { name: 'Mother Lathe', hp: 250, boss: true, rule: 'silence', moves: [['spawn', 'skitter'], ['atk', 15], ['atk', 5, 3], ['cover', 10]] },
  quiet:   { name: 'The Long Quiet', hp: 300, cover: 10, boss: true, rule: 'toll', moves: [['atk', 14], ['static', 1], ['atk', 5, 4], ['charge'], ['atk', 26]] },
};
const RULES = {
  repeat: 'Learns your moves. Play the same pattern twice in a row and it scores half Multi.',
  silence: 'Silences a different operative every turn. Their cards add nothing.',
  toll: 'Every cycle you use costs 3 health.',
};
const SECTORS = [
  { name: 'Kestrel Dock', bosses: ['warden', 'colossus'], hp: 2, dmg: 1.65,
    fights: [['skitter', 'skitter'], ['husk', 'skitter'], ['spitter', 'skitter'], ['lancer'], ['skitter', 'skitter', 'skitter'], ['husk', 'spitter'], ['leech', 'skitter'], ['burster', 'skitter'], ['snatcher', 'skitter'], ['leech', 'spitter']], elites: [['bulwark'], ['reaver'], ['choir']] },
  { name: 'Glasswater Ice', bosses: ['lathe', 'oracle'], hp: 4.6, dmg: 3,
    fights: [['husk', 'mender'], ['pod', 'spitter'], ['hexer', 'husk'], ['lancer', 'skitter', 'skitter'], ['spitter', 'spitter', 'mender'], ['hexer', 'lancer'], ['refractor', 'mender'], ['conductor', 'skitter', 'skitter'], ['burster', 'husk'], ['snatcher', 'leech'], ['refractor', 'burster'], ['conductor', 'lancer']], elites: [['bulwark', 'mender'], ['reaver', 'skitter'], ['choir', 'leech'], ['siege']] },
  { name: 'The Murmur', bosses: ['quiet', 'engine'], hp: 8, dmg: 4.5,
    fights: [['hexer', 'pod'], ['lancer', 'lancer'], ['husk', 'husk', 'mender'], ['hexer', 'spitter', 'lancer'], ['pod', 'reaver'], ['skitter', 'skitter', 'skitter', 'hexer'], ['refractor', 'refractor'], ['conductor', 'burster', 'husk'], ['snatcher', 'snatcher', 'leech'], ['leech', 'refractor', 'mender'], ['burster', 'burster', 'lancer']], elites: [['bulwark', 'reaver'], ['choir', 'refractor'], ['siege', 'conductor'], ['choir', 'reaver']] },
];

const EVENTS = [
  { title: 'Drifting locker', text: 'A crew locker tumbles past the airlock, still sealed. Something inside is ticking.',
    options: [{ label: 'Crack it open', note: 'Gain a random module. Lose 12 health.', fx: [['module'], ['hp', -12]] }, { label: 'Sell it unopened', note: 'Gain 35 scrap.', fx: [['scrap', 35]] }] },
  { title: 'The old drill sergeant', text: 'A training hologram flickers on. It has been waiting ninety years for someone to shout at.',
    options: [{ label: 'Run the drill', note: 'Two random patterns gain +1 Multi for good.', fx: [['drill'], ['drill']] }, { label: 'Salute and leave', note: 'Restore 12 health.', fx: [['hp', 12]] }] },
  { title: 'Someone else’s distress call', text: 'The voice on the radio is Pax’s. Pax is standing next to you.',
    options: [{ label: 'Answer it', note: 'Gain two random trait cards.', fx: [['card'], ['card']] }, { label: 'Cut the feed', note: 'Remove your lowest card.', fx: [['cull']] }] },
  { title: 'Hydroponics bay', text: 'Rows of tomatoes, perfectly ripe. Nobody has watered them since the evacuation.',
    options: [{ label: 'Eat', note: 'Restore 25 health.', fx: [['hp', 25]] }, { label: 'Study the roots', note: 'Lose 8 health. Your 3 lowest cards go up by 2.', fx: [['hp', -8], ['raise', 3]] }] },
  { title: 'Unmanned kiosk', text: 'WELCOME VALUED CREW. ALL SALES FINAL. ALL SALES EXTREMELY FINAL.',
    options: [{ label: 'Pay 40 scrap', note: 'Gain a random module.', need: 40, fx: [['scrap', -40], ['module']] }, { label: 'Kick the kiosk', note: 'Gain 15 scrap.', fx: [['scrap', 15]] }] },
  { title: 'A quiet corridor', text: 'No alarms and no scratching in the vents. Idris hates it.',
    options: [{ label: 'Rest while you can', note: 'Maximum health goes up by 8.', fx: [['max', 8]] }, { label: 'Strip the wiring', note: 'Gain 25 scrap. Remove your lowest card.', fx: [['scrap', 25], ['cull']] }] },
];

Object.assign(TRAITS, DATA.TRAITS); Object.assign(MODULES, DATA.MODULES); Object.assign(ENEMIES, DATA.ENEMIES); Object.assign(RULES, DATA.RULES); EVENTS.push(...DATA.EVENTS);
const { MODS, GEAR, HAZARDS } = DATA;

/* ---------- helpers ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
function rnd(run) { // mulberry32, with its state kept in the run
  let t = run.rng = (run.rng + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (run, a) => a[Math.floor(rnd(run) * a.length)];
function shuffle(run, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(run) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const has = (run, m) => run.modules.includes(m);
const patternMulti = (run, p) => PATTERNS[p].multi + (run.drills[p] || 0);

function cardName(c) {
  if (c.k === 'junk') return 'Static';
  const base = { breach: ['Slug', 'Brace'], scope: ['Long Shot', 'Dig In'], forge: ['Rivet Gun', 'Barrier'], echo: ['Feedback', 'Hush Field'] }[c.s][c.k === 'atk' ? 0 : 1];
  return (c.m ? MODS[c.m].name + ' ' : '') + (c.t ? TRAITS[c.t].name + ' ' : '') + base;
}
function cardText(c) {
  if (c.k === 'junk') return 'Adds nothing. Play it to get rid of it.';
  const n = c.k === 'atk' ? `Adds ${c.r} attack.` : `Adds ${c.r} shield.`;
  return n + (c.t ? ' ' + TRAITS[c.t].text : '') + (c.m ? ` ${MODS[c.m].name}: ${MODS[c.m].text}` : '');
}

/* ---------- run ---------- */
function newRun(seed, threat) {
  const run = { v: 2, gear: { breach: {}, scope: {}, forge: {}, echo: {} }, stash: [], seed, rng: seed | 0, threat: threat || 0, hp: 80, maxHp: 80, scrap: 30, deck: [], uid: 1, modules: [], drills: {}, sector: 0, map: null, row: -1, lane: 1, path: [], won: 0, phase: 'draft', offer: null, battle: null, culls: 0, seenEvents: [], stats: { best: 0, bestPattern: 'scatter', salvos: 0, kills: 0 } };
  // 24 cards: numbers 2 to 7 for each operative. Tamsin and Idris lean to attack, Wren and Pax to shield.
  const atk = { breach: [2, 4, 5, 6, 7], scope: [3, 4, 6, 7], forge: [3, 5, 7], echo: [2, 5, 6] };
  for (const s of SUIT_KEYS) for (let r = 2; r <= 7; r++) run.deck.push({ id: 'c' + run.uid++, s, r, k: atk[s].includes(r) ? 'atk' : 'def', t: null, m: null });
  run.offer = { modules: rollModules(run, 3, true) };
  run.map = makeMap(run);
  return run;
}
function rollModules(run, n, commonOnly) {
  const pool = Object.keys(MODULES).filter(m => !has(run, m) && !(commonOnly && MODULES[m].rare));
  return shuffle(run, pool).slice(0, n);
}
function rollCard(run, plain) {
  const s = pick(run, SUIT_KEYS), r = 3 + Math.floor(rnd(run) * 7);
  let k = rnd(run) < 0.55 ? 'atk' : 'def', t = null;
  if (!plain && rnd(run) < 0.85) {
    t = pick(run, Object.keys(TRAITS).filter(t => TRAITS[t].suits.includes(s)));
    if (TRAITS[t].kind !== 'any') k = TRAITS[t].kind;
  }
  const m = !plain && rnd(run) < .16 + run.sector * .08 ? pick(run, Object.keys(MODS)) : null;
  return { id: 'c' + run.uid++, s, r, k, t, m };
}
/* Ten stops a sector. Rows of battles are certain, and the other rows mix battles with places. */
function makeMap(run) {
  const S = SECTORS[run.sector], mix = a => shuffle(run, a.slice()), one = (...a) => pick(run, a);
  const rows = [
    ['fight', 'fight', 'fight'], mix(['fight', 'event', one('fight', 'salvage')]), mix(['fight', 'fight', 'hazard']),
    mix(['shop', 'workshop', one('event', 'market')]), mix(['fight', 'hazard', one('salvage', 'range')]), mix(['elite', 'fight', one('elite', 'hazard')]),
    mix(['camp', 'lab', one('range', 'event')]), mix(['fight', 'elite', 'hazard']), mix(['camp', one('shop', 'market'), one('workshop', 'lab', 'camp')]), [null, 'boss', null],
  ];
  const fights = shuffle(run, S.fights.slice()), elites = shuffle(run, S.elites.slice()), last = rows.length - 1; let f = 0, e = 0;
  return rows.map((row, y) => row.map((type, x) => type && {
    type, next: y === last - 1 ? [1] : y === last ? [] : (x === 1 ? (rnd(run) < .5 ? [0, 1, 2] : [1, pick(run, [0, 2])].sort()) : [x, 1].sort()),
    foes: type === 'fight' || type === 'hazard' ? fights[f++ % fights.length] : type === 'elite' ? elites[e++ % elites.length] : type === 'boss' ? [pick(run, S.bosses)] : type === 'range' ? ['dummy'] : null,
    hazard: type === 'hazard' || (run.threat >= 4 && type === 'elite') ? pick(run, Object.keys(HAZARDS)) : null,
  }));
}
/* Runs saved by the first version keep working: fill in what they lack. */
function migrate(run) {
  if (run.v === 1) { run.v = 2; run.gear = { breach: {}, scope: {}, forge: {}, echo: {} }; run.stash = []; if (run.battle) Object.assign(run.battle, freshBattle(), { ...run.battle }); for (const e of run.battle ? run.battle.enemies : []) Object.assign(e, { shock: 0, doom: 0, stun: 0 }, e); if (run.offer && run.offer.cards && run.phase === 'shop') run.offer.gear = []; if (run.offer && run.phase === 'reward') run.offer.gear = []; }
  return run;
}
const freshBattle = () => ({ bonus: {}, recalled: {}, frozen: [], held: {}, salvos: 0, bank: 0, thorns: 0, banned: null, crack: 0, cracking: 0, hazard: null, roll: 0, tiers: null });

/* ---------- equipment ---------- */
function rollGear(run, n, min) {
  const own = [...run.stash, ...SUIT_KEYS.flatMap(s => Object.values(run.gear[s]))], bag = Object.keys(GEAR).filter(g => !own.includes(g) && GEAR[g].rare >= (min || 0));
  const w = g => Math.pow(rnd(run), 1 / [6, 3 + run.sector, 1 + run.sector][GEAR[g].rare]); // rarer things turn up less often
  return bag.map(g => [w(g), g]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}
function equip(run, s, g) { const slot = GEAR[g].slot, old = run.gear[s][slot]; run.stash.splice(run.stash.indexOf(g), 1); if (old) run.stash.push(old); run.gear[s][slot] = g; }
function unequip(run, s, slot) { if (run.gear[s][slot]) { run.stash.push(run.gear[s][slot]); delete run.gear[s][slot]; } }
const wears = (run, s, g) => !!s && (run.gear[s].w === g || run.gear[s].k === g);
const gearOf = run => SUIT_KEYS.flatMap(s => Object.values(run.gear[s]).map(g => [s, g]));

/* ---------- places ---------- */
const modHp = (run, n) => { run.hp = Math.max(1, run.hp - n); };
const PLACES = {
  workshop: run => ({ mods: shuffle(run, Object.keys(MODS)).slice(0, 3), used: 0 }),
  salvage: () => ({ haul: [], pulls: 0, over: null }),
  lab: () => ({}),
  market: run => ({ goods: [...rollGear(run, 2, 1).map((g, i) => ({ gear: g, hp: 9 + GEAR[g].rare * 5 })), ...rollModules(run, 1).map(m => ({ module: m, hp: 16 + MODULES[m].rare * 5 })), { card: strongCard(run), hp: 8 }], sold: 0 }),
};
function strongCard(run) { let c; do c = rollCard(run); while (!c.t || !c.m || c.r < 5); return c; }
const workshopPrice = o => o.used * 45;
function fitMod(run, m, id) { const c = getCard(run, id); run.scrap -= workshopPrice(run.offer); run.offer.used++; c.m = m; return c; }
const salvageRisk = o => Math.min(.75, [0, .2, .35, .5][o.pulls] ?? .6);
function salvagePull(run) {
  const o = run.offer; if (o.over) return;
  if (rnd(run) < salvageRisk(o)) { const n = 6 + run.sector * 3; o.over = 'trap'; o.haul = []; o.hurt = n; modHp(run, n); return; }
  const q = rnd(run); o.pulls++;
  if (q < .34) o.haul.push({ scrap: 22 + Math.floor(rnd(run) * 16) + o.pulls * 4 }); else if (q < .62) o.haul.push({ card: strongCard(run) }); else if (q < .87) { const g = rollGear(run, 6).find(g => !o.haul.some(h => h.gear === g)); o.haul.push(g ? { gear: g } : { scrap: 40 }); }
  else { const m = rollModules(run, 4).find(m => !o.haul.some(h => h.module === m)); o.haul.push(m ? { module: m } : { scrap: 40 }); }
}
function salvageLeave(run) { for (const h of run.offer.haul) give(run, h); run.offer.haul = []; run.offer.over = run.offer.over || 'left'; }
function give(run, h) { if (h.scrap) run.scrap += h.scrap; if (h.card) run.deck.push(h.card); if (h.gear) run.stash.push(h.gear); if (h.module && !addModule(run, h.module)) run.scrap += sellValue(h.module); }
const spliced = (a, b) => ({ s: a.s, k: a.k, r: Math.min(12, a.r + Math.ceil(b.r / 2)), t: a.t || b.t && TRAITS[b.t].kind !== (a.k === 'atk' ? 'def' : 'atk') && b.t || null, m: a.m || b.m || null });
function splice(run, ia, ib) { const a = getCard(run, ia), b = getCard(run, ib), c = { id: 'c' + run.uid++, ...spliced(a, b) }; run.deck = run.deck.filter(x => x !== a && x !== b); run.deck.push(c); return c; }
function cloneCard(run, id) { const c = { ...getCard(run, id), id: 'c' + run.uid++ }; run.deck.push(c); modHp(run, 10); return c; }
const reachable = run => run.row < 0 ? [0, 1, 2] : (run.map[run.row][run.lane].next || []);

function enterNode(run, lane) {
  if (!reachable(run).includes(lane)) return null;
  run.row++; run.lane = lane; run.path.push(lane);
  const node = run.map[run.row][lane];
  if (node.foes) { startBattle(run, node); run.phase = 'battle'; }
  else if (PLACES[node.type]) { run.phase = node.type; run.offer = PLACES[node.type](run); }
  else if (node.type === 'shop') { run.phase = 'shop'; run.offer = makeShop(run); }
  else if (node.type === 'camp') { run.phase = 'camp'; run.offer = {}; }
  else {
    let pool = EVENTS.map((_, i) => i).filter(i => !run.seenEvents.includes(i));
    if (!pool.length) { run.seenEvents = []; pool = EVENTS.map((_, i) => i); }
    const i = pick(run, pool); run.seenEvents.push(i);
    run.phase = 'event'; run.offer = { event: i };
  }
  return node;
}
function makeShop(run) {
  const d = shuffle(run, Object.keys(PATTERNS).filter(p => !/scatter|ninth|unison/.test(p))).slice(0, 2);
  return {
    cards: [0, 1, 2].map(() => ({ card: rollCard(run), price: 18 + Math.floor(rnd(run) * 10) })),
    modules: rollModules(run, 2).map(m => ({ module: m, price: 55 + MODULES[m].rare * 25 + Math.floor(rnd(run) * 10) })),
    drills: d.map(p => ({ drill: p, price: 32 })),
    gear: rollGear(run, 2).map(g => ({ gear: g, price: gearPrice(g) + Math.floor(rnd(run) * 8) })),
    heal: { price: 25 },
  };
}
const gearPrice = g => 45 + GEAR[g].rare * 20;
const cullPrice = run => 25 + run.culls * 15;
function addModule(run, m) { if (run.modules.length >= MAX_MODULES || has(run, m)) return false; run.modules.push(m); return true; }
const sellValue = m => 25 + MODULES[m].rare * 15;
function sellModule(run, m) { run.modules = run.modules.filter(x => x !== m); run.scrap += sellValue(m); }
function heal(run, n) { const h = run.hp; run.hp = Math.max(1, Math.min(run.maxHp, run.hp + n)); return run.hp - h; }
const drill = (run, p, n) => { run.drills[p] = (run.drills[p] || 0) + (n || 1); };

function eventChoice(run, i) { // returns lines that say what happened
  const o = EVENTS[run.offer.event].options[i], out = [];
  for (const [t, n] of o.fx) {
    if (t === 'hp') { const d = heal(run, n); out.push(d >= 0 ? `Restored ${d} health.` : `Lost ${-d} health.`); }
    if (t === 'scrap') { run.scrap += n; out.push(n > 0 ? `Gained ${n} scrap.` : `Paid ${-n} scrap.`); }
    if (t === 'max') { run.maxHp += n; run.hp = Math.max(1, Math.min(run.maxHp, run.hp + Math.max(0, n))); out.push(`Maximum health is now ${run.maxHp}.`); }
    if (t === 'module') { const m = rollModules(run, 1)[0]; if (m && addModule(run, m)) out.push(`Got ${MODULES[m].name}. ${MODULES[m].text}`); else { run.scrap += 40; out.push('Your module rack is full, so you sold it for 40 scrap.'); } }
    if (t === 'drill') { const p = pick(run, Object.keys(PATTERNS).slice(1, 8)); drill(run, p); out.push(`${PATTERNS[p].name} now gives ${patternMulti(run, p)} Multi.`); }
    if (t === 'card') { let c; do c = rollCard(run); while (!c.t); run.deck.push(c); out.push(`${cardName(c)} ${c.r} joined your deck.`); }
    if (t === 'gear') { const g = rollGear(run, 1)[0]; run.stash.push(g); out.push(`Found ${GEAR[g].name}. ${GEAR[g].text} Equip it from the squad screen.`); }
    if (t === 'mod') { const pool = run.deck.filter(c => !c.m); if (pool.length) { const c = pick(run, pool); c.m = pick(run, Object.keys(MODS)); out.push(`${cardName(c)} ${c.r}: ${MODS[c.m].text}`); } }
    if (t === 'copy') { const c = run.deck.slice().sort((a, b) => b.r - a.r || !!b.t - !!a.t)[0]; run.deck.push({ ...c, id: 'c' + run.uid++ }); out.push(`You now have another ${cardName(c)} ${c.r}.`); }
    if (t === 'cullhigh') { const c = run.deck.filter(c => !c.t && !c.m).sort((a, b) => b.r - a.r)[0]; if (c) { run.deck = run.deck.filter(x => x !== c); out.push(`Removed ${cardName(c)} ${c.r}.`); } }
    const low = () => run.deck.slice().sort((a, b) => (a.r + (a.t ? 5 : 0) + (a.m ? 5 : 0)) - (b.r + (b.t ? 5 : 0) + (b.m ? 5 : 0)));
    if (t === 'cull') { const c = low()[0]; run.deck = run.deck.filter(x => x !== c); out.push(`Removed ${cardName(c)} ${c.r}.`); }
    if (t === 'raise') { for (const c of low().slice(0, n)) { c.r = Math.max(c.r, Math.min(9, c.r + 2)); out.push(`${cardName(c)} is now ${c.r}.`); } }
  }
  return out;
}
function leaveNode(run) { // finished with a node: back to the map, or on to the next sector
  run.offer = null; run.battle = null;
  if (run.row === run.map.length - 1) {
    if (run.sector === 2) { run.phase = 'won'; return; }
    run.sector++; run.row = -1; run.lane = 1; run.path = []; run.map = makeMap(run);
  }
  run.phase = 'map';
}

/* ---------- battle ---------- */
function scaleOf(run) {
  const S = SECTORS[run.sector], t = 1 + run.threat * .14, d = Math.max(0, run.row) / (run.map.length - 1) * .34;
  return { hp: S.hp * t * (1 + d), dmg: S.dmg * (1 + run.threat * .09) * (1 + d * .6) * (run.battle && run.battle.hazard === 'surge' ? 1.25 : 1) };
}
function makeEnemy(run, b, key, minion) {
  const D = ENEMIES[key], z = scaleOf(run), hp = D.dummy ? 99999 : Math.round(D.hp * z.hp * (minion ? .7 : 1) * (.94 + rnd(run) * .12)), cover = b.hazard === 'lowgrav' ? 0 : Math.round((D.cover || 0) * z.hp);
  const e = { id: 'e' + b.eid++, key, hp, max: hp, cover, base: cover, step: D.boss || /charge|fuse|snatch/.test(D.moves[0][0]) ? 0 : Math.floor(rnd(run) * D.moves.length), exposed: has(run, 'spotter') && !minion ? 2 : 0, burn: 0, jam: 0, rage: 0, shock: b.hazard === 'field' ? 1 : 0, doom: 0, stun: 0, move: null };
  setMove(run, b, e); return e;
}
function setMove(run, b, e) {
  const D = ENEMIES[e.key], z = scaleOf(run);
  let m = D.moves[e.step % D.moves.length]; e.step++;
  const alive = b.enemies.filter(x => x.hp > 0);
  if (m[0] === 'spawn' && alive.length >= 4) m = ['atk', 8];
  if (m[0] === 'heal' && !alive.some(x => x !== e && x.hp < x.max)) m = ['atk', 8];
  if (m[0] === 'silence' && b.silenced) m = ['atk', 9];
  if (m[0] === 'snatch' && b.held[e.id]) m = ['atk', 10];
  if (m[0] === 'cover' && b.hazard === 'lowgrav') m = ['atk', 11];
  if (b.rule === 'grow' && D.boss) e.rage += Math.round(1.4 * z.dmg / (m[2] || 1));
  const g = { t: m[0] };
  if (m[0] === 'atk' || m[0] === 'drain') { g.n = Math.round(m[1] * z.dmg) + e.rage; g.x = m[2] || 1; }
  else if (m[0] === 'burst') { g.n = Math.round(m[1] * z.dmg) + e.rage; g.x = 1; }
  else if (m[0] === 'cover' || m[0] === 'heal') g.n = Math.round(m[1] * z.hp);
  else if (m[0] === 'spawn') g.key = m[1];
  else if (m[0] === 'rage' || m[0] === 'conduct') g.n = Math.round(m[1] * z.dmg);
  else if (m[0] === 'static' || m[0] === 'fuse') g.n = m[1];
  else if (m[0] === 'silence') g.s = pick(run, SUIT_KEYS);
  e.move = g;
}
const HITS = /atk|drain|burst/;
const INTENT = {
  idle: () => 'Holds still and lets you shoot it.', drain: g => `Attacks for ${g.n} and heals by twice the health you lose.`, fuse: g => `Blows up in ${g.n} turn${g.n > 1 ? 's' : ''}. Kill it first.`, burst: g => `Blows up for ${g.n}!`, crack: () => 'Cracks your shield: it is a third weaker next turn.', conduct: g => `Every enemy’s attacks go up by ${g.n}.`, snatch: () => 'Steals the highest card in your hand. Kill it to get the card back.', ban: () => 'Blocks the pattern you play this turn, for the turn after.',
  atk: g => `Attacks for ${g.n}${g.x > 1 ? ', ' + g.x + ' times' : ''}.`, cover: g => `Digs in: +${g.n} cover.`, heal: g => `Heals the others for ${g.n}.`,
  charge: () => 'Charging a huge attack for next turn.', spawn: g => `Calls in a ${ENEMIES[g.key].name}.`, rage: g => `Works itself up: attacks go up by ${g.n}.`,
  static: g => `Puts ${g.n} Static in your deck.`, silence: g => `Silences ${SUITS[g.s].nick} next turn.`,
};
/* what one hit of this enemy's attack will do, after jam and dampers */
function hitSize(run, e) {
  if (!e.move || !HITS.test(e.move.t) || e.stun) return 0;
  return Math.max(0, (e.jam ? Math.floor(e.move.n / 2) : e.move.n) - (has(run, 'damper') ? 3 : 0));
}
const incoming = (run, b, extraJam) => b.enemies.filter(e => e.hp > 0).reduce((t, e) => t + (extraJam === e.id && !e.jam ? hitSize(run, { ...e, jam: 1 }) : hitSize(run, e)) * (e.move.x || 1), 0);

function startBattle(run, node) {
  const b = run.battle = { type: node.type, enemies: [], eid: 1, temp: [], draw: shuffle(run, run.deck.map(c => c.id)), hand: [], discard: [], turn: 0, cycles: 0, shield: 0, watch: 0, silenced: null, target: null, last: null, kills: 0, extraDraw: 0, extraCycles: 0, rule: null, ...freshBattle() };
  b.hazard = node.hazard || null; b.shield = has(run, 'ballast') ? 30 : 0;
  for (const k of node.foes) b.enemies.push(makeEnemy(run, b, k));
  if (b.hazard === 'field') for (let i = 0; i < 3; i++) addStatic(run, b);
  if (node.type === 'range') { const q = SECTORS[run.sector].hp * (1 + run.row * .05) * (1 + run.threat * .08); b.tiers = [90, 190, 330].map(n => Math.round(n * q / 10) * 10); }
  const boss = b.enemies.find(e => ENEMIES[e.key].boss);
  if (boss) b.rule = ENEMIES[boss.key].rule;
  b.target = b.enemies[0].id;
  return startTurn(run, true);
}
function addStatic(run, b) { const c = { id: 'x' + run.uid++, s: null, r: 0, k: 'junk', t: null, m: null }; b.temp.push(c); b.draw.splice(Math.floor(rnd(run) * (b.draw.length + 1)), 0, c.id); }
/* how many cards fit in a salvo, and how much room a set of cards takes */
const limit = run => 5 + (has(run, 'satchel') ? 1 : 0) - (run.battle && run.battle.rule === 'limit' ? 1 : 0);
function room(run, ids) { let n = 0; const free = {}; for (const id of ids) { const c = getCard(run, id); if (c.m === 'weightless') continue; if (wears(run, c.s, 'boots') && !free[c.s]) { free[c.s] = 1; continue; } n++; } return n; }
const usable = (run, ids) => { const b = run.battle, out = []; for (const i of ids) if (b.hand.includes(i) && !b.frozen.includes(i) && !out.includes(i) && room(run, [...out, i]) <= limit(run)) out.push(i); return out; };
const getCard = (run, id) => run.deck.find(c => c.id === id) || (run.battle && run.battle.temp.find(c => c.id === id));
const handSize = run => 7 + (has(run, 'net') ? 1 : 0) + ({ lowgrav: 1, thin: 2 }[run.battle && run.battle.hazard] || 0);
function drawTo(run, n) {
  const b = run.battle, got = [];
  while (b.hand.length < n) {
    if (!b.draw.length) { if (!b.discard.length) break; b.draw = shuffle(run, b.discard); b.discard = []; }
    const id = b.draw.pop(); b.hand.push(id); got.push(id);
  }
  return got;
}
function startTurn(run, first) {
  const b = run.battle, ev = [];
  b.turn++;
  if (!first) b.shield = (has(run, 'carry') ? Math.floor(b.shield / 3) : 0) + b.bank;
  b.watch = b.thorns = b.bank = 0; b.crack = b.cracking; b.cracking = 0; b.frozen = [];
  if (has(run, 'dice')) b.roll = Math.floor(rnd(run) * 8);
  b.cycles = 2 + (has(run, 'chamber') ? 1 : 0) + b.extraCycles; if (b.hazard === 'thin') b.cycles = 0;
  if (b.rule === 'silence') { const s = pick(run, SUIT_KEYS.filter(k => k !== b.silenced)); b.silenced = s; }
  const got = drawTo(run, handSize(run) + b.extraDraw);
  b.extraDraw = b.extraCycles = 0;
  if (b.rule === 'freeze') b.frozen = shuffle(run, b.hand.slice()).slice(0, 2);
  ev.push({ e: 'turn', turn: b.turn, got, silenced: b.silenced, cycles: b.cycles });
  return ev;
}

function detect(run, cards) {
  const c = cards.filter(x => x.k !== 'junk'), need = has(run, 'tight') ? 4 : 5, hits = ['scatter'];
  const count = {}; for (const x of c) count[x.r] = (count[x.r] || 0) + (x.m === 'twinned' ? 2 : 1);
  const n = Object.values(count).sort((a, b) => b - a);
  if (n[0] >= 2) hits.push('twin');
  if (n[0] >= 2 && n[1] >= 2) hits.push('dtwin');
  if (n[0] >= 3) hits.push('trio');
  if (n[0] >= 3 && n[1] >= 2) hits.push('crossfire');
  if (n[0] >= 4) hits.push('quad');
  if (n[0] >= 5) hits.push('unison');
  const skip = has(run, 'stretch') ? 1 : 0;
  const longest = list => { const u = [...new Set(list.map(x => x.r))].sort((a, b) => a - b); let best = 0; for (let i = 0; i < u.length; i++) { let k = 1, gaps = skip; for (let j = i + 1; j < u.length; j++) { const d = u[j] - u[j - 1]; if (d === 1) k++; else if (d === 2 && gaps) { gaps--; k++; } else break; } best = Math.max(best, k); } return best; };
  if (longest(c) >= need) hits.push('relay');
  for (const s of SUIT_KEYS) {
    const f = c.filter(x => x.s === s || x.t === 'liaison');
    if (f.length >= need) { hits.push('overdrive'); if (longest(f) >= need) hits.push('ninth'); }
  }
  return hits.filter(p => p === 'scatter' || !run.battle || run.battle.banned !== p).reduce((a, p) => patternMulti(run, p) >= patternMulti(run, a) ? p : a, 'scatter');
}

/* Works out a salvo without changing anything, so the screen can preview it. */
function score(run, ids) {
  const b = run.battle, cards = ids.map(id => getCard(run, id)), pattern = detect(run, cards), tgt = b.enemies.find(e => e.id === b.target), worn = gearOf(run);
  const x = { run, b, cards, pattern, worn: worn.length, low: !!tgt && tgt.hp <= tgt.max / 2 }, steps = [];
  const o = { pierce: 0, blast: 0, burn: 0, watch: 0, heal: 0, rend: false, jam: false, uplink: 0, draw: 0, shock: 0, corrode: 0, doom: 0, thorns: 0, bank: 0, bolster: 0, scrap: 0 };
  let multi = patternMulti(run, pattern), atk = 0, def = 0, vol = 1;
  const count = s => cards.filter(c => c.s === s).length, crew = new Set(cards.filter(c => c.s).map(c => c.s)).size;
  for (const c of cards) {
    const mute = c.k !== 'junk' && b.silenced === c.s && !wears(run, c.s, 'cancel');
    let n = mute ? 0 : c.r + (b.bonus[c.id] || 0), m = 0, also = 0;
    if (!mute) {
      let dbl = 1, splash = c.t === 'blast' ? 1 : 0, pierce = c.t === 'pierce', doom = c.t === 'doom';
      const add = f => { if (!f) return; if (c.k !== 'junk') n += f.n || 0; m += f.m || 0; o.heal += f.h || 0; o.burn += (f.burn || 0) * (has(run, 'kindling') ? 2 : 1); o.corrode += f.corrode || 0; o.thorns += f.thorns || 0; o.scrap += f.scrap || 0; if (f.dbl) dbl *= 2; if (f.pierce) pierce = true; if (f.doom) doom = true; if (f.alsoAtk) also = f.alsoAtk; splash = Math.max(splash, f.splash || 0); };
      for (const k of run.modules) add(MODULES[k].card && MODULES[k].card(c, x));
      if (c.s) for (const g of Object.values(run.gear[c.s])) add(GEAR[g].card && GEAR[g].card(c, x));
      switch (c.t) {
        case 'plated': case 'repeat': dbl *= 2; break; case 'finish': if (x.low) dbl *= 3; break;
        case 'focus': m += 2; break; case 'rally': m += crew; break; case 'lone': if (count(c.s) === 1) m += 5; break;
        case 'rend': o.rend = true; break; case 'jam': o.jam = true; break; case 'repair': o.heal += 4; break; case 'siphon': o.heal += Math.floor(c.r / 2); break;
        case 'uplink': o.uplink++; break; case 'watch': o.watch += c.r * 4; break; case 'burn': o.burn += c.r * 3 * (has(run, 'kindling') ? 2 : 1); break;
        case 'shock': o.shock++; break; case 'corrode': o.corrode += c.r * 5; break; case 'thorns': o.thorns += c.r * 3; break; case 'bank': o.bank += c.r * 4; break; case 'bolster': o.bolster += 2; break;
      }
      if (c.m === 'chrome') m += 2; if (c.m === 'gilded') o.scrap += 4; if (c.m === 'volatile') vol *= 1.5;
      n *= dbl; also = Math.floor(n * also);
      if (c.k === 'atk') { atk += n; o.blast += n * splash; if (pierce) o.pierce += n; if (doom) o.doom += n; } else if (c.k === 'def') { def += n; atk += also; }
    }
    multi += m;
    steps.push({ id: c.id, k: c.k, n, m, mute, also, s: c.s, atk, def, multi });
  }
  const plus = (who, n) => { if (n) { multi += n; steps.push({ ...who, m: n, atk, def, multi }); } }, by = (who, n) => { if (n !== 1) { multi = Math.floor(multi * n); steps.push({ ...who, times: n, atk, def, multi }); } };
  if (cards.length) {
    for (const [s, g] of worn) { const f = GEAR[g].salvo && GEAR[g].salvo(x, s); if (f) { o.shock += f.shock || 0; o.draw += f.draw || 0; plus({ gear: g, s }, f.m || 0); } }
    for (const id of b.hand) if (!ids.includes(id)) { const c = getCard(run, id); if (c.m === 'steady') plus({ held: id }, 2); }
    if (b.hazard === 'surge') plus({ say: 'Power surge' }, 3);
    for (const k of run.modules) if (MODULES[k].salvo) plus({ mod: k }, MODULES[k].salvo(x));
    by({ say: 'Volatile' }, vol);
    for (const k of run.modules) if (MODULES[k].times) by({ mod: k }, MODULES[k].times(x));
    if (b.rule === 'repeat' && b.last === pattern) { multi = Math.max(1, Math.floor(multi / 2)); steps.push({ rule: true, atk, def, multi }); }
  }
  const ga = (has(run, 'glass') ? 1.5 : 1) * multi, gd = (has(run, 'glass') ? .75 : 1) * (b.crack ? 2 / 3 : 1) * multi, damage = Math.floor(atk * ga);
  return { ...o, pattern, multi, atk, def, steps, damage, pierce: Math.floor(o.pierce * ga), blast: Math.floor(o.blast * ga), shield: Math.floor(def * gd), doom: Math.floor(o.doom * multi) + (has(run, 'dirgebox') ? Math.floor(damage / 6) : 0) };
}

function kill(run, e, ev) { // a dead enemy gives back what it stole
  const b = run.battle; e.hp = 0; b.kills++; run.stats.kills++; ev.push({ e: 'die', id: e.id });
  if (has(run, 'bounty')) { run.scrap += 5; ev.push({ e: 'scrap', n: 5 }); }
  if (b.held[e.id]) { b.hand.push(b.held[e.id]); ev.push({ e: 'back', id: e.id, card: b.held[e.id] }); delete b.held[e.id]; }
}
const dread = (run, e, ev) => { if (e.hp > 0 && e.doom >= e.hp) { ev.push({ e: 'mark', id: e.id, what: 'Doomed' }); kill(run, e, ev); } };
function hurt(run, e, n, pierce, ev, how) { // returns damage left over after a kill
  if (e.hp <= 0) return n;
  const weak = e.key === 'refractor' && /shot|blast|carry/.test(how) && PATTERNS[run.battle.last || 'scatter'].multi < 4;
  const soak = how === 'thorns' ? 0 : Math.min(e.cover, n - pierce), k = (e.exposed ? 1.5 : 1) * (weak ? .5 : 1), through = Math.floor((n - soak) * k), hp0 = e.hp;
  e.hp = Math.max(0, e.hp - through);
  ev.push({ e: 'hit', id: e.id, n: through, soak, hp: e.hp, how, weak });
  if (!e.hp) { kill(run, e, ev); return Math.floor((through - hp0) / k); }
  return 0;
}
function takeHit(run, e, n, ev, how) {
  const b = run.battle, s = Math.min(b.shield, n); b.shield -= s; run.hp = Math.max(0, run.hp - (n - s));
  let saved = false; if (!run.hp && has(run, 'lifeline')) { run.hp = 30; run.modules = run.modules.filter(m => m !== 'lifeline'); saved = true; }
  ev.push({ e: 'attack', id: e && e.id, n: n - s, soak: s, hp: run.hp, shield: b.shield, how }); if (saved) ev.push({ e: 'saved', hp: run.hp });
  return n - s;
}
const alive = b => b.enemies.filter(e => e.hp > 0);
function fixTarget(b) { if (!alive(b).some(e => e.id === b.target)) b.target = alive(b).length ? alive(b)[0].id : null; }

function cycle(run, ids) {
  const b = run.battle; ids = ids.filter(i => b.hand.includes(i) && !b.frozen.includes(i)).slice(0, 7);
  if (!b.cycles || !ids.length) return [];
  b.cycles--;
  const size = b.hand.length;
  b.hand = b.hand.filter(i => !ids.includes(i)); b.discard.push(...ids);
  // draw first, so what you threw away cannot come straight back unless the pile is empty
  const got = drawTo(run, size), ev = [{ e: 'cycle', ids, got, cycles: b.cycles }];
  if (has(run, 'recycler')) { b.shield += ids.length * 3; ev.push({ e: 'shield', n: ids.length * 3, shield: b.shield }); }
  if (b.rule === 'toll') { run.hp = Math.max(1, run.hp - 3); ev.push({ e: 'toll', n: 3, hp: run.hp }); }
  return ev;
}

function playSalvo(run, ids) {
  const b = run.battle; ids = usable(run, ids);
  if (!ids.length) return [];
  const sc = score(run, ids), ev = [{ e: 'salvo', ids, sc }];
  run.stats.salvos++; b.salvos++;
  b.hand = b.hand.filter(i => !ids.includes(i));
  if (sc.bolster) for (const i of b.hand) if (getCard(run, i).k !== 'junk') b.bonus[i] = (b.bonus[i] || 0) + sc.bolster;
  for (const id of ids) {
    const c = getCard(run, id); if (c.k === 'junk') continue;
    if (c.m === 'charged') b.bonus[id] = (b.bonus[id] || 0) + 2;
    if (c.m === 'volatile' && rnd(run) < .2) { run.deck = run.deck.filter(x => x !== c); ev.push({ e: 'lost', name: cardName(c) }); continue; }
    if (c.m === 'recall' && !b.recalled[id]) { b.recalled[id] = 1; b.hand.push(id); continue; }
    b.discard.push(id);
  }
  b.last = sc.pattern;
  if (sc.heal) { const d = heal(run, sc.heal); if (d) ev.push({ e: 'heal', n: d, hp: run.hp }); }
  if (sc.scrap) { run.scrap += sc.scrap; ev.push({ e: 'scrap', n: sc.scrap }); }
  if (sc.shield) { b.shield += sc.shield; ev.push({ e: 'shield', n: sc.shield, shield: b.shield }); }
  b.watch += sc.watch; b.bank += sc.bank; b.thorns += sc.thorns + (has(run, 'briar') ? 12 * (run.sector + 1) : 0); b.extraDraw += sc.uplink + sc.draw; b.extraCycles += sc.uplink;
  fixTarget(b);
  const main = b.enemies.find(e => e.id === b.target);
  if (main) {
    const mark = (e, what, n) => ev.push({ e: 'mark', id: e.id, what, n });
    if (sc.corrode && main.base + main.cover > 0) { main.base = Math.max(0, main.base - sc.corrode); main.cover = Math.max(0, main.cover - sc.corrode); mark(main, 'Corroded', main.cover); }
    if (sc.rend) { main.exposed = Math.max(main.exposed, 2); mark(main, 'Exposed'); }
    if (sc.jam) { main.jam = 1; mark(main, 'Jammed'); }
    const others = alive(b).filter(e => e !== main);
    if (sc.damage) {
      let left = hurt(run, main, sc.damage, sc.pierce, ev, 'shot');
      if (sc.blast) for (const o of others) hurt(run, o, sc.blast, 0, ev, 'blast');
      for (const o of others) if (left > 0 && o.hp > 0) left = hurt(run, o, left, 0, ev, 'carry');
    }
    const t = main.hp > 0 ? main : alive(b)[0];
    if (t && sc.burn) { t.burn += sc.burn; mark(t, 'Burning', t.burn); }
    const zap = (e, n) => { e.shock += n; const need = ENEMIES[e.key].boss ? 5 : 3; if (e.shock >= need) { e.shock -= need; e.stun = 1; mark(e, 'Stunned', e.shock); } else mark(e, 'Shocked', e.shock); };
    if (t && sc.shock) zap(t, sc.shock);
    if (has(run, 'tesla') && b.salvos % 3 === 0) for (const e of alive(b)) zap(e, 1);
    if (t && sc.doom && !ENEMIES[t.key].dummy) { t.doom += sc.doom; mark(t, 'Doom', t.doom); dread(run, t, ev); }
  }
  if (sc.damage > run.stats.best) { run.stats.best = sc.damage; run.stats.bestPattern = sc.pattern; }
  if (!alive(b).length) return winBattle(run, ev);
  return enemyPhase(run, ev);
}
function enemyPhase(run, ev) {
  const b = run.battle;
  if (b.type === 'range') { if (b.turn >= 3) return winBattle(run, ev); return ev.concat(startTurn(run)); }
  if (b.rule !== 'silence') b.silenced = null;
  b.banned = null;
  ev.push({ e: 'phase' });
  for (const e of b.enemies.slice()) {
    if (e.hp <= 0) continue;
    if (e.burn) { const n = e.burn; e.burn = Math.floor(e.burn / 2); if (e.burn < 3) e.burn = 0; e.hp = Math.max(0, e.hp - n); ev.push({ e: 'hit', id: e.id, n, soak: 0, hp: e.hp, how: 'burn' }); if (!e.hp) { kill(run, e, ev); continue; } dread(run, e, ev); if (e.hp <= 0) continue; }
    const g = e.move;
    e.cover = e.base; // extra cover only lasts one of your turns
    if (e.stun) { ev.push({ e: 'act', id: e.id, what: 'Loses its turn' }); if (/fuse|burst/.test(g.t)) e.step--; continue; }
    if (HITS.test(g.t)) {
      if (b.watch) { hurt(run, e, b.watch, 0, ev, 'watch'); if (e.hp <= 0) continue; }
      const n = hitSize(run, e); let got = 0;
      for (let i = 0; i < g.x && run.hp > 0 && e.hp > 0; i++) { got += takeHit(run, e, n, ev, g.t); if (b.thorns && run.hp > 0) hurt(run, e, b.thorns, 0, ev, 'thorns'); }
      if (run.hp <= 0) { run.phase = 'lost'; ev.push({ e: 'lose' }); return ev; }
      if (g.t === 'drain' && got && e.hp > 0) { const h = Math.min(e.max - e.hp, got * 2); if (h) { e.hp += h; ev.push({ e: 'mend', id: e.id, from: e.id, n: h, hp: e.hp }); } }
      if (g.t === 'burst' && e.hp > 0) { e.hp = 0; ev.push({ e: 'die', id: e.id }); }
    } else if (g.t === 'cover') { e.cover += g.n; ev.push({ e: 'cover', id: e.id, n: g.n, cover: e.cover }); }
    else if (g.t === 'heal') { for (const o of alive(b)) if (o !== e) { const n = Math.min(g.n, o.max - o.hp); if (n) { o.hp += n; ev.push({ e: 'mend', id: o.id, from: e.id, n, hp: o.hp }); } } }
    else if (g.t === 'charge') ev.push({ e: 'act', id: e.id, what: 'Charging' });
    else if (g.t === 'fuse') ev.push({ e: 'act', id: e.id, what: g.n > 1 ? 'Tick' : 'Tick tick' });
    else if (g.t === 'rage') { e.rage += g.n; ev.push({ e: 'act', id: e.id, what: 'Enraged' }); }
    else if (g.t === 'conduct') { for (const o of alive(b)) o.rage += g.n; ev.push({ e: 'act', id: e.id, what: 'All enraged' }); }
    else if (g.t === 'crack') { b.cracking = 1; ev.push({ e: 'act', id: e.id, what: 'Shield cracked' }); }
    else if (g.t === 'ban') { if (b.last !== 'scatter') b.banned = b.last; ev.push({ e: 'act', id: e.id, what: b.banned ? PATTERNS[b.last].name + ' blocked' : 'Nothing to block' }); }
    else if (g.t === 'snatch') { const id = b.hand.filter(i => getCard(run, i).k !== 'junk').sort((p, q) => getCard(run, q).r - getCard(run, p).r)[0]; if (id) { b.hand = b.hand.filter(i => i !== id); b.held[e.id] = id; ev.push({ e: 'snatch', id: e.id, card: id }); } else ev.push({ e: 'act', id: e.id, what: 'Finds nothing' }); }
    else if (g.t === 'static') { for (let i = 0; i < g.n; i++) addStatic(run, b); ev.push({ e: 'act', id: e.id, what: `+${g.n} Static` }); }
    else if (g.t === 'silence') { b.silenced = g.s; ev.push({ e: 'act', id: e.id, what: SUITS[g.s].nick + ' silenced' }); }
    else if (g.t === 'spawn' && alive(b).length < 4) { const n = makeEnemy(run, b, g.key, true); b.enemies.push(n); ev.push({ e: 'spawn', id: n.id, from: e.id, enemy: clone(n) }); }
  }
  if (b.hazard === 'meteors' && b.turn % 3 === 0) {
    const z = scaleOf(run); ev.push({ e: 'meteor' }); takeHit(run, null, Math.round(12 * z.dmg), ev, 'meteor');
    if (run.hp <= 0) { run.phase = 'lost'; ev.push({ e: 'lose' }); return ev; }
    for (const e of alive(b)) hurt(run, e, Math.round(20 * z.hp), 0, ev, 'meteor');
  }
  if (has(run, 'mirror') && b.shield > 0 && alive(b).length) { const t = alive(b).sort((p, q) => p.hp - q.hp)[0]; ev.push({ e: 'mirror' }); hurt(run, t, b.shield, 0, ev, 'mirror'); }
  for (const e of alive(b)) dread(run, e, ev);
  if (!alive(b).length) return winBattle(run, ev);
  for (const e of alive(b)) { e.jam = e.stun = 0; if (e.exposed) e.exposed--; setMove(run, b, e); }
  fixTarget(b);
  return ev.concat(startTurn(run));
}
function winBattle(run, ev) {
  const b = run.battle, t = b.type; let tier = 0;
  if (t === 'range') { const dealt = b.enemies[0].max - b.enemies[0].hp; tier = b.tiers.filter(n => dealt >= n).length; } else run.won++;
  let scrap = (t === 'boss' ? 70 : t === 'elite' ? 42 : t === 'hazard' ? 30 : t === 'range' ? [0, 20, 30, 40][tier] - 4 : 22) + Math.floor(rnd(run) * 9);
  if (has(run, 'magnet')) scrap = Math.floor(scrap * 1.5);
  run.scrap += scrap;
  const offer = { scrap, cards: t === 'range' ? [] : [0, 1, 2].map(() => rollCard(run)), modules: t === 'boss' ? rollModules(run, 3) : t === 'elite' ? rollModules(run, 2) : tier === 3 ? rollModules(run, 2) : [], gear: t === 'hazard' || t === 'boss' ? rollGear(run, t === 'boss' ? 3 : 2, t === 'boss' ? 1 : 0) : tier === 2 ? rollGear(run, 2) : [], tier: t === 'range' ? tier : null };
  if (t === 'boss') { offer.healed = heal(run, Math.round(run.maxHp * .5)); }
  run.offer = offer; run.phase = run.sector === 2 && t === 'boss' ? 'won' : 'reward';
  ev.push({ e: 'win', scrap });
  return ev;
}

Object.assign(NS, { MODS, GEAR, HAZARDS, HITS, migrate, equip, unequip, gearOf, gearPrice, limit, room, usable, fitMod, workshopPrice, salvageRisk, salvagePull, salvageLeave, give, spliced, splice, cloneCard, modHp, SUITS, SUIT_KEYS, PATTERNS, TRAITS, MODULES, MAX_MODULES, ENEMIES, RULES, SECTORS, EVENTS, INTENT, clone, cardName, cardText, patternMulti, newRun, rollCard, rollModules, reachable, enterNode, leaveNode, cullPrice, addModule, sellModule, sellValue, heal, drill, eventChoice, getCard, score, detect, cycle, playSalvo, hitSize, incoming, alive, handSize, has });
if (typeof module !== 'undefined') module.exports = NS;
})(typeof window !== 'undefined' ? window : globalThis);
