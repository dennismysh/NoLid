// The band's instruments. One recipe each, rendered at a few pitches (every three or four semitones) and
// stretched a little in between. Recipes are generators: every `yield` is a chance to give the frame back.
import { RATE, TAU, hz, blank, hiss, Filter, ring, sing, puff, hit, hump, finish } from './dsp.js';

/** Upright bass, plucked with the side of a finger: string, finger, and the wooden box around them. */
function* bass(m) {
  const f0 = hz(m), out = blank(1.9), n = hiss(m), pluck = .19;
  for (let k = 1; k <= 30; k++) {
    const f = k * f0 * Math.sqrt(1 + 9e-5 * k * k), tau = 1 / (.42 + .0060 * f), ph = k * 1.9; if (f > 4600) break;
    const a = (Math.abs(Math.sin(Math.PI * k * pluck)) + .14) / k ** .8 * Math.exp(-f / 1900) * Math.min(1, f / 66);
    ring(out, f, a, tau, 0, 0, ph);
    if (k > 2 && k < 13) ring(out, f, -.6 * a, 1 / (1 / tau + 1 / .05), 0, 0, ph);        // the "mwah": middle partials bloom late
    if (k < 7) ring(out, f + .17 + .06 * k, .32 * a, tau * .5, 0, 0, ph + 1);              // the string's other plane of motion: a slow beat
    yield;
  }
  ring(out, 101, .5, .034); ring(out, 207, .34, .02); ring(out, 390, .14, .011);           // knuckles on the box
  puff(out, n, 0, .05, hit(.0025, .008), 1250, .6);                                         // skin on the string
  return body(out);
}
/** A dead note: finger, wood, hardly any pitch. The bassist's way of playing a drum. */
function* ghost() { const out = blank(.22), n = hiss(5); ring(out, 98, .7, .03); ring(out, 147, .5, .028); ring(out, 226, .3, .02); puff(out, n, 0, .06, hit(.002, .010), 950, .7); return body(out); }
function body(out) {
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v));
  // a little overload makes the upper harmonics a phone speaker needs to suggest the low ones it cannot play
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(2.1 * out[i] / top + .12) - .1194;
  new Filter('high', 46, .65).over(out); new Filter('peak', 104, 1.1, 3).over(out); new Filter('peak', 760, .8, 4.5).over(out); new Filter('low', 3600, .6).over(out);
  return finish(out, .06);
}

/** Electric piano: a struck steel tine wagging in front of a magnet. The magnet pulls harder the closer the tine swings, and that is the bark. */
function* keys(m, hard) {
  const f0 = hz(m), low = 2 ** ((50 - m) / 24), out = blank(1.1 + 1.5 * low), tine = new Float32Array(out.length), n = hiss(m + 40);
  ring(tine, f0, .82, 2.1 * low, 0, .0012); ring(tine, f0, .18, .32 * low, 0, .0012); yield;
  ring(tine, f0 * 6.81, hard ? .034 : .017, .17 * low, 0, .0004); ring(tine, f0 * 17.6, hard ? .006 : .002, .03, 0, .0003); yield;
  const pull = hard ? 1.45 : .8; let last = 1;
  for (let i = 0; i < out.length; i++) { const now = Math.exp(tine[i] * pull); out[i] = now - last; last = now; if ((i & 16383) === 0) yield; }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] /= top;
  puff(out, n, 0, .03, hit(.001, .006), 420, .7);                                           // the hammer's rubber tip
  new Filter('low', hard ? 3900 : 2900, .55).over(out); new Filter('lowshelf', 230, .7, 1.5).over(out);
  return finish(out, .12);
}

/** Vibraphone, soft mallets. Bars are cut so that their overtones land two octaves and three-and-a-bit octaves up. */
function* vibes(m) {
  const f0 = hz(m), low = 2 ** ((66 - m) / 26), out = blank(2.7 * Math.min(1.1, low)), n = hiss(m + 9);
  ring(out, f0, 1, 1.5 * low, 0, .0018); ring(out, f0 + .4, .22, .9 * low, 0, .0018); yield;
  ring(out, f0 * 4, .17, .42 * low, 0, .001); ring(out, f0 * 9.93, .05, .055, 0, .0006); ring(out, f0 * 1.003, .1, .05); yield;
  puff(out, n, 0, .03, hit(.0015, .006), 700, .6);
  return finish(out, .25);
}

