// Every run has its own song. The chords come from a small grammar: a few pillars, and the many ways jazz knows
// of walking up to a pillar. The melody comes from one two-bar motif that is stated, answered, broken up and
// brought home; the solos keep working on that same motif. Nothing here knows about sound or time in seconds.
import { Chord, KINDS, mod12 } from './theory.js';
import { clamp } from '../core/rng.js';

// --- chords -----------------------------------------------------------------------------------------------------
// Pillars: [bar, semitones above the key, kind]. A is stated with an open end, then closed; B goes somewhere else.
const HEADS = [
  { w: 3,   a: [[0, 0, 'maj'], [2, 9, 'min']],  mid: [4, 2, 'min'] },
  { w: 3,   a: [[0, 0, 'maj'], [2, 5, 'lyd']],  mid: [4, 4, 'phr'] },
  { w: 2,   a: [[0, 0, 'maj'], [2, 2, 'min']],  mid: [4, 4, 'phr'] },
  { w: 2,   a: [[0, 0, 'maj'], [2, 4, 'min']],  mid: [4, 2, 'min'] },
  { w: 1.5, a: [[0, 5, 'lyd'], [2, 4, 'phr']],  mid: [4, 2, 'min'] },
  { w: 1.2, a: [[0, 0, 'maj'], [2, 3, 'lyd']],  mid: [4, 2, 'min'] },
  { w: 1,   a: [[0, 9, 'min'], [2, 2, 'min']],  mid: [4, 5, 'lyd'] },
];
const BRIDGES = [
  { w: 3,   b: [[0, 5, 'lyd'], [2, 9, 'min'], [4, 2, 'lydom'], [6, 2, 'min']] },
  { w: 2.5, b: [[0, 5, 'lyd'], [2, 5, 'min6'], [4, 4, 'phr'], [6, 2, 'min']] },
  { w: 2,   b: [[0, 9, 'min'], [2, 4, 'min'], [4, 5, 'lyd'], [6, 7, 'sus']] },
  { w: 1.6, b: [[0, 8, 'lyd'], [2, 3, 'maj'], [4, 2, 'half'], [6, 7, 'sus']] },
  { w: 1.6, b: [[0, 4, 'domb9'], [2, 9, 'dom'], [4, 2, 'lydom'], [6, 7, 'sus']] },
];
const MINOR = new Set(['min', 'phr', 'min6', 'half']);

// Ways to walk up to a pillar. w: how common; odd: how far off the beaten track; len: bars; go: [semitones above the pillar, kind, bars] …
// 'V' and 'ii' are filled in to suit a major or a minor pillar; only: 'M' or 'm' if it suits just one of them.
const WAYS = [
  { w: 4,   odd: 0,   len: .5, go: [[7, 'V', .5]] },
  { w: 1,   odd: .30, len: .5, go: [[1, 'lydom', .5]] },
  { w: 1.2, odd: .12, len: .5, go: [[11, 'dim', .5]], only: 'm' },
  { w: 5,   odd: 0,   len: 1,  go: [[2, 'ii', .5], [7, 'V', .5]] },
  { w: 2.4, odd: .03, len: 1,  go: [[7, 'V', 1]] },
  { w: 1.4, odd: .28, len: 1,  go: [[2, 'ii', .5], [1, 'lydom', .5]] },
  { w: 1.6, odd: .14, len: 1,  go: [[5, 'min', .5], [10, 'lydom', .5]], only: 'M' },
  { w: 1.2, odd: .10, len: 1,  go: [[7, 'sus', .5], [7, 'V', .5]] },
  { w: 1.1, odd: .16, len: 1,  go: [[11, 'dim', 1]], only: 'm' },
  { w: .7,  odd: .42, len: 1,  go: [[1, 'lyd', 1]] },
  { w: .6,  odd: .75, len: 1,  go: [[8, 'lydom', .5], [1, 'lydom', .5]] },
  { w: 5,   odd: 0,   len: 2,  go: [[2, 'ii', 1], [7, 'V', 1]] },
  { w: 2.2, odd: .08, len: 2,  go: [[9, 'domb9', 1], [2, 'ii', .5], [7, 'V', .5]] },
  { w: 1.5, odd: .18, len: 2,  go: [[2, 'ii', 1], [7, 'V', .5], [1, 'lydom', .5]] },
  { w: 1.4, odd: .16, len: 2,  go: [[2, 'lydom', 1], [7, 'sus', .5], [7, 'V', .5]] },
  { w: 1.4, odd: .20, len: 2,  go: [[5, 'min6', 1], [10, 'lydom', 1]], only: 'M' },
  { w: 1,   odd: .24, len: 2,  go: [[5, 'lyd', .5], [6, 'dim', .5], [7, 'sus', .5], [7, 'V', .5]], only: 'M' },
  { w: .9,  odd: .55, len: 2,  go: [[3, 'min', .5], [8, 'dom', .5], [2, 'ii', .5], [7, 'V', .5]] },
  { w: .8,  odd: .85, len: 2,  go: [[8, 'maj', .5], [11, 'dom', .5], [4, 'maj', .5], [7, 'dom', .5]], only: 'M' },   // round the clock in major thirds
];

