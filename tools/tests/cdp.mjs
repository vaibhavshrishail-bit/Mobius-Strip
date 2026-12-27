// A very small driver for any Chromium, old or new, over the DevTools protocol. Used to run the game on the engine
// versions that televisions ship (63 to 108), where newer test tools no longer speak the browser's dialect.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
const get = (url) => new Promise((res, rej) => { http.get(url, (r) => { let b = ''; r.on('data', (d) => (b += d)); r.on('end', () => res(b)); }).on('error', rej); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
import { ENGINES, CHROME } from './lib.mjs';
export const BIN = { 64: ENGINES + '/c64', 69: ENGINES + '/c69', 76: ENGINES + '/c76', 86: ENGINES + '/c86', new: CHROME };
export async function launch(ver, { width = 1920, height = 1080, port = 9300 + Math.floor(Math.random() * 500), extra = [] } = {}) {
  const dir = path.join(os.tmpdir(), `oc-${ver}-${port}`); fs.rmSync(dir, { recursive: true, force: true });
  const args = ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${width},${height}`, '--autoplay-policy=no-user-gesture-required', ...extra, 'about:blank'];
  const proc = spawn(BIN[ver], args, { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; proc.stderr.on('data', (d) => { err += d; });
  let list = null; for (let i = 0; i < 60 && !list; i++) { await sleep(150); try { list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`)); } catch (e) { /* not up yet */ } }
  for (let i = 0; i < 40 && list && !list.some(t => t.type === 'page'); i++) { await sleep(150); try { list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`)); } catch (e) { /* still starting */ } }
  if (!list || !list.some(t => t.type === 'page')) { proc.kill('SIGKILL'); throw new Error(`Chromium ${ver} did not start: ` + err.slice(-400)); }
  const version = JSON.parse(await get(`http://127.0.0.1:${port}/json/version`));
  const open = async (target) => {
    const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const wait = new Map(), page = { errors: [], logs: [], requests: [] };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); return; }
      if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; page.errors.push(((d.exception && (d.exception.description || d.exception.value)) || d.text || '').toString().split('\n').slice(0, 2).join(' ') + (d.url ? ` @${d.url.split('/').pop()}:${d.lineNumber + 1}` : '')); }
      else if (m.method === 'Runtime.consoleAPICalled') { const t = m.params.args.map(a => a.value !== undefined ? String(a.value) : a.description || a.type).join(' '); (m.params.type === 'error' ? page.errors : page.logs).push((m.params.type === 'error' ? 'console.error: ' : '') + t.slice(0, 300)); }
      else if (m.method === 'Log.entryAdded') { const e = m.params.entry; if (e.level === 'error') page.errors.push(`${e.source}: ${e.text}`.slice(0, 300) + (e.url ? ` @${e.url.split('/').pop()}` : '')); }
      else if (m.method === 'Network.loadingFailed') page.requests.push(`failed ${m.params.errorText}`);
      else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) page.requests.push(`${m.params.response.status} ${m.params.response.url}`);
    };
    const send = (method, params = {}) => new Promise((res, rej) => { const n = ++id; wait.set(n, [res, rej]); ws.send(JSON.stringify({ id: n, method, params })); });
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable').catch(() => {}); await send('Network.enable').catch(() => {});
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    Object.assign(page, {
      send,
      size: (w, h, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }),
      // code run before any script of every page loaded after this call
      init: (source) => send('Page.addScriptToEvaluateOnNewDocument', { source }).catch(() => send('Page.addScriptToEvaluateOnLoad', { scriptSource: source })),
      goto: async (url, ms = 1200) => { await send('Page.navigate', { url }); await sleep(ms); },
      eval: async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('eval: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text)); return r.result.value; },
      shot: async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
      click: async (sel) => { const pt = await page.eval(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`); if (!pt || !pt.w) throw new Error('nothing to click at ' + sel + ' ' + JSON.stringify(pt)); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); await sleep(60); },
      // a key press as a remote control or keyboard sends it; OK (Enter) carries its character, which is what presses a focused button
      key: async (key, code, vk) => { const base = { key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }; await send('Input.dispatchKeyEvent', key === 'Enter' ? { ...base, type: 'keyDown', text: '\r', unmodifiedText: '\r' } : { ...base, type: 'rawKeyDown' }); await send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' }); await sleep(70); },
      wait: async (expression, ms = 8000) => { const t0 = Date.now(); for (;;) { let v = null; try { v = await page.eval(expression); } catch (e) { /* page still loading */ } if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(120); } },
      close: () => ws.close(),
    });
    return page;
  };
  const browser = {
    version: version.Browser, port,
    page: async () => open(list.find(t => t.type === 'page')),
    newPage: async (url = 'about:blank') => { const t = JSON.parse(await get(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`)); await sleep(200); return open(t); },
    close: async () => { proc.kill('SIGKILL'); await sleep(100); fs.rmSync(dir, { recursive: true, force: true }); },
  };
  return browser;
}
export { sleep };
