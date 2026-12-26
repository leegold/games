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
$('music').onclick = () => { const on = GG.music.toggle(); $('music').setAttribute('aria-pressed', on); };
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

/* ---------- the name, in our own pixel letters ---------- */
const L = {
  G: '.#####. ##...## ##..... ##..... ##..### ##...## ##...## ##...## .#####.', d: '....## ....## ....## .##### ##..## ##..## ##..## ##..## .#####', l: '## ## ## ## ## ## ## ## ##',
  o: '.####. ##..## ##..## ##..## ##..## .####.', e: '.####. ##..## ###### ##.... ##..## .####.', n: '#####. ##..## ##..## ##..## ##..## ##..##',
  a: '.####. ....## .##### ##..## ##..## .#####', m: '#########. ##..##..## ##..##..## ##..##..## ##..##..## ##..##..##', s: '.##### ##.... .####. ....## ....## #####.',
};
const cv = $('mark'), W = 39, H = 21, dots = [], cx = cv.getContext('2d'); cv.width = W; cv.height = H;
['Golden', 'Games'].forEach((w, row) => { let x = 0; for (const ch of w) { const r = L[ch].split(' '); r.forEach((l, j) => [...l].forEach((c, i) => { if (c === '#') dots.push([x + i, row * 11 + 9 - r.length + j, row]); })); x += r[0].length + 1; } });
const has = new Set(dots.map(([x, y]) => x + ',' + y)), RAMP = ['#fff3c0', '#ffe594', '#ffd873', '#ffca5c', '#fbb94d', '#f5a948', '#ee9a4a', '#e88f50', '#e2854f'];
GG.mark = t => {
  cx.clearRect(0, 0, W, H);
  for (const [x, y, row] of dots) {
    const k = y - row * 11, h = Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1;
    // low sun from the left lights left edges; now and then a dot glints
    let c = RAMP[Math.max(0, Math.min(8, k))]; if (!has.has((x - 1) + ',' + y)) c = RAMP[Math.max(0, k - 3)];
    if (h > .9 && Math.sin(t * (.7 + h) + h * 400) > .93) c = '#ffffff';
    cx.fillStyle = c; cx.fillRect(x, y, 1, 1);
  }
};
const size = () => { const s = innerHeight < 480 ? 3 : innerWidth < 760 ? 4 : innerWidth < 1100 ? 5 : 6; cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; };
addEventListener('resize', size); size(); GG.mark(0); GG.show(0);
setInterval(() => { if (!document.hidden && !GG.still.matches && scrollY < 200) GG.mark(performance.now() / 1000); }, 120);
})();
