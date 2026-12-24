// Everything that is not the band: shoes, coffee, crashes, birds, bells, weather. Same bench, same rules as instruments.js.
// Short, soft-edged and a little drawn: each sound is the ink outline of a noise rather than a photograph of it.
import { RATE, TAU, blank, hiss, hz, Filter, ring, sing, bubble, puff, hit, hump, finish, loop } from './dsp.js';

/** 0..1 from a hiss. */
const dice = seed => { const n = hiss(seed); return (a = 0, b = 1) => a + (b - a) * (.5 + .5 * n()); };
/** A thing being struck: a handful of modes [Hz, loudness, seconds]. */
const strike = (out, at, modes, amp = 1, pitch = 1) => { for (const [f, a, t] of modes) ring(out, f * pitch, a * amp, t, at, 0, f % 3); };

/** A throat, a beak or a brass bell: harmonics of f0(t) coloured by resonances [Hz, loudness, width] that may move. */
function* throat(out, at, dur, f0, loud, formants, tilt = 1, top = 4600) {
  const K = 40, g = new Float64Array(K), g1 = new Float64Array(K), i0 = Math.round(at * RATE), n = Math.min(out.length - i0, Math.round(dur * RATE)); let p = 0, f = f0(0);
  const at_ = (t, into) => { const F = formants(t), f = f0(t), l = loud(t); for (let k = 1; k <= K; k++) { const h = k * f; let r = 0; if (h < top) for (const [c, a, w] of F) r += a / Math.sqrt(1 + ((h - c) / w) ** 2 * (1 + .35 * Math.abs(h - c) / w)); into[k - 1] = l * r / k ** tilt; } };
  at_(0, g);
  for (let i = 0; i < n; i += 64) {
    const t = (i + 64) / RATE, f1 = f0(t); at_(t, g1);
    for (let j = 0; j < 64 && i + j < n; j++) { const q = j / 64; p += TAU * (f + (f1 - f) * q) / RATE; const c = Math.cos(p), s = Math.sin(p); let x = c, y = s, v = 0; for (let k = 0; k < K; k++) { v += y * (g[k] + (g1[k] - g[k]) * q); const z = x * c - y * s; y = x * s + y * c; x = z; } out[i0 + i + j] += v; }
    f = f1; g.set(g1); if ((i & 2047) === 0) yield;
  }
}

// --- shoes ------------------------------------------------------------------------------------------------------

