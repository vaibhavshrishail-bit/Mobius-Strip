#!/usr/bin/env python3
"""Give every script and style sheet address the same version stamp, in place.

GitHub Pages lets browsers keep a file for ten minutes. If one file of a release is fresh and another is stale, the game
can load a mixture that does not work. So every address the page loads carries ?v=<stamp>, and the stamp is worked out
from the contents of all of them: change any file, run this, and every address changes together.

    python3 tools/stamp.py          stamp the files in this folder
    python3 tools/stamp.py --check  say whether they are stamped consistently, and change nothing

Run it from the top of the repository before every commit that changes a file under js/, css/ or index.html.
"""
import hashlib, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAMP = r'\?v=[0-9a-f]{8}'                       # only stamps this tool wrote; ?v=tour3 on a picture is left alone
PLAIN = ('js/qrcode.js', 'js/supabase.js', 'js/config.js')   # libraries and settings: copied as they are


def files():
    out = ['index.html']
    for d in ('css', 'js', 'fonts'):
        out += [d + '/' + f for f in sorted(os.listdir(os.path.join(ROOT, d))) if not f.startswith('.')]
    return out


def read(f):
    return open(os.path.join(ROOT, f), 'rb').read()


def unstamped(f, data):
    if f.endswith(('.js', '.html', '.css')) and f not in PLAIN:
        return re.sub(STAMP.encode(), b'', data)
    return data


def stamped(f, text, v):
    text = re.sub(STAMP, '', text)
    if f == 'index.html':
        # every script and style sheet the page names
        return re.sub(r'((?:href|src)="(?:css|js)/[A-Za-z0-9_.-]+\.(?:css|js))"', lambda m: m.group(1) + '?v=' + v + '"', text)
    if f.endswith('.js') and f not in PLAIN:
        text = re.sub(r"(from '\./[A-Za-z0-9_-]+\.js)'", lambda m: m.group(1) + '?v=' + v + "'", text)
        text = re.sub(r"(import\('\./[A-Za-z0-9_-]+\.js)'\)", lambda m: m.group(1) + '?v=' + v + "')", text)
        # files a script loads by name at run time
        text = re.sub(r"(loadScript\('js/[A-Za-z0-9_.-]+\.js)'\)", lambda m: m.group(1) + '?v=' + v + "')", text)
    return text


def main():
    check = '--check' in sys.argv
    h = hashlib.sha256()
    for f in files():
        h.update(f.encode()); h.update(unstamped(f, read(f)))
    v = h.hexdigest()[:8]
    changed = []
    for f in files():
        if not f.endswith(('.js', '.html')) or f in PLAIN:
            continue
        old = read(f).decode('utf8'); new = stamped(f, old, v)
        if new != old:
            changed.append(f)
            if not check:
                open(os.path.join(ROOT, f), 'w', encoding='utf8').write(new)
    if check:
        print('stamp', v, 'is', 'NOT on every address: ' + ', '.join(changed) if changed else 'on every address')
        sys.exit(1 if changed else 0)
    print('stamped', v, '-', len(changed), 'files rewritten')


if __name__ == '__main__':
    main()