/** Fill the gap before a pillar. `strange` 0..1 is a temperature: cold picks the well-worn way, hot will try anything. */
function walkUp(rng, to, bars, strange, meter) {
  const minor = MINOR.has(to[2]), heat = .06 + .85 * strange, fits = WAYS.filter(w => w.len <= bars + .01 && (!w.only || (w.only === 'm') === minor) && (meter === 4 || w.go.every(g => g[2] >= 1)));
  if (!fits.length || bars < .5) return [];
  const longest = Math.max(...fits.map(w => w.len)), way = rng.weighted(fits.filter(w => w.len === longest), w => w.w * Math.exp(-w.odd / heat)), out = [];
  if (way.len < bars) { const first = [mod12(to[1] + way.go[0][0]), kindOf(rng, way.go[0][1], minor, strange)]; out.push(...walkUp(rng, [0, first[0], first[1]], bars - way.len, strange, meter)); }   // a longer gap: walk up to the walk-up
  for (const [up, kind, len] of way.go) out.push([mod12(to[1] + up), kindOf(rng, kind, minor, strange), len]);
  return out;
}
function kindOf(rng, k, minor, strange) {
  if (k === 'ii') return minor ? 'half' : 'min'; if (k !== 'V') return k; const h = .06 + .85 * strange;
  return minor ? rng.weighted(['domb9', 'alt', 'aug'], x => ({ domb9: 3, alt: 2.4 * Math.exp(-.08 / h), aug: Math.exp(-.35 / h) })[x])
               : rng.weighted(['dom', 'sus', 'domb9', 'alt', 'aug', 'lydom'], x => ({ dom: 4, sus: 1, domb9: 1.4 * Math.exp(-.18 / h), alt: 1.8 * Math.exp(-.26 / h), aug: Math.exp(-.35 / h), lydom: Math.exp(-.3 / h) })[x]);
}

/** Lay out eight bars: each pillar is held for a while, then we set off towards the next one. */
export function changes(rng, key, pillars, next, meter, strange, bars = 8) {
  const out = [], put = (root, kind, len) => { const l = out[out.length - 1]; if (l && l.root === mod12(key + root) && l.kind === kind) l.len += len; else out.push(new Chord(key + root, kind, 0, len)); };
  pillars.forEach((p, i) => {
    const to = pillars[i + 1] || [bars, next[1], next[2]], span = to[0] - p[0], same = to[1] === p[1] && to[2] === p[2];
    const hold = same ? span : span >= 4 ? 2 : span === 2 ? (rng.chance(.16) && meter === 4 ? 1.5 : 1) : span === 1 ? (meter === 4 && rng.chance(.7) ? .5 : 1) : span;
    const kind = p[2] === 'maj' && rng.chance(strange * .4) ? 'lyd' : p[2]; put(p[1], kind, hold);
    for (const [root, k, len] of walkUp(rng, to, span - hold, strange, meter)) put(root, k, len);
  });
  let q = 0; for (const c of out) { c.len *= meter; c.q = q; q += c.len; } return out;
}

