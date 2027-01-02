/* searches 200 films and their 10,000 scenes */
(() => {
  const $ = (x) => document.getElementById(x), el = MV.el; let all, wait; const gen = (f) => MV.G[Math.floor(f / 10)];
  const load = () => all || (all = MV.F.flatMap((m, f) => Array.from({ length: 50 }, (_, p) => { const x = MV.scene(f, p); return { n: m[1] + ': ' + x.n, s: (m[1] + ' ' + x.n + ' ' + x.s[4] + ' ' + gen(f)[1] + ' ' + MV.LV[MV.level(p)]).toLowerCase(), u: gen(f)[0] + '/#' + x.id }; })));
  $('q').oninput = () => { clearTimeout(wait); wait = setTimeout(() => { const w = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), ok = (s) => w.every((x) => s.includes(x)), fs = w.length ? MV.F.map((m, f) => f).filter((f) => ok((MV.F[f][1] + ' ' + MV.F[f][4] + ' ' + gen(f)[1]).toLowerCase())) : [], g = w.length ? load().filter((x) => ok(x.s)) : [];
    $('posters').replaceChildren(...fs.slice(0, 20).map((f) => MV.poster(f, gen(f)[0] + '/'))); $('posters').hidden = !fs.length; $('hits').replaceChildren(...g.slice(0, 40).map((x) => { const a = el('a', x.n); a.href = x.u; return a; })); $('hits').hidden = !g.length; $('count').hidden = !w.length;
    $('count').textContent = fs.length || g.length ? fs.length + (fs.length === 1 ? ' film' : ' films') + ' and ' + g.length.toLocaleString('en') + (g.length === 1 ? ' scene' : ' scenes') + (fs.length > 20 || g.length > 40 ? ', showing the first ones' : '') : 'Nothing found. Try another word.'; }, 150); };
  $('any').onclick = () => { const a = load(); location.href = a[Math.floor(Math.random() * a.length)].u; };
})();
