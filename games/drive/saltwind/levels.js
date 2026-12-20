/* Free demo: track 1. The full game is sold at ringovinc.com/games. */
/* Saltwind GP circuits. road: [length in segments, curve (- left, + right), hill (+ up, - down)].
   laps, rivals, pace (rival speed, share of top speed), need: finish place needed to go through. */
window.GAME_LEVELS = [
  {
    name: 'Cape Ribbon', pal: 'cape', laps: 3, rivals: 5, pace: 0.92, need: 3, seed: 14,
    outro: 'Through to the next round. The Vineyard Ring is all hills and blind crests.',
    road: [[120, 0, 0], [100, 3, 0], [80, 0, 10], [120, -4, 0], [100, 0, -10], [90, 6, 0], [140, 0, 0], [100, -2, 15], [80, 0, -15], [120, 5, 0], [100, 0, 0], [90, -5, 0], [120, 0, 0]],
    decor: [{ k: 'palm', every: 9, min: 1.5, max: 2.6 }, { k: 'tyres', every: 40, min: 1.25, max: 1.35 }, { k: 'stand', every: 400, min: 1.6, max: 1.6, side: 'l', from: 0, to: 0.08 },
      { k: 'bannerA', every: 70, min: 1.2, max: 1.2, side: 'r' }, { k: 'bannerB', every: 110, min: 1.2, max: 1.2, side: 'l' }, { k: 'lighthouse', every: 500, min: 3, max: 3.5, side: 'r', from: 0.4 }]
  }
];
window.GAME_DEMO = true;
