// The house types: how each is built, and how one copy is measured, coloured and dressed.
import { SWATCH } from '../../gfx/palette.js';
import { SLOT } from '../../gfx/kit.js';
import { Mason, GROUND, TOP, SHOPS, storey, above, bay, PART, DEPTH, pack } from './mason.js';
import { ART } from './facade.js';

const P = PART, D = DEPTH;

// ---- pieces ------------------------------------------------------------------------------------------------
/** A cornice: a painted frieze, brackets, and a crown that leans out over the street. */
function cornice(k, { y = TOP, out = .7, high = .55, crown = .24, dy = 0, teeth = 0 } = {}) {
  k.pin([-.5, .5], y).as(P.CORNICE).paint('#fff').box([.12, high, .44], { at: [0, dy - high / 2, -.08], skip: 'nz' });
  k.as(P.TRIM).box([.3 + out * .3, crown, 5 + out], { at: [0, dy + crown / 2, out - (5 + out) / 2], skip: 'nz' });
  if (teeth) { k.iron(true, .5).paint('#e9dfe0'); for (let i = 0; i < teeth; i++) for (const sx of [-1, 1]) k.pin(bay(i), y).box([.17, high * .8, out * .62], { at: [sx * .55, dy - high * .4, out * .31 + .1], skip: 'nz py' }); k.iron(false).paint('#fff'); }
}
function chimney(k, x, z, { h = 1.5, d = 1.3, pots = 3, y = TOP, dx = .3 } = {}) {
  const at = x < 0 ? dx : -dx; k.pin(x, y).as(P.WALL).paint('#e6d6d8').box([.55, h, d], { at: [at, h / 2, z], skip: 'ny' }).as(P.TRIM).paint('#f4e6e0').box([.68, .16, d + .14], { at: [at, h, z] }).as(P.PLAIN).paint('#d9805f');
  for (let i = 0; i < pots; i++) k.cyl(.12, .095, .5, { at: [at, h + .3, z + (i - (pots - 1) / 2) * (d / pots)], seg: 6 }); k.paint('#fff');
}
/** A wooden water tank on legs: every tall roof wants one. */
function tank(k, x, y, z, s = 1) {
  k.pin(x, y).iron().as(P.IRON); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box([.09, 2.2 * s, .09], { at: [a * .85 * s, 1.1 * s, z + b * .85 * s], one: true }); k.iron(false);
  k.as(P.IRON).box([2.3 * s, .14, 2.3 * s], { at: [0, 2.2 * s, z] }).as(P.WOOD).paint('#c98f62').cyl(1.22 * s, 1.14 * s, 2.3 * s, { at: [0, 3.4 * s, z], seg: 12 }).as(P.PLAIN).paint('#8d7396').cyl(1.34 * s, .04, 1.05 * s, { at: [0, 5.05 * s, z], seg: 12 }).paint('#fff');
}
/** Two or three aerials and their stays: pen strokes against the sky. */
function aerial(k, x, y, z, h = 2.6) { k.pin(x, y).iron().as(P.IRON).box([.05, h, .05], { at: [0, h / 2, z], one: true }); for (const [dy, w] of [[-.15, 1.0], [-.45, .75], [-.75, .5]]) k.box([.04, .04, w], { at: [0, h + dy, z], one: true }); k.iron(false); }
/** The stepped, scrolled or pointed top of a gable: outline as [part of the width, metres above the roofline], from the left foot to the middle. */
function gable(k, half, thick = .4) {
  const pts = [...half, ...half.slice(0, -1).reverse().map(([f, y]) => [-f, y])].map(([f, y]) => [f, y]); const n = pts.length;
  k.as(P.GABLE).pin(0, TOP); for (let i = 0; i < half.length - 1; i++) { const [f0, y0] = half[i], [f1, y1] = half[i + 1]; if (y1 > y0 + .001) k.sheet([[0, y0, 0, f0, TOP], [0, y0, 0, -f0, TOP], [0, y1, 0, -f1, TOP], [0, y1, 0, f1, TOP]], [0, 0, 1]); }
  for (let i = 0; i < n - 1; i++) { const [f0, y0] = pts[i], [f1, y1] = pts[i + 1], flat = Math.abs(y1 - y0) < .05, up = [-(y1 - y0), (f1 - f0) * 6, 0], L = Math.hypot(...up) || 1, e = .1; k.as(flat || Math.abs(f1 - f0) > .02 ? P.TRIM : P.WALL).sheet([[0, y0, e, f0, TOP], [0, y1, e, f1, TOP], [0, y1, -thick, f1, TOP], [0, y0, -thick, f0, TOP]], up.map(v => v / L)); if (flat) k.as(P.TRIM).sheet([[0, y0 - .14, e, f0, TOP], [0, y1 - .14, e, f1, TOP], [0, y1, e, f1, TOP], [0, y0, e, f0, TOP]], [0, 0, 1]); }
}
/** A dormer: front with a window, cheeks, and a round or pointed hat. */
function dormer(k, x, y, { w = 1.2, h = 1.6, d = 1.5, z = -.12, round = true } = {}) {
  k.pin(x, y).as(P.DORMER).add([{ p: [-w / 2, 0, z], n: [0, 0, 1], uv: [-w / 2, 0] }, { p: [w / 2, 0, z], n: [0, 0, 1], uv: [w / 2, 0] }, { p: [w / 2, h, z], n: [0, 0, 1], uv: [w / 2, h] }, { p: [-w / 2, h, z], n: [0, 0, 1], uv: [-w / 2, h] }].map(v => ({ ...v, p: v.p })), [0, 1, 2, 0, 2, 3]);
  k.as(P.ROOFING).paint('#e4dcea').box([w, h, d], { at: [0, h / 2, z - d / 2 - .002], skip: 'pz nz ny py' }).as(P.TRIM).paint('#fff');
  const e = w / 2 + .14; k.slab(round ? [[-e, 0], [e, 0], [e * .86, .3], [e * .5, .52], [0, .6], [-e * .5, .52], [-e * .86, .3]] : [[-e, 0], [e, 0], [0, .62]], .5, { at: [0, h, z - .12] });
}

