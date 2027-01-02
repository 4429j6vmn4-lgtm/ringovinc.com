/* shared by all pages: turns the short lists into films and scenes */
(() => {
  const slug = (t) => t.toLowerCase().replace(/'/g, '').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), SP = [.85, 1, 1.2, 1.35], HE = [1, 3, 5];
  MV.slug = slug; MV.LV = ['Easy', 'Medium', 'Hard', 'Expert']; MV.level = (p) => p < 13 ? 0 : p < 25 ? 1 : p < 38 ? 2 : 3; MV.LOOK = ['', 'Black and white', 'Old film', 'Faded colours'];
  MV.scene = (f, p) => { const s = MV.S[(p * 7 + f * 13) % 50]; return { s, n: s[f % 2 + 1], id: MV.F[f][0] + '/' + slug(s[f % 2 + 1]) }; };
  MV.way = (c) => { const t = c % 5; c = Math.floor(c / 5); const v = c % 5; c = Math.floor(c / 5); const n = c % 3 + 1; c = Math.floor(c / 3); const sp = SP[c % 4]; c = Math.floor(c / 4); const h = HE[c % 3]; return { t, o: [v, n, sp, h, Math.floor(c / 3)] }; };
  MV.short = (o) => { const [v, n, sp, h, k] = o, a = []; if (v) a.push(['', 'Lamp', 'Flickering light', 'Mist', 'Swaying'][v]); if (n > 1) a.push(n + ' rounds'); if (sp !== 1) a.push(sp < 1 ? 'Slow' : sp > 1.3 ? 'Very fast' : 'Fast'); if (h !== 3) a.push(h === 1 ? 'One heart' : 'Five hearts'); if (k) a.push(['', 'Easy clock', 'Star clock', 'Sprint'][k]); return a.join(', ') || 'Classic'; };
  MV.el = (t, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; return e; };
  MV.art = (w, l, e) => { const i = MV.el('i'), c = MV.W[w]; i.style.background = 'linear-gradient(' + c[0] + ',' + c[1] + ')'; i.style.filter = ['', 'grayscale(1)', 'sepia(.6)', 'saturate(.55)'][l]; i.setAttribute('aria-hidden', 'true'); i.append(MV.el('small', e[1]), e[0], MV.el('small', e[2])); return i; };
  // a poster for one film
  MV.poster = (f, base) => { const m = MV.F[f], a = MV.el('a', '', 'g poster'); a.href = base + '#' + m[0]; a.append(MV.art(m[2], m[5], m[3]), MV.el('b', m[1]), MV.el('span', m[4])); return a; };
})();
