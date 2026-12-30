// The director decides what the city puts in your way. It never asks "what would be hard here?"; it drafts
// forty stretches of street, measures each one with the transfer matrix in ways.js, and builds the one whose freedom
// (bits per second) and whose danger (hazard of the best way) lie closest to two slow curves. So difficulty is a
// measured quantity, the curves are the only knobs, and a street that is closed anywhere is never built.
//
// Where the drafts come from:
//   when    rows keep a steady pace, rounded to the beat as strictly as the city is in step (Kuramoto's R). An even
//           pace rounded to half beats is a Euclidean rhythm: three in a bar is the tresillo, five the cinquillo.
//           As the beat loses its hold, the swing of the coffee that is left in the mug takes over
//   where   lanes by the golden ratio: turn a circle by 1/φ each time and read off the third you land in. No other
//           angle spreads its points as evenly, and between two visits to a lane there are only ever three different
//           waiting times (Steinhaus). In the waltz the angle is 1/3 instead, and everything goes in threes
//   what    kinds from a Boltzmann distribution: a kind that does not belong in this scene costs energy, and the
//           temperature rises. Cold cities keep their cones near the roadworks; hot ones do not care
import { encounter, pickup, TUNE } from './run.js';
import { KINDS } from './kinds.js';
import { BLOCK, CROSS_W, LANE } from '../config.js';
import { beatLen, speedAt } from './pace.js';
import { clamp, lerp, smooth, PHI } from '../core/rng.js';
import { heatAt } from './chaos.js';
import { City, Quarter } from './city.js';
import { LANES, BEATS } from './laws.js';
import { debuts } from '../chapters/book.js';
import { newRow, ask, hop, hopped, aims, survey, FREE, JUMP, SLIDE, WALL, FLOOR } from './ways.js';

const ALL = Object.values(KINDS), DRAFTS = 40;
const STAR = 14, CLEAR = 20, TWICE = .8;   // chapters: how much likelier its own cast is than anything else; metres kept free before the customer;
                                    // and seconds between two rows below which nobody is made to jump both (a cast of low things would ask for it all the time)
const FAR = 170;                    // metres of finished street kept ahead of the runner
const HORIZON = 5;                  // seconds: director.info gives log2(ways) for a stretch this long

// ---- The curves. Everything about how hard the game is, in one place. ------------------------------------------
export const CURVE = {
  gap: s => .86 + 1.5 * Math.exp(-s / 270),                          // beats from one row to the next: 2.5 at the door, 1 by the kilometre
  bits: s => .80 + .20 * Math.exp(-s / 1800),                        // log2(ways through) per second: falls, never to zero
  hazard: s => .018 + .036 * (1 - Math.exp(-s / 1200)),              // −ln P(best way) per second, for the person in ways.js
  temperature: h => .85 + 2.3 * Math.pow(h, 1.5),
  beans: s => lerp(1.05, 1.5, Math.exp(-s / 1500)),                  // laid per second of running
  pot: 400, lid: 550, donut: 1000,                                   // metres between them, give or take …
  thin: s => 1 + (s / 1900) ** 2,                                    // … and further apart the further you are from the café
};

/** Can two things be seen to pass through each other? Only in the last 60 m of a moving thing's approach, and only
 *  in front of the runner. Both move linearly in the runner's distance σ, so each axis overlaps during one interval. */
