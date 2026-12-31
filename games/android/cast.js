/* Ringov Inc characters: heroes, foes and scenery built from simple solids. All original designs. Models look towards +z. */
(function () {
  'use strict';
  const { Mesh, hex, mixc, xf, mul } = window.CORE, M = () => new Mesh(), dk = (c, k) => mixc(hex(c), [0, 0, 0], k), lt = (c, k) => mixc(hex(c), [1, 1, 1], k);
  /* weapons: grip at 0, pointing up */
  const WEAPON = {
    sword: (m, a, b) => m.cyl(0, -.25, 0, .05, .05, .3, 6, '#5a3a24').box(0, .05, 0, .42, .09, .12, b).box(0, .12, 0, .2, 1.05, .07, a, 0, .86).cyl(0, 1.17, 0, .1, 0, .28, 4, a).box(0, .16, .03, .05, .9, .045, b, .7),
    axe: (m, a, b) => m.cyl(0, -.4, 0, .05, .05, 1.45, 6, '#5a3a24').box(.24, .62, 0, .42, .52, .09, a, 0, 1.25).box(-.2, .7, 0, .3, .36, .09, a, 0, 1.2).ball(0, .9, 0, .12, b, .8),
    hammer: (m, a, b) => m.cyl(0, -.4, 0, .055, .055, 1.35, 6, '#5a3a24').box(0, .78, 0, .4, .46, .78, a, 0, .94).box(0, .86, 0, .44, .3, .5, b, .55),
    staff: (m, a, b) => m.cyl(0, -.6, 0, .05, .06, 1.7, 6, '#6a4630').cyl(0, 1.02, 0, .06, .2, .18, 6, a).ball(0, 1.36, 0, .2, b, .95).box(.2, 1.12, 0, .06, .42, .06, a).box(-.2, 1.12, 0, .06, .42, .06, a),
    bow: (m, a, b) => { for (let i = -3; i < 3; i++) m.at(0, i * .2 + .1, .28 - Math.abs(i + .5) * Math.abs(i + .5) * .035, 0, (i + .5) * .3, 0).box(0, -.12, 0, .07, .26, .09, a); return m.at().box(0, -.62, -.03, .02, 1.26, .02, b, .8); },
    gun: (m, a, b) => m.box(0, -.12, 0, .13, .24, .14, '#2a2c34').box(0, .05, .2, .17, .2, .75, a).tube(0, .15, .5, .055, .055, .45, 6, '#3a3e4a').box(0, .22, .15, .08, .07, .4, b, .9),
    blades: (m, a, b) => m.box(0, -.1, 0, .1, .22, .1, '#3a2a24').box(0, .1, 0, .13, .75, .05, a, 0, .4).box(0, .12, .03, .04, .55, .03, b, .8),
    claw: (m, a) => { for (const x of [-.1, 0, .1]) m.at(x, 0, .1, 0, -.6, 0).cyl(0, 0, 0, .045, 0, .34, 4, a); return m.at(); }
  };
  function hero(look, main, trim, skin, weapon, glow) {
    const b = M(), leg = M(), arm = M(), off = M(), metal = look === 'knight' || look === 'robot' ? '#c8d0de' : '#8a8f9c', d = dk(main, .35);
    if (look === 'robot') { b.box(0, .78, 0, .62, .3, .42, '#3a3f4c').box(0, 1.02, 0, .86, .58, .56, main, 0, 1.12).box(0, 1.18, .29, .4, .22, .06, glow, .95).box(0, 1.66, .02, .44, .34, .42, metal, 0, .88).box(0, 1.76, .23, .36, .1, .04, glow, 1); for (const s of [-1, 1]) b.box(s * .6, 1.34, 0, .4, .36, .5, main, 0, .82).box(s * .6, 1.68, 0, .24, .06, .32, trim); b.box(0, 1.1, -.36, .5, .5, .22, '#3a3f4c').cyl(.16, 1.5, -.36, .06, .05, .3, 6, trim).cyl(-.16, 1.5, -.36, .06, .05, .3, 6, trim); }
    else {
      b.box(0, .74, 0, .52, .26, .36, d).box(0, .95, 0, .7, .56, .44, main, 0, 1.16).box(0, .9, 0, .6, .1, .46, trim).box(0, .92, .24, .16, .13, .04, trim).cyl(0, 1.5, 0, .13, .13, .1, 6, skin).ball(0, 1.78, .02, .24, skin, 0, .95, 1.08, 1);
      for (const s of [-1, 1]) b.box(s * .08, 1.78, .245, .055, .06, .02, '#141418');
      if (look === 'knight') { b.box(0, 1.72, -.02, .5, .34, .5, metal, 0, .8).box(0, 1.76, .235, .34, .07, .06, '#0c0d12').box(0, 1.6, .24, .06, .26, .05, trim).box(0, 2.04, -.06, .09, .2, .46, trim, .15, .7); for (const s of [-1, 1]) b.ball(s * .52, 1.44, 0, .3, main, 0, 1.05, .85, 1.05).box(s * .52, 1.34, 0, .62, .08, .54, trim); b.box(0, 1.06, .23, .34, .36, .07, metal, 0, 1.1).box(0, .62, -.3, .72, 1, .06, dk(trim, .25), 0, .82); }
      if (look === 'ranger') { b.cyl(0, 1.62, -.03, .32, .1, .48, 8, main).box(0, 1.5, 0, .72, .14, .52, main, 0, .7).box(0, .6, -.28, .7, .98, .07, main, 0, .72); for (let i = 0; i < 3; i++) b.at(.12 + i * .08, 1.2, -.36, 0, 0, -.35).box(0, 0, 0, .035, .72, .035, trim, .3); b.at().at(.05, 1, -.36, 0, 0, -.35).cyl(0, 0, 0, .13, .13, .5, 6, '#5a3a24').at(); }
      if (look === 'mage') { b.cyl(0, .16, 0, .52, .32, .82, 8, main).cyl(0, .14, 0, .54, .53, .1, 8, trim).cyl(0, 1.9, 0, .46, .4, .06, 10, main).cyl(0, 1.95, -.02, .3, .05, .62, 8, main).cyl(0, 1.95, 0, .32, .3, .09, 8, trim, .3).box(0, 1.36, .2, .34, .36, .12, lt(skin === '#8a5a3c' ? '#8a5a3c' : '#e8e4dc', .2), 0, .4); for (const s of [-1, 1]) b.ball(s * .46, 1.42, 0, .22, trim, .1, 1.1, .8, 1.1); }
      if (look === 'brute') { b.box(0, 1.34, 0, .98, .24, .5, main, 0, .9).box(0, 1.56, .15, .4, .3, .22, '#a8482a', 0, 1.1).box(0, 1.98, -.03, .5, .1, .5, metal).cyl(.3, 1.98, 0, .1, 0, .4, 5, '#e8dcc0', 0, .4).cyl(-.3, 1.98, 0, .1, 0, .4, 5, '#e8dcc0'); for (const s of [-1, 1]) { b.ball(s * .6, 1.44, 0, .32, metal, 0, 1, .9, 1); b.cyl(s * .6, 1.62, 0, .08, 0, .3, 5, trim); } b.box(0, 1.34, -.2, 1.06, .3, .34, '#6a4a34', 0, .8); }
      if (look === 'rogue') { b.box(0, 1.6, -.02, .52, .4, .5, d, 0, .82).box(0, 1.62, .2, .4, .14, .13, main).box(0, .98, .235, .1, .5, .03, trim).box(.1, 1.5, -.34, .13, .1, .42, trim).box(-.1, 1.42, -.42, .13, .1, .55, trim); for (const s of [-1, 1]) b.box(s * .44, 1.4, 0, .28, .2, .4, d, 0, .7); }
    }
    const w = look === 'robot' ? .3 : look === 'brute' ? .27 : .22; leg.box(0, -.42, 0, w, .46, w + .02, look === 'robot' ? '#3a3f4c' : d).box(0, -.8, .04, w + .06, .4, w + .16, look === 'robot' ? main : look === 'knight' ? metal : '#4a3426', 0, .82);
    for (const q of [arm, off]) q.box(0, -.34, 0, w - .02, .4, w - .02, look === 'brute' ? skin : d).box(0, -.7, 0, w + .06, .4, w + .06, look === 'robot' ? main : look === 'knight' ? metal : '#5a4030', 0, .9).ball(0, -.74, 0, .13, look === 'robot' ? '#3a3f4c' : skin);
    if (weapon) { const g = weapon === 'gun'; arm.at(0, -.76, .06, 0, g ? -1.45 : 1.25, 0); const ws = M(); WEAPON[weapon](ws, g ? '#5a6070' : '#dfe6f0', glow); const T = g ? xf(0, -.8, .06, 0, -1.57 + 1.57, 0) : xf(0, -.76, .08, 0, -1.25, 0); arm.at(); for (let i = 0; i < ws.v.length; i += 10) { arm.m = T; arm.put([ws.v[i], ws.v[i + 1], ws.v[i + 2]], [ws.v[i + 3], ws.v[i + 4], ws.v[i + 5]], [ws.v[i + 6], ws.v[i + 7], ws.v[i + 8]], 1 - ws.v[i + 9], 1); } arm.at(); if (weapon === 'blades') { for (let i = 0; i < ws.v.length; i += 10) { off.m = T; off.put([ws.v[i], ws.v[i + 1], ws.v[i + 2]], [ws.v[i + 3], ws.v[i + 4], ws.v[i + 5]], [ws.v[i + 6], ws.v[i + 7], ws.v[i + 8]], 1 - ws.v[i + 9], 1); } off.at(); } }
    if (look === 'knight' && weapon === 'sword') off.at(-.16, -.5, .02, -1.57).box(0, -.44, 0, .72, .92, .1, main, 0, 1.12).box(0, -.3, .07, .42, .6, .05, trim, .15, 1.1).at();
    return { body: b, leg, arm, off, lx: .2, hip: .84, sx: look === 'robot' ? .66 : look === 'brute' ? .62 : .52, sy: 1.42, two: weapon === 'hammer' || weapon === 'axe' || weapon === 'gun' || weapon === 'bow', gun: weapon === 'gun' || weapon === 'bow' || weapon === 'staff', h: 2.1 };
  }
  /* kind: grunt, fast, shooter, tank, boss */
  function foe(style, kind, c1, c2, eye) {
    const b = M(), leg = M(), arm = M(), off = M(), big = kind === 'tank' || kind === 'boss', slim = kind === 'fast'; let o = { lx: .2, hip: .8, sx: .5, sy: 1.34, h: 2 };
    const eyes = (y, z, w, s) => { for (const q of [-1, 1]) b.box(q * w, y, z, s || .09, (s || .09) * .7, .05, eye, 1); };
    if (style === 'bone') {
      b.box(0, .76, 0, .34, .12, .24, c1).cyl(0, .84, 0, .06, .06, .5, 5, c1); for (let i = 0; i < 3; i++) b.box(0, .98 + i * .14, .02, .5 + i * .05, .07, .32, c1); b.ball(0, 1.68, .03, .25, c1, 0, 1, 1, 1.05).box(0, 1.44, .1, .28, .12, .26, c1); eyes(1.68, .25, .1, .12);
      if (kind === 'shooter') b.cyl(0, 1.62, -.05, .34, .08, .5, 7, c2).cyl(0, .1, -.05, .42, .26, .9, 7, c2); else if (big) { b.box(0, 1.2, 0, .8, .4, .5, c2, 0, 1.2).box(0, 1.84, 0, .54, .16, .54, c2); for (const s of [-1, 1]) b.ball(s * .6, 1.42, 0, .3, c2).cyl(s * .6, 1.6, 0, .1, 0, .4, 5, c1).cyl(s * .22, 1.95, 0, .08, 0, .5, 5, c1); } else if (!slim) b.box(.4, 1.36, 0, .32, .16, .36, c2);
      for (const q of [leg, arm, off]) q.box(0, -.4, 0, .1, .4, .1, c1).box(0, -.78, 0, .12, .4, .12, c1); leg.box(0, -.8, .08, .16, .1, .32, c1);
    } else if (style === 'demon' || style === 'frost' || style === 'orc' || style === 'fish') {
      const w = slim ? .8 : big ? 1.15 : 1; b.box(0, .7, 0, .5 * w, .3, .38, c2).box(0, .94, 0, .74 * w, .56, .52, c1, 0, 1.2).box(0, 1.02, .24, .44 * w, .36, .1, lt(c1, .22), 0, 1.1).ball(0, 1.68, .12, .28, c1, 0, 1.05, .95, 1.1).box(0, 1.46, .3, .34, .15, .16, dk(c1, .25)); eyes(1.7, .38, .11, .11);
      for (const s of [-1, 1]) b.ball(s * .52 * w, 1.44, 0, .26 * w, c1);
      if (style === 'demon') for (const s of [-1, 1]) { b.at(s * .2, 1.84, .05, 0, -.3, -s * .6).cyl(0, 0, 0, .1, 0, big ? .75 : .45, 5, '#efe0c0').at(); if (big) b.at(s * .3, 1.2, -.3, s * .5, 0, -s * .5).box(s * .5, 0, 0, 1, .9, .05, c2, 0, .5).at(); }
      if (style === 'frost') for (let i = 0; i < 5; i++) b.at((i - 2) * .26, 1.4 + (2 - Math.abs(i - 2)) * .16, -.18, 0, -.35, -(i - 2) * .3).cyl(0, 0, 0, .13, 0, .7, 4, lt(eye, .3), .45).at();
      if (style === 'orc') { b.box(.1, 1.42, .4, .05, .16, .05, '#fff4d0').box(-.1, 1.42, .4, .05, .16, .05, '#fff4d0').box(0, 1.82, -.05, .1, .34, .4, c2, 0, .5); for (const s of [-1, 1]) b.box(s * .54, 1.52, 0, .42, .2, .5, '#7a7f8c', 0, .7).cyl(s * .54, 1.7, 0, .08, 0, .28, 5, '#d8dce4').box(s * .34, 1.66, .1, .22, .1, .06, c1); }
      if (style === 'fish') { b.box(0, 1.8, -.05, .06, .5, .6, c2, .2, .5).box(0, 1, -.36, .06, .7, .4, c2, .2, .6); for (const s of [-1, 1]) b.at(s * .3, 1.62, .05, 0, 0, -s * 1).box(0, 0, 0, .05, .4, .3, c2, .2, .4).at(); }
      const lw = big ? .34 : slim ? .2 : .27; leg.box(0, -.42, 0, lw, .46, lw, c2).box(0, -.8, .06, lw + .08, .4, lw + .2, dk(c1, .3), 0, .8); for (const q of [arm, off]) { q.box(0, -.4, 0, lw - .02, .46, lw - .02, c1).box(0, -.82, .02, lw + .08, .46, lw + .08, c1, 0, .8); q.at(0, -.86, .06, 0, 2.2, 0); WEAPON.claw(q, '#efe0c0'); q.at(); }
    } else if (style === 'robot') {
      const w = big ? 1.3 : slim ? .8 : 1; b.box(0, .7, 0, .5 * w, .22, .4, '#2c303c').box(0, .92, 0, .8 * w, .6, .56, c1, 0, .82).box(0, 1.1, .27, .4 * w, .13, .06, eye, 1).cyl(0, 1.5, 0, .14, .14, .1, 6, '#2c303c').box(0, 1.56, .03, .5, .3, .46, c2, 0, .8).box(0, 1.66, .25, .36, .09, .05, eye, 1).box(.2, 1.84, -.1, .04, .4, .04, '#d8dce4').ball(.2, 2.26, -.1, .06, eye, 1);
      for (const s of [-1, 1]) b.box(s * .56 * w, 1.22, 0, .34 * w, .36, .46, c2, 0, .8); leg.box(0, -.42, 0, .18, .46, .2, '#2c303c').box(0, -.8, .04, .3, .4, .44, c1, 0, .7); for (const q of [arm, off]) q.box(0, -.36, 0, .16, .4, .16, '#2c303c').box(0, -.8, .02, .3, .5, .3, c2).tube(0, -.58, .14, .08, .1, .3, 6, eye, .5); o.sx = .6 * w;
    } else if (style === 'beast' || style === 'bug') {
      const bug = style === 'bug'; b.ball(0, .72, -.12, .46, c1, 0, .85, .8, 1.5).ball(0, .86, .5, .34, c1, 0, .95, .9, 1.05).box(0, .66, .72, .32, .2, .34, dk(c1, .2), 0, .8); for (const s of [-1, 1]) { b.box(s * .13, .93, .78, .09, .07, .06, eye, 1); b.cyl(s * .11, .52, .92, .05, 0, -.2, 4, '#fff4d0'); if (!bug) b.cyl(s * .2, 1.08, .44, .1, 0, .26, 4, c2); }
      for (let i = 0; i < 5; i++) b.at(0, 1 - Math.abs(i - 1.5) * .06, .3 - i * .28, 0, .5, 0).cyl(0, 0, 0, .12, 0, big ? .55 : .32, 4, c2, bug ? .3 : 0).at(); if (bug) b.ball(0, .92, -.85, .5, c2, .25, 1, .95, 1.15); else b.at(0, .8, -.8, 0, -.5, 0).tube(0, 0, -.7, .03, .12, .7, 5, c2).at();
      leg.box(0, -.36, 0, .19, .4, .22, c1).box(0, -.68, .05, .16, .36, .2, dk(c1, .3)).box(0, -.7, .12, .22, .1, .28, c2); o = { quad: true, six: bug, lx: .36, hip: .68, h: 1.4 };
    } else { /* slime */
      b.ball(0, .52, 0, .62, c1, .25, 1.08, .86, 1.08, 10).ball(0, .5, 0, .35, c2, .6).ball(.24, .95, .1, .12, lt(c1, .5), .5); for (const s of [-1, 1]) b.ball(s * .2, .66, .52, .13, '#ffffff', .8).ball(s * .2, .66, .63, .06, '#101018'); if (big) for (let i = 0; i < 5; i++) b.at(Math.cos(i * 1.257) * .35, .95, Math.sin(i * 1.257) * .35).cyl(0, 0, 0, .1, .04, .35, 5, '#ffd34d', .3).at(); o = { slime: true, h: 1.2 };
    }
    return { body: b, leg, arm, off, ...o };
  }
  /* a: {x,y,z,yaw,walk,atk 0..1,hit,s,die 0..1} */
  function draw(R, m, a) {
    const s = a.s || 1, w = a.walk || 0, bob = m.slime ? 0 : Math.abs(Math.sin(w)) * .07, t = a.hit > 0 ? [1, 1, 1, Math.min(.8, a.hit * 5)] : a.tint || null, die = a.die || 0, sq = m.slime ? 1 + Math.sin(w * 1.4) * .13 : 1;
    const B = xf(a.x, (a.y || 0) + bob * s - die * .3 * s, a.z, a.yaw, die ? die * 1.4 : m.slime ? 0 : -.04 - (a.atk ? Math.sin(a.atk * Math.PI) * .16 : 0), Math.sin(w) * .04, s / Math.sqrt(sq), s * sq, s / Math.sqrt(sq)); R.draw(m.body, B, t); if (m.slime) return;
    const sw = Math.sin(w) * .75, put = (q, x, y, z, p, r) => R.draw(q, mul(B, xf(x, y, z, 0, p, r || 0)), t);
    if (m.quad) { const L = m.six ? [.5, 0, -.5] : [.36, -.5]; L.forEach((z, i) => { for (const e of [-1, 1]) put(m.leg, e * m.lx, m.hip, z, Math.sin(w + (i % 2 ? Math.PI : 0) + (e > 0 ? Math.PI : 0)) * .7, m.six ? -e * .5 : 0); }); return; }
    put(m.leg, m.lx, m.hip, 0, sw); put(m.leg, -m.lx, m.hip, 0, -sw);
    const k = a.atk || 0, up = k > 0 ? (k > .55 ? 2.6 * (1 - k) / .45 : 2.6 - (.55 - k) / .55 * 2.9 + .3) : 0; if (m.gun) { put(m.arm, -m.sx, m.sy, 0, 1.3 - (k > .5 ? .25 : 0)); put(m.off, m.sx, m.sy, 0, m.two ? 1.25 : -sw * .5 + .2, m.two ? -.55 : 0); } else { put(m.arm, -m.sx, m.sy, 0, k > 0 ? up : sw * .6 + .25, k > 0 ? .2 : 0); put(m.off, m.sx, m.sy, 0, k > 0 && m.two ? up : -sw * .6 + .1, m.two && k > 0 ? -.4 : 0); }
  }
  /* scenery piece of a theme, about 2 units wide */
  const PROP = {
    pillar: (m, x, z, p) => m.box(x, 0, z, 1.3, .3, 1.3, p.wall).cyl(x, .3, z, .46, .4, 2.6, 8, p.top).box(x, 2.8, z, 1.2, .3, 1.2, p.wall),
    tree: (m, x, z, p, r) => { const h = 1.3 + r() * .7; m.cyl(x, 0, z, .3, .17, h, 6, '#6a4a30'); for (let i = 0; i < 3; i++) m.cyl(x + (r() - .5) * .2, h - .3 + i * .8, z + (r() - .5) * .2, 1.25 - i * .3, .12, 1.2, 7, mixc(hex(p.leaf), hex(p.top), i * .18 + r() * .1), 0, r() * 3); },
    crystal: (m, x, z, p, r) => { for (let i = 0; i < 4; i++) m.at(x + (r() - .5) * .8, 0, z + (r() - .5) * .8, r() * 6, (r() - .5) * .7, (r() - .5) * .7).cyl(0, 0, 0, .26, .3, 1 + r() * 1.3, 5, p.glow, .35).at(); },
    rock: (m, x, z, p, r) => m.rock(x, .5, z, .95, p.wall, r() * 999 + 3 | 0).rock(x + .5, .3, z + .4, .5, p.top, r() * 999 + 5 | 0),
    machine: (m, x, z, p) => m.box(x, 0, z, 1.5, 1.4, 1.5, p.wall, 0, .9).box(x, 1.4, z, 1, .5, 1, p.top).box(x, .5, z + .74, .8, .4, .08, p.glow, .9).cyl(x + .4, 1.9, z, .1, .1, .8, 6, p.top),
    statue: (m, x, z, p) => m.box(x, 0, z, 1.4, .6, 1.4, p.wall, 0, .85).box(x, .6, z, .7, 1.2, .5, p.top, 0, 1.2).ball(x, 2.1, z, .3, p.top).box(x, 1.1, z + .3, .1, 1.3, .1, p.glow, .6),
    mushroom: (m, x, z, p, r) => { const h = 1 + r(); m.cyl(x, 0, z, .3, .2, h, 7, '#e8dcc8').cyl(x, h - .1, z, .95, .25, .55, 9, p.leaf).cyl(x, h - .16, z, .9, .95, .08, 9, p.glow, .6); }
  };
  window.CORE.cast = { hero, foe, draw, PROP, WEAPON };
})();
