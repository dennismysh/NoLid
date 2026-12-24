// The sidewalk. Everyone walks to their own clock: each person follows one of the city's 48 oscillators
// (run.chaos.phases) and puts a foot down every time it comes round. While the city is in order all the clocks agree,
// so both sidewalks step, sway and wave on the same beat, like a musical that nobody admits to being in.
// As the order goes, so does the choreography. Nothing here knows about that: it is only 48 clocks drifting apart.
import * as THREE from '../../vendor/three.min.js';
import { U } from '../gfx/material.js';
import { BLOCK, CURB_H } from '../config.js';
import { Rng, clamp, damp, hash32, noise1 } from '../core/rng.js';
import { Company, paintOf, wearOf, HELD, HAT, BAG, CLOTH, PRINT, CUFF } from './cast.js';
import { LOOKS, OUTFITS, POSE, WHO, WALKERS, STANDERS } from './roles.js';
import { Customer } from './customer.js';
import { Animals } from './animals.js';
import * as street from './dressing.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2, CLOCKS = 48, IDLE = 1.35;          // beats a second when nobody is running
const AHEAD = 132, BEHIND = 8, FULL = 42, MAX_FULL = 21, SUN = 66, MAX_SUN = 46, MAX_DRAWN = 90;   // metres seen; how near, and how many, are drawn in full; how far shadows go
const LEG = 1.72, SWING = .62;                                                  // two legs, metres; how far they swing (people.js)
const wrap = a => a - TAU * Math.round(a / TAU), mod = (a, n) => a - n * Math.floor(a / n);

// The kerb of the cross street, metres into the block, at |x| (the corners are round).
const kerbNear = ax => ax >= 4.5 ? 2.6 : 1.1 + Math.sqrt(Math.max(0, 2.25 - (4.5 - ax) ** 2)), kerbFar = ax => 11 - kerbNear(ax);

/** The 48 clocks as feet feel them: angles that only grow, however the simulation chooses to store them. */
class Pulse {
  constructor() { this.turn = new Float64Array(CLOCKS); this.last = new Float64Array(CLOCKS); this.step = new Float64Array(CLOCKS); this.beat = 0; }
  reset(run) { const P = run.chaos.phases; for (let i = 0; i < CLOCKS; i++) { this.last[i] = P[i]; this.turn[i] = wrap(P[i]); } this.beat = 0; }
  update(run, dt) {
    const P = run.chaos.phases, alone = !run.started || run.over; let sum = 0;
    for (let i = 0; i < CLOCKS; i++) {
      let d = wrap(P[i] - this.last[i]); this.last[i] = P[i];
      if (alone) d = Math.max(d, TAU * IDLE * dt);                              // before and after a run the city keeps its own time …
      else d = Math.max(0, d + wrap(P[i] - this.turn[i] - d) * (1 - Math.exp(-4 * dt)));   // … and falls in with yours within a second
      this.step[i] = d; this.turn[i] += d; sum += d;
    }
    this.beat += sum / CLOCKS / TAU;
  }
}

const person = () => ({ L: [0, 0, 0, 0], R: [0, 0, 0, 0] });

