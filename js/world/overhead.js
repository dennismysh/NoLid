// Everything strung, hung or built over the street. Drawn across the whole width at once: x = 0 is the middle of the
// road, y = 0 the ground. Nothing hangs below 3.8 m between the kerbs; lower than that is the director's business.
import { SLOT } from '../gfx/kit.js';
import { Rng } from '../core/rng.js';
import { PROPS, IS, C, heap } from './props.js';

const H = Math.PI / 2;
/** A hanging line: points from a to b with a sag, and the height at any t in 0..1. */
const sagging = (a, b, sag) => t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
const wire = (k, f, n = 10, colour = '#4a4460', cast = false) => k.shadow(cast).flex(1, IS.WIRE).paint(colour).tube(Array.from({ length: n + 1 }, (_, i) => f(i / n)), .010, { sharp: true, sides: 3 }).flex(0, 0).shadow(true);
const tri = (k, p, n, both = true) => { k.add(p.map(q => ({ p: q, n })), [0, 1, 2]); if (both) k.add(p.map(q => ({ p: q, n: n.map(x => -x) })), [0, 2, 1]); };
const PARTY = ['#ff6b5e', '#ffc94d', '#4fc3b0', '#5a8fe0', '#e879b0', '#fff3dc'];

const LAMP_Y = 4.62, IN = 3.30, WALL = 6.45;      // where a string can be tied: the necks of the lamps, or the house fronts

function fairy(k, v) {                             // bulbs from lamp to lamp, straight or on the diagonal (v & 1)
  const d = v & 1 ? 6.5 : 0, f = sagging([-IN, LAMP_Y + .15, d], [IN, LAMP_Y + .15, -d], .46); wire(k, f, 12);
  for (let i = 0; i < 13; i++) { const p = f((i + .5) / 13); k.shadow(false).flex(i / 255, IS.BULB).paint(i % 4 === 1 ? '#ffc27a' : C.warm, { emis: 1 }).ball([.062, .085, .062], { at: [p[0], p[1] - .10, p[2]], seg: 6, rings: 4 }); } k.flex(0, 0).shadow(true);
}
function lanterns(k, v) {
  const f = sagging([-WALL, 6.1 + (v % 2) * .3, 0], [WALL, 6.1 - (v % 2) * .3, 0], .75); wire(k, f, 12); const cols = [['#f0644c', '#f6b043', '#f0644c', '#fff0d2', '#f0644c'], ['#4fb5a6', '#fff0d2', '#f6b043', '#4fb5a6', '#ee8fa8']][v % 2];
  for (let i = 0; i < 5; i++) { const p = f((i + 1) / 6), r = i % 2 ? .25 : .32; k.flex(.6, IS.HANG).paint(cols[i], { emis: .95 }).lathe([[r * .45, -r * .95], [r * .88, -r * .55], [r, 0], [r * .88, r * .55], [r * .45, r * .95]], { at: [p[0], p[1] - r - .14, p[2]], seg: 10 }).paint(C.dark).cyl(r * .46, r * .46, .05, { at: [p[0], p[1] - .14, p[2]], seg: 8 }).cyl(r * .46, r * .40, .05, { at: [p[0], p[1] - 2 * r - .13, p[2]], seg: 8 }).paint(C.gold).box([.03, .2, .03], { at: [p[0], p[1] - 2 * r - .26, p[2]], one: true }); } k.flex(0, 0);
}
function bunting(k, v) {
  const hi = 5.7 + (v % 3) * .35, f = sagging([-WALL, hi + (v % 2 ? .5 : 0), 0], [WALL, hi + (v % 2 ? 0 : .5), 0], .85); wire(k, f, 14); const n = 19;
  for (let i = 0; i < n; i++) { const a = f((i + .12) / n), b = f((i + .88) / n), m = f((i + .5) / n); k.flex((x, y) => y < m[1] - .2 ? .55 : .03, IS.CLOTH).paint(PARTY[(i * 2 + v) % 6]); tri(k, [a, [m[0], m[1] - .52, m[2]], b], [0, 0, 1]); } k.flex(0, 0);
}
function wires(k, v) {                             // five strands: birds sit on them like notes on a stave
  const s = v % 2 ? 1 : -1; for (let i = 0; i < 5; i++) wire(k, sagging([-WALL, 6.2 + i * .24 + s * .35, 0], [WALL, 6.2 + i * .24 - s * .35, .4], .55), 10, '#4a4460', i % 2 === 0);
  k.mirror(sd => k.paint(C.dark).box([.10, 1.3, .10], { at: [WALL, 6.68 + sd * -s * .35, .2 - .2 * sd], one: true }));
}
/** Where bird j sits on that stave: strand 0..4, t across the street. */
export const perch = (v, strand, t) => { const s = v % 2 ? 1 : -1; return sagging([-WALL, 6.2 + strand * .24 + s * .35, 0], [WALL, 6.2 + strand * .24 - s * .35, .4], .55)(t); };
const bird = k => { k.flex(0, IS.BIRD).paint('#574f72').ball([.095, .115, .10], { at: [0, .11, 0], seg: 8, rings: 5 }).ball(.062, { at: [0, .245, .02], seg: 7, rings: 4 }).box([.07, .18, .025], { at: [0, .01, -.07], rot: [.4, 0, 0], one: true }).paint(C.gold).box([.02, .02, .05], { at: [0, .24, .09], one: true }); k.flex(1, IS.BIRD).paint('#6d6489').mirror(() => k.box([.03, .15, .10], { at: [.09, .12, -.01], one: true })); k.flex(0, 0); };

