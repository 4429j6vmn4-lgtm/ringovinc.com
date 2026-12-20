/* Bassline Breach: an original first-person rhythm shooter by Ringov Inc.
   Shots on the beat hit twice as hard and cost nothing. Silence every feedback totem to reach the booth. */
(function () {
  'use strict';
  const R = FPS.rng;

  const walls = {
    '#': (g, w, h) => {
      g.fillStyle = '#120a1c'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
        const grd = g.createLinearGradient(x, y, x + 8, y + 8); grd.addColorStop(0, '#2a1840'); grd.addColorStop(1, '#0a0612');
        g.fillStyle = grd; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 4, y); g.lineTo(x + 8, y + 8); g.fill();
      }
      g.fillStyle = '#ff3d8b'; g.fillRect(0, 30, w, 3); g.fillStyle = 'rgba(255,61,139,.35)'; g.fillRect(0, 27, w, 9);
    },
    'A': (g, w, h) => {
      g.fillStyle = '#16121c'; g.fillRect(0, 0, w, h);
      for (const [cx, cy, r] of [[16, 16, 12], [48, 16, 12], [32, 46, 16]]) {
        g.fillStyle = '#2c2634'; g.beginPath(); g.arc(cx, cy, r + 2, 0, 7); g.fill();
        const grd = g.createRadialGradient(cx, cy, 1, cx, cy, r); grd.addColorStop(0, '#5a5266'); grd.addColorStop(0.3, '#0d0b10'); grd.addColorStop(1, '#3a3344');
        g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.fillStyle = '#9b6bff'; g.beginPath(); g.arc(cx, cy, 2, 0, 7); g.fill();
      }
    },
    'B': (g, w, h) => {
      const r = R(7), cols = ['#ff3d8b', '#9b6bff', '#39d2ff', '#3dffb0', '#ffd34d'];
      g.fillStyle = '#07050b'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = r() < 0.55 ? cols[(x + y * 3) % 5] : '#1d1726'; g.fillRect(x * 8 + 1, y * 8 + 1, 6, 6); }
    },
    'D': (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#5b5f6b'); grd.addColorStop(0.5, '#a9adb8'); grd.addColorStop(1, '#5b5f6b');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = '#39d2ff'; g.fillRect(0, 26, w, 4); g.fillStyle = '#202229'; g.fillRect(w / 2 - 1, 0, 2, h);
    },
    'L': (g, w, h) => {
      g.fillStyle = '#2a0f22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff3d8b'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#ff3d8b'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.fillText('VIP', w / 2, 30);
      g.font = 'bold 8px sans-serif'; g.fillText('PASS ONLY', w / 2, 44);
    },
    'X': (g, w, h) => {
      g.fillStyle = '#0b0712'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3dffb0'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#3dffb0'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('DJ', w / 2, 26); g.fillText('BOOTH', w / 2, 40);
      g.fillStyle = '#ff3d8b'; g.fillRect(14, 48, 36, 3);
    }
  };

  function wisp(seed, mode) {
    return (g, w, h) => {
      const r = R(seed), cx = 32, cy = 30;
      if (mode === 'dead') { for (let i = 0; i < 80; i++) { g.fillStyle = r() < 0.5 ? '#fff' : '#9b6bff'; g.fillRect(10 + r() * 44, 50 + r() * 12, 2, 2); } return; }
      for (let i = 0; i < 520; i++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 20;
        const v = (r() * 255) | 0; g.fillStyle = mode === 'hurt' ? '#fff' : (r() < 0.12 ? '#ff3d8b' : 'rgb(' + v + ',' + v + ',' + Math.min(255, v + 60) + ')');
        g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 2, 2);
      }
      g.fillStyle = mode === 'atk' ? '#ff3d8b' : '#05030a'; g.fillRect(cx - 9, cy - 4, 6, 6); g.fillRect(cx + 3, cy - 4, 6, 6);
      g.fillStyle = '#39d2ff'; g.fillRect(cx - 7, cy - 2, 2, 2); g.fillRect(cx + 5, cy - 2, 2, 2);
    };
  }
  function runner(phase, mode) {
    return (g, w, h) => {
      const cx = 32, off = phase ? 3 : -3;
      if (mode === 'dead') { g.fillStyle = '#39d2ff'; g.fillRect(14, 58, 20, 4); g.fillStyle = '#ff3d8b'; g.fillRect(30, 56, 18, 4); return; }
      const parts = [[cx - 8, 14, 16, 14], [cx - 11, 29, 22, 16], [cx - 10 + off, 45, 7, 18], [cx + 3 - off, 45, 7, 18], [cx - 17, 30 + off, 6, 14], [cx + 11, 30 - off, 6, 14]];
      for (const [x, y, ww, hh] of parts) { g.fillStyle = 'rgba(255,61,139,.9)'; g.fillRect(x - 2, y, ww, hh); g.fillStyle = 'rgba(57,210,255,.9)'; g.fillRect(x + 2, y, ww, hh); g.fillStyle = mode === 'hurt' ? '#fff' : '#e9e4f5'; g.fillRect(x, y, ww, hh); }
      g.fillStyle = '#05030a'; for (let i = 0; i < 5; i++) g.fillRect(cx - 11, 31 + i * 3 + phase, 22, 1);
      g.fillStyle = mode === 'atk' ? '#ff3d8b' : '#05030a'; g.fillRect(cx - 5, 19, 10, 3);
    };
  }
  function totem(phase, mode) {
    return (g, w, h) => {
      if (mode === 'dead') { g.fillStyle = '#26202e'; g.fillRect(4, 48, 30, 16); g.fillRect(30, 54, 30, 10); g.fillStyle = '#0d0b10'; g.beginPath(); g.arc(18, 56, 6, 0, 7); g.fill(); return; }
      for (let i = 0; i < 3; i++) {
        const y = 4 + i * 20; g.fillStyle = mode === 'hurt' ? '#ddd' : '#26202e'; g.fillRect(14, y, 36, 19);
        g.fillStyle = '#0d0b10'; g.beginPath(); g.arc(32, y + 10, 7 + (i === 1 && phase ? 1.5 : 0), 0, 7); g.fill();
        g.fillStyle = '#5a5266'; g.beginPath(); g.arc(32, y + 10, 2, 0, 7); g.fill();
      }
      g.fillStyle = mode === 'atk' || phase ? '#ff2d55' : '#661122'; g.fillRect(44, 6, 4, 4);
      g.strokeStyle = 'rgba(255,61,139,.7)'; g.lineWidth = 2; if (phase) { g.beginPath(); g.arc(32, 34, 26, -0.6, 0.6); g.stroke(); g.beginPath(); g.arc(32, 34, 26, Math.PI - 0.6, Math.PI + 0.6); g.stroke(); }
    };
  }

  const sprites = {
    e0: wisp(1), e1: wisp(2), eH: wisp(3, 'hurt'), eA: wisp(4, 'atk'), eD: wisp(5, 'dead'),
    f0: runner(0), f1: runner(1), fH: runner(0, 'hurt'), fA: runner(1, 'atk'), fD: runner(0, 'dead'),
    t0: totem(0), t1: totem(1), tH: totem(0, 'hurt'), tA: totem(1, 'atk'), tD: totem(0, 'dead'),
    ring: (g) => { g.strokeStyle = '#ff3d8b'; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); },
    water: (g) => { g.fillStyle = '#9fe3f5'; g.fillRect(24, 22, 16, 38); g.fillStyle = '#39d2ff'; g.fillRect(24, 36, 16, 12); g.fillStyle = '#e8fbff'; g.fillRect(27, 16, 10, 6); g.fillRect(26, 24, 3, 32); },
    battery: (g) => { g.fillStyle = '#3dffb0'; g.fillRect(18, 28, 28, 30); g.fillStyle = '#0b3a2a'; g.fillRect(22, 32, 20, 22); g.fillStyle = '#3dffb0'; g.fillRect(28, 22, 8, 6); g.fillRect(30, 36, 4, 14); g.fillRect(25, 41, 14, 4); },
    pass: (g) => { g.strokeStyle = '#9b6bff'; g.lineWidth = 2; g.beginPath(); g.moveTo(26, 30); g.lineTo(32, 14); g.lineTo(38, 30); g.stroke(); g.fillStyle = '#ff3d8b'; g.fillRect(20, 30, 24, 26); g.fillStyle = '#fff'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText('VIP', 32, 46); }
  };

  const enemies = {
    E: { hp: 5, speed: 1.4, dmg: 8, rate: 1.6, range: 10, proj: 'ring', projSpeed: 5.5, score: 120, scale: 0.6, float: 0.3, keep: 3, frames: { walk: ['e0', 'e1'], hurt: 'eH', atk: 'eA', dead: 'eD' }, animRate: 8 },
    F: { hp: 3, speed: 3.3, dmg: 7, rate: 0.8, melee: true, score: 90, scale: 0.75, frames: { walk: ['f0', 'f1'], hurt: 'fH', atk: 'fA', dead: 'fD' }, animRate: 10 },
    T: { hp: 16, speed: 0, dmg: 10, rate: 1.5, range: 12, proj: 'ring', projSpeed: 6, score: 300, scale: 1, sight: 12, corpse: true, frames: { walk: ['t0', 't1'], hurt: 'tH', atk: 'tA', dead: 'tD' }, animRate: 4 }
  };
  const items = {
    H: { sprite: 'water', hp: 25, msg: 'Water +25', scale: 0.38, mapColor: '#39d2ff' },
    M: { sprite: 'battery', ammo: 20, msg: 'Battery +20 charge', scale: 0.38, mapColor: '#3dffb0' },
    K: { sprite: 'pass', key: true, msg: 'Backstage pass', scale: 0.4, bob: true, mapColor: '#ff3d8b' }
  };

  function drawCannon(ctx, W, H, s) {
    const bx = W * 0.6 + Math.cos(s.bob * 0.5) * 4, by = H * 0.7 + Math.abs(Math.sin(s.bob)) * 4 + s.recoil * 8;
    if (s.flash > 0.05) {
      for (let i = 0; i < 3; i++) {
        const t = Math.min(1, 1 - s.flash + i * 0.18), cx = bx + 18 + (W / 2 - bx - 18) * t, cy = by - 10 + (H / 2 - by + 10) * t;
        ctx.strokeStyle = s.g.data.lastOnBeat ? 'rgba(61,255,176,' + s.flash + ')' : 'rgba(255,61,139,' + s.flash + ')';
        ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, 14 * (1 - t) + 4), Math.max(1, 10 * (1 - t) + 3), 0, 0, 7); ctx.stroke();
      }
    }
    ctx.fillStyle = '#1d1726'; ctx.fillRect(bx, by, 60, H - by);
    ctx.fillStyle = '#2c2634'; ctx.beginPath(); ctx.moveTo(bx - 4, by + 8); ctx.lineTo(bx + 12, by - 18); ctx.lineTo(bx + 52, by - 18); ctx.lineTo(bx + 64, by + 8); ctx.fill();
    ctx.fillStyle = '#0d0b10'; ctx.beginPath(); ctx.ellipse(bx + 32, by - 10, 18, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a5266'; ctx.beginPath(); ctx.ellipse(bx + 32, by - 10, 6 + s.flash * 4, 3 + s.flash * 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff3d8b'; ctx.fillRect(bx + 2, by + 14, 56, 3);
    ctx.fillStyle = '#39d2ff'; ctx.fillRect(bx + 2, by + 22, 56 * Math.min(1, s.g.p.ammo / 40), 3);
  }

  const sounds = {
    shoot: { type: 'square', f0: 320, f1: 110, d: 0.12, vol: 0.18, filter: 1800 },
    shootBonus: { type: 'sawtooth', f0: 880, f1: 220, d: 0.16, vol: 0.2, filter: 3000 },
    hit: { type: 'square', f0: 1200, f1: 600, d: 0.05, vol: 0.1 },
    kill: { noise: true, d: 0.3, vol: 0.25, filter: 2500 },
    hurt: { type: 'sawtooth', f0: 160, f1: 60, d: 0.2, vol: 0.25 },
    pickup: { type: 'square', f0: 880, f1: 1760, d: 0.1, vol: 0.15 },
    door: { type: 'sine', f0: 200, f1: 600, d: 0.3, vol: 0.2 },
    deny: { type: 'square', f0: 120, d: 0.2, vol: 0.18 },
    empty: { type: 'square', f0: 80, d: 0.06, vol: 0.15 },
    enemyShot: { type: 'sine', f0: 600, f1: 300, d: 0.15, vol: 0.1 },
    bite: { noise: true, d: 0.06, vol: 0.18, filter: 4000, filterType: 'highpass' },
    exit: { type: 'triangle', f0: 523, f1: 1046, d: 0.7, vol: 0.3 },
    die: { type: 'sawtooth', f0: 400, f1: 30, d: 1, vol: 0.3 }
  };

  // ---- the beat ----
  const A = FPS.audio, BASS = [55, 0, 55, 0, 65.4, 0, 55, 73.4, 55, 0, 55, 0, 49, 0, 61.7, 0];
  let timer = null;
  function sched(api) {
    const c = A.ctx, g = api.g; if (!c || !g) return;
    const d = g.data, spb = 60 / d.bpm;
    if (d.t0 == null) { d.t0 = c.currentTime + 0.15; d.next = d.t0; d.n = 0; }
    while (d.next < c.currentTime + 0.12) {
      const s = d.n % 16, t = d.next;
      if (s % 4 === 0) A.play({ type: 'sine', f0: 150, f1: 42, d: 0.28, vol: 0.55 }, t);
      if (s % 4 === 2) A.play({ noise: true, d: 0.045, vol: 0.1, filter: 7000, filterType: 'highpass' }, t);
      if (s === 4 || s === 12) A.play({ noise: true, d: 0.12, vol: 0.14, filter: 1600, filterType: 'bandpass' }, t);
      if (BASS[s]) A.play({ type: 'sawtooth', f0: BASS[s] * (g.li === 2 ? 1.12 : 1), d: spb / 4 * 0.9, vol: 0.16, filter: 380 }, t);
      d.next += spb / 4; d.n++;
    }
  }
  function beatPhase(g) {
    const c = A.ctx; if (!c || g.data.t0 == null) return 0;
    const t = c.currentTime - (c.outputLatency || 0) - g.data.t0;
    return t / (60 / g.data.bpm);
  }

  FPS.start({
    id: 'bassline', title: 'Bassline Breach', fullLevels: 3,
    tagline: 'Fire on the beat. Silence the feedback.',
    story: 'Feedback took over the club sound system and the noise came alive. Your pulse cannon hits twice as hard on the beat, and on-beat shots are free. Silence every feedback totem, then get to the DJ booth.',
    extraControls: ' · <b>Watch the ring</b>: fire when it closes',
    demoEnd: 'The Warehouse floor is quiet. The Rooftop and the Main Stage are still full of noise.',
    ending: 'The last totem drops and the noise is gone. You step into the booth, and the room finally hears the real bassline.',
    deathKicker: 'Off beat', deathTitle: 'The noise won this round',
    keyName: 'Passes', lockedMsg: 'VIP door. Find a backstage pass.',
    palette: { ceilTop: '#05020a', ceilBot: '#1a0a2e', floorTop: '#2a0f3d', floorBot: '#0c0614', fog: '#12061f', fogDist: 11 },
    walls, sprites, enemies, items, sounds,
    meter: { label: 'Combo', color: 'linear-gradient(90deg,#9b6bff,#3dffb0)', get: (g) => Math.min(1, g.data.combo / 8) },
    weapon: { verb: 'fire (on the beat)', ammoName: 'Charge', ammoStart: 30, ammoMax: 60, ammoPer: 1, regen: 0.6, cooldown: 0.16, auto: false, dmg: 2, spread: 0.01, range: 20, flash: 0.6, noise: 8, emptyMsg: 'No charge. Fire on the beat, it is free.', draw: drawCannon },
    hooks: {
      init(g) { g.data.bpm = g.L.bpm || 120; g.data.t0 = null; g.data.combo = 0; },
      music(api, on) {
        clearInterval(timer); timer = null;
        if (on) timer = setInterval(() => { if (api.state === 'play' || api.state === 'pause') sched(api); }, 25);
      },
      damageMul(g) {
        const ph = beatPhase(g), err = Math.abs(ph - Math.round(ph)) * 60 / g.data.bpm;
        g.data.lastOnBeat = err < 0.11;
        return g.data.lastOnBeat ? 2 : 1;
      },
      onFire(g, api, mul, hits) {
        if (mul > 1) {
          g.p.ammo += 1; g.data.combo++;
          g.p.score += 10 * g.data.combo * (hits ? 2 : 1);
          if (g.data.combo > 1) api.say('On beat x' + g.data.combo, 0.6);
        } else { if (g.data.combo > 2) api.say('Combo lost', 0.6); g.data.combo = 0; }
      },
      update(g) {
        const ph = beatPhase(g), f = ph - Math.floor(ph);
        g.light = 1 + 0.3 * Math.exp(-f * 7);
        const left = g.ents.filter((e) => e.kind === 'enemy' && e.d === enemies.T && !e.dead).length;
        if (left === 0 && !g.data.cleared) { g.data.cleared = true; FPS.audio.play({ type: 'triangle', f0: 660, f1: 1320, d: 0.5, vol: 0.25 }); }
        g.data.left = left;
      },
      onKill(g, api, e) { if (e.d === enemies.T) api.say(g.data.left > 1 ? 'Totem silenced. ' + (g.data.left - 1) + ' left' : 'All totems silent. Get to the booth.', 2.2); },
      canExit: (g) => g.data.left > 0 ? 'Silence every feedback totem first (' + g.data.left + ' left).' : true,
      status: (g) => ' · ' + g.data.bpm + ' BPM · Totems ' + (g.data.left == null ? '' : g.data.left),
      overlay(g, ctx, W, H) {
        const ph = beatPhase(g), f = ph - Math.floor(ph), r = 6 + 26 * (1 - f);
        ctx.strokeStyle = f > 0.85 || f < 0.12 ? 'rgba(61,255,176,.9)' : 'rgba(255,61,139,.55)';
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 7); ctx.stroke();
      }
    }
  });
})();
