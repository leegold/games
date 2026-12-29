/* Tumbledown Gang: all sound is made live. The tune is original: a plucked gallop in D with a whistled lead.
   Bosses play the same tune in the minor, and each land is a little faster. */
(function () {
'use strict';
const TG = window.TG, A = TG.audio = { on: true, boss: false, land: 0, play: null }; let ac, out, mus, fx, hall, noise, step = 0, next = 0; const last = {}, plucks = {}, hz = m => 440 * 2 ** ((m - 69) / 12);
A.start = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  ac = new K(); out = ac.createGain(); out.gain.value = A.on ? .8 : 0; out.connect(ac.createDynamicsCompressor()).connect(ac.destination); mus = ac.createGain(); mus.gain.value = .5; mus.connect(out); fx = ac.createGain(); fx.gain.value = .6; fx.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 4; } hall = ac.createConvolver(); hall.buffer = ir; const hg = ac.createGain(); hg.gain.value = .35; hall.connect(hg).connect(out);
  next = ac.currentTime + .1; setInterval(plan, 60);
};
A.set = v => { A.on = v; if (ac) out.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .04); };
A.duck = v => { if (ac) mus.gain.setTargetAtTime(v ? .16 : .5, ac.currentTime, .15); };
/* A plucked string: a burst of noise going round a short delay, getting duller each time. */
function string(m, bright) { const key = m + ':' + bright; if (plucks[key]) return plucks[key]; const n = Math.round(ac.sampleRate / hz(m)), len = ac.sampleRate * 1.4 | 0, b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0); let p = 0; for (let i = 0; i < n; i++) { p += ((Math.random() * 2 - 1) - p) * bright; x[i] = p; } for (let i = n; i < len; i++) x[i] = (x[i - n] + x[i - n + 1 > 0 ? i - n + 1 : 0]) * .4975; return plucks[key] = b; }
const pluck = (t, m, vol, bright = .7, bus = mus, wet) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = string(m, bright); g.gain.value = vol; s.connect(g).connect(bus); if (wet) g.connect(hall); s.start(t); };
const tone = (type, f, t, len, vol, o = {}) => { const x = ac.createOscillator(), g = ac.createGain(); x.type = type; x.frequency.setValueAtTime(f, t); if (o.to) x.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.att || .004)); if (o.hold) g.gain.setValueAtTime(vol, t + len * .7); g.gain.exponentialRampToValueAtTime(.0001, t + len); let n = x; if (o.lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; n.connect(q); n = q; } if (o.vib) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .012, t + .22); v.connect(vg).connect(x.frequency); v.start(t); v.stop(t + len + .05); } n.connect(g); g.connect(o.bus || mus); if (o.wet) g.connect(hall); x.start(t); x.stop(t + len + .05); };
const hiss = (t, len, vol, f, type = 'bandpass', bus = mus, to, wet) => { const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q).connect(g).connect(bus); if (wet) g.connect(hall); s.start(t, Math.random()); s.stop(t + len + .02); };

const BARS = [ // chord root, chord notes, then eight half-beats of tune (0 rests)
  [38, [62, 66, 69], [69, 0, 74, 0, 78, 0, 76, 74]], [36, [60, 64, 67], [76, 0, 0, 72, 0, 0, 67, 0]], [43, [59, 62, 67], [71, 0, 74, 0, 79, 0, 78, 76]], [38, [62, 66, 69], [74, 0, 0, 0, 69, 0, 0, 0]],
  [38, [62, 66, 69], [69, 0, 74, 0, 78, 0, 81, 78]], [36, [60, 64, 67], [79, 0, 0, 76, 0, 0, 72, 0]], [43, [59, 62, 67], [71, 72, 74, 0, 76, 0, 74, 71]], [38, [62, 66, 69], [74, 0, 0, 0, 0, 0, 0, 0]],
  [47, [59, 62, 66], [78, 0, 78, 76, 74, 0, 71, 0]], [43, [59, 62, 67], [79, 0, 78, 0, 74, 0, 0, 0]], [40, [59, 64, 67], [76, 0, 76, 74, 71, 0, 67, 0]], [45, [61, 64, 69], [73, 0, 76, 0, 69, 0, 0, 0]],
  [47, [59, 62, 66], [78, 0, 78, 79, 81, 0, 78, 0]], [43, [59, 62, 67], [79, 0, 78, 76, 74, 0, 71, 0]], [36, [60, 64, 67], [72, 0, 76, 0, 79, 0, 76, 0]], [45, [61, 64, 69], [76, 0, 73, 0, 69, 0, 71, 73]]];