// ---- the types ---------------------------------------------------------------------------------------------
/** A terrace house with a stoop and a heavy cornice. Bit 1: a canted bay up the front. */
function brownstone(k) {
  k.paint('#fff').body(); cornice(k, { out: .85, high: .7, crown: .26, teeth: 3 });
  k.pin(bay(0), GROUND).as(P.TRIM).paint('#efe0dc'); for (let i = 0; i < 6; i++) k.box([1.5, .24, 1.55 - .25 * i], { at: [0, .12 + .24 * i, (1.55 - .25 * i) / 2], skip: 'ny nz' });
  for (const sx of [-1, 1]) k.as(P.WALL).paint('#f0e2e0').box([.2, 1.15, .24], { at: [sx * .84, .57, 1.52], skip: 'ny' }).box([.17, .2, 2.1], { at: [sx * .84, 1.62, .76], rot: [.77, 0, 0] }).box([.17, 1.0, 1.0], { at: [sx * .84, .5, .55], skip: 'ny nz' }).as(P.TRIM).paint('#fff').ball(.15, { at: [sx * .84, 1.28, 1.52], seg: 7 });
  k.pin(bay(0), SHOPS).as(P.TRIM).box([1.62, 3.0, .3], { at: [0, 1.5, 0], skip: 'ny nz' }).as(P.ACCENT).box([1.06, 2.2, .06], { at: [0, 1.12, .17], skip: 'ny nz' }).as(P.PLAIN).paint('#f0b765', { emis: .6 }).box([1.06, .46, .05], { at: [0, 2.52, .17], skip: 'ny nz' });
  k.paint('#fff').as(P.TRIM).box([1.95, .2, .75], { at: [0, 3.05, .3], skip: 'nz' }).slab([[-1, 0], [1, 0], [0, .5]], .5, { at: [0, 3.15, .3] });
  // the bay: two slanted sides, one of which looks at whoever comes down the street
  k.only(1).as(P.PANEL).pin(.17, [SHOPS, above(-1)]).prism([[-1.5, 0], [-.85, .85], [.85, .85], [1.5, 0]], -1.3, .001, { panel: true, open: [3], bare: true });
  k.pin(.17, above(-1)).as(P.TRIM).prism([[-1.72, 0], [-.98, 1.05], [.98, 1.05], [1.72, 0]], 0, .24).as(P.ROOFING).prism([[-1.4, 0], [-.7, .72], [.7, .72], [1.4, 0]], .24, .5).only(0);
  chimney(k, -.5, -3); chimney(k, .5, -4.6, { h: 1.2 });
}

