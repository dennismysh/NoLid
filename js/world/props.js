// The catalogue: everything that stands on a sidewalk or hangs over the street, one small function each.
// Metres; the thing stands on y = 0, its front looks along +z. Street hardware is drawn plain (never FLAG.BOLD):
// heavy outlines are kept for what the runner can hit.
import { SLOT } from '../gfx/kit.js';
import { Model, Stamp } from './strip.js';
import { Rng } from '../core/rng.js';

// What a part is made of. Written into the limb code; the shader in dressing.js moves and paints accordingly.
export const IS = {
  LEAF: 1, CLOTH: 2, HANG: 3, WIRE: 4, LAMP: 5, BULB: 6, RED: 7, AMBER: 8, GREEN: 9, BIRD: 10, BALLOON: 11, RIDE: 12, TRAIN: 13, WARN: 14, STRIPE: 15, POSTER: 16, WINDOWS: 17, SLATS: 18, SPIN: 19,
  FLAT: 20, GRATE: 21, PIT: 22, CELLAR: 23, MANHOLE: 24, HOPSCOTCH: 25,       // painted on the ground: these get wet
};
export const C = {
  iron: '#434d63', steel: '#8d9ab0', wood: '#c98f62', bark: '#93705f', cream: '#fff3dc', coral: '#e8604c', gold: '#f2ae3c', teal: '#2f8f86', deep: '#2f6370', plum: '#6d4a7c',
  stone: '#ddd0cd', dark: '#3b3450', glass: '#a9cbd6', pink: '#ee9fb0', sky: '#8ec3d8', leaf: '#7fae72', warm: '#ffe2a0', earth: '#7d5a50',
};
const W = Math.PI, H = Math.PI / 2;

/** The skin of a heap of balls [[x, y, z, r], …] as one mesh with one outline: tree crowns, bushes, clouds of flowers. */
export function heap(k, balls, o = {}) {
  const U = o.seg || 16, R = o.rings || 10, V = [], T = [], c = [0, 0, 0]; let sum = 0;
  for (const b of balls) { const w = b[3] ** 3; sum += w; for (let i = 0; i < 3; i++) c[i] += b[i] * w; } for (let i = 0; i < 3; i++) c[i] /= sum;
  for (let j = 0; j <= R; j++) for (let i = 0; i <= U; i++) {
    const a = Math.PI * j / R, t = 2 * Math.PI * (i % U) / U, d = [Math.sin(a) * Math.cos(t), Math.cos(a), Math.sin(a) * Math.sin(t)]; let far = .02, n = d;
    for (const b of balls) { const q = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], m = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], h = b[3] ** 2 - (q[0] ** 2 + q[1] ** 2 + q[2] ** 2) + m * m; if (h <= 0) continue; const f = m + Math.sqrt(h); if (f > far) { far = f; n = [0, 1, 2].map(x => (d[x] * f - q[x]) / b[3]); } }
    V.push({ p: d.map((x, m) => c[m] + x * far), n, uv: [i / U, 1 - j / R] });
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; if (j) T.push(a, a + 1, b + 1); if (j < R - 1) T.push(a, b + 1, b); }
  return k.add(V, T, o);
}
const rod = (k, a, b, r = .02, sides = 5) => k.tube([a, b], r, { sharp: true, sides });
const arch = (w, h, n = 6) => { const p = [[-w / 2, 0], [w / 2, 0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; p.push([Math.cos(a) * w / 2, h - w / 2 + Math.sin(a) * w / 2]); } return p; };
const disc = (r, n = 10) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * W) * r, Math.sin(i / n * 2 * W) * r]);
const flowers = (k, pts, cols, r = .07) => pts.forEach((p, i) => k.paint(cols[i % cols.length]).ball(r * (1 + (i % 3) * .14), { at: p, seg: 6, rings: 4 }));

// ---- light -------------------------------------------------------------------------------------------------
const lampPost = k => {
  k.paint(C.iron).lathe([[.20, 0], [.20, .08], [.15, .13], [.13, .60], [.155, .64], [.155, .71], [.085, .80]], { seg: 10 });
  k.lathe([[.080, .78], [.075, 1.6], [.069, 2.4], [.063, 3.2], [.055, 4.0]], { seg: 8 }).lathe([[.055, 3.92], [.105, 3.97], [.105, 4.03], [.05, 4.08]], { seg: 8 });
};
const neck = k => {                                          // a swan's neck with a scroll in its crook; the head hangs at x = −.92
  k.tube([[0, 4.02, 0], [-.01, 4.36, 0], [-.17, 4.72, 0], [-.50, 4.86, 0], [-.80, 4.76, 0], [-.92, 4.54, 0]], .038, { seg: 11, sides: 6 });
  k.shadow(false).tube([[-.02, 4.14, 0], [-.10, 4.40, 0], [-.27, 4.53, 0], [-.40, 4.45, 0], [-.37, 4.32, 0], [-.26, 4.33, 0]], .022, { seg: 10, sides: 5 }).shadow(true);
};
const lampHead = (k, hood = '#41697a') => {
  k.paint(hood).lathe([[.37, -.05], [.38, -.01], [.25, .08], [.10, .14], [.06, .25], [.001, .27]], { at: [-.92, 4.40, 0], seg: 12 });
  k.flex(0, IS.LAMP).paint(C.warm, { emis: 1 }).ball([.21, .19, .21], { at: [-.92, 4.31, 0], seg: 10, rings: 6 }).flex(0, 0);
};