function laundry(k, v) {                           // high up between two windows
  const R = new Rng(500 + v), y = 6.9, f = sagging([-WALL, y + .3, 0], [WALL, y - .2, 0], .55); wire(k, f, 12); const cols = [C.cream, C.sky, C.pink, '#f6d58a', '#b8d8c8', C.coral]; let x = -4.9, i = v;
  while (x < 4.8) {
    const kind = (i * 3 + v) % 5, t = (x + WALL) / (2 * WALL), p = f(t), c = cols[(i * 5 + v) % 6]; k.flex((_, yy) => Math.min(1, Math.max(0, p[1] - yy) * .5), IS.CLOTH).paint(c);
    const at = { at: [p[0], p[1] - .02, 0] }; let w = .8;
    if (kind === 0) { k.slab([[-.62, -.95], [.62, -.95], [.62, 0], [-.62, 0]], .015, at); w = 1.5; }                                                                    // a sheet
    else if (kind === 1) { k.slab([[-.22, -.78], [.22, -.78], [.24, -.30], [.42, -.40], [.50, -.18], [.20, 0], [.08, -.06], [-.08, -.06], [-.20, 0], [-.50, -.18], [-.42, -.40], [-.24, -.30]], .015, at); w = 1.15; }   // a shirt
    else if (kind === 2) { k.slab([[-.20, -.95], [-.04, -.95], [0, -.35], [.04, -.95], [.20, -.95], [.19, 0], [-.19, 0]], .015, at); w = .62; }                            // trousers
    else if (kind === 3) { for (const dx of [-.16, .10]) k.slab([[-.07, -.34], [.14, -.34], [.16, -.26], [.05, -.22], [.05, 0], [-.07, 0]], .015, { at: [p[0] + dx, p[1] - .02, 0] }); w = .6; }  // a pair of socks
    else { k.slab([[-.30, -.62], [.30, -.62], [.13, 0], [-.13, 0]], .015, at); w = .8; }                                                                                  // a skirt
    x += w + R.range(.05, .35); i++;
  } k.flex(0, 0);
}
function umbrellas(k, v) {                         // a ceiling of open umbrellas
  const cs = ['#e8604c', '#f2c14e', '#2f8f86', '#8ec3d8', '#d8577d', '#fff3dc', '#a58be8']; wire(k, sagging([-WALL, 6.3, 0], [WALL, 6.3, 0], .28), 8);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 1.72 + (v % 2 ? .43 : -.43), y = 5.72 + ((i * 2 + v) % 3) * .10, c = cs[(i * 3 + v * 2) % 7], at = { at: [x, y, 0], seg: 8 }, P = [[.80, -.10], [.62, .12], [.30, .28], [.02, .33]]; k.flex(.5, IS.HANG).paint(c).lathe(P, at); const V = P.map(p => p.slice()).reverse(); k.shadow(false).lathe(V, at).paint(C.dark).cyl(.012, .012, .80, { at: [x, y - .08, 0], seg: 4 }).tube([[x, y - .48, 0], [x, y - .56, 0], [x + .06, y - .60, 0], [x + .11, y - .55, 0]], .018, { seg: 5, sides: 4 }).shadow(true); } k.flex(0, 0);
}
function footbridge(k, v) {                        // an iron arch between two houses, with window boxes
  const n = 10, rise = x => 4.55 + .55 * (1 - (x / WALL) ** 2), pts = Array.from({ length: n + 1 }, (_, i) => -WALL + i / n * 2 * WALL), col = [C.deep, '#a9574c'][v % 2];
  for (let i = 0; i < n; i++) { const x0 = pts[i], x1 = pts[i + 1], xm = (x0 + x1) / 2, a = Math.atan2(rise(x1) - rise(x0), x1 - x0), L = Math.hypot(x1 - x0, rise(x1) - rise(x0)) + .02; k.paint(col).box([L, .24, 1.9], { at: [xm, (rise(x0) + rise(x1)) / 2, 0], rot: [0, 0, a], one: true }); for (const z of [-.92, .92]) { k.box([L, .07, .07], { at: [xm, (rise(x0) + rise(x1)) / 2 + 1.16, z], rot: [0, 0, a], one: true }); k.shadow(z > 0).box([.05, 1.16, .05], { at: [x0, rise(x0) + .58, z], one: true }).box([L * 1.28, .035, .03], { at: [xm, (rise(x0) + rise(x1)) / 2 + .62, z], rot: [0, 0, a + .70], one: true }).box([L * 1.28, .035, .03], { at: [xm, (rise(x0) + rise(x1)) / 2 + .62, z], rot: [0, 0, a - .70], one: true }).shadow(true); } }
  for (const x of [-3.6, 0, 3.6]) { k.paint(C.wood).box([1.3, .20, .24], { at: [x, rise(x) + .98, 1.10], one: true }); k.leaves(true).paint('#fff', { slot: SLOT.LEAF }).flex(.3, 30); heap(k, [[x - .42, rise(x) + 1.14, 1.12, .22], [x, rise(x) + 1.18, 1.12, .24], [x + .42, rise(x) + 1.14, 1.12, .22], [x + .2, rise(x) + .92, 1.24, .17], [x - .3, rise(x) + .90, 1.24, .15]], { seg: 14, rings: 7 }); k.leaves(false).flex(0, 0); [[-.5, 1.30], [-.15, 1.38], [.22, 1.36], [.52, 1.26], [.05, 1.12]].forEach(([dx, dy], i) => k.shadow(false).paint([C.coral, C.pink, C.cream, C.gold][(i + v) % 4]).ball(.07, { at: [x + dx, rise(x) + dy, 1.28], seg: 6, rings: 4 }).shadow(true)); }
}
const REACH = 46;
function viaduct(k) {                              // the elevated railway, running along a cross street
  const y = 5.6; k.paint('#5b7286'); for (const z of [-1.75, 1.75]) {
    for (let x = -REACH; x < REACH; x += 11.5) k.box([11.5, .16, .30], { at: [x + 5.75, y + 1.05, z], one: true }).box([11.5, .16, .30], { at: [x + 5.75, y - .08, z], one: true });
    for (let x = -13.8; x < 13.7; x += 2.3) { k.box([.13, 1.05, .16], { at: [x, y + .48, z], one: true }); if (Math.abs(x + 1.15) < 13) k.box([2.5, .10, .10], { at: [x + 1.15, y + .48, z], rot: [0, 0, (Math.round((x + 13.8) / 2.3) % 2 ? 1 : -1) * .43], one: true }); }
  }
  k.paint('#4f6377').box([REACH * 2, .14, 3.4], { at: [0, y + .02, 0], one: true }); k.mirror(() => { for (const z of [-1.75, 1.75]) k.paint('#5b7286').box([.34, y - .15, .34], { at: [3.52, (y - .15) / 2, z], one: true }).box([.55, .30, .55], { at: [3.52, .15, z], one: true }).box([.60, .22, .50], { at: [3.52, y - .26, z], one: true }).box([.34, y - .15, .34], { at: [16, (y - .15) / 2, z], one: true }).tube([[3.45, y - 1.3, z], [2.9, y - .55, z], [2.0, y - .16, z]], .06, { seg: 5, sides: 5 }); k.box([.18, .24, 3.3], { at: [3.52, y - .30, 0], one: true }); });
}
function train(k) {                                // four coaches, their windows lit
  for (let c = 0; c < 4; c++) { const x = (c - 1.5) * 11.3; k.flex(0, IS.TRAIN).paint(C.cream).box([10.9, 1.05, 2.3], { at: [x, 8.02, 0], skip: 'ny' }).paint('#c9503f').box([10.9, .95, 2.3], { at: [x, 7.02, 0], skip: 'py' }).paint('#8b93a8').box([10.7, .22, 2.0], { at: [x, 8.65, 0], taper: [.985, .8] }).paint(C.dark).box([9.6, .30, 1.9], { at: [x, 6.42, 0], one: true }); for (let i = 0; i < 7; i++) if (i !== 1 && i !== 5) for (const z of [-1.16, 1.16]) k.shadow(false).paint('#ffe7a6', { emis: 1.25 }).box([1.02, .66, .02], { at: [x + (i - 3) * 1.45, 7.98, z], one: true }).shadow(true); for (const i of [1, 5]) k.paint('#e6d8c4').box([.86, 1.72, .03], { at: [x + (i - 3) * 1.45, 7.60, 1.155], one: true }); }
  k.flex(0, 0);
}
/** One 13 m bay of trolley wire along the street, with the span wire that carries it. z runs 0 … −13. */
function trolley(k) { for (const x of [-1.55, -.95, .95, 1.55]) wire(k, t => [x, 5.25, -13 * t], 5); wire(k, sagging([-IN, 5.05, 0], [IN, 5.05, 0], -.22), 6); }

function signals(k) {                              // two traffic lights on a wire over the crossing, poles at the corners
  k.mirror(() => k.paint(C.iron).lathe([[.14, 0], [.14, .30], [.085, .38], [.07, 2.0], [.062, 4.0], [.05, 5.75]], { at: [3.45, 0, 0], seg: 8 }).ball(.09, { at: [3.45, 5.8, 0], seg: 7, rings: 4 }));
  const f = sagging([-3.45, 5.66, 0], [3.45, 5.66, 0], .16); wire(k, f, 8, '#4a4460', true); for (const x of [-1.25, 1.25]) k.paint(C.dark).box([.05, .20, .05], { at: [x, 5.46, 0], one: true });
}

Object.assign(PROPS, { fairy, lanterns, bunting, wires, bird, laundry, umbrellas, footbridge, viaduct, train, trolley, signals });