/** A soft shoe: heel, then the ball of the foot rolling down. On cobbles it finds an edge; in the wet it leaves a mark. */
function* step(seed, ground) {
  const out = blank(ground === 'wet' ? .24 : .15), n = hiss(seed), d = dice(seed + 9), p = d(.92, 1.1), roll = d(.014, .021);
  ring(out, 104 * p, .8, .016, 0, .001); ring(out, 171 * p, .34, .011, 0, .001); puff(out, n, 0, .04, hit(.0015, .006), 520 * p, .6);
  puff(out, n, roll, .09, t => .85 * hit(.004, .017)(t), 1500 * p, .55); puff(out, n, roll + .004, .05, t => .22 * hit(.002, .010)(t), 4200, .7);
  if (ground === 'cobble') { const e = d(.024, .036); strike(out, 0, [[640, .30, .008], [1510, .30, .006], [2350, .16, .004]], 1, p); strike(out, e, [[720, .26, .007], [1720, .24, .005]], .8, d(.9, 1.15)); puff(out, n, e, .03, t => .4 * hit(.001, .006)(t), 2300, .7); }
  if (ground === 'wet') { puff(out, n, .003, .2, t => .75 * hit(.006, .034)(t), 3600, .5); for (let i = 0; i < 7; i++) bubble(out, d(.01, .10), d(900, 2600), d(.05, .16), d(.006, .014), .2); }
  new Filter('low', ground === 'wet' ? 7000 : 5200, .55).over(out); return finish(out, .03);
}
/** Air past your ears as you change lane. */
function* whoosh(seed) { const D = .27, out = blank(D), n = hiss(seed), up = t => .62 + .95 * hump(D, .42)(t); puff(out, n, 0, D, hump(D, .38), 820, .9, up); puff(out, n, 0, D, t => .35 * hump(D, .34)(t), 2300, .7, up); return finish(out, .03); }
/** Something goes past an ear, close: brighter on the way in than on the way out. */
function* pass(seed) { const D = .42, out = blank(D), n = hiss(seed), bend = t => 1.35 - .75 / (1 + Math.exp(-(t - .15) / .028)); puff(out, n, 0, D, t => hump(.34, .42)(t) ** 1.6, 1150, 1.2, bend); puff(out, n, 0, D, t => .5 * hump(.30, .46)(t) ** 2, 3000, .7, bend); sing(out, 0, D, t => 210 * bend(t), t => .10 * hump(.34, .42)(t) ** 2); return finish(out, .05); }
function* jump() { const D = .26, out = blank(D), n = hiss(8); puff(out, n, 0, .06, t => .8 * hit(.002, .012)(t), 1300, .6); ring(out, 128, .4, .02, 0, .001); puff(out, n, .01, .24, t => .7 * hump(.22, .3)(t), 520, 1, t => 1 + 5.2 * t); sing(out, .012, .2, t => 240 + 1050 * t, t => .055 * hump(.2, .35)(t)); return finish(out, .04); }
function* land(hard, seed) {
  const out = blank(hard ? .34 : .22), n = hiss(seed), d = dice(seed);
  ring(out, hard ? 72 : 92, 1, hard ? .042 : .022, 0, .0015); ring(out, hard ? 131 : 158, .5, .02, 0, .001); puff(out, n, 0, .06, t => (hard ? 1.1 : .7) * hit(.001, .009)(t), 620, .6); puff(out, n, .013, .09, t => (hard ? .9 : .7) * hit(.003, .018)(t), 1700, .5);
  if (hard) { puff(out, n, .002, .05, t => .8 * hit(.0008, .007)(t), 2600, .6); for (let i = 0; i < 9; i++) puff(out, n, d(.05, .24), .02, t => .22 * hit(.0008, .004)(t), d(2200, 4600), 1.4); }
  new Filter('low', 6000, .55).over(out); return finish(out, .04);
}
/** Two trouser legs and a tray's worth of confidence, along the tarmac. */
function* slide() {
  const D = .62, out = blank(D), n = hiss(14), d = dice(15), s = t => (t < .03 ? t / .03 : Math.exp(-(t - .03) / .26)) * (1 - (t / D) ** 3);
  puff(out, n, 0, D, s, 1050, .6, t => 1.15 - .5 * t); yield; puff(out, n, 0, D, t => .45 * s(t), 2900, .7, t => 1.1 - .5 * t);
  for (let i = 0; i < 46; i++) { const t = d(0, .55); puff(out, n, t, .012, u => .5 * s(t) * hit(.0006, .0028)(u), d(1500, 4200), 2); }
  ring(out, 96, .5, .03, 0, .002); new Filter('low', 6200, .55).over(out); return finish(out, .06);
}

// --- coffee -----------------------------------------------------------------------------------------------------