/** Iron columns, arched windows, a fire escape (bit 1) and a tank (bit 2). */
function loft(k) {
  k.paint('#fff').body(); cornice(k, { out: 1.0, high: .85, crown: .3, teeth: 4 });
  k.pin(0, TOP).as(P.TRIM).slab([[-1.6, 0], [1.6, 0], [1.6, .5], [.9, .62], [0, 1.25], [-.9, .62], [-1.6, .5]], .35, { at: [0, .3, .55] });
  for (let i = 0; i < 7; i++) k.pin([-.5, .5], storey(i)).box([.02, .2, .34], { at: [0, .02, .1], skip: 'nz' });
  k.iron();
  for (let i = 1; i < 7; i++) {
    const zig = i % 2 ? 1 : -1; k.only(1, i).pin(-.1, storey(i)).as(P.ACCENT).paint('#b8a8b8').iron(true, .2).box([3.5, .08, 1.05], { at: [0, .3, .62] }).iron();
    for (const y of [.82, 1.28]) k.box([3.5, .035, .035], { at: [0, y, 1.13], one: true });
    for (const sx of [-1, 1]) k.box([.035, .035, 1.0], { at: [sx * 1.73, 1.28, .64], one: true }).box([.04, 1.0, .04], { at: [sx * 1.73, .8, 1.13], one: true });
    k.box([.04, 1.0, .04], { at: [0, .8, 1.13], one: true });
    k.iron(true, .2);
    // the stair starts under one end of this landing and ends on the other end of the one below
    k.pin(-.1, [storey(i - 1), storey(i)]).add([[-1.3, -1], [1.3, 1]].flatMap(([x, e]) => [.55, .98].map(z => ({ p: [x * zig, .3 * (e < 0 ? 0 : 1) + (e < 0 ? -.0001 : 0), z], n: [0, .7, .7], fit: [-.1, e < 0 ? storey(i - 1) : storey(i)] }))), zig > 0 ? [0, 1, 3, 0, 3, 2] : [0, 3, 1, 0, 2, 3], { one: true });
    k.add([[-1.3, -1], [1.3, 1]].flatMap(([x, e]) => [-.2, .12].map(dy => ({ p: [x * zig, .3 + dy - (e < 0 ? .1 : 0), 1.0], n: [0, 0, 1], fit: [-.1, e < 0 ? storey(i - 1) : storey(i)] }))), zig > 0 ? [0, 2, 3, 0, 3, 1] : [0, 3, 2, 0, 1, 3], { one: true }); k.iron();
  }
  k.iron(false).only(2).paint('#fff'); tank(k, -.12, TOP, -4.5); k.only(0); aerial(k, .3, TOP, -2.5);
}

/** A big apartment block: stone foot, brick, two setbacks with little gardens, and the tank on top. */
function apartment(k) {
  k.paint('#fff').body(); const ledge = (y, q, z, out = .32) => k.pin([-.5, .5], y).as(P.TRIM).paint('#fff').box([out - 2 * q + .001, .5, 3 + out], { at: [0, .12, z + out - (3 + out) / 2], skip: 'nz' });
  k.pin([-.5, .5], TOP).as(P.TRIM).box([.5, .34, 3.5], { at: [0, .0, -1.3], skip: 'nz' }).box([.2, .75, 3.2], { at: [0, .3, -1.5], skip: 'nz ny' });
  const step = (y0, y1, q, z) => { k.body({ y: [y0, y1], inset: q, z, depth: D + z }); k.as(P.TRIM); for (const s of [-1, 1]) k.pin(s * .5, y1).box([.02, .5, D + z], { at: [-s * (q - .06), .1, z - (D + z) / 2], skip: 'nz' }); k.pin(0, y1).sheet([[q - .1, -.15, z + .12, -.5, y1], [-q + .1, -.15, z + .12, .5, y1], [-q + .1, .35, z + .12, .5, y1], [q - .1, .35, z + .12, -.5, y1]], [0, 0, 1]); };
  step(TOP, above(2), 1.35, -1.3); step(above(2), above(3), 2.7, -2.7);
  // somebody's garden on the setback
  for (const [x, dx, r] of [[-.5, .7, .55], [.5, -.75, .7], [.5, -1.9, .42]]) k.pin(x, TOP).as(P.PLAIN).paint('#d9805f').cyl(.22, .28, .4, { at: [dx, .85, -.62], seg: 7 }).paint('#fff', { slot: SLOT.LEAF }).ball(r, { at: [dx, 1.1 + r * .8, -.62], seg: 8, rings: 5 });
  k.paint('#fff'); tank(k, .06, above(3), -5.6, 1.1); aerial(k, -.2, above(3), -4);
  // an awning's worth of canopy over the front door, and a few window boxes that hum in summer
  k.as(P.PLAIN).paint('#e9e4ea'); for (const [b, f, bit] of [[1, 2, 1], [3, 4, 1], [0, 5, 2], [2, 6, 2], [3, 1, 2], [1, 7, 1]]) k.only(bit).pin(bay(b), storey(f)).box([.72, .46, .5], { at: [0, 1.22, .22], skip: 'nz' }); k.only(0).paint('#fff');
}

