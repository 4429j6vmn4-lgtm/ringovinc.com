/* Coralhold Rescue: an original team shooter by Ringov Inc.
   Five against five in a coral harbour fortress. Free the captive engineers or keep them. */
TAC.start({
  id: 'coralhold', title: 'Coralhold Rescue', mode: 'rescue', fullLevels: 3,
  tagline: 'Two engineers. One way out. First to five rounds.',
  story: 'The Reef syndicate holds two harbour engineers inside Coralhold. As rescuers, reach them, press E so they follow you, and walk them back to the green zone. Free both to win at once, or at least one before the clock runs out. As captors, guard them until the clock runs out. Earn money every round and buy better gear. Sides switch after four rounds.',
  demoEnd: 'The docks are clear. The Kelp Lab and the Lighthouse Keep still hold captives.',
  ending: 'Every engineer is home. Coralhold opens its gates to the Tide squad.',
  loseTip: 'Clear the room before you lead a captive: they cannot fight. Buy armor first.',
  allyColor: '#22d3b0', enemyColor: '#ff4f7b', teamNames: ['Tide', 'Reef'], sides: ['Rescuers', 'Captors'],
  names: ['Marlo', 'Isha', 'Coren', 'Pell', 'Nadia', 'Bruno', 'Yara', 'Teo', 'Sable', 'Quill'],
  captiveColor: '#fff6e0', captiveHat: '#ffd34d',
  gunColor: '#22d3b0', glow: '#9dfcff', tracer: '#d8fffa', hitSpark: '#ffffff',
  accentOf: (a) => a.team === 0 ? '#e8fff9' : '#ffd1dc',
  pals: {
    docks: { sky: ['#29b6f6', '#d9fbff'], fog: '#dff9ff', fogNear: 40, fogFar: 170, amb: [0.5, 0.52, 0.55], sun: [0.5, 0.8, 0.35],
      walls: [{ c: '#ff8fa3', tex: 1 }, { c: '#1fb5a8', tex: 2 }, { c: '#f4efe6', tex: 0 }, { c: '#9a6232', tex: 3 }], trim: '#ffffff',
      floor: ['#c79a66', '#bb8e5c'], path: '#f2e2c0', site: '#ff8fa3', spawnA: '#a8f0d8', spawnB: '#ffc2cf', rescue: '#6dff9a',
      vista: ['#1fb5a8', '#ff8fa3', '#f4efe6', '#2a8fd6'], ground: '#2a9fd6', floorTex: 3 },
    lab: { sky: ['#0e7fa8', '#9ff3e6'], fog: '#a9efe6', fogNear: 30, fogFar: 140, amb: [0.48, 0.55, 0.56], sun: [-0.3, 0.8, 0.5],
      walls: [{ c: '#c4e0dc', tex: 2 }, { c: '#7c5cff', tex: 2 }, { c: '#2ee6c0', tex: 1 }, { c: '#8a6a4a', tex: 3 }], trim: '#2ee6c0',
      floor: ['#a9cfca', '#9fc7c1'], path: '#7cf0d8', site: '#ff8fa3', spawnA: '#b5f5e4', spawnB: '#ffd0da', rescue: '#6dff9a',
      vista: ['#0e7fa8', '#2ee6c0', '#7c5cff', '#bff7ef'], ground: '#0e6f96' },
    keep: { sky: ['#ff7aa8', '#ffe6c4'], fog: '#ffdccc', fogNear: 40, fogFar: 170, amb: [0.56, 0.5, 0.52], sun: [0.6, 0.6, -0.4],
      walls: [{ c: '#f4efe6', tex: 1 }, { c: '#e0566e', tex: 0 }, { c: '#ffd34d', tex: 1 }, { c: '#9a6232', tex: 3 }], trim: '#e0566e',
      floor: ['#e9dcc4', '#e0d1b6'], path: '#ffd9a0', site: '#ff8fa3', spawnA: '#c2f5e0', spawnB: '#ffc6d2', rescue: '#6dff9a',
      vista: ['#e0566e', '#f4efe6', '#3a7bd5', '#ffb36b'], ground: '#3a7bd5' }
  }
});