/** One lap of coffee against the wall of a mug: a soft push of liquid, two or three bubbles, the mug humming along. */
function* lap(seed) {
  const D = .30, out = blank(D), n = hiss(seed), d = dice(seed + 1), f = d(330, 470);
  puff(out, n, 0, D, t => .75 * hump(.17, .3)(t), 560, 1.1, t => 1 + 2.2 * t); puff(out, n, .01, .2, t => .16 * hump(.12, .35)(t), 1900, .8); yield;
  bubble(out, .015, f, .55, .030, .22); bubble(out, d(.05, .08), f * d(1.45, 1.9), .34, .019, .25); bubble(out, d(.09, .13), f * d(2.1, 2.9), .17, .012, .3);
  new Filter('peak', 830, 2.2, 4).over(out); new Filter('low', 3400, .6).over(out); return finish(out, .06);
}
/** Coffee leaving the mug, a mouthful at a time. */
function* glug(seed) {
  const out = blank(.30), n = hiss(seed), d = dice(seed + 1), f = d(215, 300); bubble(out, .0, f, 1, .040, .55); bubble(out, d(.075, .095), f * d(1.15, 1.35), .7, .032, .5); bubble(out, .02, f * 2.3, .22, .02, .4);
  puff(out, n, .01, .16, t => .30 * hump(.14, .3)(t), 1300, .8); for (let i = 0; i < 4; i++) bubble(out, d(.12, .24), d(1100, 2300), d(.06, .14), d(.006, .012), .3); return finish(out, .05);
}
/** …and arriving somewhere else. size 0 drips, 1 a splash, 2 the lot. */
function* splat(size, seed) {
  const D = .28 + size * .22, out = blank(D), n = hiss(seed), d = dice(seed + 1), low = 1 - size * .16;
  puff(out, n, 0, .1 + size * .06, t => hit(.0016, .016 + size * .012)(t), 760 * low, .5); puff(out, n, .002, .2 + size * .1, t => (.34 + .1 * size) * hit(.003, .028 + size * .018)(t), 2700, .5); yield;
  bubble(out, .004, 310 * low, .6 + size * .2, .022 + size * .01, .5);
  for (let i = 0; i < 7 + size * 11; i++) { const t = d(.02, .16 + size * .28) ** 1.15; bubble(out, t, d(700, 3100), d(.07, .24) * (1 - t / D), d(.005, .014), .3); }
  new Filter('low', 5600, .55).over(out); return finish(out, .05);
}
/** Coffee kisses the rim: the mug answers with one small clear note (rendered on C7). */
function* tink() { const f = hz(96), out = blank(.5), n = hiss(77); strike(out, 0, [[f * .9985, .8, .085], [f * 1.0015, .8, .07], [f * 2.31, .36, .034], [f * 3.94, .16, .016]]); puff(out, n, 0, .01, t => .3 * hit(.0004, .0014)(t), 5200, .8); return finish(out, .1); }
/** A refill. The note of the pouring climbs because the air left in the mug gets shorter. */
function* pour(dur, seed) {
  const out = blank(dur + .25), n = hiss(seed), d = dice(seed + 1), fill = t => 1 + 1.25 * (t / dur) ** 1.4, s = t => Math.min(1, t / .06) * Math.min(1, Math.max(0, (dur - t) / .09));
  puff(out, n, 0, dur, s, 430, 3.2, fill); yield; puff(out, n, 0, dur, t => .42 * s(t), 1150, 1.4, fill); puff(out, n, 0, dur, t => .15 * s(t), 3400, .6); yield;
  for (let t = .02; t < dur; t += d(.007, .030)) bubble(out, t, d(420, 980) * fill(t), d(.10, .38), d(.010, .024), .35);
  bubble(out, dur + .03, 980, .55, .024, .4); bubble(out, dur + .12, 1240, .3, .018, .4); new Filter('low', 5200, .55).over(out); return finish(out, .05);
}
function* drop() { const out = blank(.6), n = hiss(3); puff(out, n, 0, .012, t => .25 * hit(.0005, .002)(t), 2600, .8); bubble(out, .012, 870, 1, .036, .42); bubble(out, .105, 1390, .30, .020, .4); ring(out, hz(84), .10, .16, .012, .004); return finish(out, .15); }

// --- found things -----------------------------------------------------------------------------------------------