function clash(A, B) {
  const a = A.k, b = B.k; if (a.h[1] < .15 || b.h[1] < .15) return false;                   // one drives over puddles
  if (a.h[0] >= b.h[1] || b.h[0] >= a.h[1]) return false;                                    // or walks under a banner
  const S = (a.depth + b.depth) / 2 + .5, X = (a.span + b.span) * LANE / 2 - .3, still = A.m === 'still' && B.m === 'still';
  if (still) return Math.abs(A.at - B.at) < S && Math.abs(A.lane - B.lane) * LANE < X;
  const lo = Math.min(A.m === 'still' ? 1e9 : A.at - 60, B.m === 'still' ? 1e9 : B.at - 60), hi = Math.min(A.at, B.at) + 2;
  if (A.m === 'drift' || B.m === 'drift') { for (let g = lo; g <= hi; g += 1.5) if (Math.abs(sAt(A, g) - sAt(B, g)) < S && Math.abs(xAt(A, g) - xAt(B, g)) < X) return true; return false; }
  let from = lo, to = hi;
  for (const [p, q, w] of [[sAt(A, lo) - sAt(B, lo), sAt(A, hi) - sAt(B, hi), S], [xAt(A, lo) - xAt(B, lo), xAt(A, hi) - xAt(B, hi), X]]) {
    const slope = (q - p) / (hi - lo); if (Math.abs(slope) < 1e-9) { if (Math.abs(p) >= w) return false; continue; }
    const u = lo + (-w - p) / slope, v = lo + (w - p) / slope; from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v));
  }
  return from < to;
}
const sAt = (e, g) => e.m === 'oncoming' ? e.at + e.w.k * (e.at - g) : e.m === 'away' ? e.at - e.w.k * (e.at - g) : e.at;
function xAt(e, g) {
  const u = e.at - g; if (e.m === 'cross') return e.lane * LANE - e.w.dir * e.w.k * u; if (e.m !== 'drift') return e.lane * LANE;
  let x = e.lane; for (const [lu, l] of e.w.legs) if (u > lu) x = lerp(x, l, clamp((u - lu) / e.w.pace)); return x * LANE;
}

export class Director {
  constructor(rng, run) {
    this.rng = rng; this.treats = rng.fork('treats'); const C = this.chapter = run?.chapter || null; this.city = C ? new Quarter(rng.fork('city'), C) : new City(rng.fork('city')); this.daily = !!run?.daily || !!C; this.hum = run?.coffee?.freq || 1.5;
    this.rows = []; this.moves = []; this.last = null; this.crowd = [0, 1, 0]; this.lane = 1; this.job = null; this.count = 0; this.from = 0;
    this.turn = rng.next(); this.used = new Map();                  // the golden circle; and when each kind was last seen
    this.theta = 0; this.mercy = 0; this.spared = -1e9;
    this.due = { bean: 0, pot: 300 + 60 * rng.next(), lid: 470 + 110 * rng.next(), donut: 780 + 240 * rng.next() };
    if (C) this._open(C);
    /** For the panel. paths, target: log2 of the effective number of ways through the next five seconds. */
    this.info = { paths: HORIZON * CURVE.bits(0), target: HORIZON * CURVE.bits(0), hazard: 0, temperature: CURVE.temperature(0), skill: 0, tension: .64 };
  }
  // ---- chapters ---------------------------------------------------------------------------------------------------
  /** A chapter starts somewhere in the city, with everything already met except what makes its first appearance here. */
  _open(C) {
    const T = this.treats, fresh = debuts(C.n), never = Infinity; this.turn = 0; for (const k of ALL) if (!fresh.includes(k.id)) this.used.set(k.id, -99);
    if (C.from) this.jump(C.from + 24);                              // a few strides before anything is in the way
    this.due = { bean: C.from + 14, pot: C.long > 380 ? C.from + C.long * T.range(.38, .72) : never, lid: T.chance(.3) ? C.from + C.long * T.range(.2, .7) : never, donut: C.n > 60 && T.chance(.16) ? C.from + C.long * T.range(.25, .7) : never };
  }
  /** Which of the chapter's two sets of rules is in force at distance s, and who is on. */
  _rules(s) { const C = this.chapter, later = s > C.turnAt; return { lane: LANES[later ? C.lane2 : C.lane], beat: BEATS[later ? C.beat2 : C.beat], phase: C.phase[later ? 1 : 0], cast: later && C.guests || C.cast }; }

  /** What kind of block is the n-th one? Known for any n, so the city can dress it in advance. */
  block(n) { return this.city.block(n); }
  /** Where the next row will stand. Setting it starts the street there, without lessons (for developers). */
  get next() { return this.last ? this.last.s : this.from; }
  set next(s) { this.from = s; this.last = null; this.rows = []; this.moves = []; this.job = null; for (const k in this.due) this.due[k] = Math.max(this.due[k], s + (k === 'bean' ? 0 : 60 * this.treats.next() + 30)); }