const sad = m => { const p = m % 12; return p === 6 || p === 11 || p === 4 && A.boss ? m - (p === 4 ? 0 : 1) : m; };
function plan() {
  if (!A.on || document.hidden || ac.state !== 'running') { next = Math.max(next, ac.currentTime + .1); return; }
  while (next < ac.currentTime + .22) { const s = 60 / (A.boss ? 150 : 122 + A.land * 9) / 2, i = step % 8, bar = step >> 3, round = bar / 16 | 0, [r, ch, tune] = BARS[bar % 16], f = A.boss ? sad : m => m, t = next;
    if (i % 4 === 0) pluck(t, f(i ? r + 7 > 48 ? r - 5 : r + 7 : r), .85, .3); if (i % 4 === 2) ch.forEach((n, k) => pluck(t + k * .012, f(n), .2, .6));
    if (i === 3 || i === 7) pluck(t, f(ch[(bar + i) % 3]) + 12, .13, .8); // gallop
    if (i % 2 === 0) hiss(t, .05, .1, 5200, 'highpass'); if (i % 4 === 3) { hiss(t, .03, .09, 5200, 'highpass'); hiss(t + s / 2, .03, .06, 5200, 'highpass'); } if (i % 4 === 2) hiss(t, .1, .2, 1900); if (i % 4 === 0) tone('sine', 110, t, .16, .42, { to: 42 });
    const n = tune[i]; if (n) { let len = 1; while (i + len < 8 && !tune[i + len]) len++; const d = Math.min(len, 5) * s * .95; if (round % 2 === 0 || bar % 16 > 7) { tone('sine', hz(f(n) + 12), t, d, .12, { att: .03, hold: 1, vib: 1, wet: 1 }); hiss(t, d * .6, .012, hz(f(n) + 12)); } if (round % 2 || A.boss) { pluck(t, f(n), .36, .9, mus, 1); pluck(t + .02, f(n) - 12, .2, .9); } }
    step++; next += s; }
}
const F = o => ({ bus: fx, ...o }), bang = (t, low, len, vol) => { hiss(t, .025, vol, 4200, 'highpass', fx); hiss(t, len, vol, low * 9, 'lowpass', fx, 120, 1); tone('sine', low * 1.6, t, len * .8, vol * .9, F({ to: 34 })); };
const SFX = {
  tap: t => tone('triangle', 520, t, .06, .15, F({ to: 700 })), move: t => hiss(t, .025, .1, 1500, 'bandpass', fx), turn: t => { hiss(t, .03, .14, 2600, 'bandpass', fx); tone('triangle', 300, t, .05, .1, F({ to: 420 })); }, lock: t => { tone('sine', 150, t, .1, .35, F({ to: 70 })); hiss(t, .06, .16, 700, 'bandpass', fx); }, slam: t => { tone('sine', 120, t, .22, .7, F({ to: 38 })); hiss(t, .16, .35, 900, 'lowpass', fx, 120); },
  rifle: t => bang(t, 90, .5, .55), cannon: t => { bang(t, 50, .9, .9); hiss(t, 1, .4, 900, 'lowpass', fx, 50, 1); }, shotgun: t => { bang(t, 75, .45, .7); hiss(t + .22, .03, .16, 2200, 'bandpass', fx); hiss(t + .3, .03, .16, 1500, 'bandpass', fx); }, sixgun: t => bang(t, 120, .3, .5), twin: t => { bang(t, 140, .22, .38); bang(t + .06, 150, .22, .38); },
  dry: t => { tone('square', 1800, t, .02, .08, F()); tone('square', 1200, t + .05, .02, .06, F()); }, shells: (t, n = 1) => { for (let i = 0; i < Math.min(n, 4); i++) { tone('sine', 2300 + i * 160, t + i * .06, .16, .06, F()); hiss(t + i * .06, .02, .07, 5200, 'bandpass', fx); } },
  rows: (t, n = 1) => { [0, 4, 7, 12, 16].slice(0, n + 1).forEach((k, i) => pluck(t + i * .06, 62 + k, .8, .9, fx, 1)); hiss(t, .5, .25, 700, 'bandpass', fx, 3200); }, squeak: t => tone('sine', 900, t, .16, .16, F({ to: 1700 })), squash: t => { tone('sine', 700, t, .12, .2, F({ to: 180 })); hiss(t, .1, .25, 500, 'lowpass', fx); }, squawk: t => { tone('sawtooth', 900, t, .14, .07, F({ to: 420, lp: 2400 })); tone('sawtooth', 1000, t + .14, .2, .07, F({ to: 300, lp: 2400 })); },
  dig: t => [0, .08, .16].forEach(d => hiss(t + d, .06, .22, 900, 'bandpass', fx)), rock: t => { tone('sine', 95, t, .2, .5, F({ to: 45 })); hiss(t, .14, .3, 600, 'lowpass', fx); }, boom: t => { tone('sine', 85, t, .9, .9, F({ to: 25 })); hiss(t, 1, .7, 1600, 'lowpass', fx, 60, 1); }, mark: t => tone('triangle', 1500, t, .9, .06, F({ to: 500 })), hurt: t => { tone('square', 260, t, .14, .1, F({ to: 130, lp: 900 })); hiss(t, .12, .2, 2400, 'bandpass', fx); },
  swap: t => { hiss(t, .09, .16, 1800, 'bandpass', fx, 3400); }, win: t => [62, 66, 69, 74, 78, 81].forEach((n, i) => pluck(t + i * .09, n, .9, .9, fx, 1)), lose: t => [69, 66, 62, 60, 57, 50].forEach((n, i) => pluck(t + i * .2, n, .9, .5, fx, 1)) };
const gap = { move: .03, squeak: .1, dig: .2 };
A.play = (n, a) => { if (!ac || !A.on || ac.state !== 'running' || !SFX[n]) return; const t = ac.currentTime + .004; if (last[n] > t - (gap[n] || .015)) return; last[n] = t; SFX[n](t, a); };
A.state = () => ac && ac.state;
})();