/** A coffee bean, played like a very small marimba. */
function* bean(m) { const f = hz(m), out = blank(.42), n = hiss(m); ring(out, f, 1, .092, 0, .0006); ring(out, f * 3.97, .26, .026); ring(out, f * 9.4, .10, .008); puff(out, n, 0, .012, t => .5 * hit(.0004, .0022)(t), 3300, .8); return finish(out, .1); }
const LID = [[870, .8, .012], [1660, 1, .010], [2540, .6, .007], [3700, .4, .005], [255, .9, .018]];
function* lid(how) {
  const out = blank(how === 'knock' ? .75 : .2), n = hiss(29), d = dice(30);
  if (how === 'on') { strike(out, 0, LID, .5, .86); puff(out, n, 0, .02, t => .4 * hit(.0005, .003)(t), 2500, .6); strike(out, .046, LID, 1, 1.05); puff(out, n, .046, .03, t => .8 * hit(.0005, .004)(t), 3100, .6); }
  if (how === 'off') { sing(out, .012, .06, t => 210 + 6500 * t, hump(.05, .3)); strike(out, 0, LID, .8, 1.12); puff(out, n, 0, .05, t => .5 * hit(.0006, .008)(t), 1900, .6); }
  if (how === 'knock') { let t = 0, gap = .15; for (let i = 0; i < 13; i++) { strike(out, t, LID, .95 * .87 ** i, d(.94, 1.06) * (1 + i * .012)); puff(out, n, t, .012, u => .4 * .85 ** i * hit(.0005, .003)(u), 2800, .7); t += gap; gap = Math.max(.022, gap * .79); } }   // spinning down on the tarmac, like a coin
  return finish(out, .04);
}
/** The mug turns into a donut. Topologically nothing has happened, but you can hear it (rendered on G3). */
function* boing() { const f = hz(55), D = .95, out = blank(D), w = p => Math.sin(p) + .42 * Math.sin(2 * p + .6) + .2 * Math.sin(3 * p) + .07 * Math.sin(5 * p); sing(out, 0, D, t => f * (1 + .30 * Math.exp(-t / .24) * Math.sin(TAU * (14.5 - 5 * t) * t) + .5 * Math.exp(-t / .018)), t => (t < .004 ? t / .004 : Math.exp(-t / .25)), w); new Filter('low', 2600, .7).over(out); return finish(out, .12); }
function* unboing() { const D = .24, out = blank(D); sing(out, 0, D, t => 150 + 420 * Math.exp(-t / .045), t => (t < .004 ? t / .004 : Math.exp(-t / .06)), p => Math.sin(p) + .3 * Math.sin(2 * p)); bubble(out, .11, 640, .4, .018, .5); return finish(out, .05); }

// --- crashes, by what the thing is made of ------------------------------------------------------------------------

