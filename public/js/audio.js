/* Ninth Salvo: all sound is made live with Web Audio. The score is original: a slow D minor theme
   that adds drums and a lead when a battle starts, and a heavier version for bosses. */
(function () {
'use strict';
const NS = window.NS, A = NS.audio = { on: true, mode: 'title' };
let ac, master, music, fxBus, echo, noise, step = 0, next = 0, timer;
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CHORDS = { // root, then the notes above it
  title: [[38, 62, 65, 69], [34, 62, 65, 70], [41, 60, 65, 69], [36, 60, 64, 67]],
  battle: [[38, 62, 65, 69], [38, 62, 65, 72], [34, 62, 65, 70], [36, 60, 64, 70]],
  boss: [[38, 62, 65, 68], [39, 63, 67, 70], [38, 62, 65, 69], [33, 61, 64, 67]],
};
const LEAD = [74, 0, 0, 77, 0, 76, 0, 72, 0, 0, 69, 0, 72, 0, 74, 0, 70, 0, 0, 74, 0, 72, 0, 69, 0, 67, 0, 69, 0, 0, 0, 0];
const BASS = { battle: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], boss: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1] };
A.start = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
  ac = new K(); master = ac.createGain(); master.gain.value = A.on ? .8 : 0; const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
  music = ac.createGain(); music.gain.value = .5; music.connect(master); fxBus = ac.createGain(); fxBus.gain.value = .7; fxBus.connect(master);
  echo = ac.createDelay(1); echo.delayTime.value = .42; const fb = ac.createGain(); fb.gain.value = .34; const lp = ac.createBiquadFilter(); lp.frequency.value = 2200; echo.connect(lp).connect(fb).connect(echo); lp.connect(music);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ac.currentTime + .1; timer = setInterval(plan, 60);
};
A.set = on => { A.on = on; if (ac) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .03); };
A.hush = v => { if (ac && A.on) master.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .1); };
function note(type, f, t, len, vol, o = {}) {
  const x = ac.createOscillator(), g = ac.createGain(); x.type = type; x.frequency.setValueAtTime(f, t); if (o.to) x.frequency.exponentialRampToValueAtTime(o.to, t + len); if (o.det) x.detune.value = o.det;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.att || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  let n = x; if (o.lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(o.lp, t); if (o.lpTo) q.frequency.exponentialRampToValueAtTime(o.lpTo, t + len); q.Q.value = o.q || 1; n.connect(q); n = q; }
  n.connect(g); g.connect(o.bus || music); if (o.echo) g.connect(echo); x.start(t); x.stop(t + len + .05);
}
function hiss(t, len, vol, f, type = 'highpass', bus = music, to) { const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + len + .02); }
function plan() {
  if (!A.on || document.hidden) { next = Math.max(next, ac.currentTime + .1); return; }
  while (next < ac.currentTime + .2) {
    const m = A.mode, fight = m === 'battle' || m === 'boss', bpm = m === 'boss' ? 126 : fight ? 112 : 84, s16 = 60 / bpm / 4, i = step % 16, bar = Math.floor(step / 16), ch = (CHORDS[m] || CHORDS.title)[bar % 4], t = next;
    if (i === 0) for (const n of ch.slice(1)) { note('sawtooth', hz(n - 12), t, s16 * 16, .035, { att: .5, lp: 500, lpTo: fight ? 900 : 700, det: -7 }); note('sawtooth', hz(n - 12), t, s16 * 16, .035, { att: .5, lp: 500, lpTo: 800, det: 7 }); }
    if (!fight) { if (i % 4 === 0) note('triangle', hz(ch[1 + (i / 4 + bar) % 3] + 12), t, .5, .07, { echo: true }); if (i === 0) note('sine', hz(ch[0]), t, s16 * 12, .22, { att: .04 }); if (bar % 8 > 3 && LEAD[(step >> 1) % 32]) if (i % 2 === 0) note('sine', hz(LEAD[(step >> 1) % 32]), t, .7, .08, { echo: true, att: .03 }); }
    else {
      if (BASS[m][i]) note('sawtooth', hz(ch[0] + (i === 13 ? 12 : 0)), t, s16 * 1.7, .2, { lp: 900, lpTo: 160, q: 5 });
      if (i % 2 === 0) note('square', hz(ch[1 + (i / 2) % 3] + (i % 8 > 4 ? 12 : 0)), t, .12, .035, { echo: true, lp: 2600 });
      if (i % (m === 'boss' ? 4 : 8) === 0 || i === 10) note('sine', 130, t, .22, .5, { to: 42 });
      if (i % 8 === 4) { hiss(t, .16, .16, 1500, 'bandpass'); note('triangle', 210, t, .09, .14, { to: 120 }); }
      if (i % 2 === 0) hiss(t, i % 4 === 2 ? .07 : .03, .05, 8000);
      if (bar % 8 > 3 && LEAD[step % 32]) note('square', hz(LEAD[step % 32] - (m === 'boss' ? 12 : 0)), t, .26, .045, { echo: true, lp: 3200 });
    }
    step++; next += s16;
  }
}
const SFX = {
  pick: t => note('square', 520, t, .06, .1, { bus: fxBus, to: 700, lp: 3000 }), unpick: t => note('square', 480, t, .06, .08, { bus: fxBus, to: 340, lp: 2600 }),
  deal: t => hiss(t, .07, .16, 2600, 'bandpass', fxBus, 900), no: t => note('square', 150, t, .14, .14, { bus: fxBus, lp: 900 }),
  tick: (t, n = 0) => { note('triangle', hz(66 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)]), t, .22, .28, { bus: fxBus }); note('square', hz(78 + n * 2), t, .05, .05, { bus: fxBus }); },
  multi: (t, n = 0) => { note('sawtooth', hz(54 + n * 2), t, .25, .16, { bus: fxBus, lp: 3200, lpTo: 500 }); note('triangle', hz(73 + n * 2), t, .2, .16, { bus: fxBus }); },
  shot: t => { hiss(t, .16, .4, 3200, 'lowpass', fxBus, 300); note('sawtooth', 900, t, .15, .18, { bus: fxBus, to: 90, lp: 4000 }); },
  zap: t => { note('square', 1800, t, .16, .12, { bus: fxBus, to: 200, lp: 6000 }); hiss(t, .12, .3, 6000, 'highpass', fxBus); },
  boom: t => { hiss(t, .5, .55, 1800, 'lowpass', fxBus, 80); note('sine', 120, t, .45, .6, { bus: fxBus, to: 30 }); },
  shield: t => { note('triangle', 330, t, .4, .2, { bus: fxBus, to: 660 }); note('sine', 495, t + .05, .4, .14, { bus: fxBus, to: 990 }); },
  block: t => { note('square', 1100, t, .1, .08, { bus: fxBus, to: 700, lp: 3000 }); hiss(t, .08, .16, 5000, 'highpass', fxBus); },
  hurt: t => { note('sawtooth', 220, t, .3, .3, { bus: fxBus, to: 60, lp: 1200 }); hiss(t, .2, .3, 900, 'lowpass', fxBus); },
  heal: t => [0, 4, 7, 12].forEach((n, i) => note('sine', hz(72 + n), t + i * .06, .3, .14, { bus: fxBus })), alien: t => { note('sawtooth', 90, t, .4, .16, { bus: fxBus, to: 210, lp: 900, q: 9 }); note('square', 97, t, .4, .07, { bus: fxBus, to: 180, lp: 700 }); },
  buy: t => [0, 5, 9].forEach((n, i) => note('square', hz(76 + n), t + i * .05, .12, .09, { bus: fxBus, lp: 4000 })), go: t => { note('triangle', 200, t, .3, .2, { bus: fxBus, to: 500 }); hiss(t, .3, .1, 700, 'bandpass', fxBus, 3000); },
  win: t => [62, 65, 69, 74, 77, 81].forEach((n, i) => { note('square', hz(n), t + i * .09, .35, .09, { bus: fxBus, lp: 3000 }); note('triangle', hz(n - 12), t + i * .09, .5, .16, { bus: fxBus }); }), lose: t => [62, 58, 53, 50].forEach((n, i) => note('sawtooth', hz(n - 12), t + i * .28, .7, .2, { bus: fxBus, lp: 900 })),
};
A.play = (n, a) => { if (ac && A.on && ac.state === 'running') SFX[n](ac.currentTime + .005, a); };
})();
