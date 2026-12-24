#!/usr/bin/env node
// Does the mug feel right? Plays short, exact scenes through the real Run and prints what each one spills,
// next to what it should. Every number is averaged over the eight eighths of a beat a player may happen to press on.
//   node tools/coffee-test.mjs            the table
//   node tools/coffee-test.mjs timing     how much a second move costs, by delay
import { Run } from '../js/sim/run.js';
import { speedAt } from '../js/sim/pace.js';
import { FULL_ML } from '../js/sim/kinds.js';

const H = 1 / 120, PHASES = 8;

/** Play one scene; returns { ml, gulps, first, peak }. o: level, s, seed, lane, acts [[seconds, action]], secs, force, rattle, wind(t), dt */
export function scene(o = {}) {
  const r = new Run({ seed: o.seed ?? 1 }), dt = o.dt || H;
  r.director = { step() {}, onHit() {} }; r.chaos = { wind: 0, heat: 0, order: 1, step() {} };
  r.start(); r.s = o.s ?? 60; r.v = r.vBase = speedAt(r.s); if (o.lane) { r.lane = o.lane; r.x = o.lane * 1.7; }
  const c = r.coffee, F = o.force ?? 1; let t = 0, live = false; const out = { ml: 0, gulps: 0, peak: 0, first: null };
  c.ml = c.shown = (o.level ?? 1) * FULL_ML;
  c.onSpill = (ml, ang) => { if (!live) return; out.ml += ml; out.gulps++; out.first ??= t; out.ang ??= ang; };
  if (F !== 1) { const step = c.step.bind(c), land = c.land.bind(c); c.step = (d, ax, ay, az, run) => step(d, ax * F, ay, az, run); c.land = (v, h) => land(v * F, h); }
  const settle = 1.4 + (o.phase || 0) / (r.cadence / 2); for (let k = 0; k < settle / dt; k++) r.step(dt);
  c.ml = (o.level ?? 1) * FULL_ML; live = true; r._meet = () => { r.rattle = o.rattle && t < o.secs ? o.rattle : 0; };
  const acts = (o.acts || []).slice(), end = o.secs + (o.tail ?? 2.5);
  for (; t < end; t += dt) { while (acts.length && t >= acts[0][0]) { const a = acts.shift()[1]; typeof a === 'function' ? a(r) : r.press(a); } if (o.wind) r.chaos.wind = o.wind(t); r.step(dt); out.peak = Math.max(out.peak, c.amp / c.limit); }
  out.left = c.ml; return out;
}
/** Mean, least and most over the phases of a beat. */
export function over(o, seeds = 1) {
  let sum = 0, lo = 1e9, hi = 0, gulps = 0, n = 0;
  for (let k = 0; k < seeds; k++) for (let p = 0; p < PHASES; p++) { const q = scene({ ...o, phase: p / PHASES, seed: (o.seed ?? 1) + k }); sum += q.ml; lo = Math.min(lo, q.ml); hi = Math.max(hi, q.ml); gulps += q.gulps; n++; }
  return { mean: sum / n, lo, hi, gulps: gulps / n };
}
const delays = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
/** The worst and best delay between moves. make(d) → acts */
export function timing(make, o = {}, list = delays(.2, .9, .05)) {
  let worst = null, best = null; const rows = [];
  for (const d of list) { const q = over({ secs: 3, ...o, acts: make(d) }); rows.push([d, q]); if (!worst || q.mean > worst.mean) worst = { ...q, d }; if (!best || q.mean < best.mean) best = { ...q, d }; }
  return { worst, best, rows };
}
export const same = d => [[0, 'right'], [d, 'right']], zig = d => [0, 1, 2, 3].map(i => [i * d, i % 2 ? 'left' : 'right']);
const JUMP = [[0, 'jump']], DROP = [[0, 'jump'], [.32, 'slide']], after = d => [[0, 'right'], [d, 'jump']];
const gustOf = p => t => p * Math.min(1, t / .25) * Math.max(0, Math.min(1, (1.8 - t) / .6));