function* metal(big, seed) {
  const out = blank(big ? 1.05 : .8), n = hiss(seed), d = dice(seed), N = big ? 26 : 13;
  ring(out, big ? 63 : 118, big ? 1.5 : .8, big ? .06 : .03, 0, .001); puff(out, n, 0, .12, t => (big ? 1.5 : .8) * hit(.0014, .02)(t), 430, .5); yield;
  for (let i = 0; i < N; i++) { const f = (big ? 155 : 390) * 2 ** (i / N * 3.9 + d(-.1, .1)); ring(out, f, d(.10, .32) / (1 + (f / 1900) ** 2), (big ? .20 : .27) * (500 / f) ** .4 * d(.6, 1.3), 0, .0008, d(0, 6)); }
  yield; if (big) for (let i = 0; i < 6; i++) { const t = .10 + d(0, .42), q = d(.8, 1.4); strike(out, t, [[940 * q, .16, .022], [1730 * q, .13, .016], [2620 * q, .08, .010]], 1 - t); }
  new Filter('low', 4600, .6).over(out); return finish(out, .12);
}
/** The hubcap nobody will come back for. */
function* hubcap() { const out = blank(1.25), d = dice(5); let t = 0, gap = .135; for (let i = 0; t < 1.1; i++) { strike(out, t, [[1240, .5, .05], [1985, .36, .035], [3120, .2, .02]], .8 * (1 - t / 1.25), 1 + .05 * d(-1, 1)); ring(out, 415, .3 * (1 - t / 1.25), .03, t); t += gap; gap = Math.max(.024, gap * .875); if (i % 4 === 0) yield; } new Filter('low', 4800, .6).over(out); return finish(out, .1); }
function* plastic(seed) { const out = blank(.72), n = hiss(seed), d = dice(seed); let t = 0, a = 1; for (let i = 0; i < 6; i++) { const q = d(.88, 1.14); strike(out, t, [[305 * q, 1, .022], [612 * q, .55, .016], [1040 * q, .3, .010], [1770 * q, .13, .006]], a); puff(out, n, t, .02, u => .5 * a * hit(.0006, .004)(u), 1500, .7); t += [.085, .12, .105, .085, .066][i] ?? .05; a *= .66; } return finish(out, .06); }
function* wood(seed) { const out = blank(.85), n = hiss(seed), d = dice(seed); for (let i = 0; i < 9; i++) { const t = i ? d(.02, .6) : 0, q = d(.72, 1.5), a = i ? d(.25, .6) * (1 - t) : 1; strike(out, t, [[236 * q, 1, .026], [548 * q, .7, .018], [987 * q, .45, .012], [1620 * q, .28, .008]], a); puff(out, n, t, .02, u => .6 * a * hit(.0007, .004)(u), 1900, .6); } new Filter('low', 4800, .6).over(out); return finish(out, .08); }
function* soft(seed) { const out = blank(.7), n = hiss(seed), d = dice(seed); ring(out, 79, 1, .05, 0, .003); puff(out, n, 0, .22, t => 1.1 * hit(.005, .045)(t), 340, .5); yield; for (let i = 0; i < 60; i++) { const t = d(0, 1) ** 1.6 * .55; puff(out, n, t, .014, u => .30 * (1 - t / .6) * hit(.0008, .003)(u), d(1600, 4400), 1.5); } new Filter('low', 5000, .6).over(out); return finish(out, .08); }
function* stone(seed) { const out = blank(.5), n = hiss(seed), d = dice(seed); strike(out, 0, [[182, 1, .022], [431, .7, .013], [890, .4, .008]]); puff(out, n, 0, .05, t => hit(.0008, .008)(t), 900, .5); for (let i = 0; i < 8; i++) { const t = d(.04, .36), q = d(.8, 1.6); strike(out, t, [[1150 * q, .2, .006], [2200 * q, .13, .004]], 1 - t * 2); } return finish(out, .06); }
function* cloth(seed) { const out = blank(.75), n = hiss(seed), d = dice(seed); let t = 0; for (let i = 0; i < 6; i++) { const a = [1, .8, .62, .42, .28, .16][i]; puff(out, n, t, .12, u => a * hit(.007, .020)(u), d(330, 520), .6); puff(out, n, t + .004, .09, u => .3 * a * hit(.004, .012)(u), d(1700, 2600), .7); t += .062 + .013 * i; } yield; puff(out, n, 0, .5, t => .22 * hump(.45, .25)(t), 2700, .6); return finish(out, .08); }
function* splash(seed) { const out = blank(.85), n = hiss(seed), d = dice(seed); puff(out, n, 0, .5, hit(.007, .075), 1050, .45); puff(out, n, .006, .5, t => .55 * hit(.012, .10)(t), 3300, .5); yield; bubble(out, .008, 260, .8, .035, .5); for (let i = 0; i < 34; i++) { const t = d(0, 1) ** 1.4 * .66; bubble(out, t, d(600, 2900), d(.06, .26) * (1 - t), d(.005, .015), .3); } new Filter('low', 6200, .55).over(out); return finish(out, .1); }
/** A big pane takes a shoulder: it flexes, it sings, it does not break. Everyone breathes out. (Rendered on C6.) */
function* pane() {
  const D = 1.7, out = blank(D), n = hiss(55), f = hz(84), wob = t => 1 + .55 * Math.exp(-t / .5) * Math.sin(TAU * (8.5 - 1.4 * t) * t);
  sing(out, 0, D, t => 74 * (1 + .10 * Math.sin(TAU * 8 * t) * Math.exp(-t / .4)), t => .8 * hit(.004, .26)(t) * Math.abs(wob(t))); yield;
  for (const [r, a, t] of [[1, 1, .62], [1.4983, .55, .5], [2, .42, .42], [2.9966, .22, .28], [3.7755, .13, .2]]) { const buf = blank(D); ring(buf, f * r * .999, a * .27, t, 0, .003); ring(buf, f * r * 1.001, a * .27, t * .95, 0, .003); for (let i = 0; i < buf.length; i += 1) out[i] += buf[i] * wob(i / RATE); yield; }
  puff(out, n, 0, .05, hit(.001, .01), 700, .6); return finish(out, .3);
}
function* flutter(seed) { const out = blank(1.25), n = hiss(seed), d = dice(seed); for (let b = 0; b < 5; b++) { let t = d(0, .12), rate = d(9.5, 13); const f = d(850, 1700); for (let i = 0; t < 1.05; i++) { const a = (1 - t / 1.1) * (i ? .8 : 1) * d(.7, 1); puff(out, n, t, .06, u => a * hit(.006, .011)(u), f, .7); puff(out, n, t + .012, .03, u => .22 * a * hit(.002, .006)(u), f * 2.6, .8); t += 1 / rate; rate *= .985; } yield; } new Filter('low', 4600, .6).over(out); return finish(out, .15); }
/** A pigeon who would like to speak to somebody about this. */
function* coo() { const out = blank(.8), n = hiss(2); for (const [t, d, f] of [[0, .16, 395], [.21, .42, 440]]) sing(out, t, d, u => f * (1 + .10 * hump(d, .45)(u)), u => hump(d, .35)(u) * (1 + .5 * Math.sin(TAU * 23 * u)), p => Math.sin(p) + .13 * Math.sin(2 * p)); puff(out, n, .2, .4, t => .08 * hump(.4, .4)(t), 900, 1); return finish(out, .1); }
function* honk(two, seed) {
  const d = dice(seed), out = blank(two ? .56 : .34), beak = () => [[1130, 1, 210], [2240, .62, 300], [3280, .30, 380], [480, .30, 200]];
  const one = (at, dur, f) => throat(out, at, dur, t => f * (.82 + .24 * Math.min(1, t / .035) - .16 * (t / dur) ** 2 + .02 * Math.sin(TAU * 31 * t)), t => hump(dur, .22)(t) ** .7, beak, .35, 4400);
  if (two) { yield* one(0, .15, d(385, 420)); yield* one(.21, .27, d(430, 470)); } else yield* one(0, .27, d(400, 460));
  puff(out, hiss(seed + 4), 0, .4, t => .05 * hump(.3, .3)(t), 1700, .8); new Filter('low', 3600, .6).over(out); return finish(out, .05);
}
/** Rubber remembering that it is rubber. */
function* squeak(seed) { const D = .44, out = blank(D), d = dice(seed), hop = [d(640, 760), d(980, 1180), d(820, 960), d(1250, 1420)]; const f = t => { const x = t / D * 4, i = Math.min(3, x | 0), k = Math.min(1, (x - i) * 5); return (i ? hop[i - 1] + (hop[i] - hop[i - 1]) * k : hop[0] * (.8 + .2 * k)) * (1 + .03 * Math.sin(TAU * 34 * t)); }; sing(out, 0, D, f, t => hump(D, .35)(t) * (1 + .45 * Math.sin(TAU * 57 * t)), p => Math.sin(p) + .5 * Math.sin(2 * p + .5) + .28 * Math.sin(3 * p) + .12 * Math.sin(4 * p)); ring(out, 118, .9, .05, 0, .003); ring(out, 236, .3, .03, 0, .002); new Filter('low', 3300, .6).over(out); return finish(out, .06); }
/** A tuba, interrupted (rendered on B flat 1). */
function* blat() { const D = .72, f = hz(34), out = blank(D), n = hiss(4); yield* throat(out, 0, D, t => f * (1 + .05 * Math.exp(-t / .03) * Math.sin(TAU * 27 * t) - .03 * Math.max(0, t - .3) ** 1.2), t => hit(.018, .30)(t) * (1 + .25 * Math.exp(-t / .05) * Math.sin(TAU * 38 * t)), t => [[175, 1, 130], [390, .9, 220], [700, .45 + .4 * Math.exp(-t / .12), 320], [1300, .16 + .3 * Math.exp(-t / .07), 500]], .25, 3400); puff(out, n, 0, .08, t => .25 * hit(.003, .015)(t), 600, .6); return finish(out, .15); }
function* boom() { const out = blank(1.0), n = hiss(6); for (const [r, a, t] of [[1, 1, .24], [1.59, .45, .13], [2.14, .30, .09], [2.65, .18, .07], [3.5, .13, .05]]) sing(out, 0, .95, u => 61 * r * (1 + .10 * Math.exp(-u / .03)), u => a * hit(.002, t)(u)); puff(out, n, 0, .06, t => .9 * hit(.0012, .009)(t), 820, .6); puff(out, n, .03, .4, t => .07 * hit(.01, .10)(t), 3600, .6); return finish(out, .2); }
/** An upright piano meets a barista: eleven keys, one forearm, and the pedal was down. (Rendered on C.) */
function* slam() {
  const D = 2.1, out = blank(D), n = hiss(9), d = dice(10);
  for (const m of [36, 43, 46, 47, 48, 50, 52, 53, 55, 57, 60]) { const f = hz(m) * d(.9988, 1.0012), a = d(.6, 1), at = d(0, .012); for (let k = 1; k <= 14 && f * k < 4200; k++) ring(out, f * k * Math.sqrt(1 + 4e-4 * k * k), a / k ** 1.05 * Math.exp(-f * k / 2300), 1.05 / (1 + f * k / 420), at, .0008, k * m); yield; }
  puff(out, n, 0, .09, hit(.0015, .014), 330, .5); ring(out, 84, 1.2, .05); ring(out, 128, .6, .04); new Filter('low', 4200, .6).over(out); return finish(out, .5);
}

