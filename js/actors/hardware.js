// Street hardware: everything in the way that is not alive.
// The models are in hw-works, hw-market and hw-vehicles, what lies flat in hw-ground. This file puts copies on the
// street, keeps them in step with the simulation, and shoves aside whatever you run into. What the parts of a
// model do, from turning wheels to rolling oranges, is worked out on the graphics card (hw-ink.js): a parked or
// standing thing costs nothing here until it is hit.
import * as THREE from '../../vendor/three.min.js';
import { Pool } from '../gfx/pool.js';
import { LANE } from '../config.js';
import { clamp } from '../core/rng.js';
import { solidInk, uniforms } from './hw-ink.js';
import { groundInk, puddle, puddle2, cobbles } from './hw-ground.js';
import * as works from './hw-works.js';
import * as market from './hw-market.js';
import * as vehicles from './hw-vehicles.js';

const TAU = Math.PI * 2, AFTER = 1.3, SHADOWS = 62;                            // seconds a crash is worth watching; metres to the last shadow you can see
const out = t => 1 - (1 - clamp(t)) ** 3, ring = (t, f, d) => Math.exp(-d * t) * Math.sin(TAU * f * t);

// ---- how a whole thing gives way, t seconds after the crash (h: its Pool handle, r: its record) ----------------
/** Hops out of your lane, leaning, and settles on its springs. */
function swerve(h, r, t) {
  const back = Math.cos(r.ry), lean = r.away * .13 * ring(t, 2.1, 2.6);
  h.x = r.x + r.away * r.need * out(t / .30); h.s = r.s + r.push * (1 - Math.exp(-t / .2)); h.rz = lean * back; h.ry = r.ry - r.away * .16 * ring(t, 1.1, 2.4) * r.nimble; h.y = Math.abs(lean) * .35 + .10 * Math.abs(ring(t, 3, 6));
}
/** Goes over flat, away from you, and slaps the road twice. */
function topple(h, r, t) { const k = t < .26 ? (t / .26) ** 2 : 1 - .10 * Math.abs(ring(t - .26, 3.2, 7)); h.rx = -Math.cos(r.ry) * 1.42 * k; h.s = r.s + r.push * 1.6 * (1 - Math.exp(-t / .25)); h.y = .06 * k; }

/** Too well built to move, but it rings from top to bottom. */
function shudder(h, r, t) { h.rz = .022 * ring(t, 5, 3); h.rx = -.045 * ring(t, 3.6, 3); h.y = .035 * Math.abs(ring(t, 7, 4)); }

/** One row per kind. roll: wheel radius. shows: which way it stands ('front', 'back', 'either').
 *  hit: how the body gives way (many need none: their parts do it all). nimble: how much it spins as it goes. */
const PROPS = {
  hydrant: { make: works.hydrant, hit: shudder }, trash: { make: works.trash }, cones: { make: works.cones }, conerow: { make: works.conerow, shows: 'either' }, sawhorse: { make: works.sawhorse }, manhole: { make: works.manhole }, hose: { make: works.hose },
  barrier: { make: works.barrier, hit: topple }, digger: { make: works.digger, hit: swerve, nimble: .8 }, scaffold: { make: works.scaffold, hit: shudder }, signal: { make: works.signal, clockwork: true },
  puddle: { make: puddle, flat: true }, puddle2: { make: puddle2, flat: true }, cobbles: { make: cobbles, flat: true },
  car: { make: vehicles.car, roll: .30, shows: 'either', hit: swerve, nimble: 1 }, taxi: { make: vehicles.taxi, roll: .31, shows: 'either', hit: swerve, nimble: 1 }, van: { make: vehicles.van, roll: .36, shows: 'back', hit: swerve, nimble: .6 }, bus: { make: vehicles.bus, roll: .45, hit: swerve, nimble: .3 },
  banner: { make: market.banner }, laundry: { make: market.laundry }, cart: { make: market.cart, roll: .36, hit: swerve, nimble: 1.6 }, stall: { make: market.stall, hit: swerve, nimble: .5 }, crates: { make: market.crates, shows: 'either' },
};

export class Hardware {
  constructor(engine) {
    this.group = new THREE.Group(); this.pools = {}; this.list = []; this.all = []; this.of = new Map(); this.stamp = 0;
    for (const id in PROPS) {
      const p = PROPS[id], pool = new Pool(p.make().build(), { max: 12, keep: 1e9, shadow: !p.flat, material: p.flat ? groundInk() : solidInk() });
      pool.group.visible = false; this.pools[id] = pool; this.all.push(pool); this.group.add(pool.group);
    }
    engine?.renderer?.compile(this.group, engine.camera);                     // now, not in the middle of a run
  }
  handles(kind) { return kind in PROPS; }

