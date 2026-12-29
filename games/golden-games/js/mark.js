/* Golden Games: the name in our own pixel letters, for every page with a #mark canvas, and links that also work in the preview. */
(function () {
'use strict';
const GG = window.GG, $ = id => document.getElementById(id);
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
const size = () => { const s = innerHeight < 480 || innerWidth < 380 ? 3 : innerWidth < 760 ? 4 : innerWidth < 1100 ? 5 : innerWidth < 1500 || innerHeight < 800 ? 6 : innerWidth < 2300 || innerHeight < 1100 ? 8 : 10; cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; };
addEventListener('resize', size); size(); GG.mark(0);
setInterval(() => { if (!document.hidden && !GG.still.matches && scrollY < 200) GG.mark(performance.now() / 1000); }, 120);

/* The site's own pages have short addresses such as /guide/. A claude.ai preview needs the file's name instead. */
if (!/(^|\.)(leegold\.com|localhost)$/.test(location.hostname)) for (const a of document.querySelectorAll('a[data-file]')) a.setAttribute('href', a.dataset.file);
})();