/** A narrow canal house: tiled roof, hoist beam, and a stepped (bit 1), bell (bit 2) or pointed (bit 3) gable. */
function gableHouse(k) {
  k.paint('#fff').body({ roof: -1 }); const high = 3.1;
  k.only(1); gable(k, [[-.5, 0], [-.5, .75], [-.375, .75], [-.375, 1.7], [-.25, 1.7], [-.25, 2.65], [-.125, 2.65], [-.125, 3.6], [0, 3.6]]);
  k.only(2); gable(k, [[-.5, 0], [-.5, .5], [-.42, .62], [-.35, 1.0], [-.29, 1.7], [-.24, 2.3], [-.23, 2.65], [-.17, 3.1], [-.09, 3.38], [0, 3.48]]);
  k.only(3); gable(k, [[-.5, 0], [-.5, .3], [0, 3.7]]); k.only(0);
  k.as(P.TILES).sheet([[0, .1, -.3, .5, TOP], [0, .1, -D, .5, TOP], [0, high, -D, 0, TOP], [0, high, -.3, 0, TOP]], [.72, .69, 0], [[0, 0], [D, 0], [D, 4], [0, 4]]).sheet([[0, .1, -D, -.5, TOP], [0, .1, -.3, -.5, TOP], [0, high, -.3, 0, TOP], [0, high, -D, 0, TOP]], [-.72, .69, 0], [[D, 0], [0, 0], [0, 4], [D, 4]]);
  k.pin(0, TOP).as(P.WOOD).paint('#8a6070').box([.16, .2, 1.3], { at: [0, 2.72, .55] }).iron().as(P.IRON).box([.03, .5, .03], { at: [0, 2.4, 1.05], one: true }).iron(false).paint('#fff');
  k.pin(-.28, TOP).as(P.WALL).box([.6, 2.4, .7], { at: [0, 2.2, -2.6] }).as(P.TRIM).box([.74, .14, .84], { at: [0, 3.4, -2.6] }).as(P.PLAIN).paint('#d9805f').cyl(.13, .1, .45, { at: [-.14, 3.7, -2.6], seg: 6 }).cyl(.13, .1, .45, { at: [.16, 3.7, -2.6], seg: 6 }).paint('#fff');
}

/** Pale stone, tall windows, a balcony, and a slate roof with dormers. Bits 1 and 2: a round corner turret at the right or left end. */
function mansard(k) {
  k.paint('#fff').body({ roof: -1 }); cornice(k, { out: .5, high: .3, crown: .2 }); const h = 3.1, b = 1.15;
  k.as(P.TILES).sheet([[0, .2, .05, -.5, TOP], [0, .2, .05, .5, TOP], [0, h, -b, .5, TOP], [0, h, -b, -.5, TOP]], [0, .37, .93], [[0, 0], [8, 0], [8, 3.2], [0, 3.2]]);
  k.as(P.ROOFING).sheet([[0, h, -b, -.5, TOP], [0, h, -b, .5, TOP], [0, h + .7, -6, .5, TOP], [0, h + .7, -6, -.5, TOP]], [0, 1, .1]);
  for (const s of [-1, 1]) k.pin(s * .5, TOP).as(P.WALL).paint('#ece0e2').sheet(s > 0 ? [[0, 0, .1, .5, TOP], [0, 0, -D, .5, TOP], [0, h + .3, -D, .5, TOP], [0, h + .3, -b, .5, TOP]] : [[0, 0, -D, -.5, TOP], [0, 0, .1, -.5, TOP], [0, h + .3, -b, -.5, TOP], [0, h + .3, -D, -.5, TOP]], [s, 0, 0]);
  k.paint('#fff'); for (let i = 0; i < 5; i++) dormer(k, bay(i), TOP, { h: 1.55, round: i % 2 === 0 });
  chimney(k, .5, -3.4, { h: h + 1.9, d: 2.2, pots: 5 }); chimney(k, -.5, -4.2, { h: h + 1.5, d: 1.6, pots: 4 });
  // the balcony along the first floor
  k.pin([-.5, .5], storey(0)).as(P.TRIM).box([-.3, .16, .75], { at: [0, .02, .36], skip: 'nz' }).as(P.RAILING).box([-.36, .86, .04], { at: [0, .53, .68], skip: 'ny' }); for (const s of [-1, 1]) k.pin(s * .5, storey(0)).box([.04, .86, .66], { at: [-s * .18, .53, .36], skip: 'ny nz' });
  for (const [bit, s] of [[1, 1], [2, -1]]) k.only(bit).pin(s * .5, [SHOPS, TOP]).as(P.PANEL).drum(1.45, -.001, .9, { at: [-s * .85, 0, -.75], seg: 14 }).pin(s * .5, SHOPS).as(P.TRIM).cyl(.35, 1.5, 1.1, { at: [-s * .85, -.55, -.75], seg: 14 }).pin(s * .5, TOP).cyl(1.62, 1.75, .26, { at: [-s * .85, .95, -.75], seg: 14 }).as(P.ROOFING).lathe([[1.7, 0], [1.42, .5], [1.05, 1.5], [.55, 2.9], [.08, 4.3]], { at: [-s * .85, 1.05, -.75], seg: 14 }).as(P.TRIM).ball(.17, { at: [-s * .85, 5.45, -.75], seg: 7 });
  k.only(0);
}

