/* Free demo: track 1. The full game is sold at ringovinc.com/games. */
/* Dustline Rally stages. road: [length in segments, curve (- left, + right), hill (+ up, - down), surface].
   Surfaces: a tarmac, d dirt, g gravel, m mud, s snow, i ice. medals: [gold, silver, bronze] in seconds; bronze qualifies. */
window.GAME_LEVELS = [
  {
    name: 'Red Mesa', pal: 'mesa', surf: 'g', medals: [61, 68, 77], seed: 31, fx: 'dust',
    outro: 'Red Mesa done. Next: Pinewater, where the forest roads turn to mud.',
    road: [[100, 0, 0], [80, 3, 10], [100, 0, -10], [90, -5, 0], [60, 0, 0], [80, 5, 0], [120, 0, 20], [70, -3, -20], [90, 6, 0], [80, 0, 0, 'd'],
      [100, -4, 10, 'd'], [140, 0, -10], [60, 3, 0], [60, -3, 0], [100, 0, 25], [80, -6, -25], [100, 0, 0], [90, 4, 0], [70, -2, 15], [120, 0, -15],
      [80, 6, 0], [60, -5, 0], [120, 0, 0, 'd'], [90, -3, 0], [140, 0, 0]],
    decor: [{ k: 'cactus', every: 7, min: 1.4, max: 3 }, { k: 'rock', every: 18, min: 1.5, max: 3.2 }, { k: 'post', every: 10, min: 1.08, max: 1.08, side: 'lr', jitter: 0 }, { k: 'bale', every: 260, min: 1.15, max: 1.2 }]
  }
];
window.GAME_DEMO = true;
