"""Loudness, peaks, timing, gaps of renders made by audio-render.mjs:  python3 dev/audio-measure.py base-0 base-1 ..."""
import sys, json, numpy as np
from scipy.signal import lfilter, butter, sosfilt
SR = 44100
def kw(x, sr):                                    # BS.1770 weighting, recomputed for any rate
    f0, G, Q = 1681.97, 3.99984, .70718; K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** .49967; a0 = 1 + K / Q + K * K; x = lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
    f0, Q = 38.1355, .50033; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K; return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
def lufs(x, sr):
    x = x.reshape(len(x), -1); y = kw(x, sr); w = int(.4 * sr); h = w // 4; p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, max(1, len(y) - w), h)]); g = p[p > 10 ** (-6.931)]
    if not len(g): return -99, -99
    g = g[g > g.mean() / 10]; return -.691 + 10 * np.log10(g.mean()), -.691 + 10 * np.log10(p.max())
def onsets(x, sr, times, hp):                      # steepest rise of the (log) energy above hp Hz, near where it should be
    y = sosfilt(butter(2, hp, 'high', fs=sr, output='sos'), x); w = int(.0015 * sr); e = np.log10(np.convolve(y * y, np.ones(w) / w, 'full')[:len(y)] + 1e-8); out = []
    for t in times:
        a, b = int((t - .028) * sr), int((t + .028) * sr)
        if a < w or b >= len(e): continue
        d = e[a:b] - e[a - w:b - w]; k = d.argmax()
        if d[k] > .5: out.append((a + k - w / 2) / sr - t)
    return np.array(out) * 1000
for b in sys.argv[1:]:
    m = json.load(open(b + '.json')); raw = np.frombuffer(open(b + '.pcm', 'rb').read(), '<i2').astype(np.float32) / 32767; n, h = m['n'], m['half']; mix = raw[:2 * n].reshape(n, 2); st = raw[2 * n:2 * n + 6 * h].reshape(h, 6); o = m['o']
    I, mx = lufs(mix[int(1.5 * SR):], SR); pk = 20 * np.log10(np.abs(mix).max() + 1e-9); mus = st[:, :4].sum(1); f = lambda x: '%.1f/%.1f' % lufs(x[int(1.5 * SR / 2):], SR / 2)
    w = int(.25 * SR); r = 20 * np.log10(np.sqrt((mix[:n // w * w].reshape(-1, w, 2) ** 2).mean((1, 2))) + 1e-9); S = np.abs(np.fft.rfft(mix.mean(1) * np.hanning(n))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); sh = lambda a, c: 10 * np.log10(S[(fr >= a) & (fr < c)].sum() / S.sum())
    print(f"{b.split('/')[-1]} {o} heat {m['heat']:.2f}: mix {I:.1f} LUFS (max 400 ms {mx:.1f}), peak {pk:.1f} dBFS; int/max music {f(mus)} bass {f(st[:, 0])} drums {f(st[:, 1])} keys {f(st[:, 2])} lead {f(st[:, 3])} street {f(st[:, 4])} city {f(st[:, 5])}; quietest quarter second {r[4:-2].min():.0f} dB; bands <200 {sh(20, 200):.0f} 200-2k {sh(200, 2000):.0f} 2-5k {sh(2000, 5000):.0f} 5-12k {sh(5000, 12000):.0f}")
    falls = dict((int(a), t) for a, t in m['falls']); near = lambda who, pre='': [(falls[int(round(q))], t) for w, q, t, what, *_ in m['notes'] if w == who and str(what).startswith(pre) and abs(q - round(q)) < 1e-3 and int(round(q)) in falls and q > 3]
    if o.get('order') == 1:                         # stems are tapped before the 4 ms bump delay, hence the + 4
        for who, pre, ch, hp in (('bass', '', 0, 900), ('drums', 'tap', 1, 2500)):
            p = near(who, pre); d = onsets(st[:, ch], SR / 2, sorted({f for f, _ in p}), hp) + 4; e = np.array([t - f for f, t in p]) * 1000; print(f"   {who}: {len(d)} onsets heard against footfalls: mean {d.mean():+.1f} ms, sd {d.std():.1f}, 95% within {np.percentile(np.abs(d), 95):.1f}; scheduled: mean {e.mean():+.1f}, worst {np.abs(e).max():.1f}")
    sd = lambda who: np.std([(q - round(q)) / 2.8 * 1000 for w, q, *_ in m['notes'] if w == who and abs(q - round(q)) < .16] or [0]); print(f"   spread around the beat, sd: bass {sd('bass'):.0f} drums {sd('drums'):.0f} lead {max(sd('horn'), sd('vibes')):.0f} ms; horns/bells {len(m['horns'])}, in chord {sum(1 for x in m['horns'] if x[3])}, max off pitch {max([abs(x[1] - round(x[1])) * 100 for x in m['horns']] or [0]):.0f} cents")
    if o.get('spill') or o.get('pause') or o.get('title'): print('   RMS each .5 s:', ' '.join('%.0f' % (20 * np.log10(np.sqrt((mix[int(i * SR / 2):int((i + 1) * SR / 2)] ** 2).mean()) + 1e-9)) for i in range(int(n / SR * 2))), '\n   voices each .5 s:', m['voices'])
