// The mixing desk: five players, the street and the city, one small room they all share, a limiter, a fader. And the voices:
// each note is one buffer source and one gain, stopped and unplugged when it is over.
//
//   bass ─────────────┐                                              ┌ room (reverb) ┐
//   drums ────────────┤                                              │               │
//   keys ─ tremolo ───┼─ band ─ tone ─ width ─ bump ─ duck ──────────┼───────────────┼─ limiter ─ ceiling ─ fader ─ out
//   vibes ─ motor ────┤                                    street ───┤               │
//   horn ─────────────┘                                    city ─ far┘───────────────┘
import { RATE, dB, hiss } from './dsp.js';
import { ZONES } from './instruments.js';

const MAX = 44, LAG = .004;                                                    // voices at once; the bump delay's resting length, given back when scheduling
const TRIM = { bass: -3.2, keys: -1.2, vibes: .8, horn: -.2, tap: 3.5, swirl: 2.5, ride: -1.5, chick: -3, kick: 6, shaker: -3, tomLo: 4, tomHi: 4, rim: -1, swell: -3, ghost: -3 };
const LET_GO = { bass: .06, keys: .16, vibes: .34, horn: .075 };               // how a note ends: finger, felt, pedal, breath
const trim = w => (TRIM[w] !== undefined ? TRIM[w] : TRIM[w.replace(/\d+$/, '')] ?? 0);

