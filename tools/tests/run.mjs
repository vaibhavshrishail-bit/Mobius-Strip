// Run the browser checks and say, in one table, what passed.
//   node run.mjs                 everything that runs on this machine (not the published site)
//   node run.mjs tv-63 screens   only the named groups
//   node run.mjs live            the published site over the real phone link
// Groups: tv-63 tv-69 tv-76 tv-86 tv-new (each engine: start, menu, remote, lobby, a played game, result, link, failures,
// diagnostics), link-63 link-69 (an old engine hosting, phones in separate browsers over a real WebSocket relay),
// linkdown, screens (the sizes and pointers different televisions report), films (both films on a browser that claims
// to play playlists and then shows nothing, as the television did), hostphone (the big screen as a display only,
// run entirely from the host phone), spacing, live.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { HERE, PORTS, serve } from './lib.mjs';
const ALL = ['tv-63', 'tv-69', 'tv-76', 'tv-86', 'tv-new', 'link-63', 'link-69', 'linkdown', 'screens', 'hostphone', 'films', 'spacing'];
const asked = process.argv.slice(2), groups = asked.length ? asked : ALL;
const COMMAND = (g) => g.startsWith('tv-') ? ['tv.mjs', g.slice(3)] : g.startsWith('link-') ? ['link.mjs', g.slice(5)] : g === 'spacing' ? ['spacing.mjs', '69', 'bigtext'] : [g + '.mjs'];
const run = (args, ms) => new Promise((resolve) => {
  const child = spawn(process.execPath, args, { cwd: HERE, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  const timer = setTimeout(() => { out += '\nFAIL stopped after ' + Math.round(ms / 60000) + ' minutes\n'; child.kill('SIGKILL'); }, ms);
  child.on('close', (code) => { clearTimeout(timer); resolve({ code, out }); });
});
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const local = groups.some((g) => g !== 'live'), servers = [];
let relay = null;
if (local) {
  for (const port of [PORTS.plain, PORTS.relay, PORTS.dead]) servers.push(await serve(port));
  relay = spawn(process.execPath, ['relay.mjs', String(PORTS.ws)], { cwd: HERE, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
}
const rows = []; let failed = 0;
for (const g of groups) {
  const t0 = Date.now(); let r = await run(COMMAND(g), 8 * 60000);
  // one more try if the browser itself never came up; a check that ran and failed is not repeated
  if (r.code !== 0 && !/^(PASS|FAIL) /m.test(r.out)) r = await run(COMMAND(g), 8 * 60000);
  const pass = (r.out.match(/^PASS /gm) || []).length, fail = (r.out.match(/^FAIL /gm) || []).length, bad = r.code !== 0 || fail > 0;
  if (bad) failed++;
  rows.push(`${bad ? 'FAILED' : 'passed'}  ${g.padEnd(9)} ${String(pass).padStart(3)} checks passed${fail ? ', ' + fail + ' failed' : ''}  (${Math.round((Date.now() - t0) / 1000)} s)`);
  console.log(`\n===== ${g} =====`); console.log(bad ? r.out.trim() : r.out.split('\n').filter((l) => !/^PASS /.test(l)).join('\n').trim());
}
for (const s of servers) s.close(); if (relay) relay.kill('SIGKILL');
console.log('\n' + rows.join('\n')); console.log(failed ? `\n${failed} of ${groups.length} groups FAILED` : `\nEverything passed (${groups.length} groups).`);
process.exit(failed ? 1 : 0);
