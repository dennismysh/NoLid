// Order into chaos. One dial, heat(s), turns while you run, and a few small pieces of real mathematics
// hang on it: a logistic map (how tense is this bar?), Kuramoto's oscillators (is the city in step?),
// pink noise (busy spells and quiet ones) and an Ornstein–Uhlenbeck wind.
//
// The first three are written down in advance, beat by beat, like a score. The director has to know how
// tense the bar two hundred metres away will be before anybody gets there, and on the daily route everyone
// must get the same city however clumsily they run it. So the state at beat n depends on the seed and on n,
// never on the clock; step() merely reads the score at the runner's place. Only the wind lives in real time.
import { clamp, damp, lerp, smooth } from '../core/rng.js';
import { advanceBeats, beatLen, cadenceAt } from './pace.js';

const TAU = 2 * Math.PI;

/** The dial: 0 at the café door, 1 at infinity. A Hill curve: the odds of chaos, h / (1 − h), grow as a
 *  power of the distance and are even at 846 m. (.20 at 250 m, .45 at 700 m, .60 at 1200 m, .79 at 2700 m) */
export const heatAt = s => { const odds = Math.pow(Math.max(0, s) / 846, 1.16); return odds / (1 + odds); };

// ---- The logistic map, x → r x (1 − x), once a bar -------------------------------------------------------
// r is the dial's reading in the map's own units, pinned to places in the city: the fixed point splits in two
// at 90 m (every other bar is hard), the pair into four at 350 m, and after the whole cascade (Feigenbaum:
// each split comes 4.669 times sooner than the last) the pattern is gone at 600 m. It is not noise even then,
// only unpredictable.
const FEIGENBAUM = 3.5699457, THREE = 1 + Math.sqrt(8), THREE_END = 3.8415;       // a 3-cycle is stable in between
const R_AT = [[0, 2.8], [90, 3], [350, 1 + Math.sqrt(6)], [600, FEIGENBAUM], [1440, THREE - 2e-4]];
export const WALTZ = { from: 1440, beats: 24 };    // the window opens on the first downbeat after `from`, metres

/** r at distance s, outside the waltz. `end` is where the waltz stopped, or Infinity if it has not. */
function rAt(s, end) {
  if (s >= end) return 3.99 - (3.99 - THREE_END) * Math.exp(-(s - end) / 900);
  let i = 0; while (i < R_AT.length - 2 && s > R_AT[i + 1][0]) i++;
  const [s0, r0] = R_AT[i], [s1, r1] = R_AT[i + 1];
  return lerp(r0, r1, clamp((s - s0) / (s1 - s0)));
}

// ---- Kuramoto: 48 walkers, each with a cadence of their own, each listening to everybody -------------------
// dθᵢ/dt = ωᵢ + K·R·sin(ψ − θᵢ), where R e^{iψ} is the mean of all e^{iθ}. With Lorentzian ω of half-width γ
// the crowd can hold its step only while K > K_c = 2γ; there R = √(1 − K_c/K). Time is counted in beats, so γ is
// "how far a walker strays from the music in one beat if nobody is listening": five per cent of a cycle.
const N = 48, GAMMA = TAU * .05, CUT = 5;                          // nobody walks more than CUT·γ off the beat
const INSIDE = 2 / Math.PI * Math.atan(CUT);                       // the part of the Lorentzian that is left …
export const K_C = 2 * GAMMA * INSIDE;                             // … which moves K_c = 2 / (π g(0)) a little
const NOISE = .012;                                                // everybody stumbles now and then
/** Coupling in units of K_c: about 3 when the lessons are over, 1 near 650 m, .35 in the end. */
const couplingAt = h => .35 + 5 * Math.pow(1 - h, 3.7);

const BEATS = 128, MASK = BEATS - 1, SUB = 8, PER = 4;             // ring of beats; integration steps and stored frames per beat
const AHEAD = 330;                                                 // metres of score kept in front of the runner
const LOG = 256;                                                   // beats of history for the panel

