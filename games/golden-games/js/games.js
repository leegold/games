/* Golden Games: the list of games and the news. To add a game, add an entry here and an island in islands.js.
   Every game says how many can play. Islands with no game yet are shapes in the mist: MIST says how many. None since the third game. */
window.GG = {
  GAMES: [
    { id: 'ninth-salvo', name: 'Ninth Salvo', url: 'https://ninth-salvo.games.leegold.com',
      line: 'Lead a squad of four against an alien signal, playing card patterns that multiply every shot and shield.',
      facts: [['Players', 'Single player'], ['Genre', 'Roguelike deck builder'], ['Run length', 'About 15 battles']] },
    { id: 'tumbledown-gang', name: 'Tumbledown Gang', url: 'https://tumbledown-gang.games.leegold.com',
      line: 'Pack falling outlaws into full rows, and fire their guns to blast whatever is in the way.',
      facts: [['Players', 'Single player'], ['Genre', 'Falling-block shooter'], ['Run length', 'Nine mines']] },
    { id: 'cinderwire', name: 'Cinderwire', url: 'https://cinderwire.games.leegold.com',
      line: 'Lead the Resistance or the Robots in a war for the lumen wells. Let battles run themselves, or take command.',
      facts: [['Players', '1 to 4'], ['Genre', 'Turn-based war, live battles'], ['Run length', 'About nine rounds']] },
    { id: 'roar-deal', name: 'Roar Deal', url: 'https://roar-deal.games.leegold.com',
      line: 'Empty your hand first, and set dinosaurs on whoever is next. Play alone, or with friends on their own phones.',
      facts: [['Players', '1 to 6'], ['Genre', 'Dinosaur card game'], ['To join', 'A four-letter code']] },
  ],
  MIST: 0,
  // Newest first, one line per release. Dates are year-month-day.
  NEWS: [
    { date: '2026-12-29', game: 'Roar Deal', line: 'Gentle dinosaurs: a switch for young children that swaps bites and roars for licks, tickles and giggles.' },
    { date: '2026-12-29', game: 'Roar Deal', line: 'First release: a card game for up to six, where the dinosaurs you play run in and chomp your friends.' },
    { date: '2026-12-29', game: 'Cinderwire', line: 'Play together: put the war on a shared screen, and up to four friends join from their phones with a code.' },
    { date: '2026-12-29', game: 'Cinderwire', line: 'First release: one full war, played alone beside a computer ally, as the Resistance or the Robots.' },
    { date: '2026-12-29', game: 'Tumbledown Gang', line: 'First release: seven armed outlaws, nine mines and a badger in a balloon.' },
    { date: '2026-12-26', game: 'Make your own', line: 'New guide: make a browser game by describing it to Claude.' },
    { date: '2026-12-26', game: 'Ninth Salvo', line: 'The F key now fires, and floating enemies hover smoothly.' },
    { date: '2026-12-25', game: 'Ninth Salvo', line: 'Depth update: sectors twice as long, squad equipment, and new cards, enemies and bosses.' },
    { date: '2026-12-24', game: 'Ninth Salvo', line: 'First release: four operatives, three sectors and the Murmur.' },
  ],
};
