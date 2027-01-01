/* searches all 50,000 names: every kind has 200 first words, each with five of its ten second words */
(() => {
  const ks = Object.keys(IP.N), $ = (x) => document.getElementById(x), slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-'); let all;
  const load = () => all || (all = ks.flatMap((k, q) => IP.C.flatMap((c, i) => [0, 1, 2, 3, 4].map((j) => { const n = c[0] + ' ' + IP.N[k][1][(i + 2 * j + q) % 10]; return { n, s: (n + ' ' + IP.N[k][0]).toLowerCase(), u: k + '/#' + slug(n) }; }))));
  let wait; $('q').oninput = () => { clearTimeout(wait); wait = setTimeout(() => { const w = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), f = w.length ? load().filter((g) => w.every((x) => g.s.includes(x))) : []; $('hits').replaceChildren(...f.slice(0, 60).map((g) => { const a = document.createElement('a'); a.href = g.u; a.textContent = g.n; return a; })); $('hits').hidden = !f.length; $('count').hidden = !w.length; $('count').textContent = f.length ? f.length.toLocaleString('en') + (f.length === 1 ? ' game' : ' games') + (f.length > 60 ? ', showing the first 60' : '') : 'No game found. Try another word.'; }, 150); };
  $('any').onclick = () => { const a = load(); location.href = a[Math.floor(Math.random() * a.length)].u; };
})();