// ---- trees -------------------------------------------------------------------------------------------------
const trunk = (k, h, r = .12, lean = .05) => k.paint(C.bark, { fade: [.82, 1.06] }).tube([[0, 0, 0], [lean, h * .35, 0], [-lean * .6, h * .7, .02], [0, h, 0]], t => r * (1 - .42 * t) + .07 * Math.pow(1 - t, 7), { seg: 5, sides: 7 });
/** Start painting foliage that leans with the wind above y0 and moves fully at y1; bark(k) ends it. */
const leafy = (k, y0, y1, hex = '#fff') => k.leaves(true).paint(hex, { slot: hex === '#fff' ? SLOT.LEAF : 0, fade: [.88, 1.04] }).flex((x, y) => Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), IS.LEAF);
const bark = k => k.leaves(false).flex(0, 0);
/** v: 0..2 are shapes of the same kind, so an avenue is a family and not a row of clones */
function linden(k, v, hex) {
  const R = new Rng(40 + v); trunk(k, 2.3, .13, .05 + v * .03); k.flex(0, 0);
  k.tube([[0, 1.7, 0], [.22, 2.1, .05], [.42, 2.5, .08]], .045, { seg: 3, sides: 5 }).tube([[0, 1.8, 0], [-.2, 2.2, 0], [-.4, 2.6, -.05]], .045, { seg: 3, sides: 5 });
  const b = [[0, 3.25, 0, .92]]; for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * W + R.range(0, .5), up = i % 2; b.push([Math.cos(a) * (.62 - up * .1), 2.92 + up * .62 + R.range(-.08, .08), Math.sin(a) * .58, R.range(.46, .60)]); } b.push([R.range(-.2, .2), 3.95, 0, .5]);
  leafy(k, 1.9, 4.2, hex); heap(k, b, { seg: 18, rings: 12 }); bark(k);
}
function poplar(k, v) {
  const R = new Rng(70 + v); trunk(k, 1.7, .10, .02); const b = []; for (let i = 0; i < 9; i++) { const t = i / 8, r = .62 * Math.sin(W * Math.pow(.13 + t * .70, .78)) + .08; b.push([Math.cos(i * 2.4) * .16 * (1 - t * .6), 1.45 + t * 3.7, Math.sin(i * 2.4) * .16 * (1 - t * .6), r * R.range(.94, 1.1)]); }
  leafy(k, 1.2, 5.6); heap(k, b, { seg: 12, rings: 16 }); bark(k);
}
function plane(k, v) {                                        // broad and flat-topped, on two arms
  const R = new Rng(90 + v), m = v % 2 ? -1 : 1; k.paint('#b79a80', { fade: [.8, 1.05] }).tube([[0, 0, 0], [.05 * m, .8, 0], [0, 1.7, 0]], t => .15 - .04 * t + .06 * Math.pow(1 - t, 7), { seg: 4, sides: 7 });
  k.tube([[0, 1.55, 0], [.28 * m, 2.2, .05], [.62 * m, 2.75, .08]], t => .10 - .05 * t, { seg: 4, sides: 6 }).tube([[0, 1.5, 0], [-.22 * m, 2.3, -.04], [-.50 * m, 3.1, -.06]], t => .10 - .05 * t, { seg: 4, sides: 6 });
  leafy(k, 2, 4.4); heap(k, [[.62 * m, 3.08, .05, .56], [1.02 * m, 3.0, 0, .40], [.40 * m, 3.22, -.32, .44], [.62 * m, 3.06, .4, .42]], { seg: 14, rings: 9 });
  heap(k, [[-.45 * m, 3.62, 0, .66], [-.98 * m, 3.45, .05, .46], [.12 * m, 3.72, .1, .50], [-.42 * m, 3.5, -.42, .5], [-.5 * m, 3.55, .42, .48], [-.4 * m, 4.0, 0, .46]], { seg: 16, rings: 10 }); bark(k);
}
function bare(k, v) {                                         // winter: branches, and a string of lights wound through them
  const R = new Rng(120 + v); trunk(k, 2.2, .13, .06); k.paint(C.bark); const tips = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * W + R.range(-.2, .2), y = 1.5 + i * .13, L = R.range(.8, 1.1), e = [Math.cos(a) * L, y + 1.5 + R.range(0, .4), Math.sin(a) * L * .8], m = [e[0] * .45, y + .7, e[2] * .45]; k.tube([[0, y, 0], m, e], t => .055 - .038 * t, { seg: 4, sides: 5 }); const f = [m[0] + e[0] * .5, m[1] + .9, m[2] + e[2] * .2 + .2]; k.tube([m, f], t => .03 - .015 * t, { sharp: true, sides: 4 }); tips.push(e, f, m); }
  tips.forEach((p, i) => { k.shadow(false).flex(i / 255, IS.BULB).paint(C.warm, { emis: 1 }).ball(.06, { at: [p[0], p[1] - .06, p[2]], seg: 6, rings: 3 }).shadow(true); }); k.flex(0, 0);
}
const pit = k => k.shadow(false).flex(0, IS.PIT).paint('#8b7468').mat([1.16, 1.16], { at: [0, .006, 0] }).flex(0, 0).shadow(true);

