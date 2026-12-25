#!/bin/sh
# Copy exactly what the page needs into pub/, add the preload list, then name anything imported that is missing there.
cd "$(dirname "$0")/.." && rm -rf pub && mkdir pub && cp -r index.html css fonts js vendor pub/
python3 - <<'PY'
import re, os
# Modules import modules; without this list a phone would discover them one round trip at a time.
seen, todo = [], ['js/main.js']
while todo:
    f = todo.pop(0)
    if f in seen: continue
    seen.append(f)
    if not f.startswith('vendor/'):
        for m in re.findall(r"from '(\.[^']+)'", open('pub/' + f).read()): todo.append(os.path.normpath(os.path.join(os.path.dirname(f), m)))
p = 'pub/index.html'; s = open(p).read()
s = re.sub(r'<!-- every module the game imports.*?-->\n(<link rel="modulepreload"[^\n]*\n)+', '', s)      # drop the old list first
links = '\n'.join(f'<link rel="modulepreload" href="{f}">' for f in seen)
s = s.replace('</head>', '<!-- every module the game imports, so that they all load at once -->\n' + links + '\n</head>', 1); open(p, 'w').write(s); open('index.html', 'w').write(s)      # the root page is what GitHub Pages serves
unused = [os.path.relpath(os.path.join(d, f), 'pub') for d, _, fs in os.walk('pub/js') for f in fs if os.path.relpath(os.path.join(d, f), 'pub') not in seen]
print(len(seen), 'modules; never imported:', unused); [os.remove('pub/' + f) for f in unused]
PY
find pub -type f | wc -l; du -sh pub | cut -f1
cd pub && for f in $(find js -name '*.js'); do d=$(dirname $f); for i in $(grep -hoE "from '\.[^']+'" $f | sed "s/from '//;s/'//"); do [ -f "$d/$i" ] || echo "MISSING $d/$i (from $f)"; done; done; true
