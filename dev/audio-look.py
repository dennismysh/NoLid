"""Look at sounds, since nobody here can hear them.
   python3 dev/audio-look.py <wav dir> <out.png> [name prefix ...]   waveform and spectrogram of each, with pitch, decay, brightness
"""
import sys, glob, os, numpy as np
from scipy.signal import stft, lfilter
from PIL import Image, ImageDraw

def read_wav(p):
    b = open(p, 'rb').read(); fmt = int.from_bytes(b[20:22], 'little'); ch = int.from_bytes(b[22:24], 'little'); sr = int.from_bytes(b[24:28], 'little')
    i = b.find(b'data'); d = b[i + 8:]; x = np.frombuffer(d[:len(d) // 4 * 4], '<f4') if fmt == 3 else np.frombuffer(d[:len(d) // 2 * 2], '<i2') / 32768
    return sr, x.reshape(-1, ch).astype(float)

def pitch(x, sr, lo=25, hi=2500):
    """Strongest periodicity by a harmonic product over a long window; returns Hz refined to a fraction of a cent on the best partial."""
    n = min(len(x), int(sr * 1.2)); w = x[int(.03 * sr):n]; N = 1 << 19; W = np.abs(np.fft.rfft(w * np.hanning(len(w)), N)); f = np.arange(len(W)) * sr / N
    cand = np.geomspace(lo, hi, 4000); s = np.zeros(len(cand))
    for k in (1, 2, 3, 4): s += np.log(1e-9 + W[np.clip((cand * k / sr * N).round().astype(int), 0, len(W) - 1)]) / (1 if k == 1 else 1.7)
    f0 = cand[s.argmax()]; best = f0
    for k in (1,):
        i = int(round(f0 * k / sr * N)); r = max(3, int(i * .02)); j = i - r + W[i - r:i + r].argmax(); a, b, c = np.log(W[j - 1:j + 2] + 1e-12); best = (j + .5 * (a - c) / (a - 2 * b + c)) * sr / N / k
    return best

def facts(x, sr):
    e = np.abs(x); env = np.sqrt(np.convolve(x * x, np.ones(int(.01 * sr)) / int(.01 * sr), 'same')); pk = env.argmax(); d = env[pk:] / env[pk]
    t = lambda db: (np.argmax(d < 10 ** (db / 20)) / sr if (d < 10 ** (db / 20)).any() else len(d) / sr)
    S = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / sr); cen = (S * f).sum() / S.sum(); share = lambda a, b: 10 * np.log10(S[(f >= a) & (f < b)].sum() / S.sum() + 1e-12)
    return dict(rise=pk / sr * 1000, d20=t(-20), cen=cen, low=share(0, 200), mid=share(300, 1500), pres=share(2000, 5000), air=share(6000, sr / 2))

if __name__ == '__main__':
    d, out, *want = sys.argv[1:]; names = sorted(os.path.basename(p)[:-4] for p in glob.glob(d + '/*.wav')); names = [n for n in names if not want or any(n.startswith(w) for w in want)]
    W, H, cols = 300, 210, 4; rows = -(-len(names) // cols); im = Image.new('RGB', (W * cols, H * rows), (250, 247, 240)); dr = ImageDraw.Draw(im)
    note = lambda f: (lambda m: f"{['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'][int(round(m)) % 12]}{int(round(m)) // 12 - 1}{(m - round(m)) * 100:+.1f}c")(69 + 12 * np.log2(f / 440))
    for i, n in enumerate(names):
        sr, x = read_wav(f'{d}/{n}.wav'); x = x.mean(1); X, Y = i % cols * W, i // cols * H; k = facts(x, sr); f0 = pitch(x, sr) if len(x) > sr * .5 else 0
        a = np.abs(x).max(); cw = W - 8; step = max(1, len(x) // cw)
        for c in range(cw): s = x[c * step:(c + 1) * step]; dr.line([X + 4 + c, Y + 40 - s.max() / a * 18, X + 4 + c, Y + 40 - s.min() / a * 18], fill=(60, 50, 90)) if len(s) else None
        nps = 1024 if len(x) > 6000 else 256; f, t, Z = stft(x, sr, nperseg=nps, noverlap=nps * 3 // 4, nfft=2048); P = 20 * np.log10(np.abs(Z) + 1e-9); P -= P.max(); h = H - 82; fy = np.geomspace(40, 14000, h); fi = np.clip((fy / f[1]).round().astype(int), 0, len(f) - 1); ti = np.linspace(0, P.shape[1] - 1, cw).astype(int)
        V = np.clip((P[fi][:, ti] + 72) / 72, 0, 1)[::-1]; img = np.stack([250 - 200 * V ** 1.1, 247 - 215 * V ** .8, 240 - 130 * V ** 1.6], -1).astype(np.uint8); im.paste(Image.fromarray(img), (X + 4, Y + 62))
        for g in (100, 1000, 10000): yy = Y + 62 + h - 1 - int(np.argmin(np.abs(fy - g))); dr.line([X + 4, yy, X + 9, yy], fill=(200, 60, 60))
        dr.text((X + 6, Y + 2), f"{n}  {len(x) / sr:.2f}s {note(f0) if f0 else ''}", fill=(30, 20, 40)); dr.text((X + 6, Y + H - 18), f"rise {k['rise']:.0f}ms -20dB {k['d20']:.2f}s cen {k['cen']:.0f} lo{k['low']:.0f} mid{k['mid']:.0f} pr{k['pres']:.0f} air{k['air']:.0f}", fill=(30, 20, 40))
    im.save(out); print(len(names), 'sounds', im.size)
