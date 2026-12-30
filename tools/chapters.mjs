// The thousand chapters, examined.
//
//   node tools/chapters.mjs              is the book in order, and can anybody find a period in it?  (seconds)
//   node tools/chapters.mjs perfect      the proof, played: every chapter from door to customer without touching anything
//   node tools/chapters.mjs same         two very different players get the same street
//   node tools/chapters.mjs average 3    how often a player of that skill (tools/bots.mjs) delivers, stage by stage, 3 tries each
//   options: --step 7 (only every 7th chapter)
//
// The runs are shared out over all processor cores.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { chapter, debuts, COUNT, STAGES, TWISTS } from '../js/chapters/book.js';
import { signs } from '../js/chapters/signs.js';
import { KINDS } from '../js/sim/kinds.js';
import { LANES, BEATS } from '../js/sim/laws.js';
import { Run } from '../js/sim/run.js';
import { Bot, SKILLS } from './bots.mjs';

const HOURS = 'dawn early day noon late gold sunset dusk after night rain storm lemon mint paper iris ember'.split(' ');   // js/gfx/palette.js needs a browser

function play(n, skill, seed) {
  const run = new Run({ chapter: chapter(n) }), bot = new Bot(run, SKILLS[skill], seed), street = new Map(); run.start(); let hits = 0, first = null;
  while (!run.over && run.t < 240) { bot.step(1 / 120); run.step(1 / 120); for (const e of run.encounters) street.set(e.id, e); for (const e of run.events) if (e.type === 'hit') { hits++; first ??= `${e.kind} (${e.e.m}) at ${(run.s - run.from).toFixed(0)} m`; } run.events.length = 0; }
  const cast = new Set([...run.chapter.cast, ...(run.chapter.guests || [])]), all = [...street.values()];
  return { n, won: run.won, ml: run.coffee.ml, far: run.far, t: run.t, hits, first, share: all.filter(e => cast.has(e.kind)).length / all.length, all: run.chapter.cast.every(k => all.some(e => e.kind === k)), street: all.map(e => [e.kind, e.at.toFixed(2), e.lane, e.m].join()) };
}

if (!isMainThread) { const { list, skill, tries, same } = workerData; for (const n of list) for (let i = 1; i <= tries; i++) { const r = play(n, skill, n * 31 + i); if (same) { const q = play(n, 'novice', n), k = Math.min(r.street.length, q.street.length); r.same = k > 3 && r.street.slice(0, k).join() === q.street.slice(0, k).join(); } delete r.street; parentPort.postMessage(r); } }
else {
  const A = process.argv.slice(2), step = A.includes('--step') ? +A[A.indexOf('--step') + 1] : 1, mode = A[0] && !A[0].startsWith('--') ? A[0] : 'book';
  if (mode === 'book') process.exitCode = book() ? 0 : 1;
  else {
    const same = mode === 'same', skill = same ? 'perfect' : mode, tries = +A[1] || 1, list = []; for (let n = 1; n <= COUNT; n += step) list.push(n);
    const cores = Math.max(1, os.cpus().length), out = []; await Promise.all(Array.from({ length: cores }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { list: list.filter((_, j) => j % cores === i), skill, tries, same } }); w.on('message', r => out.push(r)); w.on('error', no); w.on('exit', ok); })));
    const mean = (a, f) => a.reduce((s, x) => s + f(x), 0) / Math.max(1, a.length), pc = x => (100 * x).toFixed(0).padStart(4) + '%';
    for (const S of STAGES) { const a = out.filter(r => r.n >= S.from && r.n <= S.to), w = a.filter(r => r.won); if (a.length) console.log(`stage ${String(S.n).padStart(2)}  delivered ${pc(w.length / a.length)}   left ${mean(w, r => r.ml).toFixed(0).padStart(3)} ml   crashes ${mean(a, r => r.hits).toFixed(2)}   ${mean(w, r => r.t).toFixed(0)} s   own cast ${pc(mean(a, r => r.share))} of what is in the way, all of it seen in ${pc(mean(a, r => r.all))}`); }
    if (skill === 'perfect') { const bad = out.filter(r => r.hits || !r.won); console.log(`${out.length - bad.length} of ${out.length} chapters delivered without touching anything`); for (const r of bad.slice(0, 12)) console.log(`  ${r.n}: ${r.first || 'ran dry'}`); if (bad.length) process.exitCode = 1; }
    if (same) { const bad = out.filter(r => !r.same); console.log(`${out.length - bad.length} of ${out.length} chapters are the same street for a perfect player and a novice`, bad.slice(0, 9).map(r => r.n).join(' ')); if (bad.length) process.exitCode = 1; }
  }
}

