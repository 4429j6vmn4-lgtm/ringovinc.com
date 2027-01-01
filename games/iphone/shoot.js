/* Ringov Inc tactical engine: a small hand-written WebGL 3D engine for the 
   Ringov Inc iPhone shooters. Real 3D maps built from a text grid, cel-style lighting,
   chunky characters, hitscan weapons, a round economy and bots.
   Modes: 'defuse' (plant or stop the charge), 'rescue' (free the captives) and
   'ladder' (free-for-all, every kill moves you to the next weapon).
   No libraries, no network calls, works offline. */
(function () {
  'use strict';
  const C = 2, EYE = 1.62, RAD = 0.33, GRAV = 19, FOV = 74 * Math.PI / 180;
  const SOLID = { '#': 3.6, W: 3.6, X: 6.5, O: 5, '=': 1.15, h: 1.05 };
  const MATOF = { '#': 0, W: 1, X: 2, O: 2, '=': 3, h: 1 };
  const ROUND_WIN = 4, HALF = 3;

  /* ---------- small helpers ---------- */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  /* ---------- matrices (column-major) ---------- */
  const I4 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  const T = (x, y, z) => { const m = I4(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const S = (x, y, z) => { const m = I4(); m[0] = x; m[5] = y; m[10] = z; return m; };
  const RY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const RX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  function chain() { let m = arguments[0]; for (let i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
  function persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]); }
  const fwd = (yaw, pitch) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

  /* ---------- audio ---------- */
  const audio = {
    ctx: null, master: null, noise: null, muted: false,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.45; this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    },
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.45; },
    play(p, vol) {
      const c = this.ctx; if (!c || !p) return; vol = (p.vol || 0.3) * (vol == null ? 1 : vol); if (vol < 0.01) return;
      const t = c.currentTime, d = p.d || 0.15, g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      let src; if (p.noise) { src = c.createBufferSource(); src.buffer = this.noise; } else { src = c.createOscillator(); src.type = p.type || 'square'; src.frequency.setValueAtTime(p.f0 || 440, t); if (p.f1) src.frequency.exponentialRampToValueAtTime(p.f1, t + d); }
      let node = src; if (p.filter) { const f = c.createBiquadFilter(); f.type = p.ft || 'lowpass'; f.frequency.value = p.filter; node.connect(f); node = f; }
      node.connect(g); g.connect(this.master); src.start(t); src.stop(t + d + 0.02);
    }
  };
  const SND = {
    pistol: { noise: true, d: 0.14, vol: 0.32, filter: 2600 }, smg: { noise: true, d: 0.09, vol: 0.26, filter: 3200 }, rifle: { noise: true, d: 0.16, vol: 0.36, filter: 1800 },
    shotgun: { noise: true, d: 0.3, vol: 0.45, filter: 1200 }, marks: { noise: true, d: 0.45, vol: 0.5, filter: 900 }, knife: { noise: true, d: 0.08, vol: 0.15, filter: 5000, ft: 'highpass' },
    reload: { type: 'square', f0: 300, f1: 500, d: 0.08, vol: 0.12 }, empty: { type: 'square', f0: 900, d: 0.03, vol: 0.1 },
    hit: { type: 'square', f0: 1400, d: 0.04, vol: 0.12 }, head: { type: 'triangle', f0: 1800, f1: 2600, d: 0.12, vol: 0.2 },
    hurt: { type: 'sawtooth', f0: 220, f1: 120, d: 0.15, vol: 0.2 }, beep: { type: 'square', f0: 1500, d: 0.06, vol: 0.12 },
    plant: { type: 'triangle', f0: 600, f1: 1200, d: 0.35, vol: 0.25 }, boom: { noise: true, d: 1.4, vol: 0.7, filter: 400 },
    win: { type: 'triangle', f0: 523, f1: 1046, d: 0.6, vol: 0.28 }, lose: { type: 'sawtooth', f0: 330, f1: 110, d: 0.6, vol: 0.2 },
    buy: { type: 'triangle', f0: 900, f1: 1300, d: 0.1, vol: 0.15 }, step: { noise: true, d: 0.05, vol: 0.05, filter: 500 }, use: { type: 'sine', f0: 700, f1: 1000, d: 0.12, vol: 0.15 }
  };

  /* ---------- weapons ---------- */
  const WEAP = {
    knife: { id: 'knife', name: 'Knife', slot: 2, melee: true, dmg: 55, rate: 0.5, kill: 1500, speed: 1.08 },
    pistol: { id: 'pistol', name: 'Sidearm', slot: 1, dmg: 27, rate: 0.16, mag: 12, res: 48, spread: 0.008, move: 0.025, recoil: 0.012, reload: 1.4, price: 200, kill: 300, speed: 1 },
    smg: { id: 'smg', name: 'Stinger SMG', slot: 0, dmg: 21, rate: 0.075, mag: 30, res: 120, spread: 0.02, move: 0.015, recoil: 0.005, reload: 2.0, price: 1250, kill: 600, speed: 0.98 },
    shotgun: { id: 'shotgun', name: 'Breacher', slot: 0, dmg: 17, pellets: 8, rate: 0.8, mag: 7, res: 28, spread: 0.065, move: 0.01, recoil: 0.04, reload: 2.4, price: 1400, kill: 900, speed: 0.95 },
    rifle: { id: 'rifle', name: 'Vanguard Rifle', slot: 0, dmg: 34, rate: 0.1, mag: 30, res: 90, spread: 0.005, move: 0.05, recoil: 0.008, reload: 2.3, price: 2700, kill: 300, speed: 0.92 },
    marks: { id: 'marks', name: 'Longshot', slot: 0, dmg: 115, rate: 1.25, mag: 5, res: 20, spread: 0.001, move: 0.08, unscoped: 0.06, scope: true, recoil: 0.03, reload: 3.0, price: 4250, kill: 100, speed: 0.85 }
  };
  const BUYLIST = ['smg', 'shotgun', 'rifle', 'marks', 'armor'];
  /* first-person models: boxes [x, y, z, w, h, d, colour key] in camera space (gun points along -z) */
  const VM = {
    knife: [[0.22, -0.26, -0.42, 0.04, 0.05, 0.14, 'w'], [0.22, -0.24, -0.56, 0.015, 0.035, 0.16, 'g']],
    pistol: [[0.22, -0.22, -0.48, 0.06, 0.07, 0.26, 'a'], [0.22, -0.29, -0.42, 0.05, 0.12, 0.06, 'w'], [0.22, -0.2, -0.6, 0.03, 0.03, 0.04, 'm']],
    smg: [[0.22, -0.22, -0.5, 0.08, 0.09, 0.34, 'a'], [0.22, -0.31, -0.44, 0.05, 0.14, 0.06, 'w'], [0.22, -0.3, -0.55, 0.04, 0.12, 0.05, 'm'], [0.22, -0.2, -0.7, 0.035, 0.035, 0.1, 'm']],
    shotgun: [[0.22, -0.22, -0.52, 0.09, 0.09, 0.5, 'a'], [0.22, -0.27, -0.6, 0.07, 0.05, 0.2, 'w'], [0.22, -0.28, -0.32, 0.06, 0.12, 0.14, 'w'], [0.22, -0.19, -0.8, 0.05, 0.05, 0.06, 'm']],
    rifle: [[0.22, -0.22, -0.52, 0.08, 0.1, 0.5, 'a'], [0.22, -0.31, -0.46, 0.05, 0.13, 0.06, 'w'], [0.22, -0.32, -0.58, 0.05, 0.14, 0.07, 'm'], [0.22, -0.16, -0.5, 0.03, 0.04, 0.16, 'g'], [0.22, -0.21, -0.82, 0.035, 0.035, 0.14, 'm'], [0.22, -0.24, -0.25, 0.07, 0.11, 0.14, 'w']],
    marks: [[0.22, -0.22, -0.55, 0.08, 0.1, 0.62, 'a'], [0.22, -0.13, -0.5, 0.06, 0.06, 0.26, 'm'], [0.22, -0.31, -0.46, 0.05, 0.13, 0.06, 'w'], [0.22, -0.21, -0.92, 0.03, 0.03, 0.2, 'm'], [0.22, -0.25, -0.22, 0.07, 0.12, 0.16, 'w']]
  };

  /* ---------- texture atlas: greyscale detail, 4 x 4 cells ---------- */
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(7);
    const cell = (k, fn) => { const x = (k % 4) * 64, y = Math.floor(k / 4) * 64; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 64, 64); g.clip(); fn(); g.restore(); };
    const noise = (a, b) => { for (let i = 0; i < 260; i++) { const v = Math.floor(rnd(a, b)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * 64, r() * 64, 2, 2); } };
    cell(0, () => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 64, 64); noise(190, 235); g.fillStyle = '#8a8a8a'; for (let y = 0; y < 64; y += 16) { g.fillRect(0, y, 64, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < 64; x += 32) g.fillRect(x, y, 2, 16); } });
    cell(1, () => { g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 64, 64); noise(180, 230); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 64, 3); g.fillRect(0, 31, 64, 2); g.fillRect(0, 0, 3, 64); g.fillRect(31, 0, 2, 64); g.fillStyle = '#ffffff'; g.fillRect(4, 4, 26, 2); g.fillRect(35, 35, 26, 2); });
    cell(2, () => { g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, 64, 64); noise(200, 245); g.fillStyle = '#a0a0a0'; for (let y = 0; y < 64; y += 21) g.fillRect(0, y, 64, 2); g.fillStyle = '#ffffff'; g.fillRect(0, 60, 64, 4); });
    cell(3, () => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 64, 64); noise(170, 220); g.fillStyle = '#808080'; for (let y = 0; y < 64; y += 13) g.fillRect(0, y, 64, 2); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); g.lineWidth = 4; g.strokeStyle = '#8a8a8a'; g.beginPath(); g.moveTo(4, 4); g.lineTo(60, 60); g.stroke(); });
    cell(4, () => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 64, 64); noise(205, 245); g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(0, 32, 64, 1); g.fillRect(32, 0, 1, 64); });
    cell(5, () => { g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 14; i++) { const v = Math.floor(rnd(185, 235)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.beginPath(); g.ellipse(r() * 64, r() * 64, rnd(6, 11), rnd(5, 9), r() * 3, 0, 6.3); g.fill(); } });
    cell(6, () => { g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 500; i++) { const v = Math.floor(rnd(170, 250)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * 64, r() * 64, 1, 3); } });
    cell(7, () => { g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 64, 64); noise(205, 240); });
    return c;
  }

  /* ---------- GL ---------- */
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aU;attribute vec2 aT;uniform mat4 uVP;uniform mat4 uM;uniform vec3 uTint;uniform float uUseTint;' +
    'varying vec3 vW;varying vec3 vN;varying vec3 vC;varying vec2 vU;varying vec2 vT;' +
    'void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=(uM*vec4(aN,0.0)).xyz;vC=mix(aC,aC*uTint,uUseTint);vU=aU;vT=aT;gl_Position=uVP*w;}';
  const FS = 'precision mediump float;uniform sampler2D uTex;uniform vec3 uSun;uniform vec3 uFog;uniform vec3 uCam;uniform vec2 uFogR;uniform float uEmit;uniform vec3 uAmb;' +
    'varying vec3 vW;varying vec3 vN;varying vec3 vC;varying vec2 vU;varying vec2 vT;' +
    'void main(){vec3 n=normalize(vN);float d=max(dot(n,uSun),0.0);float band=d>0.55?1.0:(d>0.18?0.72:0.5);' +
    'float tx=1.0;if(vT.x>=0.0){tx=texture2D(uTex,vT+fract(vU)*0.24+0.005).r;}' +
    'vec3 col=vC*(uAmb+0.62*band)*(0.7+0.38*tx);col+=vec3(0.06)*max(n.y,0.0);' +
    'col=mix(col,vC,uEmit);float f=smoothstep(uFogR.x,uFogR.y,length(vW-uCam));gl_FragColor=vec4(mix(col,uFog,f*(1.0-uEmit*0.5)),1.0);}';
  const VS2 = 'attribute vec3 aP;attribute vec3 aC;uniform mat4 uVP;uniform float uPS;varying vec3 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.0);gl_PointSize=min(uPS/max(gl_Position.w,0.5),10.0);}';
  const FS2 = 'precision mediump float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.0);}';
  const VS3 = 'attribute vec2 aP;varying float vY;void main(){vY=aP.y;gl_Position=vec4(aP,0.999,1.0);}';
  const FS3 = 'precision mediump float;uniform vec3 uTop;uniform vec3 uBot;uniform float uH;varying float vY;void main(){float t=smoothstep(uH-0.15,uH+0.9,vY);gl_FragColor=vec4(mix(uBot,uTop,t),1.0);}';

  function program(gl, vs, fs) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const o = { p, a: {}, u: {} };
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < na; i++) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); }
    const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < nu; i++) { const n = gl.getActiveUniform(p, i).name; o.u[n] = gl.getUniformLocation(p, n); }
    return o;
  }

  /* mesh builder: 13 floats per vertex (pos, normal, colour, uv, atlas cell) */
  function Builder() { this.v = []; }
  Builder.prototype.quad = function (p0, p1, p2, p3, n, c0, c1, u, cellIdx) {
    const at = cellIdx < 0 ? [-1, -1] : [(cellIdx % 4) * 0.25, Math.floor(cellIdx / 4) * 0.25];
    const P = [p0, p1, p2, p0, p2, p3], U = [[0, 0], [u[0], 0], [u[0], u[1]], [0, 0], [u[0], u[1]], [0, u[1]]], CC = [c0, c0, c1, c0, c1, c1];
    for (let i = 0; i < 6; i++) this.v.push(P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], CC[i][0], CC[i][1], CC[i][2], U[i][0], U[i][1], at[0], at[1]);
  };
  /* axis-aligned box from (x0,y0,z0) to (x1,y1,z1); top colour ct, side colours bottom cb -> top cs */
  Builder.prototype.box = function (x0, y0, z0, x1, y1, z1, cb, cs, ct, cellIdx, tile, skip) {
    const tu = tile || 0.5, sk = skip || {};
    const w = x1 - x0, d = z1 - z0, h = y1 - y0;
    if (!sk.n) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], cb, cs, [w * tu, h * tu], cellIdx);
    if (!sk.s) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], cb, cs, [w * tu, h * tu], cellIdx);
    if (!sk.w) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], cb, cs, [d * tu, h * tu], cellIdx);
    if (!sk.e) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], cb, cs, [d * tu, h * tu], cellIdx);
    if (!sk.t) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], ct, ct, [w * tu, d * tu], cellIdx);
    if (sk.b === false) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], cb, cb, [w * tu, d * tu], cellIdx);
  };

  /* ===================================================================== */
  function start(cfg) {
    const root = document.getElementById('game');
    root.innerHTML = '<canvas class="view"></canvas><div class="scope"></div><div class="hurt"></div>' +
      '<div class="hud"><div class="cross"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i></div><div class="hitmark"></div>' +
      '<div class="top"><span class="sa"></span><span class="clock"></span><span class="sb"></span></div>' +
      '<div class="tl"><canvas class="radar" width="170" height="170"></canvas></div><div class="feed"></div>' +
      '<div class="money"></div><div class="bl"><span><b class="hp"></b><small>HP</small></span><span><b class="ar"></b><small>ARMOR</small></span></div>' +
      '<div class="br"><span class="wname"></span><b class="ammo"></b> <small class="res"></small></div>' +
      '<div class="center"></div><div class="sub"></div><div class="prog"><span></span><i><b></b></i></div><div class="hint"></div><div class="spec"></div>' +
      '<div class="buy"></div><div class="board"></div></div><div class="screen"></div>';
    const $ = (s) => root.querySelector(s);
    const ui = { cv: $('canvas.view'), scope: $('.scope'), hurt: $('.hurt'), cross: $('.cross'), hit: $('.hitmark'), sa: $('.sa'), sb: $('.sb'), clock: $('.clock'),
      radar: $('.radar'), feed: $('.feed'), money: $('.money'), hp: $('.hp'), ar: $('.ar'), wname: $('.wname'), ammo: $('.ammo'), res: $('.res'),
      center: $('.center'), sub: $('.sub'), prog: $('.prog'), progT: $('.prog span'), progB: $('.prog b'), hint: $('.hint'), spec: $('.spec'),
      buy: $('.buy'), board: $('.board'), screen: $('.screen'), hud: $('.hud') };
    const levels = window.GAME_LEVELS || [], demo = !!window.GAME_DEMO, mode = cfg.mode;
    const cv = ui.cv;
    const gl = cv.getContext('webgl', { antialias: true }) || cv.getContext('experimental-webgl');
    if (!gl) { ui.screen.innerHTML = '<div class="panel nogl"><h2>' + cfg.title + '</h2><p>This game needs WebGL. Try a recent Chrome, Edge, Firefox or Safari.</p></div>'; return; }
    const P1 = program(gl, VS, FS), P2 = program(gl, VS2, FS2), P3 = program(gl, VS3, FS3);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const lineBuf = gl.createBuffer();
    function upload(arr) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return { b, n: arr.length / 13 }; }
    const cubeB = new Builder(); cubeB.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, [1, 1, 1], [1, 1, 1], [1, 1, 1], -1, 1, { b: false });
    const cube = upload(cubeB.v);
    let world = null;

    /* ----- state ----- */
    const keys = new Set();
    let state = 'menu', G = null, last = 0, acc = 0, locked = false, mouseDown = false, rightDown = false, centerT = 0, subT = 0, hurtT = 0, hitT = 0, buyOpen = false, boardOpen = false, ff = false;
    const api = { };
    window.TAC_GAME = api;
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0, free = mode === 'ladder' || mode === 'tdm' || mode === 'horde', stick = { x: 0, y: 0 };
    if (isTouch) document.body.classList.add('touch');
    for (const k in cfg.weap || {}) Object.assign(WEAP[k], cfg.weap[k]);
    const col = (h) => hex(h);
    const teamCol = [col(cfg.allyColor), col(cfg.enemyColor)];
    const kindCol = { gunner: shade(teamCol[1], 0.75), brute: shade(teamCol[1], 0.5), boss: col(cfg.bossColor || '#3a1030') };
    const ffaCols = (cfg.ffaColors || ['#ff8a2a', '#3a8cff', '#ff3d8b', '#7dff8a', '#ffd34d', '#a78bfa', '#34e0ff', '#f3f0ea']).map(col);

    /* ----- saved progress ----- */
    const SAVE = 'ringov-apk-' + cfg.id;
    const best = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || { level: 0 }; } catch (e) { return { level: 0 }; } };
    function saveLevel(n) { const b = best(); b.level = Math.max(b.level || 0, n); try { localStorage.setItem(SAVE, JSON.stringify(b)); } catch (e) { /* storage off */ } }

    /* ----- map ----- */
    function parse(L) {
      const rows = L.map, h = rows.length, w = Math.max.apply(null, rows.map((r) => r.length));
      const grid = [], cells = {};
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = rows[j][i] || '#'; grid.push(ch); (cells[ch] = cells[ch] || []).push([i, j]); }
      return { w, h, grid, cells, fields: new Map() };
    }
    const tile = (i, j) => (i < 0 || j < 0 || i >= G.map.w || j >= G.map.h) ? '#' : G.map.grid[j * G.map.w + i];
    const walk = (i, j) => !(tile(i, j) in SOLID);
    const cellOf = (v) => Math.floor(v / C);
    const center = (c) => ({ x: (c[0] + 0.5) * C, z: (c[1] + 0.5) * C });
    function field(gi, gj) {
      const key = gi + ',' + gj; let f = G.map.fields.get(key); if (f) return f;
      const { w, h } = G.map; f = new Int16Array(w * h).fill(-1); const q = [gi, gj]; f[gj * w + gi] = 0;
      for (let k = 0; k < q.length; k += 2) {
        const i = q[k], j = q[k + 1], d = f[j * w + i];
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const n of nb) { const a = i + n[0], b = j + n[1]; if (a < 0 || b < 0 || a >= w || b >= h || f[b * w + a] >= 0 || !walk(a, b)) continue; f[b * w + a] = d + 1; q.push(a, b); }
      }
      if (G.map.fields.size > 400) G.map.fields.clear();
      G.map.fields.set(key, f); return f;
    }
    function buildWorld(L) {
      const pal = cfg.pals[L.pal] || cfg.pals[Object.keys(cfg.pals)[0]], b = new Builder(), m = G.map, r = rng(L.seed || 5);
      const mats = pal.walls.map((x) => ({ c: col(x.c), cell: x.tex == null ? 0 : x.tex, top: x.top ? col(x.top) : null }));
      const fl = pal.floor.map(col), path = col(pal.path), site = col(pal.site), spT = col(pal.spawnA || pal.floor[0]), spD = col(pal.spawnB || pal.floor[0]), resc = col(pal.rescue || pal.site);
      const heightAt = (i, j) => { const t = tile(i, j); return t in SOLID ? SOLID[t] : 0; };
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
        const t = tile(i, j), x0 = i * C, z0 = j * C, x1 = x0 + C, z1 = z0 + C, hh = heightAt(i, j);
        if (!(t in SOLID) || t === '=' || t === 'h') {
          let c = fl[(i + j) % 2], cell = pal.floorTex == null ? 4 : pal.floorTex;
          if (t === ',') { c = path; cell = pal.pathTex == null ? 5 : pal.pathTex; } else if (t === 'a' || t === 'b') { c = site; cell = 4; } else if (t === 'T') c = spT; else if (t === 'D') c = spD; else if (t === 'R') c = resc;
          const k = 0.96 + r() * 0.06; c = shade(c, k);
          b.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], c, c, [1, 1], cell);
        }
        if (hh > 0) {
          const mt = mats[MATOF[t]] || mats[0], cb = shade(mt.c, 0.78), cs = mt.c, ct = mt.top || shade(mt.c, 1.12);
          const skip = { n: heightAt(i, j - 1) >= hh, s: heightAt(i, j + 1) >= hh, w: heightAt(i - 1, j) >= hh, e: heightAt(i + 1, j) >= hh };
          if (t === '=') { b.box(x0 + 0.12, 0, z0 + 0.12, x1 - 0.12, hh, z1 - 0.12, cb, cs, ct, mt.cell, 0.5); continue; }
          b.box(x0, 0, z0, x1, hh, z1, cb, cs, ct, mt.cell, 0.5, skip);
          if (t !== 'h' && pal.trim) { const tc = col(pal.trim); b.box(x0 - 0.06, hh - 0.25, z0 - 0.06, x1 + 0.06, hh + 0.05, z1 + 0.06, shade(tc, 0.85), tc, shade(tc, 1.1), -1, 1, { n: skip.n, s: skip.s, w: skip.w, e: skip.e }); }
        }
      }
      /* sites: painted letters as raised tiles */
      for (const k of ['a', 'b']) { const cs = m.cells[k]; if (!cs) continue; const c = cs[Math.floor(cs.length / 2)], p = center(c); const lc = col(pal.siteMark || '#ffffff'); b.box(p.x - 0.5, 0, p.z - 0.5, p.x + 0.5, 0.03, p.z + 0.5, lc, lc, lc, -1, 1); }
      /* the vista: big stylised shapes around the map */
      const W = m.w * C, H = m.h * C, cx = W / 2, cz = H / 2, R = Math.max(W, H) * 0.75 + 20;
      const vis = (pal.vista || ['#8aa']).map(col);
      for (let k = 0; k < 46; k++) {
        const a = k / 46 * Math.PI * 2 + r() * 0.1, d = R + r() * 40, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, s = 6 + r() * 14, hh = 10 + r() * 45, c = pick(vis);
        b.box(x - s, -1, z - s, x + s, hh, z + s, shade(c, 0.8), c, shade(c, 1.1), 7, 0.08);
        if (r() < 0.5) b.box(x - s * 0.6, hh, z - s * 0.6, x + s * 0.6, hh + 4 + r() * 10, z + s * 0.6, c, shade(c, 1.1), shade(c, 1.2), -1, 1);
      }
      const g0 = col(pal.ground || pal.floor[1]);
      b.quad([-200, -0.02, H + 200], [W + 200, -0.02, H + 200], [W + 200, -0.02, -200], [-200, -0.02, -200], [0, 1, 0], g0, g0, [1, 1], -1);
      if (world) gl.deleteBuffer(world.b);
      world = upload(b.v); world.pal = pal;
      world.sky = [col(pal.sky[0]), col(pal.sky[1])]; world.fog = col(pal.fog || pal.sky[1]);
      const sd = pal.sun || [0.4, 0.8, 0.3], sl = Math.hypot(sd[0], sd[1], sd[2]); world.sun = [sd[0] / sl, sd[1] / sl, sd[2] / sl];
      /* radar background */
      const rc = document.createElement('canvas'); rc.width = m.w * 4; rc.height = m.h * 4; const rg = rc.getContext('2d');
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const t = tile(i, j); rg.fillStyle = t in SOLID ? (t === '=' || t === 'h' ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.08)') : t === 'a' || t === 'b' ? 'rgba(255,120,90,.45)' : t === 'R' ? 'rgba(120,255,140,.35)' : 'rgba(255,255,255,.55)'; if (!(t in SOLID) || t === '=' || t === 'h') rg.fillRect(i * 4, j * 4, 4, 4); }
      for (const k of ['a', 'b']) { const cs = m.cells[k]; if (!cs) continue; const c = cs[Math.floor(cs.length / 2)]; rg.fillStyle = '#fff'; rg.font = 'bold 14px sans-serif'; rg.textAlign = 'center'; rg.textBaseline = 'middle'; rg.fillText(k.toUpperCase(), c[0] * 4 + 2, c[1] * 4 + 2); }
      world.radar = rc;
    }

    /* ----- actors ----- */
    function makeActor(id, name, team, bot) {
      return { id, name, team, bot, x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, armor: 0, alive: true, money: 800, kills: 0, deaths: 0,
        w: [null, 'pistol', 'knife'], cur: 1, prev: 2, mag: {}, res: {}, cool: 0, reload: 0, recoil: 0, punch: 0, phase: 0, deadT: 0, flash: 0, scoped: false, lvl: 0, lvlKills: 0, respawn: 0,
        goal: null, target: null, seeT: 0, react: 0, strafe: 0, strafeT: 0, think: 0, last: null, burst: 0, rest: 0, plantT: 0, useT: 0, post: null, stuck: 0, lookYaw: null, spotted: 0, skill: 0.5 };
    }
    const enemy = (a, b) => mode === 'ladder' ? a !== b : a.team !== b.team;
    const side = (a) => (a.team + G.half) % 2; // 0 attack, 1 defend
    const W = (a) => WEAP[a.w[a.cur]] || WEAP.knife;
    function give(a, id) {
      const wp = WEAP[id]; a.w[wp.slot] = id; if (!wp.melee) { a.mag[id] = wp.mag; a.res[id] = wp.res; }
      a.cur = wp.slot; a.reload = 0; a.scoped = false; a.cool = Math.max(a.cool, 0.25);
    }
    function sw(a, slot) { if (!a.w[slot] || a.cur === slot) return; a.prev = a.cur; a.cur = slot; a.reload = 0; a.scoped = false; a.cool = Math.max(a.cool, 0.3); }

    /* ----- match / rounds ----- */
    function newMatch(li) {
      const L = levels[li];
      G = { li, L, map: null, round: 0, score: [0, 0], half: 0, actors: [], t: 0, state: 'freeze', timer: 0, bomb: null, captives: [], feed: [], noises: [], tracers: [], sparks: [], plan: 'a', over: false, ffWin: null };
      G.map = parse(L); buildWorld(L);
      const names = (cfg.names || []).slice(), skill = L.skill == null ? 0.5 : L.skill;
      if (mode === 'ladder') {
        for (let i = 0; i < (L.bots || 7) + 1; i++) { const a = makeActor(i, i === 0 ? 'You' : names[i - 1] || 'Bot ' + i, i, i > 0); a.skill = clamp(skill + rnd(-0.1, 0.1), 0.1, 0.95); G.actors.push(a); }
        for (const a of G.actors) spawnFFA(a, true);
        G.state = 'live'; G.timer = 0; center3(L.name, cfg.ladderIntro || 'Every kill moves you to the next weapon. Win with the knife.', 3);
      } else if (free) startFree(L, names, skill);
      else {
        for (let i = 0; i < 10; i++) { const a = makeActor(i, i === 0 ? 'You' : names[i - 1] || 'Bot ' + i, i < 5 ? 0 : 1, i > 0); a.skill = clamp(skill + (i < 5 ? -0.05 : 0) + rnd(-0.08, 0.08), 0.1, 0.95); G.actors.push(a); }
        startRound();
      }
    }
    /* ----- team battle and wave survival ----- */
    function startFree(L, names, skill) {
      const horde = mode === 'horde', n = horde ? 3 : 10;
      for (let i = 0; i < n; i++) { const a = makeActor(i, i === 0 ? 'You' : names[i - 1] || 'Bot ' + i, horde || i < 5 ? 0 : 1, i > 0); a.skill = clamp(skill + (horde ? 0.32 : i < 5 ? 0.02 : 0) + rnd(-0.08, 0.08), 0.1, 0.95); a.prim = i === 0 ? 'rifle' : pick(['rifle', 'smg', 'shotgun', 'rifle', 'smg', 'marks']); a.money = 1500; G.actors.push(a); }
      for (const a of G.actors) spawnFFA(a, true);
      G.goal = L.goal || 30; G.wave = 0; G.waves = L.waves || 5; G.next = 0; G.queue = []; G.state = 'live'; G.timer = 0;
      if (horde) { G.next = 6; center3(L.name, 'First wave in 6 seconds. Kills pay for better guns.', 4); }
      else center3(L.name, 'First team to ' + G.goal + ' wins.', 3.5);
    }
    const KINDS = { runner: { hp: 45, w: 'knife', sc: 0.92, sp: 1, sk: 0 }, gunner: { hp: 60, w: 'smg', sc: 1, sp: 0.92, sk: -0.1 }, brute: { hp: 210, w: 'shotgun', sc: 1.32, sp: 0.78, sk: 0.05 }, boss: { hp: 600, w: 'rifle', sc: 1.75, sp: 0.7, sk: 0.15 } };
    function startWave() {
      G.wave++; const k = G.wave, last = k === G.waves, q = [];
      for (let i = 0; i < 3 + k * 2; i++) q.push(i % 3 === 2 && k > 1 ? 'gunner' : i % 5 === 4 && k > 2 ? 'brute' : 'runner');
      if (last) q.splice(2, 0, 'boss');
      G.queue = q; G.spawnT = 0; buyOpen = false; renderBuy();
      center3('Wave ' + k + ' of ' + G.waves, last ? (cfg.bossName || 'The boss') + ' is coming.' : q.length + ' ' + (cfg.foes || 'enemies') + ' incoming.', 3); audio.play(SND.plant);
    }
    function freeTick(dt) {
      const me = G.actors[0];
      if (mode === 'tdm') { for (const t of [0, 1]) if (G.score[t] >= G.goal && !G.over) { G.over = true; G.state = 'post'; G.timer = 3; center3(t === 0 ? 'Your team wins' : 'Defeat', G.score[0] + ' to ' + G.score[1], 3); audio.play(t === 0 ? SND.win : SND.lose); } return; }
      if (mode !== 'horde') return;
      for (const a of G.actors) if (a.team === 0 && a.alive && a.hp < 100 && G.t - (a.hurtAt || 0) > 3) a.hp = Math.min(100, a.hp + 9 * dt);
      const foes = G.actors.filter((a) => a.team === 1 && a.alive);
      if (G.next > 0) { G.next -= dt; if (G.next <= 0) startWave(); return; }
      G.spawnT -= dt;
      if (G.queue.length && foes.length < 7 && G.spawnT <= 0) {
        const kind = G.queue.shift(), K = KINDS[kind], a = makeActor(++G.uid || (G.uid = 100), kind === 'boss' ? cfg.bossName || 'Boss' : (cfg.kindNames || {})[kind] || kind, 1, true);
        a.kind = kind; a.sc = K.sc; a.sp = K.sp; a.skill = clamp((G.L.skill || 0.5) - 0.12 + K.sk + G.wave * 0.02, 0.05, 0.9); a.prim = K.w === 'knife' ? null : K.w; spawnFFA(a, true); a.hp = a.maxHp = K.hp; if (a.prim) a.res[a.prim] = 999;
        G.actors.push(a); G.spawnT = 0.55;
      }
      if (!G.actors.some((a) => a.team === 0 && a.alive)) { G.over = true; G.state = 'post'; G.timer = 3; center3('Overrun', 'Your squad fell in wave ' + G.wave + '.', 3); audio.play(SND.lose); return; }
      if (!foes.length && !G.queue.length) {
        if (G.wave >= G.waves) { G.won = G.over = true; G.state = 'post'; G.timer = 3; center3('All waves cleared', cfg.bossName ? cfg.bossName + ' is down.' : '', 3); audio.play(SND.win); return; }
        G.next = 12; G.actors = G.actors.filter((a) => a.team === 0);
        for (const a of G.actors) { a.money += 700; if (!a.alive) { const p = a.w[0]; spawnFFA(a, false); if (p) give(a, p); } a.hp = 100; for (const id of a.w) if (id && !WEAP[id].melee) { a.mag[id] = WEAP[id].mag; a.res[id] = WEAP[id].res; } if (a.bot || api.autoplay) botBuy(a); }
        center3('Wave ' + G.wave + ' cleared', 'Healed and reloaded. Buy gear: 12 seconds.', 3.5); audio.play(SND.win);
      }
    }
    function startRound() {
      G.round++;
      if (G.round === HALF + 1 && G.half === 0) { G.half = 1; for (const a of G.actors) { a.money = 800; a.w = [null, 'pistol', 'knife']; a.armor = 0; a.alive = false; } center3('Sides switch', 'Everyone starts over with $800.', 3); }
      for (const a of G.actors) {
        if (!a.alive) { a.w = [null, 'pistol', 'knife']; a.armor = 0; }
        a.hp = 100; a.alive = true; a.deadT = 0; a.vy = 0; a.y = 0; a.target = null; a.seeT = 0; a.plantT = 0; a.useT = 0; a.post = null; a.goal = null; a.scoped = false; a.reload = 0; a.recoil = 0; a.lookYaw = null; a.spotted = 0;
        for (const id of a.w) if (id && !WEAP[id].melee) { a.mag[id] = WEAP[id].mag; a.res[id] = WEAP[id].res; }
        a.cur = a.w[0] ? 0 : 1;
      }
      const spA = G.map.cells[mode === 'rescue' ? 'T' : 'T'] || [], spD = G.map.cells.D || [];
      const place = (list, sideK) => { const cells = list.slice().sort(() => Math.random() - 0.5); let k = 0; for (const a of G.actors) if (side(a) === sideK) { const c = cells[k++ % cells.length], p = center(c); a.x = p.x + rnd(-0.3, 0.3); a.z = p.z + rnd(-0.3, 0.3); } };
      place(spA, 0); place(spD, 1);
      const mid = { x: G.map.w * C / 2, z: G.map.h * C / 2 };
      for (const a of G.actors) { a.yaw = Math.atan2(mid.x - a.x, -(mid.z - a.z)); a.pitch = 0; }
      for (const a of G.actors) if (a.bot) botBuy(a);
      G.plan = Math.random() < 0.5 ? 'a' : 'b';
      if (mode === 'defuse') {
        const att = G.actors.filter((a) => side(a) === 0), carrier = side(G.actors[0]) === 0 ? G.actors[0] : pick(att);
        G.bomb = { state: 'carried', by: carrier, x: 0, z: 0, timer: cfg.bombTime || 40, defT: 0, beep: 0 };
      }
      if (mode === 'rescue') {
        G.captives = (G.map.cells.P || []).slice(0, 2).map((c, i) => { const p = center(c); return { id: i, x: p.x, z: p.z, hx: p.x, hz: p.z, leader: null, rescued: false, yaw: 0, phase: 0 }; });
      }
      G.state = 'freeze'; G.timer = cfg.freeze || 6; G.roundTime = cfg.roundTime || 115; G.tracers = []; G.sparks = []; G.noises = [];
      const me = G.actors[0], att = side(me) === 0;
      const sideName = cfg.sides[side(me)];
      let goal = '';
      if (mode === 'defuse') goal = att ? (G.bomb.by === me ? 'You carry the charge. Team plan: site ' + G.plan.toUpperCase() + '.' : 'Team plan: site ' + G.plan.toUpperCase() + '.') : 'Defend sites A and B. Stop the charge.';
      if (mode === 'rescue') goal = att ? 'Free the captives and walk them back to the green zone.' : 'Guard the captives until time runs out.';
      if (G.round !== HALF + 1) center3('Round ' + G.round + ' · ' + sideName, goal + (isTouch ? ' Tap GUNS to buy.' : ' Press B to buy.'), 4);
      else setTimeout(() => { if (G && G.round === HALF + 1) center3('Round ' + G.round + ' · ' + sideName, goal + (isTouch ? ' Tap GUNS to buy.' : ' Press B to buy.'), 3.5); }, 1500);
      buyOpen = false; renderBuy();
    }
    function botBuy(a) {
      const has = a.w[0];
      if (!has) {
        if (a.money >= 2700 + 650 + (Math.random() < 0.15 ? 1550 : 0) && Math.random() < 0.82) { if (a.money >= 4250 + 650 && Math.random() < 0.18) buy(a, 'marks'); else buy(a, 'rifle'); }
        else if (a.money >= 1400 + 650 && Math.random() < 0.6) buy(a, Math.random() < 0.6 ? 'smg' : 'shotgun');
      }
      if (a.money >= 650 && a.armor < 50) buy(a, 'armor');
    }
    function buy(a, id) {
      if (id === 'armor') { if (a.money < 650 || a.armor >= 100) return false; a.money -= 650; a.armor = 100; return true; }
      const wp = WEAP[id]; if (a.money < wp.price || a.w[wp.slot] === id) return false;
      a.money -= wp.price; give(a, id); return true;
    }
    function endRound(winSide, why) {
      if (G.state !== 'live') return;
      G.state = 'post'; G.timer = 4.5;
      for (const a of G.actors) { const won = side(a) === winSide; a.money = Math.min(16000, a.money + (won ? 3000 : 1900)); }
      const team = G.actors.find((a) => side(a) === winSide).team; G.score[team]++;
      const meWon = team === 0;
      audio.play(meWon ? SND.win : SND.lose);
      center3((meWon ? 'Round won' : 'Round lost') + ' · ' + cfg.sides[winSide] + ' win', why, 4);
      if (G.score[0] >= ROUND_WIN || G.score[1] >= ROUND_WIN) G.over = true;
    }
    function spawnFFA(a, first) {
      const spots = (G.map.cells['*'] || []).concat(G.map.cells.T || [], G.map.cells.D || []);
      let bestC = spots[0], bestD = -1;
      for (let k = 0; k < (mode === 'horde' ? 3 : 8); k++) { const c = pick(spots), p = center(c); let dmin = 1e9; for (const o of G.actors) if (o !== a && o.alive && enemy(a, o)) dmin = Math.min(dmin, Math.hypot(o.x - p.x, o.z - p.z)); if (dmin > bestD) { bestD = dmin; bestC = c; } }
      const p = center(bestC); a.x = p.x; a.z = p.z; a.y = 0; a.vy = 0; a.hp = 100; a.armor = 0; a.alive = true; a.deadT = 0; a.target = null; a.seeT = 0; a.goal = null;
      a.yaw = Math.atan2(G.map.w * C / 2 - a.x, -(G.map.h * C / 2 - a.z)); a.pitch = 0;
      if (first) { a.lvl = 0; a.lvlKills = 0; }
      if (mode !== 'ladder') { a.w = [null, a.kind === 'runner' ? null : 'pistol', 'knife']; a.cur = 2; if (a.w[1]) give(a, 'pistol'); if (a.prim && (mode === 'tdm' || a.kind)) give(a, a.prim); else if (mode === 'horde') give(a, 'smg'); a.cool = 0.4; return; }
      a.w = [null, null, 'knife']; const id = cfg.ladder[a.lvl]; give(a, id);
    }

    /* ----- physics ----- */
    function blockedAt(x, z) { return !walk(cellOf(x), cellOf(z)); }
    function hitCircle(x, z) { return blockedAt(x - RAD, z - RAD) || blockedAt(x + RAD, z - RAD) || blockedAt(x - RAD, z + RAD) || blockedAt(x + RAD, z + RAD); }
    function moveCircle(a, dx, dz) {
      let moved = true;
      if (!hitCircle(a.x + dx, a.z)) a.x += dx; else moved = false;
      if (!hitCircle(a.x, a.z + dz)) a.z += dz; else moved = false;
      return moved;
    }
    /* ray vs world: distance to the first solid tile, the ground or maxT */
    function rayWorld(o, d, maxT) {
      let i = cellOf(o.x), j = cellOf(o.z);
      const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
      const dX = d.x !== 0 ? Math.abs(C / d.x) : Infinity, dZ = d.z !== 0 ? Math.abs(C / d.z) : Infinity;
      let tX = d.x > 0 ? ((i + 1) * C - o.x) / d.x : d.x < 0 ? (i * C - o.x) / d.x : Infinity;
      let tZ = d.z > 0 ? ((j + 1) * C - o.z) / d.z : d.z < 0 ? (j * C - o.z) / d.z : Infinity;
      const tg = d.y < 0 ? -o.y / d.y : Infinity, lim = Math.min(maxT, tg);
      let t = 0;
      for (let n = 0; n < 256; n++) {
        const tn = Math.min(tX, tZ), ch = tile(i, j);
        if (ch in SOLID) {
          const h = SOLID[ch], y0 = o.y + d.y * t;
          if (y0 < h) return Math.min(t, lim);
          const y1 = o.y + d.y * tn; if (y1 < h) return Math.min((h - o.y) / d.y, lim);
        }
        if (tn >= lim) return lim;
        if (tX < tZ) { t = tX; tX += dX; i += sx; } else { t = tZ; tZ += dZ; j += sz; }
        if (i < -1 || j < -1 || i > G.map.w || j > G.map.h) return lim;
      }
      return lim;
    }
    function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
      let tmin = 0, tmax = Infinity;
      const ax = [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]];
      for (const [p, v, lo, hi] of ax) {
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
        let a = (lo - p) / v, b = (hi - p) / v; if (a > b) { const s = a; a = b; b = s; }
        tmin = Math.max(tmin, a); tmax = Math.min(tmax, b); if (tmin > tmax) return Infinity;
      }
      return tmin;
    }
    const eye = (a) => ({ x: a.x, y: a.y + EYE, z: a.z });
    function los(a, b, yOff) {
      const o = eye(a), tx = b.x - o.x, ty = b.y + (yOff == null ? 1.3 : yOff) - o.y, tz = b.z - o.z, d = Math.hypot(tx, ty, tz);
      const dir = { x: tx / d, y: ty / d, z: tz / d };
      return rayWorld(o, dir, d) >= d - 0.05;
    }

    /* ----- combat ----- */
    function fire(a) {
      const wp = W(a), id = wp.id;
      if (a.cool > 0 || a.reload > 0 || !a.alive) return false;
      a.cool = wp.rate;
      const o = eye(a);
      if (wp.melee) {
        audio.play(SND.knife, vol(a));
        let bestT = null, bestD = 1.9;
        for (const e of G.actors) { if (!e.alive || !enemy(a, e)) continue; const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz); if (d < bestD && Math.abs(angDiff(a.yaw, Math.atan2(dx, -dz))) < 0.7) { bestD = d; bestT = e; } }
        if (bestT) { const back = Math.abs(angDiff(bestT.yaw, a.yaw)) < 0.9; damage(bestT, a.kind ? 8 : back ? 120 : wp.dmg, a, false, wp); }
        a.punch = 0.04; return true;
      }
      if ((a.mag[id] || 0) <= 0) { if (a === G.actors[0]) audio.play(SND.empty); startReload(a); return false; }
      a.mag[id]--;
      const moving = Math.hypot(a.vx, a.vz) > 1.2, air = a.y > 0.05;
      let spread = wp.spread + (moving ? wp.move : 0) + a.recoil + (air ? 0.12 : 0) + (wp.scope && !a.scoped ? wp.unscoped : 0);
      if (a.bot) spread += (1 - a.skill) * 0.045 + 0.006;
      a.recoil = Math.min(a.recoil + wp.recoil, 0.09); a.punch += wp.recoil * 0.9; a.flash = 0.06;
      const pel = wp.pellets || 1, maxT = 90;
      let anyHit = false, head = false;
      for (let k = 0; k < pel; k++) {
        const yaw = a.yaw + (Math.random() - 0.5) * 2 * spread, pitch = a.pitch + a.punch * 0.5 + (Math.random() - 0.5) * 2 * spread;
        const d = fwd(yaw, pitch); let tw = rayWorld(o, d, maxT), hitA = null, hitHead = false;
        for (const e of G.actors) {
          if (!e.alive || e === a || !enemy(a, e)) continue;
          const q = e.sc || 1, th = rayBox(o, d, e.x - 0.2 * q, e.y + 1.42 * q, e.z - 0.2 * q, e.x + 0.2 * q, e.y + 1.86 * q, e.z + 0.2 * q);
          const tb = rayBox(o, d, e.x - 0.34 * q, e.y, e.z - 0.34 * q, e.x + 0.34 * q, e.y + 1.42 * q, e.z + 0.34 * q);
          const t = Math.min(th, tb); if (t < tw) { tw = t; hitA = e; hitHead = th <= tb; }
        }
        const hp = { x: o.x + d.x * tw, y: o.y + d.y * tw, z: o.z + d.z * tw };
        if (k < 3) { const f = fwd(a.yaw, a.pitch); G.tracers.push({ a: [o.x + f.x * 0.8 + Math.cos(a.yaw) * 0.15, o.y - 0.15 + f.y * 0.8, o.z + f.z * 0.8 + Math.sin(a.yaw) * 0.15], b: [hp.x, hp.y, hp.z], t: 0.06, c: cfg.tracer ? col(cfg.tracer) : [1, 0.9, 0.5] }); }
        if (hitA) { const fall = tw > 30 ? 0.85 : 1; damage(hitA, wp.dmg * fall * (hitHead ? (pel > 1 ? 1.6 : 3.6) : 1), a, hitHead, wp); anyHit = true; head = head || hitHead; spark(hp, cfg.hitSpark ? col(cfg.hitSpark) : [1, 1, 1], 5); }
        else if (tw < maxT) spark(hp, [0.95, 0.85, 0.6], 3);
      }
      if (a === G.actors[0] && anyHit) { hitT = 0.18; ui.hit.classList.toggle('head', head); audio.play(head ? SND.head : SND.hit); }
      audio.play(SND[id] || SND.pistol, vol(a));
      G.noises.push({ x: a.x, z: a.z, by: a, t: 0.6 });
      if (wp.scope) a.scoped = false;
      if (a.mag[id] <= 0) startReload(a);
      return true;
    }
    const vol = (a) => { const me = viewer(); if (!me || a === me) return 1; return clamp(1 - Math.hypot(a.x - me.x, a.z - me.z) / 60, 0.05, 1); };
    function startReload(a) {
      const wp = W(a); if (wp.melee || a.reload > 0) return; const id = wp.id;
      if ((a.res[id] || 0) <= 0 || a.mag[id] >= wp.mag) return;
      a.reload = wp.reload; a.scoped = false; if (a === G.actors[0]) audio.play(SND.reload);
    }
    function spark(p, c, n) { for (let i = 0; i < n; i++) G.sparks.push({ x: p.x, y: p.y, z: p.z, vx: rnd(-3, 3), vy: rnd(0, 4), vz: rnd(-3, 3), t: rnd(0.2, 0.45), c }); }
    function damage(v, dmg, a, head, wp) {
      if (!v.alive) return;
      if (v.armor > 0 && !wp.melee) { const ab = Math.min(v.armor, dmg * 0.45); v.armor -= ab; dmg -= ab; }
      if (a && a.kind) dmg *= { runner: 0.4, gunner: 0.22, brute: 0.14, boss: 0.06 }[a.kind];
      v.hurtAt = G.t;
      v.hp -= dmg;
      if (v === G.actors[0]) { hurtT = 0.35; audio.play(SND.hurt); }
      if (v.bot && !v.target && a) { v.lookYaw = Math.atan2(a.x - v.x, -(a.z - v.z)); }
      if (v.hp <= 0) kill(v, a, wp, head);
    }
    function kill(v, a, wp, head) {
      v.alive = false; v.hp = 0; v.deadT = 0; v.deaths++; v.scoped = false;
      if (a && a !== v) { a.kills++; if (mode !== 'ladder') a.money = Math.min(16000, a.money + (wp.kill || 300)); }
      const me = G.actors[0];
      const cls = (x) => mode === 'ladder' ? (x === me ? 'a' : 'e') : (x.team === 0 ? 'a' : 'e');
      if (!a) a = { name: wp.name, team: -1, id: -1 };
      G.feed.unshift({ html: '<span class="' + cls(a) + '">' + a.name + '</span> [' + wp.name + (head ? ' · head' : '') + '] <span class="' + cls(v) + '">' + v.name + '</span>', me: a === me || v === me, t: 5 });
      if (G.feed.length > 5) G.feed.length = 5;
      if (G.bomb && G.bomb.state === 'carried' && G.bomb.by === v) { G.bomb.state = 'dropped'; G.bomb.x = v.x; G.bomb.z = v.z; G.bomb.by = null; }
      for (const c of G.captives) if (c.leader === v) c.leader = null;
      if (v === me && mode !== 'ladder' && mode !== 'tdm') { center3('You are out', mode === 'horde' ? 'You come back if your squad clears the wave.' : 'Watching your team.', 3); spec = 0; }
      if (mode === 'tdm') { v.respawn = 2.5; if (a.team >= 0 && a !== v) G.score[a.team]++; }
      if (mode === 'ladder') {
        v.respawn = 2.2;
        if (a && a !== v && a.id >= 0 && a.lvl < cfg.ladder.length && WEAP[cfg.ladder[a.lvl]].id === wp.id) {
          a.lvlKills++;
          const need = a.lvl === cfg.ladder.length - 1 ? 1 : (cfg.killsPerLevel || 2);
          if (a.lvlKills >= need) {
            a.lvl++; a.lvlKills = 0;
            if (a.lvl >= cfg.ladder.length) { G.ffWin = a; G.over = true; G.state = 'post'; G.timer = 3; center3(a === me ? 'You win the ladder!' : a.name + ' wins the ladder', '', 3); audio.play(a === me ? SND.win : SND.lose); }
            else { const nid = cfg.ladder[a.lvl]; a.w = [null, null, 'knife']; give(a, nid); if (a === me) center3('Next weapon: ' + WEAP[nid].name, (a.lvl + 1) + ' of ' + cfg.ladder.length, 1.6); }
          }
        }
      }
    }

    /* ----- bots ----- */
    const goalCell = (x, z) => [cellOf(x), cellOf(z)];
    function navTo(a, gi, gj, speed, dt) {
      const f = field(gi, gj), w = G.map.w, i = cellOf(a.x), j = cellOf(a.z), here = f[j * w + i];
      if (here <= 0) return here === 0;
      let bi = i, bj = j, bv = here;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (!walk(ni, nj)) continue;
        if (di && dj && (!walk(i + di, j) || !walk(i, j + dj))) continue;
        const v = f[nj * w + ni]; if (v >= 0 && v < bv) { bv = v; bi = ni; bj = nj; }
      }
      const p = center([bi, bj]); let dx = p.x - a.x, dz = p.z - a.z; const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      const ok = moveCircle(a, dx * speed * dt, dz * speed * dt);
      a.vx = dx * speed; a.vz = dz * speed;
      if (!ok) { a.stuck += dt; if (a.stuck > 0.4) { moveCircle(a, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6); a.stuck = 0; } } else a.stuck = 0;
      a.moveYaw = Math.atan2(dx, -dz);
      return false;
    }
    function perceive(a) {
      let best = null, bd = 1e9;
      for (const e of G.actors) {
        if (!e.alive || !enemy(a, e)) continue;
        const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz); if (d > 75) continue;
        const ang = Math.abs(angDiff(a.yaw, Math.atan2(dx, -dz)));
        if (ang > 1.25 && d > 5 && e !== a.target) continue;
        if (!los(a, e, 1.3) && !los(a, e, 1.7)) continue;
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        if (best !== a.target) { a.react = (0.55 - a.skill * 0.35) * rnd(0.8, 1.4); a.aimHead = Math.random() < a.skill * 0.45; }
        a.target = best; a.seeT = 1; a.last = { x: best.x, z: best.z }; best.spotted = 1.5;
      } else if (a.target) { a.seeT -= 0.15; if (!a.target.alive || a.seeT < -3) { a.target = null; a.last = null; } }
      if (!best) for (const n of G.noises) if (n.by.alive && enemy(a, n.by) && Math.hypot(n.x - a.x, n.z - a.z) < 28 && !a.target) { a.lookYaw = Math.atan2(n.x - a.x, -(n.z - a.z)); if (Math.random() < 0.3) a.last = { x: n.x, z: n.z }; }
    }
    function cellsNear(ch, x, z, r) { const out = []; for (const c of G.map.cells[ch] || []) { const p = center(c); if (Math.hypot(p.x - x, p.z - z) < r) out.push(c); } return out; }
    function walkCellsNear(x, z, r) { const out = [], ci = cellOf(x), cj = cellOf(z), n = Math.ceil(r / C); for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if (walk(i, j) && Math.hypot((i + 0.5) * C - x, (j + 0.5) * C - z) < r) out.push([i, j]); return out; }
    function botObjective(a) {
      if (free) {
        if (!a.goal || a.goalT <= 0) {
          let near = null, nd = 1e9; for (const e of G.actors) if (e !== a && e.alive && enemy(a, e)) { const d = Math.hypot(e.x - a.x, e.z - a.z); if (d < nd) { nd = d; near = e; } }
          a.goal = near && (a.kind || Math.random() < 0.75) ? goalCell(near.x, near.z) : pick(G.map.cells['*'] || G.map.cells.T); a.goalT = rnd(1, 2.5);
        }
        return { goal: a.goal, hold: false };
      }
      const sd = side(a), B = G.bomb;
      if (mode === 'defuse') {
        if (sd === 0) {
          if (B.state === 'carried' && B.by === a) { const t = tile(cellOf(a.x), cellOf(a.z)); if (t === 'a' || t === 'b') return { plant: true }; if (!a.post) a.post = pick(G.map.cells[G.plan]); return { goal: a.post }; }
          if (B.state === 'dropped') { let nearest = null, nd = 1e9; for (const o of G.actors) if (o.alive && side(o) === 0 && o.bot) { const d = Math.hypot(o.x - B.x, o.z - B.z); if (d < nd) { nd = d; nearest = o; } } if (nearest === a) return { goal: goalCell(B.x, B.z) }; }
          if (B.state === 'planted') { if (!a.post || a.postFor !== 'guard') { a.post = pick(walkCellsNear(B.x, B.z, 9)) || goalCell(B.x, B.z); a.postFor = 'guard'; } return { goal: a.post, hold: true }; }
          if (G.timer < 50 && B.state !== 'planted' && !(B.by === a)) { const h = hunt(a); if (h) return { goal: h }; }
          if (!a.post || a.postFor !== G.plan) { a.post = pick(G.map.cells[G.plan]); a.postFor = G.plan; }
          if (G.roundTime > (cfg.roundTime || 115) - 6 - (a.id % 3) * 4) return { goal: null, hold: true };
          return { goal: a.post, hold: true };
        }
        if (B.state === 'planted') { if (Math.hypot(a.x - B.x, a.z - B.z) < 1.5) return { defuse: true }; return { goal: goalCell(B.x, B.z) }; }
        if (!a.post || a.postFor !== 'def') { const r = a.id % 5; const k = r < 2 ? 'a' : r < 4 ? 'b' : null; a.post = (k ? pick(G.map.cells[k]) : pick(walkCellsNear(G.map.w * C / 2, G.map.h * C / 2, 10))) || pick(G.map.cells.D); a.postFor = 'def'; }
        return { goal: a.post, hold: true, watch: true };
      }
      /* rescue */
      if (sd === 0 && G.timer < 40 && !G.captives.some((c) => c.leader === a)) { const h = hunt(a); if (h && a.id % 2) return { goal: h }; }
      if (sd === 0) {
        const mine = G.captives.find((c) => c.leader === a);
        if (mine) { if (!a.post || a.postFor !== 'home') { a.post = pick(G.map.cells.R || G.map.cells.T); a.postFor = 'home'; } return { goal: a.post }; }
        const free = G.captives.filter((c) => !c.rescued && !c.leader);
        if (free.length) {
          const c = free[a.id % free.length];
          if (Math.hypot(c.x - a.x, c.z - a.z) < 1.8) { c.leader = a; audio.play(SND.use, vol(a)); return { goal: null, hold: true }; }
          return { goal: goalCell(c.x, c.z) };
        }
        const led = G.captives.find((c) => c.leader && !c.rescued); if (led) return { goal: goalCell(led.leader.x, led.leader.z) };
        return { goal: pick(G.map.cells.P || G.map.cells.D), hold: true };
      }
      const led = G.captives.find((c) => c.leader && !c.rescued);
      if (led && a.id % 2 === 0) return { goal: goalCell(led.x, led.z) };
      if (a.id % 5 >= 3 && G.timer < (cfg.roundTime || 115) - 8) { const h = hunt(a); if (h) return { goal: h }; }
      if (!a.post || a.postFor !== 'guard') { const ps = G.map.cells.P || []; const c = ps[a.id % Math.max(1, ps.length)] || pick(G.map.cells.D); const p = center(c); a.post = (a.id % 5 === 4 ? pick(walkCellsNear(G.map.w * C / 2, G.map.h * C / 2, 10)) : pick(walkCellsNear(p.x, p.z, 8))) || c; a.postFor = 'guard'; }
      return { goal: a.post, hold: true, watch: true };
    }
    /* late in a round: walk towards a living enemy so rounds do not stall */
    function hunt(a) {
      if (!a.huntT || a.huntT < G.t) { const es = G.actors.filter((e) => e.alive && enemy(a, e)); const e = pick(es); a.hunt = e ? goalCell(e.x, e.z) : null; a.huntT = G.t + 3; }
      return a.hunt;
    }
    function bot(a, dt) {
      a.think -= dt; if (a.think <= 0) { a.think = rnd(0.1, 0.18); perceive(a); }
      const wp = W(a), spd = 4.3 * wp.speed * (a.sp || 1); if (a.goalT > 0) a.goalT -= dt;
      a.vx = 0; a.vz = 0;
      if (a.reload <= 0 && !wp.melee && a.mag[wp.id] < wp.mag * 0.3 && !(a.target && a.seeT > 0.5)) startReload(a);
      if (!wp.melee && (a.mag[wp.id] || 0) <= 0 && (a.res[wp.id] || 0) <= 0) { if (a.w[1] && a.cur !== 1 && (a.mag.pistol || a.res.pistol)) sw(a, 1); else if (a.cur !== 2) sw(a, 2); }
      const tgt = a.target;
      if (tgt && tgt.alive && a.seeT > 0.5) {
        const dx = tgt.x - a.x, dz = tgt.z - a.z, d = Math.hypot(dx, dz);
        const wantYaw = Math.atan2(dx, -dz), aimY = tgt.y + (a.aimHead ? 1.64 : 1.12) - (a.y + EYE), wantPitch = Math.atan2(aimY, d);
        const turn = (3.5 + 7 * a.skill) * dt, dy = angDiff(a.yaw, wantYaw);
        a.yaw += clamp(dy, -turn, turn); a.pitch += clamp(wantPitch - a.pitch, -turn, turn);
        a.react -= dt;
        if (wp.melee) { navTo(a, cellOf(tgt.x), cellOf(tgt.z), spd * 1.05, dt); if (d < 1.7 && Math.abs(dy) < 0.5) fire(a); }
        else {
          if (a.react <= 0 && Math.abs(dy) < 0.09 + (1 - a.skill) * 0.05) {
            if (a.rest > 0) a.rest -= dt;
            else if (fire(a)) { a.burst++; if (a.burst >= (wp.id === 'rifle' || wp.id === 'smg' ? 3 + Math.floor(a.skill * 5) : 1)) { a.burst = 0; a.rest = rnd(0.15, 0.4); } }
          }
          a.strafeT -= dt; if (a.strafeT <= 0) { a.strafeT = rnd(0.5, 1.2); a.strafe = Math.random() < 0.35 ? 0 : (Math.random() < 0.5 ? -1 : 1); }
          if (a.strafe && (a.rest > 0 || a.react > 0 || wp.id === 'smg' || wp.id === 'shotgun')) {
            const sx = Math.cos(a.yaw) * a.strafe, sz = Math.sin(a.yaw) * a.strafe, s = spd * 0.6;
            if (!moveCircle(a, sx * s * dt, sz * s * dt)) a.strafe = -a.strafe; a.vx = sx * s; a.vz = sz * s;
          }
          if (wp.id === 'shotgun' && d > 8) navTo(a, cellOf(tgt.x), cellOf(tgt.z), spd, dt);
        }
        a.plantT = 0; a.useT = 0;
        return;
      }
      a.burst = 0; a.pitch += clamp(-a.pitch, -2 * dt, 2 * dt);
      if (a.target && a.last && a.seeT > -3) {
        const arrived = navTo(a, cellOf(a.last.x), cellOf(a.last.z), spd, dt);
        if (arrived) { a.target = null; a.last = null; }
        faceMove(a, dt); return;
      }
      if (G.state === 'post' || (G.state === 'live' && !free && G.timer <= 0)) return;
      const ob = botObjective(a);
      if (ob.plant) { a.plantT += dt; a.yaw += 0.2 * dt; if (a.plantT >= 3) plant(a); return; } else a.plantT = 0;
      if (ob.defuse) { a.useT += dt; if (a.useT >= (cfg.defuseTime || 5)) defuse(a); return; } else a.useT = 0;
      if (ob.goal) {
        const arrived = navTo(a, ob.goal[0], ob.goal[1], spd * (ob.hold ? 0.9 : 1), dt);
        if (arrived && ob.hold) { if (Math.random() < dt * 0.15) a.post = null; watch(a, dt); return; }
        if (arrived && free) a.goal = null;
        faceMove(a, dt);
      } else watch(a, dt);
    }
    function faceMove(a, dt) {
      if (a.lookYaw != null) { a.yaw += clamp(angDiff(a.yaw, a.lookYaw), -5 * dt, 5 * dt); if (Math.abs(angDiff(a.yaw, a.lookYaw)) < 0.05) a.lookYaw = null; return; }
      if (a.moveYaw != null) a.yaw += clamp(angDiff(a.yaw, a.moveYaw), -6 * dt, 6 * dt);
    }
    function watch(a, dt) {
      if (a.lookYaw != null) return faceMove(a, dt);
      /* look along the path the enemy would come from */
      const spawn = side(a) === 1 ? (G.map.cells.T || [])[0] : (G.map.cells.D || [])[0];
      if (!spawn) return;
      if (!a.watchYaw || Math.random() < dt * 0.4) {
        const f = field(spawn[0], spawn[1]), w = G.map.w, i = cellOf(a.x), j = cellOf(a.z); let bi = i, bj = j, bv = f[j * w + i];
        for (let k = 0; k < 4; k++) { let ni = bi, nj = bj; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = f[(bj + dj) * w + bi + di]; if (walk(bi + di, bj + dj) && v >= 0 && v < bv) { bv = v; ni = bi + di; nj = bj + dj; } } bi = ni; bj = nj; }
        const p = center([bi, bj]); a.watchYaw = Math.atan2(p.x - a.x, -(p.z - a.z)) + rnd(-0.5, 0.5);
      }
      a.yaw += clamp(angDiff(a.yaw, a.watchYaw), -2.5 * dt, 2.5 * dt);
    }
    function plant(a) {
      const B = G.bomb; B.state = 'planted'; B.x = a.x; B.z = a.z; B.by = null; B.timer = cfg.bombTime || 40; a.plantT = 0; a.money += 300;
      audio.play(SND.plant); G.roundTime = Infinity;
      center3(cfg.bombName + ' planted', (side(G.actors[0]) === 0 ? 'Defend it for ' : 'Defuse it within ') + (cfg.bombTime || 40) + ' seconds.', 2.6);
    }
    function defuse(a) { const B = G.bomb; B.state = 'defused'; a.money += 300; endRound(1, cfg.bombName + ' defused by ' + a.name + '.'); }

    /* ----- player ----- */
    /* touch only: a gentle pull towards an enemy who is already near the crosshair */
    function assist(a, dt) {
      let best = null, bd = 0.13;
      for (const e of G.actors) { if (!e.alive || !enemy(a, e)) continue; const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz); if (d > 40) continue; const off = Math.abs(angDiff(a.yaw, Math.atan2(dx, -dz))); if (off < bd && los(a, e, 1.2)) { bd = off; best = e; } }
      if (!best) return;
      const dx = best.x - a.x, dz = best.z - a.z, k = Math.min(1, (mouseDown ? 7 : 3) * dt), q = best.sc || 1;
      a.yaw += angDiff(a.yaw, Math.atan2(dx, -dz)) * k; a.pitch += (Math.atan2(best.y + 1.2 * q - a.y - EYE, Math.hypot(dx, dz)) - a.pitch) * k;
    }
    let spec = 0;
    function viewer() { if (!G) return null; const me = G.actors[0]; if (me.alive || mode === 'ladder' || mode === 'tdm') return me; const al = G.actors.filter((a) => a.alive && a.team === 0); const pool = al.length ? al : G.actors.filter((a) => a.alive); return pool.length ? pool[((spec % pool.length) + pool.length) % pool.length] : me; }
    function playerUpdate(a, dt) {
      if (!a.alive) return;
      const frozen = G.state === 'freeze' || G.state === 'post' && free;
      let fx = 0, fz = 0;
      const f = { x: Math.sin(a.yaw), z: -Math.cos(a.yaw) }, r = { x: Math.cos(a.yaw), z: Math.sin(a.yaw) };
      if (!buyOpen) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) { fx += f.x; fz += f.z; }
        if (keys.has('KeyS') || keys.has('ArrowDown')) { fx -= f.x; fz -= f.z; }
        if (keys.has('KeyD') || keys.has('ArrowRight')) { fx += r.x; fz += r.z; }
        if (keys.has('KeyA') || keys.has('ArrowLeft')) { fx -= r.x; fz -= r.z; }
      }
      if (!buyOpen && (stick.x || stick.y)) { fx += r.x * stick.x - f.x * stick.y; fz += r.z * stick.x - f.z * stick.y; }
      if (isTouch && !W(a).melee) assist(a, dt);
      let l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; l = 1; }
      const walkK = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.5 : 1, sp = frozen ? 0 : 4.7 * W(a).speed * walkK * (a.scoped ? 0.6 : 1) * (a.useT > 0 || a.plantT > 0 ? 0 : 1);
      const k = Math.min(1, (a.y > 0.01 ? 2 : 11) * dt);
      a.vx += (fx * sp - a.vx) * k; a.vz += (fz * sp - a.vz) * k;
      moveCircle(a, a.vx * dt, a.vz * dt);
      if (keys.has('Space') && a.y <= 0 && !frozen) { a.vy = 5.6; }
      a.vy -= GRAV * dt; a.y += a.vy * dt; if (a.y < 0) { a.y = 0; a.vy = 0; }
      if (l && a.y === 0) { a.phase += dt * sp * 1.9; if (Math.floor(a.phase / Math.PI) !== Math.floor((a.phase - dt * sp * 1.9) / Math.PI) && walkK === 1) audio.play(SND.step); }
      /* fire */
      if (mouseDown && locked && !frozen && !buyOpen) { const wp = W(a); if (fire(a) && (wp.slot === 1 || wp.scope || wp.pellets) && !isTouch) mouseDown = false; }
      /* use: plant, defuse, captives */
      const use = keys.has('KeyE') && !frozen; let progLabel = '', prog = 0, hint = '';
      if (mode === 'defuse' && G.state === 'live') {
        const B = G.bomb, t = tile(cellOf(a.x), cellOf(a.z));
        if (B.state === 'dropped' && side(a) === 0 && Math.hypot(B.x - a.x, B.z - a.z) < 1.2) { B.state = 'carried'; B.by = a; audio.play(SND.use); center3('You picked up the ' + cfg.bombName.toLowerCase(), '', 1.5); }
        if (B.state === 'carried' && B.by === a) {
          if (t === 'a' || t === 'b') { hint = (isTouch ? 'Hold USE' : 'Hold E') + ' to plant the ' + cfg.bombName.toLowerCase(); if (use) { a.plantT += dt; progLabel = 'Planting'; prog = a.plantT / 3; if (a.plantT >= 3) plant(a); } else a.plantT = 0; }
          else { hint = 'Carry the ' + cfg.bombName.toLowerCase() + ' to site A or B'; a.plantT = 0; }
        }
        if (B.state === 'planted' && side(a) === 1 && Math.hypot(B.x - a.x, B.z - a.z) < 1.6) { hint = (isTouch ? 'Hold USE' : 'Hold E') + ' to defuse'; if (use) { a.useT += dt; progLabel = 'Defusing'; prog = a.useT / (cfg.defuseTime || 5); if (a.useT >= (cfg.defuseTime || 5)) defuse(a); } else a.useT = 0; } else if (!(B.state === 'carried' && B.by === a)) a.useT = 0;
      }
      if (mode === 'rescue' && G.state === 'live' && side(a) === 0) {
        for (const c of G.captives) if (!c.rescued && c.leader !== a && Math.hypot(c.x - a.x, c.z - a.z) < 1.9) { hint = (isTouch ? 'Tap USE' : 'Press E') + ' to lead the captive'; if (use) { c.leader = a; audio.play(SND.use); center3('Captive following you', 'Walk them back to the green zone.', 2); } }
        if (G.captives.some((c) => c.leader === a)) hint = hint || 'Lead the captive back to the green zone';
      }
      ui.hint.textContent = hint;
      ui.prog.style.display = progLabel ? 'block' : 'none'; if (progLabel) { ui.progT.textContent = progLabel; ui.progB.style.width = clamp(prog, 0, 1) * 100 + '%'; }
    }

    /* ----- update ----- */
    function update(dt) {
      G.t += dt;
      const me = G.actors[0];
      for (const a of G.actors) {
        a.cool = Math.max(0, a.cool - dt); a.recoil = Math.max(0, a.recoil - dt * (a.bot ? 0.25 : 0.18)); a.punch = Math.max(0, a.punch - dt * 0.5); a.flash = Math.max(0, a.flash - dt); a.spotted = Math.max(0, a.spotted - dt);
        if (a.reload > 0) { a.reload -= dt; if (a.reload <= 0) { const wp = W(a); if (!wp.melee) { const need = wp.mag - a.mag[wp.id], take = Math.min(need, a.res[wp.id]); a.mag[wp.id] += take; a.res[wp.id] -= take; } } }
        if (!a.alive) { a.deadT += dt; if ((mode === 'ladder' || mode === 'tdm') && G.state === 'live') { a.respawn -= dt; if (a.respawn <= 0) spawnFFA(a, false); } continue; }
      }
      if (G.state === 'freeze') { G.timer -= dt; if (G.timer <= 0) { G.state = 'live'; G.timer = cfg.roundTime || 115; G.roundTime = G.timer; buyOpen = false; renderBuy(); } }
      else if (G.state === 'live' && !free) { G.timer -= dt; G.roundTime = G.timer; }
      if (G.state !== 'freeze') for (const a of G.actors) if (a.alive && (a.bot || api.autoplay && a === me)) bot(a, dt);
      if (me.alive && !api.autoplay) playerUpdate(me, dt);
      else if (me.alive) { ui.hint.textContent = ''; }
      /* push actors apart */
      for (let i = 0; i < G.actors.length; i++) for (let j = i + 1; j < G.actors.length; j++) {
        const a = G.actors[i], b = G.actors[j]; if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 0.01 && d < 0.7) { const p = (0.7 - d) / 2; moveCircle(a, -dx / d * p, -dz / d * p); moveCircle(b, dx / d * p, dz / d * p); }
      }
      for (const a of G.actors) if (a.bot && a.alive) { const l = Math.hypot(a.vx, a.vz); if (l > 0.5) a.phase += dt * l * 1.9; }
      /* captives */
      for (const c of G.captives) {
        if (c.rescued) continue;
        if (c.leader && !c.leader.alive) c.leader = null;
        if (c.leader) {
          const L = c.leader, d = Math.hypot(L.x - c.x, L.z - c.z);
          if (d > 1.6) { const tmp = { x: c.x, z: c.z, vx: 0, vz: 0, stuck: 0 }; if (navTo(tmp, cellOf(L.x), cellOf(L.z), 4.3, dt)) moveCircle(tmp, (L.x - c.x) / d * 4.3 * dt, (L.z - c.z) / d * 4.3 * dt); c.x = tmp.x; c.z = tmp.z; c.yaw = Math.atan2(L.x - c.x, -(L.z - c.z)); c.phase += dt * 8; }
          if (tile(cellOf(c.x), cellOf(c.z)) === 'R' || (tile(cellOf(L.x), cellOf(L.z)) === 'R' && Math.hypot(L.x - c.x, L.z - c.z) < 2.6)) { c.rescued = true; c.leader.money += 1000; audio.play(SND.win); const left = G.captives.filter((x) => !x.rescued).length; center3('Captive rescued', left ? left + ' still held' : '', 2); }
        }
      }
      /* the charge */
      const B = G.bomb;
      if (B && B.state === 'dropped' && G.state === 'live') for (const a of G.actors) if (a.alive && side(a) === 0 && (a.bot || api.autoplay) && Math.hypot(B.x - a.x, B.z - a.z) < 1.3) { B.state = 'carried'; B.by = a; a.post = null; break; }
      if (B && B.state === 'carried' && B.by) { B.x = B.by.x; B.z = B.by.z; }
      if (B && B.state === 'planted' && G.state === 'live') {
        B.timer -= dt; B.beep -= dt;
        if (B.beep <= 0) { B.beep = clamp(B.timer / 40, 0.12, 1); audio.play(SND.beep, vol({ x: B.x, z: B.z })); }
        if (B.timer <= 0) {
          B.state = 'exploded'; audio.play(SND.boom); spark({ x: B.x, y: 1, z: B.z }, [1, 0.7, 0.2], 60);
          for (const a of G.actors) if (a.alive && Math.hypot(a.x - B.x, a.z - B.z) < 9) damage(a, 200, null, false, { name: cfg.bombName, melee: true, id: 'bomb' });
          endRound(0, 'The ' + cfg.bombName.toLowerCase() + ' went off.');
        }
      }
      /* round checks */
      if (free && G.state === 'live') freeTick(dt);
      else if (!free && G.state === 'live') {
        const att = G.actors.filter((a) => a.alive && side(a) === 0).length, def = G.actors.filter((a) => a.alive && side(a) === 1).length;
        if (mode === 'defuse') {
          if (B.state === 'planted') { if (!def) endRound(0, 'All ' + cfg.sides[1] + ' are out.'); }
          else if (!att) endRound(1, 'All ' + cfg.sides[0] + ' are out.');
          else if (!def) endRound(0, 'All ' + cfg.sides[1] + ' are out.');
          else if (G.timer <= 0) endRound(1, 'Time ran out.');
        } else {
          if (G.captives.length && G.captives.every((c) => c.rescued)) endRound(0, 'Every captive is safe.');
          else if (!att) endRound(1, 'All ' + cfg.sides[0] + ' are out.');
          else if (!def) endRound(0, 'All ' + cfg.sides[1] + ' are out.');
          else if (G.timer <= 0) { if (G.captives.some((c) => c.rescued)) endRound(0, 'Time ran out with a captive safe.'); else endRound(1, 'Time ran out.'); }
        }
      } else if (G.state === 'post') {
        G.timer -= dt;
        if (G.timer <= 0) { if (G.over) return matchEnd(); if (!free) startRound(); }
      }
      G.noises = G.noises.filter((n) => (n.t -= dt) > 0);
      G.tracers = G.tracers.filter((t) => (t.t -= dt) > 0);
      for (const s of G.sparks) { s.t -= dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y = Math.max(0.02, s.y + s.vy * dt); s.z += s.vz * dt; }
      G.sparks = G.sparks.filter((s) => s.t > 0);
      for (const f of G.feed) f.t -= dt; G.feed = G.feed.filter((f) => f.t > 0);
    }

    /* ----- render ----- */
    function setCommon(prog, vp, camPos, emit) {
      gl.useProgram(prog.p);
      gl.uniformMatrix4fv(prog.u.uVP, false, vp);
      gl.uniform3fv(prog.u.uSun, world.sun); gl.uniform3fv(prog.u.uFog, world.fog); gl.uniform3fv(prog.u.uCam, camPos);
      gl.uniform2f(prog.u.uFogR, world.pal.fogNear || 30, world.pal.fogFar || 140); gl.uniform1f(prog.u.uEmit, emit || 0);
      gl.uniform3fv(prog.u.uAmb, world.pal.amb || [0.5, 0.5, 0.55]);
      gl.uniform1i(prog.u.uTex, 0);
    }
    function bindMesh(prog, m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
      const st = 52, a = prog.a;
      gl.enableVertexAttribArray(a.aP); gl.vertexAttribPointer(a.aP, 3, gl.FLOAT, false, st, 0);
      gl.enableVertexAttribArray(a.aN); gl.vertexAttribPointer(a.aN, 3, gl.FLOAT, false, st, 12);
      gl.enableVertexAttribArray(a.aC); gl.vertexAttribPointer(a.aC, 3, gl.FLOAT, false, st, 24);
      gl.enableVertexAttribArray(a.aU); gl.vertexAttribPointer(a.aU, 2, gl.FLOAT, false, st, 36);
      gl.enableVertexAttribArray(a.aT); gl.vertexAttribPointer(a.aT, 2, gl.FLOAT, false, st, 44);
    }
    function boxAt(M, color, emit) {
      gl.uniformMatrix4fv(P1.u.uM, false, M); gl.uniform3fv(P1.u.uTint, color); gl.uniform1f(P1.u.uUseTint, 1);
      if (emit != null) gl.uniform1f(P1.u.uEmit, emit);
      gl.drawArrays(gl.TRIANGLES, 0, cube.n);
      if (emit != null) gl.uniform1f(P1.u.uEmit, 0);
    }
    const SKIN = [[0.96, 0.78, 0.62], [0.78, 0.56, 0.4], [0.55, 0.38, 0.27], [0.99, 0.86, 0.72]];
    function drawActor(a, tc) {
      const lk = a.team === 1 && cfg.foeLook || cfg.look || 'soldier', q = a.sc || 1;
      const base = chain(T(a.x, a.y, a.z), RY(-a.yaw), S(q, q, q));
      let body = base;
      if (!a.alive) { const k = Math.min(1, a.deadT / 0.45); body = chain(base, T(0, 0.15 * k, 0), RX(-k * 1.45)); }
      const sw = a.alive ? Math.sin(a.phase) * 0.6 * Math.min(1, Math.hypot(a.vx, a.vz) / 3) : 0;
      const dark = shade(tc, 0.55), acc = cfg.accentOf ? col(cfg.accentOf(a)) : [1, 0.9, 0.5], skin = SKIN[a.id % SKIN.length], metal = [0.24, 0.25, 0.3];
      boxAt(chain(body, T(-0.14, 0.78, 0), RX(sw), T(0, -0.38, 0), S(0.22, 0.78, 0.25)), dark);
      boxAt(chain(body, T(0.14, 0.78, 0), RX(-sw), T(0, -0.38, 0), S(0.22, 0.78, 0.25)), dark);
      boxAt(chain(body, T(-0.14, 0.06, -0.06), S(0.24, 0.14, 0.34)), metal); boxAt(chain(body, T(0.14, 0.06, -0.06), S(0.24, 0.14, 0.34)), metal);
      boxAt(chain(body, T(0, 1.08, 0), S(0.64, 0.66, 0.38)), tc);
      boxAt(chain(body, T(0, 0.82, 0), S(0.68, 0.12, 0.42)), metal);
      boxAt(chain(body, T(-0.4, 1.36, 0), S(0.3, 0.2, 0.42)), acc); boxAt(chain(body, T(0.4, 1.36, 0), S(0.3, 0.2, 0.42)), acc);
      boxAt(chain(body, T(0, 1.62, 0), S(0.38, 0.38, 0.38)), skin);
      boxAt(chain(body, T(0, 1.8, 0.02), S(0.42, 0.12, 0.42)), tc);
      boxAt(chain(body, T(0, 1.65, -0.18), S(0.3, 0.09, 0.06)), acc, 0.6);
      extras(lk, body, tc, acc, metal, a);
      const aim = a.alive ? a.pitch : 0;
      boxAt(chain(body, T(-0.3, 1.18, -0.2), RX(aim), S(0.16, 0.16, 0.5)), shade(tc, 0.8)); boxAt(chain(body, T(0.3, 1.18, -0.2), RX(aim), S(0.16, 0.16, 0.5)), shade(tc, 0.8));
      const wp = W(a), gl0 = wp.melee ? 0.25 : wp.scope ? 0.95 : wp.slot === 1 ? 0.35 : 0.75;
      boxAt(chain(body, T(0.05, 1.15, -0.45), RX(aim), T(0, 0, -gl0 / 2 + 0.1), S(0.1, 0.13, gl0)), wp.melee ? [0.8, 0.85, 0.9] : [0.18, 0.18, 0.22]);
      if (a.flash > 0 && a.alive) boxAt(chain(body, T(0.05, 1.15, -0.45), RX(aim), T(0, 0, -gl0 - 0.05), S(0.22, 0.22, 0.22)), [1, 0.85, 0.4], 1);
      if (G.bomb && G.bomb.state === 'carried' && G.bomb.by === a) boxAt(chain(body, T(0, 1.05, 0.28), S(0.42, 0.4, 0.2)), col(cfg.bombColor || '#ff5a3a'), 0.3);
    }
    /* small parts that give each game its own figures */
    function extras(lk, b, tc, acc, metal, a) {
      const p = (x, y, z, w, h, d, c, e) => boxAt(chain(b, T(x, y, z), S(w, h, d)), c, e);
      if (lk === 'knight') { p(0, 1.66, 0, 0.44, 0.44, 0.42, metal); p(0, 1.66, -0.2, 0.32, 0.06, 0.06, acc, 0.8); p(0, 1.98, 0.02, 0.07, 0.26, 0.36, tc); p(-0.46, 1.05, -0.12, 0.08, 0.62, 0.46, acc); }
      else if (lk === 'robot') { p(0, 1.62, 0, 0.42, 0.36, 0.42, shade(tc, 1.15)); p(0, 1.64, -0.21, 0.34, 0.12, 0.04, acc, 1); p(0.15, 1.95, 0, 0.03, 0.3, 0.03, metal); p(0.15, 2.1, 0, 0.08, 0.08, 0.08, acc, 1); p(0, 1.1, -0.2, 0.2, 0.2, 0.04, acc, 0.9); }
      else if (lk === 'beast') { p(0, 1.6, 0, 0.5, 0.4, 0.46, tc); p(0, 1.5, -0.28, 0.28, 0.18, 0.2, shade(tc, 0.7)); p(-0.12, 1.68, -0.24, 0.09, 0.07, 0.04, acc, 1); p(0.12, 1.68, -0.24, 0.09, 0.07, 0.04, acc, 1); p(-0.22, 1.9, 0, 0.1, 0.3, 0.1, metal); p(0.22, 1.9, 0, 0.1, 0.3, 0.1, metal); p(0, 1.25, 0.3, 0.3, 0.3, 0.24, shade(tc, 0.6)); }
      else if (lk === 'bones') { const w = [0.92, 0.9, 0.8]; p(0, 1.62, 0, 0.4, 0.4, 0.4, w); p(-0.09, 1.66, -0.2, 0.1, 0.1, 0.04, acc, 1); p(0.09, 1.66, -0.2, 0.1, 0.1, 0.04, acc, 1); for (let i = 0; i < 3; i++) p(0, 0.95 + i * 0.15, -0.2, 0.5, 0.05, 0.04, w); }
      else if (lk === 'mage') { p(0, 1.88, 0.02, 0.56, 0.06, 0.56, tc); p(0, 2.06, 0.05, 0.3, 0.32, 0.3, tc); p(0, 0.7, 0.05, 0.6, 0.5, 0.44, shade(tc, 0.8)); p(0, 1.94, 0.02, 0.36, 0.06, 0.36, acc, 0.6); }
      else if (lk === 'candy') { p(0, 1.68, 0, 0.56, 0.52, 0.5, tc); p(0, 1.68, -0.26, 0.4, 0.14, 0.02, [1, 1, 1], 0.5); p(0, 2.0, 0, 0.2, 0.16, 0.2, acc, 0.3); }
      else { p(0, 1.12, 0.27, 0.4, 0.42, 0.16, shade(tc, 0.7)); p(0.17, 1.82, 0.05, 0.1, 0.12, 0.2, metal); }
      if (a.kind === 'boss') { p(0, 2.05, 0, 0.5, 0.14, 0.5, [1, 0.82, 0.25], 0.5); for (const x of [-0.2, 0, 0.2]) p(x, 2.18, 0, 0.08, 0.16, 0.08, [1, 0.82, 0.25], 0.5); }
    }
    function drawCaptive(c) {
      const base = chain(T(c.x, 0, c.z), RY(-c.yaw)), tc = col(cfg.captiveColor || '#f3f0ea'), skin = SKIN[(c.id + 1) % 4], sw = c.leader ? Math.sin(c.phase) * 0.5 : 0;
      const kneel = c.leader ? 0 : 0.35;
      boxAt(chain(base, T(-0.13, 0.75 - kneel, 0), RX(sw + kneel * 2), T(0, -0.36, 0), S(0.2, 0.74, 0.22)), [0.35, 0.36, 0.42]);
      boxAt(chain(base, T(0.13, 0.75 - kneel, 0), RX(-sw + kneel * 2), T(0, -0.36, 0), S(0.2, 0.74, 0.22)), [0.35, 0.36, 0.42]);
      boxAt(chain(base, T(0, 1.05 - kneel, 0), S(0.58, 0.62, 0.34)), tc);
      boxAt(chain(base, T(0, 1.55 - kneel, 0), S(0.36, 0.36, 0.36)), skin);
      boxAt(chain(base, T(0, 1.73 - kneel, 0), S(0.4, 0.08, 0.4)), col(cfg.captiveHat || '#ffd34d'));
    }
    function drawViewmodel(a, vpW, aspect) {
      const wp = W(a); if (a.scoped) return;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const P = persp(60 * Math.PI / 180, aspect, 0.01, 10);
      setCommon(P1, P, [0, 0, 0], 0); gl.uniform2f(P1.u.uFogR, 100, 200); bindMesh(P1, cube);
      const sp = Math.hypot(a.vx, a.vz), bob = Math.sin(a.phase) * 0.012 * Math.min(1, sp / 3), bobX = Math.cos(a.phase * 0.5) * 0.01 * Math.min(1, sp / 3);
      const rl = a.reload > 0 ? Math.sin(Math.min(1, (wp.reload - a.reload) / wp.reload) * Math.PI) : 0;
      const sw0 = a.cool > 0 && wp.melee ? Math.sin((1 - a.cool / wp.rate) * Math.PI) : 0;
      const base = chain(T(bobX, bob - rl * 0.12 - a.punch * 0.6, a.punch * 1.2), RX(rl * -0.6 + a.punch * 3), RZ(-sw0 * 0.8));
      const acc = col(cfg.gunColor || cfg.allyColor), cmap = { a: acc, m: [0.2, 0.21, 0.26], w: [0.32, 0.25, 0.2], g: col(cfg.glow || '#7df9ff') };
      for (const p of VM[wp.id] || VM.pistol) boxAt(chain(base, T(p[0], p[1], p[2]), S(p[3], p[4], p[5])), cmap[p[6]], p[6] === 'g' ? 0.8 : null);
      const sleeve = teamCol[a.team === 0 ? 0 : 1] || teamCol[0];
      boxAt(chain(base, T(0.24, -0.33, -0.3), RX(0.2), S(0.1, 0.1, 0.32)), sleeve);
      boxAt(chain(base, T(0.22, -0.29, -0.44), S(0.07, 0.08, 0.08)), SKIN[0]);
      if (!wp.melee) { boxAt(chain(base, T(0.08, -0.33, -0.42), RY(-0.6), S(0.1, 0.1, 0.34)), sleeve); boxAt(chain(base, T(0.18, -0.26, -0.62), S(0.07, 0.07, 0.08)), SKIN[0]); }
      if (a.flash > 0) { const tip = (VM[wp.id] || VM.pistol).reduce((m, p) => Math.min(m, p[2] - p[5] / 2), 0); boxAt(chain(base, T(0.22, -0.2, tip - 0.06), RZ(Math.random() * 3), S(0.12, 0.12, 0.05)), [1, 0.9, 0.5], 1); }
    }
    function render() {
      const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2), w = Math.floor(cv.clientWidth * dpr), h = Math.floor(cv.clientHeight * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!G || !world) return;
      const v = viewer(), aspect = w / h;
      let cx, cy, cz, yaw, pitch;
      if (state === 'menu') { const t = performance.now() / 9000; cx = G.map.w * C / 2 + Math.sin(t) * G.map.w * 0.6; cz = G.map.h * C / 2 + Math.cos(t) * G.map.h * 0.6; cy = 9; yaw = Math.atan2(G.map.w * C / 2 - cx, -(G.map.h * C / 2 - cz)); pitch = -0.35; }
      else { const e = eye(v); cx = e.x; cy = e.y; cz = e.z; yaw = v.yaw; pitch = v.pitch + (v.punch || 0) * 0.5; if (!v.alive && v === G.actors[0]) { cy = 0.5 + Math.min(1, v.deadT) * 3; pitch = -0.5; } }
      const fov = v && v.scoped && v === G.actors[0] && v.alive ? FOV / 3.2 : FOV;
      const Pm = persp(fov, aspect, 0.05, 600), V = chain(RX(-pitch), RY(yaw), T(-cx, -cy, -cz)), VP = mul(Pm, V);
      /* sky */
      gl.depthMask(false); gl.useProgram(P3.p); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
      for (const k in P1.a) gl.disableVertexAttribArray(P1.a[k]);
      gl.enableVertexAttribArray(P3.a.aP); gl.vertexAttribPointer(P3.a.aP, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(P3.u.uTop, world.sky[0]); gl.uniform3fv(P3.u.uBot, world.sky[1]); gl.uniform1f(P3.u.uH, -Math.tan(pitch) / Math.tan(fov / 2));
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(P3.a.aP); gl.depthMask(true);
      /* world */
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      setCommon(P1, VP, [cx, cy, cz], 0); bindMesh(P1, world); gl.uniformMatrix4fv(P1.u.uM, false, I4()); gl.uniform1f(P1.u.uUseTint, 0); gl.uniform3f(P1.u.uTint, 1, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, world.n);
      bindMesh(P1, cube);
      for (const a of G.actors) {
        if (a === v && state !== 'menu' && (a.alive || a !== G.actors[0])) continue;
        if (!a.alive && a.deadT > (free ? 2 : 60)) continue;
        drawActor(a, mode === 'ladder' ? ffaCols[a.id % ffaCols.length] : a.kind && a.kind !== 'runner' ? kindCol[a.kind] : teamCol[a.team]);
      }
      for (const c of G.captives) if (!c.rescued) drawCaptive(c);
      const B = G.bomb;
      if (B && (B.state === 'dropped' || B.state === 'planted')) { const blink = B.state === 'planted' && B.beep > B.timer / 80 ? 1 : 0.2; boxAt(chain(T(B.x, 0.2, B.z), S(0.5, 0.4, 0.3)), col(cfg.bombColor || '#ff5a3a'), blink); }
      /* tracers and sparks */
      const lines = [], pts = [];
      for (const t of G.tracers) lines.push(t.a[0], t.a[1], t.a[2], t.c[0], t.c[1], t.c[2], t.b[0], t.b[1], t.b[2], t.c[0], t.c[1], t.c[2]);
      for (const s of G.sparks) pts.push(s.x, s.y, s.z, s.c[0], s.c[1], s.c[2]);
      if (lines.length || pts.length) {
        for (const k in P1.a) gl.disableVertexAttribArray(P1.a[k]);
        gl.useProgram(P2.p); gl.uniformMatrix4fv(P2.u.uVP, false, VP); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
        gl.enableVertexAttribArray(P2.a.aP); gl.enableVertexAttribArray(P2.a.aC);
        const drawB = (arr, kind, ps) => { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(P2.a.aP, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(P2.a.aC, 3, gl.FLOAT, false, 24, 12); gl.uniform1f(P2.u.uPS, ps); gl.drawArrays(kind, 0, arr.length / 6); };
        if (lines.length) drawB(lines, gl.LINES, 1); if (pts.length) drawB(pts, gl.POINTS, 60 * dpr);
        gl.disableVertexAttribArray(P2.a.aP); gl.disableVertexAttribArray(P2.a.aC);
      }
      if (state !== 'menu' && v.alive && v === G.actors[0]) drawViewmodel(v, VP, aspect);
    }

    /* ----- HUD ----- */
    let lastFeed = '';
    function hud(dt) {
      if (!G || state === 'menu') return;
      const me = G.actors[0], v = viewer(), wp = W(v);
      if (mode === 'ladder') {
        let leader = G.actors[0]; for (const a of G.actors) if (a.lvl * 10 + a.lvlKills > leader.lvl * 10 + leader.lvlKills) leader = a;
        ui.sa.textContent = 'You ' + Math.min(me.lvl + 1, cfg.ladder.length) + '/' + cfg.ladder.length;
        ui.clock.textContent = WEAP[cfg.ladder[Math.min(me.lvl, cfg.ladder.length - 1)]].name; ui.clock.classList.remove('bomb');
        ui.sb.textContent = 'Lead: ' + (leader === me ? 'you' : leader.name) + ' ' + Math.min(leader.lvl + 1, cfg.ladder.length);
        ui.money.textContent = '';
        ui.spec.textContent = me.alive ? '' : 'Back in ' + Math.max(0, me.respawn).toFixed(1) + ' s';
      } else if (mode === 'tdm') {
        ui.sa.textContent = cfg.teamNames[0] + ' ' + G.score[0]; ui.sb.textContent = G.score[1] + ' ' + cfg.teamNames[1]; ui.clock.textContent = 'First to ' + G.goal; ui.money.textContent = '';
        ui.spec.textContent = me.alive ? '' : 'Back in ' + Math.max(0, me.respawn).toFixed(1) + ' s';
      } else if (mode === 'horde') {
        ui.sa.textContent = 'Wave ' + G.wave + '/' + G.waves; ui.sb.textContent = (G.actors.filter((a) => a.team === 1 && a.alive).length + G.queue.length) + ' left'; ui.clock.textContent = G.next > 0 ? 'Next ' + Math.ceil(G.next) : 'Fight'; ui.money.textContent = '$' + me.money;
        ui.spec.textContent = me.alive ? '' : 'Watching ' + v.name + ' until the wave ends';
      } else {
        ui.sa.textContent = cfg.teamNames[0] + ' ' + G.score[0]; ui.sb.textContent = G.score[1] + ' ' + cfg.teamNames[1];
        const planted = G.bomb && G.bomb.state === 'planted';
        ui.clock.textContent = G.state === 'freeze' ? 'Buy ' + fmt(G.timer) : planted ? cfg.bombName + ' ' + Math.ceil(G.bomb.timer) : fmt(G.timer); ui.clock.classList.toggle('bomb', !!planted);
        ui.money.textContent = '$' + me.money;
        ui.spec.textContent = me.alive ? '' : 'Watching ' + v.name + (isTouch ? ' · tap JUMP for next player' : ' · Space next · hold F to fast-forward');
      }
      if (ui.tb) { ui.tb.B.style.display = canBuy() ? '' : 'none'; ui.tb.E.style.display = mode === 'defuse' || mode === 'rescue' ? '' : 'none'; ui.tb.Z.style.display = wp.scope ? '' : 'none'; }
      ui.hp.textContent = Math.max(0, Math.ceil(v.hp)); ui.ar.textContent = Math.ceil(v.armor);
      ui.wname.textContent = wp.name;
      if (wp.melee) { ui.ammo.textContent = ''; ui.res.textContent = ''; } else { ui.ammo.textContent = v.mag[wp.id]; ui.res.textContent = '/ ' + v.res[wp.id] + (v.reload > 0 ? ' · reloading' : ''); }
      const gap = 5 + (wp.spread + v.recoil + (Math.hypot(v.vx, v.vz) > 1.2 ? (wp.move || 0) : 0) + (wp.scope && !v.scoped ? wp.unscoped : 0)) * 260;
      const cr = ui.cross.children; cr[0].style.top = -(gap + 9) + 'px'; cr[1].style.top = gap + 'px'; cr[2].style.left = -(gap + 9) + 'px'; cr[3].style.left = gap + 'px';
      ui.cross.style.display = (v.scoped && v === me) || !me.alive ? 'none' : ''; ui.scope.style.display = v.scoped && v === me && me.alive ? 'block' : 'none';
      const fh = G.feed.map((f) => '<div' + (f.me ? ' class="me"' : '') + '>' + f.html + '</div>').join(''); if (fh !== lastFeed) { ui.feed.innerHTML = fh; lastFeed = fh; }
      if (centerT > 0) { centerT -= dt; if (centerT <= 0) { ui.center.style.opacity = 0; ui.sub.style.opacity = 0; } }
      if (hurtT > 0) { hurtT -= dt; ui.hurt.style.opacity = Math.max(0, hurtT / 0.35) * 0.8; } else ui.hurt.style.opacity = 0;
      if (hitT > 0) { hitT -= dt; ui.hit.style.opacity = 1; } else ui.hit.style.opacity = 0;
      radar(v);
      if (boardOpen) renderBoard();
    }
    function radar(v) {
      const c = ui.radar, g = c.getContext('2d'), m = G.map, s = c.width / Math.max(m.w, m.h) / C;
      g.clearRect(0, 0, c.width, c.height); g.save(); g.translate((c.width - m.w * C * s) / 2, (c.height - m.h * C * s) / 2);
      g.drawImage(world.radar, 0, 0, m.w * C * s, m.h * C * s);
      const dot = (x, z, color, r) => { g.fillStyle = color; g.beginPath(); g.arc(x * s, z * s, r, 0, 6.3); g.fill(); };
      for (const c2 of G.captives) if (!c2.rescued) dot(c2.x, c2.z, cfg.captiveColor || '#fff', 3.5);
      if (G.bomb && G.bomb.state !== 'exploded' && G.bomb.state !== 'defused' && (side(G.actors[0]) === 0 || G.bomb.state === 'planted' || G.bomb.state === 'dropped' && false)) { g.fillStyle = cfg.bombColor || '#ff5a3a'; g.fillRect(G.bomb.x * s - 3.5, G.bomb.z * s - 3.5, 7, 7); }
      for (const a of G.actors) {
        if (!a.alive) continue;
        const mine = mode === 'ladder' ? a === v : a.team === v.team;
        if (!mine && a.spotted <= 0) continue;
        if (a === v) { g.save(); g.translate(a.x * s, a.z * s); g.rotate(a.yaw); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 4); g.lineTo(-4, 4); g.fill(); g.restore(); continue; }
        dot(a.x, a.z, mine ? cfg.allyColor : cfg.enemyColor, 3);
      }
      g.restore();
    }
    function renderBoard() {
      const rows = G.actors.slice().sort((a, b) => mode === 'ladder' ? (b.lvl * 10 + b.lvlKills) - (a.lvl * 10 + a.lvlKills) : (a.team - b.team) || (b.kills - a.kills));
      ui.board.innerHTML = '<h3>' + G.L.name + '</h3><table><tr><th>Player</th><th>' + (mode === 'ladder' ? 'Weapon' : 'Money') + '</th><th>Kills</th><th>Deaths</th></tr>' +
        rows.map((a) => '<tr class="' + (mode === 'ladder' ? (a.id === 0 ? 'a' : 'e') : (a.team === 0 ? 'a' : 'e')) + (a.alive ? '' : ' dead') + (a.id === 0 ? ' me' : '') + '"><td>' + a.name + '</td><td>' + (mode === 'ladder' ? WEAP[cfg.ladder[Math.min(a.lvl, cfg.ladder.length - 1)]].name : (a.team === 0 ? '$' + a.money : '')) + '</td><td>' + a.kills + '</td><td>' + a.deaths + '</td></tr>').join('') + '</table>';
    }
    const price = (id) => mode === 'tdm' ? 0 : id === 'armor' ? 650 : WEAP[id].price;
    const canBuy = () => G && mode !== 'ladder' && G.actors[0].alive && (mode === 'tdm' || (mode === 'horde' && G.next > 0) || G.state === 'freeze' || (!free && G.state === 'live' && G.timer > (cfg.roundTime || 115) - 15));
    function renderBuy() {
      ui.buy.style.display = buyOpen ? 'block' : 'none'; if (!buyOpen || !G) return;
      const me = G.actors[0];
      ui.buy.innerHTML = '<h3>' + (mode === 'tdm' ? 'Choose your gun' : 'Buy · $' + me.money) + '</h3>' + BUYLIST.filter((id) => mode !== 'tdm' || id !== 'armor').map((id, i) => {
        const isA = id === 'armor', price = mode === 'tdm' ? 0 : isA ? 650 : WEAP[id].price, owned = isA ? me.armor >= 100 : me.w[WEAP[id].slot] === id;
        return '<button data-id="' + id + '"' + (me.money < price || owned ? ' disabled' : '') + (owned ? ' class="own"' : '') + '><span><span class="k">' + (i + 1) + '</span>' + (isA ? 'Armor (100)' : WEAP[id].name) + '</span><span>' + (price ? '$' + price : '') + '</span></button>';
      }).join('') + (isTouch ? '<p>Tap GUNS again to close.</p>' : '<p>Press a number key or click. B closes.' + (free ? '' : ' Buying stops 15 seconds into the round.') + '</p>');
      for (const b of ui.buy.querySelectorAll('button')) b.addEventListener('click', () => doBuy(b.dataset.id));
    }
    function doBuy(id) { if (!canBuy()) return; if (mode === 'tdm') { const me = G.actors[0]; me.prim = id; give(me, id); audio.play(SND.buy); buyOpen = false; return renderBuy(); } if (buy(G.actors[0], id)) { audio.play(SND.buy); renderBuy(); } }
    function center3(t, s, secs) { ui.center.textContent = t; ui.sub.textContent = s || ''; ui.center.style.opacity = 1; ui.sub.style.opacity = 1; centerT = secs || 2; }

    /* ----- screens ----- */
    function screen(html, btns) {
      ui.screen.innerHTML = '<div class="panel">' + html + '<div class="btns"></div></div>';
      const bx = ui.screen.querySelector('.btns');
      for (const b of btns) { const el = document.createElement(b.href ? 'a' : 'button'); el.className = 'b' + (b.primary ? ' primary' : ''); el.textContent = b.label; if (b.href) el.href = b.href; else el.addEventListener('click', b.fn); bx.appendChild(el); }
      ui.screen.style.display = 'grid'; ui.hud.style.visibility = 'hidden';
      if (document.pointerLockElement) document.exitPointerLock();
      const f = bx.querySelector('.primary'); if (f) f.focus();
    }
    function hideScreen() { ui.screen.style.display = 'none'; ui.screen.innerHTML = ''; ui.hud.style.visibility = ''; }
    const controls = () => isTouch ? '<p class="controls"><b>Left side</b> drag to move · <b>Right side</b> drag to aim · <b>FIRE</b> shoot (drag it to aim too) · <b>SWAP</b> next weapon' + (mode === 'ladder' ? '' : ' · <b>GUNS</b> choose a gun') + (mode === 'defuse' || mode === 'rescue' ? ' · <b>USE</b> ' + (mode === 'defuse' ? 'plant or defuse' : 'lead a captive') : '') + '</p>' : '<p class="controls"><b>W A S D</b> move · <b>Mouse</b> aim · <b>Click</b> fire' + (mode === 'ladder' ? '' : ' · <b>B</b> buy') + ' · <b>R</b> reload · <b>1 2 3</b> weapons · <b>Right click</b> scope · <b>E</b> ' + (mode === 'rescue' ? 'lead captive' : mode === 'defuse' ? 'plant / defuse' : 'use') + ' · <b>Space</b> jump · <b>Shift</b> walk · <b>Tab</b> scores · <b>Esc</b> pause</p>';
    // Demo only: straight to this game's checkout, plus the shop page for PayPal.
    const offer = () => demo ? [{ label: 'About the full game · $10', href: '../#' + cfg.id }] : [];
    const shop = '../#' + cfg.id;
    function menu() {
      state = 'menu'; if (!G) newMatch(0);
      const b = best(), btns = [{ label: 'Play', primary: true, fn: () => begin(0) }];
      for (let i = 1; i < levels.length && i <= b.level; i++) btns.push({ label: 'Map ' + (i + 1) + ': ' + levels[i].name, fn: () => begin(i) });
      btns.push({ label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); menu(); } });
      screen('<p class="kicker">Ringov Inc · ' + (demo ? 'Free preview' : 'Full game') + '</p><h1>' + cfg.title + '</h1><p class="tag">' + cfg.tagline + '</p><p class="story">' + cfg.story + '</p>' + controls() +
        (demo ? '<p class="demo">This preview has map 1 of ' + cfg.fullLevels + '. The full iPhone game will cost $10 USD and is not on sale yet: see <a href="' + shop + '">ringovinc.com</a>.</p>' : ''), btns);
    }
    function begin(li) { audio.init(); newMatch(li); hideScreen(); state = 'play'; lock(); }
    function lock() { if (isTouch) { locked = true; return; } if (cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed */ } } }
    function pause() {
      if (state !== 'play') return;
      state = 'pause'; mouseDown = false; keys.clear(); if (audio.ctx) audio.ctx.suspend();
      screen('<h2>Paused</h2><p class="tag">' + G.L.name + '</p>' + controls(), [
        { label: 'Resume', primary: true, fn: () => { if (audio.ctx) audio.ctx.resume(); hideScreen(); state = 'play'; last = performance.now(); lock(); } },
        { label: 'Restart map', fn: () => { if (audio.ctx) audio.ctx.resume(); begin(G.li); } },
        { label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); state = 'play'; pause(); } },
        { label: 'Main menu', fn: () => { if (audio.ctx) audio.ctx.resume(); menu(); } }]);
    }
    function matchEnd() {
      state = 'done'; buyOpen = false; renderBuy();
      const me = G.actors[0], won = mode === 'ladder' ? G.ffWin === me : mode === 'horde' ? !!G.won : G.score[0] > G.score[1];
      const stats = '<p class="stats">' + (mode === 'ladder' ? 'Your weapon ' + Math.min(me.lvl + 1, cfg.ladder.length) + ' of ' + cfg.ladder.length : mode === 'horde' ? 'Wave ' + G.wave + ' of ' + G.waves : (mode === 'tdm' ? 'Score ' : 'Rounds ') + G.score[0] + ' – ' + G.score[1]) + ' · kills ' + me.kills + ' · deaths ' + me.deaths + '</p>';
      const li = G.li, next = li + 1;
      if (!won) return screen('<p class="kicker">' + G.L.name + '</p><h2>' + (mode === 'ladder' ? G.ffWin.name + ' took the ladder' : mode === 'horde' ? 'Your squad was overrun' : 'Match lost') + '</h2>' + stats + '<p class="story">' + (cfg.loseTip || 'Buy armor, stick with your team and aim for the head.') + '</p>', [{ label: 'Play the map again', primary: true, fn: () => begin(li) }, ...offer(), { label: 'Main menu', fn: menu }]);
      saveLevel(next);
      if (next < levels.length) screen('<p class="kicker">Map ' + next + ' won</p><h2>' + G.L.name + '</h2>' + stats + (G.L.outro ? '<p class="story">' + G.L.outro + '</p>' : ''), [{ label: 'Next: ' + levels[next].name, primary: true, fn: () => begin(next) }, { label: 'Main menu', fn: menu }]);
      else if (demo) screen('<p class="kicker">Preview complete</p><h2>' + cfg.title + '</h2>' + stats + '<p class="story">' + cfg.demoEnd + ' The full game has ' + cfg.fullLevels + ' maps, will be an iPhone and iPad app for $10 USD. It is not on sale yet.</p>', [Object.assign(offer()[0], { primary: true }), { label: 'Play again', fn: () => begin(0) }]);
      else screen('<p class="kicker">You win</p><h2>' + cfg.title + '</h2>' + stats + '<p class="story">' + cfg.ending + '</p>', [{ label: 'Play again', primary: true, fn: () => begin(0) }, { label: 'Main menu', fn: menu }]);
      audio.play(SND.win);
    }

    /* ----- input ----- */
    addEventListener('keydown', (e) => {
      if (state !== 'play') return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat && e.code !== 'KeyF') return;
      keys.add(e.code);
      const me = G.actors[0];
      if (e.code === 'KeyP') return pause();
      if (e.code === 'KeyM') audio.setMuted(!audio.muted);
      if (e.code === 'Tab') { boardOpen = true; ui.board.style.display = 'block'; renderBoard(); }
      if (e.code === 'KeyB' && mode !== 'ladder') { buyOpen = canBuy() ? !buyOpen : false; renderBuy(); return; }
      const n = /^Digit([1-6])$/.exec(e.code);
      if (n) { if (buyOpen) doBuy(BUYLIST[+n[1] - 1]); else if (+n[1] <= 3 && me.alive) sw(me, +n[1] === 1 ? 0 : +n[1] === 2 ? 1 : 2); return; }
      if (e.code === 'KeyQ' && me.alive) sw(me, me.prev);
      if (e.code === 'KeyR' && me.alive) startReload(me);
      if (e.code === 'Space' && !me.alive) spec++;
      if (e.code === 'Escape' && buyOpen) { buyOpen = false; renderBuy(); }
    });
    addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Tab') { boardOpen = false; ui.board.style.display = 'none'; } });
    addEventListener('blur', () => { keys.clear(); mouseDown = false; stick.x = stick.y = 0; });
    if (isTouch) touchUI();
    function touchUI() {
      const t = document.createElement('div'); t.className = 'tc';
      t.innerHTML = '<div class="look"></div><div class="move"></div><div class="stick"><i></i></div>' + [['F', 'FIRE'], ['J', 'JUMP'], ['R', 'LOAD'], ['S', 'SWAP'], ['Z', 'SCOPE'], ['E', 'USE'], ['B', 'GUNS'], ['P', 'II']].map(([k, l]) => '<button data-k="' + k + '">' + l + '</button>').join('');
      ui.screen.before(t); ui.tb = {}; for (const b of t.querySelectorAll('button')) ui.tb[b.dataset.k] = b;
      const st = t.querySelector('.stick'), kn = st.firstChild, mv = t.querySelector('.move'), lk = t.querySelector('.look'); let ox = 0, oy = 0;
      const cap = (el, e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
      mv.addEventListener('pointerdown', (e) => { cap(mv, e); ox = e.clientX; oy = e.clientY; const r = t.getBoundingClientRect(); st.style.left = ox - r.left + 'px'; st.style.top = oy - r.top + 'px'; st.classList.add('on'); });
      mv.addEventListener('pointermove', (e) => { if (!st.classList.contains('on')) return; const R = 46; let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = Math.abs(x) < 0.12 ? 0 : x; stick.y = Math.abs(y) < 0.12 ? 0 : y; kn.style.transform = 'translate(' + x * R * 0.7 + 'px,' + y * R * 0.7 + 'px)'; });
      const mu = () => { stick.x = stick.y = 0; st.classList.remove('on'); kn.style.transform = ''; };
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) mv.addEventListener(n, mu);
      const looker = (el) => { let lx = 0, ly = 0, on = false; el.addEventListener('pointerdown', (e) => { cap(el, e); lx = e.clientX; ly = e.clientY; on = true; }); el.addEventListener('pointermove', (e) => { if (!on || state !== 'play') return; const me = G.actors[0], k = 2.7 / Math.max(320, t.clientHeight) * (me.scoped ? 0.35 : 1); if (me.alive) { me.yaw += (e.clientX - lx) * k; me.pitch = clamp(me.pitch - (e.clientY - ly) * k * 0.8, -1.45, 1.45); } lx = e.clientX; ly = e.clientY; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { on = false; }); };
      looker(lk); looker(ui.tb.F);
      const down = { F: () => { mouseDown = true; }, J: () => { keys.add('Space'); if (!G.actors[0].alive) spec++; }, R: () => startReload(G.actors[0]), S: () => { const me = G.actors[0]; let s = me.cur; for (let k = 0; k < 3; k++) { s = (s + 1) % 3; if (me.w[s]) break; } sw(me, s); }, Z: () => { const me = G.actors[0]; if (W(me).scope && me.reload <= 0) me.scoped = !me.scoped; }, E: () => keys.add('KeyE'), B: () => { buyOpen = canBuy() ? !buyOpen : false; renderBuy(); }, P: () => pause() };
      const up = { F: () => { mouseDown = false; }, J: () => keys.delete('Space'), E: () => keys.delete('KeyE') };
      for (const k in ui.tb) { const b = ui.tb[k]; b.addEventListener('pointerdown', (e) => { cap(b, e); if (state !== 'play') return; b.classList.add('down'); down[k](); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('down'); if (up[k]) up[k](); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
    }
    cv.addEventListener('mousedown', (e) => {
      if (state !== 'play') return;
      if (!locked) { lock(); return; }
      const me = G.actors[0];
      if (e.button === 0) mouseDown = true;
      if (e.button === 2 && me.alive && W(me).scope && me.reload <= 0) me.scoped = !me.scoped;
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
    addEventListener('wheel', (e) => { if (state === 'play' && G && G.actors[0].alive && !buyOpen) { const me = G.actors[0]; let s = me.cur; for (let k = 0; k < 3; k++) { s = (s + (e.deltaY > 0 ? 1 : 2)) % 3; if (me.w[s]) break; } sw(me, s); } }, { passive: true });
    addEventListener('mousemove', (e) => {
      if (state !== 'play' || !locked) return; const me = G.actors[0]; if (!me.alive) return;
      const k = 0.0023 * (me.scoped ? 0.35 : 1) * (cfg.sens || 1);
      me.yaw += e.movementX * k; me.pitch = clamp(me.pitch - e.movementY * k, -1.45, 1.45);
    });
    document.addEventListener('pointerlockchange', () => { if (isTouch) return; locked = document.pointerLockElement === cv; if (!locked && state === 'play' && !buyOpen) pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

    /* ----- loop ----- */
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (state === 'play' && G) {
        acc += dt * (!G.actors[0].alive && ((keys.has('KeyF') && !free) || (isTouch && !free) || mode === 'horde') && G.state === 'live' ? 3 : 1);
        let n = 0; while (acc >= 1 / 60 && n++ < 12) { acc -= 1 / 60; update(1 / 60); if (state !== 'play') break; }
      }
      try { render(); } catch (e) { console.error(e); }
      hud(dt);
    }
    menu(); requestAnimationFrame((t) => { last = t; frame(t); });
    /* testing hooks: TAC_GAME.autoplay = true lets a bot drive you; TAC_GAME.sim(seconds) runs without drawing */
    api.back = () => { if (buyOpen) { buyOpen = false; renderBuy(); return true; } if (state === 'play') { pause(); return true; } if (state === 'pause' || state === 'done') { if (audio.ctx) audio.ctx.resume(); menu(); return true; } return false; };
    window.GAME_BACK = api.back;
    api.pause = pause; api.shot = () => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; render(); c.getContext('2d').drawImage(cv, 0, 0, 960, 540); return c.toDataURL('image/png'); };
    api.stick = stick; api.fire = (v) => { mouseDown = v; };
    api.ray = rayWorld; api.walk = (x, z) => !blockedAt(x, z); api.begin = begin; api.state = () => state; api.G = () => G;
    api.sim = (secs) => { for (let i = 0; i < secs * 60 && state === 'play'; i++) update(1 / 60); return state; };
  }

  window.TAC = { start };
})();
