// Fetch the old browser builds the television checks run on. They are real Chromium builds of the versions old
// televisions ship, published on npm as chrome-aws-lambda (packed for small servers, so they need no display).
//   node engines.mjs        fetches what is missing into .engines/
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import { ENGINES } from './lib.mjs';
// our name, the package version that carries it, what that Chromium is
const WANT = [
  ['c64', '64.0.3264', 'Chromium 64 (with ResizeObserver removed it stands in for 63: Samsung 2019)'],
  ['c69', '1.6.3', 'Chromium 69 (Samsung 2020; LG 2020 has 68)'],
  ['c76', '1.17.1', 'Chromium 76 (Samsung 2021; LG 2021 has 79)'],
  ['c86', '5.3.1', 'Chromium 86 (Samsung 2022 has 85; LG 2022 has 87)'],
];
fs.mkdirSync(ENGINES, { recursive: true });
for (const [name, version, what] of WANT) {
  const out = path.join(ENGINES, name);
  if (fs.existsSync(out) && fs.statSync(out).size > 30e6) { console.log(`have ${name}: ${what}`); continue; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-'));
  execFileSync('npm', ['pack', `chrome-aws-lambda@${version}`, '--silent'], { cwd: tmp, stdio: ['ignore', 'pipe', 'inherit'] });
  const tgz = fs.readdirSync(tmp).find(f => f.endsWith('.tgz'));
  execFileSync('tar', ['-xzf', tgz], { cwd: tmp });
  const bin = path.join(tmp, 'package', 'bin'), packed = fs.readdirSync(bin).find(f => /^chromium.*\.br$/.test(f));
  fs.writeFileSync(out, zlib.brotliDecompressSync(fs.readFileSync(path.join(bin, packed)))); fs.chmodSync(out, 0o755);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`fetched ${name}: ${what} (${Math.round(fs.statSync(out).size / 1e6)} MB)`);
}
