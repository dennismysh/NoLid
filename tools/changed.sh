#!/bin/sh
# After staging: which files differ from what was last sent, as JSON for the publish call. tools/changed.sh mark  records the current state as sent.
cd "$(dirname "$0")/../pub" && find . -type f | sed 's|^\./||' | sort | xargs sha256sum > /tmp/now.sha
[ "$1" = mark ] && cp /tmp/now.sha ../tools/published.sha && echo marked && exit
python3 - <<'PY'
import json
a=dict(reversed(l.split()) for l in open('../tools/published.sha')); b=dict(reversed(l.split()) for l in open('/tmp/now.sha'))
print(json.dumps([{"as":p,"path":"/home/claude/nolid/pub/"+p} for p in b if a.get(p)!=b[p]])); print('remove:', json.dumps([p for p in a if p not in b]))
PY