// ---- sitting, riding, posting ----------------------------------------------------------------------------------
function bench(k) {
  k.mirror(sd => { k.paint(C.iron); const x = .68; k.tube([[x, 0, .27], [x, .22, .20], [x, .43, .27]], .028, { seg: 4, sides: 5 }).tube([[x, 0, -.20], [x, .40, -.08], [x, .88, -.21]], .028, { seg: 5, sides: 5 }).tube([[x, .62, -.12], [x, .67, .12], [x, .58, .27], [x, .44, .25]], .024, { seg: 5, sides: 5 }); });
  k.paint('#fff', { slot: SLOT.DOOR }); for (const [y, z, r] of [[.455, .25, 0], [.45, .12, 0], [.445, -.01, 0]]) k.box([1.78, .035, .105], { at: [0, y, z], rot: [r, 0, 0], one: true }); for (const [y, z] of [[.60, -.115], [.76, -.15]]) k.box([1.78, .115, .032], { at: [0, y, z], rot: [-.26, 0, 0], one: true });
}
const TYRE = '#4a4460';
function bike(k, o = {}) {                                    // seen from the side: it points along +x
  for (const x of [-.50, .52]) k.paint(TYRE).torus(.325, .024, { at: [x, .345, 0], rot: [H, 0, 0], seg: 16, tube: 4 }).paint(C.steel).cyl(.045, .045, .08, { at: [x, .345, 0], rot: [H, 0, 0], seg: 6 });
  k.paint(o.hex || '#fff', { slot: o.hex ? 0 : SLOT.CAR }); const bb = [-.07, .31, 0], st = [-.21, .84, 0], hd = [.35, .80, 0];
  rod(k, bb, st, .026); rod(k, bb, [.36, .70, 0], .03); rod(k, [-.18, .74, 0], hd, .026); rod(k, [-.5, .345, 0], bb, .02); rod(k, [-.5, .345, 0], [-.19, .76, 0], .018); rod(k, [.32, .92, 0], [.52, .345, 0], .024);
  k.paint(C.dark).box([.25, .05, .13], { at: [-.24, .885, 0], taper: [.8, .8], one: true }); k.paint(C.steel).tube([[.24, .98, .27], [.36, 1.0, .16], [.33, .95, 0], [.36, 1.0, -.16], [.24, .98, -.27]], .018, { seg: 8, sides: 4 });
  k.paint(C.cream).cyl(.095, .095, .02, { at: [-.07, .31, .05], rot: [H, 0, 0], seg: 10 });
  if (o.basket) k.paint(C.wood).box([.26, .22, .30], { at: [.58, .86, 0], taper: [1.2, 1.15] }).flex(.4, IS.LEAF), flowers(k, [[.52, 1.0, .06], [.62, 1.03, -.05], [.64, .99, .09]], [C.coral, C.gold, C.cream], .075), k.flex(0, 0);
}
function bikes(k, v) {
  k.paint(C.steel); for (const z of [-.75, 0, .75]) k.tube([[-.28, 0, z], [-.28, .55, z], [-.18, .74, z], [.18, .74, z], [.28, .55, z], [.28, 0, z]], .026, { seg: 9, sides: 5 });
  const n = [3, 2, 1][v % 3]; [[-.66, C.coral, 0], [.10, '#f6ecd8', 1], [.84, C.teal, 0]].slice(0, n).forEach(([z, c, b], i) => k.group({ at: [.1 - i * .06, 0, z], rot: [.07, 0, 0] }, () => bike(k, { hex: v > 1 ? undefined : c, basket: b })));
}
function moped(k) {                                           // points along +x
  for (const x of [-.52, .58]) k.paint(TYRE).cyl(.235, .235, .13, { at: [x, .235, 0], rot: [H, 0, 0], seg: 12 }).paint(C.cream).cyl(.11, .11, .14, { at: [x, .235, 0], rot: [H, 0, 0], seg: 10 });
  k.paint('#fff', { slot: SLOT.CAR }); k.slab([[-.92, .42], [-.80, .30], [-.24, .27], [.24, .27], [.34, .34], [.50, .92], [.42, .95], [.22, .40], [-.12, .40], [-.20, .68], [-.72, .72], [-.90, .58]], .30, { one: false });
  k.ball([.16, .13, .10], { at: [.60, .46, 0], seg: 8, rings: 5 }).paint(C.dark).box([.66, .10, .27], { at: [-.44, .755, 0], taper: [.92, .8], one: true }); rod(k.paint(C.steel), [.42, .90, 0], [.57, .30, 0], .035); k.paint(C.steel).tube([[.36, 1.06, .28], [.45, 1.03, .12], [.45, 1.03, -.12], [.36, 1.06, -.28]], .02, { seg: 6, sides: 5 });
  k.paint(C.warm, { emis: 1 }).ball([.05, .085, .085], { at: [.56, .97, 0], seg: 8, rings: 5 }).paint(C.coral, { emis: .8 }).box([.03, .07, .14], { at: [-.92, .52, 0], one: true }); k.paint(C.steel).mirror(() => k.ball([.012, .055, .045], { at: [.42, 1.18, .24], seg: 6, rings: 4 }));
}
function postbox(k, hat) {
  k.paint(C.dark).cyl(.29, .29, .12, { at: [0, .06, 0], seg: 14 }); k.paint(C.coral).lathe([[.245, .12], [.245, 1.04], [.295, 1.07], [.295, 1.15], [.22, 1.27], [.10, 1.33], [.001, 1.35]], { seg: 14, creases: false });
  k.paint(C.dark).box([.26, .045, .03], { at: [0, .97, .238], one: true }).paint(C.cream).box([.20, .24, .02], { at: [0, .70, .24], one: true }); k.paint(C.gold).box([.12, .03, .01], { at: [0, .75, .252], one: true });
  if (hat) k.group({ at: [.03, 1.31, 0], rot: [0, 0, -.14] }, () => k.paint('#5b4a72').cyl(.33, .33, .03, { at: [0, .02, 0], seg: 16 }).cyl(.20, .23, .34, { at: [0, .20, 0], seg: 14 }).paint(C.gold).cyl(.232, .236, .07, { at: [0, .075, 0], seg: 14 }));
}
function papers(k, v) {
  const cols = [[C.gold, C.deep, C.coral], [C.sky, C.coral, C.cream], [C.teal, C.pink, C.gold]][v % 3];
  cols.slice(0, 2 + (v % 2)).forEach((c, i, A) => k.group({ at: [(i - (A.length - 1) / 2) * .54, 0, (i % 2) * .05], rot: [0, (i - 1) * .06, 0] }, () => {
    k.paint(C.dark).box([.34, .05, .34], { at: [0, .025, 0], one: true }).box([.10, .34, .10], { at: [0, .2, 0], one: true }); k.paint(c).slab([[-.21, 0], [.21, 0], [.21, .50], [.06, .66], [-.21, .66]], .46, { at: [0, .36, 0], rot: [0, -H, 0] });
    k.paint('#fff8ea').box([.34, .24, .02], { at: [0, .72, .235 - .04], rot: [-.0, 0, 0], one: true }).paint(C.dark).box([.22, .03, .02], { at: [0, .77, .21], one: true }).box([.28, .03, .02], { at: [0, .70, .21], one: true });
  }));
}
function meter(k) {
  k.paint(C.steel).cyl(.05, .035, 1.08, { at: [0, .54, 0], seg: 6 }); k.paint('#fff', { slot: SLOT.DOOR }).slab(arch(.24, .38), .17, { at: [0, 1.06, 0] }); k.paint('#fff7e2').slab(disc(.075, 9), .02, { at: [0, 1.31, .09] }).paint(C.coral).box([.10, .035, .02], { at: [0, 1.16, .09], one: true });
}
function bin(k, v) {
  k.flex(0, IS.SLATS).paint(v % 2 ? C.wood : '#fff', { slot: v % 2 ? 0 : SLOT.DOOR }).lathe([[.235, .06], [.27, .76]], { seg: 14 }).flex(0, 0); k.paint(C.iron).cyl(.21, .21, .06, { at: [0, .03, 0], seg: 10 }).torus(.265, .025, { at: [0, .77, 0], seg: 14, tube: 4 }).paint(C.dark).cyl(.24, .24, .01, { at: [0, .74, 0], seg: 12 });
  k.paint(C.iron); for (const a of [.6, 2.6, 4.7]) rod(k, [Math.cos(a) * .25, .76, Math.sin(a) * .25], [Math.cos(a) * .22, 1.0, Math.sin(a) * .22], .014, 4); k.ball([.29, .15, .29], { at: [0, 1.0, 0], cut: .5, seg: 12, rings: 4 });
}
function planter(k, v) {
  const cols = [[C.coral, C.cream, C.pink], [C.gold, C.cream, C.coral], ['#b99be0', C.cream, C.pink]][v % 3];
  if (v < 3) { k.paint(v === 1 ? '#d98a68' : C.stone).lathe([[.33, 0], [.42, .44], [.48, .45], [.48, .55], [.40, .56]], { seg: 14, creases: true }); k.paint('#fff', { slot: SLOT.LEAF }).flex((x, y) => Math.max(0, y - .6) * .7, IS.LEAF); heap(k, [[0, .78, 0, .38], [.24, .70, .12, .26], [-.24, .74, .05, .28], [.02, .74, -.22, .27], [-.05, 1.0, 0, .25]], { seg: 12, rings: 8 }); flowers(k, [[.20, .98, .22], [-.18, 1.04, .22], [.02, .82, .40], [.34, .80, .22], [-.36, .82, .20], [.05, 1.22, .10]], cols, .075); }
  else { k.paint(C.wood).box([1.5, .46, .5], { at: [0, .25, 0] }); k.paint('#fff', { slot: SLOT.LEAF }).flex((x, y) => Math.max(0, y - .5) * .7, IS.LEAF); heap(k, [[-.5, .62, 0, .28], [-.18, .66, 0, .30], [.16, .64, 0, .29], [.5, .62, 0, .28]], { seg: 16, rings: 7 }); flowers(k, [[-.52, .84, .14], [-.22, .92, .12], [.12, .88, .16], [.44, .84, .14], [.62, .72, .18], [-.02, .72, .28]], cols, .07); }
  k.flex(0, 0);
}
/** A tall narrow frame with glazing bars, a curved roof and a light inside. */
function phonebox(k, v) {
  const c = v ? '#e3697c' : '#2f8f8a', w = .92; k.paint(C.dark).box([w + .08, .12, w + .08], { at: [0, .06, 0] }); k.paint(c); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box([.09, 2.0, .09], { at: [x * (w / 2 - .045), 1.1, z * (w / 2 - .045)], one: true });
  k.box([w, .30, w], { at: [0, 2.20, 0] }).lathe([[.66, 0], [.60, .10], [.40, .19], [.001, .24]], { at: [0, 2.35, 0], seg: 4, start: W / 4, scale: [1, 1, 1], creases: true });
  k.paint('#fff1cf', { emis: .9 }).box([.62, .15, .02], { at: [0, 2.21, w / 2 + .005], one: true }).paint(C.dark).box([.40, .04, .01], { at: [0, 2.21, w / 2 + .02], one: true });
  k.paint('#ffe9bb', { emis: .75, fade: [.86, 1.05] }).box([w - .20, 1.86, .02], { at: [0, 1.12, -w / 2 + .10], one: true }); k.paint(C.dark).box([.26, .42, .12], { at: [0, 1.42, -w / 2 + .18], one: true }).paint(C.gold).box([.07, .26, .07], { at: [-.17, 1.42, -w / 2 + .22], one: true });
  k.paint(c).shadow(false); for (const y of [.62, 1.02, 1.42, 1.82]) k.box([w - .16, .035, .03], { at: [0, y, w / 2 - .03], one: true }); for (const x of [-.14, .14]) k.box([.03, 1.85, .03], { at: [x, 1.1, w / 2 - .03], one: true });
  for (const sd of [-1, 1]) for (const y of [.62, 1.22, 1.82]) k.box([.03, .035, w - .16], { at: [sd * (w / 2 - .03), y, 0], one: true }); k.shadow(true);
}
function shelter(k, v) {                                      // back along −z, 3.4 m wide; a poster panel at each end
  k.paint(C.iron); for (const x of [-1.62, 1.62]) { k.box([.09, 2.4, .09], { at: [x, 1.2, -.55], one: true }).box([.09, 2.4, .09], { at: [x, 1.2, .35], one: true }); } k.box([3.3, .06, .06], { at: [0, .35, -.55], one: true }).box([3.3, .06, .06], { at: [0, 2.2, -.55], one: true }).box([.05, 1.9, .05], { at: [0, 1.28, -.55], one: true });
  k.paint('#fff', { slot: SLOT.DOOR }).slab([[-.95, 0], [.68, 0], [.74, .07], [.68, .15], [-.80, .24], [-.95, .16]], 3.7, { at: [0, 2.38, 0], rot: [0, -H, 0] });
  k.paint(C.wood).box([2.0, .05, .32], { at: [-.35, .48, -.34], one: true }).paint(C.iron).box([.05, .46, .24], { at: [-1.1, .24, -.36], one: true }).box([.05, .46, .24], { at: [.4, .24, -.36], one: true });
  for (const x of [-1.62, 1.62]) { k.paint(C.iron).box([.10, 1.75, .84], { at: [x, 1.25, -.10], one: true }); k.flex(0, IS.POSTER).paint('#fff', { emis: .85 }); k.card([.68, 1.5], { at: [x + .055, 1.25, -.10], rot: [0, H, 0] }).card([.68, 1.5], { at: [x - .055, 1.25, -.10], rot: [0, -H, 0] }).flex(0, 0); }
  k.shadow(false).paint('#f3fbfb'); for (const [x, y] of [[-1.05, 1.5], [-.86, 1.35], [.75, 1.62]]) k.box([.035, .62, .01], { at: [x, y, -.52], rot: [0, 0, -.55], one: true }); k.shadow(true);
}
const signal = (k, o = {}) => {                               // a traffic light: three lenses under little peaks
  k.paint(o.body || C.gold).box([.34, .98, .22], { at: [0, 0, 0] });
  [[IS.RED, '#ff5a4a', .31], [IS.AMBER, '#ffb03a', 0], [IS.GREEN, '#52d9a0', -.31]].forEach(([code, c, y]) => { k.flex(0, code).paint(c).cyl(.115, .115, .03, { at: [0, y, .12], rot: [H, 0, 0], seg: 12 }).flex(0, 0); k.paint(C.dark).shadow(false).lathe([[.135, 0], [.135, .16]], { at: [0, y, .11], rot: [H, 0, 0], seg: 8, arc: W, start: W }).shadow(true); });
};

