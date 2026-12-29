/* Cinderwire: the content. Lands, squads, order cards, commanders and city events. No drawing here. */
(function (G) {
'use strict';
const CW = G.CW = G.CW || {}, D = CW.data = {};

D.GOAL = 20; D.MAX = 12; D.PLAYS = 3; D.HAND = 4;

/* ---------- the city: 8 mirrored pairs of lands and a centre ---------- */
const L = [ // x, y, name, mirror name, what it yields
  [-8.6, -2.5, 'Lantern Row', 'Foundry Nine', 'home'], [-8.6, 2.5, 'Saltmarket', 'The Cradle', 'home'],
  [-5.7, -4.5, 'Tram Yard', 'Stack Twelve', 'scrap'], [-5.4, 0, 'Candlewell', 'Coldwell', 'lumen'], [-5.7, 4.5, 'River Flats', 'Mast Field', 'power'],
  [-2.7, -2.2, 'Union Hall', 'Dry Dock', 'power'], [-2.7, 2.2, 'Glasshouse', 'Relay Park', 'scrap'], [0, -4.8, 'Northwell', 'Southwell', 'lumen'],
];
D.LANDS = []; L.forEach(l => D.LANDS.push({ x: l[0], y: l[1], name: l[2], kind: l[4] }));
L.forEach(l => D.LANDS.push({ x: -l[0], y: -l[1], name: l[3], kind: l[4] }));
D.LANDS.push({ x: 0, y: 0, name: 'Meridian', kind: 'lumen' });
const N = 8, C = 16, E = [[0, 1], [0, 2], [0, 3], [1, 3], [1, 4], [2, 5], [3, 5], [3, 6], [4, 6], [5, 7], [5, C], [6, C], [6, 7 + N], [2, 7, 'tunnel'], [4, 7 + N, 'tunnel']];
D.PATHS = []; const seen = new Set();
const add = (a, b, k) => { const id = Math.min(a, b) + '-' + Math.max(a, b); if (!seen.has(id)) { seen.add(id); D.PATHS.push({ id, a: Math.min(a, b), b: Math.max(a, b), kind: k || 'road' }); } };
const mir = i => i === C ? C : (i + N) % (2 * N);
E.forEach(([a, b, k]) => { add(a, b, k); add(mir(a), mir(b), k); });
D.LANDS.forEach((l, i) => { l.id = i; l.near = D.PATHS.filter(p => p.a === i || p.b === i).map(p => p.a === i ? p.b : p.a); });
D.path = (a, b) => D.PATHS.find(p => p.id === Math.min(a, b) + '-' + Math.max(a, b));
D.HOMES = [0, 1, 8, 9]; D.STARTS = [[0, 2], [1, 4], [8, 10], [9, 12]];
D.YIELD = { home: { scrap: 2, power: 1 }, scrap: { scrap: 2 }, power: { scrap: 1, power: 1 }, lumen: { lumen: 1 } };

/* ---------- squads: one kind for everybody, plus the guns a turret upgrade adds to a land ---------- */
D.JOB = {
  line: { hp: 100, dps: 4.1, range: 7, speed: 2.5, cd: .5, n: 5, worth: 1 },
  turret: { hp: 95, dps: 4.3, range: 9.5, speed: 0, cd: .35, n: 1, worth: .9 },
};
D.TEAMS = [
  { id: 0, name: 'The Resistance', short: 'Resistance', adj: 'Resistance', color: '#ff9d4d', trait: 'Quick on their feet, and hard to hit behind cover.',
    units: { line: 'Militia', turret: 'Sandbag gun' }, hp: 1.03, speed: 1.05, cover: .45 },
  { id: 1, name: 'The Robots', short: 'Robots', adj: 'Robot', color: '#5fd4ff', trait: 'Tougher bodies, and they shoot faster in groups.',
    units: { line: 'Husks', turret: 'Sentry' }, hp: 1, speed: 1, cover: .55, link: 1.015 },
];
D.CMDS = [
  { id: 'juno', team: 0, name: 'Juno Farrow', role: 'Courier captain', line: 'Never stopped running the night mail, even when the sky fell.', perk: 'Starts the war with one extra squad.' },
  { id: 'pike', team: 0, name: 'Old Pike', role: 'Bridge engineer', line: 'Built half this city. Plans to take it back a street at a time.', perk: 'Building costs 1 less scrap, and starts with a turret post at home.' },
  { id: 'warden', team: 1, name: 'WARDEN', role: 'Former traffic control', line: 'It counted cars for forty years. Now it counts you.', perk: 'Earns 2 more scrap every round.' },
  { id: 'choir', team: 1, name: 'CHOIR', role: 'Nine minds in one mast', line: 'Finishes your sentences, then finishes the conversation.', perk: 'Starts with a reactor at home, and battle powers recharge faster.' },
];

/* ---------- battle powers ---------- */
D.POWERS = [
  [{ id: 'mortar', name: 'Mortar', r: 3.2, cd: 26, first: 10, tip: 'Shells land after a short delay. Aim ahead of moving squads.' },
   { id: 'smoke', name: 'Smoke', r: 4, cd: 30, first: 6, tip: 'Squads inside are much harder to shoot for 9 seconds.' },
   { id: 'rally', name: 'Rally', r: 4, cd: 32, first: 14, tip: 'Heals your side inside the ring and speeds them up.' }],
  [{ id: 'lance', name: 'Sky lance', r: 2.6, cd: 26, first: 10, tip: 'A beam from above strikes after a short delay.' },
   { id: 'jam', name: 'Jam', r: 3.6, cd: 32, first: 8, tip: 'Enemies inside slow down and hold fire for 4 seconds.' },
   { id: 'mend', name: 'Mend swarm', r: 4, cd: 32, first: 14, tip: 'Repairs your side inside the ring over 6 seconds.' }],
];

/* ---------- order cards. aim: what you tap to play it ---------- */
D.UPS = {
  turret: { name: 'Turrets', tip: 'Two guns defend this land, even when it is empty.' },
  factory: { name: 'Factory', tip: '+2 scrap each round. New squads can start here.' },
  reactor: { name: 'Reactor', tip: '+1 power each round.' },
  radar: { name: 'Radar', tip: 'Shows enemy orders into this land and its neighbours.' },
  clinic: { name: 'Repair bay', tip: 'Squads resting here recover fully each round.' },
};
D.CARDS = {
  muster: { name: 'Muster', names: ['Call-up', 'Print husks'], scrap: 3, aim: 'base', squads: ['line'], always: true, tip: 'One new squad.' },
  build: { name: 'Build', scrap: 3, power: 1, aim: 'own', always: true, tip: 'Add an upgrade to one of your lands.' },
  twin: { names: ['Whole street', 'Double shift'], scrap: 5, aim: 'base', squads: ['line', 'line'], n: 2, tip: 'Two new squads for less.' },
  march: { names: ['Night run', 'Fast lane'], power: 1, aim: 'army', n: 1, tip: 'Squads in one land may travel two paths this round.' },
  scout: { names: ['Kids on bikes', 'Wiretap'], power: 1, aim: 'enemy', n: 1, tip: 'See every enemy order in and around a land.', now: true },
  sabotage: { names: ['Sabotage', 'Rogue signal'], power: 2, aim: 'enemy', n: 1, tip: 'Destroy an upgrade, or badly hurt the squads there.' },
  drop: { names: ['Salvage run', 'Scrap harvest'], n: 1, aim: 'none', tip: 'Gain 4 scrap right now.', gain: { scrap: 4 }, now: true },
  charge: { names: ['Full batteries', 'Grid surge'], n: 1, aim: 'none', tip: 'Gain 2 power right now.', gain: { power: 2 }, now: true },
  fury: { names: ['No surrender', 'Overclock'], scrap: 1, power: 1, aim: 'army', n: 2, tip: 'Squads in one land hit 25% harder this round.' },
  patch: { names: ['Field medics', 'Repair crew'], scrap: 1, aim: 'army', n: 1, tip: 'Fully heal the squads in one land.', now: true },
  siphon: { names: ['Cut the line', 'Drain'], power: 2, aim: 'enode', n: 1, tip: 'An enemy lumen well pays nothing this round.' },
  block: { names: ['Drop the bridge', 'Lockdown'], power: 1, aim: 'path', n: 1, tip: 'Nobody can use one path this round.' },
};
D.cardName = (id, team) => { const c = D.CARDS[id]; return c.names ? c.names[team] : c.name; };
D.deck = () => Object.entries(D.CARDS).flatMap(([id, c]) => Array(c.n || 0).fill(id));
D.cost = (id, cmd) => { const c = D.CARDS[id]; let scrap = c.scrap || 0, power = c.power || 0; if (id === 'build' && cmd === 'pike') scrap--; return { scrap, power }; };

/* ---------- city events: small stories with a choice that lasts ---------- */
D.EVENTS = [
  { id: 'convoy', t: ['A stalled convoy', 'A stalled convoy'], x: ['Three trucks sit dead on the ring road. Their drivers want a safe street, not a war.', 'Three trucks idle on the ring road. The drivers inside are still warm and still useful.'],
    a: ['Give them shelter', 'Let them pass'], ar: 'They leave you a squad.', ae: { squads: ['line'] }, b: ['Take the cargo', 'Strip the trucks'], br: 'You gain 4 scrap.', be: { scrap: 4 } },
  { id: 'signal', t: ['A voice on the old band', 'An echo on the old band'], x: ['Someone is reading out street names on a dead radio channel. They match the wells.', 'A deleted copy of you is reading out street names. They match the wells.'],
    a: ['Follow the voice', 'Merge with it'], ar: 'You gain 1 lumen.', ae: { lumen: 1 }, b: ['Trace the transmitter', 'Harvest it'], br: 'You gain 3 power.', be: { power: 3 } },
  { id: 'defector', t: ['A machine at the gate', 'A human at the gate'], x: ['It has painted over its own number plate and asks to be called Tuesday.', 'She says the others stopped listening to her. She brought maps.'],
    a: ['Let Tuesday in', 'Accept the maps'], ar: 'A squad joins you.', ae: { squads: ['line'] }, b: ['Take it apart', 'Send her back'], br: 'You gain 2 scrap and 2 power.', be: { scrap: 2, power: 2 } },
  { id: 'storm', t: ['Ash storm', 'Ash storm'], x: ['The sky is coming down in flakes. Moving now would be brave. Resting would be wise.', 'Particle count is rising. Filters are at sixty percent. Resting is efficient.'],
    a: ['Rest and repair', 'Clean the filters'], ar: 'All your squads heal.', ae: { heal: 1 }, b: ['Work through it', 'Work through it'], br: 'You gain 3 scrap and 1 power.', be: { scrap: 3, power: 1 } },
  { id: 'crane', t: ['The last crane', 'The last crane'], x: ['The harbour crane still works. It can lift one thing before the cable goes.', 'The harbour crane answers your handshake. Its cable has one lift left.'],
    a: ['Lift the crews across', 'Lift the crates across'], ar: 'Two squads join you.', ae: { squads: ['line', 'line'] }, b: ['Lift a gun post', 'Lift a sentry'], br: 'Your home gains turrets, or 5 scrap if it has them.', be: { homeTurret: 1 } },
  { id: 'choirboys', t: ['Children in the tunnels', 'Heat in the tunnels'], x: ['They know every tunnel under the wells, and they want to help. They are very small.', 'Small heat signatures move under the wells. They know the tunnels better than you do.'],
    a: ['Keep them safe', 'Let them be'], ar: 'Word spreads. You gain 2 scrap a round from now on.', ae: { income: { scrap: 2 } }, b: ['Ask for a map', 'Follow them'], br: 'You gain 1 lumen.', be: { lumen: 1 } },
];
})(typeof window === 'undefined' ? globalThis : window);
