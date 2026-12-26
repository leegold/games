/* Golden Games: a quiet original tune made live with Web Audio. Off until the Music button is pressed.
   Four slow chords in D, a soft pluck that wanders, and a high bell now and then. */
(function () {
'use strict';
let ac, out, echo, on = false, step = 0, next = 0, timer;
const hz = m => 440 * 2 ** ((m - 69) / 12), BEAT = .62;
const CHORDS = [[38, 57, 62, 66, 69], [35, 57, 62, 64, 66], [43, 55, 59, 62, 66], [40, 55, 59, 62, 64], [38, 57, 61, 64, 66], [42, 57, 61, 64, 69], [43, 57, 59, 62, 66], [45, 55, 59, 61, 64]];
const PICK = [1, 0, 3, 0, 2, 4, 0, 3, 0, 2, 0, 4, 3, 0, 2, 0], BELL = [78, 0, 0, 81, 0, 0, 76, 0, 78, 0, 0, 0, 74, 0, 0, 0];
function note(type, f, t, len, vol, att, wet) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(out); if (wet) g.connect(echo); o.start(t); o.stop(t + len + .05);
}
function plan() {
  if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .4) {
    const i = step % 8, bar = step >> 3, ch = CHORDS[bar % 8], t = next;
    if (i === 0) { for (const n of ch.slice(1)) { note('triangle', hz(n), t, BEAT * 9, .028, 1.6); note('sine', hz(n) * 1.003, t, BEAT * 9, .03, 2); } note('sine', hz(ch[0]), t, BEAT * 7, .13, .12); }
    const k = PICK[step % 16]; if (k) note('triangle', hz(ch[k] + 12), t + (step % 3) * .012, 1.6, .05, .008, true);
    if (bar % 4 > 1 && BELL[step % 16]) note('sine', hz(BELL[step % 16]), t, 2.6, .035, .01, true);
    step++; next += BEAT;
  }
}
function start() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
  echo = ac.createDelay(2); echo.delayTime.value = BEAT * 1.5; const back = ac.createGain(), soft = ac.createBiquadFilter(); back.gain.value = .42; soft.frequency.value = 1900; echo.connect(soft).connect(back).connect(echo); soft.connect(out);
}
const sync = () => { if (!ac) return; const go = on && !document.hidden; clearInterval(timer); out.gain.setTargetAtTime(go ? .75 : 0, ac.currentTime, .25); if (go) { ac.resume(); plan(); timer = setInterval(plan, 120); } else setTimeout(() => { if (!on || document.hidden) ac.suspend(); }, 1200); };
document.addEventListener('visibilitychange', sync);
window.GG.music = { toggle() { if (!ac) { if (!(window.AudioContext || window.webkitAudioContext)) return false; start(); } on = !on; sync(); return on; }, state: () => ac && { on, state: ac.state, gain: out.gain.value, step } };
})();