export class Desk {
  constructor(ctx, bench, out = ctx.destination) {
    this.ctx = ctx; this.bench = bench; this.live = []; this.bufs = new Map(); this.solo = { bass: null, horn: null }; this.lead = LAG;
    const G = (v, ...to) => { const n = ctx.createGain(); n.gain.value = v; for (const t of to) n.connect(t); return n; }, pan = (v, to) => { if (!ctx.createStereoPanner) return G(1, to); const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
    const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; }, lfo = (f, depth, param) => { const o = ctx.createOscillator(), d = G(depth, param); o.frequency.value = f; o.connect(d); o.start(); return d; };
    this.fader = G(0, out);
    const ceiling = ctx.createWaveShaper(), N = 2049, c = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2.5, a = Math.abs(x); c[i] = Math.sign(x) * (a < .5 ? a : .5 + .36 * Math.tanh((a - .5) / .36)); }
    ceiling.curve = c; ceiling.connect(this.fader); this.trim = G(.4 * dB(-1.8), ceiling);                                       // straight to −6 dBFS, then bends; can never pass −1.3
    const lim = this.limiter = ctx.createDynamicsCompressor(); lim.threshold.value = -13; lim.knee.value = 9; lim.ratio.value = 7; lim.attack.value = .004; lim.release.value = .17; lim.connect(this.trim);
    const sum = this.sum = G(1, lim);
    const hall = ctx.createConvolver(); hall.buffer = room(ctx); this.hall = G(1, hall); this.back = G(.8, sum); hall.connect(this.back);
    this.music = G(1, sum); this.duck = G(1, this.music); this.bump = ctx.createDelay(.1); this.bump.delayTime.value = LAG; this.bump.connect(this.duck); this.wow = lfo(.57, 0, this.bump.delayTime);
    this.wide = G(1, this.bump); this.narrow = G(0, this.bump); this.narrow.channelCount = 1; this.narrow.channelCountMode = 'explicit';       // stereo and mono, crossfaded
    this.tone = filter('lowpass', 19000, .5, this.wide); this.tone.connect(this.narrow); const band = this.band = G(1, this.tone);
    this.bass = G(1, band, G(.05, this.hall)); this.drums = G(1, band, G(.13, this.hall));
    const trem = pan(0, band); if (trem.pan) lfo(4.6, .34, trem.pan); this.keys = G(1, trem, G(.18, this.hall));
    const motor = G(.86, pan(.30, band)); lfo(5.1, .14, motor.gain); this.vibes = G(1, motor, G(.30, this.hall));
    this.horn = G(1, pan(-.22, band), G(.32, this.hall));
    this.street = G(1.75, sum, G(.09, this.hall)); const far = filter('lowpass', 2300, .5, sum); this.city = G(3.4, far, G(.4, this.hall)); this.bed = G(1, sum);
  }
  buffer(name) { let b = this.bufs.get(name); if (b) return b; const a = this.bench.take(name); if (!a) return null; b = this.ctx.createBuffer(1, a.length, RATE); b.getChannelData(0).set(a); this.bufs.set(name, b); return b; }

  /** Play a baked sound; null if it is not ready or too quiet to matter. secs 0 = let it ring to its own end. */
  play(name, to, t, gain, rate = 1, pan = 0, secs = 0, release = .05, offset = 0, loop = false) {
    if (!(gain > .0006)) return null; const buf = this.buffer(name); if (!buf) return null; if (this.live.length >= MAX) this.steal(t);
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); let out = g; src.buffer = buf; src.loop = loop; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g);
    if (pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(out); } out.connect(to);
    const full = loop ? 1e9 : (buf.duration - offset) / rate, v = { src, g, out, t, end: t + full, gain, rate, loop }; src.start(t, offset);
    if (secs && secs < full) { g.gain.setValueAtTime(gain, t + secs); g.gain.setTargetAtTime(0, t + secs, release / 3); src.stop(t + secs + release * 2); v.end = t + secs + release * 2; }
    src.onended = () => { src.onended = null; src.disconnect(); g.disconnect(); if (out !== g) out.disconnect(); const i = this.live.indexOf(v); if (i >= 0) { this.live[i] = this.live[this.live.length - 1]; this.live.pop(); } };
    this.live.push(v); return v;
  }
  /** Take a voice away gently. */
  end(v, t, release = .05) { if (!v || v.gone || v.end <= t) return; v.gone = true; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, Math.max(t, v.t), release / 3); v.src.stop(Math.max(t, v.t) + release * 2); v.end = t + release * 2; }
  steal(t) { let q = null; for (const v of this.live) if (!v.gone && !v.loop && (!q || v.end - v.gain * 2 < q.end - q.gain * 2)) q = v; this.end(q, t, .02); }
  clear(t, release = .2) { for (const v of this.live) if (v.note) this.end(v, t, release); this.solo.bass = this.solo.horn = null; }

  /** One note from the band. what: a midi number, or the name of a piece of the kit. */
  note(who, what, t, secs, v, how, cents = 0) {
    t = Math.max(0, t - LAG); const drum = who === 'drums' || typeof what === 'string'; let name, rate = 2 ** (cents / 1200), offset = 0;
    if (drum) { name = what; if (how === 'swell') { const lead = Math.min(1.7, secs || 1.7); offset = 1.7 - lead; } else if (name.startsWith('shaker')) offset = .024; secs = 0; }
    else { const kind = who === 'keys' && v > .52 ? 'bark' : who, z = ZONES[kind]; let near = z[0]; for (const m of z) if (Math.abs(m - what) < Math.abs(near - what)) near = m; name = kind + near; rate *= 2 ** ((what - near) / 12); }
    const x = this.play(name, this[who], t, dB(trim(drum ? what : who)) * v ** 1.45, rate, 0, secs, LET_GO[who] || .05, offset); if (!x) return null; x.note = true;
    if (who === 'bass' || who === 'horn') { if (this.solo[who]) this.end(this.solo[who], t, who === 'bass' ? .03 : .05); this.solo[who] = x; }          // one string, one breath
    const p = x.src.playbackRate;
    if (how === 'scoop') { p.setValueAtTime(rate * .962, t); p.setTargetAtTime(rate, t + .015, .035); }
    if (how === 'slide') { p.setValueAtTime(rate * .84, t); p.setTargetAtTime(rate, t + .05, .05); }
    if (how === 'fall') this.fall(x, t + secs * .72);
    return x;
  }
  /** A note that gives up, politely: it slides off its pitch and fades. */
  fall(v, t) { if (!v || v.end <= t) return; const p = v.src.playbackRate; p.setValueAtTime(v.rate, t); p.linearRampToValueAtTime(v.rate * .80, t + .30); v.gone = false; this.end(v, t + .05, .24); }
  /** Somebody walked into the record player. */
  jog(t, hard) { const d = this.bump.delayTime; d.cancelScheduledValues(t); d.setTargetAtTime(LAG + .013 * hard, t, .035); d.setTargetAtTime(LAG, t + .10, .13); const k = this.duck.gain; k.cancelScheduledValues(t); k.setTargetAtTime(1 - .42 * hard, t, .015); k.setTargetAtTime(1, t + .16, .22); }
}

/** The street as a room: façades thirteen metres apart answer first, then everything else at once, dull and brief. */
function room(ctx) {
  const sr = ctx.sampleRate, n = Math.round(1.15 * sr), b = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), r = hiss(900 + ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr; y += (r() - y) * (.10 + .55 * Math.exp(-t / .16)); d[i] = t < .012 ? 0 : y * Math.exp(-t / .21) * Math.min(1, (t - .012) / .02); } for (const [ms, a] of [[17, .5], [27, .42], [38, .55], [55, .3], [76, .24]]) d[Math.round((ms + ch * 2.3) / 1000 * sr)] += a * (ch ? -1 : 1) * .6; }
  return b;
}
export { LAG };
