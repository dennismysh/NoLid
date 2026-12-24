// Four musicians. Each writes one bar at a time, a moment before it is played, knowing the chords ahead and what
// the others have already decided. Positions are in quarter notes from the bar line; one quarter is one footfall.
//
// A bar: { meter, idx, last, feel, chords, chordAt(q), next, busy, loose, energy, swing, lead, rest }
//   feel   two (in two), walk (in four), even (straight, double-time brushes), cross (threes against fours), three (a waltz)
//   busy   0..1, from the logistic map: how much happens in this bar        loose  0..1, how far the city is out of step
// They write with put(who, q, what, length, loudness, how).
import { mod12, voicing } from './theory.js';
import { read, FILLS } from './tune.js';
import { clamp } from '../core/rng.js';

const LOW = 28, HIGH = 51;
export class Bassist {
  constructor(rng) { this.rng = rng; this.at = 38; this.goal = 0; this.skips = []; }
  /** The nearest comfortable octave of a pitch class. */
  reach(pc, from = this.at) { let best = 0, c = 1e9; for (let m = LOW + mod12(pc - LOW); m <= HIGH; m += 12) { const d = Math.abs(m - from) + Math.abs(m - 38) * .45 + (m > 48 ? 5 : 0) + (m < 30 ? 2 : 0); if (d < c) { c = d; best = m; } } return best; }
  play(b, put) {
    this.skips.length = 0; const f = b.feel, R = this.rng, c = b.chords[0], start = this.goal && mod12(this.goal) === c.root ? this.goal : this.reach(c.root), to = this.reach(b.next.root, start); let n = [];
    if (b.rest) { put('bass', 0, start, 1.6, .74, ''); this.at = start; this.goal = to; return; }
    if (f === 'walk' || f === 'even') n = this.walk(b, start, to, b.meter).map((m, i) => [i, m, .93, i & 1 ? .80 : .74]);
    else if (f === 'cross') n = R.chance(.55) ? this.walk(b, start, to, b.meter).map((m, i) => [i, m, .9, .76]) : [[0, start, 1.4, .82], [1.5, this.stand(b.chordAt(1.5), start), 1.35, .74], [3, this.lean(b, start, to), .9, .78]];
    else if (f === 'three') n = this.inThree(b, start, to);
    else n = this.inTwo(b, start, to);
    // the little skips that keep a line walking: a dead note or a bounce just before the next beat
    if (f !== 'three') for (const x of n.slice()) if (x[2] < 1.2 && x[0] < b.meter - 1 && R.chance(.03 + .20 * b.busy * (f === 'two' ? .4 : 1))) { n.push([x[0] + b.swing, R.chance(.6) ? 0 : x[1], .25, .5]); this.skips.push(Math.round(x[0] * 2) + 1); }
    for (const [q, m, len, v] of n) put('bass', q, m || 'ghost', len, v * R.range(.95, 1.04), '');
    const l = n.filter(x => x[1]).sort((x, y) => x[0] - y[0]); this.at = l[l.length - 1][1]; this.goal = to;
  }
  inTwo(b, start, to) {
    const R = this.rng, half = b.chordAt(2), second = half !== b.chords[0] ? this.reach(half.root, start) : this.stand(half, start), n = [[0, start, 1.88, .82]], roll = R.next();
    if (b.idx % 4 === 3 || roll < .10 + .34 * b.busy) { n.push([2, second, .95, .76], [3, this.lean(b, second, to), .92, .76]); }                // walk into the next bar
    else if (roll > .62 && b.busy > .3) { n[0][2] = 1.45; n.push([1 + b.swing, this.stand(b.chordAt(1), start, true), .4, .62], [2, second, 1.85, .78]); this.skips.push(3); }
    else if (roll > .5) { n.push([2, second, 1.5, .76], [3 + b.swing, this.lean(b, second, to), .34, .64]); this.skips.push(7); }
    else n.push([2, second, 1.86, .76]);
    return n;
  }
  inThree(b, start, to) {
    const R = this.rng, c = b.chordAt(2); if (R.chance(.25 + .35 * b.busy)) return this.walk(b, start, to, 3).map((m, i) => [i, m, .93, i ? .72 : .84]);
    return R.chance(.65) ? [[0, start, 1.9, .84], [2, c !== b.chords[0] ? this.reach(c.root, start) : R.chance(.5) ? this.lean(b, start, to) : this.stand(c, start), .9, .72]] : [[0, start, 2.85, .84]];
  }
  /** Another note of the chord to stand on: the fifth if it is close, else the octave or the third. */
  stand(c, from, near) { const R = this.rng, k = c.k.tones, want = near ? [k[2] ?? k[1], k[1]] : [k[2] ?? 0, k[2] ?? 0, 0, k[1]]; for (let t = 0; t < 6; t++) { const pc = mod12(c.root + R.pick(want)); for (const m of [from - mod12(from - pc), from + mod12(pc - from)].sort((x, y) => Math.abs(x - 38) - Math.abs(y - 38))) if (m !== from && m >= LOW && m <= 47) return m; } return from >= 40 ? from - 12 : from + 12; }
  /** The note before a new root: a semitone off, a scale step off, or its dominant. */
  lean(b, from, to) { const R = this.rng, c = b.chordAt(b.meter - 1), o = []; for (const [d, w] of [[-1, 2.6], [1, 2.2], [-2, 1.6], [2, 1.6], [7, 1], [-5, 1.3]]) { const m = to + d; if (m < LOW || m > HIGH || m === from) continue; o.push([m, w * (Math.abs(d) === 1 ? 1 : c.has(c.scale, m) ? 1 : .3) * Math.exp(-Math.abs(m - from) * .10)]); } return o.length ? R.weighted(o, x => x[1])[0] : to - 1; }
  /** A walking line from here to there: the cheapest path through chord tones and scale steps, with a different idea of cheap each time. */
  walk(b, start, to, n) {
    const R = this.rng, W = HIGH - LOW + 1, cost = Array.from({ length: n }, () => new Float64Array(W).fill(1e6)), from = Array.from({ length: n }, () => new Int8Array(W)), taste = new Float64Array(12).map(() => R.next() * 1.1), drift = (to - start) / n; cost[0][start - LOW] = 0;
    for (let i = 1; i < n; i++) {
      const c = b.chordAt(i), fresh = c !== b.chordAt(i - 1), end = i === n - 1;
      for (let p = 0; p < W; p++) {
        const m = LOW + p, pc = mod12(m), step = Math.abs(m - to); let u = taste[(pc + i) % 12] + Math.abs(m - (start + drift * i)) * .07 + (m > 48 ? 1.5 : 0);
        if (fresh) u += pc === c.root ? 0 : c.has(c.tones, m) ? 2.2 : 9; else if (i % 2 === 0) u += c.has(c.tones, m) ? 0 : c.has(c.warm, m) ? .9 : 3.4; else u += c.has(c.good, m) ? .35 : c.has(c.scale, m) ? .5 : 1.7;
        if (end) u += step === 1 ? -.7 : step === 2 ? .1 : step === 0 ? 3 : step === 5 || step === 7 ? .5 : step < 5 ? 1.4 : 2.4;
        for (let k = 0; k < W; k++) { const d = Math.abs(p - k); const t = cost[i - 1][k] + (d === 0 ? 2.6 : d < 3 ? 0 : d < 5 ? .55 : d === 5 ? .9 : d === 7 ? 1.1 : d === 6 ? 2.8 : d < 10 ? 2 : d === 12 ? 1.5 : 6); if (t + u < cost[i][p]) { cost[i][p] = t + u; from[i][p] = k; } }
      }
    }
    let p = 0; for (let k = 0; k < W; k++) if (cost[n - 1][k] < cost[n - 1][p]) p = k; const line = []; for (let i = n - 1; i >= 0; i--) { line.unshift(LOW + p); p = from[i][p]; } return line;
  }
}