export class Chaos {
  constructor(rng, run) {
    const c = run?.chapter; this.waltzFrom = !c ? WALTZ.from : c.waltz ? c.from + c.long * .3 : Infinity; this.windy = c ? c.wind : 1;       // a chapter waltzes if it says so, wherever it is
    this.rng = rng; this.wrng = rng.fork('wind');
    // what everyone reads: the present
    this.heat = 0; this.order = 1; this.pink = 0; this.waltz = false; this.wind = 0; this.print = 0;
    this.r = 2.8; this.x = .643; this.K = couplingAt(0) * K_C; this.Kc = K_C; this.lyapunov = -.2; this.bar = 0; this.barBeat = 0;
    this.phases = new Float32Array(N);
    // the score, one entry per beat: distance, r, x, order, pink, waltz, number of the bar and beat within it
    this.S = new Float64Array(BEATS); this.R = new Float32Array(BEATS); this.X = new Float32Array(BEATS); this.O = new Float32Array(BEATS);
    this.P = new Float32Array(BEATS); this.W = new Uint8Array(BEATS); this.B = new Int32Array(BEATS); this.I = new Uint8Array(BEATS);
    this.F = new Float32Array(BEATS * PER * N);                    // the walkers' offsets from the beat, PER frames a beat
    this.end = null;                                               // first beat not written yet; null: nothing is
    // natural cadences: the quantiles of the truncated Lorentzian, dealt out at random. Even spacing instead of
    // a random draw means the crowd as a whole never drifts, and every run crosses K_c at the same place
    this.omega = new Float64Array(N); this.theta = new Float64Array(N); this.cos = new Float64Array(N); this.sin = new Float64Array(N); const deal = [...Array(N).keys()];
    for (let i = N - 1; i > 0; i--) { const j = rng.int(i + 1); [deal[i], deal[j]] = [deal[j], deal[i]]; }
    for (let i = 0; i < N; i++) this.omega[deal[i]] = GAMMA * Math.tan(((i + .5) / N - .5) * 2 * Math.atan(CUT));
    this.R0 = 1; for (let i = 0; i < 24; i++) this._crowd(couplingAt(0) * K_C);         // let them fall in
    this.idle = 0; this._show(0);
    // the panel (key L) draws these: one entry per beat, the newest at (log.i − 1) mod log.n, log.count so far.
    // paths and target are log2 of a number of ways through, as in director.info
    this.log = { n: LOG, i: 0, count: 0, s: new Float32Array(LOG), r: new Float32Array(LOG), x: new Float32Array(LOG), order: new Float32Array(LOG), paths: new Float32Array(LOG), target: new Float32Array(LOG), hazard: new Float32Array(LOG), lyapunov: new Float32Array(LOG) };
    this.ou = 0; this.gust = null; this.nextGust = 260 + 200 * this.wrng.next();
  }

  // ---- writing ahead ------------------------------------------------------------------------------------
  /** Begin the score at a beat and a place. Always (0, 0), except when a developer starts further along. */
  _begin(beat, s) {
    const n = Math.floor(beat); this.end = n; this.s1 = s - (beat - n) * beatLen(s); this.waltzEnd = s > WALTZ.from + 250 ? 0 : Infinity; if (this.windy > 1) this.nextGust = s + 70 + 60 * this.wrng.next();
    this.W0 = this.W1 = -1; this.barNo = -1; this.barLeft = 0;
    this.xx = .25 + .02 * this.rng.next();                         // far enough from the fixed point to be heard; and by
    this.rows = Array.from({ length: 6 }, () => this.rng.range(-1, 1));                // 1 km that hair's breadth is all the difference
    if (this.s1 > 9) { for (let i = 0; i < 60; i++) this._crowd(couplingAt(heatAt(s)) * K_C); for (let i = 0; i < 40; i++) this.xx = this._logistic(this.xx, rAt(s, this.waltzEnd)); }
  }
  _logistic(x, r) { return clamp(r * x * (1 - x), .001, .999); }