/** Somebody says "oh". No words, no harm done. */
function* oh(f, seed, size, shut) {
  const D = shut ? .27 : .36, out = blank(D + .04), n = hiss(seed), rise = t => 1 + .42 * hump(.30, .36)(t) - .10 * t / D, l = t => (1 - Math.exp(-t / .010)) * (shut ? 1 - Math.min(1, t / D) ** 5 : Math.exp(-Math.max(0, t - .12) / .085));
  // the mouth opens from "uh" to "oh" and, for an "oop", closes again
  const mouth = t => { const o = hump(shut ? .24 : .5, .3)(t), c = shut ? Math.max(0, (t - .15) / .12) : 0; return [[(400 + 150 * o - 190 * c) * size, 1, 75], [(820 + 130 * o - 260 * c) * size, .62, 95], [2480 * size, .13, 150], [3400 * size, .07, 220]]; };
  yield* throat(out, .012, D, t => f * rise(t) * (1 + .008 * Math.sin(TAU * 6.5 * t)), l, mouth, .62, 4600);
  puff(out, n, 0, .09, t => .16 * hit(.003, .018)(t), 900 * size, .8); puff(out, n, .01, D, t => .05 * l(t), 2300, .7); return finish(out, .04);
}

// --- the city ---------------------------------------------------------------------------------------------------