// ---- cafés and shops --------------------------------------------------------------------------------------------
function parasol(k, v) {                                      // eight gores, a scalloped edge
  k.paint(C.cream).cyl(.03, .026, 2.5, { at: [0, 1.25, 0], seg: 6 }).paint(C.stone).cyl(.26, .20, .10, { at: [0, .05, 0], seg: 10 });
  k.flex(0, IS.STRIPE).paint('#fff', { slot: SLOT.AWNING }).lathe([[1.36, 2.02], [1.30, 2.12], [.72, 2.42], [.05, 2.62]], { seg: 16 }); k.lathe([[1.33, 1.88], [1.36, 2.02]], { seg: 16 }).flex(0, 0).paint(C.cream).ball(.05, { at: [0, 2.66, 0], seg: 6, rings: 4 });
}
function table(k, v) {
  k.paint(C.cream).cyl(.36, .36, .035, { at: [0, .74, 0], seg: 14 }).paint(C.iron).cyl(.028, .028, .70, { at: [0, .37, 0], seg: 5 }).cyl(.20, .05, .04, { at: [0, .02, 0], seg: 8 });
  k.shadow(false).paint('#fff').cyl(.05, .06, .09, { at: [.10, .80, .06], seg: 8 }).paint(v % 2 ? C.coral : C.gold).cyl(.05, .035, .12, { at: [-.13, .82, -.05], seg: 6 }).shadow(true); if (v % 2) k.paint(C.leaf).ball([.09, .10, .09], { at: [-.13, .93, -.05], seg: 7, rings: 5 });
}
function chair(k, c) {
  k.paint(c || '#fff', { slot: c ? 0 : SLOT.DOOR }).cyl(.19, .19, .035, { at: [0, .46, 0], seg: 10 }).tube([[-.17, .46, -.12], [-.16, .82, -.20], [0, .90, -.22], [.16, .82, -.20], [.17, .46, -.12]], .017, { seg: 9, sides: 4 }); k.box([.24, .10, .02], { at: [0, .72, -.185], rot: [-.15, 0, 0], one: true }).paint(C.iron); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(k, [x * .12, .45, z * .12], [x * .17, 0, z * .17], .014, 4);
}
function cafe(k, v) {                                         // a table for two; v & 1: under a parasol
  table(k, v); k.group({ at: [-.60, 0, .08], rot: [0, H + .3, 0] }, () => chair(k)); k.group({ at: [.60, 0, -.04], rot: [0, -H + .2, 0] }, () => chair(k)); if (v & 1) k.group({ at: [.06, 0, -.42] }, () => parasol(k, v));
}
function buckets(k, v) {                                      // a florist's steps
  k.paint(C.wood); [0, 1, 2].forEach(i => k.box([1.5, .05, .36], { at: [0, .10 + i * .27, .34 - i * .34], one: true })); k.mirror(() => k.box([.05, .1, .9], { at: [.70, .05, .06], one: true }).slab([[-.55, 0], [.50, 0], [.50, .08], [-.20, .66], [-.55, .66]], .04, { at: [.72, 0, 0], rot: [0, H, 0] }));
  const cols = [C.coral, C.gold, C.pink, '#b99be0', C.cream, '#f08a5a', C.pink, C.gold, C.coral]; let n = 0;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const x = (i - 1) * .47 + (r % 2) * .05, y = .12 + r * .27, z = .34 - r * .34, c = cols[(n + v * 2) % 9]; n++; k.paint(C.steel).cyl(.12, .16, .24, { at: [x, y + .12, z], seg: 8 }); k.shadow(false).paint(C.leaf).ball([.16, .13, .16], { at: [x, y + .29, z], seg: 7, rings: 4 }).shadow(true); k.flex(.35, IS.LEAF).paint(c); heap(k, [[x, y + .44, z, .13], [x + .10, y + .38, z + .05, .10], [x - .10, y + .40, z + .03, .11], [x, y + .38, z + .11, .09]], { seg: 8, rings: 5 }); k.flex(0, 0); }
}
const FRUIT = [['#f08a3c', .075], ['#f3cf4b', .07], ['#e2574c', .075], ['#9cc05a', .08], ['#7a4a78', .07]];
function crate(k, f, o = {}) {
  k.group(o, () => { k.paint(C.wood); k.box([.62, .03, .42], { at: [0, .015, 0], one: true }); for (const y of [.09, .20]) k.box([.62, .075, .025], { at: [0, y, .21], one: true }).box([.62, .075, .025], { at: [0, y, -.21], one: true }).box([.025, .075, .42], { at: [.31, y, 0], one: true }).box([.025, .075, .42], { at: [-.31, y, 0], one: true }); const [c, r] = FRUIT[f % 5]; k.shadow(false).paint(c); for (let i = 0; i < 8; i++) k.ball(r * 1.12, { at: [(i % 4 - 1.5) * .145, .235 + (i % 3) * .012, (i < 4 ? -.09 : .09)], seg: 6, rings: 4 }); k.shadow(true); });
}
function crates(k, v) {
  k.paint(C.wood).box([1.42, .42, .5], { at: [0, .21, -.12] }).box([1.42, .30, .3], { at: [0, .15, .30] });
  crate(k, v, { at: [-.36, .43, -.10], rot: [.42, 0, 0] }); crate(k, v + 1, { at: [.36, .43, -.10], rot: [.42, 0, 0] }); crate(k, v + 3, { at: [0, .31, .36], rot: [.5, .06, 0] });
}
function stack(k, v) { crate(k, v + 2, { at: [0, 0, 0], rot: [0, .1, 0] }); crate(k, v, { at: [.04, .28, .02], rot: [0, -.16, 0] }); if (v % 2) crate(k, v + 1, { at: [-.03, .56, 0], rot: [0, .2, 0] }); }
function stall(k, v) {                                        // awning on poles, a full table, a scale and a row of bulbs
  k.paint(C.cream); for (const [x, z, y] of [[-1.15, -.55, 2.55], [1.15, -.55, 2.55], [-1.15, .60, 2.12], [1.15, .60, 2.12]]) k.cyl(.03, .03, y, { at: [x, y / 2, z], seg: 5 });
  k.flex(0, IS.STRIPE).paint('#fff', { slot: SLOT.AWNING }); const V = [], T = [], n = [0, .93, .36]; for (const [y, z, u] of [[2.70, -.72, 0], [2.12, .80, 1]]) for (const x of [-1.32, 1.32]) V.push({ p: [x, y, z], n, uv: [x / 2.64 + .5, u] }); k.add(V, [0, 2, 3, 0, 3, 1]).add(V.map(q => ({ ...q, n: n.map(a => -a) })), [0, 3, 2, 0, 1, 3]);
  const sc = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 1; sc.push([a * 2.64 - 1.32, -.20 - (i % 2 ? .07 : 0)]); } k.card([2.64, .24], { at: [0, 2.0, .80] }).flex(0, 0);
  k.paint(C.wood).box([2.2, .06, 1.0], { at: [0, .80, .05], one: true }); k.paint('#fff', { slot: SLOT.TOP }).flex(0, IS.STRIPE).box([2.24, .70, .02], { at: [0, .43, .56], one: true }).flex(0, 0);
  if (v === 0) { crate(k, 0, { at: [-.72, .83, .16], rot: [.3, 0, 0] }); crate(k, 3, { at: [0, .83, .16], rot: [.3, 0, 0] }); crate(k, 2, { at: [.72, .83, .16], rot: [.3, 0, 0] }); }
  else if (v === 1) { const cs = [C.coral, C.gold, C.teal, C.pink, C.sky, C.plum, C.cream]; for (let i = 0; i < 7; i++) k.paint(cs[i]).box([.27, .16 + (i * 7 % 5) * .05, .56], { at: [(i - 3) * .30, .91 + (i * 7 % 5) * .025, .08], one: true }); }
  else { for (let i = 0; i < 6; i++) k.paint([C.teal, C.gold, C.coral, C.cream, C.plum, C.sky][i]).lathe([[.06, 0], [.13 + (i % 3) * .02, .12], [.09, .26 + (i % 2) * .1], [.11, .32 + (i % 2) * .1]], { at: [(i - 2.5) * .36, .83, (i % 2) * .2], seg: 8 }); }
  k.shadow(false); for (let i = 0; i < 5; i++) k.flex(i / 255, IS.BULB).paint(C.warm, { emis: 1 }).ball(.055, { at: [(i - 2) * .52, 2.06, .74], seg: 6, rings: 3 }); k.flex(0, 0).shadow(true);
}
const sandwich = k => k.mirror(() => 0) && [-1, 1].forEach(s => k.group({ at: [0, 0, s * .16], rot: [-s * .22, 0, 0] }, () => k.paint(C.wood).box([.56, .92, .035], { at: [0, .48, 0], one: true }).paint(C.dark).box([.46, .72, .01], { at: [0, .52, s * .022], one: true }).paint('#f6efe0').box([.30, .03, .008], { at: [-.02, .74, s * .03], one: true }).box([.22, .03, .008], { at: [.03, .62, s * .03], one: true }).box([.32, .03, .008], { at: [0, .40, s * .03], one: true })));

