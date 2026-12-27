#!/usr/bin/env node
// Catches the mistakes that broke the game on Samsung televisions, before they are published.
// Television browsers are old: a 2020 Samsung runs Chromium 69 and never updates. Two kinds of mistake matter:
//   1. a style rule the old browser throws away, with nothing in its place (inset, aspect-ratio, min(), ...);
//   2. newer JavaScript in a file the page loads at start, which stops the whole game from running.
// Run: node tools/check-compat.mjs [folder]     (exits 1 if it finds a problem)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : path.dirname(path.dirname(fileURLToPath(import.meta.url))), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const found = []; const say = (file, what, where) => found.push(`${file}: ${what}${where ? '  ->  ' + where.trim().replace(/\s+/g, ' ').slice(0, 110) : ''}`);

// ---------- style sheets ----------
for (const f of fs.readdirSync(path.join(ROOT, 'css')).filter(x => x.endsWith('.css')).map(x => 'css/' + x)) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
  const guarded = []; // text inside @supports blocks: fallbacks live there by design
  css.replace(/@supports[^{]*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (m) => { guarded.push(m); return m; });
  const plain = guarded.reduce((t, g) => t.replace(g, ''), css);
  for (const m of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim(), decls = m[2].split(';').map(d => d.trim()).filter(Boolean).map(d => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()]; });
    decls.forEach(([prop, val], i) => {
      const earlier = decls.slice(0, i).some(([p, v]) => p === prop && !/(^|[^a-z-])(min|max|clamp)\(|color-mix\(|env\(/.test(v));
      if (prop === 'inset' || /^inset-(inline|block)/.test(prop)) say(f, 'inset is unknown before 2021: write top, right, bottom and left', sel);
      if (/^(margin|padding|border)-(inline|block)/.test(prop)) say(f, `${prop} is unknown before 2021: write the physical sides`, sel);
      if (/(^|[^a-z-])(min|max|clamp)\(/.test(val) && !/minmax\(/.test(val.replace(/(^|[^a-z-])(min|max|clamp)\(/, '')) && !earlier && !/^(grid-template|--)/.test(prop)) say(f, `${prop} uses min(), max() or clamp() with no plain value before it`, sel);
      if (/color-mix\(/.test(val) && !earlier) say(f, `${prop} uses color-mix() with no plain colour before it`, sel);
      if (/\b(dvh|svh|lvh)\b/.test(val) && !earlier) say(f, `${prop} uses dvh/svh/lvh with no plain value before it`, sel);
      // "red 0 5px" (one colour, two positions) is unknown before 2019, and with a var() in it the whole background goes
      // transparent: that is how a house lost in the Mist became a see-through token on a television.
      for (const g of val.matchAll(/gradient\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) {
        const parts = []; let depth = 0, cur = ''; for (const ch of g[1]) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur);
        if (parts.some((part) => !/\bat\b|^\s*(to|from|in)\b|circle|ellipse|closest|farthest/.test(part) && /\s-?[\d.]+(px|%|em|rem|vw|vh)?\s+-?[\d.]+(px|%|em|rem|vw|vh)\s*$/.test(part.replace(/\([^()]*\)/g, '()')))) say(f, `${prop} has a gradient colour stop with two positions, unknown before 2019: write the colour twice`, sel);
      }
    });
    if (/:(is|where|has)\(/.test(sel)) say(f, ':is(), :where() and :has() make an old browser drop the whole rule', sel);
  }
  // aspect-ratio needs an @supports fallback somewhere in the same sheet set
  const ratio = [...plain.matchAll(/([^{}]+)\{[^{}]*aspect-ratio\s*:/g)].map(m => m[1].trim());
  const all = fs.readdirSync(path.join(ROOT, 'css')).map(x => read('css/' + x)).join('\n');
  if (ratio.length && !/@supports not \(aspect-ratio/.test(all)) say(f, 'aspect-ratio is used but no "@supports not (aspect-ratio: 1)" fallback exists', ratio[0]);
}

// ---------- scripts the page loads at start ----------
// boot.js must be the oldest kind of JavaScript: it is what keeps everything else alive.
{
  const src = read('js/boot.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/\/(?:[^/\\\n]|\\.)+\/[gimsuy]*/g, '0');
  for (const [re, what] of [[/=>/, 'an arrow function'], [/\b(const|let)\s/, 'const or let'], [/`/, 'a template string'], [/\?\./, 'optional chaining'], [/\?\?/, '??'], [/\bclass\s/, 'a class'], [/\basync\s|\bawait\s/, 'async or await'], [/\.\.\./, 'spread']]) { const m = re.exec(src); if (m) say('js/boot.js', `uses ${what}: this file has to run on the oldest browsers`, src.slice(Math.max(0, m.index - 40), m.index + 50)); }
}
// Everything main.js imports, and everything those import, is read by the browser before the game starts. One piece of
// syntax it does not know and nothing runs. Files loaded later by import() are checked more gently: they may fail and
// the game carries on without them, but it is still worth knowing.
const seen = new Map();
(function walk(f, late) {
  if (seen.has(f) && (seen.get(f) === false || late)) return; seen.set(f, late);
  const src = read(f);
  for (const m of src.matchAll(/(?:^|\n)\s*import\s[^'"]*['"]\.\/([\w-]+\.js)(?:\?v=[0-9a-f]+)?['"]/g)) walk('js/' + m[1], late);
  for (const m of src.matchAll(/import\(\s*['"]\.\/([\w-]+\.js)(?:\?v=[0-9a-f]+)?['"]\s*\)/g)) walk('js/' + m[1], true);
})('js/main.js', false);
for (const [f, late] of seen) {
  const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  const code = src.replace(/`(?:[^`\\]|\\.)*`/g, (t) => t.replace(/[^$`{}]/g, ' ')).replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
  for (const [re, what] of [[/[\w)\]]\?\.[\w[(]/, 'optional chaining (?.), unknown before 2020'], [/\?\?/, '?? , unknown before 2020'], [/(\|\||&&|\?\?)=/, '||= or &&= , unknown before 2020'], [/catch\s*\{/, 'catch without a name, unknown before 2018'], [/\bstatic\s+\w+\s*=|^\s*#\w+/m, 'class fields']]) {
    const m = re.exec(code); if (m) say(f, `${late ? '(loaded later, so only this feature is lost) ' : ''}uses ${what}`, code.slice(Math.max(0, m.index - 40), m.index + 40));
  }
}
const hard = found.filter(x => !x.includes('(loaded later'));
console.log(found.length ? found.join('\n') : 'Nothing an old television browser would choke on.');
console.log(`\n${seen.size} scripts and ${fs.readdirSync(path.join(ROOT, 'css')).length} style sheets checked: ${hard.length} problems, ${found.length - hard.length} notes.`);
process.exit(hard.length ? 1 : 0);