/** Two reeds in a tin box. Rendered on A4 (car) and A3 (lorry); a real horn plays two of them at once, and so do we. */
function* klaxon(m) { const D = 1.5, out = blank(D), f = hz(m), low = m < 60; yield* throat(out, 0, D, () => f, t => (1 - Math.exp(-t / .012)) * (1 - .1 * t), () => (low ? [[430, .8, 260], [880, 1, 280], [1700, .5, 420]] : [[560, .7, 260], [1270, 1, 330], [2350, .42, 420]]), .3, 4200); puff(out, hiss(12), 0, .03, t => .1 * hit(.002, .01)(t), 1500, .6); new Filter('low', low ? 2200 : 3000, .6).over(out); return finish(out, .05); }
/** A thumb on a bicycle bell: tring, tring (rendered on C7, overtones cut to fit a chord). */
function* tring() { const out = blank(1.35), f = hz(96); for (const g of [0, .33]) for (let i = 0; i < 5; i++) strike(out, g + i * .050, [[f * .9985, .75, .20], [f * 1.0015, .75, .18], [f * 2, .30, .08], [f * 2.9966, .16, .045], [f * .5, .10, .05]], [.6, .8, 1, .8, .7][i]); yield; return finish(out, .3); }
/** A church bell. Real ones carry a minor third in their voice, so this one is tuned to the hundredth of a semitone (rendered on C5). */
function* chime() { const out = blank(4.6), f = hz(72), et = n => 2 ** (n / 12); for (const [r, a, t] of [[.5, .55, 1.9], [1, .8, 1.5], [et(3), .55, 1.05], [et(7), .28, .8], [2, 1, .95], [et(16), .20, .45], [et(19), .30, .42], [4, .16, .22]]) { ring(out, f * r * .9997, a * .7, t, 0, .002); ring(out, f * r * 1.0003, a * .7, t * .95, 0, .002); yield; } puff(out, hiss(33), 0, .03, t => .2 * hit(.001, .006)(t), 1900, .7); return finish(out, .8); }
function* rain() { const D = 3.6, out = blank(D), n = hiss(101), d = dice(102); puff(out, n, 0, D, () => .55, 2600, .35); yield; puff(out, n, 0, D, () => .5, 6200, .5); yield; puff(out, n, 0, D, () => .30, 620, .5); yield; for (let i = 0; i < 330; i++) { bubble(out, d(0, D), d(1300, 4300), d(.05, .4) ** 1.6 * 1.5, d(.002, .006), .1); if (i % 40 === 0) yield; } return finish(loop(out, .5), 0); }
/** The far-off hum that means a city is awake: tyres, engines, somebody's air conditioning. */
function* traffic() { const D = 7, out = blank(D), n = hiss(111), d = dice(112), a = [d(0, 6), d(0, 6), d(0, 6)], sway = (t, k) => 1 + .35 * Math.sin(TAU * (k + 1) * t / 6.4 + a[k]); puff(out, n, 0, D, t => sway(t, 0), 105, .5); yield; puff(out, n, 0, D, t => .62 * sway(t, 1), 270, .5); yield; puff(out, n, 0, D, t => .20 * sway(t, 2), 900, .5); yield; for (let i = 0; i < 3; i++) { const t0 = d(.2, 3.6), w = d(2, 2.9); puff(out, n, t0, w, t => .5 * hump(w, .5)(t) ** 2, d(420, 700), .8, t => 1.12 - .24 * t / w); yield; } return finish(loop(out, .6), 0); }
function* wind() { const D = 3.4, out = blank(D), n = hiss(121); puff(out, n, 0, D, t => 1 + .3 * Math.sin(TAU * t / 3 * 2), 420, .6); yield; puff(out, n, 0, D, t => .3 + .1 * Math.sin(TAU * t / 3 * 3 + 1), 1500, .6); yield; return finish(loop(out, .4), 0); }
function* gust() { const D = 2.0, out = blank(D), n = hiss(131), s = t => hump(D, .36)(t) ** 1.5; puff(out, n, 0, D, s, 380, .7, t => .7 + .9 * s(t)); yield; puff(out, n, 0, D, t => .36 * s(t), 980, 5, t => .75 + .5 * s(t) + .05 * Math.sin(TAU * 1.7 * t)); yield; puff(out, n, 0, D, t => .18 * s(t), 2600, .6); return finish(out, .2); }

