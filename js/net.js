// Links between the host screen and the phones. Three carriers share one tiny interface:
//   send(dir, msg)  and  onMessage(fn(dir, msg))   where dir is 'up' (phone to host) or 'down'.
// - LocalBus: host and controller live in the same page (pass-and-play).
// - TabsLink: BroadcastChannel between tabs of one browser (local testing).
// - RoomLink: Claude's live room, for signed-in viewers of the page inside Claude.
// - LiveLink: a Supabase Realtime channel, for the public site. Anyone with the code can join.

export class LocalBus {
  constructor() { this.kind = 'local'; this.fns = []; }
  onMessage(fn) { this.fns.push(fn); }
  send(dir, msg) { const copy = JSON.parse(JSON.stringify(msg)); queueMicrotask(() => this.fns.forEach(fn => fn(dir, copy))); }
  online() { return true; }
  close() { this.fns = []; }
}

export class TabsLink {
  constructor(code) {
    this.kind = 'tabs'; this.fns = [];
    this.ch = new BroadcastChannel('mobius-strip-' + code);
    this.ch.onmessage = (e) => { const m = e.data; if (m && m.dir) this.fns.forEach(fn => fn(m.dir, m.msg)); };
  }
  onMessage(fn) { this.fns.push(fn); }
  send(dir, msg) { try { this.ch.postMessage({ dir, msg }); } catch (e) { /* closed */ } }
  online() { return true; }
  close() { try { this.ch.close(); } catch (e) { /* ignore */ } }
}

// Room messages are capped at 4 KiB each, so larger payloads travel in numbered parts.
const PART = 2300;
const asciiJson = (o) => JSON.stringify(o).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export class RoomLink {
  constructor(room, code) {
    this.kind = 'room'; this.room = room; this.code = code; this.fns = []; this.parts = new Map(); this.dead = false; this.offs = [];
    const hear = (dir) => (m) => {
      try {
        if (!m || m.sameTab) return;
        const d = m.data; if (!d || d.c !== code) return;
        if (d.n === undefined) return this.deliver(dir, d.j);
        const key = dir + d.id; let got = this.parts.get(key);
        if (!got) { got = { at: Date.now(), n: d.n, list: [] }; this.parts.set(key, got); }
        got.list[d.i] = d.j;
        if (got.list.filter(x => x !== undefined).length === got.n) { this.parts.delete(key); this.deliver(dir, got.list.join('')); }
        if (this.parts.size > 12) for (const [k, v] of this.parts) if (Date.now() - v.at > 8000) this.parts.delete(k);
      } catch (e) { /* ignore a malformed message */ }
    };
    const onErr = () => { this.dead = true; };
    this.offs.push(room.on('up', hear('up'), onErr), room.on('down', hear('down'), onErr));
  }
  deliver(dir, json) { let msg; try { msg = JSON.parse(json); } catch (e) { return; } this.fns.forEach(fn => fn(dir, msg)); }
  onMessage(fn) { this.fns.push(fn); }
  send(dir, msg) {
    if (this.dead) return;
    const json = asciiJson(msg), c = this.code;
    const out = (data) => { try { this.room.emit(dir, data).catch(() => {}); } catch (e) { /* ignore */ } };
    if (json.length <= PART) return out({ c, j: json });
    const n = Math.ceil(json.length / PART), id = Math.random().toString(36).slice(2, 8);
    for (let i = 0; i < n; i++) out({ c, id, i, n, j: json.slice(i * PART, (i + 1) * PART) });
  }
  online() { try { return !this.dead && this.room.connected(); } catch (e) { return false; } }
  close() { this.offs.forEach(off => { try { off(); } catch (e) { /* ignore */ } }); this.fns = []; }
}

