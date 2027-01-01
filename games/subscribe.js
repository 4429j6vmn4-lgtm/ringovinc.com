/* Subscribe line for the game pages: start screen, end of level 1 and the game lists. Never shown during play or on pause. */
(() => {
  const URL = 'https://www.youtube.com/@DinoRingovAI?sub_confirmation=1';
  const css = document.createElement('style');
  css.textContent = '.subl{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:.5rem .8rem;margin-top:1.1rem;font:500 14px/1.3 Inter,system-ui,sans-serif;color:rgba(243,240,234,.85)}'
    + '.subl a{display:inline-flex;align-items:center;gap:.5rem;min-height:44px;padding:0 1.1rem;border-radius:999px;background:#d90016;color:#fff;font-weight:700;text-decoration:none;white-space:nowrap}'
    + '.subl a:hover{background:#b80012}.subl a:focus-visible{outline:2px solid #fff;outline-offset:3px}'
    + '.subl a::before{content:"";border:solid transparent;border-width:5px 0 5px 9px;border-left-color:#fff}'
    + '.hero .subl{justify-content:flex-start;margin-top:1.5rem}'
    + '@media (max-height:430px){.screen .subl{margin-top:.3rem;font-size:12px}.screen .subl a{min-height:30px;padding:0 .9rem}}';
  document.head.appendChild(css);
  const line = (text) => {
    const d = document.createElement('div'); d.className = 'subl';
    const s = document.createElement('span'); s.textContent = text;
    const a = document.createElement('a'); a.href = URL; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Subscribe on YouTube';
    for (const e of ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown']) a.addEventListener(e, (x) => x.stopPropagation(), { passive: true });
    d.append(s, a); return d;
  };
  const hero = document.querySelector('main .hero, .hero');
  if (hero) hero.appendChild(line(hero.dataset.sub || 'The maker of these games also makes music.'));
  const scr = document.querySelector('#game .screen');
  if (!scr) return;
  const put = () => {
    const p = scr.querySelector('.panel'); if (!p || p.querySelector('.subl')) return;
    const k = (p.querySelector('.kicker') || {}).textContent || '';
    if (p.dataset.sub) p.appendChild(line(p.dataset.sub));
    else if (p.dataset.sub === '') return;
    else if (p.querySelector('h1')) p.appendChild(line('Games and music by Dino Ringov'));
    else if (/preview complete|demo complete/i.test(k)) p.appendChild(line('Liked it? Subscribing is free.'));
  };
  put(); new MutationObserver(put).observe(scr, { childList: true, subtree: true });
})();
