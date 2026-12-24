// Players made of numbers, to find out how hard the city really is before a person has to.
//
//   node tools/bots.mjs                     four skills, 60 runs each: the table of survival
//   node tools/bots.mjs good 200            one skill, 200 seeds
//   node tools/bots.mjs perfect 200         the proof, played: 10 km without a crash on every seed …
//   node tools/bots.mjs wander 200          … taking a random open way at every row instead of the best one
//   node tools/bots.mjs follow 200          … pressing exactly what director.moves says (the customer's line)
//   options: --from 1 (first seed)  --km 10  --daily
//
// The file has no Node-only imports, so the game itself can load it: in ?dev mode
//   const { Bot, SKILLS } = await import('/tools/bots.mjs'); let b; window.__pilot = r => { b = b?.run === r ? b : new Bot(r, SKILLS.perfect); b.step(1 / 60); }
//
// A Bot sees what a player sees (encounters and pickups in front of it), and is limited like one:
//   look     how many seconds ahead it takes in, and depth: over how many rows it plans
//   think    seconds to take in one row. Rows are dealt with one after the other, so when they come faster than
//            they can be understood the bot falls behind: difficulty bites through this, as it does in people
//   sigma    spread of every press around the moment it was meant for; late: how much too late under pressure
//   lapse    lapses of attention per second (each around 0.6 s); slip: wrong key, or none; misread: takes a row for another
//            (both up to 2.5 times likelier when rows are less than .9 s apart: people trade accuracy for speed)
//   greed    how it weighs beans against safety; calm: how much it avoids moving about for nothing
//   surf     how much of the freedom in a lane change it spends on the coffee: moving when the wave is on its way back
import { Run, TUNE } from '../js/sim/run.js';
import { LANE } from '../js/config.js';
import { Rng, clamp } from '../js/core/rng.js';
import { newRow, ask, hop, hopped, aims, FREE, JUMP, SLIDE, WALL, FLOOR } from '../js/sim/ways.js';

export const SKILLS = {
  novice:  { look: 1.7, depth: 1, think: .62, sigma: .105, late: .05,  lapse: .16,  slip: .070, misread: .075, greed: .7, calm: 0,    surf: 0, tap: .20 },
  average: { look: 2.2, depth: 2, think: .47, sigma: .075, late: .03,  lapse: .08,  slip: .022, misread: .022, greed: .9, calm: .01,  surf: .05, tap: .16 },
  good:    { look: 2.8, depth: 3, think: .35, sigma: .052, late: .015, lapse: .045, slip: .012, misread: .011, greed: 1,  calm: .03,  surf: .3, tap: .13 },
  expert:  { look: 3.4, depth: 4, think: .24, sigma: .036, late: .006, lapse: .018, slip: .004, misread: .003, greed: 1,  calm: .05,  surf: .8, tap: .10 },
  perfect: { look: 9,   depth: 5, think: 0,   sigma: 0,    late: 0,    lapse: 0,    slip: 0,    misread: 0,    greed: 0,  calm: .001, surf: 0, tap: .12 },
};
SKILLS.wander = { ...SKILLS.perfect, wander: true };
const WORTH = { bean: .026, pot: 1.6, lid: .8, donut: 1 };             // in crashes

export class Bot {
  constructor(run, skill, seed = 1) { this.run = run; this.k = skill; this.rng = new Rng(seed * 7919 + 13); this.seen = new Map(); this.keys = []; this.busy = 0; this.away = 0; this.goal = null; this.lastKey = -9; this.rush = 1; this.who = { sigma: Math.max(.03, skill.sigma), slip: skill.slip, gap: skill.tap, react: .28, rest: .02, late: 0 }; }