// Public sites use a Supabase Realtime broadcast channel: no accounts, no database tables,
// just messages relayed between the screens at one table.
export class LiveLink {
  constructor(client, code) {
    this.kind = 'live'; this.client = client; this.fns = []; this.joined = false; this.waiting = [];
    this.ch = client.channel('mobius-strip-' + code, { config: { broadcast: { self: false, ack: false } } });
    for (const dir of ['up', 'down']) this.ch.on('broadcast', { event: dir }, (m) => { if (m && m.payload) this.fns.forEach(fn => fn(dir, m.payload)); });
    this.ready = new Promise((resolve) => {
      const giveUp = setTimeout(resolve, 7000);
      this.ch.subscribe((status) => {
        this.joined = status === 'SUBSCRIBED';
        if (!this.joined) return;
        clearTimeout(giveUp); resolve();
        const q = this.waiting; this.waiting = []; q.forEach(([dir, msg]) => this.send(dir, msg));
      });
    });
  }
  onMessage(fn) { this.fns.push(fn); }
  send(dir, msg) {
    if (!this.joined) { this.waiting.push([dir, msg]); if (this.waiting.length > 6) this.waiting.shift(); return; }
    try { const r = this.ch.send({ type: 'broadcast', event: dir, payload: msg }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* dropped; the next beat recovers */ }
  }
  online() { return this.joined; }
  close() { this.fns = []; try { this.client.removeChannel(this.ch); } catch (e) { /* ignore */ } }
}

// The same Supabase Realtime channel, spoken directly over a WebSocket in a few dozen lines. The full client is a
// quarter of a megabyte written in JavaScript that television browsers from before 2022 cannot read at all, so on
// those screens no phone could ever join. This one uses nothing newer than a WebSocket and the service's first
// message format, which every version of the service understands; a table hosted with it and a phone using the
// full client meet on the same channel.
export class LiteLink {
  constructor(cfg, code) {
    this.kind = 'live'; this.lite = true; this.fns = []; this.joined = false; this.waiting = []; this.closed = false; this.ref = 0; this.tries = 0; this.err = '';
    this.topic = 'realtime:mobius-strip-' + code; this.key = cfg.supabaseKey;
    this.url = String(cfg.supabaseUrl).replace(/^http/, 'ws').replace(/\/+$/, '') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(cfg.supabaseKey) + '&vsn=1.0.0';
    this.ready = new Promise((resolve) => { this.onReady = resolve; setTimeout(resolve, 7000); });
    this.connect();
  }
  connect() {
    if (this.closed) return;
    clearTimeout(this.again);
    let ws;
    try { ws = this.ws = new WebSocket(this.url); } catch (e) { this.err = 'This browser could not open a connection.'; return this.retry(); }
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.joinRef = String(++this.ref); this.beatRef = null;
      this.push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false }, access_token: this.key }, this.joinRef);
      clearInterval(this.beat); this.beat = setInterval(() => this.heartbeat(), 25000);
    };
    ws.onmessage = (ev) => { if (this.ws !== ws) return; let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this.hear(m); };
    const down = () => { if (this.ws !== ws) return; this.ws = null; this.joined = false; clearInterval(this.beat); this.retry(); };
    ws.onclose = down; ws.onerror = () => { this.err = 'The connection to the live link dropped.'; try { ws.close(); } catch (e) { /* already closed */ } down(); };
  }
  // Reconnect after a pause that grows to ten seconds, for as long as the table is open.
  retry() { if (this.closed) return; clearTimeout(this.again); this.again = setTimeout(() => this.connect(), [1000, 2000, 5000][this.tries++] || 10000); }
  push(event, payload, ref) { try { this.ws.send(JSON.stringify({ topic: event === 'heartbeat' ? 'phoenix' : this.topic, event, payload, ref: ref || String(++this.ref), join_ref: this.joinRef })); return true; } catch (e) { return false; } }
  heartbeat() {
    if (!this.ws || this.ws.readyState !== 1) return;
    if (this.beatRef) { try { this.ws.close(); } catch (e) { /* ignore */ } return; } // the last one was never answered: the line is dead
    this.beatRef = String(++this.ref); this.push('heartbeat', {}, this.beatRef);
  }
  hear(m) {
    if (m.event === 'phx_reply') {
      if (m.ref === this.beatRef) { this.beatRef = null; return; }
      if (m.ref !== this.joinRef) return;
      if (m.payload && m.payload.status === 'ok') {
        this.joined = true; this.tries = 0; this.err = ''; this.onReady();
        const q = this.waiting; this.waiting = []; q.forEach(([dir, msg]) => this.send(dir, msg));
      } else { this.err = 'The live link refused this table' + (m.payload && m.payload.response && m.payload.response.reason ? ': ' + String(m.payload.response.reason).slice(0, 80) : '.'); try { this.ws.close(); } catch (e) { /* ignore */ } }
      return;
    }
    if (m.topic !== this.topic) return;
    if (m.event === 'broadcast') { const p = m.payload; if (p && (p.event === 'up' || p.event === 'down') && p.payload) this.fns.forEach(fn => fn(p.event, p.payload)); }
    else if (m.event === 'phx_error' || m.event === 'phx_close') { this.joined = false; try { this.ws.close(); } catch (e) { /* ignore */ } }
  }
  onMessage(fn) { this.fns.push(fn); }
  send(dir, msg) {
    if (!this.joined) { this.waiting.push([dir, msg]); if (this.waiting.length > 6) this.waiting.shift(); return; }
    if (!this.push('broadcast', { type: 'broadcast', event: dir, payload: msg })) this.waiting.push([dir, msg]);
  }
  online() { return this.joined && !!this.ws && this.ws.readyState === 1; }
  close() { this.closed = true; this.fns = []; clearInterval(this.beat); clearTimeout(this.again); try { if (this.ws) this.ws.close(); } catch (e) { /* ignore */ } }
}

