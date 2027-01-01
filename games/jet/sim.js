/* Jet flight simulator: landscapes, flight model, missions and autopilot. No drawing here, so it also runs in tests. */
(() => {
  const { sin, cos, abs, sqrt, min, max, floor, atan2, asin, hypot, PI } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const V = { add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => hypot(a[0], a[1], a[2]), mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const wrap = (a) => atan2(sin(a), cos(a));

  // ---------- landscapes: a base in the middle, a canyon in the east, the sea in the west ----------
  const G = 9.81, CELL = 62.5, CARRIER = [-11000, 0], DECK = 20;
  const WORLDS = [
    { n: 'Green Valley', amp: 420, f: 1 / 3600, ridge: .2, base: 60, low: [.30, .47, .20], mid: [.24, .40, .18], rock: [.45, .42, .37], top: [.62, .62, .58], line: 420, tree: 1, tc: [.12, .28, .12], light: 'day' },
    { n: 'Red Desert', amp: 380, f: 1 / 4200, ridge: .55, base: 50, low: [.80, .52, .32], mid: [.72, .40, .24], rock: [.58, .29, .19], top: [.85, .62, .44], line: 380, tree: 0, light: 'day' },
    { n: 'Palm Islands', amp: 330, f: 1 / 2600, ridge: .25, base: -70, low: [.88, .80, .58], mid: [.25, .50, .22], rock: [.42, .40, .34], top: [.34, .55, .28], line: 400, sand: 14, tree: 1, tc: [.16, .42, .16], light: 'day' },
    { n: 'Autumn Hills', amp: 430, f: 1 / 3000, ridge: .1, base: 50, low: [.62, .48, .22], mid: [.66, .36, .16], rock: [.44, .38, .33], top: [.60, .54, .46], line: 440, tree: 1, tc: [.72, .30, .10], light: 'gold' },
    { n: 'Golden Savanna', amp: 260, f: 1 / 4800, ridge: .05, base: 45, low: [.78, .66, .34], mid: [.68, .56, .28], rock: [.50, .42, .32], top: [.70, .62, .42], line: 330, tree: .35, tc: [.34, .42, .16], light: 'gold' },
    { n: 'Snow Peaks', amp: 1050, f: 1 / 4400, ridge: .8, base: 40, low: [.60, .66, .62], mid: [.68, .72, .77], rock: [.40, .41, .46], top: [.76, .79, .84], line: 260, tree: .8, tc: [.10, .22, .16], light: 'day' },
    { n: 'Night City', amp: 260, f: 1 / 4200, ridge: .2, base: 40, low: [.34, .41, .42], mid: [.29, .36, .36], rock: [.27, .27, .30], top: [.32, .32, .36], line: 420, tree: .4, tc: [.08, .16, .12], light: 'night', city: 1 },
    { n: 'Ice Fjords', amp: 780, f: 1 / 3200, ridge: .6, base: -40, low: [.80, .88, .94], mid: [.86, .92, .97], rock: [.40, .46, .54], top: [.97, .98, 1], line: 300, tree: 0, light: 'dawn' },
    { n: 'Volcano Coast', amp: 620, f: 1 / 3400, ridge: .45, base: 30, low: [.36, .33, .31], mid: [.30, .27, .27], rock: [.42, .29, .24], top: [.46, .24, .16], line: 560, tree: .15, tc: [.16, .26, .12], light: 'gold', cone: 1 },
    { n: 'Storm Ridge', amp: 900, f: 1 / 3800, ridge: .9, base: 30, low: [.27, .34, .28], mid: [.30, .34, .32], rock: [.34, .35, .38], top: [.58, .61, .66], line: 560, tree: .6, tc: [.10, .20, .14], light: 'storm' },
  ];
  const canyonX = (w, z) => 9000 + 620 * sin(z * .00126 + w.i) + 260 * sin(z * .0023 + w.i * 2.1);
  function makeWorld(i) {
    const w = { ...WORLDS[i], i, seed: 1000 + i * 77 }, H = new Map(), S = w.seed;
    const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(S, 69069) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y) => { const a = floor(x), b = floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return mix(mix(h2(a, b), h2(a + 1, b), s), mix(h2(a, b + 1), h2(a + 1, b + 1), s), t); };
    const fbm = (x, y) => { let s = 0, a = .5, r = 0; for (let o = 0; o < 5; o++) { const n = noise(x + o * 17.3, y - o * 9.1); s += n * a; r += (1 - abs(2 * n - 1)) * a; a *= .5; x *= 2.03; y *= 2.03; } return mix(s, r * r, w.ridge); };
    const raw = (x, z) => {
      let h = w.base + (fbm(x * w.f, z * w.f) - .28) * w.amp * 1.5;
      if (w.cone) { const d = hypot(x - 3600, z + 4200); h = max(h, 1250 - d * .55) - 260 * sm(330, 120, d); }
      if (w.city) h = mix(h, 24, sm(3300, 2200, hypot(x - 2600, z + 4200)));
      const fx = max(0, abs(x) - 260), fz = max(0, abs(z) - 1700), d = hypot(fx, fz); h = mix(30, h, sm(0, 1900, d)); // flat ground at the base
      if (z > 1400) h = min(h, 30 + (z - 1400) * .035 + max(0, abs(x) - 900) * .55 + max(0, z - 7600) * .5); // clear way in to the runway
      const c = abs(x - canyonX(w, z)), e = sm(10500, 9200, abs(z)); // canyon with high walls
      h = mix(h, max(h, 430 + 110 * noise(x / 500, z / 500)), sm(1500, 650, c) * e); h = mix(h, mix(24, h, sm(150, 430, c)), e);
      return mix(-40, h, sm(-7600, -6000, x)); // the sea
    };
    const at = (a, b) => { const k = a * 65536 + b; let v = H.get(k); if (v === undefined) { if (H.size > 4e5) H.clear(); v = raw(a * CELL, b * CELL); H.set(k, v); } return v; };
    w.at = at; w.noise = noise;
    w.ground = (x, z) => { x /= CELL; z /= CELL; const a = floor(x), b = floor(z), u = x - a, v = z - b, p = at(a, b), q = at(a + 1, b), r = at(a, b + 1), s = at(a + 1, b + 1); return u + v < 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v); };
    w.boxes = []; const R = rng(S), box = (x, z, a, b, h, k) => w.boxes.push({ x, z, a, b, y: w.ground(x, z) - 4, h: h + 4, k });
    for (let j = 0; j < 6; j++) box(150, -700 + j * 190, 26, 34, 15, 1); box(145, 480, 9, 9, 42, 2);
    if (w.city) for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const d = hypot(a, b); if (d < 7.5 && R() < .85) box(2600 + a * 200, -4200 + b * 200, 28 + R() * 34, 28 + R() * 34, 24 + R() * 60 + max(0, 5 - d) * 46 * R(), 3); }
    else for (let j = 0; j < 26; j++) box(900 + R() * 900, 900 + R() * 900, 7 + R() * 8, 7 + R() * 8, 6 + R() * 7, 4);
    w.grid = new Map(); for (const b of w.boxes) { const x0 = floor((b.x - b.a) / 250), x1 = floor((b.x + b.a) / 250), z0 = floor((b.z - b.b) / 250), z1 = floor((b.z + b.b) / 250); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z; w.grid.has(k) ? w.grid.get(k).push(b) : w.grid.set(k, [b]); } }
    w.boxAt = (x, z, m = 0) => { for (const b of w.grid.get(floor(x / 250) + ',' + floor(z / 250)) || []) if (abs(x - b.x) < b.a + m && abs(z - b.z) < b.b + m) return b; };
    w.solid = (x, z) => { const g = max(0, w.ground(x, z)), b = w.boxAt(x, z); return b ? max(g, b.y + b.h) : g; };
    return w;
  }
  const surface = (w, x, z) => { // what the wheels would touch
    if (abs(x - CARRIER[0]) < 24 && abs(z - CARRIER[1]) < 165) return { y: DECK, k: 'deck' };
    if (abs(x) < 32 && abs(z) < 1400) return { y: 30.4, k: 'runway' };
    const g = w.ground(x, z); return g < 0 ? { y: 0, k: 'sea' } : { y: g, k: 'ground' };
  };

  // ---------- the mission kinds ----------
  const KINDS = {
    rings: { n: 'Ring course', i: '⭕', d: 'Fly through every ring in order.' },
    scramble: { n: 'Take-off', i: '🛫', d: 'Full throttle, lift off, then climb through the beacons.' },
    land: { n: 'Landing', i: '🛬', d: 'Follow the lights down and stop on the runway.' },
    carrier: { n: 'Carrier landing', i: '⚓', d: 'Put the jet on the deck of the ship. The wire stops you.' },
    canyon: { n: 'Canyon run', i: '🏜️', d: 'Stay low between the walls and pass every gate.' },
    dogfight: { n: 'Drone hunt', i: '🎯', d: 'Shoot down all the orange target drones.' },
    intercept: { n: 'Intercept', i: '🚨', d: 'Stop the drones before they reach the base.' },
    strike: { n: 'Target range', i: '💣', d: 'Drop training bombs on the marked targets. Release when the circle is on the cross.' },
    stealth: { n: 'Stealth flight', i: '📡', d: 'Photograph every site. Fly low, or the radar sees you.' },
    formation: { n: 'Formation', i: '✈️', d: 'Stay in the green ring behind the leader.' },
  };

  class Game {
    constructor(m) {
      const w = this.w = m.world || makeWorld(m.w), R = this.R = rng(m.w * 131 + Object.keys(KINDS).indexOf(m.k) * 17 + 5), L = this.L = m.w, k = this.k = m.k; this.m = m;
      Object.assign(this, { t: 0, hp: 100, state: 'play', why: '', ev: [], foes: [], shots: [], bombs: [], rings: [], radars: [], idx: 0, seen: 0, hold: 0, lock: 0, tgt: null, msl: 0, bomb: 0, gun: 0, grounded: false, high: 0, flash: 0, assist: true, boost: false, brake: false, thr: .65 });
      this.limit = m.limit || 900; const a = R() * 6.28, wd = L < 2 ? 0 : 1 + L * .55; this.wind = [cos(a) * wd, 0, sin(a) * wd];
      const put = (p, yaw, v) => { this.p = p; this.f = [sin(yaw), 0, -cos(yaw)]; this.u = [0, 1, 0]; this.v = V.mul(this.f, v); this.thr = v / 320; };
      const safe = (x, z, h) => { let g = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) g = max(g, w.solid(x + i * 120, z + j * 120)); return g + h; };
      const course = (x, z, yaw, n, step, turn, r, alt) => { let y = alt; for (let i = 0; i < n; i++) { const home = atan2(-x, z); yaw += (R() - .5) * 2 * turn; if (hypot(x, z) > 5200) yaw += clamp(wrap(home - yaw), -turn, turn); let g = 0; for (let s = 1; s <= 8; s++) g = max(g, w.solid(x + sin(yaw) * step * s / 8, z - cos(yaw) * step * s / 8)); x += sin(yaw) * step; z -= cos(yaw) * step; y = max(safe(x, z, 90 + r), g + 70 + r * .5, clamp(y + (R() - .5) * 300, y - 160, y + 200)); this.rings.push({ p: [x, y, z], yaw, r }); } for (let i = n - 2; i >= 0; i--) { const q = this.rings[i].p, e = this.rings[i + 1].p; q[1] = max(q[1], e[1] - step * .32); } };
      if (k === 'rings') { put([0, 0, 4200], 0, 200); this.p[1] = safe(0, 4200, 260); course(0, 4200, 0, 8 + L, 1450 - L * 40, .42 + L * .035, 75 - L * 3, this.p[1]); for (const q of this.rings) this.p[1] = max(this.p[1], this.rings[0].p[1] - 300); }
      if (k === 'scramble') { put([0, 32.6, 1250], 0, 0); this.thr = 0; this.grounded = true; let y = 420 + L * 30, yaw = 0, x = 0, z = -2600; for (let i = 0; i < 4 + floor(L / 2); i++) { y = max(y, safe(x, z, 200)); this.rings.push({ p: [x, y, z], yaw, r: 120 - L * 5 }); yaw += (R() - .5) * (1 + L * .08); if (hypot(x, z) > 5500) yaw = atan2(-x, z); x += sin(yaw) * 2100; z -= cos(yaw) * 2100; y += 260 + R() * 200; } }
      if (k === 'land' || k === 'carrier') {
        const s = this.pad = k === 'land' ? { x: 0, z: 1250, y: 30.4, far: -1400 } : { x: CARRIER[0], z: 120, y: DECK, far: -165 }, off = (R() < .5 ? -1 : 1) * (150 + L * 90), dist = 5200 + L * 150; put([s.x + off, 0, s.z + dist], 0, 150); this.p[1] = max(s.y + dist * .075, safe(s.x + off, s.z + dist, 140)); this.lane = []; for (let d = 500; d < dist; d += 500) this.lane.push([s.x, max(s.y + 4 + d * .07, w.solid(s.x, s.z + d) + 30), s.z + d]);
      }
      if (k === 'canyon') { const z0 = 8800; put([canyonX(w, z0), 230, z0], 0, 190); this.ceil = 430 - L * 12; for (let i = 1; i <= 9 + L; i++) { const z = z0 - i * (900 - L * 12); this.rings.push({ p: [canyonX(w, z), 135 + (R() - .5) * 90, z], yaw: atan2(canyonX(w, z - 20) - canyonX(w, z + 20), 40), r: 78 - L * 2.5 }); } }
      if (k === 'dogfight') { const n = 3 + floor(L * .7); put([0, 0, 3500], 0, 210); this.p[1] = safe(0, 3500, 500); this.msl = n + 2; for (let i = 0; i < n; i++) { const a = R() * 6.28, d = 1500 + R() * 3200, c = [cos(a) * d, 0, sin(a) * d - 800], r = 700 + R() * 600; let y = 0; for (let q = 0; q < 24; q++) y = max(y, w.solid(c[0] + cos(q * .262) * r, c[2] + sin(q * .262) * r)); this.foes.push({ k: 'drone', c, r, y: y + 200 + R() * 350, a: R() * 6.28, s: (110 + L * 6) * (R() < .5 ? -1 : 1), hp: 1, cd: 4 + R() * 4 }); } }
      if (k === 'intercept') { const n = 3 + floor(L * .5); put([0, 0, 600], 0, 220); this.p[1] = 420; this.msl = n + 1; const a = R() * 6.28; for (let i = 0; i < n; i++) { const b = -.7 + 1.4 * (i + .5) / n + (R() - .5) * .2 + (a % 1 - .5) * .6, d = 9500 + i * 1500; let y = 300; for (let s = 0; s < 60; s++) y = max(y, w.solid(sin(b) * d * s / 60, -cos(b) * d * s / 60) + 160); this.foes.push({ k: 'raider', b, d, y, s: 80 + L * 5, hp: 1, cd: 1e9 }); } }
      if (k === 'strike') { const n = 3 + floor(L / 2.5); put([0, 0, 4600], 0, 190); this.p[1] = safe(0, 4600, 420); this.bomb = n + 4; for (let i = 0, q = 0; i < n && q < 900; q++) { const x = (R() - .5) * 8000, z = (R() - .5) * 9000, g = w.ground(x, z); if (g < 6 || abs(x) < 500 && abs(z) < 2200 || w.boxAt(x, z, 90) || x > 6800 || this.foes.some(f => hypot(f.p[0] - x, f.p[2] - z) < 2000) || abs(w.ground(x + 90, z) - g) + abs(w.ground(x, z + 90) - g) > 46) continue; this.foes.push({ k: 'site', p: [x, g, z], hp: 1, cd: 1e9 }); i++; } }
      if (k === 'stealth') { const n = 3 + floor(L / 3); put([0, 0, 5600], 0, 190); this.p[1] = safe(0, 5600, 130); let x = 0, z = 5600, yaw = 0; for (let i = 0; i < n; i++) { let q = 0, nx, nz; do { const t = yaw + (R() - .5) * 1.6, d = 2600 + R() * 900; nx = x + sin(t) * d; nz = z - cos(t) * d; q++; } while (q < 200 && (hypot(nx, nz) > 5800 || w.ground(nx, nz) < 4)); yaw = atan2(nx - x, z - nz); const mx = (x + nx) / 2, mz = (z + nz) / 2, s = R() < .5 ? -1 : 1, o = 950 + R() * 250 - L * 18, rx = mx + cos(yaw) * o * s, rz = mz + sin(yaw) * o * s; this.radars.push({ p: [rx, max(0, w.ground(rx, rz)), rz], r: (1700 + L * 30) * (w.amp > 800 ? .74 : 1) }); x = nx; z = nz; this.rings.push({ p: [x, max(0, w.ground(x, z)), z], yaw: 0, r: 420 - L * 12, photo: 1 }); } }
      if (k === 'stealth') this.radars = this.radars.filter(q => this.rings.every(g => hypot(g.p[0] - q.p[0], g.p[2] - q.p[2]) > q.r * .36 + 380));
      if (k === 'formation') { this.need = 30 + L * 2; this.ringR = 52 - L * 2; this.lead = { c: [0, 0], r: 3300 + R() * 600, a: 0, s: 165 + L * 4 }; let y = 0; for (let q = 0; q < 90; q++) y = max(y, w.solid(cos(q * .07) * this.lead.r * 1.1, sin(q * .07) * this.lead.r * 1.1), w.solid(cos(q * .07) * this.lead.r * .9, sin(q * .07) * this.lead.r * .9)); this.lead.y = y + 300; this.moveLead(0); const l = this.lead, b = V.add(l.p, l.f, -420); put(b, atan2(l.f[0], -l.f[2]), l.s); this.p[1] += 20; }
      for (const f of this.foes) this.moveFoe(f, 0);
      this.total = k === 'formation' ? this.need : this.rings.length || this.foes.length || 1; this.par = m.par || 60;
    }
    moveLead(dt) { const l = this.lead; l.a += l.s / l.r * dt; const r = l.r * (1 + .05 * sin(l.a * 3)), at = (a) => { const r = l.r * (1 + .05 * sin(a * 3)); return [cos(a) * r, l.y + 60 * sin(a * (2 + this.L * .25)), sin(a) * r]; }; l.p = at(l.a); l.f = V.norm(V.sub(at(l.a + .01), l.p)); l.u = V.norm([-l.p[0] * .0001, 1, -l.p[2] * .0001]); l.spot = V.add(l.p, l.f, -75); l.spot[1] -= 8; }
    moveFoe(f, dt) {
      if (f.k === 'drone') { f.a += f.s / f.r * dt; const q = f.a, at = (a) => [f.c[0] + cos(a) * f.r, f.y + 70 * sin(a * 2 + f.r), f.c[2] + sin(a) * f.r]; f.p = at(q); f.f = V.norm(V.sub(at(q + .01 * Math.sign(f.s)), f.p)); f.v = V.mul(f.f, abs(f.s)); f.u = V.norm([(f.c[0] - f.p[0]) / f.r * .6, 1, (f.c[2] - f.p[2]) / f.r * .6]); }
      if (f.k === 'raider') { f.d -= f.s * dt; f.p = [sin(f.b) * f.d, f.y, -cos(f.b) * f.d]; f.f = [-sin(f.b), 0, cos(f.b)]; f.u = [0, 1, 0]; f.v = V.mul(f.f, f.s); }
      if (f.k === 'site') { f.v = [0, 0, 0]; f.f = [0, 0, -1]; f.u = [0, 1, 0]; }
    }
    end(s, why) { if (this.state !== 'play') return; this.state = s; this.why = why || ''; this.ev.push(s); }
    hurt(n) { this.hp -= n; this.flash = 1; this.ev.push('hurt'); if (this.hp <= 0) { this.hp = 0; this.end('lost', 'The jet took too much damage.'); } }
    kill(f) { f.hp = 0; f.dead = this.t; this.idx++; this.ev.push('boom'); this.boomAt = f.p; if (this.idx >= this.total) this.end('won'); }
    angles() { const f = this.f, yaw = atan2(f[0], -f[2]), pitch = asin(clamp(f[1], -1, 1)), r0 = [cos(yaw), 0, sin(yaw)], u0 = V.cross(r0, f); return { yaw, pitch, roll: atan2(V.dot(this.u, r0), V.dot(this.u, u0)) }; }
    set(yaw, pitch, roll) { const c = cos(pitch), f = this.f = [sin(yaw) * c, sin(pitch), -cos(yaw) * c], r0 = [cos(yaw), 0, sin(yaw)], u0 = V.cross(r0, f); this.u = V.add(V.mul(u0, cos(roll)), r0, sin(roll)); }
    impact() { let p = this.p.slice(), v = this.v.slice(); for (let i = 0; i < 300; i++) { v[1] -= G * .1; p = V.add(p, v, .1); const g = max(0, this.w.ground(p[0], p[2])); if (p[1] <= g) { p[1] = g; return p; } } return null; }
    // c: x roll/turn right, y nose up, z rudder, fire, alt (missile or bomb, one press)
    step(dt, c) {
      if (this.state !== 'play') return; this.t += dt; this.flash = max(0, this.flash - dt * 2);
      const w = this.w; let sp = V.len(this.v);
      const thr = clamp(this.thr, 0, 1), T = this.boost ? 43 : 22 * thr * thr, D = 22 / (320 * 320) * sp * sp * (this.brake ? 3.2 : 1);
      if (this.grounded) {
        const s = surface(w, this.p[0], this.p[2]); let { yaw, pitch } = this.angles(); yaw += c.x * .35 * clamp(sp / 20, 0, 1) * dt; if (sp > 55) yaw += 0;
        let stop = thr < .08 && !this.boost ? 9 : 0; if (this.brake) stop = 12; if (s.k === 'deck') stop = 42; sp = max(0, sp + (T - D - stop) * dt);
        pitch = clamp(pitch + (sp > 72 && c.y > 0 ? c.y * .22 : -.25) * dt, 0, .21); this.set(yaw, pitch, 0); this.v = [sin(yaw) * sp, 0, -cos(yaw) * sp]; this.p = V.add(this.p, this.v, dt); this.p[1] = s.y + 2.2;
        if (s.k !== 'runway' && s.k !== 'deck') return this.end('lost', 'The jet left the runway.');
        if (this.pad && sp < 4) return this.end('won');
        if (pitch > .09 && sp > 78 && s.k === 'runway') { this.grounded = false; this.p[1] += .6; this.v[1] = sp * sin(pitch); this.ev.push('lift'); }
      } else {
        const au = clamp(sp / 130, .2, 1);
        if (this.assist) { const a = this.angles(); a.yaw += c.x * min(.5, 92 / max(sp, 60)) * au * dt * (1 + abs(c.x) * .15); a.pitch = clamp(a.pitch + c.y * min(.75, 150 / max(sp, 60)) * au * dt, -1.35, 1.35); const want = c.x * 1.25; a.roll += clamp(wrap(want - a.roll), -3.2 * dt, 3.2 * dt); this.set(a.yaw, a.pitch, a.roll); }
        else {
          const q = c.y * min(1, 170 / max(sp, 60)) * au * dt, p = c.x * 2.9 * au * dt, y = (c.z || 0) * .25 * au * dt; let f = this.f, u = this.u, r;
          [f, u] = [V.add(V.mul(f, cos(q)), u, sin(q)), V.add(V.mul(u, cos(q)), f, -sin(q))]; r = V.cross(f, u); u = V.add(V.mul(u, cos(p)), r, sin(p)); r = V.cross(f, u); f = V.norm(V.add(V.mul(f, cos(y)), r, sin(y))); r = V.norm(V.cross(f, u)); this.f = f; this.u = V.cross(r, f);
        }
        let d = V.norm(this.v); d = V.norm(V.add(d, V.sub(this.f, d), min(1, 3.4 * au * dt))); sp = max(8, sp + (T - D - G * .75 * d[1]) * dt); this.v = V.mul(d, sp);
        const sink = max(0, 66 - sp) * .7; this.stall = sink > 2; const mv = V.add(this.v, this.wind); mv[1] -= sink; this.p = V.add(this.p, mv, dt);
        const s = surface(w, this.p[0], this.p[2]), h = this.p[1] - 2.2;
        if (h <= s.y) {
          const a = this.angles(), vy = mv[1];
          if ((s.k === 'runway' || s.k === 'deck') && vy > -9 && abs(a.roll) < .35 && a.pitch > -.12 && sp < 125) { this.grounded = true; this.ev.push('touch'); if (this.pad) { this.thr = 0; this.boost = false; } this.touch = vy; this.set(a.yaw, max(0, a.pitch), 0); this.p[1] = s.y + 2.2; if (this.pad && (this.k === 'carrier') !== (s.k === 'deck')) return this.end('lost', 'That was the wrong place to land.'); }
          else return this.end('lost', s.k === 'sea' ? 'The jet hit the water.' : s.k === 'ground' ? 'The jet hit the ground.' : sp >= 125 ? 'Too fast for this landing. Aim for 300 km/h.' : vy <= -9 ? 'Too hard. Come down more gently.' : 'Keep the wings level when you land.');
        }
        const b = w.boxAt(this.p[0], this.p[2], 5); if (b && this.p[1] < b.y + b.h + 2) return this.end('lost', 'The jet hit a building.');
        if (this.p[1] > 9000) this.set(this.angles().yaw, -.2, 0);
      }
      const p = this.p;
      // rings, beacons, gates and photo sites
      const g = this.rings[this.idx]; if (g) {
        let hit; const d = V.sub(p, g.p); if (g.photo) hit = hypot(d[0], d[2]) < g.r; else { const n = [sin(g.yaw), 0, -cos(g.yaw)], a = V.dot(d, n), b = g.side === undefined ? a : g.side; g.side = a; if (abs(a) < 60 && (a >= 0) !== (b >= 0)) { const r = V.len(V.sub(d, V.mul(n, a))); hit = r < g.r * 1.12; if (!hit) { this.ev.push('miss'); if (this.k === 'canyon' && a >= 0) { this.idx++; this.missed = (this.missed || 0) + 1; this.hurt(20); if (this.idx >= this.rings.length) this.end('won'); } } } }
        if (hit) { this.idx++; this.ev.push(g.photo ? 'photo' : 'ring'); if (this.idx >= this.rings.length) this.end('won'); }
      }
      if (this.k === 'canyon') { this.high = p[1] > this.ceil ? this.high + dt : max(0, this.high - dt * 2); if (this.high > 4) this.end('lost', 'You flew above the canyon for too long.'); }
      if (this.radars.length) { let see = 0; const agl = p[1] - max(0, w.ground(p[0], p[2])); for (const r of this.radars) { const e = r.r * (agl < 190 ? .36 : agl < 320 ? .7 : 1), d = hypot(p[0] - r.p[0], p[2] - r.p[2]); r.on = d < e && this.clear(r.p, p); if (r.on) see = max(see, .35 + (1 - d / e)); } this.seen = clamp(this.seen + (see ? see * .16 : -.07) * dt, 0, 1); this.see = see; if (this.seen >= 1) this.end('lost', 'The radar found you.'); }
      if (this.lead) { this.moveLead(dt); const d = V.len(V.sub(p, this.lead.spot)); this.near = d; if (d < this.ringR) { this.hold += dt; this.idx = min(this.need, this.hold); } if (V.len(V.sub(p, this.lead.p)) < 11) this.end('lost', 'You touched the leader.'); if (this.hold >= this.need) this.end('won'); }
      // drones, lock, guns, missiles, bombs
      let best = null, bs = .36; for (const f of this.foes) {
        if (f.hp <= 0) continue; this.moveFoe(f, dt); const d = V.sub(f.p, p), l = V.len(d), a = Math.acos(clamp(V.dot(d, this.f) / l, -1, 1)); f.dist = l; if (f.k !== 'site' && l < 4200 && a < bs) { bs = a; best = f; }
        if (f.k !== 'site' && l < 12) { this.kill(f); this.hurt(45); }
        if (f.k === 'raider' && f.d < 900) this.end('lost', 'A drone reached the base.');
        if (this.L > 2 && (f.cd -= dt) < 0 && l < 1700) { f.cd = 6 - this.L * .25; const tt = l / 330, aim = V.add(V.add(p, this.v, tt), [this.R() - .5, this.R() - .5, this.R() - .5], 60); this.shots.push({ p: f.p.slice(), v: V.mul(V.norm(V.sub(aim, f.p)), 330), foe: 1, t: 6 }); }
      }
      this.lock = best && best === this.tgt ? min(1, this.lock + dt * 1.2) : 0; this.tgt = best;
      this.gun = 0; if (c.fire && !this.grounded) { this.gun = 1; if (best) { const d = V.sub(V.add(best.p, best.v, best.dist / 1100), p), a = Math.acos(clamp(V.dot(V.norm(d), this.f), -1, 1)); if (best.dist < 1200 && a < .045 + 9 / best.dist) { best.hp -= dt * 2.2; this.ev.push('hit'); if (best.hp <= 0) this.kill(best); } } }
      if (c.alt) { if (this.bomb > 0) { this.bomb--; this.bombs.push({ p: V.add(p, this.u, -2), v: this.v.slice() }); this.ev.push('drop'); } else if (this.msl > 0 && best && this.lock >= 1) { this.msl--; this.shots.push({ p: V.add(p, this.u, -2), v: V.add(this.v, this.f, 180), at: best, t: 12 }); this.ev.push('launch'); } else if (this.msl > 0) this.ev.push('nolock'); }
      for (const s of this.shots) { s.t -= dt; if (s.at) { if (s.at.hp <= 0) { s.at = null; s.t = min(s.t, .6); continue; } const sp = min(680, V.len(s.v) + 260 * dt), d = V.sub(V.add(s.at.p, s.at.v, V.len(V.sub(s.at.p, s.p)) / sp), s.p); s.v = V.mul(V.norm(V.add(V.norm(s.v), V.norm(d), dt * 7)), sp); if (V.len(V.sub(s.at.p, s.p)) < sp * dt + 18) { this.kill(s.at); s.t = 0; } } s.p = V.add(s.p, s.v, dt); if (s.foe && V.len(V.sub(s.p, p)) < 13) { s.t = 0; this.hurt(14); } if (s.p[1] < max(0, w.ground(s.p[0], s.p[2]))) s.t = 0; }
      this.shots = this.shots.filter(s => s.t > 0);
      for (const b of this.bombs) { b.v[1] -= G * dt; b.p = V.add(b.p, b.v, dt); const y = max(0, w.ground(b.p[0], b.p[2])); if (b.p[1] <= y) { b.p[1] = y; b.done = 1; this.boomAt = b.p; this.ev.push('blast'); for (const f of this.foes) if (f.hp > 0 && hypot(f.p[0] - b.p[0], f.p[2] - b.p[2]) < 85) this.kill(f); } }
      this.bombs = this.bombs.filter(b => !b.done); if (this.k === 'strike' && !this.bomb && !this.bombs.length && this.idx < this.total) this.end('lost', 'No bombs left.');
      if (this.t > this.limit) this.end('lost', 'Time is up.');
    }
    clear(a, b) { for (let i = 1; i < 14; i++) { const t = i / 14; if (this.w.ground(mix(a[0], b[0], t), mix(a[2], b[2], t)) > mix(a[1] + 18, b[1], t)) return false; } return true; } // a hill in between hides the jet
    goal() { if (this.rings[this.idx]) return this.rings[this.idx].p; if (this.lead) return this.lead.spot; if (this.pad) { const n = this.lane.filter(q => q[2] < this.p[2] - 250); return n.length ? n[n.length - 1] : [this.pad.x, this.pad.y, this.pad.z - 150]; } let b = null, d = 1e9; for (const f of this.foes) if (f.hp > 0 && f.dist !== undefined) { const q = this.k === 'intercept' ? f.d : f.dist; if (q < d) { d = q; b = f; } } return b ? b.p : null; }
  }

  // ---------- autopilot: used by the tests, flies with the same stick as a person ----------
  function pilot(g, dt) {
    const c = { x: 0, y: 0, z: 0 }, p = g.p, a = g.angles(), sp = V.len(g.v), w = g.w; g.boost = g.brake = false; let floorH = 75, want = 200, tp = null, low = 0;
    const speed = (v) => { want = v; };
    if (g.grounded) { if (g.pad) { g.thr = 0; c.x = clamp((g.pad.x - p[0]) * .02 - a.yaw * 3, -1, 1); return c; } g.thr = 1; g.boost = true; c.x = clamp(-p[0] * .02 - a.yaw * 3, -1, 1); c.y = sp > 85 ? 1 : 0; return c; }
    const r = g.rings[g.idx];
    if (r && r.photo) { tp = [r.p[0], 0, r.p[2]]; low = 1; floorH = 85; speed(170); let d = hypot(tp[0] - p[0], tp[2] - p[2]); tp[1] = max(0, w.ground(p[0], p[2])) + 110; }
    else if (r) { const n = [sin(r.yaw), 0, -cos(r.yaw)], d = V.sub(r.p, p), al = V.dot(d, n), dist = V.len(d); tp = V.add(r.p, n, -clamp(al * .38, 0, 600)); if (al < 0) g.round = 5; if (g.round > 0) { g.round -= dt; tp = V.add(r.p, n, -900); } speed(g.k === 'canyon' ? 175 : 185); floorH = g.k === 'canyon' ? 40 : 60; if (dist < 700) tp = V.add(r.p, n, 20); }
    else if (g.lead) { const l = g.lead, d = V.sub(l.spot, p), al = V.dot(d, l.f); tp = V.add(l.spot, l.f, 260); speed(clamp(l.s + al * .35, 90, 320)); floorH = 50; }
    else if (g.pad) { const s = g.pad, d = p[2] - s.z, gl = s.y + 2 + max(0, d) * .07, xo = s.x - p[0]; speed(d > 2500 ? 120 : 86); const safeY = max(gl, w.solid(p[0], p[2] - 300) + 25); tp = [s.x, 0, p[2] - 700]; const slip = -g.wind[0]; c.x = clamp(wrap(atan2(clamp(xo * .0035, -.5, .5) * 1 + slip / sp, 1) - a.yaw) * 3, -1, 1); const vy = g.v[1] + g.wind[1], goalVy = d < 90 ? -2.5 : clamp((safeY - p[1]) * .35, -14, 10) - .07 * sp * (d > 90 ? 1 : 0); c.y = clamp((asin(clamp(goalVy / sp, -.3, .3)) - asin(clamp(vy / sp, -1, 1))) * 5 + (asin(clamp(goalVy / sp, -.3, .3)) - a.pitch) * 1.5, -1, 1); }
    else { const t = g.goal(), f = g.foes.find(q => q.p === t); if (f) { const d = hypot(f.p[0] - p[0], f.p[2] - p[2]), he = abs(wrap(atan2(f.p[0] - p[0], p[2] - f.p[2]) - a.yaw)); if (f.k === 'site') { speed(185); tp = [f.p[0], max(f.p[1] + 330, w.solid(p[0], p[2]) + 230), f.p[2]]; if (he > .5 && d < 2300) g.away = 1; if (d > 2700 || he < .2) g.away = 0; if (g.away) tp = V.add(p, [g.f[0], 0, g.f[2]], 2000); const q = g.impact(); g.cool = (g.cool || 0) - dt; if (q && hypot(q[0] - f.p[0], q[2] - f.p[2]) < 42 && g.cool < 0) { c.alt = 1; g.cool = 9; } } else { tp = V.add(f.p, f.v, min(3, f.dist / 1100)); speed(f.dist > 2600 ? 300 : clamp(120 + f.dist * .12, 150, 300)); if (he > 1 && f.dist < 700) g.away = 3; if (g.away > 0) { g.away -= dt; tp = V.add(p, [g.f[0], .05, g.f[2]], 2000); speed(260); } g.cool = (g.cool || 0) - dt; if (g.lock >= 1 && g.msl && g.cool < 0 && f.dist > 300) { c.alt = 1; g.cool = 5; } c.fire = f.dist < 1100 && V.dot(V.norm(V.sub(V.add(f.p, f.v, f.dist / 1100), p)), g.f) > .995; } } }
    if (tp && !g.pad) { let e = wrap(atan2(tp[0] - p[0], p[2] - tp[2]) - a.yaw); c.x = clamp(e * 2.6, -1, 1); const d = max(200, hypot(tp[0] - p[0], tp[2] - p[2])); let pit = low ? clamp((tp[1] - p[1]) / 300, -.3, .5) : atan2(tp[1] - p[1], d); for (let s = 120; s <= 1700; s += 110) { const k = a.yaw + clamp(e, -.5, .5) * min(1, s / 900); let q = max(w.solid(p[0] + sin(k) * s, p[2] - cos(k) * s), w.solid(p[0] + sin(a.yaw) * s, p[2] - cos(a.yaw) * s)); if (g.k === 'canyon') q = s < 900 ? w.ground(canyonX(w, p[2] - s), p[2] - s) : 0; pit = max(pit, atan2(q + floorH - p[1], s)); } pit = clamp(pit, -.6, 1); c.y = clamp((pit - a.pitch) * 4, -1, 1); }
    if (g.k === 'canyon' && r) { const s = 300, x = canyonX(w, p[2] - s) - g.wind[0] * 1.6; c.x = clamp(wrap(atan2(x - p[0], s) - a.yaw) * 3.4, -1, 1); }
    g.thr = clamp(want / 320 + (want - sp) * .02, 0, 1); g.brake = sp > want + 35; if (want > 290 && sp < 290 && !g.pad) g.boost = true; return c;
  }
  globalThis.JET = { Game, makeWorld, WORLDS, KINDS, pilot, V, clamp, mix, sm, rng, wrap, surface, canyonX, CARRIER, DECK, CELL };
})();
