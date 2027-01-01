/* one page, 100 games: #name opens a game, no # shows the list */
(() => {
  const L = window.GAMES, i = L.findIndex((g) => '#' + g[0] === location.hash), here = location.hash;
  addEventListener('hashchange', () => { if (!/^#level-/.test(location.hash)) location.reload(); });
  if (i >= 0) { const [id, n, t, v, m, h, g, b, w, p] = L[i]; document.documentElement.className = 'game-on'; document.title = n + ', free preview by Ringov Inc';
    ARCADE.start({ id, n, d: ['Easy', 'Medium', 'Hard', 'Expert'][v] + '. Game ' + (i + 1) + ' of 100.', k: window.KIND, t, v, m, h, g, b, w, p, x: L[(i + 1) % 100][0] }); return; }
  const gs = [...document.querySelectorAll('.g')], q = document.getElementById('q'), rows = [...document.querySelectorAll('.row')];
  for (const a of gs) { let w; try { w = localStorage.getItem('ipw-' + a.hash.slice(1)); } catch (e) {} if (w) a.classList.add('won'); if (w === '2' && /^(Star|Sprint)/.test(a.querySelector('span').textContent)) a.classList.add('star'); }
  q.oninput = () => { const w = q.value.toLowerCase().trim().split(/\s+/); let n = 0; for (const a of gs) { const s = a.textContent.toLowerCase(); a.hidden = !w.every((x) => s.includes(x)); if (!a.hidden) n++; } for (const r of rows) r.hidden = !r.querySelector('.g:not([hidden])'); document.getElementById('none').hidden = n > 0; };
  document.getElementById('any').onclick = () => { location.hash = L[Math.floor(Math.random() * 100)][0]; };
})();
