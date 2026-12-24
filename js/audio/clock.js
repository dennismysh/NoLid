// Where the music is. The runner's feet are the conductor: one quarter note per footfall, so q = 2 · run.beat.
// Positions are always in quarters; only at the very last moment are they turned into seconds, by asking the clock.
import { beatLen } from '../sim/pace.js';
import { damp } from '../core/rng.js';

/** Follows run.beat. The simulation moves in steps of 1/120 s and frames come when they like, so the raw beat jitters by
 *  a few milliseconds and is half a step behind on average (hence rate / 240); the clock coasts at the tempo the legs imply and leans gently towards the truth. */
export class FootClock {
  constructor() { this.reset(); }
  reset() { this.t = -1; this.q = 0; this.rate = 0; this.push = 0; this.scale = 1; this.runT = 0; this.jumped = true; }
  follow(run, now) {
    const q = run.beat * 2 + this.rate / 240, dt = now - this.t, L = beatLen(run.s) / 2; this.jumped = false;
    if (this.t < 0 || dt <= 0 || dt > .5) { if (dt === 0) return; this.q = q; this.jumped = true; this.scale = this.t < 0 ? 1 : this.scale; }
    else {
      this.scale = damp(this.scale, Math.min(1.5, (run.t - this.runT) / dt), 14, dt);           // slow motion is sim time running behind real time
      const guess = this.q + this.travel(dt), off = q - guess; if (Math.abs(off) > .7) { this.q = q; this.jumped = true; } else this.q = guess + off * (1 - Math.exp(-dt / .2));
    }
    const slow = Math.abs(this.scale - 1) < .16 ? 1 : this.scale;                 // whole steps per frame make this flicker by a few per cent; only believe real slow motion
    this.t = now; this.runT = run.t; this.rate = run.v / L * slow; this.push = run.az / L * slow;
  }
  /** Quarters covered in the next `s` seconds: legs that are speeding up or slowing down finish doing so (a sixth of a second is typical). */
  travel(s) { const k = 6, e = 1 - Math.exp(-k * s); return Math.max(0, this.rate * s + this.push * (s / k - e / (k * k))); }
  /** When will we be at q? (audio time) */
  at(q) {
    const d = q - this.q, r = Math.max(this.rate, .2); let s = d / r; if (d <= 0) return this.t + s;
    for (let i = 0; i < 4; i++) { const k = 6, f = this.travel(s) - d, g = Math.max(r * .15, this.rate + this.push * (1 - Math.exp(-k * s)) / k); s = Math.max(0, s - f / g); } return this.t + s;
  }
  reaches(q, t) { return t <= this.t ? this.q >= q : this.q + this.travel(t - this.t) >= q; }
}

/** Nobody is running: a clock of its own, slow. */
export class RestClock {
  constructor(rate) { this.rate = rate; this.t = 0; this.q = 0; this.jumped = false; }
  start(now, q = 0) { this.t = now; this.q = q; }
  follow(run, now) { const dt = now - this.t; if (dt > .5) { this.t = now; this.jumped = true; return; } this.jumped = false; this.q += dt * this.rate; this.t = now; }
  at(q) { return this.t + (q - this.q) / this.rate; }
  reaches(q, t) { return this.q + (t - this.t) * this.rate >= q; }
}