// --- melody -----------------------------------------------------------------------------------------------------
// Rhythms in swung eighths: x a new note, - it goes on, . a rest. Two bars each.
const IDEAS = { 4: [
  'x-.xx-x-x--x----', '.xxx-x-x----....', '..x-xxx-x---....', 'x--x--x--x--....', 'x-x-x--x----....', '...xx-x-xx-x----', 'x---.xxxx---....', '..xxx--x-----...', 'x-xx-x--x---....',
  '.xx-x---.xx-x---', 'x--xx-..x--xx-..', '....x-xxx-x-x---', 'x-----xxx--x----', 'xx-x--...x-x----', '.x-x--x-x-----..', 'x-x---.x-x-x----', 'x--x-x--x-------', '..x-x-xx-x--....'],
  3: ['x---x-x-----', 'x-x-x-x-----', 'x--xx-x---..', '..x-x-x---..', 'x-----x-x-x-', 'x--x--x---..', '.xx-x-x-----', 'x---xxx---..'] };
const ENDS = { 4: ['x-x-x-------....', 'x--x--------....', '.xx-x-------....', 'xxx-x---........', '..x-x-------....', 'x--x--x-----....', '...xx-x-----....'], 3: ['x---x-x-----', 'x-x---x-----', '..x-x-x-----', 'x-----------'] };
const LINES = { 4: ['.xxxxxxxxxxxx-..', 'x-xxxxxxxxx-x---', '..xxxxxxxxxxx---', 'xxxxxx-xxxxx-...', '.xxxx-xxxxxxx-..', 'x-xxx-xxxxxxx---', '...xxxxxxxxxxxx-'], 3: ['x-xxxxxxxxx-', '.xxxxxxxxx..', 'x-xxxxx---..', '..xxxxxxx-x-'] };
const FILLS = { 4: ['....xxxx', '...xxxx-', '....x-xx', '.....xxx'], 3: ['..xxxx', '...xxx'] };

/** A string of x and - into [slot, length] pairs, starting at slot `at`. */
const read = (s, at = 0) => { const out = []; for (let i = 0; i < s.length; i++) { if (s[i] === 'x') out.push([at + i, 1]); else if (s[i] === '-' && out.length) out[out.length - 1][1]++; } return out; };

/** The shape of a motif: scale steps from note to note. Mostly steps, one leap to remember it by, and what leaps up comes down by step. */
function shape(rng, n) {
  const s = [], leap = rng.int(Math.min(4, Math.max(1, n - 1))); let owe = 0, sum = 0;
  for (let i = 0; i < n - 1; i++) {
    let d;
    if (owe) { d = -Math.sign(owe) * (rng.chance(.82) ? 1 : 2); owe = Math.abs(owe) > 1 ? owe - Math.sign(owe) : 0; }
    else if (i === leap) { d = (sum > 2 ? -1 : sum < -2 ? 1 : rng.chance(.68) ? 1 : -1) * rng.weighted([2, 3, 4, 5], k => [0, 0, 2, 3, 1.6, 1.4][k]); owe = Math.abs(d) > 2 ? Math.sign(d) * 2 : 0; }
    else d = rng.weighted([-2, -1, 0, 1, 2], k => ({ '-2': .9, '-1': 3.4, 0: .55, 1: 2.9, 2: .9 })[k] * Math.exp(-Math.max(0, k * sum) * .16));
    s.push(d); sum += d;
  }
  return s;
}