export const FOLEY = {
  jump: () => jump(), landS0: () => land(false, 51), landS1: () => land(false, 52), landH0: () => land(true, 53), landH1: () => land(true, 54), slide: () => slide(), whoosh0: () => whoosh(61), whoosh1: () => whoosh(62), pass0: () => pass(63), pass1: () => pass(64),
  tink: () => tink(), drop: () => drop(), pourLong: () => pour(1.15, 71), pourShort: () => pour(.55, 72), splat0: () => splat(0, 81), splat1: () => splat(1, 82), splat2: () => splat(2, 83),
  bean76: () => bean(76), bean84: () => bean(84), bean92: () => bean(92), lidOn: () => lid('on'), lidOff: () => lid('off'), lidKnock: () => lid('knock'), boing: () => boing(), unboing: () => unboing(),
  metalS: () => metal(false, 201), metalL: () => metal(true, 202), hubcap: () => hubcap(), plastic0: () => plastic(211), plastic1: () => plastic(212), wood0: () => wood(221), wood1: () => wood(222), soft0: () => soft(231), stone0: () => stone(241), cloth0: () => cloth(251), splash0: () => splash(261), splash1: () => splash(262), pane: () => pane(),
  flutter0: () => flutter(271), coo: () => coo(), honk0: () => honk(false, 281), honk1: () => honk(true, 282), squeak0: () => squeak(291), squeak1: () => squeak(292), blat: () => blat(), boom: () => boom(), slam: () => slam(),
  oh0: () => oh(128, 301, .95, false), oh1: () => oh(232, 302, 1.12, false), oh2: () => oh(168, 303, 1, true), oh3: () => oh(275, 304, 1.2, true),
  klaxon57: () => klaxon(57), klaxon69: () => klaxon(69), tring: () => tring(), chime: () => chime(), rain: () => rain(), traffic: () => traffic(), wind: () => wind(), gust: () => gust(),
};
for (let i = 0; i < 4; i++) { FOLEY['step' + i] = () => step(401 + i, 'dry'); FOLEY['cobble' + i] = () => step(411 + i, 'cobble'); FOLEY['wet' + i] = () => step(421 + i, 'wet'); }
for (let i = 0; i < 5; i++) FOLEY['lap' + i] = () => lap(431 + i); for (let i = 0; i < 3; i++) FOLEY['glug' + i] = () => glug(441 + i);