/** A soft horn behind a felt mute: breath first, then a round tone, and vibrato only once the note has settled. */
function* horn(m) {
  const f0 = hz(m), D = 2.4, out = blank(D), n = hiss(m + 21), slow = hiss(m + 90), K = Math.min(15, Math.floor(5200 / f0)), a = new Float64Array(K), a1 = new Float64Array(K);
  const cup = f => .42 + 1.15 * Math.exp(-(((f - 1080) / 420) ** 2)) + .6 * Math.exp(-(((f - 2350) / 560) ** 2));
  const env = t => (1 - Math.exp(-t / .034)) * (.8 + .2 * Math.exp(-(((t - .22) / .3) ** 2))) * (1 - .22 * Math.min(1, t / D));
  const at = (t, into) => { const e = env(t), b = .30 + .42 * e * (.75 + .5 * Math.exp(-t / .12)); for (let k = 1; k <= K; k++) into[k - 1] = e * cup(k * f0) * Math.exp(-(k - 1) * (.92 - .62 * b)) / (1 + (k * f0 / 3600) ** 4); };
  let p = 0, wob = 0, cents = 0; at(0, a);
  for (let i = 0; i < out.length; i += 64) {
    const t = i / RATE; at(t + 64 / RATE, a1); wob += (slow() - wob) * .02;
    const vib = Math.min(1, Math.max(0, (t - .34) / .5)), c1 = 13 * vib * Math.sin(TAU * (5.0 + .25 * vib) * t) + wob * 26;
    for (let j = 0; j < 64 && i + j < out.length; j++) {
      const q = j / 64; p += TAU * f0 * (1 + (cents + (c1 - cents) * q) * 5.7779e-4) / RATE; if (p > TAU) p -= TAU;
      const c = Math.cos(p), s = Math.sin(p); let x = c, y = s, v = 0;                     // harmonics by turning one arrow again and again
      for (let k = 0; k < K; k++) { v += y * (a[k] + (a1[k] - a[k]) * q); const z = x * c - y * s; y = x * s + y * c; x = z; }
      out[i + j] = v;
    }
    cents = c1; a.set(a1); if (i % 4096 === 0) yield;
  }
  const air = t => .5 * Math.exp(-t / .045) + .24 * env(t);
  puff(out, n, 0, D, t => air(t) * .34, Math.min(1500, f0 * 2.1), 1.1); yield;
  puff(out, n, 0, D, t => air(t) * .20, 3300, .7); yield;
  return finish(out, .3);
}

// --- drums, played with brushes -------------------------------------------------------------------------------