if (process.argv[1]?.endsWith('coffee-test.mjs')) {
  const f = x => x.toFixed(1).padStart(5), row = (name, want, q, extra = '') => console.log(`${name.padEnd(40)} ${want.padEnd(9)} ${f(q.mean)}   ${f(q.lo)} … ${f(q.hi)}   ${q.gulps.toFixed(1).padStart(4)}  ${extra}`);
  const t0 = performance.now();
  if (process.argv[2] === 'timing') {
    for (const level of [1, .5, .25]) for (const [name, make, lane] of [['same way', same, -1], ['there and back', d => [[0, 'right'], [d, 'left']], 0], ['four zigzags', zig, 0], ['lane, then jump', after, 0]]) {
      console.log(`${String(level * 100).padStart(3)}% ${name.padEnd(16)}`, timing(make, { lane, level }, delays(.1, 1, .1)).rows.map(([d, q]) => `${d.toFixed(1)}s ${q.mean.toFixed(1)}`).join('   '));
    }
  } else {
    console.log('at a full mug'.padEnd(40), 'wanted    mean    least … most   gulps');
    row('running, 10 s', '0', over({ secs: 10 }), 'at 60 m'); row('running, 10 s', '0', over({ secs: 10, s: 1000 }), 'at 1000 m, footfalls on the resonance'); row('running, 10 s', '0', over({ secs: 10, s: 4000 }), 'at 4000 m');
    row('one lane change', '0–1', over({ secs: 2, acts: [[0, 'right']] })); row('one lane change', '0–1', over({ secs: 2, s: 1000, acts: [[0, 'right']] }), 'at 1000 m');
    const two = timing(same, { lane: -1 }), four = timing(zig);
    row('two the same way, worst timing', '4–9', two.worst, `${two.worst.d.toFixed(2)} s apart`); row('two the same way, best timing', '~0', two.best, `${two.best.d.toFixed(2)} s apart`);
    row('four zigzags, worst timing', '15–30', four.worst, `${four.worst.d.toFixed(2)} s apart`); row('four zigzags, best timing', '', four.best, `${four.best.d.toFixed(2)} s apart`);
    row('a jump', '<1.5', over({ secs: 2, acts: JUMP })); row('a jump right after a lane change', '2–6', over({ secs: 2, acts: after(.24) })); row('a hard drop', '4–8', over({ secs: 2, acts: DROP }));
    row('10 s of cobbles', '6–10', over({ secs: 10, rattle: 1, tail: 1 }, 3)); row('one patch of cobbles, 1.2 s', '', over({ secs: 1.2, rattle: 1 }, 3)); row('a strong gust', '0–2', over({ secs: 2, wind: gustOf(1) })); row('a slide', '0', over({ secs: 2, acts: [[0, 'slide']] }));

    console.log('\nhow much more it takes to spill the same     wanted 1.6 at half, 2.2 at a quarter');
    const need = (make, level, target) => { let lo = .6, hi = 6; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, q = make(m, level); q.mean < target ? lo = m : hi = m; } return (lo + hi) / 2; };
    for (const [name, make] of [['two the same way, worst timing', (F, level) => timing(same, { lane: -1, level, force: F }, [.6, .7, .8]).worst], ['four zigzags, worst timing', (F, level) => timing(zig, { level, force: F }, [.3, .35, .4]).worst], ['a hard drop', (F, level) => over({ secs: 2, acts: DROP, level, force: F })]]) {
      const ref = make(1, 1).mean; console.log(`${name.padEnd(40)} full: ${ref.toFixed(1)} ml    ${[.75, .5, .25, .1].map(l => `${l * 100}%: ×${need(make, l, ref).toFixed(2)}`).join('   ')}`);
    }

    console.log('\na crash worth 50 ml');
    for (const level of [1, .5, .25, .1]) { const q = over({ level, secs: 1.5, acts: [[0, r => { r.stun = .5; r.coffee.jolt(50, 1, 'hydrant'); }]] }); row(`  at ${level * 100}%`, '~50', q); }

    console.log('\nsame scene at other step sizes'); for (const dt of [1 / 240, 1 / 120, 1 / 60, 1 / 30]) console.log(`  1/${Math.round(1 / dt)}`.padEnd(12), over({ secs: 3, acts: zig(.35), dt }).mean.toFixed(2), 'ml'); {
      const r = new Run({ seed: 3 }); r.director = { step() {} }; const c = r.coffee; r.start(); const N = 1e6, t = performance.now(); for (let i = 0; i < N; i++) c.step(H, (i % 40) - 20, 0, 0, r); console.log(`\none step costs ${((performance.now() - t) / N * 1e6).toFixed(0)} ns`);
    }
  }
  console.log(`(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
}
