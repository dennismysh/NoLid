// The camera always looks down the street. Three shots, eased between: title (close, the barista faces you),
// chase (behind and above), over (close again, they turn round and look into the mug).
import * as THREE from '../vendor/three.min.js';
import { damp, clamp, lerp, smooth, noise1 } from './core/rng.js';
import { V0, V1 } from './sim/pace.js';
const SHOTS = {
  //            position            look at              horizontal field (portrait) / vertical field (landscape)
  title: { p: [.55, 1.42, 3.05], t: [.08, 1.30, -1.2], h: 36, v: 40 },
  chase: { p: [0, 3.25, 5.35],   t: [0, 1.72, -8],     h: 42, v: 50 },
  over:  { p: [.35, 1.62, 2.55], t: [.12, 1.12, -1],   h: 37, v: 40 },
  // on an upright screen the receipt takes the lower two thirds, so the barista stands in the top of the picture
  // on a wide one the receipt stands on the right, so they stand on the left
  overWide: { p: [1.00, 1.62, 2.75], t: [.82, 1.08, -1], h: 37, v: 40 },
  overTall: { p: [.30, 1.95, 3.25], t: [.05, .28, -1], h: 38, v: 40 },
};
export class Camera {
  constructor(engine) { this.e = engine; this.shot = 'title'; this.k = 1; this.from = null; this.p = new THREE.Vector3(...SHOTS.title.p); this.t = new THREE.Vector3(...SHOTS.title.t); this.f = 0; this.x = 0; this.shake = 0; this.dip = 0; this.dipV = 0; this.low = 0; this.roll = 0; this.calm = false; this.T = 1.5; this._P = new THREE.Vector3(); this._T = new THREE.Vector3(); }
  cut(name) { this.shot = name; this.k = 1; this.from = null; this.x = this.shake = this.dip = this.dipV = this.low = this.roll = 0; }   // nothing of the last run comes along
  to(name, secs = 1.5) { this.from = { p: this.p.clone(), t: this.t.clone(), f: this.f }; this.shot = name; this.k = 0; this.T = secs; }
  hit(a) { this.shake = Math.min(1, this.shake + a); }
  bob(a) { this.dipV += a * 38; }                  // a push on a spring, never a jump
  field(s) { const a = this.e.camera.aspect; if (a >= 1.15) return s.v; const need = 2 * Math.atan(Math.tan(s.h / 2 * Math.PI / 180) / a) * 180 / Math.PI; return clamp(need, s.v, 82); }
  update(run, dt) {
    const S = this.shot === 'over' ? (this.e.portrait ? SHOTS.overTall : SHOTS.overWide) : SHOTS[this.shot], c = this.e.camera; this.k = Math.min(1, this.k + dt / this.T); const k = smooth(0, 1, this.k);
    const heat = run.chaos.heat, chase = this.shot === 'chase', calm = this.calm ? .25 : 1;
    this.x = damp(this.x, chase ? run.x * .72 : run.x, 7, dt); this.low = damp(this.low, run.sliding ? 1 : 0, 11, dt);
    for (let i = 0, h = Math.min(dt, .05) / 2; i < 2; i++) { this.dipV += (-196 * this.dip - 25 * this.dipV) * h; this.dip += this.dipV * h; }
    this.shake = damp(this.shake, 0, 5, dt);
    const fast = chase ? smooth(V0, V1, run.v) : 0, P = this._P.set(S.p[0], S.p[1], S.p[2]), T = this._T.set(S.t[0], S.t[1], S.t[2]); P.x += this.x; T.x += this.x * (chase ? .92 : 1);
    if (chase) { P.y += fast * .4 + run.y * .22 - this.low * .28 + this.dip; P.z -= fast * .5; T.y += run.y * .12 - this.low * .1; }
    let F = this.field(S) + fast * 10;
    if (this.from && k < 1) { P.lerpVectors(this.from.p, P, k); T.lerpVectors(this.from.t, T, k); F = lerp(this.from.f, F, k); }
    this.p.copy(P); this.t.copy(T); this.f = F;
    const n = (i, w) => noise1(911 + i, run.t * w) * 2 - 1, sh = this.shake * this.shake * .22 * calm;
    c.position.set(P.x + n(1, 21) * sh, P.y + n(2, 23) * sh, P.z); c.lookAt(T.x + n(3, 19) * sh, T.y + n(4, 22) * sh, T.z);
    // a horizon that is very slightly drunk, and more so the further you get
    this.roll = damp(this.roll, -run.lean * .022 + (chase ? n(5, .23) * heat * .045 : 0), 5, dt); c.rotateZ(this.roll * calm);
    c.fov = F; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