  /** For developers (?s=): begin planning at distance s, without the lessons. */
  jump(s) { this.next = s; }

  /** The proven line at distance s: { lane (−1..1, smooth), act: 'run' | 'jump' | 'slide' }. The customer runs it, far ahead. */
  pathAt(s) {
    let lane = this.start ?? 0, act = 'run';
    for (const m of this.moves) { if (m.s > s) break; if (m.act) { if (s < m.end) act = m.act; } else { const t = Math.min(1, (s - m.s) / (m.end - m.s)); lane += (m.b - m.a) * t * t * t * (10 - 15 * t + 6 * t * t); } }
    return { lane, act };
  }
  /** Height of the feet on that line. */
  heightAt(s) { for (const m of this.moves) if (m.act === 'jump' && s > m.s && s < m.end) { const t = (s - m.s) / (m.end - m.s); return 4 * TUNE.jumpH * t * (1 - t); } return 0; }

  step(dt, run) {
    if (!this.last) { if (this.from) this._start(run); else this._lessons(run); return; }
    this._watch(run);
    if (this.chapter && this.last.s > this.chapter.goal) return;       // the customer is standing there; nothing beyond matters
    if (this.last.s < run.s + FAR || this.job) this._work(run);
  }

  // ---- the first 130 metres ---------------------------------------------------------------------------------------
  /** One thing to jump, one to go round, one to go under, each alone, with beans showing how; then two at once. */
  _lessons(run) {
    const C = run.chaos, R = this.rng; if (!C.ready(23)) return;
    const side = R.sign(), row = (b, ...things) => { const s = C.place(b), q = newRow(s, speedAt(s), 0); q.b = q.raw = b; for (const [kind, lane] of things) q.enc.push({ kind, k: KINDS[kind], at: s, lane, m: 'still', w: {} }); return q; };
    const zero = newRow(0, 9, 0); zero.need = [WALL, FREE, WALL]; zero.first = 0; zero.b = zero.raw = 0; this.last = zero;
    const rows = [row(6, [R.pick(['hydrant', 'trash', 'cones']), 0]), row(10, [R.pick(['car', 'cart']), 0]), row(14, ['laundry', 0]), row(18, [R.pick(['crates', 'trash', 'cones']), side], [R.pick(['cart', 'car']), 0])];
    let p = zero; for (const q of rows) { q.t = (q.s - p.s) / speedAt((p.s + q.s) / 2); ask(q, p); p = q; }
    this._build(run, rows, [1, 1 + side, 1 + side, 1 + side], null); this.start = 0;
  }
  _start(run) {
    if (!run.chaos.ready(Math.ceil(run.beat) + 12)) return; const s = this.from, q = newRow(s, speedAt(s), 1.5); q.b = q.raw = run.beat + (s - run.s) / beatLen(s); this.last = q; this.lane = 1; this.crowd = [.25, .5, .25];
  }

