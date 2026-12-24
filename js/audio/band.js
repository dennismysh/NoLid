// The band: who plays, what comes next, and how closely they stay together.
// It thinks one section (eight bars) ahead for the harmony, one bar ahead for the notes, and hands each note to the
// stage about an eighth of a second before it is due.
import { Rng, clamp, hash32, lerp } from '../core/rng.js';
import { Tune, changes, finder } from './tune.js';
import { mod12, noteName } from './theory.js';
import { Bassist, Drummer, Pianist, Singer } from './players.js';

// Each player listens to one of the city's 48 oscillators. In step, they are one band; as the city lets go, each drifts by
// its own few milliseconds [slip, s], swings its own way, and wanders off pitch [cents].
const EAR = { bass: { osc: 3, slip: .020, cents: 9 }, drums: { osc: 11, slip: .015, cents: 0 }, keys: { osc: 19, slip: .034, cents: 7 }, vibes: { osc: 29, slip: .044, cents: 6 }, horn: { osc: 41, slip: .052, cents: 20 } };
// Distances at which things happen. They wait for the next section, which is planned a bar and a half before it starts.
const ENTER = { piano: 42, lead: 64, walk: 430, even: 1120, cross: 1850 };
const FORM = ['A', 'Z', 'B', 'Z'];

export class Band {
  constructor(stage) { this.stage = stage; this.queue = []; this.spare = []; this.log = null; this.mode = 'off'; this.song = null; this.chord = null; }

  /** Learn this run's song. A generator, because writing fourteen melodies and choosing one takes a phone a few frames. */
  *learn(seed) { const rng = new Rng(hash32(seed + ':band')); const song = new Tune(rng.fork('tune')); yield* song.write(); this.song = song; this.rng = rng; this.seat(); }
  seat() { const r = this.rng; this.bassist = new Bassist(r.fork('bass')); this.drummer = new Drummer(r.fork('drums')); this.pianist = new Pianist(r.fork('keys')); this.singer = new Singer(r.fork('lead')); this.swap = r.chance(.3); this.n = 0; this.section = this.after = null; this.bar = 0; this.key = this.song.key; this.last = null; }

  /** Stop what is written but not yet played. */
  hush() { for (const n of this.queue) this.spare.push(n); this.queue.length = 0; }
  start(mode, q) { this.hush(); this.mode = mode; if (!this.song) return; this.seat(); this.mode = mode; this.q0 = q; this.section = this.after = null; this.bar = 0; }

  /** Eight bars of plan: where the chords go, who has the tune, and what kind of time we are keeping. */
  plan(run, first) {
    const R = this.rng, S = this.song, rest = this.mode === 'rest', s = rest ? 0 : run.s, loose = rest ? 0 : 1 - run.chaos.order, three = !rest && run.chaos.waltz, meter = three ? 3 : 4;
    const intro = !rest && s < ENTER.lead, k = this.n, part = intro ? 'Z' : FORM[k % 4], chorus = k >> 2, key = this.key; if (!intro) this.n++;
    if (!intro && !rest && k % 4 === 3 && chorus > 0) this.key = mod12(key + R.weighted([0, 5, 3, 10, 1, 8], x => ({ 0: 2, 5: 2, 3: 2, 10: 1, 1: .3 + 3 * loose, 8: .4 + 2 * loose })[x]));      // the next chorus may be somewhere else
    const np = intro ? 'A' : FORM[(k + 1) % 4], to = S.pillars[np][0], cs = changes(R, key, S.pillars[part], [0, to[1] + this.key - key, to[2]], meter, clamp(loose * 1.05 - .04)), at = finder(cs);
    const out = { q0: 0, meter, bars: 8, part, chorus, chords: cs, at, lead: [], who: null, soli: false, role: intro ? 'intro' : 'head', feel: 'two' };
    if (!rest) {
      const wild = s > ENTER.even, pick = R.next(); out.feel = three ? 'three' : s < ENTER.walk ? 'two' : !wild ? (part === 'B' && pick < .3 ? 'two' : 'walk') : s > ENTER.cross && pick < .4 ? 'cross' : (part === 'B') !== (pick < .5) ? 'even' : 'walk';
      if (!intro) {
        const B = part === 'B', solo = chorus % 2 === 1 && !three, m = B ? S.b : S.a, busy = clamp(.18 + .5 * (1 - Math.exp(-s / 1500)) + .2 * loose);
        out.who = (B !== this.swap) !== (solo && k % 2 === 1) ? 'horn' : 'vibes'; const [lo, hi] = out.who === 'horn' ? [59, 77] : [64, 84]; out.role = solo ? 'solo' : 'head';
        out.lead = solo ? S.solo(R, m, at, lo, hi, meter, this.last, busy, loose) : S.sing(m, part, at, lo, hi, meter, this.last); this.last = out.lead.length ? out.lead[out.lead.length - 1].midi : null;
        out.soli = !solo && part === 'Z' && (k % 4 === 3 || chorus > 0); out.pad = !solo && !out.soli && k > 0;
      }
    } else { const B = part === 'B', m = B ? S.b : S.a; out.who = 'vibes'; out.lead = S.sing(m, part, at, 62, 81, 4, this.last).filter(n => { const c = n.at >> 4; return !(c === 1 || (c === 2 && k % 2)); }); this.last = out.lead.length ? out.lead[out.lead.length - 1].midi : null; }
    return out;
  }

