// Runs a real Run with a pilot who never spills, lets the band play along, and prints what they played as a chart.
//   node dev/audio-score.mjs seed=5 secs=60 s=0 [order=1] [x=.6] [waltz=20-40] [json=/tmp/score.json] [quiet=1]
import fs from 'node:fs';
import { Run } from '../js/sim/run.js'; import { speedAt } from '../js/sim/pace.js';
import { Band } from '../js/audio/band.js'; import { FootClock } from '../js/audio/clock.js'; import { noteName, NAMES } from '../js/audio/theory.js';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split('='))), seed = +(o.seed || 5), secs = +(o.secs || 60), s0 = +(o.s || 0);
const run = new Run({ seed }), heard = [], stage = { note: (who, what, t, len, v, how, cents) => heard.push({ who, what, t, len, v, how, cents }) };
const band = new Band(stage), clock = new FootClock(); for (const _ of band.learn(seed)); band.log = [];
if (s0) { run.s = s0; run.vBase = speedAt(s0); run.director.next = s0 + 60; }
const [w0, w1] = (o.waltz || '1e9-1e9').split('-').map(Number), falls = []; let half = -1, worst = 0, spent = 0, frames = 0;
run.start(); band.start('run', 0);
for (let t = 0; t < secs; t += 1 / 60) {
  for (let k = 0; k < 2; k++) { const b0 = run.beat * 2; run.step(1 / 120); run.coffee.ml = 350; run.stun = 0; const b1 = run.beat * 2, f = Math.floor(b1); if (f !== half) { half = f; falls.push([f, t + (k + (f - b0) / Math.max(1e-6, b1 - b0)) / 120]); } }
  if (o.order != null) { const u = 1 - +o.order; run.chaos.order = +o.order; for (let i = 0; i < 48; i++) run.chaos.phases[i] = run.beat * 6.283 + u * 3 * Math.sin(t * (.05 + (i * .618 % 1) * .3) + i * 2.4); }
  if (o.x != null) run.chaos.x = +o.x; run.chaos.waltz = t >= w0 && t < w1; run.drain();
  const a = performance.now(); clock.follow(run, t + 1 / 60); band.update(clock, run, t + 1 / 60 + .12); const d = performance.now() - a; spent += d; frames++; if (frames > 60) worst = Math.max(worst, d);
}
const L = band.log, bars = L.filter(e => e.bar), notes = L.filter(e => !e.bar);
if (!o.quiet) for (let i = 0; i < bars.length; i++) {
  const b = bars[i]; if (b.idx === 0) console.log(`\n── ${b.part} ${b.role}${b.who ? ' (' + b.who + ')' : ''}, ${b.feel}, key ${NAMES[b.key]}, ${b.s.toFixed(0)} m, loose ${b.loose.toFixed(2)} ${'─'.repeat(30)}`);
  const here = notes.filter(n => n.q >= b.q - .3 && n.q < b.q + b.meter - .3), at = n => (n.q - b.q).toFixed(2).replace(/\.00$/, ''), txt = who => here.filter(n => n.who === who).map(n => `${at(n)}:${typeof n.what === 'number' ? noteName(n.what) : n.what}${n.how ? '~' : ''}`).join(' ');
  const keys = {}; for (const n of here.filter(n => n.who === 'keys')) { const k = Object.keys(keys).find(k => Math.abs(k - (n.q - b.q)) < .24) ?? (n.q - b.q); (keys[k] ||= []).push(noteName(n.what)); }
  console.log(`${String(b.idx + 1).padStart(2)} ${b.chords.map(c => (c[0] > 0 ? '@' + c[0] + ' ' : c[0] < 0 ? '·' : '') + c[1]).join('  ').padEnd(24)} busy ${b.busy.toFixed(2)}${b.rest ? ' BREAK' : ''}\n     bass ${txt('bass')}\n     keys ${Object.entries(keys).map(([k, v]) => (+k).toFixed(2) + ':' + v.join('/')).join('  ')}\n     lead ${[txt('vibes') && 'V ' + txt('vibes'), txt('horn') && 'H ' + txt('horn')].filter(Boolean).join(' | ')}${o.drums ? '\n     drum ' + txt('drums') : ''}`);
}
const err = notes.filter(n => n.who === 'bass' && Math.abs(n.q - Math.round(n.q)) < .001).map(n => { const f = falls.find(f => f[0] === Math.round(n.q)); return f ? (n.t - f[1]) * 1000 : null; }).filter(x => x != null).slice(4), rms = Math.sqrt(err.reduce((a, e) => a + e * e, 0) / err.length);
console.log(`\n${secs} s, ${run.s.toFixed(0)} m, ${notes.length} notes (${(notes.length / secs).toFixed(1)}/s); bass against footfalls: rms ${rms.toFixed(1)} ms, worst ${Math.max(...err.map(Math.abs)).toFixed(1)} ms; ${(spent / frames * 1000).toFixed(0)} µs a frame, worst ${worst.toFixed(1)} ms`);
if (o.json) fs.writeFileSync(o.json, JSON.stringify({ log: L, falls, seed }));