  // ---- drafting -----------------------------------------------------------------------------------------------------
  /** One draft a step, forty drafts a stretch: a fraction of a millisecond each. */
  _work(run) {
    const p = this.last;
    if (!this.job) { const t = CURVE.gap(p.s) * beatLen(p.s) / speedAt(p.s); this.job = { j: 0, n: t > 1.25 ? 3 : t > .85 ? 4 : 5, best: null, cost: 1e9, seen: null }; }
    const J = this.job; if (!run.chaos.ready(Math.ceil(p.b) + 3 * J.n + 3)) return;
    const rows = this._draft(J, run);
    if (rows) {
      const m = survey(p, rows, J.n, this.crowd, this.lane);
      if (m.open && m.best > 0) {
        const want = this._wanted(rows, m.time, run), bits = Math.log2(m.ways) / m.time, hazard = -Math.log(m.best) / m.time;
        const cost = ((bits - want.bits) / .16) ** 2 + (Math.log((hazard + .004) / (want.hazard + .004)) / .5) ** 2 - (rows.fresh ? 3 : 0);       // something new is worth a detour from the curve
        if (cost < J.cost) { J.cost = cost; J.best = rows; J.m = m; J.want = want; J.bits = bits; J.hazard = hazard; }
      }
    }
    if (++J.j < DRAFTS) return;
    if (!J.best) { J.j = 0; J.ease = (J.ease || 0) + 1; return; }                             // nothing fits: more room, fewer things
    this.job = null; this._build(run, J.best, J.m.via, J);
  }
  /** What the curves ask for here: the tension of the bars, the player's skill and mercy all bend them a little. */
  _wanted(rows, time, run) {
    const s = rows[0].s; let x = 0; for (const q of rows) x += run.chaos.at(q.b).x / rows.length;
    const skill = this.daily ? 0 : .25 * this.skill, tight = 1 + .8 * (x - .62);
    let bits = CURVE.bits(s) * (1 - .5 * (x - .62)) * (1 - skill * .7), hazard = CURVE.hazard(s) * tight * (1 + skill);
    if (this.chapter) { bits *= this.chapter.room; hazard /= this.chapter.room ** 2.5; }
    if (this.mercy > 0) { bits = Math.log2(2 ** (bits * time) + 2 * this.mercy) / time; hazard *= 1 - .5 * this.mercy; }       // two more ways through
    return { bits, hazard, tension: x };
  }
  _draft(J, run) {
    const p0 = this.last, rows = [], ease = J.ease || 0, mu = lerp(-1.8, 4, (J.j + this.rng.next()) / DRAFTS) + 2.5 * heatAt(p0.s) - ease, now = { turn: this.turn, used: new Map(), fresh: false, n: this.count }; let p = this.last;
    for (let i = 0; i < J.n; i++) {
      const q = this._when(p, run, ease, now.n); let ok = false;
      for (let tries = 0; tries < 8 && !ok; tries++) { const keep = now.turn, fresh = now.fresh; q.enc.length = 0; this._fill(q, tries < 7 ? mu : -9, now, run); ask(q, p); ok = this._fits(p, q, rows); if (!ok) { now.turn = keep; now.fresh = fresh; } }
      if (!ok) return null;
      for (const e of q.enc) { now.used.set(e.kind, now.n); now.act = e.k.act; } now.n++; rows.push(q); p = q;
    }
    rows.turn = now.turn; rows.fresh = now.fresh; return rows;
  }

  /** The row after p: how many beats later, and how far that is. */
  _when(p, run, ease, count) {
    const C = run.chaos, R = this.rng, here = C.at(p.b + .5), h = heatAt(p.s); let b, raw, strict = here.order;
    if (here.waltz || C.at(p.b + 1.5).waltz) {                       // one, two, three: the three-cycle's low, middle and high bar
      strict = 1; b = Math.floor(p.b + .6); let slot; do { slot = C.at(++b); } while (slot.waltz && slot.beat >= (slot.x < .3 ? 1 : slot.x < .75 ? 2 : 3)); raw = b;
    } else {
      const law = this.chapter && this._rules(p.s), gap = CURVE.gap(p.s) * (law ? law.beat(count, law.phase) : 1) * (1 + .55 * (.62 - here.x)) * 2 ** (-.2 * here.pink) * (1 + .14 * (1 - strict) * clamp(R.gauss(), -2, 2)) + .5 * ease; raw = p.raw + gap;
      const grid = strict > .8 ? 1 : .5, on = Math.max(p.b + .5, Math.round(raw / grid) * grid); b = lerp(Math.max(raw, p.b + .45), on, strict);     // error carried forward in raw: a Euclidean rhythm
      if (raw < b - 1) raw = b - 1;
    }
    let s = C.place(b), v = speedAt((s + p.s) / 2), t = (s - p.s) / v;
    // The pull of the mug. Two pushes that are a whole number of swings apart add up; anyone who moves on every
    // row without listening to the coffee pumps the wave. (Half a swing off, the second push cancels the first.)
    const swing = 1 / (this.daily ? this.hum : run.coffee.freq), whole = Math.max(1, Math.round(t / swing)) * swing;
    t = Math.max(this.chapter ? .58 : .5, lerp(t, whole, .8 * h * (1 - strict))); s = p.s + t * v; b = p.b + (s - p.s) / beatLen((s + p.s) / 2);
    const q = newRow(s, speedAt(s), t); q.b = b; q.raw = raw; return q;
  }