  sync(run, dt, list) {
    uniforms.uRun.value.set(run.t, run.x, run.y, run.v); this.stamp++;
    for (let i = 0; i < list.length; i++) { const e = list[i], r = this.of.get(e) || this._enter(e); r.stamp = this.stamp; if (!r.hit && (e.hit || this._inTheWay(r, run))) this._crash(r, run); if (r.moving || r.hit) this._move(r, run); }
    for (let i = this.list.length - 1; i >= 0; i--) { const r = this.list[i]; if (r.stamp !== this.stamp && !(r.hit && run.t - r.hit < AFTER)) this._leave(i); else if (r.stamp !== this.stamp) this._move(r, run); }
    for (const pool of this.all) { const on = pool.live.length > 0; pool.group.visible = on; if (on) { pool.scroll(run.s); if (pool.shade) this._shadows(pool, run.s); } }
  }
  clear() { for (const pool of this.all) { pool.clear(); pool.group.visible = false; } this.list.length = 0; this.of.clear(); }
  /** You came close: whatever has indicators puts them on. */
  event(e, run) { if (e.type !== 'near') return; const r = this.of.get(e.e); if (r?.prop.roll) { r.h.b = 1; r.pool.set(r.h); } }

  _enter(e) {
    const prop = PROPS[e.kind], pool = this.pools[e.kind], still = e.m === 'still';
    const ry = !still ? e.face : prop.shows === 'back' || (prop.shows === 'either' && (e.seed * 13.7) % 1 < .5) ? Math.PI : 0;
    const h = pool.add({ s: e.s, x: e.x, ry, seed: e.seed, b: still ? 1 : 0 });
    const r = { e, prop, pool, h, ry, x: e.x, s: e.s, hit: 0, away: 1, need: 0, push: 0, nimble: prop.nimble || 0, moving: !still || !!prop.clockwork, clock: Math.floor(e.seed * 47.99), stamp: 0 };
    this.of.set(e, r); this.list.push(r); return r;
  }
  /** Just after a crash you cannot be hit again, but you can still run into something big. Then it makes way all the same. */
  _inTheWay(r, run) { const e = r.e, d = e.s - run.s; return run.grace > 0 && r.prop.hit && e.k.act === 'dodge' && d < e.k.depth / 2 + .9 && d > -e.k.depth / 2 && Math.abs(e.x - run.x) < e.k.span * LANE / 2 + .05; }
  /** Near copies come first in their pool, and only those are drawn into the shadow pass. */
  _shadows(pool, s) {
    const L = pool.live; let n = 0;
    for (let i = 0; i < L.length; i++) if (L[i].s - s < SHADOWS) { if (i !== n) { const a = L[i], b = L[n]; L[n] = a; a._i = n; L[i] = b; b._i = i; pool.set(a); pool.set(b); } n++; }
    pool.shade.count = n; pool.shade.visible = n > 0;
  }
  /** Which way to give, and how far: just enough to let you through, outward if there is a choice. */
  _crash(r, run) {
    const e = r.e, dx = run.x - e.x; r.hit = e.hit || run.t; r.x = e.x; r.s = e.s; uniforms.uShove.value = Math.max(7, run.v);
    r.away = Math.abs(dx) > .25 ? -Math.sign(dx) : Math.abs(e.lane) > .2 ? Math.sign(e.lane) : e.seed < .5 ? -1 : 1;
    r.need = clamp(e.k.span * LANE / 2 + (e.k.h[1] > 2 ? .65 : .25) - Math.abs(dx), 0, 1.7);   // tall things clear the camera too
    r.push = run.v * .10; r.h.a = (dx < 0 ? -1 : 1) * r.hit;
  }
  _move(r, run) {
    const { e, h, prop } = r;
    if (r.hit) { const t = run.t - r.hit; if (prop.hit && t < AFTER + .5) prop.hit(h, r, t); }
    else { h.x = e.x; h.s = e.s; if (prop.roll) h.phase = (e.face === 0 ? -e.s : e.s) / (TAU * prop.roll); }
    if (prop.clockwork) { const p = run.chaos.phases[r.clock] / TAU; h.phase = p - Math.floor(p) + 1e-4; }
    r.pool.set(h);
  }
  _leave(i) { const r = this.list[i], last = this.list.pop(); if (last !== r) this.list[i] = last; this.of.delete(r.e); r.pool.remove(r.h); }
}
