// Folk: people, animals and absurdities that get in the way.
// Each kind is an "act" (folk-walkers, -carriers, -wheels, -parade, -birds): a rig, and a pose() that moves it.
// This file does what they have in common: who is on stage, where they really are, how fast they really move,
// whether you ran into them, and which way they jump when you do.
import * as THREE from '../../vendor/three.min.js';
import { damp, clamp } from '../core/rng.js';
import { Rig, Sheet, Puppet, Cast, TAU } from './folk-rig.js';
import { folkInk } from './folk-ink.js';
import { WALKERS } from './folk-walkers.js';
import { CARRIERS } from './folk-carriers.js';
import { BIRDS } from './folk-birds.js';
import { PARADE } from './folk-parade.js';
import { WHEELS } from './folk-wheels.js';

const ACTS = { ...WALKERS, ...CARRIERS, ...BIRDS, ...PARADE, ...WHEELS };
const SHADOWS = 62, FAR = 85;                     // metres: who casts a shadow, and beyond which a pose every third frame will do
const out = t => 1 - (1 - clamp(t)) ** 3;

/** One encounter on stage. pose() reads: u (metres until you meet, negative once past), t, dt-smoothed vx, vz and speed in
 *  m/s, odo (metres travelled), beat (where this one is in the bar; in step with everybody early on, less so later),
 *  hit and near (seconds since you crashed into it or brushed past, −1 before), look (yaw of the runner as seen from it).
 *  It may change x, s, y and ry, which place the whole actor. */
class Actor {
  constructor(folk, act, e, run) {
    const v = act.pick ? act.pick(e) : 0; this.folk = folk; this.act = act; this.e = e; this.k = e.k; this.set = folk._ready(e.kind)[v]; this.J = this.set.J; this.variant = v; this.seed = e.seed; this.stamp = 0; this.id = e.id;
    this.t = 0; this.u = 99; this.vx = this.vz = this.speed = this.odo = 0; this.hit = this.near = -1; this.bump = false; this.dir = 1; this.look = 0; this.beat = 0; this.lag = 0;
    this.x = this.px = e.x; this.s = this.ps = e.s; this.y = 0; this.ry = e.face; this.hx = this.hs = this.hv = 0;
    this.osc = Math.floor(this.rnd(9) * 48); this.lit = false;
    if (!act.flock) { this.p = new Puppet(this.set.rig, folk.sheet); this.h = this.set.cast.add({ s: e.s, x: e.x, ry: this.ry, seed: e.seed, b: this.p.row }); }      // a flock keeps many copies of its own
    act.enter?.(this, run);
  }
  /** A fixed random number for this encounter. */
  rnd(i) { const x = Math.sin(this.seed * 971.3 + i * 78.233) * 43758.5453; return x - Math.floor(x); }
  update(run, dt) {
    const e = this.e; this.t += dt; this.u = e.s - run.s;
    if (dt > 0) { const vx = (e.x - this.px) / dt, vz = (this.ps - e.s) / dt; this.vx = damp(this.vx, vx, 22, dt); this.vz = damp(this.vz, vz, 22, dt); this.speed = Math.hypot(this.vx, this.vz); if (this.hit < 0) this.odo += Math.hypot(vx, vz) * dt; } this.px = e.x; this.ps = e.s;
    const ph = run.chaos.phases; const step = (ph ? ph[this.osc] / TAU : run.beat) - this.beat; this.beat += this.t > dt ? step - Math.round(step) : step; this.bump = false;      // follow the oscillator round without ever skipping a beat
    if (this.near >= 0) this.near += dt;
    if (e.hit) { if (this.hit < 0) { this.bump = true; this.hx = e.x; this.hs = e.s; this.hv = run.v; this.dir = Math.sign(e.x - run.x) || (this.seed < .5 ? -1 : 1); } this.hit = Math.max(0, run.t - e.hit); this._give(run); } else { this.x = e.x; this.s = e.s; }
    this.y = 0; this.look = Math.atan2(run.x - this.x, this.s - run.s);
    if (!this.lit && this.u < SHADOWS) { this.lit = true; if (this.h) this.set.cast.ground(this.h); }
    // far away, a pose now and then is enough
    this.lag += dt; if (this.u > FAR && (this.folk.stamp + this.id) % 3 && this.t > dt) return;
    if (this.act.flock) { this.act.pose(this, run, this.lag); this.lag = 0; return; }
    this.p.begin(); this.act.pose(this, run, this.lag); this.p.end(); this.lag = 0;
    const h = this.h; if (h.x !== this.x || h.s !== this.s || h.y !== this.y || h.ry !== this.ry) { h.x = this.x; h.s = this.s; h.y = this.y; h.ry = this.ry; this.set.cast.set(h); }
  }
  /** Nobody gets run over: whoever is hit is carried along for a moment and steps, rolls or slides out of your way. */
  _give(run) {
    const g = this.act.give, t = this.hit; this.x = this.hx; this.s = this.hs; if (!g) return;
    const need = Math.max(0, g.half + .34 - Math.abs(run.x - this.hx)); this.x += this.dir * need * out(t / (g.time || .28)); this.s += this.hv * .22 * (g.push ?? 1) * (1 - Math.exp(-t / .22));
  }
}

