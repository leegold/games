/* Roar Deal: talking between the device that runs the game and everyone else's (from Cinderwire). Two ways to carry the same messages: the live service
   on games.leegold.com, or, inside a Claude artifact, the artifact's own room. Messages may get lost, so everything
   sent through here is safe to repeat. A connection has send(to, message), on(message, from), down(reason), close(). */
(function () {
'use strict';
const RD = window.RD, N = RD.net = { get inClaude() { return !!window.claude; } }, PART = 2000;
const LET = 'BCDFGHJKLMNPQRSTVWXZ'; N.code = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LET[n % LET.length]).join(''); N.id = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join('');
N.tidy = c => String(c).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

/* ---------- the live service ---------- */
const socket = (code, id, host) => new Promise((ok, no) => {
  const c = { on() {}, down() {}, up: false }; let ws, tries = 0, shut = false, first = true, t;
  const dial = () => { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live/${code}?role=${host ? 'host' : 'phone'}&id=${id}`); const me = ws; let settled; if (first) settled = setTimeout(() => { if (first) { shut = true; me.close(); no('offline'); } }, 9000);
    ws.onopen = () => { setTimeout(() => { if (me !== ws || me.readyState !== 1) return; clearTimeout(settled); tries = 0; c.up = true; if (first) { first = false; ok(c); } }, 250); };
    ws.onmessage = e => { if (typeof e.data !== 'string') return; const i = e.data.indexOf('|'); let m; try { m = JSON.parse(e.data.slice(i + 1)); } catch (x) { return; } if (m && typeof m === 'object') c.on(m, e.data.slice(0, i)); };
    ws.onclose = e => { if (me !== ws || shut) return; c.up = false; clearTimeout(settled); const why = e.reason; if (['none', 'taken', 'full', 'bad', 'replaced'].includes(why)) { shut = true; return first ? no(why) : c.down(why); } if (first && tries > 2) { shut = true; return no('offline'); } t = setTimeout(dial, Math.min(8000, 400 * 2 ** tries++)); }; };
  c.send = (to, m) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 2e5) ws.send((Array.isArray(to) ? to.join(',') : to || '') + '|' + JSON.stringify(m)); }; c.close = () => { shut = true; clearTimeout(t); ws.close(); }; addEventListener('online', () => { if (!shut && ws.readyState > 1) { clearTimeout(t); dial(); } }); dial(); });

/* ---------- a Claude artifact's room: small messages only, so long ones travel in parts ---------- */
const room = async (code, id, host) => {
  const R = await window.claude.use('room'); if (!R) throw 'unavailable'; let r; try { r = await R.join('rd-' + code.toLowerCase()); } catch (e) { throw e && e.code === 'not_permitted' ? 'unavailable' : 'offline'; }
  const c = { on() {}, down() {}, up: true }, got = new Map(); let n = 0, shut = false;
  r.on(host ? 'up' : 'down', e => { const d = e.data; if (shut || !d || typeof d !== 'object' || typeof d.b !== 'string' || typeof d.f !== 'string') return; if (!host && d.t !== '*' && !(Array.isArray(d.t) && d.t.includes(id))) return; let s = d.b;
    if (d.p) { const k = e.peer + d.m, [i, all] = d.p; if (!(all > 1 && all < 40 && i >= 0 && i < all)) return; const g = got.get(k) || got.set(k, []).get(k); g[i] = d.b; if (got.size > 30) got.delete(got.keys().next().value); for (let j = 0; j < all; j++) if (g[j] === undefined) return; got.delete(k); s = g.join(''); }
    let m; try { m = JSON.parse(s); } catch (x) { return; } if (m && typeof m === 'object') c.on(m, d.f); }, () => { if (!shut) { shut = true; c.down('offline'); } });
  r.onConnection(v => { c.up = v; });
  c.send = (to, m) => { if (shut) return; const s = JSON.stringify(m), all = Math.ceil(s.length / PART), k = ++n; for (let i = 0; i < all; i++) r.emit(host ? 'down' : 'up', { f: id, t: to || 0, m: k, b: s.slice(i * PART, (i + 1) * PART), ...(all > 1 ? { p: [i, all] } : {}) }).catch(() => {}); }; c.close = () => { shut = true; r.leave().catch(() => {}); };
  return c; };
const carry = (...a) => N.inClaude ? room(...a) : socket(...a); N.host = (code, key) => carry(code, key, true); N.join = (code, id) => carry(code, id, false);
})();
