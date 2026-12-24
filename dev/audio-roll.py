"""Piano roll of a score written by audio-score.mjs:  python3 dev/audio-roll.py score.json out.png [from_q] [quarters] [rows]"""
import sys, json
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); out = sys.argv[2]; q0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0; Q = float(sys.argv[4]) if len(sys.argv) > 4 else 64; rows = int(sys.argv[5]) if len(sys.argv) > 5 else 3
bars = [e for e in d['log'] if e.get('bar')]; notes = [e for e in d['log'] if not e.get('bar')]
W, L, lo, hi, px = 1500, 30, 27, 90, 5; H = (hi - lo) * px + 92; im = Image.new('RGB', (W, H * rows), (250, 247, 240)); dr = ImageDraw.Draw(im); X = (W - L - 8) / Q
col = dict(bass=(40, 60, 120), keys=(220, 120, 60), vibes=(30, 150, 140), horn=(190, 40, 90)); kit = ['ride', 'chick', 'tap', 'swirl', 'shaker', 'rim', 'tom', 'kick', 'swell']
for r in range(rows):
    a = q0 + r * Q; Y = r * H
    for m in range(lo, hi):
        y = Y + 20 + (hi - m - 1) * px
        if m % 12 in (1, 3, 6, 8, 10): dr.rectangle([L, y, W - 8, y + px - 1], fill=(242, 238, 230))
        if m % 12 == 0: dr.text((4, y - 4), f'C{m // 12 - 1}', fill=(120, 110, 120))
    for b in bars:
        if a <= b['q'] < a + Q:
            x = L + (b['q'] - a) * X; dr.line([x, Y + 14, x, Y + H - 6], fill=(150, 140, 150) if b['idx'] else (200, 60, 60), width=1 if b['idx'] else 2)
            for c in b['chords']:
                if c[0] >= 0: dr.text((x + c[0] * X + 3, Y + 2), c[1].replace('♭', 'b').replace('♯', '#').replace('°', 'o'), fill=(30, 20, 40))
            if b['idx'] == 0: dr.text((x + 3, Y + H - 14), f"{b['part']} {b['role']} {b.get('who')} {b['feel']}", fill=(200, 60, 60))
    for n in notes:
        if not (a <= n['q'] < a + Q): continue
        x = L + (n['q'] - a) * X; v = n['v']
        if isinstance(n['what'], int):
            y = Y + 20 + (hi - n['what'] - 1) * px; c = col[n['who']]; k = max(0, min(1, .15 + v)); f = tuple(int(250 + (q - 250) * k) for q in c); dr.rectangle([x, y, max(x + 2, x + n['len'] * X - 1), y + px - 1], fill=f, outline=c)
        else:
            i = next((i for i, k in enumerate(kit) if str(n['what']).startswith(k)), 9); y = Y + 20 + (hi - lo) * px + 4 + i * 6; s = 1 + int(v * 6); dr.rectangle([x, y, x + s, y + 4], fill=(90, 80, 100))
im.save(out); print(im.size)
