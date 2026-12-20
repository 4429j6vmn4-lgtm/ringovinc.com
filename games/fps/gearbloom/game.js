/* Gearbloom: an original first-person game by Ringov Inc.
   A clockwork greenhouse, rogue garden machines, a seed scatter that regrows its ammo,
   and brass gears to collect before the great clock door will open. */
(function () {
  'use strict';
  const R = FPS.rng;

  function ivy(g, w, h, seed, amount) {
    const r = R(seed);
    for (let i = 0; i < amount; i++) {
      let x = r() * w, y = 0; g.strokeStyle = '#2f6b2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y);
      const len = 12 + r() * 40;
      for (let k = 0; k < len; k += 4) { x += (r() - 0.5) * 5; y += 4; g.lineTo(x, y); }
      g.stroke();
      for (let k = 0; k < len; k += 7) { g.fillStyle = r() < 0.5 ? '#4f9a3a' : '#6dbb4a'; g.beginPath(); g.ellipse(x + (r() - 0.5) * 8, k + r() * 4, 3, 2, r() * 3, 0, 7); g.fill(); }
    }
  }
  function cog(g, cx, cy, r, teeth, col) {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * Math.PI * 2, rr = i % 2 ? r : r * 0.78; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx, cy, r * 0.3, 0, 7); g.fill();
  }

  const walls = {
    '#': (g, w, h) => {
      const r = R(21); g.fillStyle = '#5a3a2a'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = -((y / 8) % 2) * 8; x < w; x += 16) {
        const v = 110 + r() * 40; g.fillStyle = 'rgb(' + (v + 40) + ',' + (v * 0.55) + ',' + (v * 0.4) + ')'; g.fillRect(x + 1, y + 1, 14, 6);
      }
      ivy(g, w, h, 4, 3);
    },
    'A': (g, w, h) => {
      g.fillStyle = '#a7d7a0'; g.fillRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, 'rgba(255,255,255,.55)'); grd.addColorStop(0.5, 'rgba(160,220,170,.1)'); grd.addColorStop(1, 'rgba(255,255,255,.3)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b08d3c'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h); g.fillRect(0, h / 2 - 1, w, 3);
      ivy(g, w, h, 9, 2);
    },
    'B': (g, w, h) => {
      g.fillStyle = '#3a2c1c'; g.fillRect(0, 0, w, h);
      cog(g, 18, 20, 16, 10, '#c9a14a'); cog(g, 46, 40, 18, 12, '#b08d3c'); cog(g, 14, 52, 10, 8, '#e0bd62');
      g.fillStyle = 'rgba(255,240,200,.25)'; g.fillRect(0, 0, w, 2);
    },
    'D': (g, w, h) => {
      g.fillStyle = '#7a4f2a'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 10) { g.fillStyle = x % 20 ? '#6b4423' : '#87592f'; g.fillRect(x, 0, 9, h); }
      g.fillStyle = '#c9a14a'; g.fillRect(0, 10, w, 4); g.fillRect(0, h - 14, w, 4); g.beginPath(); g.arc(w - 12, h / 2, 3, 0, 7); g.fill();
    },
    'L': (g, w, h) => {
      g.fillStyle = '#1f2a24'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3c4a42'; for (let x = 4; x < w; x += 8) g.fillRect(x, 0, 3, h);
      g.fillStyle = '#c9a14a'; g.fillRect(w / 2 - 7, h / 2 - 6, 14, 14); g.fillStyle = '#1f2a24'; g.beginPath(); g.arc(w / 2, h / 2, 2.5, 0, 7); g.fill(); g.fillRect(w / 2 - 1, h / 2, 2, 6);
    },
    'X': (g, w, h) => {
      g.fillStyle = '#3a2c1c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3e6c4'; g.beginPath(); g.arc(w / 2, h / 2, 24, 0, 7); g.fill();
      g.strokeStyle = '#c9a14a'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#3a2c1c'; g.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 19, h / 2 + Math.sin(a) * 19); g.lineTo(w / 2 + Math.cos(a) * 22, h / 2 + Math.sin(a) * 22); g.stroke(); }
      g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, h / 2 - 15); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 10, h / 2 + 4); g.stroke();
    }
  };

  function beetle(phase, mode) {
    return (g) => {
      const cx = 32, cy = 46;
      if (mode === 'dead') { g.fillStyle = '#6b4423'; g.beginPath(); g.ellipse(cx, 58, 20, 5, 0, 0, 7); g.fill(); cog(g, cx - 8, 56, 5, 6, '#c9a14a'); cog(g, cx + 9, 57, 4, 6, '#b08d3c'); return; }
      g.strokeStyle = '#2a1d10'; g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const o = (phase ? 1 : -1) * (i % 2 ? 3 : -3); g.beginPath(); g.moveTo(cx - 10, cy + 4); g.lineTo(cx - 22, cy + 8 + o + i * 2); g.lineTo(cx - 24, 63); g.stroke(); g.beginPath(); g.moveTo(cx + 10, cy + 4); g.lineTo(cx + 22, cy + 8 - o + i * 2); g.lineTo(cx + 24, 63); g.stroke(); }
      g.fillStyle = mode === 'hurt' ? '#ffd9a0' : '#a0521f'; g.beginPath(); g.ellipse(cx, cy, 20, 15, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 20, cy, 40, 6);
      g.fillStyle = '#c96f2c'; g.beginPath(); g.ellipse(cx - 5, cy - 6, 6, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#3a2c1c'; g.fillRect(cx - 1, cy - 15, 2, 21);
      for (const x of [-12, -4, 4, 12]) { g.fillStyle = '#e0bd62'; g.beginPath(); g.arc(cx + x, cy + 3, 1.5, 0, 7); g.fill(); }
      g.strokeStyle = '#c9a14a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 6, cy - 12); g.lineTo(cx - 12, cy - 22); g.moveTo(cx + 6, cy - 12); g.lineTo(cx + 12, cy - 22); g.stroke();
      g.fillStyle = mode === 'atk' ? '#ff4d2e' : '#ffd34d'; g.fillRect(cx - 9, cy - 1, 4, 3); g.fillRect(cx + 5, cy - 1, 4, 3);
    };
  }
  function pruner(phase, mode) {
    return (g) => {
      const cx = 32, cy = 28;
      if (mode === 'dead') { g.strokeStyle = '#9aa3ad'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 60); g.lineTo(34, 54); g.moveTo(30, 62); g.lineTo(50, 56); g.stroke(); return; }
      // propeller
      g.fillStyle = 'rgba(200,200,200,.7)'; g.fillRect(cx - (phase ? 18 : 6), 6, phase ? 36 : 12, 3); g.fillStyle = '#3a2c1c'; g.fillRect(cx - 1, 6, 3, 8);
      g.fillStyle = mode === 'hurt' ? '#fff' : '#b08d3c'; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill();
      g.fillStyle = '#3a2c1c'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); g.fillStyle = mode === 'atk' ? '#ff4d2e' : '#3dff8a'; g.beginPath(); g.arc(cx, cy, 2.5, 0, 7); g.fill();
      // shears
      const open = mode === 'atk' ? 0.6 : 0.25;
      g.strokeStyle = '#c4ccd6'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx - 14 * Math.sin(open) - 2, cy + 30); g.stroke();
      g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx + 14 * Math.sin(open) + 2, cy + 30); g.stroke();
    };
  }
  function sprinkler(phase, mode) {
    return (g) => {
      if (mode === 'dead') { g.fillStyle = '#4a5560'; g.fillRect(14, 54, 36, 10); g.fillStyle = '#39a0ff'; g.beginPath(); g.ellipse(32, 62, 26, 3, 0, 0, 7); g.fill(); return; }
      g.fillStyle = '#4a5560'; g.fillRect(24, 30, 16, 34); g.fillStyle = '#6b7783'; g.fillRect(18, 56, 28, 8);
      g.fillStyle = mode === 'hurt' ? '#fff' : '#c9a14a'; g.beginPath(); g.arc(32, 26, 10, 0, 7); g.fill();
      g.save(); g.translate(32, 26); g.rotate(phase ? 0.6 : -0.6); g.fillStyle = '#6b7783'; g.fillRect(-18, -2, 36, 4); g.restore();
      if (mode === 'atk' || phase) { g.fillStyle = 'rgba(57,160,255,.8)'; for (let i = 0; i < 6; i++) g.fillRect(8 + i * 9, 14 + (i % 2) * 4, 3, 3); }
      g.fillStyle = '#ff4d2e'; g.fillRect(30, 36, 4, 4);
    };
  }

  const sprites = {
    b0: beetle(0), b1: beetle(1), bH: beetle(0, 'hurt'), bA: beetle(1, 'atk'), bD: beetle(0, 'dead'),
    p0: pruner(0), p1: pruner(1), pH: pruner(0, 'hurt'), pA: pruner(1, 'atk'), pD: pruner(0, 'dead'),
    s0: sprinkler(0), s1: sprinkler(1), sH: sprinkler(0, 'hurt'), sA: sprinkler(1, 'atk'), sD: sprinkler(0, 'dead'),
    drop: (g) => { g.fillStyle = '#39a0ff'; g.beginPath(); g.moveTo(32, 12); g.quadraticCurveTo(48, 36, 32, 50); g.quadraticCurveTo(16, 36, 32, 12); g.fill(); g.fillStyle = '#d8eeff'; g.fillRect(27, 30, 4, 8); },
    thorn: (g) => { g.fillStyle = '#6dbb4a'; g.beginPath(); g.moveTo(32, 10); g.lineTo(42, 32); g.lineTo(32, 54); g.lineTo(22, 32); g.fill(); g.fillStyle = '#2f6b2a'; g.fillRect(30, 20, 4, 24); },
    apple: (g) => { g.fillStyle = '#d6402b'; g.beginPath(); g.arc(27, 42, 11, 0, 7); g.arc(37, 42, 11, 0, 7); g.fill(); g.fillStyle = '#5a3a2a'; g.fillRect(31, 24, 3, 9); g.fillStyle = '#4f9a3a'; g.beginPath(); g.ellipse(39, 28, 7, 3, -0.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(24, 36, 4, 5); },
    pouch: (g) => { g.fillStyle = '#b5894f'; g.beginPath(); g.moveTo(20, 30); g.quadraticCurveTo(14, 60, 32, 60); g.quadraticCurveTo(50, 60, 44, 30); g.fill(); g.fillStyle = '#7a4f2a'; g.fillRect(22, 26, 20, 5); g.fillStyle = '#6dbb4a'; for (let i = 0; i < 5; i++) g.fillRect(24 + i * 4, 20 + (i % 2) * 3, 3, 6); },
    key: (g) => { g.strokeStyle = '#e0bd62'; g.lineWidth = 4; g.beginPath(); g.arc(24, 40, 7, 0, 7); g.stroke(); g.fillStyle = '#e0bd62'; g.fillRect(30, 38, 20, 4); g.fillRect(44, 42, 3, 6); g.fillRect(38, 42, 3, 5); },
    gear: (g) => { cog(g, 32, 40, 16, 10, '#e0bd62'); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(24, 30, 4, 4); }
  };

  const enemies = {
    E: { hp: 5, speed: 1.9, dmg: 9, rate: 1, melee: true, score: 100, scale: 0.6, frames: { walk: ['b0', 'b1'], hurt: 'bH', atk: 'bA', dead: 'bD' }, animRate: 8 },
    F: { hp: 4, speed: 1.6, dmg: 7, rate: 1.4, range: 9, proj: 'thorn', projSpeed: 6.5, score: 130, scale: 0.55, float: 0.35, keep: 3, frames: { walk: ['p0', 'p1'], hurt: 'pH', atk: 'pA', dead: 'pD' }, animRate: 12 },
    T: { hp: 10, speed: 0, dmg: 8, rate: 1.1, range: 10, proj: 'drop', projSpeed: 5, score: 200, scale: 0.85, sight: 10, corpse: true, frames: { walk: ['s0', 's1'], hurt: 'sH', atk: 'sA', dead: 'sD' }, animRate: 3 }
  };
  const items = {
    H: { sprite: 'apple', hp: 20, msg: 'Apple +20', scale: 0.32, mapColor: '#d6402b' },
    M: { sprite: 'pouch', ammo: 15, msg: 'Seed pouch +15', scale: 0.38, mapColor: '#6dbb4a' },
    K: { sprite: 'key', key: true, msg: 'Brass key', scale: 0.38, bob: true, mapColor: '#e0bd62' },
    G: { sprite: 'gear', special: true, score: 150, scale: 0.4, bob: true, mapColor: '#ffd34d' }
  };

  function drawScatter(ctx, W, H, s) {
    const bx = W * 0.58 + Math.cos(s.bob * 0.5) * 4, by = H * 0.7 + Math.abs(Math.sin(s.bob)) * 4 + s.recoil * 10;
    if (s.flash > 0.05) {
      const r = R((s.time * 1000) | 0);
      for (let i = 0; i < 18; i++) { const t = 1 - s.flash + r() * 0.3, ang = (r() - 0.5) * 0.9; ctx.fillStyle = r() < 0.5 ? '#6dbb4a' : '#e0bd62'; ctx.fillRect(bx + 24 + (W / 2 - bx - 24) * t + Math.sin(ang) * 60 * t, by - 16 + (H / 2 - by + 16) * t + Math.cos(ang * 3) * 20 * t, 3, 3); }
      ctx.fillStyle = 'rgba(255,240,200,' + s.flash * 0.6 + ')'; ctx.beginPath(); ctx.arc(bx + 24, by - 18, 12 * s.flash + 4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.moveTo(bx + 10, H); ctx.lineTo(bx + 18, by + 10); ctx.lineTo(bx + 46, by + 10); ctx.lineTo(bx + 60, H); ctx.fill();
    ctx.fillStyle = '#b08d3c'; ctx.fillRect(bx + 16, by - 8, 18, 22);
    ctx.fillStyle = '#e0bd62'; ctx.beginPath(); ctx.moveTo(bx + 14, by - 8); ctx.lineTo(bx + 8, by - 26); ctx.lineTo(bx + 42, by - 26); ctx.lineTo(bx + 36, by - 8); ctx.fill();
    ctx.fillStyle = '#3a2c1c'; ctx.beginPath(); ctx.ellipse(bx + 25, by - 25, 16, 4, 0, 0, 7); ctx.fill();
    cog(ctx, bx + 44, by + 2, 7, 8, '#c9a14a');
    ctx.fillStyle = '#6dbb4a'; ctx.fillRect(bx + 18, by + 18, 28 * Math.min(1, s.g.p.ammo / 30), 3);
  }

  const sounds = {
    shoot: { noise: true, d: 0.14, vol: 0.22, filter: 1400 },
    hit: { type: 'square', f0: 700, f1: 500, d: 0.05, vol: 0.1 },
    kill: { type: 'triangle', f0: 1200, f1: 2400, d: 0.25, vol: 0.2 },
    hurt: { type: 'sawtooth', f0: 200, f1: 80, d: 0.2, vol: 0.25 },
    pickup: { type: 'triangle', f0: 880, f1: 1320, d: 0.15, vol: 0.22 },
    door: { type: 'square', f0: 90, f1: 60, d: 0.35, vol: 0.15, filter: 600 },
    deny: { type: 'square', f0: 130, d: 0.18, vol: 0.18 },
    empty: { type: 'triangle', f0: 200, d: 0.06, vol: 0.12 },
    enemyShot: { noise: true, d: 0.1, vol: 0.1, filter: 2500, filterType: 'bandpass' },
    bite: { type: 'square', f0: 2200, f1: 1800, d: 0.05, vol: 0.12 },
    exit: { type: 'sine', f0: 392, f1: 784, d: 0.8, vol: 0.3 },
    die: { type: 'triangle', f0: 300, f1: 50, d: 1, vol: 0.3 }
  };

  let tick = null;
  FPS.start({
    id: 'gearbloom', title: 'Gearbloom', fullLevels: 3,
    tagline: 'Collect the gears. Restart the great clock.',
    story: 'The clockwork greenhouse ran its garden machines for a hundred years, until the great clock stopped. Now the beetles bite and the sprinklers shoot. Your seed scatter regrows its own ammo. Collect every brass gear and open the clock door.',
    demoEnd: 'The Potting Wing is ticking again. The Glasshouse Maze and the Clock Tower still need their gears.',
    ending: 'The last gear clicks into place. The great clock starts, the machines go back to watering the plants, and the greenhouse is peaceful again.',
    deathKicker: 'Pruned', deathTitle: 'Back to the potting shed',
    keyName: 'Keys', lockedMsg: 'An iron gate. It needs a brass key.',
    palette: { ceilTop: '#a8d8c0', ceilBot: '#e8f2d8', floorTop: '#5a6b3a', floorBot: '#3a2c1c', fog: '#cfe3c8', fogDist: 14 },
    walls, sprites, enemies, items, sounds,
    meter: { label: 'Gears', color: 'linear-gradient(90deg,#b08d3c,#ffd34d)', get: (g) => g.data.total ? g.data.got / g.data.total : 1 },
    weapon: { verb: 'scatter seeds', ammoName: 'Seeds', ammoStart: 20, ammoMax: 30, ammoPer: 1, regen: 0.9, cooldown: 0.55, auto: true, dmg: 1.1, pellets: 6, spread: 0.07, range: 9, flash: 0.7, noise: 8, emptyMsg: 'Seeds are regrowing...', draw: drawScatter },
    hooks: {
      init(g) { g.data.got = 0; g.data.total = g.ents.filter((e) => e.kind === 'item' && e.ch === 'G').length; },
      onPickup(g, api, e) { if (e.ch === 'G') { g.data.got++; api.say(g.data.got < g.data.total ? 'Gear ' + g.data.got + ' of ' + g.data.total : 'All gears found. Open the clock door.', 2); } },
      canExit: (g) => g.data.got < g.data.total ? 'The clock needs ' + (g.data.total - g.data.got) + ' more gear' + (g.data.total - g.data.got > 1 ? 's' : '') + '.' : true,
      status: (g) => ' · Gears ' + g.data.got + '/' + g.data.total,
      music(api, on) {
        clearInterval(tick); tick = null;
        if (on) { let n = 0; tick = setInterval(() => { if (api.state === 'play') FPS.audio.play({ type: 'square', f0: n++ % 2 ? 2400 : 1800, d: 0.025, vol: 0.035 }); }, 500); }
      }
    }
  });
})();