export class Drummer {
  constructor(rng) { this.rng = rng; this.open = false; this.turn = 0; }
  play(b, put) {
    const R = this.rng, s = b.swing, M = b.meter, hot = .8 + .3 * b.energy, tap = (q, v, len = 0) => put('drums', q, 'tap' + R.int(3), len, v * hot, ''), brush = (q, v) => put('drums', q, 'swirl' + (this.turn = (this.turn + 1) % 3), 1, v, ''), hit = (w, q, v) => put('drums', q, w, 0, v * hot, '');
    if (this.open) { hit('kick', 0, .5); hit('ride0', 0, .72); this.open = false; }
    if (b.rest) { hit('chick0', 1, .4); return; }                                      // everybody out: for a few steps the runner is the whole rhythm section
    const f = b.feel, fill = b.last ? .55 + .4 * b.loose : b.idx % 4 === 3 ? .16 + .45 * b.loose : .22 * b.loose * b.busy, end = R.chance(fill) ? M - (b.last && b.busy > .4 ? 2 : 1) : M;
    for (let q = 0; q < M; q++) {
      const back = M === 3 ? q === 1 : (q & 1) === 1, over = q >= end;
      if (f === 'two' || f === 'three' || !(q & 1)) brush(q, (back ? .40 : .33) * (f === 'walk' || f === 'cross' ? .75 : f === 'even' ? .5 : 1));
      if (over) continue;
      hit('kick', q, f === 'two' || f === 'three' ? (q === 0 ? .34 : q === 2 && M === 4 ? .22 : 0) : .15 + (q === 0 ? .1 : 0));
      if (back) { hit('chick' + (q >> 1 & 1), q, .42); tap(q, f === 'walk' || f === 'cross' ? .30 : .46); }
      if (f === 'two' && back && R.chance(.16 + .5 * b.busy)) tap(q + s, .16 + .1 * R.next());
      if (f === 'walk' || f === 'three') { hit('ride' + (q & 1), q, back ? .52 : .40); if (back ? R.chance(.9) : R.chance(.12 + .25 * b.busy)) hit('ride1', q + s, .27); if (R.chance(.42 * b.busy)) tap(q + (R.chance(.8) ? s : 0), R.range(.14, .32)); }
      if (f === 'even') { for (let k = 0; k < 4; k++) if (k % 2 === 0 || R.chance(.45 + .5 * b.busy)) hit('shaker' + (k & 1), q + k / 4, [.42, .15, .26, .18][k] * (back ? 1.25 : 1)); if (R.chance(.25 + .4 * b.busy)) tap(q + R.pick([.5, .75, .25]), R.range(.13, .24)); }
    }
    if (f === 'even') { hit('kick', 1.5, .24); if (b.busy > .35) hit('kick', 3.5, .2); if (R.chance(.5)) hit('rim', R.pick([1.5, 2.5, 3]), .3); hit('ride0', 0, .3); }
    if (f === 'cross') for (let e = (3 - b.slot0 % 3) % 3; e < end * 2; e += 3) { hit('ride0', e / 2, .5); if (R.chance(.35)) hit(R.chance(.5) ? 'tomLo' : 'tomHi', e / 2 + 1, .22); }      // three eighths at a time, straight over the bar line
    if (f === 'three' && R.chance(.3 + .3 * b.busy)) hit('kick', 1.5, .2);
    if (end < M) this.fill(b, end, tap, hit);
    if (b.last) { this.open = true; if (R.chance(.45)) put('drums', M, 'swell', 0, .34 + .15 * b.energy, 'swell'); }
  }
  /** A turn around the kit, in triplets or in swung eighths, always arriving on the one. */
  fill(b, from, tap, hit) {
    const R = this.rng, n = b.meter - from, three = R.chance(.45), div = three ? 3 : 2; let v = .24;
    for (let i = 0; i < n * div; i++) { const q = from + (three ? i / 3 : (i >> 1) + (i & 1 ? b.swing : 0)); if (R.chance(.24)) continue; v += .3 / (n * div); if (i > n * div * .55 && R.chance(.4)) hit(R.chance(.5) ? 'tomHi' : 'tomLo', q, v); else tap(q, v); }
  }
}