  /** What stands there. This is a grand canonical ensemble: the number of things is not fixed, and μ, the chemical
   *  potential, says how much the street wants another lane filled. Every draft has a different μ, from idle to packed. */
  _fill(q, mu, now, run) {
    const R = this.rng, scene = this.city.block(q.s / BLOCK).scene, h = heatAt(q.s), T = CURVE.temperature(h), here = run.chaos.at(q.b), corner = q.s % BLOCK < CROSS_W, taken = [false, false, false]; let room = 3; now.s = q.s;
    for (let i = 0; i < 4 && room > 0; i++) {
      if (i > 0 && !R.chance(1 / (1 + Math.exp(-mu)))) break;
      const k = this._kind(scene, T, mu, h, room, q, now, corner, i > 0); if (!k) break;
      const lane = this._lane(k.span, taken, now, here); if (lane === null) break;
      const e = { kind: k.id, k, at: q.s, lane, m: 'still', w: {} }; this._motion(e, h, q.v, corner, this.used.has(k.id)); q.enc.push(e);
      if (k.surface) continue;
      for (let c = 0; c < 3; c++) if (Math.abs(c - 1 - lane) < k.span / 2) { taken[c] = true; room--; }
      if (!this.used.has(k.id) && !now.used.has(k.id)) { now.fresh = true; break; }          // a thing you have never met comes alone
    }
  }
  /** Boltzmann: P(kind) ∝ e^(−E/T). Energy is −ln of its weight in this scene, plus a cost for having been here just now. */
  _kind(scene, T, mu, h, room, q, now, corner, second) {
    const W = this._w ??= new Float64Array(ALL.length), C = this.chapter, cast = C && this._rules(q.s).cast; let sum = 0;
    for (let i = 0; i < ALL.length; i++) {
      const k = ALL[i], star = cast ? cast.includes(k.id) : false; W[i] = 0; if ((k.heat > h && !star) || (C && !star && C.motion < 0 && !k.move.includes('still')) || k.span > room || (second && k.surface) || q.enc.some(e => e.kind === k.id)) continue;
      const fresh = !this.used.has(k.id) && !now.used.has(k.id); if (fresh && (second || now.fresh || !(star || k.scene[scene]))) continue;     // you meet a thing at home first, alone
      const since = now.n - (now.used.get(k.id) ?? this.used.get(k.id) ?? -99);
      let E = -Math.log(k.scene[scene] || .025) + (star ? 1.6 : 6) * Math.exp(-(since - 1) / 4) + (k.act === now.act ? .9 : 0) - (fresh ? 1.2 : 0) - (k.move.length > 1 || k.move[0] !== 'still' ? 1.3 * h : 0);
      if (k.move.includes('cross')) E += corner ? -.7 : .3;                                   // side streets are where things come out of
      sum += W[i] = Math.exp(-E / T + mu * ((k.span === 2 ? .25 : 0) + (k.act === 'dodge' ? .22 : 0))) * (star ? STAR * (k.scene[scene] ? 1 : 6) : 1);
    }
    if (!sum) return null; let r = this.rng.next() * sum; for (let i = 0; i < ALL.length; i++) if (W[i] && (r -= W[i]) <= 0) return ALL[i]; return null;
  }
  /** The golden circle. As the city falls out of step, more and more lanes are simply drawn from a hat. */
  _lane(span, taken, now, here) {
    if (span === 3) return 0; const R = this.rng, n = span === 2 ? 2 : 3;
    for (let i = 0; i < 9; i++) {
      let u;
      if (this.chapter) { const law = this._rules(now.s); u = R.chance(.3 * (1 - here.order)) ? R.next() : law.lane(now.turn, law.phase); now.turn++; }
      else { now.turn = (now.turn + (here.waltz ? 1 / 3 : PHI)) % 1; u = !here.waltz && R.chance(.75 * (1 - here.order)) ? R.next() : now.turn; }
      const lane = Math.floor(u * n) - (n - 1) / 2;
      let free = true; for (let c = 0; c < 3; c++) if (Math.abs(c - 1 - lane) < span / 2 && taken[c]) free = false; if (free) return lane;
    }
    return null;
  }
  /** How it moves. Numbers in w are per metre of running, so a thing keeps its appointment at any speed. */
  _motion(e, h, v, corner, known) {
    const R = this.rng, k = e.k; let m = R.pick(k.move); if (k.move.includes('still') && (!known || R.chance(lerp(.7, .2, h)))) m = 'still'; if (corner && k.move.includes('cross') && R.chance(.7)) m = 'cross';
    const will = this.chapter?.motion; if (will < 0 && k.move.includes('still')) m = 'still'; else if (will > 0 && m === 'still' && k.move.length > 1) m = R.pick(k.move.filter(x => x !== 'still')); e.m = m;
    if (m === 'oncoming') e.w = { k: clamp(lerp(.32, .58, h) + .11 * R.gauss(), .3, k.depth > 8 ? .5 : .8) };
    else if (m === 'away') e.w = { k: k.depth > 3.5 ? R.range(.15, .2) : R.range(.15, .35) };
    else if (m === 'cross') { const dir = e.lane < 0 ? (R.chance(.75) ? -1 : 1) : e.lane > 0 ? (R.chance(.75) ? 1 : -1) : R.sign(); e.w = { dir, k: Math.min(R.range(.09, .13) + .08 * h, (6.3 + dir * e.lane * LANE) / (1.35 * v)) }; }
    else if (m === 'drift') {
      // A Lévy flight across the road: mostly shuffling, then suddenly the whole width. The last step is over in good time
      const pace = v * R.range(.6, .95), legs = []; let u = Math.max(9, v * R.range(.75, 1.05)), at = e.lane;
      while (u < 110 && legs.length < 6) { const to = at === 0 ? R.sign() : R.chance(.6) ? 0 : -at; legs.push([u, to]); at = to; u += pace * Math.min(6, 1 + .5 * R.levy(1.3)); }
      e.w = { lock: legs[0][0], pace, legs };
    }
  }
  /** May q follow p? Every lane that is open at p needs a comfortable way on, whether or not anyone sensible would be there. */
  _fits(p, q, rows) {
    let open = false; q.land[0] = q.land[1] = q.land[2] = -9; for (let b = 0; b < 3; b++) if (q.need[b] !== WALL) open = true; if (!open) return false;
    for (let a = 0; a < 3; a++) { if (p.need[a] === WALL) continue; let way = false; const twice = this.chapter && p.need[a] === JUMP && q.t < TWICE; for (let b = 0; b < 3; b++) if (hop(p, a, q, b) && hopped.width >= FLOOR) { if (!twice || q.need[b] !== JUMP) way = true; q.land[b] = Math.max(q.land[b], hopped.land); } if (!way) return false; }
    for (let i = 0; i < q.enc.length; i++) {
      const e = q.enc[i]; for (let j = 0; j < i; j++) if (clash(e, q.enc[j])) return false;
      for (const list of [rows, this.rows]) for (let r = list.length - 1; r >= 0 && list[r].s > q.s - 75; r--) for (const o of list[r].enc) if (clash(e, o)) return false;
    }
    return true;
  }

