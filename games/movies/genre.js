/* one page per genre: no # shows ten films, #film shows its 50 scenes, #film/scene plays */
(() => {
  const g0 = window.GENRE * 10, $ = (x) => document.getElementById(x), el = MV.el, [film, sc] = location.hash.slice(1).split('/'); addEventListener('hashchange', () => location.reload());
  let f = -1; for (let i = g0; i < g0 + 10; i++) if (MV.F[i][0] === film) f = i; const m = MV.F[f], D = (p) => { const i = ((f - g0) * 50 + p) * 2; return [window.LIST[i], window.LIST[i + 1]]; };
  const flat = new Set(MV.flat);
  if (m && sc) { let p = -1; for (let i = 0; i < 50; i++) if (MV.scene(f, i).id === m[0] + '/' + sc) p = i; if (p >= 0) {
    const x = MV.scene(f, p), { t, o } = MV.way(D(p)[0]), v = MV.level(p), last = p === 49, nf = g0 + (f - g0 + 1) % 10; document.documentElement.className = 'game-on'; document.title = x.n + ', ' + m[1] + ', free preview by Ringov Inc'; $('back').href = '#' + m[0]; $('back').textContent = '← ' + m[1];
    const go = () => ARCADE.start({ id: x.id, n: x.n, film: m[1], m: m[0], d: 'Scene ' + (p + 1) + ' of 50. ' + MV.LV[v] + '. ' + m[4], k: x.s[0], t, v, o, h: m[3][0], g: m[3][1], b: m[3][2], w: m[2], l: flat.has(x.s[0]) ? 0 : m[5], p: D(p)[1], x: last ? MV.scene(nf, 0).id : MV.scene(f, p + 1).id, last });
    const load = (n, cb) => { const s = el('script'); s.src = '../' + n + '.js?1'; s.async = false; s.onload = cb; s.onerror = () => { $('game').textContent = 'The game did not load. Please check your connection and reload the page.'; }; document.body.append(s); }; load('core'); load(x.s[3], go); return; } }
  const won = (id) => { try { return localStorage.getItem('ipw-' + id); } catch (e) { return null; } };
  if (!m) { for (let i = g0; i < g0 + 10; i++) { const a = MV.poster(i, ''); let n = 0; for (let p = 0; p < 50; p++) if (won(MV.scene(i, p).id)) n++; a.append(el('span', '50 scenes' + (MV.F[i][5] ? '. ' + MV.LOOK[MV.F[i][5]] : '') + (n ? '. ' + n + ' done' : ''))); $('gs').append(a); } $('gs').classList.add('films'); $('any').onclick = () => { location.hash = MV.scene(g0 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 50)).id; }; return; }
  document.title = m[1] + ', 50 free scenes by Ringov Inc'; $('h').textContent = m[1]; $('p').textContent = m[4] + ' The film has 50 scenes. Each one is a different game, and they get harder towards the end.'; $('all').hidden = false;
  for (let p = 0; p < 50; p++) { const x = MV.scene(f, p), { t, o } = MV.way(D(p)[0]), a = el('a', '', 'g'), w = won(x.id); a.href = '#' + x.id; a.append(MV.art(m[2], m[5], m[3]), el('span', 'Scene ' + (p + 1), 'no'), el('b', x.n), el('span', MV.LV[MV.level(p)] + '. ' + x.s[4]), el('span', MV.short(o) + '.')); if (w) a.classList.add('won'); if (w === '2' && D(p)[1]) a.classList.add('star'); $('gs').append(a); }
  $('any').onclick = () => { location.hash = MV.scene(f, Math.floor(Math.random() * 50)).id; };
})();