  /** One beat of Kuramoto. Returns the mean order over the beat; fills `frames` (if given) from index `o`. */
  _crowd(K, frames, o) {
    const th = this.theta, w = this.omega, C = this.cos, S = this.sin, h = 1 / SUB, kick = Math.sqrt(2 * NOISE * h); let sum = 0;
    for (let k = 0; k < SUB; k++) {
      let cx = 0, cy = 0; for (let i = 0; i < N; i++) { cx += C[i] = Math.cos(th[i]); cy += S[i] = Math.sin(th[i]); } cx /= N; cy /= N;
      if (frames && k % (SUB / PER) === 0) { const q = o + k / (SUB / PER) * N; for (let i = 0; i < N; i++) frames[q + i] = th[i]; }
      sum += Math.hypot(cx, cy);
      // Turning everyone by the same angle changes nothing in the model, so we may: the whole crowd is turned,
      // gently, until its mean step falls on the beat of the music. The band follows the crowd, not the reverse.
      const turn = 1.2 * cy;
      for (let i = 0; i < N; i++) th[i] += h * (w[i] + K * (cy * C[i] - cx * S[i]) - turn) + kick * this.rng.gauss();
    }
    return sum / SUB;
  }

  /** Write the next beat of the score. */
  _write() {
    const n = this.end, j = n & MASK, s = this.s1, h = heatAt(s); this.S[j] = s;
    if (this.W0 < 0 && s >= this.waltzFrom && (this.waltzEnd === Infinity || this.waltzFrom !== WALTZ.from) && n % 12 === 0) { this.W0 = n; this.W1 = n + WALTZ.beats; this.barLeft = 0; }   // a downbeat in three and in four
    if (n === this.W1) { this.waltzEnd = s; this.barLeft = 0; }
    const waltz = n >= this.W0 && n < this.W1;
    if (this.barLeft === 0) {                                      // a new bar: one step of the map
      this.barLeft = waltz ? 3 : 4 - ((n % 4) + 4) % 4; this.barLen = this.barLeft; this.barNo++;
      this.rr = waltz ? lerp(3.8305, THREE_END, (n - this.W0) / WALTZ.beats) : rAt(s, this.waltzEnd);
      this.xx = this._logistic(this.xx, this.rr);
      if (n === this.W0) this.xx = this._capture(this.xx);
      if (n === this.W1) this.xx = clamp(this.xx + this.rng.sign() * this.rng.range(.05, .13), .02, .95);   // somebody trips, and the three is lost
    }
    this.R[j] = this.rr; this.X[j] = this.xx; this.B[j] = this.barNo; this.I[j] = this.barLen - this.barLeft; this.barLeft--; this.W[j] = waltz ? 1 : 0;
    // Voss and McCartney's pink noise: six dice; at beat n only the die number ctz(n) is thrown again, so the
    // first changes every second beat, the last every sixty-four, and the sum has equal power in every octave
    if (n > 0) { const die = Math.min(5, 31 - Math.clz32(n & -n)); this.rows[die] = this.rng.range(-1, 1); }
    this.P[j] = clamp(this.rows.reduce((a, b) => a + b, 0) / 2.6, -1, 1);
    const R = this._crowd(couplingAt(h) * K_C, this.F, j * PER * N); this.R0 += (R - this.R0) * .45; this.O[j] = this.R0;
    this.s1 = advanceBeats(s, 1); this.end = n + 1;
  }
  /** Chaos passes close to every one of its own periodic orbits, so a tiny push at the right moment is enough to
   *  make it stay on one (Ott, Grebogi and Yorke, 1990). Here: onto the 3-cycle, as the window opens. */
  _capture(x) {
    let y = .5; const cycle = []; for (let i = 0; i < 300; i++) y = this._logistic(y, 3.8319); for (let i = 0; i < 3; i++) cycle.push(y = this._logistic(y, 3.8319));
    return cycle.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
  }

  // ---- reading ahead (for the director) -------------------------------------------------------------------
  /** Is beat n written yet? */
  ready(n) { return this.end !== null && n < this.end - 1; }
  /** The score at beat n (which may lie between two beats). */
  at(n) { const i = Math.floor(n) & MASK, j = (i + 1) & MASK, f = n - Math.floor(n); return { r: this.R[i], x: this.X[i], order: lerp(this.O[i], this.O[j], f), pink: lerp(this.P[i], this.P[j], f), waltz: !!this.W[i], bar: this.B[i], beat: this.I[i] + f }; }
  /** Where beat n falls in the street, metres. */
  place(n) { const i = Math.floor(n), f = n - i; return lerp(this.S[i & MASK], this.S[(i + 1) & MASK], f); }

