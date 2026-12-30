// One run, start to last drop. Pure simulation: no graphics, no DOM, no clock of its own.
// main.js steps it at a fixed 120 Hz; the test bots step it in Node, thousands of runs at a time.
import { Rng, clamp, damp, lerp } from '../core/rng.js';
import { LANE, ROAD_HALF } from '../config.js';
import { KINDS, PICKUPS, BEANS_PER_TOPUP, TOPUP_ML, FULL_ML } from './kinds.js';
import { speedAt, beatLen } from './pace.js';
import { Coffee } from './coffee.js';
import { Chaos } from './chaos.js';
import { Director } from './director.js';

export const TUNE = {
  laneT: .235,        // seconds to change lane
  jumpT: .64, jumpH: 1.32,
  slideT: .66, dropG: 3.2,        // a slide pressed in mid-air drops you this much faster
  buffer: .20,        // a press this early still counts
  grace: 1.25,        // seconds you cannot be hit again
  slow: .52,          // speed left after a crash
  body: .21, reach: .24, tall: 1.7, low: .86,
};

/** Where an encounter is when the runner is u metres short of meeting it. Motion depends on the gap,
 *  not on the clock, so a meeting always happens exactly as it was planned and proven passable. */
export function motion(e, u) {
  const m = e.m, w = e.w; let s = e.at, x = e.lane * LANE, face = 0;
  if (m === 'oncoming') { s = e.at + w.k * u; }
  else if (m === 'away') { s = e.at - w.k * u; face = Math.PI; }
  else if (m === 'cross') { x += -w.dir * w.k * u; face = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
  else if (m === 'drift') {                       // wanders between lanes, settles w.lock metres before you meet
    const legs = w.legs; let xx = e.lane;         // legs: [[u, lane], …] from near to far
    for (let i = 0; i < legs.length; i++) { const [lu, ln] = legs[i]; if (u > lu) xx = lerp(xx, ln, clamp((u - lu) / w.pace)); }
    x = xx * LANE;
  }
  e.x = x; e.s = s; e.face = face; e.u = u;
}

export class Run {
  /** o: { seed, daily }, or { chapter } (js/chapters/book.js): a stretch of the city with an end, the same for everybody. */
  constructor(o = {}) {
    const C = this.chapter = o.chapter || null; this.seed = (C ? C.seed : o.seed ?? 1) >>> 0; this.daily = !!o.daily; this.from = C ? C.from : 0; this.won = false; this.pour = C ? C.pour : FULL_ML;
    const rng = this.rng = new Rng(this.seed);
    this.t = 0; this.s = this.from; this.v = 0; this.vBase = speedAt(this.s); this.beat = 0; this.foot = 0; this.started = false; this.over = false; this.overT = 0; this.end = 0;
    this.lane = 0; this.x = 0; this.vx = 0; this.ax = 0; this.y = 0; this.vy = 0; this.ay = 0; this.az = 0; this.lean = 0;
    this.path = null; this.air = 0; this.slide = 0; this.fast = false; this.grace = 0; this.stun = 0; this.queue = [];
    this.pose = 'idle'; this.poseT = 0; this.rattle = 0;
    this.encounters = []; this.pickups = []; this.events = [];
    this.lid = 0; this.donut = 0; this.beans = 0;
    this.stats = { hits: {}, spilled: 0, byCause: {}, near: 0, beans: 0, pots: 0, lids: 0, donuts: 0, jumps: 0, slides: 0, lanes: 0, top: 0, clears: 0 };
    this.chaos = new Chaos(rng.fork('chaos'), this);
    this.coffee = new Coffee(rng.fork('coffee')); if (C) this.coffee.fill(C.pour);
    this.coffee.onSpill = (ml, ang, power, cause) => { this.stats.spilled += ml; this.stats.byCause[cause] = (this.stats.byCause[cause] || 0) + ml; this.emit('spill', { ml, ang, power, cause }); };
    this.director = new Director(rng.fork('director'), this);
  }
  emit(type, o) { this.events.push({ type, t: this.t, ...(o || {}) }); }
  /** Take everything that happened since the last call. */
  drain() { const e = this.events; this.events = []; return e; }

  start() { if (this.started) return; this.started = true; this.v = 4.5; this.setPose('run'); this.emit('start'); if (this.chapter?.lid) { this.lid = PICKUPS.lid.secs; this.emit('lid', { on: true }); } }
  setPose(p) { if (this.pose !== p) { this.pose = p; this.poseT = 0; } }
  /** action: 'left' | 'right' | 'jump' | 'slide' */
  press(action) { if (!this.started || this.over) return; this.queue.push({ action, t: this.t }); if (this.queue.length > 3) this.queue.shift(); }

  /** The score: how far the coffee got. The last few steps, with an empty mug, do not count. */
  get far() { return (this.over ? this.end : this.s) - this.from; }
  /** Metres still to go to the end of the chapter. */
  get left() { return this.chapter ? Math.max(0, this.chapter.goal - (this.over ? this.end : this.s)) : Infinity; }
  get airborne() { return this.y > 0 || this.vy > 0; }
  get sliding() { return this.slide > 0; }
  get cadence() { return this.v / (beatLen(this.s) / 2); }

  _act(a) {
    if (a === 'left' || a === 'right') {
      const d = a === 'left' ? -1 : 1, to = clamp(this.lane + d, -1, 1);
      if (to === this.lane) { this.emit('edge', { dir: d }); this.lean += d * .3; return true; }
      this.lane = to; this.stats.lanes++; this._plan(to * LANE, TUNE.laneT); this.emit('lane', { dir: d }); return true;
    }
    if (a === 'jump') {
      if (this.airborne) return false;
      this.slide = 0; this.air = TUNE.jumpT; this.g = 8 * TUNE.jumpH / (TUNE.jumpT ** 2); this.vy = this.g * TUNE.jumpT / 2; this.fast = false; this.stats.jumps++; this.setPose('jump'); this.emit('jump'); return true;
    }
    if (a === 'slide') {
      if (this.airborne) { if (!this.fast) { this.fast = true; this.vy = Math.min(this.vy, 0); this.g *= TUNE.dropG; } this.wantSlide = this.t; return true; }
      this.slide = TUNE.slideT; this.stats.slides++; this.setPose('slide'); this.emit('slide'); return true;
    }
    return true;
  }
  /** Smoothest possible move (minimum jerk) from the current position, speed and push to rest at x1. */
  _plan(x1, T) {
    const x0 = this.x, v0 = this.vx, a0 = this.ax, h = x1 - x0 - v0 * T - a0 * T * T / 2, hv = -v0 - a0 * T, ha = -a0;
    this.path = { t: 0, T, c: [x0, v0, a0 / 2, (20 * h - 8 * hv * T + ha * T * T) / (2 * T ** 3), (-30 * h + 14 * hv * T - 2 * ha * T * T) / (2 * T ** 4), (12 * h - 6 * hv * T + ha * T * T) / (2 * T ** 5)] };
  }

  step(dt) {
    this.t += dt; this.poseT += dt;
    if (!this.started) { this.coffee.step(dt, 0, 0, 0, this); this.chaos.step(dt, 0, this); return; }
    // ---- presses, a little early is fine
    for (let i = 0; i < this.queue.length; i++) { const q = this.queue[i]; if (this.t - q.t > TUNE.buffer) { this.queue.splice(i--, 1); continue; } if (this._act(q.action)) { this.queue.splice(i--, 1); } }

    // ---- forward: speed creeps up only while something else has your attention (you are in the air, changing lane, just hit)
    const want = speedAt(this.s), busy = this.airborne || this.path || this.grace > 0;
    if (!this.over) { const gap = want / this.vBase - 1; this.vBase *= 1 + clamp(gap, 0, 1) * (busy ? 1.6 : gap > .05 ? .5 : .04) * dt; }
    const target = this.over ? 0 : this.vBase * (this.stun > 0 ? TUNE.slow : 1), v0 = this.v;
    this.v = damp(this.v, target, this.over ? 2.4 : this.stun > 0 ? 9 : 2.6, dt); this.az = (this.v - v0) / dt;
    const ds = this.v * dt; this.s += ds; this.beat += ds / beatLen(this.s); this.stats.top = Math.max(this.stats.top, this.v);
    this.stun = Math.max(0, this.stun - dt); this.grace = Math.max(0, this.grace - dt);

    // ---- sideways
    if (this.path) { const p = this.path, c = p.c; p.t = Math.min(p.T, p.t + dt); const t = p.t; this.x = c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * (c[4] + t * c[5])))); this.vx = c[1] + t * (2 * c[2] + t * (3 * c[3] + t * (4 * c[4] + t * 5 * c[5]))); this.ax = 2 * c[2] + t * (6 * c[3] + t * (12 * c[4] + t * 20 * c[5])); if (p.t >= p.T) { this.path = null; this.x = this.lane * LANE; this.vx = 0; this.ax = 0; } }
    this.lean = damp(this.lean, clamp(this.vx / 9, -1, 1), 14, dt);

    // ---- up and down
    this.ay = 0;
    if (this.airborne) {
      this.vy -= this.g * dt; this.y += this.vy * dt; this.ay = -this.g;
      if (this.y <= 0) { const hard = this.fast; this.y = 0; const vy = this.vy; this.vy = 0; this.fast = false; this.ay = -vy / .05; this.emit('land', { hard, vy }); this.coffee.land(-vy, hard); if (this.wantSlide && this.t - this.wantSlide < .45) { this.wantSlide = 0; this._act('slide'); } else this.setPose(this.stun > 0 ? 'hit' : 'run'); }
    }
    if (this.slide > 0) { this.slide -= dt; if (this.slide <= 0) { this.slide = 0; if (!this.airborne) this.setPose('run'); } }
    if (this.pose === 'hit' && this.stun <= 0 && !this.airborne) this.setPose('run');

    // ---- footfalls: two to the beat
    const f = Math.floor(this.beat * 2); if (f !== this.foot) { this.foot = f; if (!this.airborne && !this.sliding && !this.over) this.emit('step', { foot: f & 1 }); if ((f & 1) === 0) this.emit('beat', { n: f >> 1 }); }

    this.chaos.step(dt, ds, this);
    if (!this.over) { this.director.step(dt, this); this._meet(dt); }
    else { for (const e of this.encounters) motion(e, e.at - this.s); }

    // ---- the coffee feels all of it
    if (this.lid > 0) { this.lid -= dt; if (this.lid <= 0) { this.lid = 0; this.emit('lid', { on: false }); } }
    if (this.donut > 0) { this.donut -= dt; if (this.donut <= 0) { this.donut = 0; this.emit('donut', { on: false }); } }
    this.coffee.sealed = this.lid > 0 || this.donut > 0 || this.won;
    this.coffee.step(dt, this.ax, this.ay, this.az, this);
    if (this.over) this.overT += dt;
    else if (this.chapter && this.s >= this.chapter.goal && this.coffee.ml > 0) { this.over = this.won = true; this.end = this.chapter.goal; this.setPose('served'); this.emit('served', { ml: this.coffee.ml }); }
    else if (this.coffee.ml <= 0) { this.over = true; this.end = this.s; this.coffee.ml = 0; this.setPose('empty'); this.emit('empty'); }
  }

  _meet(dt) {
    this.rattle = 0; const T = TUNE, y0 = this.y, y1 = this.y + (this.sliding ? T.low : T.tall);
    for (let i = this.encounters.length - 1; i >= 0; i--) {
      const e = this.encounters[i], k = e.k, u = e.at - this.s; motion(e, u);
      if (e.s < this.s - k.depth / 2 - 10) { this.encounters.splice(i, 1); continue; }
      if (e.done || e.hit) continue;
      const ds = Math.abs(e.s - this.s), dx = Math.abs(e.x - this.x), hw = k.span * LANE / 2 - .16;
      if (ds < k.depth / 2 + T.reach) {
        if (k.surface) { if (dx < hw + .1 && !this.airborne) this.rattle = 1; continue; }
        const over = dx - (hw + T.body); e.gap = Math.min(e.gap ?? 9, over);
        if (over < 0) {
          const clearJump = y0 > Math.max(.02, k.h[1] - .16),   // even a puddle needs feet off the ground
            clearSlide = y1 < k.h[0] + .06;
          if (clearJump) e.how = 'jump'; else if (clearSlide) e.how = 'slide'; else if (this.grace <= 0 || k.soft) { this._hit(e); continue; }
        }
      } else if (e.s < this.s - k.depth / 2 - T.reach) {
        e.done = true; if (k.surface) continue; this.stats.clears++;
        const near = e.how ? true : (e.gap ?? 9) < .42; if (near && !k.soft) { this.stats.near++; this.emit('near', { kind: k.id, e, how: e.how || 'dodge', side: Math.sign(e.x - this.x) || 1 }); }
        this.emit('clear', { kind: k.id, e, how: e.how || 'dodge', gap: e.gap ?? 9 });
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]; if (p.s < this.s - 6) { this.pickups.splice(i, 1); continue; } if (p.taken) continue;
      const r = PICKUPS[p.kind].r + (this.donut > 0 && p.kind === 'bean' ? 1.9 : 0);
      if (Math.abs(p.s - this.s) < .7 + this.v * dt && Math.abs(p.lane * LANE - this.x) < r && Math.abs(p.y - (this.y + .9)) < 1.15) this._take(p);
    }
  }
  _hit(e) {
    const k = e.k; e.hit = this.t; this.stats.hits[k.id] = (this.stats.hits[k.id] || 0) + 1;
    const dir = Math.sign(this.x - e.x) || (this.rng.chance(.5) ? 1 : -1), shield = this.donut > 0 ? 'donut' : this.lid > 0 ? 'lid' : null;
    if (!k.soft) { this.grace = TUNE.grace; if (shield !== 'donut') { this.stun = .5; if (!this.airborne) this.setPose('hit'); } }
    if (shield === 'lid' && !k.soft) { this.lid = 0; this.emit('lid', { on: false, knocked: true }); }
    this.emit('hit', { kind: k.id, e, soft: !!k.soft, dir, shield, ml: shield ? 0 : k.ml });
    if (!shield) this.coffee.jolt(k.ml, dir, k.soft ? 'splash' : k.id);
    this.director.onHit?.(e, this);
  }
  _take(p) {
    p.taken = this.t; const st = this.stats;
    if (p.kind === 'bean') { this.beans++; st.beans++; if (this.beans >= BEANS_PER_TOPUP) { this.beans -= BEANS_PER_TOPUP; this.coffee.add(TOPUP_ML); this.emit('topup', { ml: TOPUP_ML }); } }
    else if (p.kind === 'pot') { st.pots++; this.coffee.add(PICKUPS.pot.ml); this.emit('topup', { ml: PICKUPS.pot.ml, pot: true }); }
    else if (p.kind === 'lid') { st.lids++; this.lid = PICKUPS.lid.secs; this.emit('lid', { on: true }); }
    else if (p.kind === 'donut') { st.donuts++; this.donut = PICKUPS.donut.secs; this.emit('donut', { on: true }); }
    this.emit('pickup', { kind: p.kind, p });
  }
}

let nextId = 1;
/** Make an encounter. o: { kind, at (metres where runner and thing meet), lane (−1..1, halves for 2-lane things), m (motion), w (motion numbers), seed } */
export function encounter(o) { const k = KINDS[o.kind]; const e = { id: nextId++, kind: o.kind, k, at: o.at, lane: o.lane, m: o.m || 'still', w: o.w || {}, seed: o.seed ?? .5, x: 0, s: o.at, y: 0, face: 0, u: 999, hit: 0, done: false }; motion(e, 999); return e; }
export function pickup(o) { return { id: nextId++, kind: o.kind, s: o.s, lane: o.lane, y: o.y ?? .9, taken: 0, seed: o.seed ?? .5 }; }