// ---- roadworks -----------------------------------------------------------------------------------------------------
function cone(k) { k.paint('#ef7440').lathe([[.17, .04], [.045, .52], [.02, .54]], { seg: 9 }).box([.40, .045, .40], { at: [0, .022, 0], one: true }).paint(C.cream).cyl(.125, .088, .13, { at: [0, .27, 0], seg: 9 }); }
function fence(k) { k.flex(0, IS.STRIPE).paint(C.coral).box([2.1, .26, .035], { at: [0, .92, 0], one: true }).flex(0, 0); k.paint(C.coral).box([2.1, .10, .03], { at: [0, .45, 0], one: true }); k.mirror(() => k.paint(C.cream).box([.06, 1.12, .05], { at: [.92, .56, 0], one: true }).paint(C.dark).box([.14, .07, .56], { at: [.92, .035, 0], one: true })); k.flex(0, IS.WARN).paint('#ffb43c').ball([.085, .10, .06], { at: [.92, 1.20, 0], seg: 8, rings: 5 }).flex(0, 0); }
function mesh(k) { k.paint(C.steel); k.box([2.4, .045, .045], { at: [0, 1.96, 0], one: true }).box([2.4, .045, .045], { at: [0, .16, 0], one: true }); for (const x of [-1.18, 1.18]) k.box([.045, 1.95, .045], { at: [x, .98, 0], one: true }).paint(C.stone).box([.22, .14, .62], { at: [x, .07, 0], one: true }).paint(C.steel); for (let i = -4; i <= 4; i++) k.box([.018, 1.8, .018], { at: [i * .26, 1.06, 0], one: true }); k.paint(C.gold).box([.62, .44, .02], { at: [.3, 1.25, .03], one: true }).paint(C.dark).slab([[-.13, -.10], [.13, -.10], [0, .13]], .012, { at: [.3, 1.24, .045] }); }
function pipes(k) { [[-.42, .21], [0, .21], [.42, .21], [-.21, .57], [.21, .57]].forEach(([x, y], i) => k.paint(i % 2 ? '#d5c4bd' : '#e0d2c8').cyl(.205, .205, 2.6, { at: [x, y, (i % 3) * .08 - .08], rot: [H, 0, 0], seg: 12, open: true }).paint('#5e5268').cyl(.15, .15, 2.61, { at: [x, y, (i % 3) * .08 - .08], rot: [H, 0, 0], seg: 10 })); k.paint(C.wood).box([1.5, .08, .1], { at: [0, .02, .8], one: true }); }
function cabin(k) { k.paint(C.gold).box([2.7, 2.2, 1.9], { at: [0, 1.35, 0] }).paint(C.cream).box([2.9, .16, 2.1], { at: [0, 2.52, 0] }).paint(C.dark).box([2.3, .18, .3], { at: [0, .12, .5], one: true }).box([2.3, .18, .3], { at: [0, .12, -.5], one: true }); k.paint('#ffe7b0', { emis: .9 }).box([.95, .72, .03], { at: [-.58, 1.62, .955], one: true }).paint(C.cream).box([.05, .72, .05], { at: [-.58, 1.62, .97], one: true }); k.paint(C.deep).box([.82, 1.85, .04], { at: [.74, 1.24, .955], one: true }).paint(C.cream).box([.05, .05, .06], { at: [.44, 1.2, .98], one: true }).paint(C.wood).box([.9, .14, .4], { at: [.74, .1, 1.15], one: true }); k.paint(C.steel).box([.5, .34, .3], { at: [-.6, 2.76, -.3] }); }
function loo(k) { k.paint('#4fa3a5').box([1.05, 2.1, 1.05], { at: [0, 1.05, 0] }).paint(C.cream).lathe([[.80, 0], [.72, .12], [.001, .22]], { at: [0, 2.1, 0], seg: 4, start: W / 4, creases: true }).paint('#3d8a90').box([.78, 1.8, .03], { at: [0, 1.0, .53], one: true }).paint(C.cream).box([.20, .20, .02], { at: [0, 1.55, .55], one: true }).paint(C.coral).box([.06, .10, .04], { at: [.28, 1.0, .555], one: true }).paint(C.cream).cyl(.05, .05, .5, { at: [.36, 2.4, -.36], seg: 6 }); }
function sand(k) { k.paint('#ecc98a').lathe([[1.05, 0], [.80, .16], [.42, .50], [.16, .72], [.001, .76]], { seg: 14, scale: [1, 1, .72] }); rod(k.paint(C.wood), [.30, .40, .2], [.52, 1.45, .32], .025); k.paint(C.steel).box([.22, .30, .03], { at: [.27, .30, .18], rot: [.1, 0, -.2], one: true }).paint(C.coral).box([.18, .05, .05], { at: [.53, 1.47, .33], rot: [0, .2, -.2], one: true }); }
function drum(k) { k.group({ at: [0, .62, 0], rot: [H, 0, 0] }, () => { k.paint(C.wood).cyl(.62, .62, .06, { at: [0, .36, 0], seg: 16 }).cyl(.62, .62, .06, { at: [0, -.36, 0], seg: 16 }).paint(C.coral).cyl(.42, .42, .66, { seg: 12, open: true }).paint(C.dark).cyl(.10, .10, .01, { at: [0, .395, 0], seg: 8 }); }); }