const COMP = {
  two:   ['x-------', 'x--x----', '..x-----', 'x-----x-', '.x------', '...x----', 'x---x---', '........', '..x---x-', 'x------x'],
  walk:  ['x..x....', '.x-.....', '...x-...', '..x...x.', '...x...x', 'x.....x-', '.....x--', '......x.', '.x..x-..', 'x..x..x.', '........', '.......x', '..xx....', 'x--x...x', '.x...x..'],
  even:  ['x.x..x.x', 'x..x..x.', '.x.x.xx.', 'x...x..x', '..x.x...', 'x.x-..x-', '........'],
  three: ['x-----', '..x-x-', 'x--x--', '.x--x-', '..x.x.', 'x-x---', '......', '.....x', '..x---'],
};
export class Pianist {
  constructor(rng) { this.rng = rng; this.hand = null; this.on = null; this.was = ''; this.bass = 38; }
  play(b, put, bassAt, skips) {
    const R = this.rng, M = b.meter, S = M * 2; if (b.rest) { this.grab(b.chords[0], 38, 99); this.roll(put, 0, this.hand, .5, .42, false); return; }
    // where the tune is, in eighths: 2 a new note, 1 still sounding, 0 room to talk
    const sung = new Uint8Array(S + 1); for (const n of b.lead) for (let j = 0; j < n.len; j++) { const k = n.slot + j; if (k >= 0 && k < S) sung[k] = j ? Math.max(sung[k], 1) : 2; }
    let pattern;
    if (b.feel === 'cross') { pattern = Array(S).fill('.'); for (let e = (3 - b.slot0 % 3) % 3; e < S; e += 3) pattern[e] = 'x'; pattern = pattern.join(''); }
    else {
      const pool = COMP[b.feel] || COMP.walk, want = (b.feel === 'two' || b.feel === 'three' ? .9 : 1.3) + 1.8 * b.busy - (b.lead.length > 3 ? .8 : 0);
      pattern = R.weighted(pool, p => { let c = 0, hits = 0; for (let i = 0; i < S; i++) if (p[i] === 'x') { hits++; c += sung[i] === 2 ? -.5 : sung[i] === 1 ? .25 : .6; if (skips.includes(i)) c -= .9; if (i === S - 1 || i === 3) c += .15; } if (p === this.was) c -= .7; return Math.exp(c - Math.abs(hits - want) * .9); });
    }
    this.was = pattern; const hits = read(pattern), sparse = b.lead.length === 0;
    for (const [i, len] of hits) {
      const odd = i & 1, q = (i >> 1) + (odd ? b.swing : 0), c = i === S - 1 ? b.next : b.chordAt((i + odd) / 2); let under = 99; const tune = []; for (const n of b.lead) if (n.midi && n.slot < i + Math.max(2, len) && n.slot + n.len > i) { under = Math.min(under, n.midi); tune.push(n.midi); }
      if (c !== this.on || R.chance(.5) || this.hand.some(m => tune.some(n => Math.abs(m - n) === 1 || n - m === 13))) this.grab(c, bassAt(q), under, tune);
      const long = len > 2, v = (long ? .42 : .47) * R.range(.9, 1.08) * (.85 + .3 * b.energy) * (sung[i] === 2 ? .82 : 1) * (sparse ? 1.08 : 1);
      this.roll(put, q, this.hand, long ? len / 2 : b.feel === 'two' ? .8 : len > 1 ? .7 : .34, v, long && b.feel !== 'even' && R.chance(.4));
    }
    // the tune takes a breath: say something short, high up, and get out of the way again
    if (b.energy > .04 && !sung[S - 1] && !sung[S - 2] && !sung[S - 3] && R.chance(.10 + .34 * b.busy)) { let m = R.int(5) + 72, d = R.sign(); for (const [i, len] of read(R.pick(FILLS[M]))) { if (sung[i]) continue; const c = b.chordAt(i / 2); m = clamp(c.near(c.warm, m, d), 69, 82); if (R.chance(.3)) d = -d; put('keys', (i >> 1) + (i & 1 ? b.swing : 0), m, len * .45, R.range(.36, .46), ''); } }
  }
  grab(c, bass, under, tune) { this.hand = voicing(c, this.hand, { rng: this.rng, restless: c === this.on, bass, bassWas: this.bass, under, tune, spread: .35 }); this.bass = bass; this.on = c; }
  roll(put, q, hand, len, v, slow) { hand.forEach((m, i) => put('keys', q + (slow ? i * .055 : 0), m, len, v * (i === 3 ? 1.08 : i === 0 ? .92 : .86), '')); }
}

