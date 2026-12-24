// What the neighbourhood hangs out for the occasion: scaffolding, flags, lanterns, and, on some blocks,
// things that are quietly wrong. Each is one model pinned to the house that wears it.
import { Rng, hash32 } from '../../core/rng.js';
import { SWATCH } from '../../gfx/palette.js';
import { SLOT } from '../../gfx/kit.js';
import { Mason, Stock, cityInk, pack, GROUND, TOP, SHOPS, storey, bay, PART } from './mason.js';
import { TOOLS, CITY, PARTS_PLAIN } from './facade.js';

const P = PART, NET = 30, FLAG = 31, LAMP = 32, WAVE = 2;

function scaffold(k) {
  k.paint('#fff'); const xs = [-.5, -.25, 0, .25, .5];
  k.iron().as(P.IRON); for (const x of xs) for (const z of [.35, 1.3]) k.pin(x, [GROUND, TOP]).box([.07, 1.1, .07], { at: [0, .549, z], one: true });
  k.iron(false); for (let i = 0; i < 9; i++) { k.pin([-.5, .5], storey(i)).as(P.WOOD).paint('#e0b27c').box([.3, .08, 1.05], { at: [0, -.12, .83] }).iron().as(P.IRON).paint('#fff').box([.2, .05, .05], { at: [0, .95, 1.34], one: true }).iron(false); if (i % 2) k.pin([-.25, 0], storey(i)).add([[-1, 0], [1, 1]].flatMap(([e, u]) => [0, .09].map(d => ({ p: [0, u ? d : d, 1.38], n: [0, 0, 1], fit: [e < 0 ? -.25 : 0, u ? storey(i) : storey(i - 1)] }))), [0, 2, 3, 0, 3, 1], { one: true }); }
  // the net: it hangs from the top and somebody has tied up one corner
  k.as(NET).pin(0, TOP).sheet([[-.1, .2, 1.42, -.5, storey(0)], [0, .5, 1.42, .1, storey(0)], [0, .9, 1.42, .1, TOP], [-.1, .9, 1.42, -.5, TOP]], [0, 0, 1]).sheet([[0, 1.9, 1.40, .1, storey(0)], [.1, 2.6, 1.40, .5, storey(0)], [.1, .9, 1.40, .5, TOP], [0, .9, 1.40, .1, TOP]], [0, 0, 1]);
  for (const s of [-1, 1]) k.sheet((s > 0 ? [[1.42, 2.5], [.3, .2]] : [[.3, .2], [1.42, .2]]).map(([z, y]) => [s * .1, y, z, s * .5, storey(0)]).concat((s > 0 ? [.3, 1.42] : [1.42, .3]).map(z => [s * .1, .9, z, s * .5, TOP])), [s, 0, 0]);
}
function flags(k) {
  for (const [i, x] of [-.34, .02, .36].entries()) {
    k.pin(x, storey(i === 1 ? 1 : 0)).as(P.PLAIN).paint('#fff3dc').box([.06, .06, 2.1], { at: [0, 1.35, .85], rot: [-.62, 0, 0], one: true }).paint('#f2b134').ball(.09, { at: [0, 1.98, 1.72], seg: 6, rings: 4 }).paint('#fff').as(FLAG);
    // cloth hangs from the outer half of the pole, so that it faces the street's traffic
    const n = 4, V = [], T = [], g = i; for (let r = 0; r <= n; r++) for (let c = 0; c <= 1; c++) { const z = c ? 1.66 : .62, top = c ? 1.92 : 1.18; V.push({ p: [0, top - 1.75 * r / n, z], n: [1, 0, 0], uv: [c, 1 - r / n], g }); } for (let r = 0; r < n; r++) { const b = r * 2; T.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    k.flex((_, y) => Math.max(0, Math.min(1, (2 - y) / 1.8)), WAVE).add(V, T, { one: true }).flex(0, 0);
  }
}
function lanterns(k) {
  const n = 5; for (let i = 0; i < n; i++) {
    const f = (i + .5) / n - .5, y = -.42 - .42 * Math.sin(Math.PI * (i + .5) / n), a = i / n - .5, b = (i + 1) / n - .5, ya = -.15 - .42 * Math.sin(Math.PI * i / n), yb = -.15 - .42 * Math.sin(Math.PI * (i + 1) / n);
    k.pin(f, SHOPS).as(LAMP).flex(.5, WAVE).lathe([[.05, -.24], [.2, -.14], [.25, 0], [.2, .14], [.05, .24]], { at: [0, y, 1.62], seg: 7 }).flex(0, 0);
    k.iron().as(P.IRON).pin(0, SHOPS).add([{ p: [0, ya, 1.62], n: [0, 0, 1], fit: [a, SHOPS] }, { p: [0, yb, 1.62], n: [0, 0, 1], fit: [b, SHOPS] }, { p: [0, yb + .035, 1.62], n: [0, 0, 1], fit: [b, SHOPS] }, { p: [0, ya + .035, 1.62], n: [0, 0, 1], fit: [a, SHOPS] }], [0, 1, 2, 0, 2, 3], { one: true }).iron(false);
  }
  for (const s of [-1, 1]) k.iron().as(P.IRON).pin(s * .5, SHOPS).box([.05, .05, 1.65], { at: [-s * .04, -.15, .82], one: true }).iron(false);
}
/** Bit 1: a front door on the third floor. 2: a window the wrong way up. 3: a tree in a balcony. 4: a goose at home. */
function odd(k) {
  k.paint('#fff').only(1).pin(bay(1), storey(2)).as(P.TRIM).box([1.5, 2.9, .22], { at: [0, 1.45, .06], skip: 'nz' }).box([1.7, .16, .7], { at: [0, .0, .3], skip: 'nz' }).box([1.8, .18, .6], { at: [0, 2.92, .24], skip: 'nz' }).as(P.PLAIN).paint('#d9604a').box([1.02, 2.2, .06], { at: [0, 1.18, .19], skip: 'nz' }).paint('#f2c14e', { emis: .9 }).ball(.13, { at: [.62, 2.2, .34], seg: 7 }).box([.10, .10, .05], { at: [.36, 1.12, .24] }).paint('#8a6a5a').box([.9, .05, .4], { at: [0, .1, .42] }).paint('#fff');
  k.only(2).pin(bay(0), storey(1)).as(P.TRIM).box([1.6, 2.5, .16], { at: [0, 1.65, .04], skip: 'nz' }).box([1.8, .16, .36], { at: [0, 2.92, .16], skip: 'nz' }).as(P.PLAIN).paint('#6f78b8').box([1.1, 2.1, .04], { at: [0, 1.62, .13], skip: 'nz' }).paint('#fff3dc').box([.07, 2.1, .04], { at: [0, 1.62, .16], one: true }).box([1.1, .08, .04], { at: [0, 1.3, .16], one: true }).paint('#d9805f').box([1.4, .3, .34], { at: [0, 2.66, .34] }).paint('#fff', { slot: SLOT.LEAF });
  for (const x of [-.45, 0, .45]) k.ball([.26, .3, .2], { at: [x, 2.36, .34], seg: 7, rings: 5 }); k.paint('#fff', { slot: SLOT.PARTY }); for (const x of [-.5, -.15, .22, .5]) k.ball(.09, { at: [x, 2.14 - .1 * Math.abs(x), .44], seg: 6, rings: 4 });
  k.paint('#fff').only(3).pin(0, storey(1)).as(P.TRIM).box([2.8, .2, 1.3], { at: [0, .1, .62], skip: 'nz' }).as(P.RAILING).box([2.7, .95, .04], { at: [0, .65, 1.22], skip: 'ny' }).box([.04, .95, 1.2], { at: [1.34, .65, .62], skip: 'ny nz' }).box([.04, .95, 1.2], { at: [-1.34, .65, .62], skip: 'ny nz' }).as(P.PLAIN).paint('#8a6070').tube([[0, .2, .5], [.1, 1.4, .7], [-.05, 2.4, 1.15], [.1, 3.3, 1.4]], t => .17 - .08 * t, { seg: 6, sides: 6 }).paint('#fff', { slot: SLOT.LEAF, fade: [.82, 1.05] }).ball(1.15, { at: [.1, 3.9, 1.5], seg: 10, rings: 7 }).ball(.75, { at: [.95, 3.3, 1.3], seg: 9, rings: 6 }).ball(.7, { at: [-.85, 3.5, 1.5], seg: 9, rings: 6 }).ball(.6, { at: [.2, 4.9, 1.4], seg: 8, rings: 6 });
  k.paint('#fff').only(4).pin(bay(1), storey(0)).as(P.PLAIN).paint('#fffaf0').ball([.34, .27, .46], { at: [0, 1.05, .28], seg: 9, rings: 6 }).tube([[0, 1.15, .55], [0, 1.45, .72], [0, 1.85, .66]], .085, { seg: 5, sides: 6 }).ball([.12, .13, .17], { at: [0, 1.92, .72], seg: 7, rings: 5 }).paint('#f0913c').cyl(.07, .01, .24, { at: [0, 1.9, .96], rot: [Math.PI / 2, 0, 0], seg: 6 }).paint('#fff').only(0);
}

const dressInk = () => cityInk({
  name: 'dress', side: 2, uniforms: CITY, fdecl: TOOLS + PARTS_PLAIN(),
  local: 'if (limb > 1.5) { float t = uTime * 2.6 + inst.y * 30. + aFit.x * 9.; p.x += sin(t + p.y * 2.4) * flex * (.16 + .5 * abs(uWind)); p.z += sin(t * .7 + p.y * 1.7) * flex * .07 + uWind * flex * .25; }',
  surface: /* glsl */`
  int part = int(vPart + .5); vec3 dl = fwidth(vLocal) + 1e-4; vec2 du = fwidth(vUv) + 1e-4; float B = 1. + floor(vInst.x * 197.) + vFid * 5.;
  if (part == ${NET}) {                                                                        // green gauze: poles and boards show through, folds hang
    bool front = abs(vNrm.x) > .5; float u = front ? vLocal.x : vLocal.z * 1.7, pu = front ? dl.x : dl.z * 1.7, fold = vnoise(vec2(u * 1.5 + .3 * sin(vLocal.y * .5), vInst.x * 90.)), bw = vFit.x * .25;
    s.col = mix(vec3(.42, .72, .64), vec3(.30, .60, .56), smoothstep(.35, .65, fold)); s.col = mix(s.col, vec3(.72, .88, .80), smoothstep(.70, .85, fold) * .6);
    float pole = front ? strip((fract(vLocal.x / bw + .5) - .5) * bw, .05, pu) : 0., board = strip((fract((vLocal.y - vFit.y + .12) / vFit.z + .5) - .5) * vFit.z, .06, dl.y); s.col *= 1. - .20 * max(pole, board);
    s.col *= 1. - .06 * step(.5, fract(vLocal.y * 4.)) * (1. - smoothstep(.03, .08, dl.y)); s.col = mix(s.col, raw(s.col, s.n), .4); s.id = B; }
  else if (part == ${FLAG}) { float k = fract(vInst.x * 7. + vFid * .381), v = vUv.y, d = floor(k * 4.); vec3 a = swatch(15., k * 3.7), b = d < 1. ? vec3(1., .95, .86) : swatch(15., k * 3.7 + .23), m = a; s.id = B;
    if (d < 1.) m = v > .33 && v < .67 ? b : a; else if (d < 2.) m = vUv.x > .5 ? b : a; else if (d < 3.) m = length((vUv - vec2(.5, .55)) * vec2(1.05, 1.75)) < .34 ? vec3(1., .95, .86) : a; else m = v > .5 ? b : a;
    if (v < .10 && abs(fract(vUv.x * 2.) - .5) < .5 * (1. - v / .10) * .6) discard; if (any(greaterThan(abs(m - a), vec3(.01))) && dl.y < .06) s.id = B + 2.; s.col = m; s.emis = .06; }
  else if (part == ${LAMP}) { float k = fract(vInst.x * 5. + vFid * .271); s.col = mix(swatch(15., floor(k * 3.) / 7. + .01 + .3 * step(.8, k)), vec3(1., .86, .62), .18); float rib = strip((fract(vLocal.y / .09) - .5) * .09, .012, dl.y); s.col *= (1. - .18 * rib) * mix(1., .84, uNight); s.emis = .62; s.id = B; }
  else plainPart(s, part, dl, du, V);` });

const MODELS = { scaffold: [scaffold, 5], flags: [flags, 44], lanterns: [lanterns, 44], odd: [odd, 20] };
export class Dress {
  constructor() { const ink_ = dressInk(); this.stocks = {}; for (const n in MODELS) { const k = new Mason(); MODELS[n][0](k); this.stocks[n] = new Stock(k.build(), ink_, MODELS[n][1]); } this.list = Object.values(this.stocks); }
  /** Hand out what the block's scene calls for: house.wears = [[which, copy], …]. */
  dress(block, seed) {
    const R = new Rng(hash32(seed + ':dress:' + block.n)), scene = block.info.scene, wear = (h, what, bits = 0, pal) => h.wears.push([what, { s: h.s, x: h.x, ry: h.ry, y: 0, dat: [R.next(), h.dat[1], bits, h.dat[3]], fit: h.fit, win: h.win, art: h.art, pal: pal || h.pal }]);
    const party = SWATCH[SLOT.PARTY]; for (const h of block.all) h.wears = [];
    const plain = h => !['cinema', 'hall', 'tower', 'cafe'].includes(h.type);
    if (scene === 'works') { const c = block.all.filter(h => plain(h) && !h.corner && h.high > 11 && h.high < 34 && h.type !== 'brownstone'); if (c.length) { const h = R.pick(c); wear(h, 'scaffold'); if (h.type === 'loft') h.dat[2] &= ~1; if (h.type === 'brownstone') h.dat[2] = 0; } }
    if (scene === 'parade') for (const h of block.all) if (plain(h) && R.chance(.8)) wear(h, 'flags', 0, [pack(R.pick(party)), ...h.pal.slice(1)]);
    if (scene === 'market') for (const h of block.all) if (h.shops || h.type === 'hall') wear(h, 'lanterns');
    if (scene === 'zoo') { const c = block.all.filter(h => plain(h) && !['office'].includes(h.type) && h.fit[3] >= 3); [1, 4, 2, 8, 4, 1, 8, 2].forEach((bit, i) => { const h = c[(i * 3 + 1) % Math.max(1, c.length)]; if (h && !h.wears.length) wear(h, 'odd', bit); }); }
  }
  begin(base) { for (const k of this.list) k.begin(base); }
  put(h) { for (let i = 0; i < h.wears.length; i++) this.stocks[h.wears[i][0]].put(h.wears[i][1]); }
  end() { for (const k of this.list) k.end(); }
}
