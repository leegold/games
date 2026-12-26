/* Golden Games: the guide page. It works without the 3D world, which only adds the view. */
(function () {
'use strict';
const $ = id => document.getElementById(id), buttons = [...document.querySelectorAll('#stages button')];
const GG = window.GG = { GAMES: [{ id: 'say' }, { id: 'play' }, { id: 'change' }, { id: 'launch' }], MIST: 0, at: 0, still: matchMedia('(prefers-reduced-motion: reduce)') };

/* ---------- the four stages, one island each ---------- */
const CAPS = [
  'Start with an idea in plain words. A sentence is plenty.',
  'A private link comes back. Try the game on your own phone.',
  'Say what bugs you, and what would make you laugh. Go again.',
  'Happy with it? Put it on the web for everyone.',
];
GG.show = i => {
  GG.at = (i % 4 + 4) % 4; $('cap').textContent = CAPS[GG.at];
  buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === GG.at));
  if (GG.turnTo) GG.turnTo(GG.at);
};
buttons.forEach((b, i) => { b.onclick = () => GG.show(i); });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target === $('domain')) return;
  if (e.key === 'ArrowLeft') GG.show(GG.at - 1); else if (e.key === 'ArrowRight') GG.show(GG.at + 1);
  else if (e.key.toLowerCase() === 'm' && !e.repeat) $('music').click();
});
GG.show(0);

/* ---------- your domain fills in the text to copy, and is remembered on this device ---------- */
const KEY = 'golden-games.guide-domain', box = $('domain');
const clean = v => v.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/^(www|games)\./, '');
const fill = () => { const d = clean(box.value) || 'example.com'; document.querySelectorAll('.dom').forEach(e => { e.textContent = d; }); };
box.addEventListener('input', () => { fill(); try { localStorage.setItem(KEY, box.value); } catch (e) {} });
try { box.value = localStorage.getItem(KEY) || ''; } catch (e) {}
fill();

/* ---------- copy buttons ---------- */
document.querySelectorAll('.copy button').forEach(b => {
  const what = b.previousElementSibling.textContent; b.setAttribute('aria-label', 'Copy: ' + what);
  b.addEventListener('click', async () => {
    const pre = b.closest('.copy').querySelector('pre');
    try { await navigator.clipboard.writeText(pre.textContent); b.textContent = 'Copied'; }
    catch (e) { const r = document.createRange(), s = getSelection(); r.selectNodeContents(pre); s.removeAllRanges(); s.addRange(r); b.textContent = 'Selected'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1800);
  });
});
})();