function loadScript(src) {
  return new Promise((resolve, reject) => { const el = document.createElement('script'); el.src = src; el.onload = resolve; el.onerror = reject; document.head.appendChild(el); });
}
// Can this browser read the full client at all? It is written with ?. , ?? and ||= , which browsers from before
// 2020 or so stop on as a syntax error. Asked of the browser itself, not guessed from its name.
function readsFullClient() { try { new Function('var a = null, b; b = a?.x ?? 1; b ||= 2; return b'); return true; } catch (e) { return false; } }
let livePromise = null;
function liveClient() {
  const cfg = (typeof window !== 'undefined' && window.GC_CONFIG) || {};
  if (!cfg.supabaseUrl || !cfg.supabaseKey || (window.claude && window.claude.use)) return Promise.resolve(null);
  if (!readsFullClient()) return Promise.resolve(null);
  if (!livePromise) livePromise = loadScript('js/supabase.js?v=acbf30ec')
    .then(() => window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, realtime: { params: { eventsPerSecond: 20 } } }))
    .catch(() => null);
  return livePromise;
}
// Which live client this page uses: 'lite' or 'full' if the address asks for one (?link=lite), otherwise the full one
// where the browser can read it and the small one where it cannot.
function linkChoice() { try { const v = new URLSearchParams(location.search).get('link'); return v === 'lite' || v === 'full' ? v : ''; } catch (e) { return ''; } }

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((res) => setTimeout(() => res(null), ms))]);
}

// Capabilities of the published page, when it runs inside Claude. Both resolve null elsewhere.
let roomPromise = null, dbPromise = null;
export function claudeRoom() {
  if (!roomPromise) roomPromise = (typeof window !== 'undefined' && window.claude && window.claude.use) ? withTimeout(window.claude.use('room').catch(() => null), 9000) : Promise.resolve(null);
  return roomPromise;
}
export function claudeDb() {
  if (!dbPromise) dbPromise = (typeof window !== 'undefined' && window.claude && window.claude.use) ? withTimeout(window.claude.use('db').catch(() => null), 9000) : Promise.resolve(null);
  return dbPromise;
}

// Pick the best carrier available for a table code.
// wait: false returns as soon as the link exists, while it is still connecting, so a lobby can be on the screen at once
// and say "connecting" itself. A phone waits for the link, because it has nothing to show until it has one.
export async function openLink(code, { wait = true } = {}) {
  const room = await claudeRoom();
  if (room) return new RoomLink(room, code);
  const cfg = (typeof window !== 'undefined' && window.GC_CONFIG) || {}, live = !!(cfg.supabaseUrl && cfg.supabaseKey && !(window.claude && window.claude.use));
  if (live) {
    const want = linkChoice(), client = want === 'lite' ? null : await liveClient();
    if (client) { const link = new LiveLink(client, code); link.client_ = 'full'; if (wait) await link.ready; return link; }
    // The full client is not for this browser, or did not load: the small one does the same job over a plain WebSocket.
    if (typeof WebSocket !== 'undefined') { const link = new LiteLink(cfg, code); link.client_ = 'lite'; if (wait) await link.ready; return link; }
  }
  const link = typeof BroadcastChannel !== 'undefined' ? new TabsLink(code) : new LocalBus();
  // A live link was set up for this site but this browser could not open one at all.
  if (live) link.lost = true;
  return link;
}

// Keep this screen awake while a game is on (where the browser allows it). Returns a function that lets it sleep again.
export function stayAwake() {
  let lock = null, on = true;
  const ask = async () => { if (!on || document.visibilityState !== 'visible' || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed here */ } };
  const onShow = () => { if (document.visibilityState === 'visible') ask(); };
  document.addEventListener('visibilitychange', onShow); ask();
  return () => { on = false; document.removeEventListener('visibilitychange', onShow); try { lock && lock.release(); } catch (e) { /* ignore */ } };
}

export function makeCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let s = '';
  for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}
// One identity per device. A tab keeps its own copy so a refresh returns to the same seat.
// Adding ?seat=2 to the address gives a tab a separate identity, to try several players in one browser.
export function clientId() {
  let seat = '';
  try { seat = (new URLSearchParams(location.search).get('seat') || '').replace(/[^a-z0-9]/gi, '').slice(0, 8); } catch (e) { /* ignore */ }
  const key = 'gc-client' + (seat ? '-' + seat : '');
  let id = null;
  try { id = sessionStorage.getItem(key); } catch (e) { /* storage unavailable */ }
  if (!id) { try { id = localStorage.getItem(key); } catch (e) { /* storage unavailable */ } }
  if (!id) id = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  try { sessionStorage.setItem(key, id); } catch (e) { /* ignore */ }
  try { localStorage.setItem(key, id); } catch (e) { /* ignore */ }
  return id;
}
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  keys() { try { return Object.keys(localStorage); } catch (e) { return []; } },
};
