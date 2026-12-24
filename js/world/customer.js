// The customer. They left without their coffee, they are on the phone, and they never look back.
// They run the line the director has proven safe (run.director.pathAt), half a street ahead of you, hop where you will
// have to jump and duck where you will have to slide. Nobody tells the player that. Follow the yellow coat.
import * as THREE from '../../vendor/three.min.js';
import { solo } from '../gfx/pool.js';
import { Tailor } from './cast.js';
import { person, walkInk } from '../gfx/people.js';
import { LANE } from '../config.js';
import { clamp, damp, smooth } from '../core/rng.js';

const YELLOW = '#ffc815', HOP = .62;                          // seconds in the air
export const COAT = { near: 46, far: 75, title: 27 };         // metres ahead: at the start, in full chaos, and before you have even noticed

function model() {
  const k = new Tailor(2), coat = { emis: 1.42 }, red = { emis: 1.25 };
  person(k, { legs: 'trousers', arms: 'none', hairdo: 'bald', top: YELLOW, bottom: '#2c3a69', shoe: '#fff1d6', skin: '#dfa67f' });
  k.flex((_, y) => clamp((1.05 - y) * 1.7), 6).paint(YELLOW, coat).lathe([[.315, .54], [.30, .64], [.245, .95], [.212, 1.2], [.17, 1.38], [.08, 1.48]], { seg: 16, scale: [1, 1, .88] });
  k.flex(0, 0).ball([.198, .205, .205], { at: [0, 1.635, -.02], seg: 14, rot: [-.12, 0, 0] }).pill([.075, .02], .13, { at: [0, 1.77, -.145], rot: [-.95, 0, 0], seg: 8 });      // the hood and its point
  k.tube([[-.17, 1.34, 0], [-.35, 1.31, -.02], [-.44, 1.40, 0], [-.30, 1.56, .03]], .072, { seg: 8, sides: 7 }); k.paint('#dfa67f').ball(.058, { at: [-.255, 1.60, .035], seg: 8 }); k.paint('#2b2740').box([.05, .17, .08], { at: [-.222, 1.64, .05], one: true });
  k.flex(1, 3).paint(YELLOW, coat).pill([.066, .075], .40, { at: [.235, 1.13, 0], seg: 8 }); k.paint('#dfa67f').ball(.052, { at: [.24, .86, 0], seg: 8 });
  k.flex(0, 0).paint('#e5352f', red).rbox([.31, .37, .17], .07, { at: [0, 1.13, -.28] }).paint('#b92436', red).rbox([.21, .14, .06], .03, { at: [0, 1.04, -.375] }).paint('#fff1d6', { emis: 1.2 }).box([.10, .035, .012], { at: [0, 1.22, -.368], one: true });
  return k.build();
}
// a: length of the stride, b: how far they duck. The coat shrugs off half of the haze, so a yellow spot stays a yellow spot.
const LOCAL = 'float low = inst.w; p.y *= 1. - .36 * low; p.z += low * .34 * smoothstep(.5, 1.6, p.y); float bigger = 1. + .3 * smoothstep(38., 80., -M[3].z); p *= bigger;';

export class Customer {
  constructor() {
    this.group = solo(model(), { shadow: true, material: walkInk({ name: 'customer', local: LOCAL, surface: 's.fog = .42;' }) }); this.group.rotation.order = 'YXZ'; this.dat = this.group.mesh.material.uniforms.uDat.value;
    this.reset(null);
  }
  reset(run) { this.ahead = COAT.title; this.x = 0; this.vx = 0; this.hop = 0; this.low = 0; this.stroll = 0; this.side = 0; this.fresh = true; }

  update(run, dt) {
    const g = this.group;
    if (run.over) this.ahead += (2.2 + run.v * .3) * dt;                                                      // the call goes on
    else if (run.started) this.ahead = damp(this.ahead, COAT.near + (COAT.far - COAT.near) * smooth(0, .9, run.chaos.heat), .6, dt);
    else this.ahead += .95 * clamp(1 - (this.ahead - COAT.title) / 15) * dt;
    g.visible = this.ahead < 130; if (!g.visible) return;

    const s = run.s + this.ahead, D = run.director, here = D.pathAt(s), x = here.lane * LANE + this._sidestep(run, s, dt), x0 = this.x;
    this.x = this.fresh ? x : damp(x0, x, 18, dt); this.fresh = false; if (dt > 0) this.vx = damp(this.vx, (this.x - x0) / dt, 10, dt);
    const act = run.started ? D.pathAt(s + run.v * .1).act : 'run';
    if (act === 'jump' && this.hop <= 0) this.hop = HOP; this.hop = Math.max(0, this.hop - dt); const t = 1 - this.hop / HOP, y = this.hop > 0 ? 4 * 1.05 * t * (1 - t) : 0;
    this.low = damp(this.low, act === 'slide' && this.hop <= 0 ? 1 : 0, 14, dt);
    this.stroll += dt * (run.started && !run.over ? 0 : 1.1 * clamp(run.over ? 1 : 1 - (this.ahead - COAT.title) / 15));

    g.position.set(this.x, y, -this.ahead); g.rotation.set(0, Math.PI - clamp(this.vx * .07, -.5, .5), clamp(this.vx * .035, -.2, .2));
    const running = run.started && !run.over, pace = running ? 1 : clamp(run.over ? .7 : .7 - (this.ahead - COAT.title) / 21);
    this.dat.set(.41, ((running ? run.beat : this.stroll) + .25) % 1, y > .02 ? .55 : pace, this.low);
  }
  /** Traffic keeps its appointments with you, not with them. If something happens to be driving where they are, they step aside, still talking. */
  _sidestep(run, s, dt) {
    let want = 0; const E = run.encounters; for (let i = 0; i < E.length; i++) { const e = E[i], k = e.k; if (e.m === 'still' || k.surface || Math.abs(e.s - s) > k.depth / 2 + 3.5) continue; const w = k.span * LANE / 2 + .25, d = this.x - this.side - e.x; if (Math.abs(d) < w) want = (d >= 0 ? w : -w) - d; }
    if (Math.abs(this.x - this.side + want) > 2.5) want = 0; return this.side = damp(this.side, want, 9, dt);
  }
}