  // ---- building -----------------------------------------------------------------------------------------------------
  _build(run, rows, via, J) {
    let p = this.last, a = this.lane; const first = p;
    rows.forEach((q, i) => {
      const b = via[i], s0 = p.s, v = q.t > 0 ? (q.s - p.s) / q.t : q.v; q.risk = 1 - hop(p, a, q, b); let lane = a - 1;
      aims((act, t) => { const s = s0 + t * v; if (act === 'left' || act === 'right') { const to = lane + (act === 'left' ? -1 : 1); this.moves.push({ s, end: s + TUNE.laneT * v, key: act, a: lane, b: to }); lane = to; } else this.moves.push({ s, end: s + (act === 'jump' ? TUNE.jumpT : TUNE.slideT) * v, key: act, act }); });
      q.lane = b; q.temperature = CURVE.temperature(heatAt(q.s)); q.bits = J ? J.bits : 1; q.wanted = J ? J.want.bits : 1; q.hazard = J ? J.hazard : 0; q.tension = J ? run.chaos.at(q.b).x : .64;
      if (this.chapter && q.s > this.chapter.goal - CLEAR) { q.enc.length = 0; q.need = [FREE, FREE, FREE]; }      // the last few strides belong to the two of them
      for (const e of q.enc) { const x = encounter({ kind: e.kind, at: e.at, lane: e.lane, m: e.m, w: e.w, seed: this.rng.next() }); (q.live ??= []).push(x); run.encounters.push(x); this.used.set(e.kind, this.count); }
      this.count++; this.rows.push(q); p = q; a = b;
    });
    this.moves.sort((x, y) => x.s - y.s); this.last = p; this.lane = a; this.crowd = J ? J.m.crowd : [0, 1, 2].map(c => c === a ? 1 : 0); if (J) this.turn = rows.turn;
    this.mercy *= .4; this._treats(run, first, rows, !J);
  }