  step(dt) {
    const r = this.run, k = this.k, R = this.rng; if (!r.started || r.over) return;
    // presses that were prepared come out by themselves, a little off
    while (this.keys.length && r.s >= this.keys[0].s) { const key = this.keys.shift(); let a = key.a; if (k.slip && R.chance(k.slip * this.rush)) a = R.pick([null, 'left', 'right', 'jump', 'slide']); if (a) { r.press(a); this.lastKey = r.t; } this.acted = true; }
    if (this.away > 0) { this.away -= dt; return; } if (k.lapse && R.chance(k.lapse * dt)) { this.away = .25 + .35 * -Math.log(1 - R.next()); return; }
    const rows = this._rows(); let fresh = false;
    // take in the next row that is not understood yet
    const next = rows.find(q => !this.seen.has(q.s)); if (next && (next.s - r.s) / r.v < k.look) { this.busy += dt; if (this.busy >= k.think * (.7 + .3 * next.enc.length)) { this.busy = 0; const i = rows.indexOf(next), t = (next.s - (i ? rows[i - 1].s : r.s)) / r.v; this.rush = 1 + 1.5 * clamp((.9 - t) / .4); this.seen.set(next.s, this._read(next)); fresh = true; } }
    if (!this.goal || r.s > this.goal.s || (!this.keys.length && r.s > this.goal.s - .13 * r.v) || (!this.acted && this.goal.s > r.s + .15 * r.v && ((fresh && this.blind) || Math.abs(r.v / this.pace - 1) > .04))) this._plan(rows.filter(q => this.seen.has(q.s)));
  }
  /** Group what stands ahead into rows. */
  _rows() {
    const r = this.run; if (this._at === r.encounters.length && this._r?.length && this._r[0].s > r.s + .13 * r.v && this._id === r.encounters[r.encounters.length - 1]?.id) return this._r;
    const list = r.encounters.filter(e => !e.k.surface && e.at > r.s + .13 * r.v && e.at < r.s + 95).sort((a, b) => a.at - b.at), out = []; let q = null;
    for (const e of list) { if (!q || e.at - q.s > .8) { q = newRow(e.at, r.v, 0); out.push(q); } q.enc.push(e); }
    this._r = out; this._at = r.encounters.length; this._id = r.encounters[r.encounters.length - 1]?.id; if (this.seen.size > 40) for (const s of this.seen.keys()) if (s < r.s) this.seen.delete(s); return out;
  }
  _read(q) { const R = this.rng; return { swap: this.k.misread && R.chance(this.k.misread * this.rush) ? [R.int(3), R.pick([FREE, FREE, WALL, JUMP, SLIDE])] : null }; }
  /** What is beside me at this moment, and am I in the air? */
  _here() {
    const r = this.run, v = Math.max(4, r.v), p = newRow(r.s, v, 0); p.first = .01; let a = r.lane + 1, more = 0; for (const q of r.queue) { if (q.action === 'left') a = Math.max(0, a - 1); else if (q.action === 'right') a = Math.min(2, a + 1); else if (q.action === 'jump') more = TUNE.jumpT; } this.at = a;
    for (const e of r.encounters) { if (e.k.surface || e.hit) continue; const u = e.at - r.s, c = e.m === 'oncoming' ? 1 + e.w.k : e.m === 'away' ? 1 - e.w.k : 1, d = (e.k.depth / 2 + TUNE.reach) / c; if (u < -d || u > Math.max(d, .13 * v + .01)) continue; p.enc.push(e); }
    ask(p, null); const one = newRow(r.s, v, 0), post = [0, 0, 0]; for (const e of p.enc) { one.enc = [e]; ask(one, null); for (let c = 0; c < 3; c++) if (one.need[c] !== FREE) post[c] = Math.max(post[c], (e.at - r.s) / v + one.post[c]); } p.post = post;
    if (p.need[a] === WALL) p.need[a] = FREE; if (r.airborne) p.land[a] = (r.vy + Math.sqrt(r.vy * r.vy + 2 * r.g * r.y)) / r.g; if (more) p.land[a] = Math.max(0, p.land[a]) + more; return p;
  }
  _plan(rows) {
    const r = this.run, k = this.k, R = this.rng, p0 = this._here(), v = Math.max(4, r.v), n = Math.min(rows.length, k.depth), old = n && this.goal?.s === rows[0].s && !this.acted && Math.abs(r.v / this.pace - 1) < .04 ? this.keys : null;
    this.keys = []; this.acted = false; if (!n) { this.goal = null; this.pace = r.v; return; }
    let p = p0, s = r.s; const M = [], a0 = this.at;
    for (let i = 0; i < n; i++) { const q = rows[i]; q.t = (q.s - s) / v; q.v = v; ask(q, p); const m = this.seen.get(q.s).swap; if (m) q.need[m[0]] = m[1]; q.land = [-9, -9, -9]; M.push(this._matrix(p, q)); p = q; s = q.s; }
    // best sum of log-probabilities and small pleasures over the rows it can hold in mind
    let V = [-1e9, -1e9, -1e9]; V[a0] = 0; const back = [];
    for (let i = 0; i < n; i++) {
      const q = rows[i], s0 = i ? rows[i - 1].s : r.s, W = [-1e9, -1e9, -1e9], f = [-1, -1, -1], joy = this._joy(s0, q.s);
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const w = M[i][a][b]; if (V[a] < -1e8) continue; const u = V[a] + (w > 1e-4 ? Math.log(w) : k.sigma ? -4 : -1e3) - k.calm * Math.abs(a - b) + joy[0][a] + joy[1][b] + (k.wander ? (w > 0 ? R.range(0, .4) : -50) : 0); if (u > W[b]) { W[b] = u; f[b] = a; } }
      back.push(f); V = W;
    }
    let b = a0; for (let c = 0; c < 3; c++) if (V[c] > V[b] + 1e-9) b = c; for (let i = n - 1; i > 0; i--) b = back[i][b]; if (b < 0) b = a0;
    const q = rows[0]; this.goal = q; if (old?.length && b === this.to) { this.keys = old; return; } this.to = b; this.pace = r.v; this.blind = n < k.depth;        // same plan: do not put it off again
    if (!hop(p0, a0, q, b, this.who)) { if (q.need[b] === JUMP || q.need[b] === SLIDE) this.keys.push({ a: q.need[b] === JUMP ? 'jump' : 'slide', s: r.s + v * Math.max(.02, q.t - .3) }); for (let c = a0; c !== b; c += Math.sign(b - a0)) this.keys.push({ a: b > a0 ? 'right' : 'left', s: r.s + v * (.03 + .12 * Math.abs(c - a0)) }); this.keys.sort((x, y) => x.s - y.s); return; }
    const hurry = clamp(1.2 - q.t, 0, 1), shift = b === a0 ? 0 : this._when(a0, b, q); let last = Math.max(r.t, this.lastKey + (k.tap || 0) * .8);
    aims((a, t) => { let x = r.t + t + (a === 'left' || a === 'right' ? shift : 0) + (k.sigma ? k.sigma * R.gauss() + k.late * hurry : 0); x = Math.max(x, last); last = x + k.tap * .8; this.keys.push({ a, s: r.s + (x - r.t) * v }); }, k.tap);
  }
  /** Move a lane change within its window: early enough for what lies in the new lane, late enough for what lies in the
   *  old one, and otherwise at the moment that leaves the smallest wave in the mug. Returns seconds. */
  _when(a, b, q) {
    const r = this.run, k = this.k, slack = hopped.width / 2 - 1.6 * k.sigma - .02; if (slack < .03 || k.wander) return 0; let t0 = 0, first = true; aims((act, t) => { if (first && act !== 'jump' && act !== 'slide') { t0 = t; first = false; } }, k.tap);
    let lo = -slack, hi = slack; if (k.greed) for (const p of r.pickups) { if (p.taken || p.s <= r.s || p.s >= q.s) continue; const t = (p.s - r.s) / r.v, c = Math.round(p.lane) + 1; if (c === b) hi = Math.min(hi, Math.max(-slack, t - .19 - t0)); else if (c === a) lo = Math.max(lo, Math.min(slack, t + .01 - t0)); } if (lo > hi) lo = hi;
    let best = clamp(0, lo, hi); if (!k.surf) return best;
    const C = r.coffee, w2 = C._w2, d = C._d, push = .42 * C._gain, dir = Math.sign(b - a), T = TUNE.laneT, h = 1 / 60, from = best; let low = 1e9;
    for (let i = 0; i < 7; i++) {
      const at = lo + (hi - lo) * i / 6, go = Math.max(0, t0 + at); let x = C.tiltX, v = C._vx;
      for (let t = 0; t < go + T + .02; t += h) { const u = clamp((t - go) / T), acc = u > 0 && u < 1 ? dir * LANE * (60 * u - 180 * u * u + 120 * u * u * u) / (T * T) : 0; v += (-push * acc - w2 * x - d * v) * h; x += v * h; }
      const amp = Math.hypot(x, v / Math.sqrt(w2)); if (amp < low) { low = amp; best = at; }
    }
    return from + (best - from) * k.surf;
  }
  _matrix(p, q) { const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const w = hop(p, a, q, b, this.who); m[a][b] = this.k.wander && hopped.width < FLOOR * .8 ? 0 : w; if (w && (this.k.wander ? hopped.width >= FLOOR * .8 : true)) q.land[b] = Math.max(q.land[b], hopped.land); } return m; }
  /** What lies between two rows is collected in the first lane or in the second, half and half. */
  _joy(s0, s1) { const J = [[0, 0, 0], [0, 0, 0]]; if (!this.k.greed) return J; const mid = (s0 + s1) / 2, low = 1.6 - this.run.coffee.level; for (const p of this.run.pickups) if (!p.taken && p.s > s0 && p.s <= s1) J[p.s < mid ? 0 : 1][clamp(Math.round(p.lane) + 1, 0, 2)] += WORTH[p.kind] * this.k.greed * (p.kind === 'pot' ? low : 1); return J; }
}