/** One slow circle of a wire brush on the snare. */
function* swirl(seed, dur) {
  const out = blank(dur + .1), n = hiss(seed), g = hiss(seed + 50); let rough = 0;
  puff(out, n, 0, dur, hump(dur, .55), 2700, .45); yield; puff(out, n, 0, dur, t => .55 * hump(dur, .62)(t), 5200, .6); yield;
  for (let i = 0; i < out.length; i++) { rough += (g() - rough) * .035; out[i] *= 1 + 2.4 * rough; }         // single wires catching the grain of the skin
  new Filter('low', 6800, .5).over(out);
  return finish(out, .05);
}
/** Brush tap: the wires land one after the other, the snares answer, the skin says very little. */
function* tap(seed, open = 1) {
  const out = blank(.34), n = hiss(seed);
  for (let i = 0; i < 4; i++) puff(out, n, i * .0022, .12, t => (1 - i * .18) * hit(.0009, .015 + .006 * i)(t), 3000 + 350 * i, .5);
  yield; puff(out, n, .004, .3, t => .30 * open * hit(.004, .055)(t), 4600, .7);
  ring(out, 186, .17, .040); ring(out, 312, .09, .026); ring(out, 447, .05, .018);
  new Filter('low', 7800, .55).over(out); return finish(out, .03);
}
/** Ride cymbal under a brush: sixty partials, spread evenly like the modes of a real plate, that agree about nothing. */
function* ride(seed, long) {
  const out = blank(long), n = hiss(seed), r = hiss(seed + 3), N = 60;
  for (let i = 0; i < N; i++) {
    const f = 430 + 9400 * (i / N) ** 1.35 + 70 * r(), a = (.3 + .7 * Math.abs(r())) * Math.min(1, f / 2100) / (1 + (f / 6200) ** 2);
    ring(out, f, a * .2, Math.min(long * .34, .62 * (1800 / f) ** .5), 0, .003, r() * 3); if (i % 4 === 0) yield;
  }
  puff(out, n, 0, .3, t => .7 * hit(.0016, .026)(t) + .2 * hit(.004, .10)(t), 5600, .5);
  new Filter('high', 420, .6).over(out); new Filter('low', 8600, .5).over(out); return finish(out, long * .3);
}
/** Hi-hat closed with the foot. */
function* chick(seed) {
  const out = blank(.16), n = hiss(seed); puff(out, n, 0, .12, hit(.0012, .013), 5600, .6); puff(out, n, .001, .05, t => .35 * hit(.001, .006)(t), 900, .7);
  for (const f of [2870, 3630, 4410, 5470, 6830]) ring(out, f, .07, .017); new Filter('low', 8000, .5).over(out); return finish(out, .03);
}
/** Kick, felt beater, played so softly that you only notice when it stops. `heart` is rounder, and sits a little higher in the chest. */
function* kick(heart) {
  const out = blank(.42), n = hiss(31), f = heart ? 56 : 54;
  sing(out, 0, .42, t => f + (heart ? 30 : 60) * Math.exp(-t / .022), hit(heart ? .006 : .002, heart ? .07 : .075)); yield;
  sing(out, 0, .3, t => 2.02 * f + 40 * Math.exp(-t / .02), t => .55 * hit(heart ? .005 : .003, .045)(t)); ring(out, f * 3.1, heart ? .42 : .34, .034, 0, .002); ring(out, f * 4.7, heart ? .16 : .2, .02, 0, .002);
  puff(out, n, 0, .04, t => (heart ? .25 : 1) * hit(.001, .006)(t), 640, .6); new Filter('low', heart ? 900 : 2400, .6).over(out); return finish(out, .05);
}
function* tom(f) { const out = blank(.42), n = hiss(f); sing(out, 0, .42, t => f * (1 + .16 * Math.exp(-t / .03)), hit(.002, .11)); ring(out, f * 1.59, .34, .06); ring(out, f * 2.3, .16, .04); puff(out, n, 0, .08, t => .5 * hit(.001, .014)(t), 2600, .5); new Filter('low', 5200, .5).over(out); return finish(out, .05); }
/** Stick laid across the rim. */
function* rim() { const out = blank(.12), n = hiss(17); for (const [f, a, t] of [[418, .5, .016], [1070, 1, .014], [1830, .6, .010], [2680, .3, .007]]) ring(out, f, a, t); puff(out, n, 0, .02, hit(.0006, .003), 2400, .6); return finish(out, .02); }
function* shaker(seed) { const out = blank(.11), n = hiss(seed); puff(out, n, 0, .1, t => .35 * hump(.03, .8)(t) + (t > .026 ? hit(.004, .014)(t - .026) : 0), 6000, .7); new Filter('low', 8500, .5).over(out); return finish(out, .02); }
/** Soft mallets on a cymbal, rolling up to a new section. */
function* swell() {
  const D = 2.6, out = blank(D), n = hiss(61), r = hiss(62), shape = t => hump(D, .66)(t) ** 1.7;
  for (let i = 0; i < 30; i++) { const f = 310 * 2 ** (i / 30 * 3.9 + r() * .08), q = r() * 3; sing(out, 0, D, () => f, t => shape(t) * .05 / (1 + (f / 2600) ** 2) * (1 + .3 * Math.sin(TAU * (6 + i * .11) * t + q))); yield; }
  puff(out, n, 0, D, t => .8 * shape(t) ** 1.4, 4300, .5); new Filter('low', 7000, .5).over(out); return finish(out, .2);
}

/** name → recipe. Pitched instruments are named by the note they were rendered at: 'bass38'. */
export const ZONES = { bass: [29, 32, 35, 38, 41, 44, 47, 50], keys: [50, 54, 58, 62, 66, 70, 74], bark: [50, 54, 58, 62, 66, 70, 74], vibes: [58, 62, 66, 70, 74, 78, 82, 86], horn: [56, 59, 62, 65, 68, 71, 74, 77] };
export const INSTRUMENTS = {
  ghost: () => ghost(), swirl0: () => swirl(3, .62), swirl1: () => swirl(4, .70), swirl2: () => swirl(6, .66), tap0: () => tap(11), tap1: () => tap(12, .8), tap2: () => tap(13, .5),
  kick: () => kick(false), heart: () => kick(true), chick0: () => chick(21), chick1: () => chick(22), ride0: () => ride(71, 1.5), ride1: () => ride(72, 1.3), rim: () => rim(), tomLo: () => tom(92), tomHi: () => tom(131), shaker0: () => shaker(41), shaker1: () => shaker(42), swell: () => swell(),
};
for (const m of ZONES.bass) INSTRUMENTS['bass' + m] = () => bass(m);
for (const m of ZONES.keys) { INSTRUMENTS['keys' + m] = () => keys(m, false); INSTRUMENTS['bark' + m] = () => keys(m, true); }
for (const m of ZONES.vibes) INSTRUMENTS['vibes' + m] = () => vibes(m);
for (const m of ZONES.horn) INSTRUMENTS['horn' + m] = () => horn(m);
