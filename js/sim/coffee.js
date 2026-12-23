// The coffee (placeholder: one tilting mode per axis). The real one is a modal sloshing model.
import { clamp } from '../core/rng.js';
import { FULL_ML } from './kinds.js';
export class Coffee {
  constructor(rng) { this.rng = rng; this.ml = FULL_ML; this.shown = FULL_ML; this.sealed = false; this.onSpill = null; this.X = [0, 0]; this.Z = [0, 0]; this.R = [0, 0]; }
  get level() { return this.ml / FULL_ML; }
  /** Surface height above rest at the wall, −1..1 of the free height, per direction. */
  get tiltX() { return this.X[0]; } get tiltZ() { return this.Z[0]; } get ring() { return this.R[0]; } get freq() { return 1.5; } get amp() { return Math.hypot(this.X[0], this.Z[0]) + Math.abs(this.R[0]); } get limit() { return .55 + .8 * (1 - this.level); }
  step(dt, ax, ay, az, run) {
    const w = 9.4, z = .11, f = (m, a) => { m[1] += (-w * w * m[0] - 2 * z * w * m[1] + a) * dt; m[0] += m[1] * dt; };
    f(this.X, -ax * .34); f(this.Z, az * .3); f(this.R, 0);
    const amp = this.amp, room = this.limit; this.shown += (this.ml - this.shown) * Math.min(1, dt * 6);
    if (!this.sealed && amp > room && this.ml > 0) this._lose(Math.min(this.ml, (amp - room) * 90 * dt), Math.atan2(this.Z[0], this.X[0]), amp, 'slosh');
  }
  land(vy, hard) { this.R[1] += vy * (hard ? .55 : .3); }
  jolt(ml, dir, cause) { this.X[1] += dir * 8; this.R[1] += 3; this._lose(Math.min(this.ml, ml), dir > 0 ? 0 : Math.PI, 1.5, cause); }
  add(ml) { this.ml = Math.min(FULL_ML, this.ml + ml); }
  _lose(ml, ang, power, cause) { if (ml <= 0) return; this.ml -= ml; this.onSpill?.(ml, ang, power, cause); }
}
