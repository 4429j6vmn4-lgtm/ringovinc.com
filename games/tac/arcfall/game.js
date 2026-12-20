/* Arcfall Arena: an original free-for-all shooter by Ringov Inc.
   Eight fighters in floating sky arenas. Every kill hands you the next weapon; win with the knife. */
TAC.start({
  id: 'arcfall', title: 'Arcfall Arena', mode: 'ladder', fullLevels: 3,
  tagline: 'Eight fighters. Six weapons. Finish with the knife.',
  story: 'Every fighter climbs the same weapon ladder: rifle, SMG, shotgun, Longshot, sidearm and finally the knife. Three kills with a weapon move you up a step. The first fighter to land a knife kill wins the arena. You come back two seconds after you go down.',
  ladderIntro: 'Three kills per weapon. Win with the knife.',
  demoEnd: 'Arcfall Courtyard won. The Prism Foundry and the Crown Garden are still to climb.',
  ending: 'Three arenas, three ladders, one champion of Arcfall.',
  loseTip: 'Keep moving between cover, use the Longshot scope (right click), and save the knife for close corners.',
  ladder: ['rifle', 'smg', 'shotgun', 'marks', 'pistol', 'knife'], killsPerLevel: 3,
  allyColor: '#b06bff', enemyColor: '#ff5a5a', teamNames: ['You', 'Rivals'], sides: ['Fighters', 'Fighters'],
  ffaColors: ['#b06bff', '#ff8a2a', '#3a8cff', '#ff3d8b', '#7dff8a', '#ffd34d', '#34e0ff', '#f3f0ea'],
  names: ['Nyx', 'Corvo', 'Petra', 'Zed', 'Aurel', 'Mika', 'Senna', 'Oberon', 'Lark'],
  gunColor: '#b06bff', glow: '#7dff8a', tracer: '#f1d8ff', hitSpark: '#ffffff',
  accentOf: () => '#fff0b0',
  pals: {
    court: { sky: ['#6b5bff', '#ffc0ea'], fog: '#f6c8ef', fogNear: 35, fogFar: 160, amb: [0.55, 0.5, 0.58], sun: [0.4, 0.8, 0.4],
      walls: [{ c: '#efe6ff', tex: 1 }, { c: '#8a6cff', tex: 2 }, { c: '#ffd86b', tex: 1 }, { c: '#c4885a', tex: 3 }], trim: '#ffd86b',
      floor: ['#e8f7e0', '#dcefd2'], path: '#c6a8ff', site: '#ff8fa3', vista: ['#8a6cff', '#ff9ee0', '#efe6ff', '#6bd8ff'], ground: '#7a6bd6', floorTex: 6 },
    foundry: { sky: ['#ff5f3d', '#ffd9a0'], fog: '#ffcfa0', fogNear: 30, fogFar: 140, amb: [0.56, 0.48, 0.46], sun: [-0.5, 0.7, 0.4],
      walls: [{ c: '#4a4f6a', tex: 2 }, { c: '#ff7a2f', tex: 2 }, { c: '#36e2ff', tex: 1 }, { c: '#8a5a3a', tex: 3 }], trim: '#ffb02f',
      floor: ['#6c7290', '#646a86'], path: '#ffb02f', site: '#ff8fa3', vista: ['#ff7a2f', '#4a4f6a', '#36e2ff', '#ffd36b'], ground: '#3a3f58' },
    garden: { sky: ['#1fb4ff', '#e4ffd6'], fog: '#e2fbe0', fogNear: 40, fogFar: 170, amb: [0.5, 0.55, 0.5], sun: [0.3, 0.85, -0.4],
      walls: [{ c: '#fff6e0', tex: 1 }, { c: '#3fbf6a', tex: 6 }, { c: '#ffcf3d', tex: 1 }, { c: '#b87a44', tex: 3 }], trim: '#ffcf3d',
      floor: ['#bfe8a0', '#b3df93'], path: '#ffe6a8', site: '#ff8fa3', vista: ['#3fbf6a', '#fff6e0', '#ffcf3d', '#7fd0ff'], ground: '#5fae4a', floorTex: 6 }
  }
});