export class Crowd {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.pulse = new Pulse(); this.company = new Company(MAX_DRAWN); this.customer = new Customer(); this.animals = new Animals(engine);
    this.group.add(this.company.group, this.customer.group, this.animals.group); this.people = []; this.spare = []; this.solid = []; this.kerb = [];
  }
  reset(run) {
    this.R = new Rng(hash32(run.seed + ':crowd')); this.look = new Rng(hash32(run.seed + ':clothes')); this.spare.push(...this.people); this.people.length = 0; this.solid.length = this.kerb.length = 0;
    this.pulse.reset(run); this.customer.reset(run); this.animals.reset(run); this.next = Math.floor((run.s - BEHIND) / BLOCK); this.planned = null; this._fill(run, true);
  }

  // ---- filling the street, a block at a time ---------------------------------------------------------------------------
  /** While running, one piece of work per frame: first ask the street where things stand, then send in the people. */
  _fill(run, all) {
    while (this.next * BLOCK < run.s + AHEAD) {
      if (this.planned !== this.next) { this.planned = this.next; this._furniture(this.next, run.director.block(Math.max(0, this.next)), run); if (!all) return; }
      this._block(this.next++, run); if (!all) return;
    }
  }

  _block(n, run) {
    const R = this.R, D = run.director, b = D.block(Math.max(0, n)), scene = WALKERS[b.scene] ? b.scene : 'quiet', heat = run.chaos.heat, s0 = n * BLOCK, who = WHO[scene];
    const busy = Math.exp(.55 * clamp(run.chaos.pink, -1, 1)), odd = heat > .6 && R.chance((heat - .55) * 1.6) ? R.pick(['back', 'balloon', 'yellow', 'still', 'stare', 'same', 'sky']) : null, twin = odd === 'same' ? this._twin(R.pick(who)) : null;

    // people on their way somewhere, spread evenly but not regularly
    const m = Math.round(BLOCK * WALKERS[scene] * busy * (n < 3 ? 1.6 : 1)), u = R.next();                    // the first streets are full: that is where they still all keep step
    for (let i = 0; i < m; i++) {
      const s = s0 + mod(u + i * .6180339887, 1) * BLOCK, side = i % 2 ? 1 : -1, way = R.chance(scene === 'rush' ? .72 : .5) ? 1 : -1, p = this._walker(R.pick(who), s, side, way, twin);
      if (odd === 'back' && R.chance(.5)) p.back = true; if (odd === 'balloon') this._give(p, HELD.BALLOON, 'balloon'); if (odd === 'yellow') this._yellow(p); if (odd === 'still') p.role = 'still'; if (odd === 'sky') p.sky = true; if (odd) continue;
      const k = R.next();                                                                                 // some are not alone
      if (k < .16) this._with(p, p.kind, .54); else if (k < .27) { const c = this._with(p, 'child', .50); c.hands = true; p.pose = p.held ? p.pose : 'parent'; } else if (k < .37 && !p.held) { p.pose = 'lead'; this.animals.walk(p, R); } else if (k < .42 && !p.held && !p.bag) { p.pose = 'push'; this.animals.pram(p); }
    }
    // the corners: somebody is always waiting to cross
    for (const side of [-1, 1]) for (const way of [-1, 1]) for (let i = R.int(scene === 'quiet' ? 2 : 3); i > 0; i--) { const p = this._walker(R.pick(who), 0, side, way, twin); p.home = p.x = side * R.range(4.35, 6); p.s = s0 + (way > 0 ? kerbNear(Math.abs(p.x)) - p.gap : kerbFar(Math.abs(p.x)) + p.gap); }
    // a class on an outing: small, hand in hand, all in the same red cap, two steps to the teacher's one
    if (!odd && scene !== 'rush' && scene !== 'works' && R.chance(.3)) {
      const side = R.sign(), way = R.sign(), t = this._walker('stork', s0 + R.range(20, 44), side, way); this._give(t, HELD.FLAG, 'flag'); t.home = t.x = side * 5; t.gait = .6;
      for (let i = 0; i < 6; i++) { const c = this._with(t, 'child', (i % 2 ? .24 : -.24)); c.ds = -way * (1.1 + .85 * Math.floor(i / 2)); c.s = t.s + c.ds; c.wear0 = wearOf({ ...c.w, hat: HAT.CAP, bag: BAG.RUCKSACK, held: 0 }); c.paint = paintOf({ ...c.c, accent: 0 }); c.held = 0; c.hands = true; }
    }
    // people who are staying where they are
    const clash = (list, s, x) => list.some(o => Math.abs(o.s - s) < o.r + .5 && Math.abs(o.x - x) < o.r + .2), free = (s, x) => !clash(this.solid, s, x) && !clash(this.kerb, s, x), spot = x => { for (let i = 0; i < 6; i++) { const s = s0 + R.range(13, 62); if (free(s, x)) return s; } return 0; };
    for (const [role, count] of Object.entries(STANDERS[scene])) for (let i = Math.round(count * busy * R.range(.6, 1.3)); i > 0; i--) {
      const side = R.sign();
      if (role === 'window') { const s = spot(side * 6); if (!s) continue; const k = 1 + R.int(2); for (let j = 0; j < k; j++) { const p = this._stand(R.pick(who), s + j * .62, side * 5.98, side * HALF, R.pick(['behind', 'hang', 'fold'])); p.lean0 = .12; } }
      if (role === 'cook') { const s = spot(side * 6); if (s) this._stand('cook', s, side * 6.02, -side * HALF + side * .5, R.pick(['akimbo', 'fold'])).greets = true; }
      if (role === 'reader') { const s = spot(side * 6.05); if (!s) continue; const p = this._stand(R.pick(['gent', 'student', 'painter', 'hood']), s, side * 5.97, -side * HALF, 'read'); this._give(p, HELD.PAPER, 'read'); p.sit = 1; p.y0 = CURB_H + .05; p.reads = true; this.animals.wall(s, side * 6.12, side); }
      if (role === 'watchers') { const s = s0 + R.range(16, 56), k = 2 + R.int(2); for (let j = 0; j < k; j++) this._stand('gent', s + j * .72, side * (3.62 + .12 * (j % 2)), -side * HALF, 'behind'); }        // every building site has them
      if (role === 'filming') { const p = this._stand('tourist', s0 + R.range(14, 60), side * 3.62, -side * HALF + side * .6, 'film'); this._give(p, HELD.PHONE, 'film'); }
      if (role === 'dog') { const s = spot(side * 5.9); if (s) this.animals.tie(s, side, R); }
    }
    if (scene === 'parade') this._spectators(s0, run);
    if (odd === 'stare') for (const side of [-1, 1]) for (let q = 14 + R.range(0, 3); q < 60; q += 2.6) { const p = this._stand(R.pick(who), s0 + q, side * 3.6, -side * HALF, 'hang'); p.notice = 60; p.tap = 0; }
    this.animals.block(n, s0, scene, R, free);
  }

  /** Three deep behind the kerb, waving on the beat. Children in front, or on somebody's shoulders. */
  _spectators(s0, run) {
    const R = this.R; for (const side of [-1, 1]) for (let q = 12.6 + R.range(0, 2); q < 61;) {
      const columns = 3 + R.int(3); for (let c = 0; c < columns; c++, q += .74) for (let row = 0; row < 3; row++) {
        if (R.chance(row === 2 ? .5 : .16)) continue; const small = row === 0 && R.chance(.34), x = side * (3.56 + row * .56 + R.range(-.08, .08)), p = this._stand(small ? 'child' : R.pick(WHO.parade), s0 + q + row * .3 + R.range(-.1, .1), x, -side * (HALF - .45) + R.range(-.2, .2), 'hang');
        const k = R.next(); if (k < .58) this._give(p, HELD.FLAG, 'flag'); else if (k < .72) { this._give(p, 0, 'clap'); } else if (k < .84) { this._give(p, HELD.PHONE, 'film'); } else if (k < .92) this._give(p, 0, 'up'); p.cheer = true; p.notice = 24; p.from = p.brave < .20 ? 999 : p.brave < .40 ? 56 : 28;
        if (row === 2 && R.chance(.4)) { const c = this._stand('child', p.s, x, p.face, 'flag'); this._give(c, HELD.FLAG, 'flag'); c.sit = 1; c.lift = 1.02 * p.size; c.y0 = CURB_H + c.lift; c.osc = p.osc; c.cheer = true; c.from = p.from; this._give(p, 0, 'held'); }
      }
      q += R.range(2.8, 6);
    }
  }
  /** Tables, stalls and planters, as the street has placed them, so that people can walk round them. */
  _furniture(n, b, run) {
    this.kerb.length = 0; const size = { cafe: 1.05, stall: 1.45, cabin: 1.5, mesh: 1.2, loo: .75, tub: .8, crates: .8, planter: .6, chair: .35, bench: .6, buckets: .7, stack: .5, drum: .7, sandwich: .4, tower: .5 };
    try { if (n < 0 || !street.plan) return; for (const o of street.plan(n, street.character(n, b, run.seed), run.seed)) { const ax = Math.abs(o.x); if (o.y > .5 || ax < 3.1 || ax > 6.6 || o.name === 'pigeon') continue; (ax < 4.5 ? this.kerb : this.solid).push({ s: o.s, x: o.x, r: size[o.name] || .5 }); } } catch { /* the street may plan as it likes; then they simply walk straight on */ }
  }

  // ---- making somebody ---------------------------------------------------------------------------------------------------
  _person(kind, s, x, twin) {
    const p = this.spare.pop() || person(), Q = this.look, K = LOOKS[kind] || LOOKS.student, pick = v => Array.isArray(v) ? Q.pick(v) : v ?? 0, o = Q.pick(K.outfits || OUTFITS);
    p.kind = kind; p.s = s; p.x = p.home = x; p.y = p.y0 = CURB_H; p.osc = Q.int(CLOCKS); p.tempo = K.tempo || 1; p.gait = Q.range(...K.gait); p.size = Q.range(...K.size); p.wide = 1; p.girth = Q.range(...K.girth); p.head = K.head || 1; p.run = !!K.run;
    p.c = { skin: Q.int(8), hair: K.grey ? 7 + Q.int(2) : Q.chance(.12) ? 7 : Q.int(6), top: K.white ? 11 : o[0], bottom: o[1], shoe: o[2], accent: K.white ? 11 : o[3] }; p.held = pick(K.held); p.bag = pick(K.bag);
    p.w = { hair: pick(K.hair), hat: pick(K.hat), bag: p.bag, cuff: pick(K.cuff), sleeve: pick(K.sleeve), cloth: pick(K.cloth), print: pick(K.print), scarf: Q.next() < (K.scarf || 0), bald: K.grey && Q.chance(.3) }; p.hem = K.hem ? Q.range(...K.hem) : 0; p.seed = Q.next();
    if (twin) { Object.assign(p, twin); }                                                                 // everybody in this block happens to be the same person
    p.paint = paintOf(p.c); p.wear0 = wearOf(p.w); p.pose = p.held === HELD.CUP ? 'cup' : p.held === HELD.PHONE ? (Q.chance(.5) ? 'call' : 'text') : p.held === HELD.SHOPPING ? 'bags' : p.held === HELD.BOXES ? 'carry' : K.behind ? 'behind' : 'hang';
    p.brolly = Q.chance(.8); p.wetAt = Q.range(.35, .5); p.open = 0; p.openV = 0; p.flip = 0; p.notice = Q.chance(.72) ? Q.range(9, 30) : 0; p.brave = Q.next(); p.stride = 0; p.phase = 0; p.gasp = 0; p.turn = 0; p.nod = 0; p.twist = 0; p.lean = 0; p.lean0 = 0; p.sit = 0; p.tilt = 0; p.tap = Q.chance(.6) ? Q.range(.5, 1) : 0;
    p.hold = 0; p.shock = 0; p.shockIn = 0; p.aside = 0; p.lead = null; p.ds = p.dx = 0; p.gap = Q.range(.3, 1.5); p.back = p.sky = p.hands = p.cheer = p.greets = p.reads = p.gone = false; p.foot = 0; p.way = 0; p.role = 'stand'; p.face = p.ry = 0; p.sip = Q.range(2, 9); p.lift = 0; p.wear = 0;
    const T = POSE[p.pose]; for (let i = 0; i < 4; i++) { p.L[i] = T.L[i]; p.R[i] = T.R[i]; } this.people.push(p); return p;
  }
  /** Keep right: on both sidewalks, those who come and those who go have a side of their own. */
  _walker(kind, s, side, way, twin) {
    const p = this._person(kind, s, side * ((side * way > 0 ? 5.45 : 4.62) + this.R.range(-.3, .3)), twin); p.role = 'walk'; p.way = way; p.stride = p.gait; p.ry = way > 0 ? Math.PI : 0; p.x = this._round(p);
    p.foot = way > 0 ? 0 : .5; return p;                                                                   // those coming towards you start on the other foot, so that the whole street sways to the same side
  }
  _stand(kind, s, x, face, pose) { const p = this._person(kind, s, x); p.role = 'stand'; p.face = p.ry = face; if (!p.held || pose === 'behind') this._give(p, 0, pose); return p; }
  _with(a, kind, dx) { const p = this._person(kind, a.s, a.x + dx); p.role = 'walk'; p.lead = a; p.way = a.way; p.dx = (Math.abs(a.home) > 5.1 ? -1 : 1) * Math.sign(a.home) * Math.abs(dx) * (dx < 0 && kind === 'child' ? -1 : 1); p.ds = kind === 'child' ? 0 : this.R.range(-.12, .12); p.x = a.x + p.dx; p.osc = a.osc; p.foot = a.foot; p.ry = a.ry; return p; }
  _give(p, held, pose) { p.held = held; p.pose = pose; }
  _yellow(p) { p.w = { hair: 0, hat: HAT.BEANIE, bag: BAG.RUCKSACK, cuff: 0, sleeve: 0, cloth: CLOTH.COAT, print: PRINT.YELLOW }; p.hem = .56; p.wear0 = wearOf(p.w); p.paint = paintOf({ ...p.c, bottom: 0, shoe: 0, accent: 0 }); p.girth = 1.1; this._give(p, HELD.PHONE, 'call'); p.notice = 0; }
  _twin(kind) { const p = this._person(kind, 0, 0), t = { kind: p.kind, c: p.c, w: p.w, held: p.held, bag: p.bag, size: p.size, girth: p.girth, hem: p.hem, gait: p.gait, seed: p.seed }; this.people.pop(); this.spare.push(p); return t; }

  // ---- every frame -------------------------------------------------------------------------------------------------------
  update(run, dt) {
    this.pulse.update(run, dt); this._fill(run); const P = this.people, still = run.v < 2.5;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; if (p.s < run.s - BEHIND) { if (still && p.role === 'walk' && !p.lead) p.s = this.next * BLOCK - 1; else { p.gone = true; P[i] = P[P.length - 1]; P.pop(); this.spare.push(p); continue; } }
      else if (p.way > 0 && p.s > this.next * BLOCK + 3 && !p.lead) p.s = run.s - BEHIND + .5;              // while you stand still the street has to keep itself busy
      if (p.cheer && p.s - run.s > p.from + 6) continue;                                                       // not on stage yet
      this._live(p, run, dt);
    }
    for (let i = this.solid.length - 1; i >= 0; i--) if (this.solid[i].s < run.s - 12) { this.solid[i] = this.solid[this.solid.length - 1]; this.solid.pop(); }
    for (let i = 1; i < P.length; i++) { const p = P[i]; let j = i - 1; while (j >= 0 && P[j].s > p.s) { P[j + 1] = P[j]; j--; } P[j + 1] = p; }       // nearest first; hardly anything moves from frame to frame
    this._elbows(dt, run); this.customer.update(run, dt); this.animals.update(run, dt, this.pulse); this._draw(run);
  }

  _live(p, run, dt) {
    const u = p.s - run.s, turn = this.pulse.turn[p.osc], d = this.pulse.step[p.osc], a = p.lead && !p.lead.gone ? p.lead : null, rain = U.uWet.value;
    if (p.lead && !a) p.lead = null;
    // ---- a shock takes a moment to arrive
    if (p.shockIn > 0) { p.shockIn -= dt; if (p.shockIn <= 0) { p.shock = p.shockFor; p.hold = Math.max(p.hold, p.shockFor); } }
    p.shock = Math.max(0, p.shock - dt); p.hold = Math.max(0, p.hold - dt); p.gasp = damp(p.gasp, p.shock > 0 ? 1 : 0, 12, dt);

    // ---- feet: one step for every turn of the clock, and as far as that step reaches
    if (p.role === 'walk') {
      if (a) { p.stride = Math.asin(clamp(Math.sin(SWING * a.stride) * a.size * a.tempo / (p.size * p.tempo), 0, .8)) / SWING; p.s = a.s + p.ds; p.x = damp(p.x, Math.sign(a.x) * clamp(Math.abs(a.x + p.dx), 3.5, 6.06), 5, dt); p.ry = a.ry; p.y = a.y; }
      else {
        const wet = rain > p.wetAt && !p.brolly ? 1.22 : 1, wait = p.hold > 0 || this._red(p); p.stride = damp(p.stride, wait ? 0 : Math.min(1.1, p.gait * wet), 7, dt);
        p.s += p.way * LEG * p.size * Math.sin(SWING * p.stride) * p.tempo * d / TAU;
        const q = mod(p.s, BLOCK), ax = Math.abs(p.x); p.y = damp(p.y, q > kerbNear(ax) && q < kerbFar(ax) ? 0 : CURB_H, 16, dt); p.ry = (p.way > 0 !== p.back) ? Math.PI : 0;
      }
    } else { p.stride = p.role === 'still' ? p.gait : 0; p.y = p.y0; p.ry = p.face; }
    const half = turn * p.tempo / (2 * TAU) + p.foot; p.phase = mod((p.back ? -half : half) + .25, 1); if (p.role === 'still') p.phase = .31 + p.foot;     // .25 and .75: a foot lands exactly when the clock strikes
    const legs = p.stride > .03, beat = Math.cos(turn), sw = Math.sin(p.phase * TAU) * p.stride;

    // ---- the runner: you hear them coming, look, and step back from the kerb
    const seen = p.shock > 0 || (run.started && u > -2 && u < p.notice && run.v > 2.5), yaw = wrap(Math.atan2(run.x - p.x, u) - p.ry); let look = noise1(p.seed * 9999 | 0, run.t * .45 + p.seed * 50) * 1.1 - .55, nod = 0;
    if (seen) look = clamp(yaw, -1.75, 1.75); else if (a || p.hands) look *= .5; if (p.role === 'still') look = seen ? look : 0;
    if (p.sky) { nod = -.55; look *= .2; } else if (!seen && p.pose === 'text') { nod = .34; look = 0; } else if (!seen && p.pose === 'read') { nod = .22; look = 0; } if (p.flip > 0) nod = -.45;
    p.turn = damp(p.turn, look * .72, 7, dt); p.twist = damp(p.twist, look * (seen ? .30 : .08), 6, dt); p.nod = damp(p.nod, nod, 7, dt);
    const shy = run.started && Math.abs(p.x) < 4.75 && u > 0 && u < 6 + run.v * .5 && p.brave < .7 && Math.sign(p.x) * run.x > .6; p.aside = damp(p.aside, p.shock > 0 ? .26 : shy ? .20 : 0, 6, dt);
    p.lean = damp(p.lean, p.shock > 0 ? -.13 : shy ? -.08 : p.lean0 + (p.run ? .16 : legs ? .035 : 0) - U.uWind.value * .03, 8, dt);

    // ---- rain: a ripple of umbrellas going up. A strong gust turns a few of them inside out
    if (p.brolly || p.open > .01) { p.flip = Math.max(0, p.flip - dt); const to = rain > p.wetAt && p.brolly && !p.lift ? p.flip > 0 ? 2 : 1 : 0; p.openV += ((to - p.open) * 150 - p.openV * 13) * dt; p.open = Math.max(0, p.open + p.openV * dt); }
    let held = p.held, pose = p.pose; const under = p.open > .05;
    if (under) { held = HELD.UMBRELLA; pose = 'shield'; p.tilt = damp(p.tilt, .40 * Math.cos(p.ry) - p.gasp * .2, 5, dt); }
    else if (rain > p.wetAt && !p.brolly && p.role === 'walk' && !p.lead) { held = HELD.PAPER; pose = 'roof'; p.tilt = 1.36; }
    else {
      p.tilt = held === HELD.FLAG ? .34 * Math.sin(turn - .7) : -.25;
      if (held === HELD.CUP) { p.sip -= dt; if (p.sip < 0) pose = 'sip'; if (p.sip < -1.3) p.sip = 5 + p.brave * 8; }
      if (p.greets && seen) pose = 'wave'; if (p.reads && seen) pose = 'lower';
    }
    if (p.shock > 0 && (held === 0 || held === HELD.PHONE)) pose = p.shockPose;
    p.wear = p.wear0 + 512 * held;

    // ---- hands
    const T = POSE[pose] || POSE.hang, k = 1 - Math.exp(-12 * dt); let lx = T.L[0], ly = T.L[1], lz = T.L[2], rx = T.R[0], ry = T.R[1], rz = T.R[2];
    if (T.swing && legs) { if (p.run) { ly = ry = 1.10; lx = .2; rx = -.2; lz = .17 - .24 * sw; rz = .17 + .24 * sw; } else { if (ly < .95) { lz -= .27 * sw * T.swing; ly += .07 * Math.max(0, -sw) * T.swing; } if (ry < .95) { rz += .27 * sw * T.swing; ry += .07 * Math.max(0, sw) * T.swing; } } }
    if (pose === 'flag' || pose === 'wave') { rx += .13 * Math.sin(turn); ry -= .05 * beat; } else if (pose === 'clap') { const o = .03 + .13 * (.5 - .5 * beat); lx = o; rx = -o; } else if (pose === 'up') { ly -= .07 * beat; ry -= .07 * beat; }
    if (p.cheer && !p.lift) p.y = p.y0 + (p.brave > .55 ? .05 * (.5 - .5 * beat) : 0);
    const L = p.L, Rr = p.R; L[0] += (lx - L[0]) * k; L[1] += (ly - L[1]) * k; L[2] += (lz - L[2]) * k; L[3] += (T.L[3] - L[3]) * k; Rr[0] += (rx - Rr[0]) * k; Rr[1] += (ry - Rr[1]) * k; Rr[2] += (rz - Rr[2]) * k; Rr[3] += (T.R[3] - Rr[3]) * k;
  }

  /** The light at this corner, on the city's own beat: everybody sets off together. */
  _red(p) {
    const q = mod(p.s, BLOCK), stop = p.way > 0 ? kerbNear(Math.abs(p.x)) - p.gap : kerbFar(Math.abs(p.x)) + p.gap, past = (q - stop) * p.way;
    return past >= -.02 && past < .28 && mod(this.pulse.beat / 20 + Math.floor(p.s / BLOCK) * .37, 1) > .3;
  }
  /** Nobody walks through anybody, or through a café table. */
  _elbows(dt, run) {
    const P = this.people, k = Math.min(1, dt * 3.2);
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.s > run.s + 95) break;
      for (let j = i + 1; j < P.length && P[j].s - p.s < 1.0; j++) { const o = P[j]; if (o.lead === p || p.lead === o || (p.lead && p.lead === o.lead) || p.lift || o.lift) continue; const dx = o.x - p.x, gap = .56 - Math.abs(dx); if (gap <= 0 || o.x * p.x < 0) continue; const f = gap * k * (dx < 0 ? -1 : 1); if (p.role === 'walk' && !p.lead) p.x -= f; if (o.role === 'walk' && !o.lead) o.x += f; }
      if (p.role !== 'walk' || p.lead) continue;
      p.x += (this._round(p) - p.x) * Math.min(1, dt * 1.5); const ax = clamp(Math.abs(p.x), 4.25, 6.02); p.x = Math.sign(p.home) * ax;
    }
  }

  /** Where this person would like to walk, given what stands there. */
  _round(p) { let x = p.home; for (let i = 0; i < this.solid.length; i++) { const o = this.solid[i]; if (Math.abs(o.s - p.s) < o.r + 1.3 && Math.abs(o.x - x) < o.r + .32) x = Math.sign(x) * Math.max(4.3, Math.abs(o.x) - o.r - .34); } return x; }

  _draw(run) {
    const P = this.people, co = this.company, cam = this.engine.camera, half = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, cx = cam.position.x, cz = cam.position.z; let full = true, sun = true; co.begin();
    const wet = U.uWet.value > .42, most = wet ? MAX_DRAWN * .74 : MAX_DRAWN, close = wet ? MAX_FULL - 6 : MAX_FULL;                  // umbrellas cost triangles too, and hide who is under them
    for (let i = 0; i < P.length && co.n < most; i++) {
      const p = P[i], z = run.s - p.s, deep = cz - z; if (deep < .8) continue; if (z < -AHEAD) break; if (deep < 34 && Math.abs(p.x - cx) - 1.1 > deep * half) continue;
      if (full && (z < -FULL || co.n >= close)) { co.closeUp(); full = false; } if (sun && (z < -SUN || co.n >= MAX_SUN)) { co.inSun(); sun = false; }
      let grown = 1; if (p.cheer) { grown = clamp((p.from + z) / 4); if (grown <= 0) continue; }         // seen along the street a crowd hides itself: far off, one in five will do
      const x = p.x, stride = p.stride, size = p.size; p.x = Math.sign(x) * Math.min(6.08, Math.abs(x) + p.aside); p.size = size * grown; if (stride < .03) p.stride = -p.tap; co.put(p, z); p.x = x; p.stride = stride; p.size = size;
    }
    if (full) co.closeUp(); if (sun) co.inSun(); co.show();
  }

  // ---- things that happen ------------------------------------------------------------------------------------------------
  event(e, run) {
    this.animals.event(e, run);
    if (e.type === 'hit') this._gasp(run, e.soft ? .16 : .72, e.soft ? 14 : 42, e.soft ? .8 : 1.7); else if (e.type === 'spill') { if (e.ml > 5) this._gasp(run, .3, 22, .9); }
    else if (e.type === 'empty') this._gasp(run, .92, 90, 2.8); else if (e.type === 'near') this._gasp(run, .22, 12, .6);
    else if (e.type === 'gust') { const w = clamp(e.power ?? .7, 0, 1); for (const p of this.people) if (p.open > .5 && p.brave < .34 * w) p.flip = 1.4 + p.seed * 1.8; }
  }
  /** Heads turn, hands go to mouths. News travels at the speed of sound, more or less. */
  _gasp(run, share, far, secs) { const Q = this.look; for (const p of this.people) { const u = p.s - run.s; if (u < .5 || u > far || p.shock > .2 || p.shockIn > 0 || !Q.chance(share)) continue; p.shockIn = .04 + u / 60 + Q.next() * .16; p.shockFor = secs * Q.range(.7, 1.25); p.shockPose = Q.pick(['gasp', 'gasp', 'cheeks', 'point', 'hang']); } }
}