/** Mid-century offices: ribbons of glass under sun shades, a tiled stair tower (bit 1), a thin lid of a roof. */
function office(k) {
  k.paint('#fff').body(); for (let i = 0; i < 9; i++) k.pin([-.5, .5], storey(i)).as(P.TRIM).box([.001, .12, .75], { at: [0, .0, .24], skip: 'nz' });
  k.body({ y: [TOP, TOP], dy: [0, 1.15], z: -1.1, inset: .9, front: P.GLASS, ends: P.GLASS, roof: -1 });
  k.pin([-.5, .5], TOP).as(P.TRIM).box([.9, .26, 7], { at: [0, 1.25, -2.95] }).box([.001, .3, .3], { at: [0, .1, .0], skip: 'nz' });
  k.only(1).pin(.5, [GROUND, TOP]).as(P.ACCENT).box([2.1, 3.4, 5], { at: [-1.0, 1.699, -2.05], skip: 'ny nz' }).pin(.5, TOP).as(P.TRIM).box([2.3, .2, 5.2], { at: [-1.0, 3.4, -2.05], skip: 'nz' }).only(0);
  aerial(k, -.25, TOP, -3.5, 4.4);
}

/** A glass tower on a two-storey foot, with a slanted top and a mast. */
function tower(k) {
  k.paint('#fff').body({ y: [GROUND, storey(1)] }); k.pin([-.5, .5], storey(1)).as(P.TRIM).box([.2, .3, 3], { at: [0, .05, -1.4], skip: 'nz' });
  const z = -1.7, b = -8.7, q = .8, h = 4.6; k.body({ y: [storey(1), TOP], z, inset: q, depth: z - b, roof: -1 });
  k.as(P.GLASS).sheet([[q, 0, z, -.5, TOP], [-q, 0, z, .5, TOP], [-q, h, b, .5, TOP], [q, h, b, -.5, TOP]], [0, .9, .42]).sheet([[-q, 0, z, .5, TOP], [-q, 0, b, .5, TOP], [-q, h, b, .5, TOP]], [1, 0, 0]).sheet([[q, 0, b, -.5, TOP], [q, 0, z, -.5, TOP], [q, h, b, -.5, TOP]], [-1, 0, 0]);
  k.pin(.12, TOP).as(P.TRIM).box([.26, 5.4, .26], { at: [0, h + 1.4, b + 1.6], one: true }).box([.12, 3, .12], { at: [0, h + 5.4, b + 1.6], one: true }).as(P.PLAIN).paint('#ff7a66', { emis: 1 }).ball(.22, { at: [0, h + 7, b + 1.6], seg: 7 }).paint('#fff');
  for (const x of [.8, 2.4]) k.pin(-.5, storey(1)).as(P.PLAIN).paint('#fff', { slot: SLOT.LEAF }).ball(.62, { at: [x, .85, -.8], seg: 8, rings: 5 }).paint('#fff');
}

