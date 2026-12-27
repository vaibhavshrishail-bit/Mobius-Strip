// A stand-in for the Realtime service, for tests that cannot reach the real one. Like the real service it speaks both
// message formats: the first (JSON objects), which the game's small client uses, and the second (JSON arrays, with
// broadcasts sent as binary frames), which the full client uses. It relays broadcasts between the sockets joined to a
// topic, each in its own format, and never back to the sender.   node mockrt.mjs [port]
import { WebSocketServer } from 'ws';
const port = Number(process.argv[2] || 8770), topics = new Map(); let n = 0;
const dec = new TextDecoder();
function read(ws, raw, isBinary) {
  if (ws.v2 && isBinary) { // a broadcast push: kind 3, five lengths, an encoding byte, then the five strings and the payload
    const b = new Uint8Array(raw); if (b[0] !== 3) return null;
    const [jl, rl, tl, el, ml, enc] = [b[1], b[2], b[3], b[4], b[5], b[6]]; let o = 7;
    const take = (len) => { const s = dec.decode(b.subarray(o, o + len)); o += len; return s; };
    const join_ref = take(jl), ref = take(rl), topic = take(tl), event = take(el); take(ml);
    const body = b.subarray(o); return { join_ref, ref, topic, event: 'broadcast', payload: { type: 'broadcast', event, payload: enc === 1 ? JSON.parse(dec.decode(body)) : null } };
  }
  let m; try { m = JSON.parse(raw.toString()); } catch (e) { return null; }
  return Array.isArray(m) ? { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] } : m;
}
const write = (ws, m) => ws.send(JSON.stringify(ws.v2 ? [m.join_ref || null, m.ref || null, m.topic, m.event, m.payload] : { topic: m.topic, event: m.event, payload: m.payload, ref: m.ref || null }));
const wss = new WebSocketServer({ port, path: '/realtime/v1/websocket' });
wss.on('connection', (ws, req) => {
  ws.id = ++n; ws.topics = new Set();
  const u = new URL(req.url, 'http://x'); if (!u.searchParams.get('apikey')) { ws.close(4001, 'no key'); return; }
  ws.v2 = (u.searchParams.get('vsn') || '1.0.0').startsWith('2');
  ws.on('message', (raw, isBinary) => {
    const m = read(ws, raw, isBinary); if (!m) return;
    const reply = (status, response = {}) => write(ws, { join_ref: m.join_ref, ref: m.ref, topic: m.topic, event: 'phx_reply', payload: { status, response } });
    if (m.event === 'heartbeat') return reply('ok');
    if (m.event === 'phx_join') { if (!topics.has(m.topic)) topics.set(m.topic, new Set()); topics.get(m.topic).add(ws); ws.topics.add(m.topic); return reply('ok', { postgres_changes: [] }); }
    if (m.event === 'phx_leave') { (topics.get(m.topic) || new Set()).delete(ws); return reply('ok'); }
    if (m.event === 'broadcast') { for (const peer of topics.get(m.topic) || []) if (peer !== ws && peer.readyState === 1) write(peer, { topic: m.topic, event: 'broadcast', payload: m.payload }); }
  });
  ws.on('close', () => { for (const t of ws.topics) (topics.get(t) || new Set()).delete(ws); });
});
console.log('mock realtime on', port);
process.on('SIGTERM', () => process.exit(0));
