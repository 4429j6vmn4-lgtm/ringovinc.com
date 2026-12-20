/* Rimewatch Station: an original first-person game by Ringov Inc.
   Polar research station, frost machines, a heat lance and a body-warmth meter. */
(function () {
  'use strict';
  const R = FPS.rng;

  function panel(g, w, h, base, seed) {
    const r = R(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.05) + ')'; g.fillRect(r() * w, r() * h, 1, 1); }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h / 2 - 1); g.strokeRect(1, h / 2, w - 2, h / 2 - 1);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(2, 2, w - 4, 1); g.fillRect(2, h / 2 + 1, w - 4, 1);
    g.fillStyle = '#8a97a8'; for (const [x, y] of [[5, 5], [w - 6, 5], [5, h / 2 + 4], [w - 6, h / 2 + 4], [5, h - 6], [w - 6, h - 6]]) g.fillRect(x, y, 2, 2);
    // frost creeping up from the floor
    for (let x = 0; x < w; x++) {
      const f = 6 + Math.sin(x * 0.4 + seed) * 3 + r() * 5;
      const grd = g.createLinearGradient(0, h - f, 0, h); grd.addColorStop(0, 'rgba(220,245,255,0)'); grd.addColorStop(1, 'rgba(225,245,255,.9)');
      g.fillStyle = grd; g.fillRect(x, h - f, 1, f);
    }
  }

  const walls = {
    '#': (g, w, h) => panel(g, w, h, '#3c4a5e', 3),
    'A': (g, w, h) => {
      const r = R(11), grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#9fe3f5'); grd.addColorStop(0.5, '#4fb3d6'); grd.addColorStop(1, '#7fd4ef');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1;
      for (let i = 0; i < 7; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 22; y += (r() - 0.5) * 22; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,255,' + r() * 0.5 + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
    },
    'B': (g, w, h) => {
      panel(g, w, h, '#2b3442', 5);
      g.fillStyle = '#0b1622'; g.fillRect(8, 10, 48, 24);
      g.fillStyle = '#39d2ff'; for (let i = 0; i < 5; i++) g.fillRect(11, 13 + i * 4, 10 + ((i * 17) % 30), 2);
      g.fillStyle = '#ff7a3d'; g.fillRect(46, 14, 6, 6);
      g.fillStyle = '#56606f'; g.fillRect(8, 38, 48, 6); g.fillStyle = '#9fb0c4'; for (let i = 0; i < 6; i++) g.fillRect(10 + i * 8, 39, 5, 3);
    },
    'D': (g, w, h) => {
      g.fillStyle = '#5b6370'; g.fillRect(0, 0, w, h);
      for (let i = -h; i < w; i += 12) { g.fillStyle = '#f2b705'; g.beginPath(); g.moveTo(i, h); g.lineTo(i + 6, h); g.lineTo(i + 6 + 14, h - 14); g.lineTo(i + 14, h - 14); g.fill(); }
      g.fillStyle = '#2a2f37'; g.fillRect(0, h - 14, w, 1); g.fillRect(w / 2 - 1, 0, 2, h - 14);
      g.fillStyle = '#3ddc84'; g.fillRect(w / 2 - 4, 18, 8, 4);
    },
    'L': (g, w, h) => {
      g.fillStyle = '#4a4f59'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7a2230'; g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#ff4757'; g.fillRect(w / 2 - 6, h / 2 - 8, 12, 16); g.fillStyle = '#2a0a10'; g.fillRect(w / 2 - 2, h / 2 - 3, 4, 7);
      g.fillStyle = '#ffd34d'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('CARD', w / 2, 16);
    },
    'X': (g, w, h) => {
      g.fillStyle = '#26303b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0e1a14'; g.beginPath(); g.arc(w / 2, h / 2 + 4, 22, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3ddc84'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#3ddc84'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('AIRLOCK', w / 2, 12);
      g.beginPath(); g.moveTo(w / 2 - 8, h / 2 + 4); g.lineTo(w / 2 + 8, h / 2 + 4); g.lineTo(w / 2, h / 2 + 14); g.fill();
    }
  };

  function sentry(phase, mode) {
    return (g, w, h) => {
      const cx = w / 2, cy = 26 + phase * 2;
      const body = mode === 'dead' ? '#9fb7c4' : '#bfefff';
      g.fillStyle = 'rgba(120,220,255,.35)'; g.beginPath(); g.ellipse(cx, 60, 14, 3, 0, 0, Math.PI * 2); g.fill();
      if (mode === 'dead') {
        g.fillStyle = body; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(10 + i * 8, 62); g.lineTo(14 + i * 8, 48 + (i % 3) * 4); g.lineTo(18 + i * 8, 62); g.fill(); }
        return;
      }
      // crystal body
      g.fillStyle = body; g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 16, cy); g.lineTo(cx, cy + 22); g.lineTo(cx - 16, cy); g.closePath(); g.fill();
      g.fillStyle = '#7fd4ef'; g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 16, cy); g.lineTo(cx, cy); g.closePath(); g.fill();
      g.fillStyle = '#5ab8de'; g.beginPath(); g.moveTo(cx, cy + 22); g.lineTo(cx - 16, cy); g.lineTo(cx, cy); g.closePath(); g.fill();
      // fins
      g.fillStyle = '#e8fbff'; const s = phase ? 4 : 0;
      g.beginPath(); g.moveTo(cx - 16, cy); g.lineTo(cx - 28, cy - 8 - s); g.lineTo(cx - 20, cy + 4); g.fill();
      g.beginPath(); g.moveTo(cx + 16, cy); g.lineTo(cx + 28, cy - 8 - s); g.lineTo(cx + 20, cy + 4); g.fill();
      // eye
      g.fillStyle = mode === 'atk' ? '#ffffff' : '#0b2a3a'; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = mode === 'atk' ? '#39d2ff' : '#39d2ff'; g.beginPath(); g.arc(cx, cy, mode === 'atk' ? 4 : 2.5, 0, Math.PI * 2); g.fill();
    };
  }
  function mite(phase, mode) {
    return (g, w, h) => {
      const cx = w / 2, cy = 50;
      if (mode === 'dead') { g.fillStyle = '#a9c4d1'; g.beginPath(); g.ellipse(cx, 58, 18, 5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e8fbff'; g.fillRect(cx - 10, 54, 6, 3); g.fillRect(cx + 5, 55, 5, 3); return; }
      g.strokeStyle = '#d7f4ff'; g.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const o = (phase ? 1 : -1) * (i % 2 ? 3 : -3);
        g.beginPath(); g.moveTo(cx - 8, cy + 2); g.lineTo(cx - 20, cy - 2 + i * 5 + o); g.lineTo(cx - 24, 62); g.stroke();
        g.beginPath(); g.moveTo(cx + 8, cy + 2); g.lineTo(cx + 20, cy - 2 + i * 5 - o); g.lineTo(cx + 24, 62); g.stroke();
      }
      g.fillStyle = '#8fd8f0'; g.beginPath(); g.ellipse(cx, cy, 15, 11, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8fbff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - 10 + i * 6, cy - 8); g.lineTo(cx - 7 + i * 6, cy - 18 - (i % 2) * 4); g.lineTo(cx - 4 + i * 6, cy - 8); g.fill(); }
      g.fillStyle = mode === 'atk' ? '#ff7a3d' : '#163447'; g.fillRect(cx - 7, cy - 2, 4, 4); g.fillRect(cx + 3, cy - 2, 4, 4);
    };
  }
  function warden(phase, mode) {
    return (g, w, h) => {
      const cx = w / 2;
      if (mode === 'dead') { g.fillStyle = '#9fb7c4'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(4 + i * 7, 63); g.lineTo(8 + i * 7, 40 + (i % 3) * 6); g.lineTo(12 + i * 7, 63); g.fill(); } return; }
      g.fillStyle = '#5ab8de'; g.fillRect(cx - 18, 30, 36, 30);
      g.fillStyle = '#bfefff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(cx - 22 + i * 11, 32); g.lineTo(cx - 17 + i * 11, 4 + (i % 2) * 8 + phase * 2); g.lineTo(cx - 12 + i * 11, 32); g.fill(); }
      g.fillStyle = '#e8fbff'; g.fillRect(cx - 26, 36, 8, 18); g.fillRect(cx + 18, 36, 8, 18);
      g.fillStyle = mode === 'atk' ? '#ffffff' : '#0b2a3a'; g.fillRect(cx - 12, 40, 24, 8);
      g.fillStyle = '#39d2ff'; g.fillRect(cx - 9 + phase * 4, 42, 6, 4); g.fillRect(cx + 3 - phase * 4, 42, 6, 4);
      g.fillStyle = '#2d6f8c'; g.fillRect(cx - 18, 56, 36, 4);
    };
  }

  const sprites = {
    s0: sentry(0), s1: sentry(1), sH: sentry(0, 'hurt'), sA: sentry(1, 'atk'), sD: sentry(0, 'dead'),
    m0: mite(0), m1: mite(1), mH: mite(0, 'hurt'), mA: mite(1, 'atk'), mD: mite(0, 'dead'),
    w0: warden(0), w1: warden(1), wH: warden(0, 'hurt'), wA: warden(1, 'atk'), wD: warden(0, 'dead'),
    shard: (g, w, h) => { g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(32, 12); g.lineTo(44, 32); g.lineTo(32, 52); g.lineTo(20, 32); g.fill(); g.fillStyle = '#39d2ff'; g.fillRect(28, 28, 8, 8); },
    heal: (g) => { g.fillStyle = '#f3f0ea'; g.fillRect(14, 30, 36, 30); g.fillStyle = '#2bb673'; g.fillRect(28, 34, 8, 22); g.fillRect(21, 41, 22, 8); g.fillStyle = '#c9c4bc'; g.fillRect(14, 56, 36, 4); },
    fuel: (g) => { g.fillStyle = '#ff7a3d'; g.fillRect(22, 24, 20, 36); g.fillStyle = '#ffd34d'; g.fillRect(25, 30, 14, 4); g.fillRect(25, 44, 14, 4); g.fillStyle = '#5b6370'; g.fillRect(26, 18, 12, 6); g.fillStyle = '#fff3c4'; g.fillRect(24, 26, 3, 30); },
    card: (g) => { g.fillStyle = '#ffd34d'; g.fillRect(18, 34, 28, 18); g.fillStyle = '#7a5a00'; g.fillRect(18, 38, 28, 4); g.fillStyle = '#fff'; g.fillRect(22, 45, 10, 3); },
    heater: (g) => {
      g.fillStyle = '#5b6370'; g.fillRect(20, 14, 24, 50); g.fillStyle = '#2a2f37'; g.fillRect(22, 18, 20, 40);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ff7a3d' : '#ffb03d'; g.fillRect(24, 20 + i * 6, 16, 3); }
      g.fillStyle = 'rgba(255,140,60,.5)'; g.fillRect(16, 10, 32, 4);
    }
  };

  const enemies = {
    E: { hp: 6, speed: 1.1, dmg: 7, rate: 1.7, range: 11, proj: 'shard', projSpeed: 6, score: 120, scale: 0.7, float: 0.25, keep: 3.5, frames: { walk: ['s0', 's1'], hurt: 'sH', atk: 'sA', dead: 'sD' } },
    F: { hp: 4, speed: 2.7, dmg: 6, rate: 1, melee: true, score: 80, scale: 0.55, frames: { walk: ['m0', 'm1'], hurt: 'mH', atk: 'mA', dead: 'mD' }, animRate: 9 },
    T: { hp: 60, speed: 0.8, dmg: 14, rate: 0.9, range: 14, proj: 'shard', projSpeed: 7, score: 1500, scale: 1.25, keep: 4, sight: 14, frames: { walk: ['w0', 'w1'], hurt: 'wH', atk: 'wA', dead: 'wD' } }
  };
  const items = {
    H: { sprite: 'heal', hp: 30, msg: 'Med pack +30', scale: 0.4, mapColor: '#2bb673' },
    M: { sprite: 'fuel', ammo: 60, msg: 'Fuel cell +60 heat', scale: 0.45, mapColor: '#ff7a3d' },
    K: { sprite: 'card', key: true, msg: 'Keycard', scale: 0.35, bob: true, mapColor: '#ffd34d' },
    W: { sprite: 'heater', solid: true, scale: 0.85, mapColor: '#ff3d3d' }
  };

  // weapon: the heat lance, hold to fire a beam
  function drawLance(ctx, W, H, s) {
    const bx = W * 0.62 + Math.cos(s.bob * 0.5) * 4, by = H * 0.72 + Math.abs(Math.sin(s.bob)) * 4 + s.recoil * 2;
    if (s.flash > 0.05) {
      const tx = W / 2, ty = H / 2, sx = bx + 6, sy = by - 18;
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 0 ? 'rgba(255,120,40,.55)' : k === 1 ? 'rgba(255,190,80,.8)' : '#fff6d8';
        ctx.lineWidth = [9, 5, 2][k]; ctx.beginPath(); ctx.moveTo(sx, sy);
        for (let i = 1; i <= 8; i++) { const t = i / 8; ctx.lineTo(sx + (tx - sx) * t + Math.sin(s.time * 60 + i) * (1 - t) * 3, sy + (ty - sy) * t + Math.cos(s.time * 50 + i) * (1 - t) * 3); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,200,120,.9)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 4 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2a2f37'; ctx.beginPath(); ctx.moveTo(bx - 10, H); ctx.lineTo(bx - 2, by); ctx.lineTo(bx + 16, by - 4); ctx.lineTo(bx + 34, H); ctx.fill();
    ctx.fillStyle = '#5b6370'; ctx.beginPath(); ctx.moveTo(bx - 2, by + 6); ctx.lineTo(bx + 2, by - 16); ctx.lineTo(bx + 12, by - 20); ctx.lineTo(bx + 18, by - 2); ctx.fill();
    ctx.fillStyle = '#ff7a3d'; ctx.fillRect(bx + 4, by - 22, 6, 6);
    ctx.fillStyle = s.flash > 0.05 ? '#fff6d8' : '#ffb03d'; ctx.fillRect(bx + 5, by - 24, 4, 3);
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(bx + 8, by + 14, 14, 3);
    ctx.fillStyle = '#c4d3e3'; ctx.fillRect(bx + 22, by + 26, 20, 40);
  }

  const sounds = {
    shoot: { noise: true, d: 0.09, vol: 0.12, filter: 900 }, shootBonus: null,
    hit: { type: 'triangle', f0: 1400, f1: 900, d: 0.06, vol: 0.12 },
    kill: { type: 'triangle', f0: 1800, f1: 300, d: 0.35, vol: 0.25 },
    hurt: { type: 'sawtooth', f0: 220, f1: 90, d: 0.2, vol: 0.25 },
    pickup: { type: 'sine', f0: 660, f1: 1320, d: 0.15, vol: 0.25 },
    door: { noise: true, d: 0.4, vol: 0.2, filter: 400 },
    deny: { type: 'square', f0: 140, d: 0.18, vol: 0.18 },
    empty: { type: 'square', f0: 90, d: 0.08, vol: 0.15 },
    enemyShot: { type: 'triangle', f0: 2400, f1: 1200, d: 0.12, vol: 0.12 },
    bite: { noise: true, d: 0.08, vol: 0.2, filter: 3000, filterType: 'highpass' },
    exit: { type: 'sine', f0: 440, f1: 880, d: 0.6, vol: 0.3 },
    die: { type: 'sawtooth', f0: 300, f1: 40, d: 0.9, vol: 0.3 }
  };

  let wind = null;
  FPS.start({
    id: 'rimewatch', title: 'Rimewatch Station', fullLevels: 3,
    tagline: 'Keep warm. Keep moving. Thaw the frost machines.',
    story: 'A storm buried Rimewatch, a polar research station, and its frost machines woke up wrong. You have a heat lance and a coat that is not warm enough. Stay near the heaters, find the keycards and reach the airlock.',
    demoEnd: 'You made it out of the Outer Dome. The Cryo Labs and the Core Spire are still frozen.',
    ending: 'The Rime Warden shatters and the core warms up. The station lights come back on, one corridor at a time. Rimewatch is yours again.',
    deathKicker: 'Frozen', deathTitle: 'The cold got you',
    keyName: 'Cards', lockedMsg: 'Locked. Find a keycard.',
    palette: { ceilTop: '#0a1524', ceilBot: '#30465e', floorTop: '#7a8ea3', floorBot: '#dfeaf2', fog: '#b9cfe0', fogDist: 13 },
    walls, sprites, enemies, items, sounds,
    meter: { label: 'Warmth', color: 'linear-gradient(90deg,#39d2ff,#ffb03d)', get: (g) => g.data.warm / 100 },
    weapon: { verb: 'hold to fire the heat lance', ammoName: 'Heat', ammoStart: 160, ammoMax: 300, ammoPer: 1, cooldown: 0.07, auto: true, dmg: 0.55, spread: 0.012, range: 9, flash: 0.25, noise: 6, emptyMsg: 'Out of heat. Find a fuel cell.', draw: drawLance },
    hooks: {
      init(g) { g.data.warm = 100; },
      update(g, api, dt) {
        const p = g.p; let near = false;
        for (const e of g.ents) if (e.kind === 'item' && e.ch === 'W' && Math.hypot(e.x - p.x, e.y - p.y) < 2.2) near = true;
        g.data.near = near;
        g.data.warm = Math.max(0, Math.min(100, g.data.warm + (near ? 28 : -(g.L.cold || 2.2)) * dt));
        if (g.data.warm <= 0) { p.hp -= 5 * dt; if (p.hp <= 0) api.hurtPlayer(1); }
        if (g.data.warm < 25 && !g.data.warned) { g.data.warned = true; api.say('You are freezing. Find a heater.', 2.5); }
        if (g.data.warm > 40) g.data.warned = false;
        const v = document.querySelector('.vignette');
        v.style.opacity = Math.max(0, (60 - g.data.warm) / 60).toFixed(2);
      },
      speedMul: (g) => g.data.warm < 20 ? 0.72 : 1,
      onKill(g, api, e) { g.data.warm = Math.min(100, g.data.warm + 8); if (e.d === enemies.T) api.say('The Rime Warden shatters. The airlock unlocks.', 3); },
      canExit: (g) => g.ents.some((e) => e.kind === 'enemy' && e.d === enemies.T && !e.dead) ? 'The Rime Warden still holds the core.' : true,
      status: (g) => g.data.near ? ' · warming up' : ''
    }
  });
})();
