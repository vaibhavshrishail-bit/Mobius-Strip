// Shared by the checks: where things are, which current browser to use, and the small servers the checks talk to.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SITE_ROOT = path.resolve(HERE, '..', '..');            // the repository: what gets published
export const ENGINES = process.env.ENGINES_DIR || path.join(HERE, '.engines'); // old browser builds, fetched by engines.mjs
// Today's browser: CHROME_BIN if set, else an installed Google Chrome or Chromium.
export const CHROME = process.env.CHROME_BIN || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p)) || 'google-chrome';
// Three copies of the site on this machine, differing only in js/config.js:
//   8765  no live link at all (phones on the same machine reach the board directly)
//   8767  a live link pointed at the stand-in relay on 8770 (relay.mjs)
//   8768  a live link pointed at an address where nothing answers
export const PORTS = { plain: 8765, relay: 8767, dead: 8768, ws: 8770 };
const CONFIGS = {
  [PORTS.plain]: `window.GC_CONFIG = { publicUrl: '' };`,
  [PORTS.relay]: `window.GC_CONFIG = { publicUrl: '', supabaseUrl: 'http://127.0.0.1:${PORTS.ws}', supabaseKey: 'sb_publishable_test' };`,
  [PORTS.dead]: `window.GC_CONFIG = { publicUrl: '', supabaseUrl: 'http://127.0.0.1:8799', supabaseKey: 'sb_publishable_test' };`,
};
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.m3u8': 'application/vnd.apple.mpegurl', '.m4s': 'video/iso.segment', '.mp4': 'video/mp4', '.md': 'text/plain' };
export function serve(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
      if (u === '/js/config.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(CONFIGS[port]); }
      const file = path.join(SITE_ROOT, u);
      if (!file.startsWith(SITE_ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (err, buf) => { if (err) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(buf); });
    });
    server.on('error', reject); server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
