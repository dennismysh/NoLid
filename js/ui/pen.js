// The pen. Outlines that look drawn rather than computed: corners a touch out of true, sides a little bowed.
// Everything is seeded, so a shape is drawn the same way every time and never jitters.
import { Rng } from '../core/rng.js';

const NS = 'http://www.w3.org/2000/svg', n = x => +x.toFixed(1);
export const svg = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

/** A box w × h, as a steady hand draws it. */
export function boxPath(w, h, seed = 1, slack = 1.8, bow = 1.6) {
  const r = new Rng(seed), j = a => r.range(-a, a), c = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [x + j(slack), y + j(slack)]);
  let d = `M${n(c[0][0])} ${n(c[0][1])}`;
  for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], up = i % 2 ? 0 : j(bow), side = i % 2 ? j(bow) : 0; d += `Q${n((a[0] + b[0]) / 2 + side)} ${n((a[1] + b[1]) / 2 + up)} ${n(b[0])} ${n(b[1])}`; }
  return d + 'Z';
}

/** One quick stroke from left to right, w long: it dips, rises and leaves the paper with a flick. */
export function strokePath(w, seed = 1) { const r = new Rng(seed), j = a => r.range(-a, a); return `M0 ${n(5 + j(1))}C${n(w * .28)} ${n(2 + j(1))} ${n(w * .6)} ${n(3 + j(1))} ${n(w * .86)} ${n(4 + j(.6))}S${n(w)} 1 ${n(w + 3)} 0`; }

/** The outline of a strip of till paper: torn along the top by the last customer, running down past the bottom. */
export function slipPath(w, h, seed = 1, tooth = 5) {
  const r = new Rng(seed), steps = Math.round(w / 6.5), arch = x => -7 * Math.sin(Math.PI * x / w) + 6 * (x / w - .5); let d = '';
  for (let i = 0; i <= steps; i++) { const x = w * i / steps, y = arch(x) + (i % 2 ? tooth : 0) + r.range(-.9, .9); d += `${i ? 'L' : 'M'}${n(x)} ${n(y)}`; }
  return { edge: d, sheet: `${d}C${n(w + 2)} ${n(h * .3)} ${n(w - 2)} ${n(h * .7)} ${n(w + .5)} ${h}L-.5 ${h}C2 ${n(h * .7)} -2.5 ${n(h * .3)} 0 0Z` };
}

const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(list => { for (const e of list) e.target._pen?.(); });

/** Give an element a pen-drawn box: colour plate first, line on top. It redraws itself only when its size changes. */
export function drawBox(el, { seed = 1, slack, bow } = {}) {
  const s = svg('svg', { class: 'pen', 'aria-hidden': 'true', focusable: 'false' }), fill = svg('path', { class: 'pen-fill' }), line = svg('path', { class: 'pen-line' }); let last = '';
  s.append(fill, line); el.prepend(s);
  el._pen = () => { const w = el.offsetWidth, h = el.offsetHeight, key = w + 'x' + h; if (!w || key === last) return; last = key; const d = boxPath(w, h, seed, slack, bow); fill.setAttribute('d', d); line.setAttribute('d', d); };
  el._pen(); if (watch) watch.observe(el); else addEventListener('resize', el._pen);
  return el;
}