function book() {
  let fine = true; const say = (ok, text) => { console.log((ok ? 'ok    ' : 'WRONG ') + text); fine &&= ok; }, C = Array.from({ length: COUNT }, (_, i) => chapter(i + 1)), list = a => a.slice(0, 6).join(', ');
  say(COUNT === 1000 && STAGES.length === 10, `${COUNT} chapters in ${STAGES.length} stages`);
  for (const key of ['title', 'line']) { const seen = new Set(), twice = C.filter(c => { const k = c[key].toLowerCase(); return !k || seen.size === seen.add(k).size; }); say(!twice.length, `every ${key} is its own ${list(twice.map(c => c[key]))}`); }
  const odd = C.filter(c => !c.cast.length || c.cast.some(k => !KINDS[k]) || !HOURS.includes(c.hour) || (c.twist && !TWISTS[c.twist]) || !LANES[c.lane] || !LANES[c.lane2] || !BEATS[c.beat] || !BEATS[c.beat2]); say(!odd.length, `every cast, hour, twist and rule exists ${list(odd.map(c => c.n))}`);
  const met = new Set(C.flatMap(c => debuts(c.n))); say(met.size === Object.keys(KINDS).length, `all ${met.size} kinds of obstacle star in some chapter`);
  const themes = new Set(C.map(c => [...c.cast].sort() + c.hour + c.twist)); console.log(`      ${themes.size} different combinations of cast, hour and twist`);
  const whole = new Set(C.map(c => [...c.cast].sort() + c.hour + c.twist + c.lane + c.beat + c.lane2 + c.beat2)); say(whole.size === COUNT, `with its rules, no chapter is like another`);
  const names = C.map(c => { const s = signs(c); return Array.from({ length: 6 }, (_, i) => s(i)).join(); }); say(names.every(s => !/undefined|NaN|Infinity/.test(s)), `the signs can be read`);
  // difficulty: up from stage to stage and over any fifty chapters, but not one by one
  const h = C.map(c => c.heat), avg = (a, i, n) => a.slice(i, i + n).reduce((s, x) => s + x, 0) / n, stages = STAGES.map(s => avg(h, s.from - 1, 100)); say(stages.every((x, i) => !i || x > stages[i - 1]), `the dial, stage by stage: ${stages.map(x => x.toFixed(2)).join(' ')}`);
  let back = 0; for (let i = 0; i + 40 <= 1000; i++) if (avg(h, i + 20, 20) <= avg(h, i, 20)) back++; say(back === 0, `any twenty chapters are harder than the twenty before (${back} exceptions)`);
  const down = h.filter((x, i) => i && x < h[i - 1]).length; say(down > 300 && down < 500, `yet ${down} chapters are a little easier than the one just before`);
  const jump = Math.max(...h.map((x, i) => i ? Math.abs(x - h[i - 1]) : 0)); say(jump < .04, `the largest step from one to the next is ${jump.toFixed(3)}`);
  // periods: how often is a chapter like the one k further on, compared with what the frequencies in the two stages predict?
  const keys = { hour: c => c.hour, 'first of the cast': c => c.cast[0], twist: c => c.twist, 'lane rule': c => c.lane, 'pause rule': c => c.beat, 'second lane rule': c => c.lane2, 'whether it changes': c => c.breaks, 'when it changes': c => Math.floor((c.turnAt - c.from) / c.long * 10), length: c => Math.floor(Math.log(c.long / (280 + 660 * ((c.n - 1) / 999) ** .85)) * 8), 'number of words': c => c.title.split(' ').length };
  for (const name in keys) {
    const v = C.map(keys[name]), share = STAGES.map(s => { const m = {}; for (const x of v.slice(s.from - 1, s.to)) m[x] = (m[x] || 0) + .01; return m; }); let top = 0, at = 0;
    for (let k = 2; k <= 500; k++) { let hit = 0, mu = 0, va = 0; for (let i = 0; i + k < COUNT; i++) { const p = Object.entries(share[Math.floor(i / 100)]).reduce((s, [x, q]) => s + q * (share[Math.floor((i + k) / 100)][x] || 0), 0); hit += v[i] === v[i + k]; mu += p; va += p * (1 - p); } const z = (hit - mu) / Math.sqrt(va || 1); if (z > top) { top = z; at = k; } }
    say(top < 4.2, `${name}: no period (strongest hint ${top.toFixed(1)} sigma, every ${at}; ${top < 3.6 ? 'chance' : 'nearly'})`);
  }
  // and can the next one be guessed from the last? (which rule follows which)
  for (const key of ['lane', 'beat', 'hour']) { const next = {}; let right = 0, base = {}; for (let i = 1; i < COUNT; i++) { const a = next[C[i - 1][key]] ??= {}, g = Object.entries(a).sort((x, y) => y[1] - x[1])[0]; if (g && g[0] === C[i][key]) right++; a[C[i][key]] = (a[C[i][key]] || 0) + 1; base[C[i][key]] = (base[C[i][key]] || 0) + 1; } const luck = Math.max(...Object.values(base)) / 999; say(right / 999 < luck * 1.6 + .04, `guessing the next ${key} from the last works ${(right / 9.99).toFixed(0)}% of the time (always saying the commonest: ${(luck * 100).toFixed(0)}%)`); }
  return fine;
}
