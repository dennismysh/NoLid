// Ways through: the measuring instrument of the director, and the proof that the street is never closed.
//
// The street ahead is a list of rows. Between two rows a runner may change lane, jump and slide, but each key
// has to be pressed inside a window of time, and the windows follow exactly from the physics in run.js. So for
// every pair (lane a at row p) → (lane b at row q) there is a number: the probability that a person, whose
// presses land a few hundredths of a second off, gets from the one to the other. Put these numbers in a 3 × 3
// matrix for every gap. Then
//
//   · the product of the matrices, summed, is the expected number of input sequences that survive. Sequences that
//     differ only in timing are one and the same way (you can slide the one into the other without touching
//     anything); two ways differ when something stands between them. Its logarithm per second is an entropy:
//     how many bits of freedom the street leaves you each second. The director steers this number.
//   · the same product with (max, ×) in place of (+, ×) is the best single way, and following the maxima back
//     (Viterbi) says which one it is. The figure far ahead runs it. −ln of its value per second is its hazard.
//   · if in every matrix every row that starts from an open lane has an entry with a comfortable window, then
//     no lane is ever a dead end: whatever you did so far, there is a way on. By induction, for ever.
import { LANE } from '../config.js';
import { clamp } from '../core/rng.js';
import { TUNE } from './run.js';                    // (a circular import, so TUNE is only touched inside functions)

export const FREE = 0, JUMP = 1, SLIDE = 2, WALL = 3;
export const PERSON = {                             // whose hands we have in mind while building the street
  sigma: .055,                                      // spread of a well-meant press, seconds
  slip: .012,                                       // and now and then a finger does something else entirely
  gap: .12,                                         // two presses cannot be closer together than this
  react: .28,                                       // from seeing to pressing
  rest: .05,                                        // feet on the ground between two jumps …
  late: .06,                                        // … even if the first of them came this much too late
};
export const FLOOR = .17;                           // seconds: the tightest window the city may ever *force* on you

/** A row: `t` seconds after the one before it, met at speed `v`, with encounters `enc`. For each lane: what it
 *  asks of you, from how long before to how long after the row's own instant the lane is taken, how high you
 *  must jump, how far a crossing thing swings, how early the matter can be seen, and when a jumper is back on
 *  the ground. */
export const newRow = (s = 0, v = 9, t = 0) => ({ s, v, t, b: 0, enc: [], need: [0, 0, 0], pre: [0, 0, 0], post: [0, 0, 0], high: [0, 0, 0], swing: [0, 0, 0], seen: [9, 9, 9], tall: [false, false, false], land: [-9, -9, -9], first: -.12 });

/** Seconds before the meeting at which a person can know where a thing is going to be. */
function sight(e, v) {
  if (e.m === 'drift') return e.w.legs.length ? e.w.legs[0][0] / v : 9;
  if (e.m === 'cross') return Math.min(2.5, (6.3 + e.w.dir * e.lane * LANE) / e.w.k / v);     // it has to come out of a doorway first
  return 9;
}

/** Work out what row q asks of each lane. p is the row before it: a bus can still be standing there. */
export function ask(q, p) {
  const T = TUNE, v = q.v;
  for (let c = 0; c < 3; c++) { q.need[c] = FREE; q.pre[c] = q.post[c] = q.high[c] = q.swing[c] = 0; q.seen[c] = 9; q.tall[c] = false; }
  for (const e of q.enc) {
    const k = e.k; if (k.surface) continue;
    const closing = e.m === 'oncoming' ? 1 + e.w.k : e.m === 'away' ? 1 - e.w.k : 1, d = (k.depth / 2 + T.reach) / closing;      // metres of running during which it is beside you
    const swing = e.m === 'cross' ? e.w.k * d : 0, half = k.span * LANE / 2 - .16 + T.body + swing, act = k.act === 'jump' ? JUMP : k.act === 'slide' ? SLIDE : WALL;
    for (let c = 0; c < 3; c++) {
      if (Math.abs((c - 1 - e.lane) * LANE) >= half) continue;
      q.need[c] = q.need[c] === FREE || q.need[c] === act ? act : WALL;                      // asked to jump and to slide at once: no
      q.pre[c] = Math.max(q.pre[c], d / v); q.post[c] = Math.max(q.post[c], d / v); q.swing[c] = Math.max(q.swing[c], swing);
      if (act === JUMP) q.high[c] = Math.max(q.high[c], .02, k.h[1] - .16);
      q.seen[c] = Math.min(q.seen[c], sight(e, v)); if (k.h[1] > 1.4 && k.h[0] < 1) q.tall[c] = true;
    }
  }
  if (p) for (let c = 0; c < 3; c++) {
    if (p.need[c] !== FREE && p.post[c] > q.t) { q.need[c] = WALL; q.pre[c] = q.t; q.post[c] = Math.max(q.post[c], p.post[c] - q.t); }
    if (p.tall[c]) q.seen[c] = Math.min(q.seen[c], q.t - p.post[c] + .1);                    // you cannot see what a van is hiding
  }
}