export class Folk {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.sheet = new Sheet(); this.ink = folkInk(this.sheet); this.actors = new Map(); this.stamp = 0; this.casts = []; this.sets = {};
    this.waiting = Object.keys(ACTS); this.warm = null;                 // modelling them all takes a moment, so it is spread over the first frames of the title screen
  }
  _ready(id) { this.sets[id] ||= (ACTS[id].builds || [ACTS[id].build]).map(build => this._set(build, ACTS[id])); return this.sets[id]; }
  _set(build, act) { const rig = new Rig(), J = build(rig) || {}, cast = new Cast(rig, this.ink, act.max || 8); this.casts.push(cast); this.group.add(cast.group); return { rig, J, cast }; }
  handles(kind) { return kind in ACTS; }
  sync(run, dt, list) {
    const E = this.engine; this.ink.uniforms.uPx.value = 2 / (E.camera.projectionMatrix.elements[5] * E.rt.height) * E.look.line * Math.max(1, Math.min(E.rt.width, E.rt.height) / 780 * 1.25);
    this.ink.uniforms.uMe.value = run.x; this.stamp++;
    if (this.waiting.length) this._prepare(run);
    for (const e of list) { let a = this.actors.get(e); if (!a) this.actors.set(e, a = new Actor(this, ACTS[e.kind], e, run)); a.stamp = this.stamp; a.update(run, dt); }
    if (this.warm && this.stamp % 8 === 0) this.warm();
    for (const a of this.actors.values()) if (a.stamp !== this.stamp) { if (a.act.encore?.(a, run)) a.update(run, dt); else this._leave(a); }      // some are not finished with you when the run is finished with them
    for (const c of this.casts) c.scroll(run.s);
    this.sheet.flush();
  }
  /** One more act per frame, then a pane of glass too small to see, so that the shaders are compiled before the run and not during it. */
  _prepare(run) {
    this._ready(this.waiting.pop()); if (this.waiting.length) return;
    const c = this.sets.glass[0].cast, h = c.add({ s: run.s + 4, scale: 0 }); c.ground(h); this.warm = () => { c.remove(h); this.warm = null; };
  }
  _leave(a) { a.act.leave?.(a); if (a.p) { a.set.cast.remove(a.h); a.p.free(); } this.actors.delete(a.e); }
  clear() { for (const a of this.actors.values()) this._leave(a); }
  event(ev, run) { if (ev.type === 'near') { const a = this.actors.get(ev.e); if (a) a.near = 0; } }
}