const LONG = 4;                                 // a note this many eighths long had better be a beautiful one
/** Choose pitches for a rhythm: follow the wanted shape as closely as the harmony allows. Dynamic programming over all notes at once,
 *  so a line knows where it is going. notes: { at, len, want: steps from the previous note (null = anywhere near `aim`), aim }. */
export function settle(notes, chordAt, lo, hi, o = {}) {
  const R = hi - lo + 1, N = notes.length; if (!N) return notes; let cost = new Float64Array(R).fill(0), was = null; const back = [], spare = [];
  const free = new Uint8Array(R), freeWas = new Uint8Array(R), mid = (lo + hi) / 2;
  for (let i = 0; i < N; i++) {
    const n = notes[i], odd = n.at & 1, here = chordAt(n.at), c = odd && n.len > 1 ? chordAt(n.at + 1) : here, end = chordAt(n.at + n.len - 1), s = n.at % (o.meter * 2);
    const w = (s === 0 ? 1 : s === o.meter ? .8 : odd ? .22 : .5) + Math.min(1, n.len / LONG) * .8 * (odd && n.len === 1 ? 0 : 1), next = new Float64Array(R), from = new Int8Array(R);
    for (let p = 0; p < R; p++) {
      const m = lo + p; let u = 0; free[p] = 0;
      if (c.has(c.good, m)) { if (c.has(c.guide, m)) u -= .28 * w; else if (mod12(m - c.root) === 0) u += (n.last ? -.1 : .34) * w; }
      else if (c.has(c.warm, m)) { u += .15 + .95 * w; free[p] = 1; } else if (c.has(c.scale, m)) { u += .5 + 2.6 * w; free[p] = 1; } else { u += 1.9 + 3.2 * w; free[p] = 2; }
      if (end !== c && !end.has(end.good, m)) u += end.has(end.warm, m) ? .5 : 2.4;                    // still sounding when the chord changes under it
      u += ((m - mid) / (R / 2)) ** 2 * .7; if (n.want == null) u += Math.abs(m - (n.aim ?? mid)) * .34;
      let best = 1e9, arg = 0;
      if (!was) best = o.last != null ? Math.max(0, Math.abs(m - o.last) - 4) * .12 : 0;
      else for (let k = 0; k < R; k++) {
        const d = p - k, a = Math.abs(d), gap = n.at - notes[i - 1].at - notes[i - 1].len >= 2 ? .35 : 1; let t = was[k];
        if (n.want != null) { const x = d - Math.round(n.want * 1.72); t += Math.min(4.5, x * x * .11) + (n.want && d * n.want <= 0 ? 1.1 : 0); }
        if (freeWas[k] && a > 2) t += (freeWas[k] === 2 ? 3 : 1.3) * gap; if (freeWas[k] === 2 && a !== 1) t += 1.4;     // passing notes pass
        t += gap * (a === 6 ? 1.1 : a === 10 || a === 11 ? 1.7 : a > 12 ? 5 : a > 7 ? .5 : a === 0 && n.want !== 0 ? .9 : 0);
        if (t < best) { best = t; arg = k; }
      }
      next[p] = best + u; from[p] = arg;
    }
    back.push(from); was = next; freeWas.set(free); spare.push(next);
  }
  let p = 0; for (let k = 0; k < R; k++) if (was[k] < was[p]) p = k; for (let i = N - 1; i >= 0; i--) { notes[i].midi = lo + p; p = back[i][p]; }
  return notes;
}

