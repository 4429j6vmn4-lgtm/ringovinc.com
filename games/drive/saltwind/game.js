/* Saltwind GP: an original circuit racing game by Ringov Inc.
   Three laps against five rivals on seaside circuits. Draft behind a car to fill boost, then pass. */
(function () {
  'use strict';
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };

  /* low racer seen from behind: wide wheels, wing on struts, diffuser and rain light */
  function racer(g, w, h, body, brake) {
    g.fillStyle = '#0c0c10'; rr(g, 4, h - 34, 34, 32, 6); rr(g, w - 38, h - 34, 34, 32, 6);
    g.fillStyle = '#1a1a1e'; g.fillRect(w / 2 - 3, 18, 6, 24); g.fillRect(w / 2 - 30, 18, 4, 24); g.fillRect(w / 2 + 26, 18, 4, 24);
    g.fillStyle = body; rr(g, 16, 8, w - 32, 14, 4);
    g.fillStyle = '#f3f0ea'; g.fillRect(16, 8, 10, 14); g.fillRect(w - 26, 8, 10, 14);
    g.fillStyle = body; rr(g, 30, 40, w - 60, h - 58, 14);
    g.fillStyle = '#1d232b'; rr(g, w / 2 - 18, 36, 36, 16, 8);
    g.fillStyle = '#121216'; g.fillRect(30, h - 30, w - 60, 12);
    g.fillStyle = '#2a2a30'; for (let x = 40; x < w - 40; x += 12) g.fillRect(x, h - 30, 3, 12);
    g.fillStyle = brake ? '#ff2a3a' : '#7a1018'; g.fillRect(w / 2 - 6, h - 44, 12, 8);
    if (brake) { g.fillStyle = 'rgba(255,40,60,.4)'; g.beginPath(); g.arc(w / 2, h - 40, 14, 0, 6.3); g.fill(); g.fillStyle = '#ff2a3a'; g.fillRect(36, h - 46, 14, 5); g.fillRect(w - 50, h - 46, 14, 5); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '700 10px sans-serif'; g.textAlign = 'center'; g.fillText('SW', w / 2, h - 50);
  }

  /* roadside */
  function palm(g, w, h) {
    g.strokeStyle = '#7a5a3a'; g.lineWidth = 8; g.beginPath(); g.moveTo(w * 0.45, h); g.quadraticCurveTo(w * 0.6, h * 0.5, w * 0.5, h * 0.2); g.stroke();
    g.fillStyle = '#2f8a4a';
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.55; g.beginPath(); g.ellipse(w * 0.5 + Math.cos(a) * 22, h * 0.2 + Math.sin(a) * 10 + 8, 26, 7, a, 0, 6.3); g.fill(); }
  }
  function tyres(g, w, h) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i ? 1 : 0); j++) { g.fillStyle = '#1b1b1f'; rr(g, 4 + j * (w - 8) / 3 + i * 10, h - 16 - i * 14, (w - 8) / 3 - 2, 14, 5); g.fillStyle = (i + j) % 2 ? '#e8e3d8' : '#d6283a'; g.fillRect(8 + j * (w - 8) / 3 + i * 10, h - 11 - i * 14, (w - 8) / 3 - 10, 3); } }
  function stand(g, w, h) {
    const r = DRIVE.rng(5), cols = ['#ff3d8b', '#34e0ff', '#ffd34d', '#f3f0ea', '#9dff3d', '#ff8a2a'];
    g.fillStyle = '#d8d8d8'; g.fillRect(0, h * 0.2, w, 6); g.fillStyle = '#6c7680'; g.fillRect(0, h * 0.2 + 6, w, h * 0.8 - 6);
    for (let y = h * 0.3; y < h - 8; y += 10) for (let x = 4; x < w - 4; x += 8) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y, 5, 6); }
    g.fillStyle = '#16a3b8'; g.fillRect(0, 0, w, h * 0.2);
  }
  function banner(text, bg, ink) { return (g, w, h) => { g.fillStyle = '#d0d0d0'; g.fillRect(6, 0, 4, h); g.fillRect(w - 10, 0, 4, h); g.fillStyle = bg; g.fillRect(0, h * 0.25, w, h * 0.5); g.fillStyle = ink; g.font = '700 ' + Math.round(h * 0.32) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.5); }; }
  function vine(g, w, h) { g.fillStyle = '#6a4a2e'; g.fillRect(4, h * 0.4, 4, h * 0.6); g.fillRect(w - 8, h * 0.4, 4, h * 0.6); g.fillStyle = '#4f7a2a'; rr(g, 0, h * 0.3, w, h * 0.45, 10); g.fillStyle = '#6b2a5a'; for (let x = 10; x < w - 6; x += 14) { g.beginPath(); g.arc(x, h * 0.7, 3.5, 0, 6.3); g.fill(); } }
  function cypress(g, w, h) { g.fillStyle = '#4a3a2a'; g.fillRect(w / 2 - 3, h - 12, 6, 12); g.fillStyle = '#2a4a2a'; g.beginPath(); g.ellipse(w / 2, h * 0.48, w * 0.32, h * 0.46, 0, 0, 6.3); g.fill(); g.fillStyle = '#36603a'; g.beginPath(); g.ellipse(w / 2 - 4, h * 0.42, w * 0.14, h * 0.34, 0, 0, 6.3); g.fill(); }
  function lighthouse(g, w, h) { g.fillStyle = '#f3f0ea'; g.beginPath(); g.moveTo(w * 0.3, h); g.lineTo(w * 0.38, h * 0.2); g.lineTo(w * 0.62, h * 0.2); g.lineTo(w * 0.7, h); g.fill(); g.fillStyle = '#d6283a'; g.fillRect(w * 0.33, h * 0.4, w * 0.34, h * 0.1); g.fillRect(w * 0.31, h * 0.7, w * 0.38, h * 0.1); g.fillStyle = '#ffd34d'; g.fillRect(w * 0.4, h * 0.1, w * 0.2, h * 0.1); g.fillStyle = '#2b2b2b'; g.fillRect(w * 0.36, h * 0.07, w * 0.28, h * 0.04); }
  function barrier(g, w, h) { g.fillStyle = '#c9ced4'; g.fillRect(0, h * 0.3, w, h * 0.35); g.fillStyle = '#8f969e'; for (let x = 4; x < w; x += 24) g.fillRect(x, h * 0.3, 4, h * 0.7); g.fillStyle = '#d6283a'; g.fillRect(0, h * 0.3, w, 4); }

  /* backdrops */
  function sea(g, w, h, p) { const base = h * 0.6; g.fillStyle = p.sea; g.fillRect(0, base - 30, w, 34); g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < w; x += 23) g.fillRect(x, base - 26 + (x * 7 % 20), 10, 1.5); }
  function headland(g, w, h, p, r) { const base = h * 0.6; g.fillStyle = p.far; for (let x = 0; x < w;) { const lw = 140 + r() * 200, lh = 20 + r() * 40; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + lw * 0.3, base - lh, x + lw * 0.6, base - lh * 0.8); g.quadraticCurveTo(x + lw * 0.9, base - lh * 0.6, x + lw, base); g.fill(); x += lw + 80 + r() * 160; } }
  function clouds(g, w, h, p, r) { g.fillStyle = p.cloud || 'rgba(255,255,255,.8)'; for (let i = 0; i < 9; i++) { const x = r() * w, y = 20 + r() * 70, s = 10 + r() * 16; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * s * 0.9, y + (k % 2) * 4, s * (k % 3 ? 0.8 : 1), 0, 6.3); g.fill(); } } }
  function rolling(g, w, h, p) { const base = h * 0.62; g.fillStyle = p.near; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, base - 18 - Math.sin(x / w * Math.PI * 4) * 14 - Math.sin(x / w * Math.PI * 10) * 6); g.lineTo(w, h); g.fill(); }

  DRIVE.start({
    id: 'saltwind', title: 'Saltwind GP', mode: 'race', unit: 'Circuit', topKmh: 285, lanes: 2, fullLevels: 3, engineTone: 1.6,
    tagline: 'Three seaside circuits. Five rivals. Top three goes through.',
    story: 'You start from the back of the grid. Race three laps against five rival cars and finish in the top three to unlock the next circuit. Tuck in behind a car to fill your boost, then pull out and fire it to pass.',
    demoEnd: 'Cape Ribbon conquered. Vineyard Ring and the Cliffside finale are still to race.',
    ending: 'Champion of all three Saltwind circuits. The trophy is heavy and smells faintly of the sea.',
    playerColor: '#9dff3d', car: racer,
    rivalColors: ['#ff3d8b', '#34e0ff', '#ffd34d', '#f3f0ea', '#ff8a2a', '#a78bfa'],
    rivalNames: ['Vega', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Rossi'],
    gates: { start: { text: 'SALTWIND GP', color: '#9dff3d', ink: '#102a00', post: '#d0d0d0' } },
    sprites: {
      palm: { w: 1600, hit: 0.25, cw: 100, ch: 180, draw: palm },
      tyres: { w: 900, hit: 0.9, cw: 90, ch: 60, draw: tyres },
      stand: { w: 3600, hit: 0.9, cw: 220, ch: 110, draw: stand },
      bannerA: { w: 2400, hit: 0.1, cw: 200, ch: 50, draw: banner('SALTWIND', '#16a3b8', '#ffffff') },
      bannerB: { w: 2400, hit: 0.1, cw: 200, ch: 50, draw: banner('RINGOV INC', '#9dff3d', '#102a00') },
      vine: { w: 2000, hit: 0.8, cw: 140, ch: 60, draw: vine },
      cypress: { w: 700, hit: 0.4, cw: 48, ch: 150, draw: cypress },
      lighthouse: { w: 1400, hit: 0.5, cw: 80, ch: 220, draw: lighthouse },
      barrier: { w: 1400, hit: 0.9, cw: 120, ch: 40, draw: barrier }
    },
    layers: { sea, headland, clouds, rolling },
    pals: {
      cape: { sky: ['#2d8fd6', '#7cc4ef', '#d7f0fb'], fog: '#cfe9f5', fogDensity: 3, grass: ['#e8d9a8', '#e2d29f'], rumble: ['#f3f0ea', '#d6283a'],
        road: ['#5d6168', '#585c63'], lane: '#f3f0ea', dust: '#e8d9a8', sea: '#1f7fb8', far: '#6aa0a8',
        layers: [{ k: 'clouds', depth: 0.4, seed: 3 }, { k: 'sea', depth: 0.8 }, { k: 'headland', depth: 1, seed: 4 }] },
      vine: { sky: ['#3b4f8f', '#d9826a', '#ffd39a'], fog: '#e9b48e', fogDensity: 3.5, grass: ['#7a9a3a', '#729234'], rumble: ['#f3f0ea', '#2a5aa8'],
        road: ['#62605e', '#5c5a58'], lane: '#f3f0ea', dust: '#b89a6a', near: '#5f7a34', cloud: 'rgba(255,214,190,.7)',
        layers: [{ k: 'clouds', depth: 0.4, seed: 7 }, { k: 'rolling', depth: 1 }] },
      cliff: { sky: ['#1b2348', '#6b4a7a', '#f08a5a'], fog: '#b9768a', fogDensity: 3.5, grass: ['#4a6a4a', '#446244'], rumble: ['#f3f0ea', '#9dff3d'],
        road: ['#4e5058', '#4a4c54'], lane: '#f3f0ea', dust: '#8a8a8a', sea: '#2a3d6a', far: '#3a3550', cloud: 'rgba(255,190,170,.55)', lights: true,
        layers: [{ k: 'clouds', depth: 0.4, seed: 11 }, { k: 'sea', depth: 0.8 }, { k: 'headland', depth: 1, seed: 12 }] }
    }
  });
})();
