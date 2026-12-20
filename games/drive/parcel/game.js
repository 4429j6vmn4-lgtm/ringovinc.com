/* Night Parcel: an original city courier game by Ringov Inc.
   Drive a little electric parcel van across a night city before the clock runs out. */
(function () {
  'use strict';
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };

  /* the player's parcel van and the city traffic, all seen from behind */
  function van(g, w, h, body, brake) {
    g.fillStyle = '#0c0c10'; rr(g, 14, h - 22, 30, 20, 5); rr(g, w - 44, h - 22, 30, 20, 5);
    g.fillStyle = body; rr(g, 10, 8, w - 20, h - 22, 12);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(10, h - 38, w - 20, 6);
    g.fillStyle = '#1b2733'; rr(g, 24, 16, w - 48, 30, 6);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(30, 19, 26, 4);
    g.fillStyle = '#f3f0ea'; g.fillRect(w / 2 - 1, 48, 2, h - 70);
    g.fillStyle = '#0e1116'; rr(g, w / 2 - 22, 56, 44, 14, 3);
    g.fillStyle = '#34e0ff'; g.font = '700 10px sans-serif'; g.textAlign = 'center'; g.fillText('PARCEL', w / 2, 67);
    g.fillStyle = brake ? '#ff2a3a' : '#9a1420'; rr(g, 14, 52, 14, 22, 3); rr(g, w - 28, 52, 14, 22, 3);
    if (brake) { g.fillStyle = 'rgba(255,40,60,.35)'; g.beginPath(); g.arc(21, 63, 16, 0, 6.3); g.arc(w - 21, 63, 16, 0, 6.3); g.fill(); }
    g.fillStyle = '#f5c518'; g.fillRect(w / 2 - 14, h - 30, 28, 8);
  }
  function sedan(body, roof) {
    return (g, w, h) => {
      g.fillStyle = '#0c0c10'; rr(g, 16, h - 20, 26, 18, 4); rr(g, w - 42, h - 20, 26, 18, 4);
      g.fillStyle = body; rr(g, 8, h * 0.42, w - 16, h * 0.46, 10);
      g.fillStyle = roof || body; rr(g, 28, h * 0.16, w - 56, h * 0.34, 10);
      g.fillStyle = '#1b2733'; rr(g, 34, h * 0.2, w - 68, h * 0.24, 6);
      g.fillStyle = '#c4162a'; g.fillRect(14, h * 0.52, 26, 9); g.fillRect(w - 40, h * 0.52, 26, 9);
      g.fillStyle = '#e9e5dc'; g.fillRect(w / 2 - 16, h * 0.68, 32, 9);
    };
  }
  function cab(g, w, h) {
    sedan('#f2b705')(g, w, h);
    g.fillStyle = '#1a1a1a'; for (let i = 0; i < 8; i++) g.fillRect(12 + i * 17, h * 0.45, 8, 4);
    g.fillStyle = '#fff6c8'; rr(g, w / 2 - 14, h * 0.06, 28, 10, 3);
  }
  function bus(g, w, h) {
    g.fillStyle = '#0c0c10'; rr(g, 14, h - 16, 30, 14, 4); rr(g, w - 44, h - 16, 30, 14, 4);
    g.fillStyle = '#3a7d5c'; rr(g, 6, 4, w - 12, h - 14, 8);
    g.fillStyle = '#1b2733'; rr(g, 16, 10, w - 32, 34, 5);
    g.fillStyle = '#ffd34d'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.fillText('42 HARBOR', w / 2, 58);
    g.fillStyle = '#c4162a'; g.fillRect(12, h - 44, 12, 16); g.fillRect(w - 24, h - 44, 12, 16);
    g.fillStyle = '#2a5a42'; g.fillRect(6, h - 26, w - 12, 6);
  }
  function truck(g, w, h) {
    g.fillStyle = '#0c0c10'; rr(g, 12, h - 16, 30, 14, 4); rr(g, w - 42, h - 16, 30, 14, 4);
    g.fillStyle = '#d9d4c7'; g.fillRect(6, 4, w - 12, h - 18);
    g.strokeStyle = '#a19c90'; g.lineWidth = 2; for (let x = 20; x < w - 10; x += 16) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, h - 18); g.stroke(); }
    g.fillStyle = '#c4162a'; g.fillRect(10, h - 30, 14, 10); g.fillRect(w - 24, h - 30, 14, 10);
    g.fillStyle = '#ffd34d'; g.fillRect(6, h - 16, w - 12, 4);
  }

  /* roadside sprites */
  function lamp(g, w, h) {
    g.fillStyle = '#2c3038'; g.fillRect(w / 2 - 3, 18, 6, h - 18); g.fillRect(w / 2 - 3, 16, w / 2 - 6, 5);
    const rg = g.createRadialGradient(w - 12, 22, 2, w - 12, 22, 26); rg.addColorStop(0, 'rgba(255,220,150,1)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = rg; g.fillRect(w - 40, 0, 40, 50); g.fillStyle = '#fff1c8'; g.fillRect(w - 20, 20, 14, 5);
  }
  function block(colA, colB, lit, seed) {
    return (g, w, h) => {
      const r = DRIVE.rng(seed);
      g.fillStyle = colA; g.fillRect(0, 14, w, h - 14); g.fillStyle = colB; g.fillRect(0, 14, 8, h - 14); g.fillRect(0, 10, w, 6);
      for (let y = 24; y < h - 20; y += 16) for (let x = 14; x < w - 8; x += 14) { g.fillStyle = r() < 0.55 ? lit : '#14161d'; g.fillRect(x, y, 8, 9); }
      g.fillStyle = '#0d0e12'; g.fillRect(w / 2 - 12, h - 22, 24, 22);
    };
  }
  function tree(g, w, h) {
    g.fillStyle = '#3a2a1e'; g.fillRect(w / 2 - 4, h * 0.55, 8, h * 0.45);
    g.fillStyle = '#1d4a33'; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.4, 0, 6.3); g.fill();
    g.fillStyle = '#2a6446'; g.beginPath(); g.arc(w / 2 - 8, h * 0.34, w * 0.24, 0, 6.3); g.fill();
  }
  function billboard(text, bg, ink) {
    return (g, w, h) => {
      g.fillStyle = '#2c3038'; g.fillRect(w * 0.3, h * 0.5, 6, h * 0.5); g.fillRect(w * 0.7 - 6, h * 0.5, 6, h * 0.5);
      g.fillStyle = bg; g.fillRect(4, 6, w - 8, h * 0.48);
      g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(8, 10, w - 16, h * 0.48 - 8);
      g.fillStyle = ink; g.font = '700 ' + Math.round(h * 0.15) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 6 + h * 0.24);
    };
  }
  function cone(g, w, h) { g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 8); g.lineTo(10, h - 8); g.fill(); g.fillStyle = '#fff'; g.fillRect(w * 0.3, h * 0.5, w * 0.4, 6); g.fillStyle = '#222'; g.fillRect(4, h - 8, w - 8, 8); }
  function pylon(g, w, h) {
    g.strokeStyle = '#9aa6b5'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(w * 0.3, h); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.55, 0); g.lineTo(w * 0.7, h); g.stroke();
    g.lineWidth = 2; for (let y = 20; y < h; y += 26) { g.beginPath(); g.moveTo(w * 0.32, y + 20); g.lineTo(w * 0.66, y); g.stroke(); }
    g.fillStyle = '#ff2d55'; g.fillRect(w / 2 - 4, 0, 8, 8);
  }
  function rail(g, w, h) { g.fillStyle = '#7c8794'; g.fillRect(0, h * 0.35, w, 8); g.fillRect(0, h * 0.6, w, 6); for (let x = 2; x < w; x += 30) g.fillRect(x, h * 0.3, 6, h * 0.7); }

  /* backdrops */
  function skyline(far) {
    return (g, w, h, p, r) => {
      const base = h * 0.6;
      for (let x = 0; x < w;) {
        const bw = 24 + r() * (far ? 40 : 60), bh = (far ? 40 : 60) + r() * (far ? 80 : 120);
        g.fillStyle = far ? p.far : p.near; g.fillRect(x, base - bh, bw, bh + 4);
        if (!far) for (let y = base - bh + 8; y < base - 6; y += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 7) if (r() < 0.35) { g.fillStyle = r() < 0.7 ? p.win : p.win2; g.fillRect(xx, y, 3, 4); }
        if (!far && r() < 0.15) { g.fillStyle = p.win2; g.fillRect(x + bw / 2 - 1, base - bh - 14, 2, 14); g.fillRect(x + bw / 2 - 2, base - bh - 16, 4, 3); }
        x += bw + (far ? 0 : r() * 6);
      }
    };
  }
  function stars(g, w, h, p, r) {
    for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; g.fillRect(r() * w, r() * h * 0.45, 1.5, 1.5); }
    g.fillStyle = p.moon || '#f6efd6'; g.beginPath(); g.arc(w * 0.72, h * 0.14, 14, 0, 6.3); g.fill();
    g.fillStyle = p.sky[0]; g.beginPath(); g.arc(w * 0.72 + 6, h * 0.12, 12, 0, 6.3); g.fill();
  }
  function cranes(g, w, h, p, r) {
    g.strokeStyle = p.far; g.lineWidth = 3;
    for (let x = 40; x < w; x += 180 + r() * 120) {
      const t = h * 0.6, top = t - 90 - r() * 30;
      g.beginPath(); g.moveTo(x, t); g.lineTo(x, top); g.lineTo(x + 90, top); g.moveTo(x - 30, top); g.lineTo(x, top); g.stroke();
      g.beginPath(); g.moveTo(x + 70, top); g.lineTo(x + 70, top + 40); g.stroke();
      g.fillStyle = '#ff2d55'; g.fillRect(x - 2, top - 6, 4, 4);
    }
  }

  DRIVE.start({
    id: 'parcel', title: 'Night Parcel', mode: 'courier', unit: 'Route', topKmh: 140, lanes: 3, fullLevels: 3, engineTone: 1.25,
    tagline: 'One van. One city. The clock is already running.',
    story: 'You are the last courier on shift and the parcels must arrive tonight. Thread your electric van through traffic, hit every checkpoint for extra time and reach the drop-off before the clock hits zero.',
    demoEnd: 'Docklands delivered. Uptown and the Skyline Bridge still have parcels waiting.',
    ending: 'Every parcel delivered before sunrise. The depot lights go out and the city finally sleeps.',
    playerColor: '#34e0ff', car: van,
    vehicles: [{ w: 560, draw: sedan('#5b6cff') }, { w: 560, draw: sedan('#d9d4c7', '#b8b2a5') }, { w: 560, draw: cab }, { w: 560, draw: sedan('#b23a48') },
      { w: 760, ch: 130, draw: bus }, { w: 700, ch: 130, draw: truck }],
    gates: { start: { text: 'DEPOT', color: '#34e0ff', ink: '#002a33', post: '#2c3038' }, finish: { text: 'DROP-OFF', color: '#34e0ff', ink: '#002a33', post: '#2c3038' },
      check: { text: 'CHECKPOINT', color: '#ffd34d', ink: '#2a1d00', post: '#2c3038' } },
    sprites: {
      lamp: { w: 900, hit: 0.15, cw: 64, ch: 200, draw: lamp },
      blockA: { w: 2600, hit: 0.9, cw: 120, ch: 220, draw: block('#252a38', '#1b1f2a', '#ffd88a', 3) },
      blockB: { w: 3000, hit: 0.9, cw: 140, ch: 180, draw: block('#3b2c3a', '#2a1f2a', '#8ae8ff', 9) },
      blockC: { w: 2400, hit: 0.9, cw: 110, ch: 260, draw: block('#1f3236', '#15252a', '#ffe9b0', 21) },
      tree: { w: 1200, hit: 0.3, cw: 96, ch: 128, draw: tree },
      boardA: { w: 2200, hit: 0.2, cw: 160, ch: 120, draw: billboard('LATE? NEVER.', '#ff3d8b', '#1c0010') },
      boardB: { w: 2200, hit: 0.2, cw: 160, ch: 120, draw: billboard('HARBOR NOODLES', '#ffd34d', '#2a1d00') },
      boardC: { w: 2200, hit: 0.2, cw: 160, ch: 120, draw: billboard('RINGOV FM', '#34e0ff', '#002a33') },
      cone: { w: 300, hit: 0.8, cw: 48, ch: 60, draw: cone },
      pylon: { w: 1400, hit: 0.3, cw: 80, ch: 260, draw: pylon },
      rail: { w: 1600, hit: 0.9, cw: 120, ch: 60, draw: rail }
    },
    layers: { stars, far: skyline(true), near: skyline(false), cranes },
    pals: {
      dock: { sky: ['#0b0f24', '#2a2350', '#7a3d5c'], fog: '#3b2a48', fogDensity: 3.5, grass: ['#1b1d24', '#17181e'], rumble: ['#d9d4c7', '#c4162a'],
        road: ['#2d3038', '#292c33'], lane: '#e9e5dc', lights: true, dust: '#555a66', far: '#211b33', near: '#141320', win: '#ffd88a', win2: '#ff3d8b',
        layers: [{ k: 'stars', depth: 0.5, seed: 4 }, { k: 'cranes', depth: 1, seed: 7 }, { k: 'near', depth: 2, seed: 2 }] },
      uptown: { sky: ['#05060f', '#141a3a', '#2c3566'], fog: '#1c2244', fogDensity: 4, grass: ['#202330', '#1c1f2b'], rumble: ['#e9e5dc', '#2c3038'],
        road: ['#30333c', '#2b2e36'], lane: '#ffd34d', lights: true, dust: '#555a66', far: '#1a1f3d', near: '#0f1226', win: '#8ae8ff', win2: '#ffd88a',
        layers: [{ k: 'stars', depth: 0.5, seed: 8 }, { k: 'far', depth: 1, seed: 5 }, { k: 'near', depth: 2, seed: 6 }] },
      bridge: { sky: ['#0a0d14', '#1b2430', '#34404e'], fog: '#2a3440', fogDensity: 5, grass: ['#0f1a26', '#0d1721'], rumble: ['#ff7a1a', '#e9e5dc'],
        road: ['#2a2d33', '#26292f'], lane: '#e9e5dc', lights: true, dust: '#556070', far: '#1d2632', near: '#141b24', win: '#ffd88a', win2: '#34e0ff',
        layers: [{ k: 'far', depth: 1, seed: 12 }, { k: 'near', depth: 1.6, seed: 13 }] }
    }
  });
})();