/** Seconds after the press at which a lane change is the fraction f of the way across: the inverse of the
 *  minimum-jerk curve 10t³ − 15t⁴ + 6t⁵ that run.js moves along. */
export function crossed(f) { let t = .5 + (f - .5) / 1.875; for (let i = 0; i < 3; i++) { const u = t * t; t -= (u * t * (10 - 15 * t + 6 * u) - f) / (30 * u * (1 - t) * (1 - t)); } return t * TUNE.laneT; }
/** P(|a press that is aimed at the middle of a window| stays inside it) for a window of w seconds. */
export function inside(w, sigma) { if (w <= 0) return 0; const x = w / (2.8284 * sigma), t = 1 / (1 + .47047 * x); return 1 - t * (.3480242 + t * (-.0958798 + t * .7478556)) * Math.exp(-x * x); }

// the hop being examined: up to three presses, the window [E, L] of each in seconds after row p, and its effective width
const E = [0, 0, 0], L = [0, 0, 0], A = ['', '', ''], W = [0, 0, 0];
const ONE = [[0]], SIDEWAYS = [[0, 1]], BOTH = [[0, 1], [1, 0]], ALL = [[0, 1, 2], [0, 2, 1], [2, 0, 1]];      // in which orders they can be made
export const hopped = { p: 0, width: 0, land: -9, n: 0, order: ONE[0] };
const same = (r, a, b) => r.need[a] === r.need[b] && r.post[b] <= r.post[a] + .02 && r.high[b] <= r.high[a];     // whoever clears a clears b

/** From lane a at row p to lane b at row q (lanes 0, 1, 2): the probability that `who` makes it. Details in `hopped`. */
export function hop(p, a, q, b, who = PERSON) {
  const H = hopped, T = TUNE, D = q.t, need = q.need[b]; H.p = 0; H.width = -1; H.n = 0; H.land = p.land[a] - D;
  if (need === WALL || p.need[a] === WALL) return 0;
  const known = D - Math.min(q.seen[a], q.seen[b]) + who.react, from = Math.max(p.first, known), dir = b > a ? 1 : -1, blur = Math.abs(b - a) > 1 ? .01 : 0; let n = 0;     // (two quick steps to the side blur into one longer curve)
  // --- sideways: not into a lane that is still taken at p, and out of the old one before q takes it
  for (let c = a; c !== b; c += dir, n++) {
    const to = c + dir; A[n] = dir < 0 ? 'left' : 'right';
    E[n] = Math.max(from, p.need[to] === FREE || same(p, a, to) ? -1 : p.post[to] - crossed((LANE - .9 - p.swing[to]) / LANE) + blur);
    L[n] = q.need[c] === FREE || same(q, b, c) ? D - .02 : D - q.pre[c] - crossed((.9 + q.swing[c]) / LANE) - blur;
  }
  // --- up: feet high enough all the while it is beneath you
  if (need === JUMP) {
    const x = Math.sqrt(1 - q.high[b] / T.jumpH), up = (1 - x) / 2 * T.jumpT, down = (1 + x) / 2 * T.jumpT, l = D - q.pre[b] - up; let e = D + q.post[b] - down;
    if (p.need[a] === SLIDE) e = Math.max(e, p.post[a]);                                      // no jumping under a banner
    if (p.land[a] > l - who.rest) return 0;                                                        // still in the air from the last one, or as good as
    if (p.land[a] > e) e = Math.max(e, p.land[a] - T.buffer * .6);                            // a press just before landing counts
    e = Math.max(e, from); A[n] = 'jump'; E[n] = e; L[n] = l; n++;
  }
  // --- down: a slide lasts .66 s, and pressed in the air it drops you first
  else if (need === SLIDE) {
    let e = D + q.post[b] - T.slideT, l = D - q.pre[b]; if (p.need[a] === JUMP) e = Math.max(e, p.post[a]); if (p.land[a] > l) l -= .18;
    A[n] = 'slide'; E[n] = Math.max(e, from); L[n] = l; n++; H.land = -9;
  }
  H.n = n; if (!n) { H.width = 9; H.p = 1; return 1; }
  const orders = n === 1 ? ONE : n === 3 ? ALL : a === b || Math.abs(b - a) === 1 ? BOTH : SIDEWAYS;
  // Several presses must share the time. Press j comes at least (j − i)·gap after press i, so with an equal
  // amount of slack for all, the pair (i, j) leaves 2·slack ≤ Lⱼ − Eᵢ − (j − i)·gap. Take the best order.
  let best = -9; H.order = orders[0];
  for (const o of orders) { let w = 9; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) w = Math.min(w, L[o[j]] - E[o[i]] - (j - i) * who.gap); if (w > best) { best = w; H.order = o; } }
  H.width = best; if (best <= 0) return 0;
  const o = H.order; let P = 1;
  for (let i = 0; i < n; i++) { let w = L[o[i]] - E[o[i]]; for (let j = 0; j < n; j++) if (j !== i) w = Math.min(w, j > i ? L[o[j]] - E[o[i]] - (j - i) * who.gap : L[o[i]] - E[o[j]] - (i - j) * who.gap); P *= inside(w, who.sigma) * (1 - who.slip); }
  if (need === JUMP) { const late = clamp(best / 2 - .06, 0, who.late); aims((act, t) => { if (act === 'jump') H.land = Math.max(t + late, p.land[a]) + T.jumpT - D; }, who.gap); }   // busy hands jump late, and land late
  return H.p = P;
}