/** The picture house: stepped front, fins, a canopy with chasing bulbs, and a tall blade sign. */
function cinema(k) {
  k.paint('#fff').body(); k.pin([-.5, .5], TOP).as(P.TRIM).box([.12, .22, .5], { at: [0, .05, -.1], skip: 'nz' });
  for (const [w, h] of [[8.2, .9], [5.8, 1.9], [3.6, 3.0]]) k.pin(0, TOP).as(P.WALL).box([w, h, .5], { at: [0, h / 2, -.26], skip: 'ny nz' }).as(P.TRIM).box([w + .12, .2, .64], { at: [0, h + .08, -.26], skip: 'nz' });
  for (const x of [-1.15, 1.15]) k.pin(0, [SHOPS, TOP]).as(P.TRIM).box([.24, 3.7, .5], { at: [x, 1.849, .24], skip: 'ny nz' });
  const plan = (e, z) => [[-4.2 - e, 0], [-2.9 - e * .6, z + e], [2.9 + e * .6, z + e], [4.2 + e, 0]], u = o => ({ open: [3], ...o });
  k.pin(0, SHOPS).as(P.PLAIN).paint('#fff4dc', { emis: 1.16 }).prism(plan(0, 2.3), -1.72, -.62, u()).paint('#ffd694', { emis: .95 }).prism(plan(-.05, 2.2), -1.98, -1.95, u());
  k.as(P.BULBS).paint('#fff').prism(plan(.12, 2.3), -1.94, -1.72, u()).prism(plan(.12, 2.3), -.62, -.40, u());
  // the blade: faces along the street, bulbs all round
  const y0 = 1.0, y1 = 9.6, z0 = .55, z1 = 2.05; k.as(P.ACCENT).box([.38, y1 - y0, z1 - z0], { at: [0, (y0 + y1) / 2, (z0 + z1) / 2] }).cyl(.75, .75, .38, { at: [0, y1, 1.3], rot: [0, 0, Math.PI / 2], seg: 18 }).as(P.BULBS);
  for (const s of [-1, 1]) for (const z of [z0 + .02, z1 - .24]) k.add([[y0, z], [y0, z + .22], [y1, z + .22], [y1, z]].map(([y, zz]) => ({ p: [s * .2, y, zz], n: [s, 0, 0], uv: [y, zz - z] })), s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  k.add([[-.11, y0], [.11, y0], [.11, y1], [-.11, y1]].map(([x, y]) => ({ p: [x, y, z1 + .01], n: [0, 0, 1], uv: [y, x + .11] })), [0, 1, 2, 0, 2, 3]).as(P.TRIM).box([.1, .1, .6], { at: [0, 2.2, .25] }).box([.1, .1, .6], { at: [0, 7.4, .25] });
}

/** The market hall: three arches, a curved gable with a clock, and a lantern on the roof. */
function hall(k) {
  k.paint('#fff').body({ roof: -1 }); const h = 3.0, z1 = -4.45;
  k.as(P.TILES).sheet([[0, .1, -.4, -.5, TOP], [0, .1, -.4, .5, TOP], [0, h, z1, .5, TOP], [0, h, z1, -.5, TOP]], [0, .85, .52], [[0, 0], [12, 0], [12, 5.5], [0, 5.5]]);
  for (const s of [-1, 1]) k.as(P.WALL).sheet(s > 0 ? [[-.02, 0, 0, .5, TOP], [-.02, 0, 2 * z1, .5, TOP], [-.02, h, z1, .5, TOP]] : [[.02, 0, 2 * z1, -.5, TOP], [.02, 0, 0, -.5, TOP], [.02, h, z1, -.5, TOP]], [s, 0, 0]);
  k.pin([-.5, .5], TOP).as(P.TRIM).box([.4, .3, .8], { at: [0, .05, .05], skip: 'nz' });
  for (const x of [-.5, -.1667, .1667, .5]) k.pin(x, [GROUND, TOP]).as(P.WALL).box([.8, 1.3, .36], { at: [x === -.5 ? .3 : x === .5 ? -.3 : 0, .649, .1], skip: 'ny nz' }).pin(x, TOP).as(P.TRIM).box([1.0, .22, .6], { at: [x === -.5 ? .3 : x === .5 ? -.3 : 0, 1.35, .08] }).ball(.3, { at: [x === -.5 ? .3 : x === .5 ? -.3 : 0, 1.75, .08], seg: 8 });
  const arc = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; arc.push([2.15 * Math.cos(a), .2 + 2.3 * Math.sin(a)]); }
  k.pin(0, TOP).as(P.WALL).slab([...arc], .5, { at: [0, .1, -.1] }).as(P.TRIM).slab(arc.map(([x, y]) => [x * 1.12, y * 1.08]), .36, { at: [0, .1, -.24] });
  k.as(P.PLAIN).paint('#fff8e6', { emis: .8 }).cyl(.82, .82, .1, { at: [0, 1.42, .19], rot: [Math.PI / 2, 0, 0], seg: 20 }).paint('#3a2a4a').box([.07, .52, .04], { at: [.13, 1.62, .27], rot: [0, 0, -.6], one: true }).box([.06, .66, .04], { at: [-.24, 1.6, .27], rot: [0, 0, .95], one: true }).paint('#fff');
  k.pin(0, TOP).as(P.PLAIN).paint('#fff3dc').box([2.4, 1.5, 2.4], { at: [0, h + .5, z1] }).as(P.ROOFING).paint('#fff').cyl(2.1, .1, 1.7, { at: [0, h + 2.1, z1], seg: 4, rot: [0, Math.PI / 4, 0] }).iron().as(P.IRON).box([.06, 1.4, .06], { at: [0, h + 3.5, z1], one: true }).iron(false);
  k.as(P.PLAIN).paint('#f2c14e').slab([[-.75, .05], [-.95, .32], [-.7, .24], [-.2, .36], [.35, .3], [.62, .1], [.35, -.12], [-.2, -.16], [-.7, -.02], [-.95, -.14]], .07, { at: [0, h + 4.2, z1], rot: [0, -1.1, 0] }).paint('#fff');
}

