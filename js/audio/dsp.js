// The workbench. Every note and noise in the game is computed here, once, into a plain array: no samples,
// no downloads. A string or a splash costs a few milliseconds to work out and next to nothing to play back,
// so it can be made of dozens of partials and bubbles that a phone could never afford to run live.
// No Web Audio in this file: it runs anywhere, which is also how it gets measured.
export const RATE = 32000;                      // enough for everything up to 14 kHz, and a third lighter than 48 k
export const TAU = Math.PI * 2;
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
export const dB = x => 10 ** (x / 20);
export const blank = secs => new Float32Array(Math.round(secs * RATE));

/** White noise −1..1 from its own seed, so a recipe always gives the same sound. */
export function hiss(seed) { let x = (seed * 2654435761 | 0) || 7; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x * 4.656612873077393e-10; }; }

/** Second-order filter (RBJ cookbook). type: low high band peak lowshelf highshelf; gain in dB for the last three. */
export class Filter {
  constructor(type, f, q = .707, gain = 0, rate = RATE) { this.u = this.w = 0; this.rate = rate; this.set(type, f, q, gain); }
  set(type, f, q = .707, gain = 0) {
    const w = TAU * Math.min(f, this.rate * .47) / this.rate, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = 10 ** (gain / 40), r = 2 * Math.sqrt(A) * a;
    let b0, b1, b2, a0, a1, a2;
    if (type === 'low') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'high') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'band') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
    else if (type === 'peak') { b0 = 1 + a * A; b1 = a1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; }
    else if (type === 'lowshelf') { b0 = A * (A + 1 - (A - 1) * c + r); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - r); a0 = A + 1 + (A - 1) * c + r; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - r; }
    else { b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r); a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  run(x) { const y = this.b0 * x + this.u; this.u = this.b1 * x - this.a1 * y + this.w; this.w = this.b2 * x - this.a2 * y; return y; }
  over(buf) { for (let i = 0; i < buf.length; i++) buf[i] = this.run(buf[i]); return buf; }
}

/** Add one decaying partial, by recurrence: two multiplications a sample. tau: seconds to fall to 1/e. soft: seconds of swell. */
export function ring(out, f, amp, tau, at = 0, soft = 0, phase = 0) {
  if (f > RATE * .45 || !amp) return;
  if (soft) ring(out, f, -amp, 1 / (1 / tau + 1 / soft), at, 0, phase);          // a swell is one partial minus a faster one
  const w = TAU * f / RATE, r = Math.exp(-1 / (tau * RATE)), c1 = 2 * r * Math.cos(w), c2 = r * r, i0 = Math.round(at * RATE);
  const n = Math.min(out.length, i0 + Math.ceil(tau * RATE * Math.max(1, Math.log(Math.abs(amp) / 2e-6))));
  let a = amp / r * Math.sin(phase - w), b = amp / c2 * Math.sin(phase - 2 * w);
  for (let i = i0; i < n; i++) { const y = c1 * a - c2 * b; b = a; a = y; out[i] += y; }
}

/** Add a tone whose pitch and loudness are any functions of time. wave: from phase (radians) to −1..1. */
export function sing(out, at, dur, freq, loud, wave = Math.sin) {
  const i0 = Math.round(at * RATE), n = Math.min(out.length - i0, Math.round(dur * RATE)), H = 32; let p = 0, f = freq(0), a = loud(0);
  for (let i = 0; i < n; i += H) {                                              // control rate 1 kHz, straight lines between
    const t = (i + H) / RATE, f1 = freq(t), a1 = loud(t), m = Math.min(H, n - i);
    for (let j = 0; j < m; j++) { const k = j / H; p += TAU * (f + (f1 - f) * k) / RATE; out[i0 + i + j] += wave(p) * (a + (a1 - a) * k); }
    f = f1; a = a1; if (p > 1e5) p %= TAU;
  }
}

/** A bubble (Minnaert): a sine that dies quickly and climbs as the bubble nears the surface. The atom of all liquid here. */
export function bubble(out, at, f, amp, tau, climb = .1) {
  const i0 = Math.round(at * RATE), n = Math.min(out.length, i0 + Math.round(tau * 7 * RATE)), k = climb / tau / RATE, d = Math.exp(-1 / (tau * RATE)); let p = 0, a = amp;
  for (let i = Math.max(0, i0); i < n; i++) { const j = i - i0; p += TAU * f * (1 + k * j) / RATE; out[i] += Math.sin(p) * a * Math.min(1, j / 24); a *= d; }
}

/** A puff of noise in a band. shape(t) gives its loudness, tilt(t) moves the band. */
export function puff(out, noise, at, dur, shape, f, q = .8, tilt = null, type = 'band') {
  const i0 = Math.round(at * RATE), n = Math.min(out.length - i0, Math.round(dur * RATE)), F = new Filter(type, f, q), G = new Filter(type, f, q), H = 32; let a = shape(0);
  for (let i = 0; i < n; i += H) {
    const t = (i + H) / RATE, a1 = shape(t), m = Math.min(H, n - i); if (tilt) { const g = f * tilt(t); F.set(type, g, q); G.set(type, g, q); }
    for (let j = 0; j < m; j++) out[i0 + i + j] += G.run(F.run(noise())) * (a + (a1 - a) * j / H) * 2;
    a = a1;
  }
}

// Shapes in time: a quick rise and an exponential fall, or a hump.
export const hit = (rise, fall) => t => (t < rise ? t / rise : Math.exp((rise - t) / fall));
export const hump = (dur, skew = .5) => t => { const x = Math.min(1, Math.max(0, t / dur)), y = x < skew ? x / skew : (1 - x) / (1 - skew); return y * y * (3 - 2 * y); };

/** How loud a sound seems: its loudest tenth of a second, weighted roughly the way an ear does (BS.1770). */
export function loudness(buf) {
  const a = new Filter('highshelf', 1500, .707, 4), b = new Filter('high', 38, .5), W = Math.min(buf.length, RATE / 10 | 0), q = new Float32Array(W); let sum = 0, top = 1e-12;
  for (let i = 0; i < buf.length; i++) { const y = b.run(a.run(buf[i])), e = y * y, j = i % W; sum += e - q[j]; q[j] = e; if (sum > top) top = sum; }
  return 10 * Math.log10(top / (RATE / 10));
}

/** Last step of every recipe: no DC, no clicks at the ends, and everything equally loud, so the mixing desk starts from level ground. */
export function finish(out, fade = .012, target = -20) {
  let x = 0, y = 0; for (let i = 0; i < out.length; i++) { const v = out[i]; y = v - x + .9992 * y; x = v; out[i] = y; }
  const g = dB(target - loudness(out)), n = Math.min(out.length >> 1, Math.round(fade * RATE)), L = out.length;
  for (let i = 0; i < L; i++) out[i] *= g;
  for (let i = 0; i < n; i++) out[L - 1 - i] *= i / n; for (let i = 0; i < 16; i++) out[i] *= i / 16;
  return out;
}

/** Turn a steady texture into a loop: its tail is folded over its head with equal power. */
export function loop(buf, cross = .4) {
  const n = Math.round(cross * RATE), L = buf.length - n, out = buf.slice(0, L);
  for (let i = 0; i < n; i++) { const k = i / n * Math.PI / 2; out[i] = buf[i] * Math.sin(k) + buf[L + i] * Math.cos(k); }
  return out;
}