  /** Beans along the best way, over the jumps and round the corners, so that they show it; now and then in a lane that is not. */
  _treats(run, p, rows, lessons) {
    const R = this.treats, end = rows[rows.length - 1].s, D = this.due, near = [p, ...rows];
    if (lessons) {                                                 // one line on each lesson: over it, round it, under it
      for (const q of rows) { const m = this.moves.find(m => !m.act && m.s > q.s - 20 && m.s < q.s); this._line(run, (m ? (m.s + m.end) / 2 + 1 : q.s) - 4, 7, 1.35, null, near); }
      D.bean = end + 12;
    }
    if (D.bean < p.s) D.bean = Math.max(p.s, 12);
    while (D.bean < end - 6) {
      const s = D.bean, v = speedAt(s), h = heatAt(s), d = clamp(.135 * v, 1.25, 2.4), rich = this.chapter ? this.chapter.beans : 1; let n = 5 + R.int(5), at = s;
      const m = this.moves.find(m => m.s > s + 1 && m.s < s + 26); if (m) at = Math.max(s, (m.s + m.end) / 2 - n * d / 2);     // centred on something worth showing
      if (at + (n - 1) * d > end + 1) { n = Math.floor((end + 1 - at) / d) + 1; if (n < 5) break; }
      const stray = m && R.chance(.10 + .30 * h), side = Math.round(this.pathAt(at + n * d / 2).lane) === 0 ? R.sign() : 0, laid = this._line(run, at, n, d, stray ? side : null, near);
      D.bean = at + n * d + Math.max(3, (laid / CURVE.beans(s) / rich - n * d / v) * v * R.range(.75, 1.25));
    }
    if (this.chapter) run.pickups = run.pickups.filter(b => b.s < this.chapter.goal - 3);
    for (const kind of ['pot', 'lid', 'donut']) if (D[kind] < Math.min(end, this.chapter ? this.chapter.goal - 30 : end)) { const s = this._offer(run, kind, p, rows, D[kind]); if (s) D[kind] = s + CURVE[kind] * (this.chapter ? 1 : CURVE.thin(s)) * R.range(.8, 1.2); }
  }
  /** n beans, d metres apart, from s on: along the best way, or straight down `lane`. Returns how many there was room for. */
  _line(run, s, n, d, lane, near) {
    let laid = 0; for (let i = 0; i < n; i++) {
      const x = s + i * d, on = this.pathAt(x), l = lane ?? on.lane, y = lane !== null ? .9 : on.act === 'slide' ? .55 : .9 + this.heightAt(x);
      if (!this._blocked(x, l, y, near)) { run.pickups.push(pickup({ kind: 'bean', s: x, lane: l, y, seed: this.treats.next() })); laid++; }
    }
    return laid;
  }
  _blocked(s, lane, y, rows) {
    for (const q of rows) for (let c = 0; c < 3; c++) if (q.need[c] !== FREE && Math.abs(c - 1 - lane) < .62 && Math.abs(s - q.s) < q.pre[c] * q.v + .5) { if (q.need[c] === JUMP ? y < q.high[c] + .55 : q.need[c] === SLIDE ? y > .8 : true) return true; }
    return false;
  }
  /** Put a pot, a lid or a donut between two rows, in the lane whose detour costs about as much as it should: next to
   *  nothing at first, more later. A detour is measured like everything else: as two hops with a gate in the middle. */
  _offer(run, kind, p, rows, from) {
    const gate = newRow(); let best = null, cost = 1e9;
    for (const q of rows) {
      const a = p.lane ?? 1, b = q.lane, half = q.t / 2, mid = (p.s + q.s) / 2; if (mid < from - 40 || half < .3) { p = q; continue; }
      const straight = hop(p, a, q, b), price = .02 + .2 * heatAt(mid);
      for (let c = 0; c < 3; c++) {
        gate.t = half; gate.v = q.v; for (let i = 0; i < 3; i++) { gate.need[i] = i === c ? FREE : WALL; gate.pre[i] = gate.post[i] = .05; gate.land[i] = -9; }
        const there = hop(p, a, gate, c), w = hopped.width; if (!there || w < FLOOR * .8) continue; gate.land[c] = hopped.land; let on = 0;
        const rest = { ...q, t: half }; for (let d = 0; d < 3; d++) { const x = hop(gate, c, rest, d); if (x > on && hopped.width >= FLOOR * .8) on = x; } if (!on) continue;
        const paid = Math.log(straight / (there * on)), off = c === Math.round(this.pathAt(mid).lane) + 1 ? .35 : 0, C = Math.abs(paid - price) * 4 + off + Math.abs(mid - from) / 90; if (C < cost) { cost = C; best = { s: mid, lane: c - 1 }; }
      }
      p = q;
    }
    if (!best) return 0; run.pickups = run.pickups.filter(b => b.kind !== 'bean' || Math.abs(b.s - best.s) > 1.6 || Math.abs(b.lane - best.lane) > .5);
    run.pickups.push(pickup({ kind, s: best.s, lane: best.lane, y: .95, seed: this.treats.next() })); return best.s;
  }