/** Whoever has the tune. The notes are already chosen; this is about how to say them. */
export class Singer {
  constructor(rng) { this.rng = rng; this.line = 0; }
  play(b, put, who, notes, soft = 1, plain = false) {
    const R = this.rng; for (let i = 0; i < notes.length; i++) {
      const n = notes[i], odd = n.slot & 1, q = (n.slot >> 1) + (odd ? b.swing : 0), after = notes[i + 1], run = after && after.slot === n.slot + n.len, up = i ? Math.sign(n.midi - notes[i - 1].midi) : 0;
      const e = n.slot + n.len, len = Math.max(.2, (e >> 1) + (e & 1 ? b.swing : 0) - q - (run ? .02 : .10)), v = clamp((.56 + .05 * up + (odd && !run ? .10 : 0) + (n.len > 3 ? .06 : 0) + (n.midi - 70) * .006) * R.range(.94, 1.06) * soft, .1, 1);
      if (!plain && n.len > 2 && !odd && R.chance(.10 + .3 * b.busy)) { const c = b.chordAt(q); put(who, q - .17, R.chance(.7) ? n.midi - 1 : c.near(c.warm, n.midi, 1), .17, v * .62, ''); }              // a grace note
      put(who, q, n.midi, len, v, who === 'horn' ? (n.len > 3 && R.chance(.35 + .3 * b.loose) ? 'scoop' : after ? '' : R.chance(.12 + .5 * b.loose) ? 'fall' : '') : '');
      if (!plain && who === 'vibes' && n.len > 3 && R.chance(.4)) { const c = b.chordAt(q); let d = n.midi - 3; while (d > n.midi - 10 && !c.has(c.good, d)) d--; if (c.has(c.good, d)) put(who, q, d, len, v * .6, ''); }           // two mallets
    }
  }
  /** One long quiet note per chord, always moving to the nearest guide tone: the glue behind somebody else's melody. */
  hold(b, put, who, v) { for (const c of b.chords) { const from = Math.max(0, c.at), to = Math.min(b.meter, c.at + c.len); if (c.at < 0) continue; const m = c.near(c.guide, clamp(this.line || 62, 58, 68)); this.line = m; put(who, from, m, Math.min(c.len, to - from + (c.at + c.len > b.meter ? c.at + c.len - b.meter : 0)) - .08, v, ''); } }
}
