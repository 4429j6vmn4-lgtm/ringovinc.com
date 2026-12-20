/* Dustline Rally: an original rally game by Ringov Inc.
   Three stages on gravel, mud and snow. Read the pace notes, mind the trees, beat the clock. */
(function () {
  'use strict';
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };

  /* the rally hatchback, seen from behind: roof vent, mud flaps, light pod */
  function hatch(g, w, h, body, brake) {
    g.fillStyle = '#0c0c10'; rr(g, 12, h - 26, 32, 24, 6); rr(g, w - 44, h - 26, 32, 24, 6);
    g.fillStyle = '#c23a1a'; g.fillRect(14, h - 12, 28, 10); g.fillRect(w - 42, h - 12, 28, 10);
    g.fillStyle = body; rr(g, 8, 38, w - 16, h - 56, 12);
    g.fillStyle = body; rr(g, 26, 12, w - 52, 36, 12);
    g.fillStyle = '#1d232b'; rr(g, 32, 18, w - 64, 22, 5);
    g.fillStyle = '#f3f0ea'; g.fillRect(w / 2 - 10, 8, 20, 6);
    g.fillStyle = '#17110b'; g.fillRect(8, 60, w - 16, 5);
    g.fillStyle = '#f3f0ea'; g.fillRect(w / 2 - 9, 44, 4, 30); g.fillRect(w / 2 + 5, 44, 4, 30);
    g.fillStyle = brake ? '#ff2a3a' : '#8e1520'; rr(g, 14, 46, 18, 12, 3); rr(g, w - 32, 46, 18, 12, 3);
    if (brake) { g.fillStyle = 'rgba(255,40,60,.35)'; g.beginPath(); g.arc(23, 52, 15, 0, 6.3); g.arc(w - 23, 52, 15, 0, 6.3); g.fill(); }
    g.fillStyle = '#ffd34d'; g.fillRect(w / 2 - 16, 68, 32, 9); g.fillStyle = '#1a1206'; g.font = '700 8px sans-serif'; g.textAlign = 'center'; g.fillText('DL 07', w / 2, 75);
    g.fillStyle = 'rgba(120,80,40,.45)'; g.fillRect(8, h - 30, w - 16, 8);
  }

  /* roadside */
  function cactus(g, w, h) {
    g.fillStyle = '#3f7a3a'; rr(g, w / 2 - 8, 8, 16, h - 8, 7); rr(g, w / 2 - 30, 40, 12, 40, 6); rr(g, w / 2 + 18, 26, 12, 36, 6);
    g.fillRect(w / 2 - 24, 70, 18, 9); g.fillRect(w / 2 + 6, 56, 16, 9);
    g.fillStyle = '#5ea052'; g.fillRect(w / 2 - 3, 12, 3, h - 16);
  }
  function rock(c1, c2) { return (g, w, h) => { g.fillStyle = c1; g.beginPath(); g.moveTo(4, h); g.lineTo(14, h * 0.4); g.lineTo(w * 0.45, 6); g.lineTo(w * 0.8, h * 0.3); g.lineTo(w - 4, h); g.fill(); g.fillStyle = c2; g.beginPath(); g.moveTo(w * 0.45, 6); g.lineTo(w * 0.8, h * 0.3); g.lineTo(w - 4, h); g.lineTo(w * 0.55, h); g.fill(); }; }
  function pine(snow) {
    return (g, w, h) => {
      g.fillStyle = '#3a2a1e'; g.fillRect(w / 2 - 5, h - 26, 10, 26);
      for (let i = 0; i < 4; i++) {
        const y = 6 + i * (h - 30) / 4, s = 0.4 + i * 0.2;
        g.fillStyle = i % 2 ? '#1f4a2c' : '#25583a'; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + w * s / 2, y + (h - 30) / 3); g.lineTo(w / 2 - w * s / 2, y + (h - 30) / 3); g.fill();
        if (snow) { g.fillStyle = '#eef6ff'; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + w * s / 5, y + (h - 30) / 9); g.lineTo(w / 2 - w * s / 5, y + (h - 30) / 9); g.fill(); }
      }
    };
  }
  function bale(g, w, h) { g.fillStyle = '#d9b45a'; rr(g, 2, h * 0.3, w - 4, h * 0.7, 6); g.strokeStyle = '#a8863a'; g.lineWidth = 2; for (let y = h * 0.4; y < h; y += 8) { g.beginPath(); g.moveTo(4, y); g.lineTo(w - 4, y); g.stroke(); } }
  function crowd(seed) {
    return (g, w, h) => {
      const r = DRIVE.rng(seed), cols = ['#ff3d8b', '#34e0ff', '#ffd34d', '#f3f0ea', '#ff8a2a', '#7dd87a'];
      for (let i = 0; i < 7; i++) {
        const x = 8 + i * (w - 16) / 7 + r() * 6, hh = h * (0.55 + r() * 0.3);
        g.fillStyle = cols[Math.floor(r() * cols.length)]; rr(g, x, h - hh + 12, 14, hh - 12, 4);
        g.fillStyle = '#e8c39e'; g.beginPath(); g.arc(x + 7, h - hh + 7, 6, 0, 6.3); g.fill();
        if (r() < 0.3) { g.fillStyle = '#f3f0ea'; g.fillRect(x + 12, h - hh - 10, 2, 16); g.fillStyle = cols[i % cols.length]; g.fillRect(x + 14, h - hh - 10, 12, 8); }
      }
    };
  }
  function chevron(dir) {
    return (g, w, h) => {
      g.fillStyle = '#2b2b2b'; g.fillRect(w / 2 - 3, h * 0.5, 6, h * 0.5);
      g.fillStyle = '#ffd34d'; g.fillRect(4, 4, w - 8, h * 0.5);
      g.fillStyle = '#111'; for (let i = 0; i < 3; i++) { const x = 14 + i * (w - 28) / 3; g.beginPath(); if (dir > 0) { g.moveTo(x, 10); g.lineTo(x + 14, h * 0.27); g.lineTo(x, h * 0.5 - 4); g.lineTo(x + 7, h * 0.27); } else { g.moveTo(x + 14, 10); g.lineTo(x, h * 0.27); g.lineTo(x + 14, h * 0.5 - 4); g.lineTo(x + 7, h * 0.27); } g.fill(); }
    };
  }
  function post(g, w, h) { g.fillStyle = '#f3f0ea'; g.fillRect(w / 2 - 4, 6, 8, h - 6); g.fillStyle = '#ff3d3d'; g.fillRect(w / 2 - 4, 10, 8, 10); }
  function log(g, w, h) { g.fillStyle = '#5a3d26'; rr(g, 2, h * 0.5, w - 4, h * 0.5, h * 0.25); g.fillStyle = '#c69a6a'; g.beginPath(); g.ellipse(w - 10, h * 0.75, 8, h * 0.24, 0, 0, 6.3); g.fill(); }

  /* backdrops */
  function mesas(g, w, h, p, r) {
    const base = h * 0.6;
    for (let x = -20; x < w;) { const mw = 80 + r() * 160, mh = 30 + r() * 70; g.fillStyle = p.far; g.beginPath(); g.moveTo(x, base); g.lineTo(x + 20, base - mh); g.lineTo(x + mw - 20, base - mh); g.lineTo(x + mw, base); g.fill(); g.fillStyle = p.near; g.fillRect(x + 20, base - mh, mw - 40, 6); x += mw + r() * 60; }
  }
  function hills(g, w, h, p, r) {
    const base = h * 0.62; g.fillStyle = p.near; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, base - 30 - Math.sin(x / w * Math.PI * 6) * 18 - Math.sin(x / w * Math.PI * 14 + 1) * 10);
    g.lineTo(w, h); g.fill();
    if (p.treeline) for (let x = 0; x < w; x += 6 + r() * 6) { const y = base - 30 - Math.sin(x / w * Math.PI * 6) * 18 - Math.sin(x / w * Math.PI * 14 + 1) * 10; g.fillStyle = p.treeline; g.beginPath(); g.moveTo(x, y - 14 - r() * 10); g.lineTo(x + 6, y + 2); g.lineTo(x - 6, y + 2); g.fill(); }
  }
  function peaks(g, w, h, p, r) {
    const base = h * 0.6;
    for (let x = -40; x < w;) { const pw = 120 + r() * 140, ph = 70 + r() * 90; g.fillStyle = p.far; g.beginPath(); g.moveTo(x, base); g.lineTo(x + pw / 2, base - ph); g.lineTo(x + pw, base); g.fill(); g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(x + pw / 2, base - ph); g.lineTo(x + pw / 2 + pw * 0.14, base - ph * 0.7); g.lineTo(x + pw / 2 + 4, base - ph * 0.74); g.lineTo(x + pw / 2 - pw * 0.14, base - ph * 0.7); g.fill(); x += pw * 0.7 + r() * 40; }
  }
  function sun(g, w, h, p) { const rg = g.createRadialGradient(w * 0.3, h * 0.25, 4, w * 0.3, h * 0.25, 60); rg.addColorStop(0, p.sun); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h * 0.6); g.fillStyle = p.sun; g.beginPath(); g.arc(w * 0.3, h * 0.25, 18, 0, 6.3); g.fill(); }

  DRIVE.start({
    id: 'dustline', title: 'Dustline Rally', mode: 'rally', unit: 'Stage', topKmh: 185, lanes: 0, fullLevels: 3, engineTone: 1,
    tagline: 'Three stages. Loose ground. Every tenth counts.',
    story: 'Point-to-point rally stages against the clock. Gravel slides, mud drags and snow barely grips. Follow the pace notes, flick the hand brake through hairpins and keep the car in one piece: hit too many trees and your rally is over.',
    demoEnd: 'Red Mesa cleared. The forest mud of Pinewater and the snow of Frostback Pass are still ahead.',
    ending: 'Three stages, one car, no retirements. The Dustline trophy is yours.',
    playerColor: '#ff8a2a', car: hatch,
    cornerSigns: { l: 'chevL', r: 'chevR' }, crowds: ['crowdA', 'crowdB'],
    gates: { start: { text: 'STAGE START', color: '#ff8a2a', ink: '#2a1200', post: '#3a3a3a' }, finish: { text: 'FLYING FINISH', color: '#ff8a2a', ink: '#2a1200', post: '#3a3a3a' } },
    sprites: {
      cactus: { w: 900, hit: 0.5, cw: 80, ch: 128, draw: cactus },
      rock: { w: 1800, hit: 0.8, cw: 120, ch: 80, draw: rock('#9b4b2c', '#7a3820') },
      greyrock: { w: 1600, hit: 0.8, cw: 120, ch: 80, draw: rock('#6f7478', '#565b5f') },
      pine: { w: 1500, hit: 0.35, cw: 96, ch: 180, draw: pine(false) },
      snowpine: { w: 1500, hit: 0.35, cw: 96, ch: 180, draw: pine(true) },
      bale: { w: 900, hit: 0.9, cw: 80, ch: 60, draw: bale },
      crowdA: { w: 1700, hit: 0, cw: 140, ch: 90, draw: crowd(4) },
      crowdB: { w: 1700, hit: 0, cw: 140, ch: 90, draw: crowd(9) },
      chevL: { w: 900, hit: 0.2, cw: 96, ch: 96, draw: chevron(-1) },
      chevR: { w: 900, hit: 0.2, cw: 96, ch: 96, draw: chevron(1) },
      post: { w: 200, hit: 0, cw: 24, ch: 96, draw: post },
      log: { w: 1300, hit: 0.9, cw: 120, ch: 40, draw: log }
    },
    layers: { mesas, hills, peaks, sun },
    pals: {
      mesa: { sky: ['#3d7cc9', '#8cc2e8', '#f3d9a4'], fog: '#e8c89a', fogDensity: 3, grass: ['#c77a45', '#bd7040'], rumble: ['#c77a45', '#b56a3a'],
        road: ['#b98a5a', '#b28353'], surf: { g: ['#c49a6a', '#bb9262'], d: ['#a8714a', '#a06a44'] }, rut: '#9c7149', dust: '#d9b48a',
        far: '#b0573a', near: '#d48a5a', sun: '#fff3c4', layers: [{ k: 'sun', depth: 0.3 }, { k: 'mesas', depth: 1, seed: 5 }] },
      pine: { sky: ['#5f7f9a', '#a9bfcf', '#d8e2e4'], fog: '#b9c8c8', fogDensity: 4, grass: ['#3e6b34', '#38622f'], rumble: ['#5b4a36', '#4f402f'],
        road: ['#6e5a44', '#68553f'], surf: { m: ['#5a4632', '#54412e'], g: ['#8c7a62', '#86745c'] }, rut: '#4a3a29', dust: '#7a6650',
        near: '#2e4a33', treeline: '#1f3a26', layers: [{ k: 'hills', depth: 1, seed: 8 }] },
      frost: { sky: ['#9bb6d3', '#d5e2ef', '#f1f5fa'], fog: '#e6eef6', fogDensity: 4.5, grass: ['#eef4fa', '#e4ecf4'], rumble: ['#c5d3e2', '#b6c6d6'],
        road: ['#d7e1eb', '#d0dae5'], surf: { s: ['#e0e8f0', '#d8e1ea'], i: ['#b9d6ea', '#b0cfe4'], g: ['#9a9aa0', '#939399'] }, rut: '#b6c2ce', dust: '#ffffff',
        far: '#7f93ab', near: '#5f7189', treeline: '#2e4a3a', layers: [{ k: 'peaks', depth: 0.8, seed: 6 }, { k: 'hills', depth: 1.5, seed: 9 }] }
    }
  });
})();
