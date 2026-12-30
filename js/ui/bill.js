// The arithmetic behind the receipt. Pure: takes a finished run, returns rows of whole millilitres that really do add up.
import { KINDS } from '../sim/kinds.js';
import { nameOf, count, clock } from './words.js';

const SOFT = Object.values(KINDS).filter(k => k.soft && !k.surface).map(k => k.id);

/** Splashes are one cause in the simulation; on the bill they are whatever was actually stepped in. */
function splash(hits) {
  const seen = SOFT.filter(id => hits[id]), n = seen.reduce((s, id) => s + hits[id], 0), wet = seen.some(id => id.startsWith('puddle')), birds = hits.pigeons;
  return { n, id: wet ? 'puddle' : birds ? 'pigeons' : 'splash', name: wet && birds ? 'Puddles, pigeons' : seen.length ? (n > 1 && wet ? 'Puddles' : nameOf(seen[0])) : nameOf('splash') };
}

/** Round every amount to whole millilitres so that they sum exactly to `total` (largest remainder first). */
function settle(rows, total) {
  for (const r of rows) r.n1 = Math.floor(r.ml); let spare = total - rows.reduce((s, r) => s + r.n1, 0);
  for (const r of [...rows].sort((a, b) => (b.ml - b.n1) - (a.ml - a.n1))) { if (spare <= 0) break; r.n1++; spare--; }
  for (const r of rows) { r.ml = r.n1; delete r.n1; }
  return rows.filter(r => r.ml > 0);
}

/** run: a finished Run. room: how many lines there is space for. secs: how long it lasted. */
export function makeBill(run, room = 7, secs = run.t) {
  const { byCause, hits } = run.stats, left = run.won ? Math.round(run.coffee.ml) : 0, total = Math.round(Object.values(byCause).reduce((s, x) => s + x, 0));
  const all = settle(Object.entries(byCause).map(([id, ml]) => id === 'splash' ? { ...splash(hits), ml } : { id, ml, n: hits[id] || 0, name: nameOf(id) }), total).sort((a, b) => b.ml - a.ml);
  // sloshing comes last, like a service charge; whatever there is no room for is folded into one line
  const slosh = all.filter(r => r.id === 'slosh'), rest = all.filter(r => r.id !== 'slosh'), seats = room - slosh.length;
  const rows = rest.length <= seats ? rest : [...rest.slice(0, seats - 1), rest.slice(seats - 1).reduce((o, r) => ({ ...o, n: o.n + (r.n || 1), ml: o.ml + r.ml }), { id: 'other', n: 0, ml: 0, name: 'Other mishaps' })];
  return { m: Math.floor(run.far), seed: run.seed, daily: run.daily, total, left, chapter: run.chapter, won: run.won, poured: Math.min(run.pour, total + left), topped: Math.max(0, total + left - run.pour), rows: [...rows, ...slosh], top: all[0] || null, near: run.stats.near, beans: run.stats.beans, crashes: rest.length, secs, time: clock(secs) };
}

/** "2 × Taxi", or just "Sloshing" for things that cannot be counted. */
export const label = r => r.n ? `${r.n} × ${r.name}` : r.name;

/** What "Copy result" puts on the clipboard. */
export function resultText(b, name) {
  if (b.chapter) return [`No Lid, chapter ${b.chapter.n}: ${b.chapter.title}`, b.won ? `Delivered with ${b.left} ml left` : `${count(b.m)} m of ${count(b.chapter.long)} before the last drop`, name ? `Run by ${name}` : ''].filter(Boolean).join('\n');
  return [`No Lid${b.daily ? ', today’s route' : ''}: ${count(b.m)} m before the last drop`, name ? `Run by ${name}` : '', b.top ? `Biggest spill: ${label(b.top)}, ${b.top.ml} ml` : '', `Order ${b.seed}`].filter(Boolean).join('\n');
}

// Code 128, the real thing: scan the receipt and you get the order number.
const BARS = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
/** Bars for a short text: { path, width } in modules, for an SVG one unit high. */
export function barcode(text) {
  const codes = [104, ...[...text].map(c => c.charCodeAt(0) - 32)], check = codes.reduce((s, c, i) => s + c * Math.max(1, i), 0) % 103; let x = 0, path = '';
  for (const c of [...codes, check, 106]) [...BARS[c]].forEach((w, i) => { if (i % 2 === 0) path += `M${x} 0h${w}v1h-${w}z`; x += +w; });
  return { path, width: x };
}