/** Where it all begins: a low house on the corner with an open cup on its roof. */
function cafe(k) {
  k.paint('#fff').body(); cornice(k, { out: .55, high: .4, crown: .22, teeth: 5 });
  k.as(P.GABLE).pin(0, TOP); const g = [[-2.9, 0], [-2.9, .5], [-2.4, .7], [-1.9, 1.3], [-1.6, 2.1], [-1.1, 2.7], [0, 2.95], [1.1, 2.7], [1.6, 2.1], [1.9, 1.3], [2.4, .7], [2.9, .5], [2.9, 0]].reverse();
  k.as(P.WALL).slab(g, .4, { at: [0, .2, -.02] }).as(P.TRIM).slab(g.map(([x, y]) => [x * 1.06, y * 1.05 + (y > 0 ? .06 : 0)]), .3, { at: [0, .2, -.12] });
  // the cup: no lid
  const X = 3.6, Z = -2.4; k.pin(0, TOP).iron().as(P.IRON); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box([.09, 1.0, .09], { at: [X + a * .8, .6, Z + b * .8], one: true }); k.iron(false);
  k.as(P.PLAIN).paint('#fff6e6', { emis: .55 }).cyl(1.7, 1.45, .16, { at: [X, 1.15, Z], seg: 20 }).lathe([[.62, 0], [.95, .25], [1.18, .9], [1.25, 1.75]], { at: [X, 1.24, Z], seg: 18 }).paint('#d9604a', { emis: .4 }).lathe([[1.135, .66], [1.205, 1.06]], { at: [X, 1.24, Z], seg: 18 }).paint('#5a3020').cyl(1.2, 1.2, .02, { at: [X, 2.9, Z], seg: 18 }).paint('#fff6e6', { emis: .55 }).torus(.42, .11, { at: [X, 2.18, Z + 1.45], rot: [0, 0, Math.PI / 2], seg: 14, tube: 6 });
  k.paint('#fff');
}

export const MODELS = { brownstone, loft, apartment, gable: gableHouse, mansard, office, tower, cinema, hall, cafe };
/** Which of the three wall paintings (facade.js) a type is drawn with. */
export const INK = { office: 'modern', tower: 'modern', cinema: 'show', hall: 'show' };
export function model(name) { const k = new Mason(); MODELS[name](k); return k.build(); }

