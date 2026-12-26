/* Golden Games: the page itself. It works without the 3D world, which only adds the view. */
(function () {
'use strict';
const GG = window.GG, $ = id => document.getElementById(id), N = GG.GAMES.length + GG.MIST;
GG.at = 0; GG.still = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- choosing an island ---------- */
GG.show = i => {
  GG.at = (i % N + N) % N; const g = GG.GAMES[GG.at], play = $('play');
  $('info').innerHTML = g
    ? `<h2>${esc(g.name)}</h2><p>${esc(g.line)}</p><dl>${g.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
    : '<h2>Still in the mist</h2><p>This island has no name yet. When its game is ready, the mist clears and the news board will say so.</p>';
  play.textContent = g ? 'Play ' + g.name : 'Back to ' + GG.GAMES[0].name; play.href = g ? g.url : '#sky';
  if (GG.turnTo) GG.turnTo(GG.at);
};
$('play').onclick = e => { if (!GG.GAMES[GG.at]) { e.preventDefault(); GG.show(0); } };
$('prev').onclick = () => GG.show(GG.at - 1); $('next').onclick = () => GG.show(GG.at + 1);
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowLeft') GG.show(GG.at - 1); else if (e.key === 'ArrowRight') GG.show(GG.at + 1);
  else if (e.key.toLowerCase() === 'm' && !e.repeat) $('music').click();
  else if (e.key === 'Enter' && (document.activeElement === document.body || !document.activeElement)) $('play').click();
});

/* ---------- the news board ---------- */
const KEY = 'golden-games.last-news'; let seen = null; try { seen = localStorage.getItem(KEY); } catch (e) {}
const isNew = n => seen && n.date > seen, fresh = GG.NEWS.filter(isNew).length;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }); };
$('board').innerHTML = GG.NEWS.slice(0, 6).map((n, i) => `<li><div class="d"><time datetime="${n.date}">${day(n.date)}</time>${isNew(n) ? '<b>New since your last visit</b>' : i ? '' : '<b>Latest</b>'}</div><h3>${esc(n.game)}</h3><p>${esc(n.line)}</p></li>`).join('');
if (fresh) { $('fresh').hidden = false; $('fresh').textContent = fresh + ' new'; }
// The news counts as read once the board has been on screen.
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { try { localStorage.setItem(KEY, GG.NEWS[0].date); } catch (e) {} o.disconnect(); } }, { threshold: .4 }).observe($('board'));
GG.show(0);
})();
