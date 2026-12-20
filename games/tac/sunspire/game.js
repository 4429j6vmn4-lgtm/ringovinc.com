/* Sunspire Siege: an original team shooter by Ringov Inc.
   Five against five in a sun-baked temple city. Plant the sun charge or stop it. */
TAC.start({
  id: 'sunspire', title: 'Sunspire Siege', mode: 'defuse', fullLevels: 3,
  tagline: 'Five on five. One charge. First to five rounds.',
  story: 'The Ember squad and the Azure squad fight over the sun-towers of Sunspire. On attack, carry the sun charge to site A or B and plant it. On defence, hold both sites and defuse it. Earn money every round and buy better gear. Sides switch after four rounds.',
  demoEnd: 'Sunspire Plaza taken. The Lantern Market and the Skybridge Temple are still to fight for.',
  ending: 'Three maps, three wins. The sun-towers of Sunspire belong to the Ember squad.',
  loseTip: 'Buy armor first, walk (Shift) to aim steadily, and stay near your team.',
  allyColor: '#ff8a2a', enemyColor: '#3a8cff', teamNames: ['Ember', 'Azure'], sides: ['Raiders', 'Wardens'],
  names: ['Kestrel', 'Juno', 'Brask', 'Tamsin', 'Okoro', 'Vale', 'Mirela', 'Dace', 'Rook', 'Ilsa'],
  bombName: 'Sun charge', bombColor: '#ffd23d', bombTime: 40, defuseTime: 5,
  gunColor: '#ff8a2a', glow: '#ffe36b', tracer: '#ffe9a8', hitSpark: '#ffffff',
  accentOf: (a) => a.team === 0 ? '#ffd23d' : '#bfe3ff',
  pals: {
    plaza: { sky: ['#3f9cff', '#cdeaff'], fog: '#d9efff', fogNear: 40, fogFar: 170, amb: [0.52, 0.5, 0.5], sun: [0.5, 0.85, 0.3],
      walls: [{ c: '#e9b86c', tex: 0 }, { c: '#35c6bd', tex: 2 }, { c: '#f2c14e', tex: 1 }, { c: '#b9773e', tex: 3 }], trim: '#fff0c8',
      floor: ['#f0d7a4', '#e8cc93'], path: '#d2a56b', site: '#ff9a6b', siteMark: '#ffffff', spawnA: '#ffd9a8', spawnB: '#b8dcff',
      vista: ['#e6a85a', '#f2c14e', '#d98d4a', '#35c6bd'], ground: '#e3c38c' },
    market: { sky: ['#ff8f6b', '#ffe0b8'], fog: '#ffd8b0', fogNear: 35, fogFar: 150, amb: [0.55, 0.48, 0.48], sun: [-0.4, 0.7, 0.5],
      walls: [{ c: '#d98a5a', tex: 0 }, { c: '#7d5bd6', tex: 2 }, { c: '#ffcf5a', tex: 1 }, { c: '#a8653a', tex: 3 }], trim: '#ffd36b',
      floor: ['#e7c79c', '#dfbb8d'], path: '#c88f5a', site: '#ff6f8a', siteMark: '#fff3d0', spawnA: '#ffd2a0', spawnB: '#c9b8ff',
      vista: ['#c0704a', '#7d5bd6', '#ffb86b', '#e05a7a'], ground: '#d9b080' },
    temple: { sky: ['#2a6bff', '#a8f0ff'], fog: '#c8f3ff', fogNear: 45, fogFar: 190, amb: [0.5, 0.52, 0.56], sun: [0.3, 0.9, -0.4],
      walls: [{ c: '#f4ead2', tex: 1 }, { c: '#2fb5a0', tex: 2 }, { c: '#ffc843', tex: 1 }, { c: '#b5763a', tex: 3 }], trim: '#ffc843',
      floor: ['#f7efdc', '#eee3c9'], path: '#4fd1c5', site: '#ff8f5a', siteMark: '#ffffff', spawnA: '#ffe0b8', spawnB: '#bfe8ff',
      vista: ['#f4ead2', '#2fb5a0', '#ffc843', '#9ad8ff'], ground: '#e9dcbc' }
  }
});
