/* Free demo: level 1. The full game is sold at ringovinc.com/games. */
/* Rimewatch Station levels. # A B walls, D door, L locked door (needs a card), X airlock exit,
   P start, E frost sentry, F frost mite, T Rime Warden, H med pack, M fuel cell, K keycard, W heater. */
window.GAME_LEVELS = [
  {
    name: 'Outer Dome', cold: 2.0,
    outro: 'The airlock seals behind you. Below, the Cryo Labs hum with frost machines.',
    map: [
      '########################',
      '#P...#......W.....#....#',
      '#....#..F.........D..E.#',
      '#..H.D....####....#....#',
      '#....#....#BB#....###D##',
      '###D###...#HM#.........#',
      '#.....#...#..#..E...M..#',
      '#..M..#...#D##.........#',
      '#.W...#..........AAAA..#',
      '#.....D....E.....A..A..#',
      '#######..........A.KA..#',
      '#.....#....F.....A..A..#',
      '#..E..L..........AADA..#',
      '#.....#.H..............#',
      '#..W..#......W.....E...#',
      '###X####################'
    ]
  }
];
window.GAME_DEMO = true;
