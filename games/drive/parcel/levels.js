/* Free demo: track 1. The full game is sold at ringovinc.com/games. */
/* Night Parcel routes. road: [length in segments, curve (- left, + right), hill (+ up, - down)].
   time: start clock (s); checkpoints add bonus seconds; traffic: cars on the route. */
window.GAME_LEVELS = [
  {
    name: 'Docklands', pal: 'dock', time: 22, checkpoints: 3, bonus: 14, traffic: 16, seed: 21,
    outro: 'Parcel dropped at the harbour office. Next stop: the hills of Uptown.',
    road: [[120, 0, 0], [120, 2, 0], [80, 0, 10], [120, -2, 0], [150, 0, -10], [100, 3, 0], [120, 0, 0], [100, -3, 5], [150, 0, 0], [120, 2, -5],
      [100, 0, 0], [140, -2, 0], [100, 0, 15], [120, 3, 0], [150, 0, -15], [100, -2, 0], [120, 0, 0], [100, 2, 0], [160, 0, 0], [120, -3, 0], [160, 0, 0]],
    decor: [{ k: 'lamp', every: 8, min: 1.15, max: 1.2, side: 'lr', jitter: 0 }, { k: 'blockA', every: 9, min: 1.7, max: 2.6 }, { k: 'blockB', every: 13, min: 1.8, max: 2.8 },
      { k: 'boardB', every: 90, min: 1.4, max: 1.6 }, { k: 'boardC', every: 120, min: 1.4, max: 1.6 }, { k: 'cone', every: 160, min: 1.1, max: 1.3 }]
  }
];
window.GAME_DEMO = true;