/** Hum it through once and say what is wrong with it. Lower is better. */
function grade(notes, chordAt, meter) {
  let steps = 0, leaps = 0, bad = 0, same = 0, top = 0, low = 127, tops = 0, at = 0, dull = 0; const N = notes.length;
  for (const n of notes) { if (n.midi > top) { top = n.midi; tops = 1; at = n.at; } else if (n.midi === top) tops++; low = Math.min(low, n.midi); }
  for (let i = 1; i < N; i++) { const d = Math.abs(notes[i].midi - notes[i - 1].midi); if (d === 0) same++; else if (d <= 2) steps++; else if (d >= 5) leaps++; if (d === 6 || d === 10 || d === 11 || d > 12) bad++; if (i > 1 && notes[i].midi === notes[i - 2].midi && notes[i - 1].midi !== notes[i].midi) dull++; }
  for (const n of notes) if (n.len >= 3) { const c = chordAt(n.at + (n.at & 1)); if (!c.has(c.good, n.midi)) bad += 1.5; else if (n.midi % 12 === c.root && !n.last) bad += .5; }
  const range = top - low, peak = at / (8 * meter * 2);
  return bad * 1.6 + Math.abs(steps / N - .56) * 7 + Math.max(0, 2 - leaps) * .8 + Math.max(0, leaps - 7) * .6 + same * .45 + dull * .28 + Math.max(0, tops - 2) * .7 + Math.max(0, 8 - range) * .35 + Math.max(0, range - 16) * .4 + Math.abs(peak - .6) * 1.6;
}