// ---- measuring ---------------------------------------------------------------------------------------------------------
export function play(skill, seed, o = {}) {
  const run = new Run({ seed, daily: o.daily }), k = SKILLS[skill], bot = k ? new Bot(run, k, seed) : null, max = o.max ?? 15000, dt = 1 / 120, immortal = o.immortal; run.start();
  const out = { s: 0, t: 0, hits: [], beans: [], events: {}, spilled: null }; let i = 0;
  while (!run.over && run.s < max) {
    if (skill === 'follow') { const m = run.director.moves; while (i < m.length && m[i].s < run.s - 40) i++; for (const x of m) if (!x.done && x.s <= run.s) { x.done = true; run.press(x.key); } } else bot.step(dt);
    if (immortal) run.coffee.ml = 350; run.step(dt);
    for (const e of run.events) { if (e.type === 'hit') out.hits.push([run.s, e.kind, e.soft, e.shield, e.ml, e.e.m]); else if (e.type === 'pickup') out.events[e.kind] = (out.events[e.kind] || 0) + 1; if (e.type === 'pickup' && e.kind === 'bean') out.beans.push(run.t, run.s); } run.events.length = 0;
    if (immortal && out.hits.length) break;
  }
  out.s = run.s; out.t = run.t; out.spilled = run.stats.byCause; out.stats = run.stats; out.skill = run.director.skill; return out;
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y), i = p * (b.length - 1), j = Math.floor(i); return b[j] + ((b[j + 1] ?? b[j]) - b[j]) * (i - j); };

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('bots.mjs')) {
  const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : +A[i + 1]; }, words = A.filter((a, i) => !a.startsWith('--') && !(A[i - 1] || '').startsWith('--')), who = words[0] || 'all', seeds = +(words[1] || (who === 'all' ? 60 : 200)), from = opt('from', 1), daily = A.includes('--daily'), t0 = Date.now();
  if (['perfect', 'wander', 'follow'].includes(who)) {
    const km = opt('km', 10); let bad = 0; const t = {}; for (let s = from; s < from + seeds; s++) { const r = play(who, s, { immortal: true, max: km * 1000, daily }); if (r.hits.length) { bad++; const h = r.hits[0], key = h[1] + '/' + h[5]; t[key] = (t[key] || 0) + 1; if (bad < 9) console.log(`seed ${s}: ${h[1]} (${h[5]}) at ${h[0].toFixed(0)} m`); } }
    console.log(`${who}: ${seeds - bad} of ${seeds} seeds ran ${km} km without touching anything`, bad ? t : '', `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else {
    const BANDS = [0, 130, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 9000, 1e9], sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
    for (const skill of who === 'all' ? ['novice', 'average', 'good', 'expert'] : [who]) {
      const runs = []; for (let s = from; s < from + seeds; s++) runs.push(play(skill, s, { daily })); const S = runs.map(r => r.s), T = runs.map(r => r.t), f = x => x.toFixed(0).padStart(5);
      console.log(`${skill.padEnd(8)} metres ${[.1, .25, .5, .75, .9].map(p => f(q(S, p))).join('')}   max ${f(Math.max(...S))}   seconds ${[.1, .5, .9].map(p => f(q(T, p))).join('')}`);
      const cause = {}; for (const r of runs) for (const c in r.spilled) { const g = ['slosh', 'cobbles', 'splash'].includes(c) ? c : 'crash'; cause[g] = (cause[g] || 0) + r.spilled[c]; } const all = sum(Object.values(cause), x => x);
      const crash = [], drain = []; for (let i = 0; i + 1 < BANDS.length; i++) { const lo = BANDS[i], hi = BANDS[i + 1], m = sum(runs, r => Math.max(0, Math.min(r.s, hi) - lo)); if (m < 100 * seeds * .08 * Math.min(1, (hi - lo) / 400)) break; crash.push(`${hi > 1e8 ? lo + '+' : '<' + hi}:${(100 * sum(runs, r => r.hits.filter(h => !h[2] && h[0] >= lo && h[0] < hi).length) / m).toFixed(2)}`); }
      console.log(`         lost to ${Object.entries(cause).sort((a, b) => b[1] - a[1]).map(([c, v]) => `${c} ${(100 * v / all).toFixed(0)}%`).join(', ')};  per run: beans ${(sum(runs, r => r.events.bean || 0) / seeds).toFixed(0)}, pots ${(sum(runs, r => r.events.pot || 0) / seeds).toFixed(1)}, lids ${(sum(runs, r => r.events.lid || 0) / seeds).toFixed(1)}, donuts ${(sum(runs, r => r.events.donut || 0) / seeds).toFixed(1)}; crashes ${(sum(runs, r => r.hits.filter(h => !h[2]).length) / seeds).toFixed(1)}`);
      const early = sum(runs, r => r.beans.filter((x, i) => i % 2 && x < 900).length), et = sum(runs, r => Math.min(r.t, 85)), kinds = {}; for (const r of runs) for (const h of r.hits) kinds[h[1]] = (kinds[h[1]] || 0) + 1;
      console.log(`         crashes per 100 m  ${crash.join('  ')};  30 beans take ${(30 * et / Math.max(1, early)).toFixed(0)} s before 900 m`);
      console.log(`         hit most: ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${n}`).join(', ')}`);
    }
    console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}
