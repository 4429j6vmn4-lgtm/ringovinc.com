/* Ringov Inc driving engine: a small pseudo-3D road renderer shared by the
   Ringov Inc iPhone driving games. Each game passes its own art, cars, palettes, mode and
   tracks to DRIVE.start(). Modes: 'courier' (beat the clock through traffic),
   'rally' (stage time on loose surfaces, pace notes, damage) and 'race' (laps
   against rival cars). No libraries, no network calls, works offline. */
(function () {
  'use strict';
  const touchDev = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const H = 360, W = touchDev ? Math.max(640, Math.min(820, Math.round(H * Math.max(innerWidth, innerHeight) / Math.max(1, Math.min(innerWidth, innerHeight)) / 2) * 2)) : 640, SEG = 200, ROADW = 2000, CAMH = 1000, DEPTH = 1 / Math.tan(50 * Math.PI / 180),
    PZ = CAMH * DEPTH, DRAW = 200, RUMBLE = 3, MAXV = SEG * 60, CARW = 520, CENTRI = 0.22, LEAD = 14, RUNOUT = 230;

  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIn = (a, b, t) => a + (b - a) * t * t;
  const easeOut = (a, b, t) => a + (b - a) * (1 - (1 - t) * (1 - t));
  const easeInOut = (a, b, t) => a + (b - a) * (0.5 - Math.cos(t * Math.PI) / 2);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => 'rgb(' + (a[0] + (b[0] - a[0]) * t | 0) + ',' + (a[1] + (b[1] - a[1]) * t | 0) + ',' + (a[2] + (b[2] - a[2]) * t | 0) + ')';
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
  const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
  const ord = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  /* road surfaces: a asphalt, d dirt, g gravel, m mud, s snow, i ice */
  const SURF = { a: { grip: 1, drag: 0, rough: 0 }, d: { grip: .74, drag: .03, rough: .35 }, g: { grip: .58, drag: .05, rough: .55 },
    m: { grip: .42, drag: .12, rough: .8 }, s: { grip: .36, drag: .04, rough: .25 }, i: { grip: .24, drag: 0, rough: .05 } };

  /* ---------- audio: tiny synth plus an engine drone ---------- */
  const audio = {
    ctx: null, master: null, noiseBuf: null, muted: false, eng: null,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate; this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start();
      this.eng = { o, o2, g, f };
    },
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; },
    engine(pct, on, tone) {
      if (!this.eng) return;
      const t = this.ctx.currentTime, gear = Math.min(4, Math.floor(pct * 5)), gf = pct * 5 - gear;
      const f = (tone || 1) * (42 + gear * 12 + gf * 62);
      this.eng.o.frequency.setTargetAtTime(f, t, 0.04); this.eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.04);
      this.eng.f.frequency.setTargetAtTime(380 + pct * 900, t, 0.05);
      this.eng.g.gain.setTargetAtTime(on ? 0.05 + pct * 0.06 : 0, t, 0.08);
    },
    play(p, at) {
      const c = this.ctx; if (!c || !p) return;
      const t = at || c.currentTime, d = p.d || 0.15, vol = p.vol == null ? 0.3 : p.vol;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      let src;
      if (p.noise) { src = c.createBufferSource(); src.buffer = this.noiseBuf; }
      else {
        src = c.createOscillator(); src.type = p.type || 'square';
        src.frequency.setValueAtTime(p.f0 || 440, t);
        if (p.f1) src.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + d);
      }
      let node = src;
      if (p.filter) { const f = c.createBiquadFilter(); f.type = p.filterType || 'lowpass'; f.frequency.value = p.filter; node.connect(f); node = f; }
      node.connect(g); g.connect(this.master); src.start(t); src.stop(t + d + 0.02);
    }
  };
  const SND = {
    beep: { type: 'square', f0: 520, d: 0.16, vol: 0.18 }, go: { type: 'square', f0: 1040, d: 0.4, vol: 0.2 },
    crash: { noise: true, d: 0.45, vol: 0.5, filter: 900 }, bump: { noise: true, d: 0.12, vol: 0.2, filter: 400 },
    check: { type: 'triangle', f0: 880, f1: 1320, d: 0.25, vol: 0.25 }, pass: { type: 'sine', f0: 700, f1: 1100, d: 0.12, vol: 0.15 },
    lap: { type: 'triangle', f0: 660, f1: 990, d: 0.3, vol: 0.25 }, fail: { type: 'sawtooth', f0: 300, f1: 90, d: 0.7, vol: 0.25 },
    win: { type: 'triangle', f0: 523, f1: 1046, d: 0.6, vol: 0.3 }, skid: { noise: true, d: 0.2, vol: 0.06, filter: 2400, filterType: 'bandpass' }
  };

  /* ---------- the game ---------- */
  function start(cfg) {
    const root = document.getElementById('game');
    const spLabel = cfg.mode === 'rally' ? 'Hand brake' : cfg.mode === 'race' || cfg.mode === 'hunt' ? 'Boost' : '';
    root.innerHTML =
      '<canvas width="' + W + '" height="' + H + '" aria-label="' + cfg.title + ' game view"></canvas>' +
      '<div class="flash"></div><div class="bar"><i></i></div><div class="note"></div>' +
      '<div class="msg" role="status" aria-live="polite"></div>' +
      '<div class="hud"><div class="hud-c"><b class="main"></b><span class="sub"></span></div>' +
      '<div class="hud-l"><b class="spd"></b><span class="unit">km/h</span><span class="meter"><i></i></span><span class="meterlbl"></span></div>' +
      '<div class="hud-r"><b class="side"></b></div></div>' +
      '<div class="touch"><button data-k="L" aria-label="Steer left">&#9664;&#xFE0E;</button><button data-k="R" aria-label="Steer right">&#9654;&#xFE0E;</button>' +
      '<button data-k="B" aria-label="Brake">Brake</button><button data-k="G" aria-label="Accelerate">Gas</button>' +
      (spLabel ? '<button data-k="X">' + spLabel + '</button>' : '') + '<button data-k="P" aria-label="Pause">II</button></div>' +
      '<div class="screen"></div>';
    document.body.insertAdjacentHTML('beforeend', '<p class="rotate">Turn your phone sideways to play.</p>');
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    const $ = (s) => root.querySelector(s);
    const ui = { flash: $('.flash'), bar: $('.bar i'), note: $('.note'), msg: $('.msg'), main: $('.main'), sub: $('.sub'), spd: $('.spd'),
      meter: $('.meter'), meterI: $('.meter i'), meterLbl: $('.meterlbl'), side: $('.side'), touch: $('.touch'), screen: $('.screen'), hud: $('.hud') };
    const levels = window.GAME_LEVELS || [], demo = !!window.GAME_DEMO;
    const topKmh = cfg.topKmh || 200;

    /* sprites, cars and backdrop layers are drawn once into canvases */
    const sprites = {};
    for (const k in cfg.sprites) { const s = cfg.sprites[k]; sprites[k] = { w: s.w, hit: s.hit == null ? 0.5 : s.hit, img: canvas(s.cw || 128, s.ch || 128, s.draw) }; }
    const carImg = (body, brake) => canvas(160, 100, (g, w, h) => cfg.car(g, w, h, body, brake));
    const playerImgs = [carImg(cfg.playerColor, false), carImg(cfg.playerColor, true)];
    const vehicles = (cfg.vehicles || []).map((v) => ({ w: v.w, img: canvas(v.cw || 160, v.ch || 110, v.draw) }));
    const layerCache = {};

    const keys = new Set(), tk = {};
    const api = { auto: false };
    window.DRIVE_GAME = api;
    let state = 'menu', g = null, last = 0, acc = 0, msgT = 0, flashT = 0, shake = 0, puffs = [], fx = [];

    /* ----- saved progress ----- */
    const SAVE = 'ringov-apk-' + cfg.id;
    const best = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || { level: 0, best: {} }; } catch (e) { return { level: 0, best: {} }; } };
    function saveProgress(level, li, value) {
      const b = best(); b.level = Math.max(b.level || 0, level); b.best = b.best || {};
      const old = b.best[li];
      const better = old == null || (cfg.mode === 'courier' || cfg.mode === 'hunt' ? value > old : value < old);
      if (better) b.best[li] = value;
      try { localStorage.setItem(SAVE, JSON.stringify(b)); } catch (e) { /* storage off */ }
      return better && old != null;
    }

    /* ----- building a track ----- */
    function palette(L) {
      const p = cfg.pals[L.pal] || cfg.pals[Object.keys(cfg.pals)[0]];
      const pc = { raw: p, grass: p.grass.map(rgb), rumble: p.rumble.map(rgb), road: p.road.map(rgb), lane: rgb(p.lane || '#ffffff'),
        fog: rgb(p.fog), fogD: p.fogDensity || 4, surf: {}, rut: p.rut ? rgb(p.rut) : null, lanes: L.lanes == null ? (cfg.lanes || 3) : L.lanes };
      for (const k in (p.surf || {})) pc.surf[k] = p.surf[k].map(rgb);
      pc.layers = (p.layers || []).map((l) => {
        const key = L.pal + ':' + l.k;
        if (!layerCache[key]) layerCache[key] = canvas(W * 2, H, (gg, w, h) => cfg.layers[l.k](gg, w, h, p, rng(l.seed || 3)));
        return { img: layerCache[key], depth: l.depth || 1, off: 0 };
      });
      return pc;
    }
    function build(L) {
      const segs = [], circuit = cfg.mode === 'race' || cfg.mode === 'hunt', s0 = L.surf || 'a';
      let y = 0, lastS = s0;
      const push = (curve, y2, surf) => { const i = segs.length; segs.push({ i, curve, surf, y1: y, y2, items: [], cars: [], gate: null, dark: Math.floor(i / RUMBLE) % 2, p1: {}, p2: {} }); y = y2; lastS = surf; };
      const lead = circuit ? LEAD + 14 : LEAD;
      for (let k = 0; k < lead; k++) push(0, 0, s0);
      const corners = [];
      for (const e of L.road) {
        const len = e[0], c = e[1] || 0, h = (e[2] || 0) * SEG, s = e[3] || s0;
        const en = Math.max(1, Math.round(len * 0.25)), ho = len - 2 * en, y0 = y, y1 = y0 + h;
        if (Math.abs(c) >= 1.5) corners.push({ at: segs.length, end: segs.length + len, c, crest: h < 0 && Math.abs(e[2]) >= 20 });
        for (let k = 0; k < len; k++) {
          const cv = k < en ? easeIn(0, c, k / en) : k < en + ho ? c : easeOut(c, 0, (k - en - ho) / en);
          push(cv, easeInOut(y0, y1, (k + 1) / len), s);
        }
      }
      let fin;
      if (circuit) { const y0 = y; for (let k = 0; k < 90; k++) push(0, easeInOut(y0, 0, (k + 1) / 90), lastS); fin = LEAD + 12; }
      else { fin = segs.length; for (let k = 0; k < RUNOUT; k++) push(0, y, lastS); }
      const course = circuit ? segs.length : fin;
      /* scenery */
      const r = rng(L.seed || 11);
      for (const d of L.decor || []) {
        if (!sprites[d.k]) continue;
        const from = Math.floor((d.from || 0) * course) + (circuit ? 0 : 4), to = Math.floor((d.to == null ? 1 : d.to) * course);
        for (let i = from; i < to; i += Math.max(1, d.every + Math.floor(r() * d.every * (d.jitter == null ? 0.6 : d.jitter)))) {
          const sides = d.side === 'l' ? [-1] : d.side === 'r' ? [1] : d.side === 'lr' ? [-1, 1] : [r() < 0.5 ? -1 : 1];
          for (const sd of sides) segs[i].items.push({ k: d.k, x: sd * (d.min + r() * (d.max - d.min)) });
        }
      }
      /* chevron boards and spectators on the outside of tight corners */
      if (cfg.cornerSigns) for (const k of corners) {
        if (Math.abs(k.c) < 4) continue;
        const sd = k.c > 0 ? -1 : 1, key = k.c > 0 ? cfg.cornerSigns.r : cfg.cornerSigns.l;
        for (let i = k.at + 4; i < k.end - 8; i += 14) if (sprites[key]) segs[i].items.push({ k: key, x: sd * 1.25 });
        if (cfg.crowds && Math.abs(k.c) >= 5 && r() < 0.7) { const ck = cfg.crowds[Math.floor(r() * cfg.crowds.length)]; segs[Math.floor((k.at + k.end) / 2)].items.push({ k: ck, x: -sd * 1.6 }); }
      }
      const gates = cfg.gates || {};
      segs[fin].gate = circuit ? gates.start || { text: 'START', color: '#ffffff', ink: '#000000', post: '#cccccc' } : gates.finish || { text: 'FINISH', color: '#ffffff', ink: '#000000', post: '#cccccc' };
      if (!circuit) segs[LEAD - 2].gate = gates.start || { text: 'START', color: '#ffffff', ink: '#000000', post: '#cccccc' };
      const checks = [];
      if (L.checkpoints) for (let i = 1; i <= L.checkpoints; i++) { const at = Math.floor(LEAD + (fin - LEAD) * i / (L.checkpoints + 1)); checks.push(at); segs[at].gate = gates.check || { text: 'CHECKPOINT', color: '#ffd34d', ink: '#000000', post: '#cccccc' }; }
      return { segs, N: segs.length, len: segs.length * SEG, circuit, fin, checks, corners, course };
    }

    function load(li) {
      const L = levels[li], t = build(L), r = rng((L.seed || 11) * 7 + 1);
      g = Object.assign(t, { li, L, pc: palette(L), cars: [], time: 0, left: L.time || 0, ci: 0, dmg: 0, passes: 0, done: false, count: 3.2, lastBeep: 4, finished: [], hits: 0 });
      const startZ = (g.circuit ? LEAD : LEAD - 4) * SEG;
      g.p = { pos: startZ - PZ, x: g.circuit ? 0.3 : 0, v: 0, vx: 0, dist: 0, boost: 0.35, lap: 1, lapT: 0, bestLap: 0, slip: 0, brake: false, steer: 0 };
      if (g.circuit) g.p.dist = startZ - g.fin * SEG;
      if (cfg.mode === 'courier') {
        const n = L.traffic || 10, lanes = [-2 / 3, 0, 2 / 3];
        for (let i = 0; i < n; i++) {
          const z = (LEAD + 30 + (g.fin - LEAD - 40) * (i + r() * 0.6) / n) * SEG, lane = lanes[Math.floor(r() * 3)];
          addCar({ kind: 'traffic', z, x: lane, lane, v: MAXV * (0.2 + r() * 0.28), img: vehicles.length ? vehicles[Math.floor(r() * vehicles.length)] : null });
        }
      }
      if (cfg.mode === 'hunt') {
        const n = L.traffic || 10, lanes = [-2 / 3, 0, 2 / 3];
        for (let i = 0; i < n; i++) { const lane = lanes[Math.floor(r() * 3)]; addCar({ kind: 'traffic', z: ((LEAD + 60 + (g.N - 80) * (i + r() * 0.6) / n) % g.N) * SEG, x: lane, lane, v: MAXV * (0.25 + r() * 0.25), img: vehicles.length ? vehicles[Math.floor(r() * vehicles.length)] : null }); }
        g.hp = g.maxHp = L.hits || 5;
        g.target = { kind: 'target', z: startZ + 34 * SEG, x: 0, lane: 0, v: MAXV * 0.5, flee: 0, img: { w: CARW * 1.06, img: carImg(cfg.targetColor || '#ff2d55', false) } }; addCar(g.target); g.p.boost = 0.6;
      }
      if (cfg.mode === 'race') {
        const n = L.rivals || 5, names = cfg.rivalNames || [];
        for (let i = 0; i < n; i++) {
          const row = Math.floor((n - 1 - i) / 2) + 1, col = (n - 1 - i) % 2;
          const z = (LEAD + row * 3) * SEG, col2 = col ? -0.3 : 0.3;
          const body = cfg.rivalColors[i % cfg.rivalColors.length];
          addCar({ kind: 'rival', z, x: col2, lane: col2, lineOff: (r() - 0.5) * 0.5, base: MAXV * (L.pace || 0.9) * (0.95 + 0.06 * i / Math.max(1, n - 1)) * (0.99 + r() * 0.02),
            v: 0, dist: z - g.fin * SEG, name: names[i] || ('Car ' + (i + 1)), img: { w: CARW, img: carImg(body, false) }, imgB: carImg(body, true) });
        }
      }
      puffs = []; fx = [];
      const nfx = g.L.fx === 'rain' ? 140 : g.L.fx === 'snow' ? 120 : g.L.fx === 'dust' ? 40 : 0;
      for (let i = 0; i < nfx; i++) fx.push({ x: Math.random() * W, y: Math.random() * H, z: 0.4 + Math.random() * 0.6 });
      for (const l of g.pc.layers) l.off = 0;
    }
    function addCar(c) { c.hit = 0; c.ahead = true; c.finished = false; g.cars.push(c); }
    const segAt = (z) => g.segs[((Math.floor(z / SEG) % g.N) + g.N) % g.N];
    const wrapZ = (z) => g.circuit ? ((z % g.len) + g.len) % g.len : z;
    const ahead = (from, to) => { let d = to - from; if (g.circuit) { d = ((d % g.len) + g.len) % g.len; if (d > g.len / 2) d -= g.len; } return d; };

    /* ----- input ----- */
    function input() {
      if (api.auto) return autopilot();
      const st = ((keys.has('ArrowRight') || keys.has('KeyD') || tk.R) ? 1 : 0) - ((keys.has('ArrowLeft') || keys.has('KeyA') || tk.L) ? 1 : 0);
      return { up: keys.has('ArrowUp') || keys.has('KeyW') || !!tk.G, down: keys.has('ArrowDown') || keys.has('KeyS') || !!tk.B, steer: st,
        sp: keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight') || !!tk.X };
    }
    /* autopilot: used for testing the tracks (DRIVE_GAME.auto = true in the console) */
    function autopilot() {
      const P = g.p, pz = P.pos + PZ, seg = segAt(pz), pct = P.v / MAXV, S = SURF[seg.surf] || SURF.a;
      let cmax = 0;
      for (let n = 0; n < 75; n++) {
        const k = seg.i + n; if (!g.circuit && k >= g.N) break;
        const s = g.segs[k % g.N], ss = SURF[s.surf] || SURF.a;
        cmax = Math.max(cmax, Math.abs(s.curve) * (1 + (1 - ss.grip) * 0.7) / Math.max(0.3, ss.grip + 0.25) * 1.25 * (n < 20 ? 1 : 0.9));
      }
      const safe = cmax > 0 ? Math.min(1, 1 / (CENTRI * cmax)) * 0.97 : 1;
      let tx = 0;
      if (cfg.mode === 'hunt' && ahead(pz, g.target.z) < 16 * SEG && ahead(pz, g.target.z) > 0) tx = g.target.x;
      else if (cfg.mode !== 'rally') {
        let blocked = false;
        for (const c of g.cars) { if (c.kind === 'target') continue; const d = ahead(pz, c.z); if (d > 0 && d < 28 * SEG && Math.abs(c.x - P.x) < 0.4 && c.v < P.v) blocked = true; }
        if (blocked) {
          let bestL = 0, bestD = -1;
          for (const lx of [-0.66, 0, 0.66]) { let near = 1e9; for (const c of g.cars) { const d = ahead(pz, c.z); if (d > -2 * SEG && Math.abs(c.x - lx) < 0.4) near = Math.min(near, d); } if (near > bestD) { bestD = near; bestL = lx; } }
          tx = bestL;
        } else tx = P.x > 0.7 ? 0.6 : P.x < -0.7 ? -0.6 : P.x;
      }
      const slide = 1 + (1 - S.grip) * 0.7;
      const need = 2 * pct * pct * seg.curve * CENTRI * slide, k = 2.1 * Math.min(1, pct * 1.8);
      const steer = clamp((k > 0 ? need / k : 0) + (tx - P.x) * 2.5 - P.vx * 0.3, -1, 1);
      return { up: pct < safe, down: pct > safe + 0.06, steer, sp: (cfg.mode === 'race' || cfg.mode === 'hunt') && P.boost > (P.wasB ? 0.05 : 0.5) && cmax < 2 };
    }

    /* ----- update ----- */
    function update(dt) {
      const P = g.p;
      if (state === 'count') {
        g.count -= dt; const n = Math.ceil(g.count);
        if (n < g.lastBeep && n > 0) { g.lastBeep = n; audio.play(SND.beep); msg(String(n), 0.9); }
        if (g.count <= 0) { state = 'play'; audio.play(SND.go); msg('GO!', 0.9); }
        audio.engine(0.05, true, cfg.engineTone);
        updateHud(); return;
      }
      const I = input(), pz0 = P.pos + PZ, seg = segAt(pz0), S = SURF[seg.surf] || SURF.a, pct = P.v / MAXV;
      const off = Math.abs(P.x) > 1.03, grip = S.grip * (off ? 0.75 : 1);
      let top = MAXV * (1 - S.drag * 1.5) * (1 - g.dmg / 100 * 0.3) * (cfg.topFactor || 1);
      let boosting = false;
      if ((cfg.mode === 'race' || cfg.mode === 'hunt') && I.sp && P.boost > 0.02 && I.up) { boosting = true; P.boost = Math.max(0, P.boost - dt * 0.4); top *= 1.16; }
      P.brake = I.down; P.wasB = boosting;
      if (cfg.mode === 'hunt' && !boosting) P.boost = Math.min(1, P.boost + dt * 0.15);
      if (I.down) P.v -= MAXV * 0.9 * dt;
      else if (I.up) P.v += MAXV * (boosting ? 0.38 : 0.24) * dt * (1 - 0.35 * pct);
      else P.v -= MAXV * 0.16 * dt;
      const hb = cfg.mode === 'rally' && I.sp;
      if (hb) { P.v -= MAXV * 0.3 * dt; P.brake = true; }
      if (P.v > top) P.v = Math.max(top, P.v - MAXV * 0.5 * dt);
      if (off && P.v > MAXV * 0.3) P.v -= MAXV * 0.6 * dt;
      P.v = clamp(P.v, 0, MAXV * 1.25);
      P.steer = I.steer;
      const vin = I.steer * 2.1 * Math.min(1, pct * 1.8) * (hb ? 1.5 : 1);
      P.vx += (vin - P.vx) * Math.min(1, (2.5 + 10 * grip) * dt);
      const slide = 1 + (1 - grip) * 0.7;
      P.x += (P.vx - 2 * pct * pct * seg.curve * CENTRI * slide) * dt;
      if (Math.abs(P.x) > 2.4) { P.x = clamp(P.x, -2.4, 2.4); P.v *= 1 - 1.5 * dt; P.vx = 0; }
      P.slip = Math.abs(P.vx) * (1 - grip) * pct + (hb ? 0.4 * pct : 0);
      P.pos = wrapZ(P.pos + P.v * dt); P.dist += P.v * dt;
      for (const l of g.pc.layers) l.off = (l.off + l.depth * 0.0012 * seg.curve * 60 * pct * dt + 1) % 1;
      if (puffs.length < 60 && (S.rough > 0.3 || off || P.slip > 0.25) && pct > 0.15 && Math.random() < pct * 1.4) {
        const sd = Math.random() < 0.5 ? -1 : 1;
        puffs.push({ x: W / 2 + sd * 52 + (Math.random() - 0.5) * 14, y: H - 14, vx: sd * 20 * Math.random() - P.vx * 30, vy: -16 - Math.random() * 18, t: 0, life: 0.6 + Math.random() * 0.4, r: 6 + Math.random() * 6 });
      }
      for (const pf of puffs) { pf.t += dt; pf.x += pf.vx * dt; pf.y += pf.vy * dt; pf.r += 22 * dt; }
      puffs = puffs.filter((pf) => pf.t < pf.life);
      if (S.rough > 0.3 && pct > 0.4 && Math.random() < S.rough * dt * 3) { shake = Math.max(shake, 0.12); audio.play(SND.bump); }
      if (P.slip > 0.35 && Math.random() < dt * 8) audio.play(SND.skid);

      /* scenery hits */
      const pz = P.pos + PZ, ps = segAt(pz);
      if (Math.abs(P.x) > 0.9) for (const it of ps.items) {
        const sp = sprites[it.k], wn = sp.w / ROADW, cx = it.x < 0 ? it.x - wn / 2 : it.x + wn / 2;
        if (sp.hit > 0 && Math.abs(P.x - cx) < wn * sp.hit / 2 + 0.12) { crash(pct, 1); P.x += P.x > 0 ? -0.18 : 0.18; P.vx = 0; break; }
      }
      /* cars */
      updateCars(dt);
      for (const c of g.cars) {
        const d = ahead(pz, c.z), cw = (c.img ? c.img.w : CARW) / ROADW;
        if (d > -SEG * 0.3 && d < SEG * 0.8 && P.v > c.v && Math.abs(P.x - c.x) < (cw + CARW / ROADW) / 2 * 0.85) {
          if (c.kind === 'target') { ram(c); continue; }
          crash(pct, c.kind === 'rival' ? 0.6 : 0.8); P.v = c.v * 0.7; P.pos = wrapZ(c.z - PZ - SEG * 0.35); c.hit = 1;
          if (c.kind === 'rival') c.x += c.x > P.x ? 0.12 : -0.12;
        }
      }
      if (cfg.mode === 'race') {
        let slip = false;
        for (const c of g.cars) { const d = ahead(pz, c.z); if (d > 2 * SEG && d < 14 * SEG && Math.abs(c.x - P.x) < 0.25) slip = true; }
        if (slip && !boosting) P.boost = Math.min(1, P.boost + dt * 0.22);
        g.slip = slip;
      }
      g.time += dt;
      if (cfg.mode === 'courier') courier(dt, pz); else if (cfg.mode === 'rally') rally(dt, pz); else if (cfg.mode === 'hunt') hunt(dt); else race(dt);
      updateHud(I, pz);
    }
    /* chase mode: every bump from behind wears the runaway car down */
    function ram(c) {
      if (c.flee > 0.6) { g.p.v = Math.min(g.p.v, c.v); return; }
      g.hp--; c.flee = 2.2; c.v = Math.min(MAXV * 1.3, g.p.v * 1.12); g.p.v *= 0.82; flashT = 0.15; shake = 0.25; audio.play(SND.crash); g.left += 2; g.p.boost = Math.min(1, g.p.boost + 0.2);
      msg(g.hp > 0 ? 'Hit! ' + g.hp + ' to go' : (cfg.targetName || 'Runaway') + ' stopped', 1.2);
    }
    function hunt(dt) {
      g.left -= dt;
      if (g.hp <= 0) return end(true);
      if (g.left <= 0) { g.left = 0; return end(false, 'It got away', 'Save the boost for straight roads and hit the car from behind.'); }
    }
    function crash(pct, k) {
      if (pct > 0.12) {
        audio.play(SND.crash); flashT = 0.35; shake = 0.35; g.hits++;
        if (cfg.mode === 'rally') { g.dmg = Math.min(100, g.dmg + (6 + 26 * pct) * k); if (g.dmg >= 100) return end(false, 'Car retired', 'Too much damage. Brake earlier and stay off the trees.'); msg('Damage ' + Math.round(g.dmg) + '%', 1.2); }
      }
      g.p.v *= 0.2;
    }
    function updateCars(dt) {
      const P = g.p, pz = P.pos + PZ, ob = g.cars.map((c) => ({ z: c.z, x: c.x, v: c.v, c })).concat([{ z: pz, x: P.x, v: P.v, c: null }]);
      for (const c of g.cars) {
        const cs = segAt(c.z);
        if (c.kind === 'rival') {
          if (state !== 'play' && state !== 'over') continue;
          if (c.finished) { c.v = Math.max(MAXV * 0.35, c.v - MAXV * 0.3 * dt); }
          else {
            let cmax = 0; for (let n = 0; n < 30; n++) cmax = Math.max(cmax, Math.abs(g.segs[(cs.i + n) % g.N].curve));
            let target = c.base;
            if (cmax > 0) target = Math.min(target, MAXV * Math.min(1, 1 / (CENTRI * cmax)) * 0.97);
            const gap = c.dist - P.dist;
            if (gap > g.len * 0.25) target *= 0.96; else if (gap < -g.len * 0.25) target *= 1.04;
            c.v += clamp(target - c.v, -MAXV * 0.8 * dt, MAXV * 0.22 * dt);
          }
          const line = clamp(cs.curve * 0.1, -0.55, 0.55) + c.lineOff;
          c.x += clamp(line - c.x, -0.5 * dt, 0.5 * dt);
        } else if (c.kind === 'target') {
          const gap = ahead(pz, c.z) / SEG; c.flee = Math.max(0, c.flee - dt);
          let cmax = 0; for (let n = 0; n < 26; n++) cmax = Math.max(cmax, Math.abs(g.segs[(cs.i + n) % g.N].curve));
          let target = MAXV * (g.L.pace || 0.9) * (c.flee > 0 ? 1.18 : gap < 0 ? 0.5 : gap > 90 ? 0.72 : gap > 45 ? 0.88 : 1);
          if (cmax > 0) target = Math.min(target, MAXV * Math.min(1, 1 / (CENTRI * cmax)) * 0.95);
          c.v += clamp(target - c.v, -MAXV * 0.6 * dt, MAXV * 0.4 * dt);
          c.t = (c.t || 0) - dt; if (c.t <= 0) { c.t = 1.4 + Math.random() * 1.6; c.lane = [-0.6, 0, 0.6][Math.floor(Math.random() * 3)]; }
          c.x += clamp(c.lane - c.x, -0.38 * dt, 0.38 * dt);
        } else {
          c.v += clamp((c.v0 || (c.v0 = c.v)) - c.v, 0, MAXV * 0.12 * dt);
          c.x += clamp(c.lane - c.x, -0.6 * dt, 0.6 * dt);
        }
        for (const o of ob) {
          if (o.c === c) continue;
          const d = ahead(c.z, o.z);
          if (d > 0 && d < 12 * SEG && c.v > o.v * 0.98 && Math.abs(c.x - o.x) < 0.42) {
            if (c.kind === 'rival') {
              let dir = c.x >= o.x ? 1 : -1; if (Math.abs(c.x + dir * 0.5) > 0.85) dir = -dir;
              c.x += dir * 1.3 * dt;
            }
            if (c.kind === 'target') { c.lane = o.x > 0 ? -0.6 : 0.6; continue; }
            if (d < 2.5 * SEG) c.v = Math.min(c.v, o.v * 0.98);
          }
        }
        c.x = clamp(c.x, -0.9, 0.9);
        const wasAhead = ahead(pz, c.z) > 0;
        c.z = wrapZ(c.z + c.v * dt); if (c.dist != null) c.dist += c.v * dt;
        if (c.kind === 'traffic') {
          if (g.circuit ? ahead(pz, c.z) < -30 * SEG && ahead(pz, c.z) > -60 * SEG : c.z < pz - 30 * SEG) { const nz = pz + (DRAW - 10 + Math.random() * 40) * SEG; if (g.circuit || nz < g.fin * SEG - 10 * SEG) { c.z = wrapZ(nz); c.lane = [-2 / 3, 0, 2 / 3][Math.floor(Math.random() * 3)]; c.x = c.lane; c.hit = 0; } }
          if (wasAhead && ahead(pz, c.z) <= 0 && !c.hit && Math.abs(c.x - P.x) < 0.44 && P.v > MAXV * 0.5 && state === 'play') {
            g.left += 0.5; g.passes++; P.boost = Math.min(1, P.boost + 0.08); audio.play(SND.pass); msg('Close pass +0.5 s', 0.8);
          }
        }
        if (c.kind === 'rival' && !c.finished && c.dist >= g.L.laps * g.len) { c.finished = true; g.finished.push(c); }
      }
    }
    function courier(dt, pz) {
      g.left -= dt;
      if (g.ci < g.checks.length && pz >= g.checks[g.ci] * SEG) { g.ci++; g.left += g.L.bonus || 15; audio.play(SND.check); msg('Checkpoint +' + (g.L.bonus || 15) + ' s', 1.4); }
      if (pz >= g.fin * SEG) return end(true);
      if (g.left <= 0) { g.left = 0; return end(false, 'Out of time', 'The parcel is late. Weave through traffic and use the close-pass bonus.'); }
    }
    function rally(dt, pz) {
      if (pz >= g.fin * SEG) {
        const m = g.L.medals;
        if (g.time <= m[2]) return end(true);
        return end(false, 'Too slow', 'Stage time ' + fmt(g.time) + '. Beat ' + fmt(m[2]) + ' to qualify for the next stage.');
      }
    }
    function race(dt) {
      const P = g.p, lap = clamp(Math.floor(P.dist / g.len) + 1, 1, g.L.laps);
      if (P.dist >= 0) P.lapT += dt;
      if (lap > P.lap) { if (!P.bestLap || P.lapT < P.bestLap) P.bestLap = P.lapT; P.lap = lap; P.lapT = 0; audio.play(SND.lap); msg(lap === g.L.laps ? 'Final lap' : 'Lap ' + lap, 1.2); }
      if (P.dist >= g.L.laps * g.len) {
        g.place = g.finished.length + 1;
        if (g.place <= (g.L.need || 3)) return end(true);
        return end(false, 'Finished ' + ord(g.place), 'Finish in the top ' + (g.L.need || 3) + ' to go through. Follow a car to fill boost, then pass.');
      }
    }
    function place() { let n = 1; for (const c of g.cars) if (c.kind === 'rival' && (c.finished || c.dist > g.p.dist)) n++; return n; }

    /* ----- HUD ----- */
    function updateHud(I, pz) {
      const P = g.p;
      ui.spd.textContent = Math.round(P.v / MAXV * topKmh);
      pz = pz || P.pos + PZ;
      if (cfg.mode === 'courier') {
        ui.main.textContent = fmt(g.left); ui.main.classList.toggle('warn', g.left < 10);
        ui.sub.textContent = g.checks.length ? 'Checkpoint ' + Math.min(g.ci + 1, g.checks.length) + '/' + g.checks.length + (g.ci >= g.checks.length ? ' · drop-off ahead' : '') : 'Drop-off ahead';
        ui.meter.style.display = 'none'; ui.meterLbl.textContent = '';
        ui.side.textContent = g.passes ? 'Close passes ' + g.passes : '';
        ui.bar.style.width = clamp((pz - LEAD * SEG) / ((g.fin - LEAD) * SEG), 0, 1) * 100 + '%';
      } else if (cfg.mode === 'rally') {
        const m = g.L.medals, nxt = g.time <= m[0] ? ['Gold', m[0]] : g.time <= m[1] ? ['Silver', m[1]] : g.time <= m[2] ? ['Bronze', m[2]] : null;
        ui.main.textContent = fmt(g.time); ui.main.classList.toggle('warn', !nxt);
        ui.sub.textContent = nxt ? nxt[0] + ' ' + fmt(nxt[1]) : 'Over qualifying time';
        ui.meterI.style.width = g.dmg + '%'; ui.meterI.style.background = g.dmg > 66 ? '#ff4d5e' : ''; ui.meterLbl.textContent = 'Damage';
        ui.side.textContent = (SURF_NAMES[segAt(pz).surf] || '');
        ui.bar.style.width = clamp((pz - LEAD * SEG) / ((g.fin - LEAD) * SEG), 0, 1) * 100 + '%';
        paceNote(pz);
      } else if (cfg.mode === 'hunt') {
        const gap = Math.round(ahead(pz, g.target.z) / SEG * 5);
        ui.main.textContent = fmt(g.left); ui.main.classList.toggle('warn', g.left < 10);
        ui.sub.textContent = (cfg.targetName || 'Runaway') + (gap >= 0 ? ' ' + gap + ' m ahead' : ' behind you');
        ui.meterI.style.width = P.boost * 100 + '%'; ui.meterLbl.textContent = 'Boost'; ui.side.textContent = 'Hits ' + (g.maxHp - g.hp) + '/' + g.maxHp;
        ui.bar.style.width = (g.maxHp - g.hp) / g.maxHp * 100 + '%';
      } else {
        const n = 1 + g.cars.length;
        ui.main.textContent = 'P' + place() + ' / ' + n;
        ui.sub.textContent = 'Lap ' + P.lap + '/' + g.L.laps + ' · ' + fmt(P.lapT) + (P.bestLap ? ' · best ' + fmt(P.bestLap) : '');
        ui.meterI.style.width = P.boost * 100 + '%'; ui.meterLbl.textContent = g.slip ? 'Slipstream' : 'Boost';
        ui.side.textContent = '';
        ui.bar.style.width = clamp(P.dist / (g.L.laps * g.len), 0, 1) * 100 + '%';
      }
    }
    const SURF_NAMES = { a: 'Tarmac', d: 'Dirt', g: 'Gravel', m: 'Mud', s: 'Snow', i: 'Ice' };
    function paceNote(pz) {
      const si = Math.floor(pz / SEG);
      let c = null;
      for (const k of g.corners) if (k.at > si - 2 && k.at - si < 120) { c = k; break; } else if (k.at > si + 120) break;
      if (!c || state !== 'play') { ui.note.style.opacity = 0; return; }
      const grade = clamp(Math.round(7 - Math.abs(c.c)), 1, 6), dir = c.c < 0 ? 'Left' : 'Right';
      const nx = g.corners[g.corners.indexOf(c) + 1];
      const into = nx && nx.at - c.end < 40 ? ' <small>into ' + (nx.c < 0 ? 'left' : 'right') + ' ' + clamp(Math.round(7 - Math.abs(nx.c)), 1, 6) + '</small>' : '';
      ui.note.innerHTML = '<span class="arr">' + (c.c < 0 ? '&#8630;' : '&#8631;') + '</span>' + dir + ' ' + grade + (c.end - c.at > 180 ? ' long' : '') + (c.crest ? ' <small>over crest</small>' : '') + into;
      ui.note.style.opacity = 1;
    }
    function msg(t, s) { ui.msg.textContent = t; ui.msg.style.opacity = 1; msgT = s || 1.5; }

    /* ----- render ----- */
    function project(o, wy, wz, camX, camY, camZ) {
      o.cz = wz - camZ; o.s = DEPTH / o.cz;
      o.x = W / 2 - o.s * camX * W / 2; o.y = H / 2 - o.s * (wy - camY) * H / 2; o.w = o.s * ROADW * W / 2;
    }
    function quad(x1, y1, x2, y2, x3, y3, x4, y4) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill(); }
    function drawSeg(seg, f) {
      const a = seg.p1, b = seg.p2, d = seg.dark, pc = g.pc, road = pc.surf[seg.surf] || pc.road;
      ctx.fillStyle = mix(pc.grass[d], pc.fog, f); ctx.fillRect(0, b.y, W, a.y - b.y + 1);
      const r1 = a.w / 6, r2 = b.w / 6;
      ctx.fillStyle = mix(pc.rumble[d], pc.fog, f);
      quad(a.x - a.w - r1, a.y, a.x - a.w, a.y, b.x - b.w, b.y, b.x - b.w - r2, b.y);
      quad(a.x + a.w + r1, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x + b.w + r2, b.y);
      ctx.fillStyle = mix(road[d], pc.fog, f);
      quad(a.x - a.w, a.y + 0.5, a.x + a.w, a.y + 0.5, b.x + b.w, b.y, b.x - b.w, b.y);
      if (seg.surf === 'a' && !d && pc.lanes > 1) {
        const l1 = a.w / 34, l2 = b.w / 34, lw1 = a.w * 2 / pc.lanes, lw2 = b.w * 2 / pc.lanes;
        ctx.fillStyle = mix(pc.lane, pc.fog, f);
        for (let i = 1; i < pc.lanes; i++) { const x1 = a.x - a.w + lw1 * i, x2 = b.x - b.w + lw2 * i; quad(x1 - l1, a.y, x1 + l1, a.y, x2 + l2, b.y, x2 - l2, b.y); }
      } else if (seg.surf !== 'a' && pc.rut) {
        ctx.fillStyle = mix(pc.rut, pc.fog, f);
        for (const o of [-0.45, 0.45]) { const x1 = a.x + a.w * o, x2 = b.x + b.w * o, l1 = a.w * 0.09, l2 = b.w * 0.09; quad(x1 - l1, a.y, x1 + l1, a.y, x2 + l2, b.y, x2 - l2, b.y); }
      }
    }
    function drawGate(seg, f) {
      const p = seg.p1, gt = seg.gate; if (p.cz <= DEPTH) return;
      const s = p.s * W / 2, half = p.w * 1.2, hgt = 1800 * s, bh = 400 * s, pw = Math.max(1, 90 * s);
      ctx.globalAlpha = 1 - f * 0.9;
      ctx.fillStyle = gt.post; ctx.fillRect(p.x - half - pw, p.y - hgt, pw, hgt); ctx.fillRect(p.x + half, p.y - hgt, pw, hgt);
      ctx.fillStyle = gt.color; ctx.fillRect(p.x - half - pw, p.y - hgt, half * 2 + pw * 2, bh);
      if (bh > 5) { ctx.fillStyle = gt.ink; ctx.font = '700 ' + Math.round(bh * 0.62) + 'px "Space Grotesk", Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(gt.text, p.x, p.y - hgt + bh / 2); }
      ctx.globalAlpha = 1;
    }
    function drawSprite(img, ww, s, x, y, ox, f) {
      const dw = ww * s * W / 2, dh = dw * img.height / img.width;
      if (dw < 1 || dw > W * 3) return;
      ctx.globalAlpha = 1 - f * 0.85; ctx.drawImage(img, x + dw * ox, y - dh, dw, dh); ctx.globalAlpha = 1;
    }
    function drawPlayer() {
      const P = g.p, pct = P.v / MAXV, S = SURF[segAt(P.pos + PZ).surf] || SURF.a;
      for (const pf of puffs) { ctx.globalAlpha = 0.45 * (1 - pf.t / pf.life); ctx.fillStyle = g.pc.raw.dust || '#c8b89a'; ctx.beginPath(); ctx.arc(pf.x, pf.y, pf.r, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      const img = playerImgs[P.brake ? 1 : 0], dw = CARW / CAMH * W / 2, dh = dw * img.height / img.width;
      const bounce = (Math.random() - 0.5) * (1 + S.rough * 4 + (Math.abs(P.x) > 1.03 ? 3 : 0)) * pct * 2;
      ctx.save(); ctx.translate(W / 2, H - 4 + bounce); ctx.rotate(P.steer * 0.035 * Math.min(1, pct * 2) - P.vx * 0.02 * (1 - (S.grip || 1)));
      ctx.drawImage(img, -dw / 2, -dh, dw, dh); ctx.restore();
      if (g.pc.raw.lights) {
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,200,0.07)';
        quad(W / 2 - dw * 0.42, H - dh * 0.5, W / 2 + dw * 0.42, H - dh * 0.5, W / 2 + dw * 1.6, H * 0.52, W / 2 - dw * 1.6, H * 0.52);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    function render() {
      const P = g.p, pc = g.pc;
      const base = segAt(P.pos), bp = (((P.pos % SEG) + SEG) % SEG) / SEG;
      const pz = P.pos + PZ, ps = segAt(pz), pp = (((pz % SEG) + SEG) % SEG) / SEG, py = lerp(ps.y1, ps.y2, pp);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 10);
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62), st = pc.raw.sky;
      st.forEach((c, i) => sky.addColorStop(i / (st.length - 1), c));
      ctx.fillStyle = sky; ctx.fillRect(-10, -10, W + 20, H + 20);
      for (const l of pc.layers) {
        const sx = Math.floor(l.off * l.img.width), dy = clamp(-py * 0.0012 * l.depth, -24, 24);
        ctx.drawImage(l.img, -sx, dy); ctx.drawImage(l.img, l.img.width - sx, dy);
      }
      let x = 0, dx = -base.curve * bp;
      const vis = [];
      for (let n = 0; n < DRAW; n++) {
        const k = base.i + n; if (!g.circuit && k >= g.N) break;
        const seg = g.segs[k % g.N], loop = k >= g.N ? g.len : 0;
        project(seg.p1, seg.y1, seg.i * SEG + loop, P.x * ROADW - x, py + CAMH, P.pos);
        project(seg.p2, seg.y2, (seg.i + 1) * SEG + loop, P.x * ROADW - x - dx, py + CAMH, P.pos);
        x += dx; dx += seg.curve;
        const d = n / DRAW; seg.fog = 1 - 1 / Math.exp(d * d * pc.fogD); seg.loop = loop;
        vis.push(seg);
      }
      for (const c of g.cars) { const s = segAt(c.z); s.cars.push(c); }
      for (let k = vis.length - 1; k >= 0; k--) {
        const seg = vis[k], f = seg.fog, a = seg.p1, b = seg.p2;
        if (a.cz > DEPTH && b.y < a.y) drawSeg(seg, f);
        if (a.cz <= DEPTH * 2) { if (seg === ps) drawPlayer(); seg.cars.length = 0; continue; }
        for (const it of seg.items) {
          const sp = sprites[it.k];
          drawSprite(sp.img, sp.w, a.s, a.x + a.s * it.x * ROADW * W / 2, a.y, it.x < 0 ? -1 : 0, f);
        }
        if (seg.gate) drawGate(seg, f);
        const list = seg.cars.slice();
        if (seg === ps) list.push(null);
        list.sort((m, n) => (n ? n.z : pz % g.len) - (m ? m.z : pz % g.len));
        for (const c of list) {
          if (!c) { drawPlayer(); continue; }
          const t = ((c.z % SEG) + SEG) % SEG / SEG, s = lerp(a.s, b.s, t);
          if (lerp(a.cz, b.cz, t) < PZ * 0.5) continue;
          const cx = lerp(a.x, b.x, t) + s * c.x * ROADW * W / 2, cy = lerp(a.y, b.y, t);
          const im = c.imgB && c.v < MAXV * 0.5 && c.kind === 'rival' ? c.imgB : c.img.img;
          drawSprite(im, c.img.w, s, cx, cy, -0.5, f);
        }
        seg.cars.length = 0;
      }
      for (const c of g.cars) segAt(c.z).cars.length = 0;
      if (!vis.includes(ps)) drawPlayer();
      if (fx.length) drawFx();
      ctx.restore();
    }
    function drawFx() {
      const P = g.p, pct = P.v / MAXV, kind = g.L.fx, dt = 1 / 60, c = segAt(P.pos + PZ).curve;
      ctx.fillStyle = kind === 'snow' ? 'rgba(255,255,255,0.85)' : kind === 'rain' ? 'rgba(200,215,255,0.45)' : 'rgba(220,190,140,0.35)';
      ctx.strokeStyle = 'rgba(200,215,255,0.4)';
      for (const p of fx) {
        if (kind === 'rain') {
          p.y += (520 + pct * 300) * p.z * dt; p.x += (-c * 18 * pct - P.steer * 30 * pct) * dt * p.z + (p.x - W / 2) * pct * 1.2 * dt;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y - 12 * p.z); ctx.stroke();
        } else {
          p.y += (kind === 'snow' ? 40 : 8) * p.z * dt + (p.y - H * 0.4) * pct * 1.6 * dt; p.x += (Math.sin(p.y * 0.05) * 10 - c * 22 * pct) * dt + (p.x - W / 2) * pct * 1.6 * dt;
          ctx.fillRect(p.x, p.y, 2.2 * p.z, 2.2 * p.z);
        }
        if (p.y > H || p.x < -10 || p.x > W + 10) { p.x = Math.random() * W; p.y = kind === 'rain' ? -10 : Math.random() * H * 0.6; }
      }
    }

    /* ----- screens ----- */
    function screen(html, btns) {
      ui.screen.innerHTML = '<div class="panel">' + html + '<div class="btns"></div></div>';
      const bx = ui.screen.querySelector('.btns');
      for (const b of btns) {
        const el = document.createElement(b.href ? 'a' : 'button'); el.className = 'b' + (b.primary ? ' primary' : ''); el.textContent = b.label;
        if (b.href) el.href = b.href; else el.addEventListener('click', b.fn);
        bx.appendChild(el);
      }
      ui.screen.style.display = 'grid'; ui.hud.style.visibility = 'hidden'; ui.touch.classList.remove('on'); ui.note.style.opacity = 0;
      const f = bx.querySelector('.primary'); if (f) f.focus();
    }
    function hideScreen() { ui.screen.style.display = 'none'; ui.screen.innerHTML = ''; ui.hud.style.visibility = ''; if (isTouch) ui.touch.classList.add('on'); }
    const controls = () => isTouch ? '<p class="controls"><b>&#9664;&#xFE0E; &#9654;&#xFE0E;</b> steer · <b>Gas</b> and <b>Brake</b> on the right' + (spLabel ? ' · <b>' + spLabel + '</b> ' + (cfg.mode === 'rally' ? 'for tight corners' : 'for extra speed') : '') + '</p>' : '<p class="controls"><b>&uarr; / W</b> gas · <b>&darr; / S</b> brake · <b>&larr; &rarr; / A D</b> steer' +
      (cfg.mode === 'rally' ? ' · <b>Space</b> hand brake' : cfg.mode === 'race' || cfg.mode === 'hunt' ? ' · <b>Space</b> boost' : '') + ' · <b>Esc</b> pause · <b>M</b> sound' +
      (isTouch ? '<br>On a touch screen use the buttons on screen.' : '') + '</p>';
    // Demo only: straight to this game's checkout, plus the shop page for PayPal.
    const offer = () => demo ? [{ label: 'About the full game · $10', href: '../#' + cfg.id }] : [];
    const shop = '../#' + cfg.id;
    function menu() {
      state = 'menu'; audio.engine(0, false);
      const b = best(), btns = [{ label: 'Play', primary: true, fn: () => begin(0) }];
      for (let i = 1; i < levels.length && i <= b.level; i++) btns.push({ label: (cfg.unit || 'Track') + ' ' + (i + 1), fn: () => begin(i) });
      btns.push({ label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); menu(); } });
      const bests = levels.map((L, i) => b.best && b.best[i] != null ? L.name + ' ' + (cfg.mode === 'courier' || cfg.mode === 'hunt' ? fmt(b.best[i]) + ' left' : fmt(b.best[i])) : '').filter(Boolean).join(' · ');
      screen('<p class="kicker">Ringov Inc · ' + (demo ? 'Free preview' : 'Full game') + '</p><h1>' + cfg.title + '</h1><p class="tag">' + cfg.tagline + '</p>' +
        '<p class="story">' + cfg.story + '</p>' + controls() +
        (demo ? '<p class="demo">This preview has ' + (cfg.unit || 'track').toLowerCase() + ' 1 of ' + cfg.fullLevels + '. The full iPhone game will cost $10 USD and is not on sale yet: see <a href="' + shop + '">ringovinc.com</a>.</p>' : '') +
        (bests ? '<p class="best">Best: ' + bests + '</p>' : ''), btns);
    }
    function begin(li) {
      audio.init(); load(li); hideScreen(); state = 'count'; last = performance.now(); acc = 0;
      msg(levels[li].name, 2.2);
    }
    function pause() {
      if (state !== 'play' && state !== 'count') return;
      g.resume = state; state = 'pause'; audio.engine(0, false); keys.clear(); for (const k in tk) tk[k] = false;
      screen('<h2>Paused</h2><p class="tag">' + g.L.name + '</p>', [
        { label: 'Resume', primary: true, fn: () => { hideScreen(); state = g.resume; last = performance.now(); } },
        { label: 'Restart', fn: () => begin(g.li) },
        { label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); state = g.resume; pause(); } },
        { label: 'Main menu', fn: menu }
      ]);
    }
    function end(win, title, why) {
      if (state !== 'play') return;
      state = 'over'; audio.engine(0, false); ui.note.style.opacity = 0;
      setTimeout(() => endScreen(win, title, why), 900);
      audio.play(win ? SND.win : SND.fail); msg(win ? (cfg.mode === 'race' ? ord(g.place) + ' place' : 'Finish!') : title, 1.2);
    }
    function endScreen(win, title, why) {
      state = 'done';
      const L = g.L, li = g.li, next = li + 1;
      if (!win) {
        return screen('<p class="kicker">' + L.name + '</p><h2>' + title + '</h2><p class="story">' + why + '</p>',
          [{ label: 'Try again', primary: true, fn: () => begin(li) }, ...offer(), { label: 'Main menu', fn: menu }]);
      }
      let stats, value, rec = false;
      if (cfg.mode === 'courier') { value = Math.round(g.left * 10) / 10; stats = 'Delivered with ' + fmt(g.left) + ' to spare · close passes ' + g.passes + ' · bumps ' + g.hits; }
      else if (cfg.mode === 'rally') { value = Math.round(g.time * 10) / 10; const m = L.medals; const medal = g.time <= m[0] ? 'Gold' : g.time <= m[1] ? 'Silver' : 'Bronze'; stats = medal + ' · stage time ' + fmt(g.time) + ' · damage ' + Math.round(g.dmg) + '%'; }
      else if (cfg.mode === 'hunt') { value = Math.round(g.left * 10) / 10; stats = (cfg.targetName || 'Runaway') + ' stopped with ' + fmt(g.left) + ' left · close passes ' + g.passes; }
      else { value = Math.round(g.time * 10) / 10; stats = ord(g.place) + ' of ' + (g.cars.length + 1) + ' · race time ' + fmt(g.time) + (g.p.bestLap ? ' · best lap ' + fmt(g.p.bestLap) : ''); }
      rec = saveProgress(next, li, value);
      const s = '<p class="stats">' + stats + (rec ? '<br><b>New best</b>' : '') + '</p>';
      if (next < levels.length) {
        screen('<p class="kicker">' + (cfg.unit || 'Track') + ' ' + next + ' complete</p><h2>' + L.name + '</h2>' + s + (L.outro ? '<p class="story">' + L.outro + '</p>' : ''),
          [{ label: 'Next: ' + levels[next].name, primary: true, fn: () => begin(next) }, { label: 'Again', fn: () => begin(li) }, { label: 'Main menu', fn: menu }]);
      } else if (demo) {
        screen('<p class="kicker">Preview complete</p><h2>' + cfg.title + '</h2>' + s + '<p class="story">' + (cfg.demoEnd || '') + ' The full game has ' + cfg.fullLevels + ' ' + (cfg.unit || 'track').toLowerCase() + 's, will be an iPhone and iPad app for $10 USD. It is not on sale yet.</p>',
          [Object.assign(offer()[0], { primary: true }), { label: 'Play again', fn: () => begin(0) }]);
      } else {
        screen('<p class="kicker">You win</p><h2>' + cfg.title + '</h2>' + s + '<p class="story">' + cfg.ending + '</p>', [{ label: 'Play again', primary: true, fn: () => begin(0) }, { label: 'Main menu', fn: menu }]);
      }
    }

    /* ----- input wiring ----- */
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (isTouch) root.classList.add('is-touch');
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && (state === 'play' || state === 'count')) e.preventDefault();
      if (e.code === 'KeyM') { audio.setMuted(!audio.muted); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play' || state === 'count') pause(); return; }
      keys.add(e.code);
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    for (const b of ui.touch.querySelectorAll('button')) {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); if (k === 'P') return pause(); tk[k] = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
      const off = (e) => { e.preventDefault(); tk[k] = false; b.classList.remove('down'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    /* ----- main loop ----- */
    function frame(now) {
      requestAnimationFrame(frame);
      if (!g) return;
      let dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (state === 'play' || state === 'count' || state === 'over') {
        acc += dt;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          if (state === 'over') { g.p.v = Math.max(0, g.p.v - MAXV * 0.5 / 60); g.p.pos = wrapZ(g.p.pos + g.p.v / 60); updateCars(1 / 60); }
          else update(1 / 60);
          if (state !== 'play' && state !== 'count' && state !== 'over') break;
        }
        if (state === 'play' || state === 'count') audio.engine(g.p.v / MAXV, true, cfg.engineTone);
      }
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) ui.msg.style.opacity = 0; }
      if (flashT > 0) { flashT -= dt; ui.flash.style.opacity = Math.max(0, flashT / 0.35) * 0.8; }
      if (shake > 0) shake = Math.max(0, shake - dt);
      render();
    }
    load(0); menu(); requestAnimationFrame((t) => { last = t; frame(t); });
    api.back = () => { if (state === 'play' || state === 'count') { pause(); return true; } if (state === 'pause' || state === 'done') { menu(); return true; } return false; };
    window.GAME_BACK = api.back; api.pause = pause;
    api.shot = () => { render(); const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(cv, 0, 0, 960, 540); return c.toDataURL('image/png'); };
    api.begin = begin; api.state = () => state; api.g = () => g;
    /* testing: run the simulation without drawing (DRIVE_GAME.sim(seconds)) */
    api.sim = (secs) => { for (let i = 0; i < secs * 60 && (state === 'play' || state === 'count'); i++) update(1 / 60); return state; };
  }

  window.DRIVE = { start, rng, canvas };
})();