  /** Write the next bar. */
  write(run, clock) {
    if (!this.section) { this.section = this.plan(run, true); this.section.q0 = this.q0; this.bar = 0; }
    const S = this.section, i = this.bar, M = S.meter, a = i * M, rest = this.mode === 'rest', loose = rest ? 0 : clamp(1 - run.chaos.order), R = this.rng;
    // the city starts or stops waltzing: finish this pair of bars, then change step
    if (!rest && (S.meter === 3) !== !!run.chaos.waltz && i % 2 === 1 && S.bars === 8 && i < 7) S.bars = i + 1;
    const last = i === S.bars - 1; if (last) { if (!this.after || this.after.meter !== (!rest && run.chaos.waltz ? 3 : 4)) this.after = this.plan(run); this.after.q0 = S.q0 + S.bars * M; }
    const q0 = S.q0 + a, s = rest ? 0 : run.s, at = q => (a + q < S.bars * M ? S.at((a + q) * 2) : this.after ? this.after.chords[0] : S.at((a + q) * 2));
    const chords = S.chords.filter(c => c.q < a + M && c.q + c.len > a); for (const c of chords) c.at = c.q - a;
    const bpm = rest ? 100 : clamp(clock.rate * 60, 120, 230), x = rest ? .5 : foresee(run.chaos), mark = rest ? null : mean(run.chaos.phases);
    const b = { meter: M, idx: i, last, feel: S.feel, chords, chordAt: at, next: at(M), busy: clamp((x - .28) / .62), loose, energy: 1 - Math.exp(-s / 1400), swing: 0, lead: [], rest: false, q0, slot0: ((q0 * 2) % 24 + 24) % 24 };
    b.swing = S.feel === 'even' ? .52 : clamp(.725 - bpm * .00052, .58, .68); const S2 = M * 2, first = a * 2;
    for (const n of S.lead) if (n.at < first + S2 && n.at + n.len > first) b.lead.push({ slot: n.at - first, len: n.len, midi: n.midi, last: n.last });
    const mine = b.lead.filter(n => n.slot >= 0);
    b.rest = !rest && last && S.role !== 'intro' && !mine.length && (S.feel === 'two' || S.feel === 'walk') && R.chance(.22);
    if (this.log) this.log.push({ bar: true, q: q0, meter: M, part: S.part, role: S.role, feel: S.feel, who: S.who, chords: chords.map(c => [c.at, c.name]), key: this.key, busy: b.busy, loose, rest: b.rest, idx: i, s });
    if (rest) this.lull(b, mine);
    else {
      const swing = b.swing, put = this.put = (who, q, what, len, v, how) => { const e = EAR[who]; this.add(who, q0 + Math.max(-.3, q) + (mark ? e.slip * loose * lag(run.chaos.phases, e.osc, mark) * clock.rate : 0), what, len, v, how, loose * e.cents * (lag(run.chaos.phases, e.osc, mark) * .7 + (R.next() - .5) * 1.2)); };
      const feel = who => { b.swing = clamp(swing + (mark ? .085 * loose * lag(run.chaos.phases, EAR[who].osc + 1, mark) : 0), .5, .74); };         // everyone's idea of an off-beat
      feel('bass'); this.bassist.play(b, put); const line = this.bassist, bassAt = () => line.at;
      feel('drums'); this.drummer.play(b, put);
      if (s > ENTER.piano || S.role !== 'intro') { feel('keys'); this.pianist.play(b, put, bassAt, this.bassist.skips); }
      if (S.who && mine.length) {
        feel(S.who); this.singer.play(b, put, S.who, mine);
        const other = S.who === 'horn' ? 'vibes' : 'horn'; if (S.soli) this.singer.play(b, put, other, mine.map(n => { const c = at(((n.slot + (n.slot & 1)) / 2)); let m = n.midi - 3; while (m > n.midi - 10 && !c.has(c.good, m)) m--; return { ...n, midi: m }; }), .62, true);
      }
      if (S.pad) { feel('horn'); this.singer.hold(b, put, S.who === 'horn' ? 'vibes' : 'horn', .24); }
      if (b.last && S.role === 'intro') this.pickUp(b, put);
    }
    if (last) { this.section = this.after; this.after = null; this.bar = 0; } else this.bar++;
  }
  /** Two or three notes from whoever is about to begin. */
  pickUp(b, put) { const t = this.after && this.after.lead[0]; if (!t) return; const c = b.chordAt(b.meter - 1); let m = t.midi - 5; for (const q of [b.meter - 1.0, b.meter - 1 + b.swing]) { m = c.near(c.warm, m, 1); put(this.after.who, q, m, .5, .42, ''); } }

