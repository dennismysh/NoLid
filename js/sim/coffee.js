// The coffee: a liquid sloshing in an upright cylinder. Pure maths, no graphics.
//
// A liquid in a round mug can only slosh in certain shapes ("modes"). Each has a wave number k, set by the
// Bessel function whose slope vanishes at the wall, and swings at its own frequency:
//     w² = k · tanh(k·h) · (g + vertical acceleration)
// Two things follow, and the game is built on both. The tanh makes a shallow mug swing slowly, so the rhythm
// that suits you changes as you spill. And the vertical acceleration sits inside the frequency, so anything
// that shakes the mug up and down at twice its rhythm (footfalls, cobbles, landings) pumps the wave the way
// a child pumps a swing.
//
//   tilt    k = 1.841/R   the surface rocks from side to side, one oscillator in x and one in z
//   lobes   k = 3.054/R   two humps opposite each other: the small chop on top
//   ring    k = 3.832/R   the middle goes up when the rim goes down: jumps and landings
//
// Heights are measured at the wall, in one unit throughout: `limit` is the height at which a crest reaches the
// rim. x is right, z is toward the camera, so accelerating down the street piles coffee up at +z.
import { FULL_ML } from './kinds.js';

const G = 9.81, R = .2;                                  // a mug scaled up until its wave is slow enough to play against
const K_TILT = 1.841 / R, K_LOBE = 3.054 / R, K_RING = 3.832 / R;
const H_LAST = .04, H_FULL = .27;                        // metres of coffee in that mug: at the last sip, and full
const STEP = 1 / 120;                                    // longer steps are cut into these

export const FEEL = {
  push: .42,           // wave per unit of sideways acceleration (the arm soaks up the rest)
  surge: .30,          // the same, along the street
  sway: 1.9, bob: .16, // what running does to the mug: side to side once a beat, up and down once a footfall
  air: .48,            // weight left while you are off the ground
  lift: 3.3,           // how hard take-off throws the middle of the surface up
  slam: .72, dive: 1.13, // how hard a landing throws it at the wall; a landing with 'slide' pressed is harder still
  brace: .035,         // how much a landing also works on whatever wave is already there
  cobble: 28, shake: 4.6, // cobbles: random shoves, and a pump (they shake at every frequency, so also at the wrong one)
  gust: .39,           // lean of the surface at full wind
  damp: .074, chop: .085, // share of critical damping: tilt; lobes and ring
  flow: 145, gulp: 7,  // how fast coffee goes over the rim, and how much makes one gulp
};

export class Coffee {
  constructor(rng) {
    this.rng = rng;
    this.ml = FULL_ML; this.shown = FULL_ML;             // shown: eased, for display
    this.sealed = false;                                 // a lid (or a donut): it sloshes, nothing leaves
    this.onSpill = null;                                 // (ml, angle, power, cause); angle 0 is +x, a quarter turn is +z
    // surface height at the wall, and its rate of change per second
    this.tiltX = 0; this.tiltZ = 0; this.ring = 0; this.lobeC = 0; this.lobeS = 0;
    this._vx = 0; this._vz = 0; this._vr = 0; this._vc = 0; this._vs = 0;
    this.amp = 0;                                        // how high the wave is swinging (does not flicker with the wave itself)
    this.crest = 0; this.crestX = 1; this.crestZ = 0;    // the highest point of the wall that is wet right now, and where it is
    this._pour = 0; this._peak = 0; this._pourT = 0;     // the gulp now going over the rim
    this._late = 0; this._lateT = 0; this._lateCause = '';   // the rest of a crash, which goes over as the wave comes back
    this._air = false; this._wind = 0; this._n = [0, 0, 0, 0]; this._noiseT = 0; this._tuned = -1;
    this._tune();
  }

  /** Start with a mug that is not quite full. */
  fill(ml) { this.ml = this.shown = ml; this._tune(); }

  get level() { return this.ml / FULL_ML; }
  /** Rate of the tilt, scaled so that a free wave draws a circle: plot (tiltX, velX) for a phase portrait. */
  get velX() { return this._vx / this._w; }
  get velZ() { return this._vz / this._w; }