  // ---- watching -----------------------------------------------------------------------------------------------------
  get skill() { return Math.tanh(this.theta / 1.6); }
  _watch(run) {
    const near = this.rows.find(q => q.s > run.s); if (near && near !== this.near) {
      this.near = near; const I = this.info; I.paths = HORIZON * near.bits; I.target = HORIZON * near.wanted; I.hazard = near.hazard; I.temperature = near.temperature; I.tension = near.tension; I.skill = this.skill;
    }
    while (this.rows.length && this.rows[0].s < run.s - 9) this._judge(this.rows.shift());
    while (this.moves.length > 1 && this.moves[1].end < run.s - 12) { const m = this.moves.shift(); if (!m.act) this.start = m.b; }
    // Quiet mercy: when the mug is nearly empty, a pot stands a little way down the road and the street opens up
    // for a moment. The further you have come, the less anybody cares. Not on the daily route, which is the same for all
    if (!this.daily && run.coffee.ml > 0 && run.coffee.level < .25 && run.s > this.spared + 330) {
      const care = 1 - smooth(500, 3200, run.s); if (this.treats.chance(care)) { this.mercy = care; const i = this.rows.findIndex(q => q.s > run.s + 70); if (i > 0 && !run.pickups.some(p => p.kind === 'pot' && !p.taken && p.s > run.s + 10)) { const s = this._offer(run, 'pot', this.rows[i - 1], this.rows.slice(i), run.s + 75); if (s) this.due.pot = Math.max(this.due.pot, s + 260); } }
      this.spared = run.s;
    }
  }
  /** Hidden matchmaking after Rasch: P(a player clears a row) = 1 / (1 + e^(difficulty − skill)). Every row is an
   *  exam question of known difficulty; the estimate moves by the surprise in the answer. */
  _judge(q) {
    if (!q.live || !q.live.length) return; const hit = q.live.some(e => e.hit && !e.k.soft), brush = !hit && q.live.some(e => e.how === undefined && (e.gap ?? 9) < .2);
    const b = -Math.log((1 - q.risk * .6 - .06) / (q.risk * .6 + .06)), p = 1 / (1 + Math.exp(b - this.theta)); this.theta = clamp(this.theta + .55 * ((hit ? 0 : brush ? .8 : 1) - p), -4, 4);
  }
}
