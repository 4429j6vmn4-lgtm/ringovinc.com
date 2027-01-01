/* iPhone and iPad: sound starts with the first touch and comes back after a call; no pinch or double-tap zoom. */
(function () {
  const A = window.AudioContext || window.webkitAudioContext, all = [];
  if (A) { const B = function (o) { const c = o ? new A(o) : new A(); all.push(c); return c; }; B.prototype = A.prototype; window.AudioContext = window.webkitAudioContext = B; }
  const wake = () => { for (const c of all) if (c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); };
  for (const t of ['touchend', 'click', 'keydown']) document.addEventListener(t, wake, { capture: true, passive: true });
  for (const t of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault());
  let last = 0; document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - last < 320 && e.target.closest && e.target.closest('#game') && !e.target.closest('button,a')) e.preventDefault(); last = n; }, { passive: false });
})();