  /** The same song with its shoes off: a rolled chord, a low note, half of the tune. */
  lull(b, mine) {
    const R = this.rng, put = (who, q, what, len, v, how) => this.add(who, b.q0 + q, what, len, v, how, 0);
    for (const c of b.chords) if (c.at >= 0) { this.pianist.grab(c, 38, 72); const span = Math.min(4, c.len) + .4; this.pianist.hand.forEach((m, i) => put('keys', c.at + i * .11 + (R.next() - .5) * .03, m, span - i * .1, .30 * R.range(.85, 1.1), '')); if (c.at === 0 && b.idx % 2 === 0) put('bass', 0, this.bassist.reach(c.root), 3.4, .42, ''); }
    this.singer.play(b, put, 'vibes', mine, .58, true); if (b.idx % 2 === 0) put('drums', 0, 'swirl' + R.int(3), 1, .13, ''); if (b.idx % 2 === 1) put('drums', 2, 'swirl' + R.int(3), 1, .10, '');
  }

  /** After a jump in time (unmuted, or a very long frame) pick the music up at the next bar line instead of playing everything that was missed. */
  catchUp(q) {
    if (!this.section || this.section.q0 + this.bar * this.section.meter > q - .6) return; this.hush(); if (q - this.section.q0 > 128) { this.q0 = Math.ceil(q / 8) * 8; this.section = this.after = null; this.bar = 0; return; }
    while (this.section.q0 + this.bar * this.section.meter < q) { const S = this.section; if (++this.bar >= S.bars) { this.after = null; this.q0 = S.q0 + S.bars * S.meter; this.bar = 0; this.section = this.plan(this.run); this.section.q0 = this.q0; } }
  }

  add(who, q, what, len, v, how, cents) {
    const n = this.spare.pop() || {}; n.who = who; n.q = q; n.what = what; n.len = len; n.v = v; n.how = how || ''; n.cents = cents || 0;
    let i = this.queue.length; while (i > 0 && this.queue[i - 1].q > q) i--; this.queue.splice(i, 0, n);
  }
  /** Keep a bar's lead on the music, and pass on everything due before `horizon` (audio time). */
  update(clock, run, horizon) {
    this.run = run; if (this.mode === 'off' || !this.song) return; if (!this.section) { this.section = this.plan(run, true); this.section.q0 = this.q0; }
    for (let i = 0; i < 3 && clock.reaches(this.section.q0 + this.bar * this.section.meter - 1.1, clock.t); i++) this.write(run, clock);
    const S = this.section; if (!this.after && this.bar === S.bars - 1 && clock.reaches(S.q0 + (this.bar - .6) * S.meter, clock.t)) this.after = this.plan(run);        // the next eight bars, in a frame of their own
    while (this.queue.length && clock.reaches(this.queue[0].q, horizon)) {
      const n = this.queue.shift(), t = clock.at(n.q); if (n.who !== 'drums' && n.how !== 'swell') this.sounding = n;
      if (this.log) this.log.push({ who: n.who, q: n.q, t, what: n.what, len: n.len, v: n.v, how: n.how, cents: n.cents });
      this.stage.note(n.who, n.what, t, n.len / Math.max(.6, clock.rate), n.v, n.how, n.cents); this.spare.push(n);
    }
  }
  /** The chord at position q, for everyone in the city who wants to be in tune with it. */
  chordAt(q) { for (const S of [this.section, this.after]) if (S && q >= S.q0 - 1e-6) { const x = (q - S.q0) * 2; if (x < S.bars * S.meter * 2) return (this.now = S.at(x)); } return this.now || (this.section && this.section.chords[0]) || null; }
}

/** Angle of the crowd of oscillators as a whole, and how far one of them is from it (−1..1, and smooth all the way round). */
const mean = ph => { let x = 0, y = 0; for (let i = 0; i < ph.length; i++) { x += Math.cos(ph[i]); y += Math.sin(ph[i]); } return Math.atan2(y, x); };
const lag = (ph, i, m) => Math.sin(ph[i % ph.length] - m);
/** The next value of the logistic map, so the band is as busy as the bar it is about to play and not the one before. */
const foresee = c => clamp(c.nextX ?? c.r * c.x * (1 - c.x));
export { EAR, ENTER, mean, lag, noteName };