// ---- how a copy is measured and coloured ---------------------------------------------------------------------
const wall = i => SWATCH[SLOT.WALL][i], trim = i => SWATCH[SLOT.TRIM][i], door = i => SWATCH[SLOT.DOOR][i], blind = i => SWATCH[SLOT.AWNING][i];
const SLATE = ['#8089b8', '#6f80ab', '#8b83b4', '#7f9fb0'], TILE = ['#dd7560', '#cf6a55', '#c8627a', '#d98a5c'], COPPER = ['#86bfa8', '#7ab5ac'];
const look = (walls, trims, accents, roofs) => ({ walls, trims, accents, roofs });
/** For each type: width range, storeys range, colours, and the numbers its painting needs. R is the block's Rng, H the storeys the skyline asks for. */
export const TYPES = {
  brownstone: { w: [5.6, 6.6], n: [3, 4], pal: look([6, 14, 1, 11, 10].map(wall), [1, 0, 3].map(trim), [0, 1, 2, 4, 5].map(door), SLATE), eaves: 9, shops: false,
    make: (R, o) => ({ fit: [o.w, 1.5, 3.3, o.n], win: [3, .52, .75, 2.72], art: [R.chance(.4) ? 2 : 0, 3, 1 + 16, ART.NOBLE | (R.chance(.5) ? ART.BRICK : 0) | (R.chance(.6) ? ART.BOXES : 0)], bits: R.chance(.6) ? 1 : 0 }) },
  loft: { w: [8.2, 10.4], n: [4, 6], pal: look([1, 3, 7, 5, 13, 6, 12].map(wall), [0, 2, 1].map(trim), [1, 2, 5, 0].map(door), SLATE), eaves: 10, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.3, 3.85, o.n], win: [Math.round(o.w / 2.2), .80, .5, 3.3], art: [R.chance(.7) ? 1 : 2, 0, R.pick([2 + 8 + 64, 2 + 24, 3 + 16]), ART.PIERS | ART.BRICK | (R.chance(.4) ? ART.DARKSASH : 0)], bits: (R.chance(.65) ? 1 : 0) + (R.chance(.45) ? 2 : 0) }) },
  apartment: { w: [10, 12], n: [7, 10], pal: look([13, 0, 14, 6, 2, 8, 11].map(wall), [0, 1, 5].map(trim), [1, 0, 4, 2].map(door), SLATE), eaves: 3, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.6, 3.1, o.n], win: [Math.round(o.w / 2.5), .62, .75, 2.45], art: [0, R.pick([2, 1, 4]), R.pick([1 + 16, 2 + 16, 3 + 32]), ART.BRICK | ART.QUOINS | (R.chance(.5) ? ART.BELTS : 0)], bits: 1 + 2 * R.int(2) }) },
  gable: { w: [4.6, 5.8], n: [2, 4], pal: look([8, 3, 2, 5, 4, 9, 11, 0, 12].map(wall), [0, 2, 4].map(trim), [0, 1, 2, 3, 4].map(door), TILE), eaves: 0, shops: true,
    make: (R, o) => ({ fit: [o.w, 3.7, 3.0, o.n], win: [2, .52, .7, 2.4], art: [R.chance(.3) ? 2 : 0, R.pick([0, 2, 1]), R.pick([2 + 64, 3 + 32, 2 + 16]), (R.chance(.7) ? ART.SHUTTERS : 0) | ART.BOXES | (R.chance(.5) ? ART.BRICK : 0)], bits: R.pick([1, 1, 2, 4]) }) },
  mansard: { w: [6.8, 9.6], n: [3, 5], pal: look([7, 2, 15, 0, 13, 8].map(wall), [0, 2, 3].map(trim), [2, 0, 5, 4].map(door), SLATE.concat(COPPER)), eaves: 5, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.0, 3.3, o.n], win: [Math.round(o.w / 2.05), .52, .28, 2.72], art: [R.chance(.35) ? 2 : 0, R.pick([1, 3, 4]), 2 + 64, (R.chance(.45) ? ART.SHUTTERS : 0) | ART.QUOINS | (R.chance(.5) ? ART.BELTS : 0)], bits: o.corner ? (o.side > 0 ? 1 : 2) : 0 }) },
  office: { w: [9.5, 12], n: [5, 8], pal: look([15, 7, 5, 12, 2].map(wall), [0, 2].map(trim), [0, 3, 1, 2].map(door), [blind(2), blind(1), blind(3), blind(0)]), eaves: 0, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.5, 3.35, o.n], win: [R.range(1.3, 1.7), 0, .95, 2.75], art: [R.chance(.6) ? 0 : 2, 0, 0, 0], bits: R.chance(.7) ? 1 : 0 }) },
  tower: { w: [8, 9.6], n: [13, 19], pal: look(['#cfd6ea', '#d6cfe6', '#c4dbe0'], [2, 0].map(trim), [0, 2].map(door), ['#6fa6c8', '#8f9bd0', '#79b8b4']), eaves: 0, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.6, 3.4, o.n], win: [R.range(1.25, 1.5), 0, 0, 0], art: [1, 0, 0, 0], bits: 0 }) },
  cinema: { w: [12, 12.6], n: [4, 4], pal: look([8, 0, 3, 13].map(wall), ['#fff6e4'], ['#a83f4b', '#2f6f73', '#3d4a7a'], SLATE), eaves: 0, shops: false,
    make: (R, o) => ({ fit: [o.w, 5.6, 2.0, 4], win: [1, 0, 0, 0], art: [0, 0, 0, 0], bits: 0 }) },
  hall: { w: [12, 13], n: [3, 3], pal: look([6, 1, 14].map(wall), ['#fff0d6'], ['#2f6f73', '#7a4a6c'], COPPER), eaves: 0, shops: false,
    make: (R, o) => ({ fit: [o.w, 5.6, 1.0, 3], win: [1, 0, 0, 0], art: [1, 0, 0, 0], bits: 0 }) },
  cafe: { w: [12, 12], n: [2, 2], pal: look(['#f4c9a0'], ['#fff6e4'], ['#d9604a'], TILE), eaves: 5, shops: true,
    make: (R, o) => ({ fit: [o.w, 4.0, 3.2, 2], win: [5, .55, .7, 2.5], art: [2, 1, 2 + 64, ART.BOXES | ART.BRICK], bits: 0 }) },
};

/** One copy, ready for Stock.put. o: { type, w, n, side, s (its middle), seed, phase, corner, colours } */
export function house(R, o) {
  const T = TYPES[o.type], m = T.make(R, o), P_ = T.pal, c = o.colours || [R.pick(P_.walls), R.pick(P_.trims), R.pick(P_.accents), R.pick(P_.roofs)];
  return { type: o.type, side: o.side, s: o.s, w: o.w, x: o.side * 6.5, y: 0, ry: -o.side * Math.PI / 2, dat: [o.seed, o.phase, m.bits, T.eaves * 10], fit: m.fit, win: m.win, art: m.art, pal: c.map(h => pack(h)), high: m.fit[1] + m.fit[2] * m.fit[3], shops: T.shops, colours: c };
}
