/* Live rooms for Cinderwire and Roar Deal, on games.leegold.com. One room per game and code. It only passes messages
   between the device that opened the game, which runs it (the shared screen), and the others (the phones); it never reads
   them. Phones can reach the shared screen and nobody else, and the shared screen says which phones a message is for, so
   secret plans and hands stay secret. */
import { DurableObject } from 'cloudflare:workers';
const DAY = 864e5, MAX = 65536, SEATS = 12;
const refuse = why => { const [c, s] = Object.values(new WebSocketPair()); s.accept(); s.close(4000, why); return new Response(null, { status: 101, webSocket: c }); };
export class Room extends DurableObject {
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id') || '', host = q.get('role') === 'host'; if (!/^[a-z0-9]{8,40}$/.test(id)) return refuse('bad');
    const key = await this.ctx.storage.get('key');
    if (host) { if (key && key !== id) return refuse('taken'); if (!key) await this.ctx.storage.put('key', id); await this.ctx.storage.setAlarm(Date.now() + DAY); }
    else { if (!key) return refuse('none'); if (this.ctx.getWebSockets('phone').length >= SEATS) return refuse('full'); }
    const [client, server] = Object.values(new WebSocketPair()), tag = host ? 'host' : 'p-' + id; for (const old of this.ctx.getWebSockets(tag)) old.close(4000, 'replaced');
    this.ctx.acceptWebSocket(server, host ? ['host'] : ['phone', tag]); server.serializeAttachment({ id, host, n: 0, t: 0 }); return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX) return; const me = ws.deserializeAttachment(), now = Date.now(); if (now - me.t > 1000) { me.t = now; me.n = 0; } me.n++; ws.serializeAttachment(me); if (me.n > 60) return;
    const cut = msg.indexOf('|'); if (cut < 0) return; const to = msg.slice(0, cut), body = msg.slice(cut + 1);
    if (!me.host) { for (const h of this.ctx.getWebSockets('host')) h.send(me.id + '|' + body); return; }
    const list = to === '*' ? this.ctx.getWebSockets('phone') : to.split(',').slice(0, SEATS).filter(i => /^[a-z0-9]{8,40}$/.test(i)).flatMap(i => this.ctx.getWebSockets('p-' + i)); for (const p of list) try { p.send('|' + body); } catch { /* it has just gone */ }
  }
  webSocketClose(ws, code) { try { ws.close(code >= 3000 ? code : 1000); } catch { /* already closed */ } }
  async alarm() { if (this.ctx.getWebSockets('host').length) return this.ctx.storage.setAlarm(Date.now() + DAY); for (const w of this.ctx.getWebSockets()) w.close(4000, 'none'); await this.ctx.storage.deleteAll(); }
}
// worker.js passes requests on those games' own addresses to this first, with the game's name, which keeps their rooms apart. It returns null for anything but /live/CODE.
export const live = (req, env, game) => { const m = new URL(req.url).pathname.match(/^\/live\/([A-Z]{4})$/); if (!m) return null; if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 }); const from = req.headers.get('Origin'); if (from && new URL(from).host !== new URL(req.url).host) return new Response('Wrong site', { status: 403 }); return env.ROOMS.getByName(game + '-' + m[1]).fetch(req); };
