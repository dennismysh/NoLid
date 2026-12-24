#!/bin/sh
# Copy exactly what the page needs into pub/, then list anything imported that is missing there.
cd "$(dirname "$0")/.." && rm -rf pub && mkdir pub && cp -r index.html css fonts js vendor pub/ && find pub -type f | wc -l && du -sh pub | cut -f1
cd pub && grep -rhoE "from '(\.[^']+)'" js | sort -u | wc -l
for f in $(find js -name '*.js'); do d=$(dirname $f); for i in $(grep -hoE "from '\.[^']+'" $f | sed "s/from '//;s/'//"); do [ -f "$d/$i" ] || echo "MISSING $d/$i (from $f)"; done; done