  /** Everything that depends on how much is left. */
  _tune() {
    const level = this.ml / FULL_ML; if (Math.abs(level - this._tuned) < 1e-4) return; this._tuned = level;
    const h = H_LAST + (H_FULL - H_LAST) * level, w2 = k => G * k * Math.tanh(k * h), empty = 1 - level;
    this._w2 = w2(K_TILT); this._w2lobe = w2(K_LOBE); this._w2ring = w2(K_RING); this._w = Math.sqrt(this._w2);
    /** Natural frequency of the tilt, Hz. */
    this.freq = this._w / (2 * Math.PI);
    // A shallow wave is harder to start but climbs further up the wall when it gets there; together: in proportion to w.
    this._gain = Math.sqrt(this._w2 / (G * K_TILT * Math.tanh(K_TILT * H_FULL)));
    /** Crest height at which coffee goes over the rim. More wall is free as the mug empties. */
    this.limit = .55 * (1 + .80 * empty + .48 * empty * empty);
    this._soft = .16 * level - .10;                      // tall waves swing a little slower in a deep mug, faster in a shallow one
    this._d = 2 * FEEL.damp * (1 + .35 * empty * empty) * this._w; this._dc = 2 * FEEL.chop * Math.sqrt(this._w2lobe);
  }

  /** ax, ay, az: acceleration of the runner in m/s² (sideways, up, down the street). */
  step(dt, ax, ay, az, run) {
    const n = Math.max(1, Math.round(dt / STEP)), h = dt / n;
    for (let i = 0; i < n; i++) this._sub(h, ax, ay, az, run);
    this.shown += (this.ml - this.shown) * Math.min(1, dt * 7);
  }

  _sub(dt, ax, ay, az, run) {
    this._tune();
    const F = FEEL, w2 = this._w2, gain = this._gain, air = ay < -1;
    let weight = 1, fx = -F.push * gain * ax, fz = F.surge * gain * az, fr = 0, fc = 0, fs = 0;

    if (air) {                                           // nearly weightless: the wave keeps its speed and loses what pulls it back
      weight = F.air; if (!this._air) this._vr -= F.lift;
    } else if (run.started && !run.over) {
      // Two footfalls to a beat. The hips sway once a beat and the mug bobs once a footfall, which is why coffee
      // spills when you walk: both can land on the mug's own rhythm.
      const pace = run.cadence / 3, feet = run.sliding ? .35 : pace * pace, p = run.beat * 2 * Math.PI, c = Math.cos(p);
      fx += F.sway * feet * c; weight += F.bob * feet * (2 * c * c - 1); fr += F.sway * feet * .8 * Math.sin(2 * p);
    }
    this._air = air;

    if (run.rattle > 0) {                                // cobbles: noise, drawn sixty times a second whatever dt is
      this._noiseT -= dt; if (this._noiseT <= 0) { this._noiseT += 1 / 60; if (this._noiseT < 0) this._noiseT = 0; const N = this._n, r = this.rng; for (let i = 0; i < 4; i++) N[i] = r.next() * 2 - 1; }
      const N = this._n, k = F.cobble * run.rattle * gain; fx += N[0] * k; fz += N[1] * k; fc += (N[0] + N[2]) * k * .5; fs += (N[1] - N[3]) * k * .5; fr += N[2] * k * .6;
    }
    this._wind += ((run.chaos ? run.chaos.wind : 0) - this._wind) * Math.min(1, dt * 5);
    fx += F.gust * w2 * this._wind;

    // ---- the oscillators (velocity first, then position: stable, and it keeps the wave's energy honest)
    const lim = this.limit, reach = this.amp / lim, tall = Math.min(reach * reach, 3);
    const stiff = weight * (1 - this._soft * tall);
    const over = reach > 1 ? reach - 1 : 0, break_ = this._d * (1 + (this.sealed ? 9 : 2.6) * over * (1 + over));   // a wave taller than the mug breaks
    const pump = run.rattle > 0 && tall < 1 ? F.shake * run.rattle * (1 - tall) : 0;      // works until the wave is as tall as the mug
    const drag = 1 / (1 + (break_ - pump) * dt), dragC = 1 / (1 + this._dc * (1 + 3 * over) * dt);
    this._vx = (this._vx + (fx - w2 * stiff * this.tiltX) * dt) * drag; this.tiltX += this._vx * dt;
    this._vz = (this._vz + (fz - w2 * stiff * this.tiltZ) * dt) * drag; this.tiltZ += this._vz * dt;
    const X = this.tiltX, Z = this.tiltZ, wl = this._w2lobe, wr = this._w2ring;
    // a tall tilt bends its own surface: it feeds the lobes in step with itself, which sharpens the crest
    this._vc = (this._vc + (fc + wl * .22 * (X * X - Z * Z) - wl * weight * this.lobeC) * dt) * dragC; this.lobeC += this._vc * dt;
    this._vs = (this._vs + (fs + wl * .44 * X * Z - wl * weight * this.lobeS) * dt) * dragC; this.lobeS += this._vs * dt;
    this._vr = (this._vr + (fr - wr * weight * this.ring) * dt) * dragC; this.ring += this._vr * dt;

    // ---- how high it swings, and where it is highest right now
    const a2 = X * X + Z * Z, a = Math.sqrt(a2);
    this.amp = Math.sqrt(a2 + (this._vx * this._vx + this._vz * this._vz) / w2);
    const chop = Math.sqrt(this.lobeC * this.lobeC + this.lobeS * this.lobeS), ux = a > 1e-6 ? X / a : 1, uz = a > 1e-6 ? Z / a : 0;
    const along = a + this.lobeC * (ux * ux - uz * uz) + this.lobeS * 2 * ux * uz;      // height in the direction of the tilt
    this.crest = Math.max(along, chop) + this.ring; this.crestX = ux; this.crestZ = uz;

    if (this.sealed) { this._pour = this._late = 0; return; }
    if (this.ml > 0) this._rim(dt, run);
  }