// ---- the rush -----------------------------------------------------------------------------------------------------
const bollard = k => k.paint(C.iron).lathe([[.12, 0], [.12, .06], [.085, .10], [.075, .74], [.10, .77], [.10, .82]], { seg: 9 }).paint(C.gold).cyl(.086, .084, .08, { at: [0, .60, 0], seg: 9 }).paint(C.iron).ball(.105, { at: [0, .90, 0], seg: 8, rings: 5 });
function scooters(k) { [C.teal, C.gold, C.teal].forEach((c, i) => k.group({ at: [i * .06, 0, (i - 1) * .42], rot: [.10, .16 * (i - 1), 0] }, () => { for (const x of [-.42, .42]) k.paint(TYRE).cyl(.11, .11, .05, { at: [x, .11, 0], rot: [H, 0, 0], seg: 9 }); k.paint(c).box([.72, .05, .15], { at: [-.03, .17, 0], one: true }).tube([[.42, .13, 0], [.36, .5, 0], [.24, 1.08, 0]], .026, { sharp: true, sides: 5 }).paint(C.dark).box([.045, .045, .46], { at: [.235, 1.09, 0], one: true }); })); }

// ---- the parade ---------------------------------------------------------------------------------------------------
function hurdle(k) { k.paint('#c6cddb').tube([[-1.05, .24, 0], [-1.05, .98, 0], [-.95, 1.08, 0], [.95, 1.08, 0], [1.05, .98, 0], [1.05, .24, 0], [-1.05, .24, 0]], .026, { sharp: true, sides: 5 }); for (let i = -4; i <= 4; i++) k.box([.022, .84, .022], { at: [i * .21, .66, 0], one: true }); k.mirror(() => k.box([.05, .05, .56], { at: [.80, .025, 0], one: true }).box([.04, .22, .04], { at: [.80, .13, 0], one: true })); }
function flagpole(k, v) {                                     // a long pennant on a pole, forked at the end
  const c = [C.coral, C.teal, C.gold, C.plum][v % 4], d = [C.cream, C.gold, C.coral, C.pink][v % 4]; k.paint(C.cream).cyl(.045, .03, 5.2, { at: [0, 2.6, 0], seg: 6 }).paint(C.gold).ball(.08, { at: [0, 5.24, 0], seg: 7, rings: 5 }).paint(C.stone).cyl(.22, .16, .22, { at: [0, .11, 0], seg: 10 });
  const V = [], T = [], n = 8; for (let i = 0; i <= n; i++) for (const s of [0, 1]) { const y = 5.02 - i * .30 + (i === n && s ? .34 : 0); V.push({ p: [-.04 - s * .74, y, 0], n: [0, 0, 1], uv: [s, i / n] }); } for (let i = 0; i < n; i++) { const a = i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  k.flex((x, y) => Math.min(1, -x / .8) * .5 + Math.min(.5, (5.02 - y) * .2), IS.CLOTH).paint(c); k.add(V, T).add(V.map(q => ({ ...q, n: [0, 0, -1] })), T.map((_, i) => T[i - i % 3 + [0, 2, 1][i % 3]])); k.flex(.6, IS.CLOTH).paint(d).slab(disc(.17, 12), .02, { at: [-.41, 4.2, 0] }).flex(0, 0);
}
function balloons(k, v) {                                     // tied at y = 0, floating about 1.5 m above it
  const R = new Rng(300 + v), cs = [C.coral, C.gold, C.teal, '#5a8fe0', '#e879b0', '#a58be8', C.cream]; [[0, 1.55, 0], [.30, 1.35, .08], [-.28, 1.30, .02], [.10, 1.88, -.06], [-.24, 1.72, .10], [.36, 1.74, -.08]].forEach((p, i) => {
    const c = cs[(i + v * 2) % 7]; k.flex((x, y) => Math.max(0, y) * .55, IS.BALLOON); k.shadow(false).paint('#efe6ee').tube([[0, 0, 0], [p[0] * .7, p[1] * .55, p[2] * .5], [p[0], p[1] - .24, p[2]]], .007, { seg: 4, sides: 3 }).shadow(true).paint(c).ball([.185, .225, .185], { at: p, seg: 10, rings: 7 }).cyl(.035, .01, .05, { at: [p[0], p[1] - .24, p[2]], seg: 5 }); }); k.flex(0, 0);
}
function pinwheel(k, v) { k.paint(C.cream).cyl(.03, .025, 1.9, { at: [0, .95, 0], seg: 5 }).paint(C.stone).cyl(.16, .12, .14, { at: [0, .07, 0], seg: 8 }); const cs = [C.coral, C.gold, C.teal, C.pink, C.sky, C.gold]; for (let i = 0; i < 6; i++) k.flex(1, IS.SPIN).paint(cs[i]).slab([[0, 0], [.42, .02], [.40, .26], [.10, .12]], .015, { at: [0, 0, .06], rot: [0, 0, i / 6 * 2 * W] }); k.flex(0, 0).paint(C.gold).ball(.05, { at: [0, 1.9, .09], seg: 7, rings: 5 }); }

// ---- the zoo: ordinary things, slightly wrong ------------------------------------------------------------------------
function door(k) { k.paint(C.cream).box([1.12, .10, .16], { at: [0, 2.16, 0] }).mirror(() => k.box([.10, 2.12, .16], { at: [.51, 1.06, 0], one: true })); k.group({ at: [-.46, 0, .02], rot: [0, -.55, 0] }, () => k.paint('#fff', { slot: SLOT.DOOR }).box([.90, 2.08, .05], { at: [.46, 1.06, 0], one: true }).paint(C.gold).ball(.045, { at: [.82, 1.02, .05], seg: 7, rings: 5 }).paint(C.cream).box([.60, .62, .01], { at: [.46, 1.55, .03], one: true }).box([.60, .62, .01], { at: [.46, .60, .03], one: true })); k.paint(C.coral).box([.8, .03, .45], { at: [0, .015, .42], one: true }); }
function tub(k) { k.paint('#fbf3ea').lathe([[.30, .16], [.42, .24], [.47, .60], [.52, .62], [.52, .66]], { seg: 14, scale: [1.55, 1, .85] }).paint('#bfe2e6').cyl(.46, .46, .02, { at: [0, .60, 0], seg: 14, scale: [1.5, 1, .82] }); k.paint(C.gold).mirror(() => k.ball([.06, .10, .06], { at: [.45, .09, .20], seg: 6, rings: 4 }).ball([.06, .10, .06], { at: [.45, .09, -.20], seg: 6, rings: 4 })).tube([[.62, .62, 0], [.62, .92, 0], [.50, .98, 0], [.44, .86, 0]], .03, { seg: 6, sides: 5 }); k.paint('#f4c33d').ball([.13, .10, .10], { at: [-.18, .67, .06], seg: 8, rings: 5 }).ball(.075, { at: [-.09, .78, .08], seg: 7, rings: 5 }).paint('#ef7440').ball([.05, .02, .035], { at: [-.01, .77, .10], seg: 6, rings: 3 }); }
function tower(k) { let y = 0; for (let i = 0; i < 5; i++) { k.group({ at: [(i % 2) * .05 - .02, y, 0], rot: [0, i * .9, 0] }, () => chair(k, [C.coral, C.teal, C.gold, C.plum, C.cream][i])); y += .47; } k.paint(C.leaf).ball([.11, .13, .11], { at: [0, y + .16, 0], seg: 7, rings: 5 }).paint('#d98a68').cyl(.09, .12, .14, { at: [0, y + .05, 0], seg: 8 }); }

const pigeon = k => { k.flex(0, IS.BIRD).paint('#a7a3c4').ball([.075, .075, .14], { at: [0, .13, 0], seg: 7, rings: 5 }).paint('#6f7fa0').ball([.05, .055, .055], { at: [0, .225, .10], seg: 6, rings: 4 }).paint('#8d8ab0').box([.07, .02, .14], { at: [0, .14, -.17], rot: [-.25, 0, 0], one: true }); k.flex(1, IS.BIRD).mirror(() => k.box([.02, .07, .18], { at: [.075, .145, -.01], one: true })); k.flex(0, 0); };
const cat = k => { k.paint('#fff', { slot: SLOT.HAIR }).ball([.10, .13, .12], { at: [0, .12, 0], seg: 8, rings: 6 }).ball([.08, .07, .07], { at: [0, .29, .04], seg: 8, rings: 5 }).mirror(() => k.cyl(.028, 0, .06, { at: [.045, .36, .03], seg: 4 })).tube([[.05, .04, -.08], [.20, .04, -.10], [.26, .14, -.06], [.22, .22, -.04]], .02, { seg: 6, sides: 5 }); };

// ---- down the side streets -------------------------------------------------------------------------------------------
const WALLS = ['#f2c6a8', '#b7d2c4', '#f4deb0', '#c6b6de', '#e79f8b', '#93b8cc', '#fbeed6', '#d7a6b8'];
/** Four plain houses in a row, x from 0 to 31, fronts on z = 0. */
function terrace(k, v) { let x = 0; for (let i = 0; i < 4; i++) { const w = [7.6, 8.4, 7.2, 7.8][(i + v) % 4], h = [10.4, 13.6, 8.8, 12][(i * 3 + v) % 4]; k.flex(Math.round(h / 3.2) / 255, IS.WINDOWS).paint(WALLS[(i * 3 + v * 2) % 8]).box([w, h, .4], { at: [x + w / 2, h / 2, -.2], skip: 'nz ny' }).flex(0, 0).paint(C.cream).box([w + .2, .34, .8], { at: [x + w / 2, h, -.1], one: true }); x += w; } }
/** A small car seen from the side, nose toward −x. It rolls up to the crossing and waits. */
function sidecar(k, v) {
  k.flex(0, IS.RIDE).paint('#fff', { slot: SLOT.CAR }).slab([[-1.95, .34], [1.92, .34], [1.95, .80], [1.62, .92], [1.22, 1.42], [-.35, 1.44], [-.92, .92], [-1.80, .80], [-1.97, .62]], 1.60, { at: [0, 0, 0] });
  k.paint('#54637f').slab([[-.70, .94], [.28, .94], [.28, 1.34], [-.32, 1.34]], 1.62, {}).slab([[.40, .94], [1.32, .94], [1.06, 1.34], [.40, 1.34]], 1.62, {}); for (const x of [-1.18, 1.18]) k.paint(TYRE).cyl(.33, .33, 1.66, { at: [x, .33, 0], rot: [H, 0, 0], seg: 12 }).paint(C.cream).cyl(.15, .15, 1.68, { at: [x, .33, 0], rot: [H, 0, 0], seg: 8 });
  k.paint('#fff3cf', { emis: 1 }).mirror(() => 0); for (const z of [-.55, .55]) k.ball([.06, .11, .13], { at: [-1.95, .66, z], seg: 7, rings: 4 }); k.paint(C.coral, { emis: .9 }); for (const z of [-.6, .6]) k.box([.05, .12, .2], { at: [1.95, .70, z], one: true }); k.flex(0, 0);
}
function tram(k, v) {                                         // two cars, nose toward −x
  const c = [C.coral, C.teal][v % 2]; for (const cx of [0, 6.3]) { k.flex(0, IS.RIDE).paint(c).box([6.0, 1.05, 2.1], { at: [cx, .95, 0], skip: 'ny' }).paint(C.cream).box([6.0, 1.15, 2.1], { at: [cx, 2.05, 0], skip: 'ny' }).paint('#8d9ab0').box([5.8, .22, 1.7], { at: [cx, 2.73, 0], taper: [.97, .8], one: true }).paint(C.dark).box([5.0, .34, 1.8], { at: [cx, .30, 0], one: true }); for (let i = 0; i < 4; i++) k.paint('#ffe9b4', { emis: 1 }).box([1.12, .74, 2.13], { at: [cx - 2.1 + i * 1.4, 2.06, 0], one: true }); }
  k.paint('#ffe9b4', { emis: 1 }).box([.03, .80, 1.6], { at: [-3.01, 2.04, 0], one: true }).ball([.06, .13, .13], { at: [-3.02, .95, 0], seg: 8, rings: 4 }).paint(C.gold).box([.04, .26, .9], { at: [-3.02, 2.64, 0], one: true }).paint(C.dark); rod(k, [1.4, 2.8, 0], [2.4, 3.6, 0], .03); rod(k, [2.4, 3.6, 0], [1.5, 4.3, 0], .03); k.box([.05, .05, 1.3], { at: [1.5, 4.3, 0], one: true }).flex(0, 0);
}

/** name → function(kit, variant) */
export const PROPS = {
  lamp: k => { lampPost(k); neck(k); lampHead(k); },
  lampFlowers: k => { lampPost(k); neck(k); lampHead(k); k.paint(C.iron).tube([[0, 3.0, 0], [.42, 3.16, 0], [.50, 3.0, 0]], .02, { seg: 6, sides: 5 }).paint(C.earth).ball([.20, .16, .20], { at: [.50, 2.70, 0], cut: 1, seg: 8, rings: 5 }); k.flex(.25, IS.LEAF).paint('#fff', { slot: SLOT.LEAF }); heap(k, [[.50, 2.84, 0, .25], [.66, 2.72, .06, .17], [.34, 2.72, .04, .17]], { seg: 10, rings: 6 }); flowers(k, [[.42, 2.96, .22], [.62, 2.92, .20], [.72, 2.72, .20], [.50, 2.74, .26], [.30, 2.76, .20]], [C.coral, C.pink, C.cream], .065); k.flex(0, 0); },
  lampBanner: (k, v) => { lampPost(k); neck(k); lampHead(k); k.paint(C.iron).box([.72, .03, .03], { at: [.36, 3.72, 0], one: true }).box([.72, .03, .03], { at: [.36, 2.32, 0], one: true }); k.flex((x, y) => .25, IS.CLOTH).paint([C.coral, C.teal, C.plum][v % 3]).box([.60, 1.36, .015], { at: [.38, 3.02, 0], one: true }).paint(C.cream).slab(disc(.19, 12), .03, { at: [.38, 3.10, 0] }).paint(C.gold).slab(disc(.10, 10), .05, { at: [.38, 3.10, 0] }).flex(0, 0); },
  lampTree: (k, v) => { lampPost(k); neck(k); leafy(k, 3, 6); heap(k, [[-.92, 4.40, 0, .42], [-.62, 4.72, .06, .30], [-1.22, 4.54, .02, .28], [-.92, 4.80, 0, .30], [-.94, 4.42, .28, .28], [-.92, 4.42, -.28, .28]], { seg: 14, rings: 9 }); heap(k, [[-.02, 2.6, .05, .16], [.06, 2.7, 0, .12]], { seg: 7, rings: 5 }); k.flex(0, 0); },
  linden: (k, v) => { pit(k); linden(k, v); }, blossom: (k, v) => { pit(k); linden(k, v, '#f7bcc8'); }, maple: (k, v) => { pit(k); linden(k, v, '#e0714a'); }, poplar: (k, v) => { pit(k); poplar(k, v); }, plane: (k, v) => { pit(k); plane(k, v); }, bare: (k, v) => { pit(k); bare(k, v); },
  lampshadeTree: k => { pit(k); trunk(k, 2.4, .12, .04); k.paint('#f3d9a0', { emis: .7, fade: [.94, 1.04] }).lathe([[1.05, 2.05], [.55, 3.35]], { seg: 18 }).paint(C.coral).lathe([[1.08, 2.02], [1.05, 2.16]], { seg: 18 }).paint(C.warm, { emis: 1 }).ball(.22, { at: [0, 2.2, 0], seg: 8, rings: 5 }); },
  bench, bikes, moped, papers, meter, bin, planter, phonebox, shelter, postbox: k => postbox(k, false), postboxHat: k => postbox(k, true),
  cafe, parasol, buckets, crates, stack, stall, sandwich, table, chair, cone, fence, mesh, pipes, cabin, loo, sand, drum, bollard, scooters, hurdle, flagpole, balloons, pinwheel, door, tub, tower, pigeon, cat,
  signal, terrace, sidecar, tram, bike: (k, v) => bike(k, { basket: v % 2 }), rack: k => bikes(k, 5),
};

const cache = new Map();
/** The packed model, made the first time it is asked for. */
export function stampOf(name, v = 0) {
  const key = name + v; let s = cache.get(key);
  if (!s) { const k = new Model(); PROPS[name](k, v); s = new Stamp(k); cache.set(key, s); }
  return s;
}