  // ---- the present ----------------------------------------------------------------------------------------
  step(dt, ds, run) {
    if (run.started) {
      if (this.end === null || run.beat < this.end - BEATS + 2 || Math.abs(this.place(run.beat) - run.s) > 30) { this._begin(run.beat, run.s); this._write(); this._write(); }
      for (let i = 0; i < 2 && this.s1 < run.s + AHEAD; i++) this._write();        // at most two beats a step: spread the work
      this.idle = damp(this.idle, Math.round(this.idle), 2.5, dt);
    } else this.idle += dt * cadenceAt(0) / 2;                       // on the title screen the city is already walking
    this.heat = heatAt(run.s); this.K = couplingAt(this.heat) * K_C;
    if (this.end !== null) {
      const b = run.beat, n = Math.floor(b), now = this.at(b); this.r = now.r; this.x = now.x; this.order = now.order; this.pink = damp(this.pink, now.pink, 3, dt); this.waltz = now.waltz; this.barBeat = now.beat;
      if (now.bar !== this.bar) {                                   // Lyapunov's exponent: the mean of ln|f′|, forgetting slowly.
        this.bar = now.bar;                                         // Below 0 neighbours agree in the end, above 0 they part for good
        this.lyapunov += (Math.max(-2.5, Math.log(Math.abs(now.r * (1 - 2 * now.x)) + 1e-9)) - this.lyapunov) * .1;
      }
      if (n !== this.beat) { this.beat = n; this._note(run); }
    }
    this._show(run.beat); this._wind(dt, ds, run);
    // how badly the city is printed today: exact at first, then the colour starts to slip under the ink
    this.print = clamp(Math.pow(this.heat, 1.7) * (.85 + .3 * this.pink) + .12 * this.heat * (1 - this.order));
  }
  /** Everyone's phase in radians: the beat, plus however far they have strayed from it. */
  _show(beat) {
    const base = TAU * (beat + this.idle), ph = this.phases; if (this.end === null) { for (let i = 0; i < N; i++) ph[i] = base + this.theta[i]; return; }
    const q = beat * PER, k = Math.floor(q), f = q - k, a = (k & (BEATS * PER - 1)) * N, b = ((k + 1) & (BEATS * PER - 1)) * N, F = this.F;
    for (let i = 0; i < N; i++) ph[i] = base + F[a + i] + (F[b + i] - F[a + i]) * f;
  }
  _note(run) {
    const L = this.log, i = L.i, d = run.director?.info; L.s[i] = run.s; L.r[i] = this.r; L.x[i] = this.x; L.order[i] = this.order; L.lyapunov[i] = this.lyapunov;
    L.paths[i] = d?.paths ?? 0; L.target[i] = d?.target ?? 0; L.hazard[i] = d?.hazard ?? 0; L.i = (i + 1) % L.n; L.count++;
  }
  /** Ornstein–Uhlenbeck: noise that is always being called home. Its spread grows with the heat; on top of it
   *  now and then a gust, a Poisson process along the street. */
  _wind(dt, ds, run) {
    const h = this.heat, back = 1 / 2.4, a = Math.exp(-back * dt); this.ou = this.ou * a + Math.sqrt(1 - a * a) * this.wrng.gauss();
    let push = 0; const g = this.gust;
    if (g) { g.t += dt; push = g.dir * g.power * Math.min(1, g.t / .22) * Math.exp(-Math.max(0, g.t - .3) / .7); if (g.t > 4) this.gust = null; }
    if (run.started && !run.over && run.s > this.nextGust) {
      const R = this.wrng; this.gust = { t: 0, dir: this.ou > 0 ? 1 : -1, power: clamp(.35 + .45 * h + .2 * R.gauss(), .3, 1) }; run.emit('gust', { dir: this.gust.dir, power: this.gust.power });
      this.nextGust = run.s + 60 - Math.log(1 - R.next()) * lerp(420, 130, smooth(.15, .85, h)) / this.windy ** 2;
    }
    this.wind = clamp(((.07 + .33 * h) * this.ou + push) * this.windy, -1, 1);
  }
}
