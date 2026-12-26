/* Golden Games: the list of games and the news. To add a game, add an entry here and an island in islands.js.
   Islands with no game yet are shapes in the mist: lower MIST as games arrive. */
window.GG = {
  GAMES: [
    { id: 'ninth-salvo', name: 'Ninth Salvo', url: 'https://ninth-salvo.games.leegold.com',
      line: 'Lead a squad of four against an alien signal, playing card patterns that multiply every shot and shield.',
      facts: [['Genre', 'Roguelike deck builder'], ['Run length', 'About 15 battles']] },
  ],
  MIST: 2,
  // Newest first, one line per release. Dates are year-month-day.
  NEWS: [
    { date: '2026-12-26', game: 'Make your own', line: 'New guide: make a browser game by describing it to Claude.' },
    { date: '2026-12-26', game: 'Ninth Salvo', line: 'The F key now fires, and floating enemies hover smoothly.' },
    { date: '2026-12-25', game: 'Ninth Salvo', line: 'Depth update: sectors twice as long, squad equipment, and new cards, enemies and bosses.' },
    { date: '2026-12-24', game: 'Ninth Salvo', line: 'First release: four operatives, three sectors and the Murmur.' },
  ],
};
