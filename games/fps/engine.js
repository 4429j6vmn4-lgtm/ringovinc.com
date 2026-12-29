/* Ringov Inc FPS engine: a small canvas raycaster shared by the three Ringov Inc
   first-person games. Each game passes its own art, enemies, weapon, levels and
   rules to FPS.start(). No libraries, no network calls, works offline. */
(function () {
  'use strict';
  const W = 480, H = 270, HALF = H / 2, TEX = 64, FOV = 0.66;

  /* ---------- helpers games can use ---------- */
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function makeTex(draw, w = TEX, h = TEX) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    return { w, h, px: new Uint32Array(g.getImageData(0, 0, w, h).data.buffer) };
  }
  const hex = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

  /* ---------- audio: tiny synth ---------- */
  const audio = {
    ctx: null, master: null, noiseBuf: null, muted: false,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate; this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    },
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; },
    /* p: {type, f0, f1, d, vol, noise, at, filter} */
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

  /* ---------- the game ---------- */
  function start(cfg) {
    const root = document.getElementById('game');
    root.innerHTML =
      '<canvas width="' + W + '" height="' + H + '" aria-label="' + cfg.title + ' game view"></canvas>' +
      '<div class="flash"></div><div class="vignette"></div><div class="cross"></div>' +
      '<div class="msg" role="status" aria-live="polite"></div>' +
      '<div class="hud"><div class="hud-l"><b class="hp"></b><span class="meter"><i></i></span><span class="meterlbl"></span></div>' +
      '<div class="hud-c"><span class="lvl"></span></div>' +
      '<div class="hud-r"><span class="keys"></span><span class="score"></span><b class="ammo"></b></div></div>' +
      '<div class="screen"></div>';
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H), buf = new Uint32Array(img.data.buffer);
    const zbuf = new Float32Array(W);
    const $ = (s) => root.querySelector(s);
    const ui = { flash: $('.flash'), vig: $('.vignette'), msg: $('.msg'), hp: $('.hp'), ammo: $('.ammo'), keys: $('.keys'), score: $('.score'), lvl: $('.lvl'), meter: $('.meter'), meterI: $('.meter i'), meterL: $('.meterlbl'), screen: $('.screen'), cross: $('.cross') };
    if (!cfg.meter) { ui.meter.style.display = 'none'; ui.meterL.style.display = 'none'; }
    else { ui.meterI.style.background = cfg.meter.color; ui.meterL.textContent = cfg.meter.label; }

    // art
    const wallTex = {}; for (const k in cfg.walls) wallTex[k] = makeTex(cfg.walls[k]);
    const spr = {}; for (const k in cfg.sprites) spr[k] = makeTex(cfg.sprites[k], 64, 64);
    const levels = window.GAME_LEVELS || [], demo = !!window.GAME_DEMO;
    const saveKey = 'ringovinc-fps-' + cfg.id;

    const keys = new Set(); let mouseDown = false, locked = false, everLocked = false;
    let state = 'menu', g = null, last = performance.now(), showMap = false;

    /* ----- level setup ----- */
    function load(li, keepStats) {
      const L = levels[li], pal = Object.assign({}, cfg.palette, L.palette || {});
      const grid = L.map.map((r) => r.split(''));
      const prev = g;
      g = {
        li, L, grid, ents: [], shots: [], time: 0, kills: 0, total: 0, light: 1, flash: 0, recoil: 0, cool: 0, bob: 0,
        p: { x: 1.5, y: 1.5, a: L.angle || 0, hp: 100, max: 100, ammo: cfg.weapon.ammoStart, keys: 0, score: keepStats && prev ? prev.p.score : 0 },
        doors: {}, pal, fog: hex(pal.fog), fogDist: pal.fogDist || 12, data: {}, msgT: 0
      };
      if (keepStats && prev) { g.p.hp = Math.max(prev.p.hp, 50); g.p.ammo = Math.max(prev.p.ammo, cfg.weapon.ammoStart); }
      for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
        const ch = grid[y][x], cx = x + 0.5, cy = y + 0.5;
        if (ch === 'P') { g.p.x = cx; g.p.y = cy; grid[y][x] = '.'; }
        else if (cfg.enemies[ch]) {
          const d = cfg.enemies[ch];
          g.ents.push({ kind: 'enemy', d, x: cx, y: cy, hp: d.hp, cool: 1 + Math.random(), hurt: 0, dead: false, deadT: 0, alert: false, anim: Math.random() * 2, wig: 0 });
          g.total++; grid[y][x] = '.';
        } else if (cfg.items[ch]) {
          g.ents.push({ kind: 'item', d: cfg.items[ch], ch, x: cx, y: cy, anim: Math.random() * 6 });
          grid[y][x] = '.';
        }
      }
      // background: ceiling + floor gradients that fade into fog
      g.bg = new Uint32Array(W * H);
      const c0 = hex(pal.ceilTop), c1 = hex(pal.ceilBot), f0 = hex(pal.floorBot), f1 = hex(pal.floorTop);
      for (let y = 0; y < H; y++) {
        let a, b, t;
        if (y < HALF) { a = c0; b = c1; t = y / HALF; } else { a = f1; b = f0; t = (y - HALF) / HALF; }
        const fogT = y < HALF ? Math.pow(t, 3) * 0.85 : Math.pow(1 - t, 3) * 0.85;
        let r = a[0] + (b[0] - a[0]) * t, gg = a[1] + (b[1] - a[1]) * t, bb = a[2] + (b[2] - a[2]) * t;
        r += (g.fog[0] - r) * fogT; gg += (g.fog[1] - gg) * fogT; bb += (g.fog[2] - bb) * fogT;
        const col = 0xff000000 | (bb << 16) | (gg << 8) | r;
        g.bg.fill(col, y * W, y * W + W);
      }
      if (cfg.hooks && cfg.hooks.init) cfg.hooks.init(g, api);
      say(L.name, 2.5);
      updateHud();
    }

    /* ----- map queries ----- */
    const cell = (x, y) => { const r = g.grid[y | 0]; return r ? (r[x | 0] || '#') : '#'; };
    const isOpen = (ch) => ch === '.' || ch === ' ';
    const solidAt = (x, y) => !isOpen(cell(x, y));
    function blocked(x, y, r) {
      return solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r);
    }
    function los(ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), n = Math.ceil(d / 0.12);
      for (let i = 1; i < n; i++) if (solidAt(ax + dx * i / n, ay + dy * i / n)) return false;
      return true;
    }

    /* ----- messages / hud ----- */
    function say(t, s) { ui.msg.textContent = t; ui.msg.style.opacity = 1; g.msgT = s || 2; }
    function updateHud() {
      ui.hp.textContent = '♥ ' + Math.max(0, Math.ceil(g.p.hp));
      ui.ammo.textContent = cfg.weapon.ammoName + ' ' + Math.floor(g.p.ammo);
      ui.keys.textContent = g.p.keys ? (cfg.keyName || 'Keys') + ' ' + g.p.keys : '';
      ui.score.textContent = 'Score ' + g.p.score;
      ui.lvl.textContent = (g.li + 1) + '/' + (demo ? cfg.fullLevels : levels.length) + ' · ' + g.L.name + (cfg.hooks && cfg.hooks.status ? cfg.hooks.status(g) : '');
      if (cfg.meter) ui.meterI.style.width = (Math.max(0, Math.min(1, cfg.meter.get(g))) * 100) + '%';
    }

    /* ----- doors, exit, use ----- */
    function useCell(cx, cy) {
      const ch = cell(cx, cy), k = (cx | 0) + ',' + (cy | 0);
      if (ch === 'D' || ch === 'L') {
        if (g.doors[k]) return true;
        if (ch === 'L') {
          if (g.p.keys < 1) { say(cfg.lockedMsg || 'Locked. Find a key.', 1.6); audio.play(cfg.sounds.deny); return true; }
          g.p.keys--; updateHud();
        }
        g.doors[k] = { x: cx | 0, y: cy | 0, t: 0 }; audio.play(cfg.sounds.door); return true;
      }
      if (ch === 'X') {
        const ok = cfg.hooks && cfg.hooks.canExit ? cfg.hooks.canExit(g) : true;
        if (ok !== true) { say(ok, 2); audio.play(cfg.sounds.deny); return true; }
        finishLevel(); return true;
      }
      return false;
    }
    function use() {
      const p = g.p, dx = Math.cos(p.a), dy = Math.sin(p.a);
      for (const d of [0.6, 1.1, 1.5]) if (useCell(p.x + dx * d, p.y + dy * d)) return;
    }

    /* ----- shooting ----- */
    function project(x, y) {
      const p = g.p, dX = Math.cos(p.a), dY = Math.sin(p.a), pX = -dY * FOV, pY = dX * FOV;
      const sx = x - p.x, sy = y - p.y, inv = 1 / (pX * dY - dX * pY);
      const tx = inv * (dY * sx - dX * sy), ty = inv * (-pY * sx + pX * sy);
      return { tx, ty, sx: (W / 2) * (1 + tx / ty) };
    }
    function fire() {
      const w = cfg.weapon, p = g.p;
      if (g.cool > 0) return;
      if (p.ammo < w.ammoPer) { if (!w.auto || !g.dryT) { audio.play(cfg.sounds.empty); say(w.emptyMsg || 'Out of ammo', 1); g.dryT = 0.5; } g.cool = 0.3; return; }
      p.ammo -= w.ammoPer; g.cool = w.cooldown; g.recoil = 1; g.flash = Math.max(g.flash, w.flash || 0.4);
      const mul = cfg.hooks && cfg.hooks.damageMul ? cfg.hooks.damageMul(g, api) : 1;
      audio.play(mul > 1 && cfg.sounds.shootBonus ? cfg.sounds.shootBonus : cfg.sounds.shoot);
      const pellets = w.pellets || 1;
      let hits = 0;
      for (let i = 0; i < pellets; i++) {
        const off = (Math.random() * 2 - 1) * (w.spread || 0);
        const col = Math.max(0, Math.min(W - 1, Math.round(W / 2 + Math.tan(off) / FOV * W / 2)));
        let best = null, bd = Infinity;
        for (const e of g.ents) {
          if (e.kind !== 'enemy' || e.dead) continue;
          const pr = project(e.x, e.y); if (pr.ty < 0.2 || pr.ty > (w.range || 30)) continue;
          const half = Math.abs(H / pr.ty) * (e.d.scale || 0.8) * 0.32;
          if (Math.abs(pr.sx - col) < half && pr.ty < zbuf[col] + 0.3 && pr.ty < bd) { bd = pr.ty; best = e; }
        }
        if (best) { hit(best, w.dmg * mul); hits++; }
      }
      if (cfg.hooks && cfg.hooks.onFire) cfg.hooks.onFire(g, api, mul, hits);
      for (const e of g.ents) if (e.kind === 'enemy' && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < (w.noise || 7)) e.alert = true;
      updateHud();
    }
    function hit(e, dmg) {
      e.hp -= dmg; e.hurt = 0.18; e.alert = true;
      if (e.hp <= 0 && !e.dead) {
        e.dead = true; e.deadT = 0; g.kills++; g.p.score += e.d.score || 100;
        audio.play(cfg.sounds.kill);
        if (cfg.hooks && cfg.hooks.onKill) cfg.hooks.onKill(g, api, e);
      } else audio.play(cfg.sounds.hit);
    }
    function hurtPlayer(d) {
      if (state !== 'play') return;
      const m = cfg.hooks && cfg.hooks.hurtMul ? cfg.hooks.hurtMul(g) : 1;
      g.p.hp -= d * m; g.hurtFlash = 0.35; audio.play(cfg.sounds.hurt); updateHud();
      if (g.p.hp <= 0) die();
    }

    /* ----- update ----- */
    function update(dt) {
      g.time += dt;
      const p = g.p, w = cfg.weapon;
      // turning + moving
      const turn = (keys.has('ArrowLeft') ? -1 : 0) + (keys.has('ArrowRight') ? 1 : 0);
      p.a += turn * 2.6 * dt;
      const fw = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const st = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.55 : 1;
      const sp = (cfg.speed || 3.2) * run * (cfg.hooks && cfg.hooks.speedMul ? cfg.hooks.speedMul(g) : 1);
      let mx = Math.cos(p.a) * fw - Math.sin(p.a) * st, my = Math.sin(p.a) * fw + Math.cos(p.a) * st;
      const ml = Math.hypot(mx, my);
      if (ml > 0) {
        mx = mx / ml * sp * dt; my = my / ml * sp * dt;
        const R = 0.22;
        if (!blocked(p.x + mx, p.y, R)) p.x += mx; else if (fw > 0) useCellBump(p.x + Math.sign(mx) * 0.5, p.y);
        if (!blocked(p.x, p.y + my, R)) p.y += my; else if (fw > 0) useCellBump(p.x, p.y + Math.sign(my) * 0.5);
        g.bob += dt * 9 * run;
      }
      // weapon
      g.cool -= dt; g.dryT = Math.max(0, (g.dryT || 0) - dt);
      g.recoil = Math.max(0, g.recoil - dt * 6); g.flash = Math.max(0, g.flash - dt * 4);
      g.hurtFlash = Math.max(0, (g.hurtFlash || 0) - dt);
      if (mouseDown || keys.has('Space') || keys.has('ControlLeft')) { if (w.auto || !g.held) fire(); g.held = true; } else g.held = false;
      if (w.regen && p.ammo < w.ammoMax) p.ammo = Math.min(w.ammoMax, p.ammo + w.regen * dt);
      // doors
      for (const k in g.doors) {
        const d = g.doors[k]; d.t += dt * 2.5;
        if (d.t >= 1) { g.grid[d.y][d.x] = '.'; delete g.doors[k]; }
      }
      // entities
      for (const e of g.ents) {
        e.anim += dt;
        if (e.kind === 'item') {
          if (Math.hypot(e.x - p.x, e.y - p.y) < 0.55 && !e.gone) {
            const d = e.d;
            if (d.solid) continue;
            if (d.hp && p.hp >= p.max && !d.key && !d.ammo && !d.special) continue;
            if (d.ammo && !d.hp && p.ammo >= w.ammoMax) continue;
            if (d.hp) p.hp = Math.min(p.max, p.hp + d.hp);
            if (d.ammo) p.ammo = Math.min(w.ammoMax, p.ammo + d.ammo);
            if (d.key) p.keys++;
            if (d.score) p.score += d.score;
            if (d.special && cfg.hooks && cfg.hooks.onPickup) cfg.hooks.onPickup(g, api, e);
            e.gone = true; audio.play(cfg.sounds.pickup); if (d.msg) say(d.msg, 1.4); updateHud();
          }
          continue;
        }
        updateEnemy(e, dt);
      }
      g.ents = g.ents.filter((e) => !e.gone && !(e.dead && e.deadT > (e.d.corpse ? 1e9 : 0.6)));
      // enemy shots
      for (const s of g.shots) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; s.anim += dt;
        if (solidAt(s.x, s.y) || s.life <= 0) { s.gone = true; continue; }
        if (Math.hypot(s.x - p.x, s.y - p.y) < 0.33) { s.gone = true; hurtPlayer(s.dmg); }
      }
      g.shots = g.shots.filter((s) => !s.gone);
      if (cfg.hooks && cfg.hooks.update) cfg.hooks.update(g, api, dt);
      // messages
      if (g.msgT > 0) { g.msgT -= dt; if (g.msgT <= 0) ui.msg.style.opacity = 0; }
      if ((g.hudT = (g.hudT || 0) + dt) > 0.1) { g.hudT = 0; updateHud(); }
    }
    function useCellBump(x, y) { const ch = cell(x, y); if (ch === 'D' || ch === 'X') useCell(x, y); }

    function updateEnemy(e, dt) {
      const p = g.p, d = e.d;
      if (e.dead) { e.deadT += dt; return; }
      e.hurt = Math.max(0, e.hurt - dt);
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
      const see = dist < (d.sight || 9) && los(e.x, e.y, p.x, p.y);
      if (see) e.alert = true;
      if (!e.alert) return;
      // move
      const want = d.melee ? 0.7 : (d.keep || 2.5);
      if (d.speed > 0 && e.hurt <= 0 && (dist > want || !see)) {
        e.wig -= dt;
        if (e.wig <= 0) { e.wigA = (Math.random() - 0.5) * 1.2; e.wig = 0.6 + Math.random(); }
        const ang = Math.atan2(dy, dx) + (see ? e.wigA * 0.4 : e.wigA);
        const vx = Math.cos(ang) * d.speed * dt, vy = Math.sin(ang) * d.speed * dt, R = 0.25;
        if (!blocked(e.x + vx, e.y, R)) e.x += vx; else e.wig = 0;
        if (!blocked(e.x, e.y + vy, R)) e.y += vy; else e.wig = 0;
        e.moving = true;
      } else e.moving = false;
      // attack
      e.cool -= dt;
      if (e.cool <= 0 && see) {
        if (d.melee) {
          if (dist < 0.95) { hurtPlayer(d.dmg); e.cool = d.rate; e.atk = 0.25; audio.play(cfg.sounds.bite); }
        } else if (dist < (d.range || 10)) {
          const sp = d.projSpeed || 5, a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.08;
          g.shots.push({ x: e.x + Math.cos(a) * 0.35, y: e.y + Math.sin(a) * 0.35, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: d.dmg, life: 4, spr: d.proj, anim: 0 });
          e.cool = d.rate * (0.8 + Math.random() * 0.4); e.atk = 0.25; audio.play(cfg.sounds.enemyShot);
        }
      }
      e.atk = Math.max(0, (e.atk || 0) - dt);
    }

    /* ----- render ----- */
    function render() {
      if (!g) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
      buf.set(g.bg);
      const p = g.p, dX = Math.cos(p.a), dY = Math.sin(p.a), pX = -dY * FOV, pY = dX * FOV;
      const fr = g.fog[0], fg = g.fog[1], fb = g.fog[2], fd = g.fogDist, light = g.light;
      const bobY = Math.round(Math.sin(g.bob) * 2);
      for (let x = 0; x < W; x++) {
        const cam = 2 * x / W - 1, rx = dX + pX * cam, ry = dY + pY * cam;
        let mx = p.x | 0, my = p.y | 0;
        const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
        let stx, sty, sdx, sdy;
        if (rx < 0) { stx = -1; sdx = (p.x - mx) * ddx; } else { stx = 1; sdx = (mx + 1 - p.x) * ddx; }
        if (ry < 0) { sty = -1; sdy = (p.y - my) * ddy; } else { sty = 1; sdy = (my + 1 - p.y) * ddy; }
        let side = 0, ch = '#', n = 0;
        while (n++ < 64) {
          if (sdx < sdy) { sdx += ddx; mx += stx; side = 0; } else { sdy += ddy; my += sty; side = 1; }
          ch = cell(mx, my); if (!isOpen(ch)) break;
        }
        const dist = side === 0 ? sdx - ddx : sdy - ddy;
        zbuf[x] = dist;
        const lh = H / dist, y0 = HALF - lh / 2 + bobY, y1 = HALF + lh / 2 + bobY;
        let wx = side === 0 ? p.y + dist * ry : p.x + dist * rx; wx -= Math.floor(wx);
        const tex = wallTex[ch] || wallTex['#'];
        let tx = (wx * tex.w) | 0; if ((side === 0 && rx > 0) || (side === 1 && ry < 0)) tx = tex.w - tx - 1;
        const door = g.doors[mx + ',' + my], lift = door ? door.t : 0;
        const fog = Math.min(1, dist / fd), l = (side ? 0.72 : 1) * light * (1 - fog * 0.25);
        const ys = Math.max(0, Math.ceil(y0)), ye = Math.min(H, Math.ceil(y1 - lift * lh));
        const step = tex.h / lh;
        for (let y = ys; y < ye; y++) {
          let ty = ((y - y0) * step + lift * tex.h) | 0; if (ty >= tex.h) ty = tex.h - 1;
          const c = tex.px[ty * tex.w + tx];
          let r = (c & 255) * l, gg = (c >> 8 & 255) * l, b = (c >> 16 & 255) * l;
          r += (fr - r) * fog; gg += (fg - gg) * fog; b += (fb - b) * fog;
          buf[y * W + x] = 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, gg) << 8) | Math.min(255, r);
        }
      }
      // sprites: enemies, items, shots
      const list = [];
      for (const e of g.ents) {
        if (e.kind === 'item') { const d = e.d; list.push({ x: e.x, y: e.y, t: spr[d.sprite], s: d.scale || 0.45, z: (d.float || 0) + (d.bob ? Math.sin(e.anim * 3) * 0.05 + 0.08 : 0), tint: 0 }); continue; }
        const d = e.d; let f;
        if (e.dead) f = d.frames.dead; else if (e.hurt > 0) f = d.frames.hurt; else if (e.atk > 0 && d.frames.atk) f = d.frames.atk;
        else f = d.frames.walk[(e.moving || d.speed === 0 ? (e.anim * (d.animRate || 5)) | 0 : 0) % d.frames.walk.length];
        const s = e.dead ? (d.scale || 0.8) * Math.max(0.35, 1 - e.deadT * 0.9) : (d.scale || 0.8);
        list.push({ x: e.x, y: e.y, t: spr[f], s, z: (d.float || 0) + (d.float ? Math.sin(e.anim * 2.5) * 0.04 : 0), tint: e.hurt > 0 ? 1 : 0 });
      }
      for (const s of g.shots) list.push({ x: s.x, y: s.y, t: spr[s.spr], s: 0.28, z: 0.35, tint: 0, glow: 1 });
      if (cfg.hooks && cfg.hooks.sprites) cfg.hooks.sprites(g, list, spr);
      const inv = 1 / (pX * dY - dX * pY);
      for (const o of list) { const sx = o.x - p.x, sy = o.y - p.y; o.ty = inv * (-pY * sx + pX * sy); o.tx = inv * (dY * sx - dX * sy); }
      list.sort((a, b) => b.ty - a.ty);
      for (const o of list) {
        if (o.ty < 0.15 || !o.t) continue;
        const t = o.t, scr = (W / 2) * (1 + o.tx / o.ty), unit = H / o.ty;
        const sh = unit * o.s, sw = sh * t.w / t.h;
        const bottom = HALF + unit / 2 - unit * o.z + bobY, top = bottom - sh;
        const x0 = Math.max(0, Math.ceil(scr - sw / 2)), x1 = Math.min(W, Math.ceil(scr + sw / 2));
        const yA = Math.max(0, Math.ceil(top)), yB = Math.min(H, Math.ceil(bottom));
        const fog = o.glow ? 0 : Math.min(1, o.ty / fd), l = o.glow ? 1 : light * (1 - fog * 0.25);
        for (let x = x0; x < x1; x++) {
          if (o.ty >= zbuf[x]) continue;
          const tx = ((x - (scr - sw / 2)) / sw * t.w) | 0;
          for (let y = yA; y < yB; y++) {
            const ty = ((y - top) / sh * t.h) | 0, c = t.px[ty * t.w + tx];
            if ((c >>> 24) < 128) continue;
            let r = (c & 255) * l, gg = (c >> 8 & 255) * l, b = (c >> 16 & 255) * l;
            if (o.tint) { r = r * 0.4 + 153; gg = gg * 0.4 + 153; b = b * 0.4 + 153; }
            r += (fr - r) * fog; gg += (fg - gg) * fog; b += (fb - b) * fog;
            buf[y * W + x] = 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, gg) << 8) | Math.min(255, r);
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      // weapon
      cfg.weapon.draw(ctx, W, H, { bob: g.bob, recoil: g.recoil, flash: g.flash, time: g.time, g });
      if (showMap) drawMap();
      if (cfg.hooks && cfg.hooks.overlay) cfg.hooks.overlay(g, ctx, W, H);
      ui.flash.style.opacity = Math.min(0.6, g.hurtFlash * 1.6);
    }
    function drawMap() {
      const s = 4, gw = g.grid[0].length, gh = g.grid.length, ox = W - gw * s - 6, oy = 6;
      ctx.globalAlpha = 0.78; ctx.fillStyle = '#000'; ctx.fillRect(ox - 2, oy - 2, gw * s + 4, gh * s + 4);
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const ch = g.grid[y][x]; if (isOpen(ch)) continue;
        ctx.fillStyle = ch === 'X' ? '#3f6' : ch === 'D' ? '#fc3' : ch === 'L' ? '#f53' : '#889';
        ctx.fillRect(ox + x * s, oy + y * s, s, s);
      }
      for (const e of g.ents) if (e.kind === 'item' && e.d.mapColor) { ctx.fillStyle = e.d.mapColor; ctx.fillRect(ox + e.x * s - 1, oy + e.y * s - 1, 2, 2); }
      ctx.fillStyle = '#fff'; ctx.fillRect(ox + g.p.x * s - 1.5, oy + g.p.y * s - 1.5, 3, 3);
      ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(ox + g.p.x * s, oy + g.p.y * s);
      ctx.lineTo(ox + (g.p.x + Math.cos(g.p.a) * 2) * s, oy + (g.p.y + Math.sin(g.p.a) * 2) * s); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* ----- screens ----- */
    const best = () => { try { return JSON.parse(localStorage.getItem(saveKey)) || { level: 0, score: 0 }; } catch (e) { return { level: 0, score: 0 }; } };
    function saveProgress(level, score) {
      const b = best(); b.level = Math.max(b.level, level); b.score = Math.max(b.score, score);
      try { localStorage.setItem(saveKey, JSON.stringify(b)); } catch (e) { /* private mode */ }
    }
    function screen(html, buttons) {
      ui.screen.innerHTML = '<div class="panel">' + html + '<div class="btns"></div></div>';
      const bx = ui.screen.querySelector('.btns');
      for (const b of buttons) {
        const el = document.createElement(b.href ? 'a' : 'button');
        el.textContent = b.label; el.className = b.primary ? 'b primary' : 'b';
        if (b.href) { el.href = b.href; } else { el.type = 'button'; el.addEventListener('click', (ev) => { ev.stopPropagation(); b.fn(); }); }
        bx.appendChild(el);
      }
      ui.screen.style.display = 'grid';
      ui.cross.style.display = 'none';
      const f = bx.querySelector('.primary'); if (f) f.focus();
    }
    function hideScreen() { ui.screen.style.display = 'none'; ui.screen.innerHTML = ''; ui.cross.style.display = ''; }
    // Demo only: straight to this game's checkout, plus the shop page for PayPal.
    const offer = () => demo ? [{ label: 'Get the full game · $10', href: 'https://dinoquest560.gumroad.com/l/' + { rimewatch: 'rimewatch-station', bassline: 'bassline-breach', gearbloom: 'gearbloom' }[cfg.id] + '?wanted=true' }] : [];
    const shop = '../../#' + cfg.id;
    function menu() {
      state = 'menu'; mouseDown = false;
      const b = best(), btns = [{ label: 'Play', primary: true, fn: () => begin(0) }];
      for (let i = 1; i < levels.length && i <= b.level; i++) btns.push({ label: 'Level ' + (i + 1), fn: () => begin(i) });
      btns.push({ label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); menu(); } });
      screen('<p class="kicker">Ringov Inc · ' + (demo ? 'Free demo' : 'Full game') + '</p><h1>' + cfg.title + '</h1><p class="tag">' + cfg.tagline + '</p>' +
        '<p class="story">' + cfg.story + '</p>' +
        '<p class="controls"><b>W A S D</b> move · <b>Mouse</b> aim · <b>Click</b> ' + cfg.weapon.verb + ' · <b>E</b> open / use · <b>Shift</b> run · <b>M</b> map · <b>Esc</b> pause' + (cfg.extraControls || '') + '</p>' +
        (demo ? '<p class="demo">This demo has level 1 of ' + cfg.fullLevels + '. The full game is $10 USD on <a href="' + shop + '">ringovinc.com/games</a>.</p>' : '') +
        (b.score ? '<p class="best">Best score ' + b.score + '</p>' : ''), btns);
    }
    function begin(li) { audio.init(); load(li, false); play(); if (cfg.hooks && cfg.hooks.music) cfg.hooks.music(api, true); }
    function play() {
      hideScreen(); state = 'play'; last = performance.now(); audio.init();
      if (cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed */ } }
    }
    function pause() {
      if (state !== 'play') return;
      state = 'pause'; mouseDown = false; if (audio.ctx) audio.ctx.suspend();
      screen('<h2>Paused</h2><p class="tag">' + g.L.name + '</p>', [
        { label: 'Resume', primary: true, fn: () => { if (audio.ctx) audio.ctx.resume(); play(); } },
        { label: 'Restart level', fn: () => { if (audio.ctx) audio.ctx.resume(); load(g.li, false); play(); } },
        { label: audio.muted ? 'Sound: off' : 'Sound: on', fn: () => { audio.setMuted(!audio.muted); state = 'play'; pause(); } },
        { label: 'Main menu', fn: () => { if (audio.ctx) audio.ctx.resume(); if (cfg.hooks && cfg.hooks.music) cfg.hooks.music(api, false); menu(); } }
      ]);
      if (document.pointerLockElement) document.exitPointerLock();
    }
    function finishLevel() {
      state = 'done'; mouseDown = false; if (document.pointerLockElement) document.exitPointerLock();
      audio.play(cfg.sounds.exit);
      const bonus = Math.max(0, Math.round(1000 - g.time * 4)) + (g.kills === g.total ? 500 : 0);
      g.p.score += bonus; saveProgress(g.li + 1, g.p.score);
      const stats = '<p class="stats">Cleared ' + g.kills + ' of ' + g.total + ' · Time ' + fmt(g.time) + ' · Bonus ' + bonus + '<br>Score <b>' + g.p.score + '</b></p>';
      const next = g.li + 1;
      if (next < levels.length) {
        screen('<p class="kicker">Level ' + (g.li + 1) + ' complete</p><h2>' + g.L.name + '</h2>' + stats + (g.L.outro ? '<p class="story">' + g.L.outro + '</p>' : ''),
          [{ label: 'Next: ' + levels[next].name, primary: true, fn: () => { load(next, true); play(); } }, { label: 'Main menu', fn: menu }]);
      } else if (demo) {
        if (cfg.hooks && cfg.hooks.music) cfg.hooks.music(api, false);
        screen('<p class="kicker">Demo complete</p><h2>' + cfg.title + '</h2>' + stats + '<p class="story">' + (cfg.demoEnd || '') + ' The full game has ' + cfg.fullLevels + ' levels and runs offline. $10 USD.</p>',
          [Object.assign(offer()[0], { primary: true }), { label: 'Pay with PayPal', href: shop }, { label: 'Play again', fn: () => begin(0) }]);
      } else {
        if (cfg.hooks && cfg.hooks.music) cfg.hooks.music(api, false);
        screen('<p class="kicker">You win</p><h2>' + cfg.title + '</h2>' + stats + '<p class="story">' + cfg.ending + '</p>', [{ label: 'Play again', primary: true, fn: () => begin(0) }, { label: 'Main menu', fn: menu }]);
      }
    }
    function die() {
      state = 'dead'; mouseDown = false; if (document.pointerLockElement) document.exitPointerLock();
      audio.play(cfg.sounds.die);
      screen('<p class="kicker">' + (cfg.deathKicker || 'Down') + '</p><h2>' + (cfg.deathTitle || 'Try again') + '</h2><p class="stats">Score ' + g.p.score + '</p>',
        [{ label: 'Retry level', primary: true, fn: () => { const s = g.p.score; load(g.li, false); g.p.score = Math.floor(s / 2); play(); } }, ...offer(), { label: 'Main menu', fn: () => { if (cfg.hooks && cfg.hooks.music) cfg.hooks.music(api, false); menu(); } }]);
    }
    const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

    /* ----- input ----- */
    addEventListener('keydown', (e) => {
      if (state !== 'play') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') use();
      if (e.code === 'KeyM' || e.code === 'Tab') showMap = !showMap;
      if (e.code === 'KeyP' || (e.code === 'Escape' && !everLocked)) pause();
      if (cfg.hooks && cfg.hooks.key) cfg.hooks.key(g, api, e.code);
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); mouseDown = false; });
    cv.addEventListener('mousedown', (e) => {
      if (state !== 'play') return;
      if (!document.pointerLockElement && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (x) { /* ignore */ } }
      if (e.button === 0) mouseDown = true;
    });
    addEventListener('mouseup', () => { mouseDown = false; });
    addEventListener('mousemove', (e) => { if (state === 'play' && locked) g.p.a += e.movementX * 0.0026 * (cfg.sens || 1); });
    document.addEventListener('pointerlockchange', () => {
      locked = document.pointerLockElement === cv;
      if (locked) everLocked = true;
      else if (state === 'play' && everLocked) pause();
    });

    function loop(now) {
      requestAnimationFrame(loop); // keep the loop alive even if one frame throws
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (state === 'play') update(dt);
      render();
    }

    const api = { audio, say, hit, hurtPlayer, updateHud, los, cell, solidAt, get g() { return g; }, W, H, get state() { return state; } };
    api.begin = begin; api.use = use;
    api.step = (dt, n) => { for (let i = 0; i < (n || 1); i++) { if (state === 'play') update(dt); render(); } }; // test helper
    window.__fps = api; // handy for debugging in the console
    menu(); requestAnimationFrame(loop);
    return api;
  }

  window.FPS = { start, rng, makeTex, hex, audio, W, H };
})();