/** When to press what, for the hop just examined: every press in the middle of the room it has. Calls f(action, seconds after row p). */
export function aims(f, gap = PERSON.gap) {
  const { n, order: o, width } = hopped, m = width / 2; let e = -9; if (!n) return;
  for (let i = 0; i < n; i++) W[i] = e = Math.max(E[o[i]] + m, e + (i ? gap : 0));
  let l = 99; for (let i = n - 1; i >= 0; i--) { l = Math.min(L[o[i]] - m, l - (i < n - 1 ? gap : 0)); W[i] = (W[i] + l) / 2; }
  for (let i = 0; i < n; i++) f(A[o[i]], W[i]);
}

/** Survey rows[0..n) from row p, where `crowd` says how likely one is to be in each lane there and `lane` is where
 *  the best way so far has led. Returns the measurements; `via` is the best way, one lane (0..2) per row. */
export function survey(p, rows, n, crowd, lane, who = PERSON) {
  const out = { ways: 0, best: 0, open: true, width: 9, via: new Array(n), crowd: [0, 0, 0], time: 0 }, back = [];
  let F = crowd.slice(), V = [0, 0, 0]; V[lane] = 1;
  for (let i = 0; i < n; i++) {
    const q = rows[i], F1 = [0, 0, 0], V1 = [0, 0, 0], from = [-1, -1, -1], safe = [false, false, false]; out.time += q.t; q.land[0] = q.land[1] = q.land[2] = -9;
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
      const w = hop(p, a, q, b, who); if (!w) continue;
      F1[b] += F[a] * w; if (hopped.width < FLOOR) continue;                                    // possible, but nobody may be made to do it
      safe[a] = true; q.land[b] = Math.max(q.land[b], hopped.land); if (V[a] * w > V1[b]) { V1[b] = V[a] * w; from[b] = a; }
    }
    for (let a = 0; a < 3; a++) if (p.need[a] !== WALL && !safe[a]) out.open = false;         // somebody could be standing there with nowhere to go
    back.push(from); F = F1; V = V1; p = q;
  }
  out.ways = F[0] + F[1] + F[2]; let b = 1; for (let c = 0; c < 3; c++) if (V[c] > V[b] * 1.0001) b = c; out.best = V[b];
  if (out.ways > 0) for (let c = 0; c < 3; c++) out.crowd[c] = F[c] / out.ways;
  for (let i = n - 1; i >= 0; i--) { out.via[i] = b; b = back[i][b]; if (b < 0) { out.open = false; break; } }
  return out;
}
