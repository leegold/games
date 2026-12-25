/* Ninth Salvo: the content added in the depth update. Loaded before engine.js, which merges it in.
   Traits say what a card does. Modifiers are a second, separate slot. Gear is worn by one operative. */
(function (root) {
'use strict';
const NS = root.NS = root.NS || {}, D = NS.DATA = {};

D.TRAITS = {
  shock:   { name: 'Shock', suits: ['scope', 'forge'], kind: 'atk', text: 'Adds 1 Shock. At 3 Shock (5 for bosses) the target loses its turn.' },
  corrode: { name: 'Corrode', suits: ['forge', 'breach'], kind: 'atk', text: 'Strips the target’s cover for good, by 5 times this card’s number.' },
  siphon:  { name: 'Siphon', suits: ['echo', 'breach'], kind: 'atk', text: 'Restores health equal to half this card’s number.' },
  finish:  { name: 'Finisher', suits: ['scope', 'breach'], kind: 'atk', text: 'Counts triple against a target at half health or less.' },
  doom:    { name: 'Doom', suits: ['echo'], kind: 'atk', text: 'Leaves Doom equal to its number times Multi. An enemy falls once its health is no higher than its Doom.' },
  rally:   { name: 'Rally', suits: ['breach', 'echo'], kind: 'any', text: '+1 Multi for each different operative in the salvo.' },
  lone:    { name: 'Lone Wolf', suits: ['scope', 'breach'], kind: 'any', text: '+5 Multi if no other card in the salvo is from this operative.' },
  thorns:  { name: 'Thorns', suits: ['forge', 'breach'], kind: 'def', text: 'Every hit on you this turn hurts the attacker for 3 times this card’s number.' },
  bank:    { name: 'Bank', suits: ['forge', 'echo'], kind: 'def', text: 'You also start next turn with shield equal to 4 times its number.' },
  bolster: { name: 'Bolster', suits: ['breach', 'forge'], kind: 'def', text: 'Cards left in your hand count for 2 more until the battle ends.' },
};
D.MODS = {
  chrome:     { name: 'Chrome', col: '#dfe9ee', text: '+2 Multi when played.' },
  charged:    { name: 'Charged', col: '#ffe08a', text: 'Counts for 2 more each time you play it, until the battle ends.' },
  weightless: { name: 'Weightless', col: '#bdf4ff', text: 'Doesn’t take up room in a salvo.' },
  steady:     { name: 'Steady', col: '#8fe8dc', text: '+2 Multi while it stays in your hand.' },
  twinned:    { name: 'Twinned', col: '#ff9ecb', text: 'Counts as two cards of its number when making number sets.' },
  volatile:   { name: 'Volatile', col: '#ff7a4a', text: 'Multi goes up by half. One time in five the card burns up for good.' },
  recall:     { name: 'Recall', col: '#cba8ff', text: 'Goes back to your hand after you play it, once per battle.' },
  gilded:     { name: 'Gilded', col: '#f0b43c', text: 'Pays 4 scrap when played.' },
};
/* card(c, x) is asked about each of the wearer's cards. salvo(x, s) is asked once per salvo. */
D.GEAR = {
  scatter:  { name: 'Scattergun', slot: 'w', rare: 0, text: 'Their attack cards also hit every other enemy at half strength.', card: c => c.k === 'atk' ? { splash: .5 } : 0 },
  rail:     { name: 'Rail Coil', slot: 'w', rare: 0, text: 'Their attack cards ignore cover.', card: c => c.k === 'atk' ? { pierce: 1 } : 0 },
  nozzle:   { name: 'Flame Nozzle', slot: 'w', rare: 0, text: 'Their attack cards add Burn equal to 3 times their number.', card: c => c.k === 'atk' ? { burn: c.r * 3 } : 0 },
  heavy:    { name: 'Heavy Stock', slot: 'w', rare: 0, text: 'Their attack cards count for 4 more.', card: c => c.k === 'atk' ? { n: 4 } : 0 },
  barrel:   { name: 'Long Barrel', slot: 'w', rare: 0, text: 'Their cards numbered 7 or higher add +2 Multi each.', card: c => c.r >= 7 ? { m: 2 } : 0 },
  acid:     { name: 'Acid Rounds', slot: 'w', rare: 0, text: 'Their attack cards strip cover for good, by 3 times their number.', card: c => c.k === 'atk' ? { corrode: c.r * 3 } : 0 },
  baton:    { name: 'Shock Baton', slot: 'w', rare: 1, text: 'If they attack, the target gets 1 Shock.', salvo: (x, s) => x.cards.some(c => c.s === s && c.k === 'atk') ? { shock: 1 } : 0 },
  fangs:    { name: 'Siphon Blade', slot: 'w', rare: 1, text: 'Each of their attack cards restores 2 health.', card: c => c.k === 'atk' ? { h: 2 } : 0 },
  trigger:  { name: 'Twin Trigger', slot: 'w', rare: 1, text: 'Their first attack card in each salvo counts double.', card: (c, x) => c.k === 'atk' && x.cards.find(o => o.s === c.s && o.k === 'atk') === c ? { dbl: 1 } : 0 },
  over:     { name: 'Overcharger', slot: 'w', rare: 1, text: 'Their attack cards add +1 Multi each.', card: c => c.k === 'atk' ? { m: 1 } : 0 },
  dirge:    { name: 'Dirge Lance', slot: 'w', rare: 2, text: 'Their attack cards also leave Doom, as the Doom trait does.', card: c => c.k === 'atk' ? { doom: 1 } : 0 },
  axe:      { name: 'Breaching Axe', slot: 'w', rare: 2, text: 'Their attack cards count double against a target at half health or less.', card: (c, x) => c.k === 'atk' && x.low ? { dbl: 1 } : 0 },
  tower:    { name: 'Tower Plate', slot: 'k', rare: 0, text: 'Their shield cards count for 5 more.', card: c => c.k === 'def' ? { n: 5 } : 0 },
  gel:      { name: 'Medigel Belt', slot: 'k', rare: 0, text: 'Each of their cards restores 1 health.', card: () => ({ h: 1 }) },
  weave:    { name: 'Thorn Weave', slot: 'k', rare: 0, text: 'Their shield cards add Thorns equal to twice their number.', card: c => c.k === 'def' ? { thorns: c.r * 2 } : 0 },
  charm:    { name: 'Lucky Charm', slot: 'k', rare: 0, text: 'Each of their cards pays 1 scrap.', card: () => ({ scrap: 1 }) },
  reserve:  { name: 'Reserve Cell', slot: 'k', rare: 0, text: '+4 Multi when none of their cards are in the salvo.', salvo: (x, s) => x.cards.length && !x.cards.some(c => c.s === s) ? { m: 4 } : 0 },
  cancel:   { name: 'Noise Canceller', slot: 'k', rare: 0, text: 'They can’t be silenced, and their cards count for 2 more.', card: () => ({ n: 2 }) },
  pin:      { name: 'Officer’s Pin', slot: 'k', rare: 1, text: '+5 Multi when 3 or more of their cards are in the salvo.', salvo: (x, s) => x.cards.filter(c => c.s === s).length >= 3 ? { m: 5 } : 0 },
  radio:    { name: 'Field Radio', slot: 'k', rare: 1, text: 'Playing 2 or more of their cards draws 1 extra card next turn.', salvo: (x, s) => x.cards.filter(c => c.s === s).length >= 2 ? { draw: 1 } : 0 },
  visor:    { name: 'Mirror Visor', slot: 'k', rare: 1, text: 'Their shield cards add half their number as attack too.', card: c => c.k === 'def' ? { alsoAtk: .5 } : 0 },
  boots:    { name: 'Grav Boots', slot: 'k', rare: 2, text: 'One of their cards in each salvo takes up no room.' },
};
D.MODULES = {
  hourglass: { name: 'Hourglass', rare: 1, shape: 'core', col: '#f0b43c', text: '+1 Multi for every turn this battle has lasted.', salvo: x => x.b.turn },
  spotter:   { name: 'Spotter Drone', rare: 0, shape: 'lens', col: '#e8492f', text: 'Every enemy starts the battle Exposed for 2 turns.' },
  toolbelt:  { name: 'Tool Belt', rare: 0, shape: 'plate', col: '#c98a00', text: '+1 Multi for each piece of equipment your squad is wearing.', salvo: x => x.worn },
  chromatic: { name: 'Chromatic Lens', rare: 0, shape: 'lens', col: '#ff9ecb', text: 'Cards with a modifier count for 5 more.', card: c => c.m ? { n: 5 } : 0 },
  special:   { name: 'Specialist Badge', rare: 1, shape: 'chip', col: '#8a5bd0', text: 'Cards with a trait add +1 Multi each.', card: c => c.t ? { m: 1 } : 0 },
  purist:    { name: 'Purist Manual', rare: 0, shape: 'plate', col: '#efe3c8', text: 'Cards with no trait count for 4 more.', card: c => c.t || c.k === 'junk' ? 0 : { n: 4 } },
  recycler:  { name: 'Recycler', rare: 0, shape: 'magnet', col: '#0f8f86', text: 'Each card you cycle gives 3 shield.' },
  bounty:    { name: 'Bounty Board', rare: 0, shape: 'chip', col: '#f0b43c', text: 'Every kill pays 5 scrap.' },
  lifeline:  { name: 'Lifeline', rare: 1, shape: 'coil', col: '#ff9ecb', text: 'Once, a fatal hit leaves you on 30 health instead. Then this breaks.' },
  briar:     { name: 'Briar Field', rare: 0, shape: 'blade', col: '#0f8f86', text: 'Every hit on you hurts the attacker for 12, plus 12 per sector cleared.' },
  dirgebox:  { name: 'Dirge Box', rare: 1, shape: 'dish', col: '#8a5bd0', text: 'Your salvos leave Doom equal to a sixth of their damage.' },
  dice:      { name: 'Loaded Dice', rare: 0, shape: 'cell', col: '#e8492f', text: 'Adds 0 to 7 Multi. It rolls again every turn.', salvo: x => x.b.roll || 0 },
  prime:     { name: 'Prime Engine', rare: 1, shape: 'core', col: '#8a5bd0', text: 'Cards numbered 2, 3, 5 or 7 add +1 Multi each.', card: c => [2, 3, 5, 7, 11].includes(c.r) ? { m: 1 } : 0 },
  stretch:   { name: 'Stretch Link', rare: 1, shape: 'coil', col: '#0f8f86', text: 'A Relay may skip one number.' },
  satchel:   { name: 'Bottomless Satchel', rare: 2, shape: 'cell', col: '#8a5bd0', text: 'Your salvos can hold 1 more card.' },
  tesla:     { name: 'Tesla Ring', rare: 1, shape: 'coil', col: '#6fc7d8', text: 'Every third salvo in a battle adds 1 Shock to every enemy.' },
  carry:     { name: 'Shield Battery', rare: 1, shape: 'cell', col: '#6fc7d8', text: 'A third of your leftover shield stays for the next turn.' },
  echoes:    { name: 'Second Echo', rare: 2, shape: 'dish', col: '#efe3c8', text: 'Every fourth salvo in a battle gets double Multi.', times: x => (x.b.salvos + 1) % 4 === 0 ? 2 : 1 },
};
D.ENEMIES = {
  leech:     { name: 'Leech', hp: 50, moves: [['drain', 8], ['atk', 10], ['drain', 10]] },
  burster:   { name: 'Burster', hp: 46, moves: [['fuse', 2], ['fuse', 1], ['burst', 30]] },
  refractor: { name: 'Refractor', hp: 50, note: 'Takes half damage from any pattern weaker than a Trio.', moves: [['atk', 10], ['crack'], ['atk', 13]] },
  conductor: { name: 'Conductor', hp: 48, moves: [['conduct', 3], ['atk', 8], ['atk', 5, 2]] },
  snatcher:  { name: 'Snatcher', hp: 46, moves: [['snatch'], ['atk', 11], ['atk', 13]] },
  choir:     { name: 'Choirmaster', hp: 125, elite: true, moves: [['ban'], ['atk', 9, 2], ['conduct', 4], ['atk', 17]] },
  siege:     { name: 'Siegeback', hp: 145, cover: 16, elite: true, moves: [['charge'], ['atk', 33], ['crack'], ['atk', 14]] },
  colossus:  { name: 'Dock Colossus', hp: 240, cover: 12, boss: true, rule: 'limit', moves: [['atk', 17], ['crack'], ['atk', 8, 2], ['cover', 12]] },
  oracle:    { name: 'Frost Oracle', hp: 245, boss: true, rule: 'freeze', moves: [['atk', 14], ['spawn', 'refractor'], ['atk', 5, 3], ['ban']] },
  engine:    { name: 'The Choir Engine', hp: 300, cover: 8, boss: true, rule: 'grow', moves: [['atk', 10], ['static', 1], ['atk', 5, 3], ['ban'], ['atk', 15]] },
  dummy:     { name: 'Target Drone', hp: 1, dummy: true, moves: [['idle']] },
};
D.RULES = {
  limit: 'Your salvos hold 1 card fewer.',
  freeze: 'Freezes 2 of your cards every turn. You can’t play or cycle a frozen card.',
  grow: 'Its attacks get stronger every turn.',
};
D.HAZARDS = {
  lowgrav:  { name: 'Low gravity', text: 'You hold 1 more card. Nothing here has cover.' },
  blackout: { name: 'Blackout', text: 'You can’t see what the enemies are about to do.' },
  meteors:  { name: 'Meteor shower', text: 'Every third turn, rocks hit everyone: you and them.' },
  field:    { name: 'Static field', text: '3 Static start in your deck. Every enemy starts with 1 Shock.' },
  surge:    { name: 'Power surge', text: 'You get +3 Multi. Enemy attacks are a quarter stronger.' },
  thin:     { name: 'Thin air', text: 'No cycles, but you hold 2 more cards.' },
};
D.EVENTS = [
  { title: 'A locked armoury', text: 'The keypad wants a name. Every crew list you try is ninety years out of date.', options: [{ label: 'Force the door', note: 'Gain equipment. Lose 10 health.', fx: [['hp', -10], ['gear']] }, { label: 'Strip the keypad', note: 'Gain 30 scrap.', fx: [['scrap', 30]] }] },
  { title: 'The gun that hums', text: 'It’s humming a tune Pax has been stuck on all week.', options: [{ label: 'Hum along', note: 'Three random cards gain a modifier. Lose 14 health.', fx: [['hp', -14], ['mod'], ['mod'], ['mod']] }, { label: 'Bury it', note: 'Maximum health goes up by 6.', fx: [['max', 6]] }] },
  { title: 'Stowaway mechanic', text: 'She has been living in your ducts since Kestrel Dock. She says your wiring is a disgrace.', options: [{ label: 'Hire her', note: 'Pay 45 scrap. Gain equipment, and one card gains a modifier.', need: 45, fx: [['scrap', -45], ['gear'], ['mod']] }, { label: 'Feed her', note: 'Lose 5 health. Two random patterns gain +1 Multi.', fx: [['hp', -5], ['drill'], ['drill']] }] },
  { title: 'Two of everything', text: 'The replicator has one charge left, and a sign that says DO NOT.', options: [{ label: 'Do', note: 'Copy your highest card.', fx: [['copy']] }, { label: 'Do not', note: 'Sell the charge for 40 scrap.', fx: [['scrap', 40]] }] },
  { title: 'Bone orchard', text: 'Old Murmur shells, stacked neatly by size. Something tidied them.', options: [{ label: 'Take a plate', note: 'Gain equipment. Remove your highest plain card.', fx: [['gear'], ['cullhigh']] }, { label: 'Leave quietly', note: 'Restore 18 health.', fx: [['hp', 18]] }] },
  { title: 'The long-range array', text: 'One clear message out, or a whole sector’s worth of noise in.', options: [{ label: 'Listen in', note: 'Gain two trait cards. Remove your two lowest cards.', fx: [['card'], ['card'], ['cull'], ['cull']] }, { label: 'Call home', note: 'Nobody answers, but it helps. Restore 30 health.', fx: [['hp', 30]] }] },
  { title: 'Someone’s last stand', text: 'Four suits of armour, facing the door. The names have been scratched off.', options: [{ label: 'Wear their colours', note: 'Gain a random module. Maximum health goes down by 8.', fx: [['max', -8], ['module']] }, { label: 'Say a few words', note: 'Your 3 lowest cards go up by 2.', fx: [['raise', 3]] }] },
];
if (typeof module !== 'undefined') module.exports = NS;
})(typeof window !== 'undefined' ? window : globalThis);