/** This run's song: a key, two sets of pillars, a motif for A and another for B. */
export class Tune {
  constructor(rng) {
    this.rng = rng; this.key = rng.weighted([5, 10, 3, 0, 8, 7, 1, 2], k => ({ 5: 3, 10: 3, 3: 2.5, 0: 1.6, 8: 2, 7: 1.4, 1: 1.2, 2: 1 })[k]);
    this.head = rng.weighted(HEADS, h => h.w); this.bridge = rng.weighted(BRIDGES, h => h.w);
    this.pillars = { A: [...this.head.a, this.head.mid], Z: [...this.head.a, [6, 0, 'maj']], B: this.bridge.b };   // A opens, Z is A with the door closed behind it
    this.a = this.b = this.motif(rng);
  }
  /** Write two dozen melodies, hum each of them, keep the best. The first eight bars decide, since everything else is made of them. */
  *write() {
    const rng = this.rng, cs = changes(rng, this.key, this.pillars.A, this.pillars.Z[0], 4, 0), at = finder(cs); let best = 1e9;
    for (let i = 0; i < 16; i++) { const m = this.motif(rng), g = grade(this.sing(m, 'A', at, 64, 84, 4, null), at, 4); if (g < best) { best = g; this.a = m; } yield; }
    best = 1e9; const cb = changes(rng, this.key, this.pillars.B, this.pillars.Z[0], 4, 0), bt = finder(cb);
    for (let i = 0; i < 10; i++) { const m = this.motif(rng, this.a), g = grade(this.sing(m, 'B', bt, 60, 79, 4, null), bt, 4); if (g < best) { best = g; this.b = m; } yield; }
  }
  motif(rng, not) {
    let r = rng.pick(IDEAS[4]); while (not && r === not.r) r = rng.pick(IDEAS[4]); const n = read(r).length;
    return { r, r3: rng.pick(IDEAS[3]), end: rng.pick(ENDS[4]), end3: rng.pick(ENDS[3]), s: shape(rng, Math.max(n, 6)), tail: shape(rng, 6), form: rng.weighted(['seq', 'turn', 'break'], f => ({ seq: 3, turn: 2, break: 3 })[f]), start: rng.range(.30, .62), climb: rng.pick([1, 2, 2, 3, -1, -2]) };
  }
  /** The written melody over eight bars: say it, say it again somewhere else, take it apart, bring it home. */
  sing(m, part, chordAt, lo, hi, meter, last) {
    const S = meter * 4, two = meter === 4 ? m.r : m.r3, end = meter === 4 ? m.end : m.end3, bar = two.slice(0, S / 2), notes = [], span = hi - lo, flip = m.s.map(x => -x);
    const say = (s, at, sh, aim) => { read(s, at).forEach(([a, l], i) => notes.push({ at: a, len: l, want: i ? sh[(i - 1) % sh.length] : null, aim: lo + span * clamp(aim, .12, .92) })); };
    const up = m.climb * .085; say(two, 0, m.s, m.start);
    if (m.form === 'seq') { say(two, S, m.s, m.start + up); say(bar, S * 2, m.s, m.start + up * 1.6 + .1); say(bar, S * 2.5, m.s, m.start + up * 1.6 + .24); }
    else if (m.form === 'turn') { say(two, S, flip, m.start + .22); say(two, S * 2, m.s, m.start + up + .08); }
    else { say(bar, S, m.s, m.start + up); say(bar, S * 1.5, m.s, m.start + up * 2); say(two, S * 2, m.s.map((x, i) => (i % 3 === 1 ? x * 1.6 : x)), m.start + .3); }
    say(end, S * 3, m.tail, part === 'A' ? .5 : .36); const z = notes[notes.length - 1]; if (z) z.last = part === 'Z';
    return settle(notes, chordAt, lo, hi, { meter, last });
  }
  /** Eight improvised bars that keep chewing on the motif. busy 0..1 decides how much is running eighths; loose 0..1 how far the motif gets bent. */
  solo(rng, m, chordAt, lo, hi, meter, last, busy, loose) {
    const S = meter * 4, two = meter === 4 ? m.r : m.r3, bar = two.slice(0, S / 2), notes = [], span = hi - lo; let aim = rng.range(.35, .6);
    const say = (s, at, sh, wide = 1) => { const v = read(s, at); v.forEach(([a, l], i) => notes.push({ at: a, len: l, want: i ? sh[(i - 1) % sh.length] * wide : null, aim: lo + span * clamp(aim, .1, .92) })); };
    const line = () => { const s = []; let d = rng.sign(), left = 2 + rng.int(4); for (let i = 0; i < 24; i++) { s.push(d * (rng.chance(.26) ? 2 : 1)); if (--left <= 0) { if (rng.chance(.35)) s.push(-d * rng.pick([3, 4])); d = -d; left = 2 + rng.int(5); } } return s; };
    for (let c = 0; c < 4; c++) {
      const at = S * c, close = c === 3, what = close ? (rng.chance(.7) ? 'end' : 'bar') : rng.weighted(['say', 'flip', 'break', 'shift', 'line', 'late', 'rest'], k => ({ say: c === 0 ? 3 : 1.2, flip: 1.1, break: 1.6, shift: .5 + loose * 1.6, line: .5 + 4.2 * busy, late: .4 + loose, rest: c ? .55 : 0 })[k]);
      aim += rng.range(-.14, .22) - (aim - .5) * .4;
      if (what === 'say') say(two, at, m.s); else if (what === 'flip') say(two, at, m.s.map(x => -x));
      else if (what === 'break') { say(bar, at, m.s); aim += rng.sign() * .13; say(bar, at + S / 2, m.s, 1 + loose * .5); }
      else if (what === 'shift') say(('.' + two).slice(0, S), at, m.s);                                  // the same thing, one eighth late: now it leans
      else if (what === 'late') say(('...' + two).slice(0, S), at, m.s.map(x => x * (rng.chance(.5) ? 1 : -1)));
      else if (what === 'line') say(rng.pick(LINES[meter]), at, line());
      else if (what === 'end') say(rng.pick(ENDS[meter]), at, m.tail); else if (what === 'bar') say(bar + '.'.repeat(S / 2), at, m.s);
    }
    return settle(notes, chordAt, lo, hi, { meter, last });
  }
}

/** Chords as a function of the eighth-note slot. */
export const finder = cs => slot => { const q = slot / 2; for (let i = cs.length - 1; i >= 0; i--) if (q >= cs[i].q - 1e-6) return cs[i]; return cs[0]; };
export { FILLS, read };