  /** Coffee leaves in gulps: what has gone over the rim is let go when the crest drops back, or when it is a mouthful. */
  _rim(dt, run) {
    const over = this.crest / this.limit - 1;
    if (over > 0) {
      this._pour += FEEL.flow * over * Math.sqrt(over) * dt; this._pourT += dt;
      if (over > this._peak) this._peak = over;
    }
    if (this._pour > 0 && (over <= 0 || this._pour > FEEL.gulp || this._pourT > .16)) {
      const ml = this._pour, peak = this._peak; this._pour = this._peak = this._pourT = 0;
      if (ml > .3) {                                     // less than that clings to the glass and runs back down
        const keep = 1 - .42 * peak / (1 + peak); this.tiltX *= keep; this.tiltZ *= keep; this._vx *= keep; this._vz *= keep; this.ring *= keep; this._vr *= keep;
        this._lose(ml, Math.atan2(this.crestZ, this.crestX), Math.min(1.6, .45 + 1.5 * peak), run.rattle > 0 ? 'cobbles' : 'slosh');
      }
    }
    if (this._late > 0 && (this._lateT -= dt) <= 0) { const ml = this._late; this._late = 0; this._lose(ml, Math.atan2(this.crestZ, this.crestX), .8, this._lateCause); }
  }

  /** Feet back on the ground at vy m/s. hard: dropped out of a jump on purpose. */
  land(vy, hard) {
    const J = Math.max(0, vy) * (hard ? FEEL.dive : 1), pump = FEEL.brace * J * this._w2 / G;
    this._vr += FEEL.slam * this._gain * J;              // everything in the mug is thrown down, and climbs the wall all round
    this._vx -= pump * this.tiltX; this._vz -= pump * this.tiltZ + .05 * J * this._gain;   // the shock works on the wave that is there; the foot brakes, the coffee does not
  }

  /** A crash: about ml goes, most of it now and the rest as the wave comes back. dir: which way it is thrown, −1 or 1. */
  jolt(ml, dir, cause) {
    if (this.sealed) return;
    const lim = this.limit, soft = cause === 'splash', now = soft ? 1 : .8;
    this._pour = this._peak = this._pourT = 0;
    // leave a wave standing just under the rim on that side, leaning forward: it carries on without you
    const a = lim * (soft ? .6 : .93); this.tiltX = dir * a * .93; this.tiltZ = -a * .37; this._vx = dir * a * this._w * .15; this._vz *= .2; this._vr += lim * (soft ? 2 : 5);
    this._late = ml * (1 - now); this._lateT = .5 / this.freq; this._lateCause = cause;
    this._lose(ml * now, Math.atan2(-.40, dir), soft ? .8 : 1.6, cause);
  }

  add(ml) { this.ml = Math.min(FULL_ML, this.ml + ml); this._vr += .05 * ml * this.limit; }   // poured into the middle: it dips there and rises at the wall

  _lose(ml, ang, power, cause) { ml = Math.min(ml, this.ml); if (ml <= 0) return; this.ml -= ml; this.onSpill?.(ml, ang, power, cause); }
}
