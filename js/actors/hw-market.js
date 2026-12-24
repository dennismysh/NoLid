// Things that hang across the street, and things that are sold in it. See hw-works.js for the conventions.
import { SLOT } from '../gfx/kit.js';
import { PropKit, C } from './hw-kit.js';
import { MOVE, PAINT, LAMP } from './hw-ink.js';

const { FLY, ROCK, SWING, SHEET, WASHING, CLING } = MOVE;

/** Cloth between two poles, in good spirits. Lets go at one end if you forget to duck. */
export function banner() {
  const k = new PropKit(), W = 4.72, low = 1.13, height = x => 1.40 - .17 * (1 - (x / 2.36) ** 2);
  const loose = (x, y) => Math.min(1, (1 - .8 * Math.abs(x / 2.36) ** 3) * (.30 + 1.0 * Math.max(0, 1 - (y - low) / 1.35)));
  k.part({ move: SHEET, flex: loose }, () => {
    k.paint('#fff', { slot: SLOT.PARTY }).print('banner', () => k.cloth([W, 1], [26, 5], { warp: (x, y) => [x, low + (y + .5) * height(x)] }));
    k.paint(C.coral, { as: PAINT.STRIPE, arg: .36 }).cloth([W, 1], [26, 1], { at: [0, 0, .02], warp: (x, y) => [x, low + (y + .5) * .15] }).tube(Array.from({ length: 13 }, (_, i) => [-2.4 + i * .4, low + .005, .01]), .035, { seg: 24, sides: 5 });
    k.paint(C.cream).tube(Array.from({ length: 9 }, (_, i) => { const x = -2.36 + i * .59; return [x, low + height(x), 0]; }), .022, { seg: 16, sides: 4 });
  });
  k.mirror(() => {
    k.paint(C.iron, { as: PAINT.THIN }).bar([2.36, low + 1.40, 0], [2.68, 2.72, 0], .012).bar([2.38, low, 0], [2.68, low + .02, 0], .012);
    k.paint(C.cream, { as: PAINT.THIN }).cyl(.045, .04, 2.9, { at: [2.70, 1.45, 0], seg: 7, open: true }); k.paint(C.coral, { as: PAINT.THIN }).ball(.085, { at: [2.70, 2.95, 0], seg: 9, rings: 6 });
    k.paint(C.clay).cyl(.15, .20, .26, { at: [2.72, .13, 0], seg: 10 }); k.paint(C.leaf).ball([.20, .15, .20], { at: [2.72, .33, 0], seg: 8, rings: 5 });
  });
  return k;
}

const lineAt = x => 2.24 - .11 * (1 - (x / 2.6) ** 2);
/** The week's washing, with one odd sock. The long johns get attached to people. */
export function laundry() {
  const k = new PropKit();
  k.paint(C.ink, { as: PAINT.THIN }).tube([-2.66, -1.7, -.8, 0, .8, 1.7, 2.66].map(x => [x, lineAt(x), 0]), .012, { seg: 18, sides: 4 });
  k.mirror(() => {                                           // the props, and a string to a flower pot on the pavement
    k.paint(C.wood, { as: PAINT.THIN }).bar([2.76, 0, .02], [2.62, 2.38, 0], .038, { seg: 6 }).bar([2.64, 2.18, 0], [2.74, 2.42, 0], .024, { seg: 5 });
    k.paint(C.ink, { as: PAINT.THIN }).bar([2.64, 2.24, 0], [3.42, .24, 0], .011); k.paint(C.clay).cyl(.11, .15, .22, { at: [3.42, .25, 0], seg: 9 }); k.paint(C.rose).ball([.13, .12, .13], { at: [3.42, .43, 0], seg: 8, rings: 5 });
  });
  const hang = (x, h, rnd, fn, move = WASHING) => { const y = lineAt(x); k.part({ move, at: [x, y, 0], rnd, flex: (_, q) => Math.min(1, Math.max(0, (y - q) / h) ** 1.2) }, () => fn(y)); };
  const peg = (x, z = .012) => k.paint(C.wood).box([.035, .10, .045], { at: [x, lineAt(x) - .015, z], one: true });
  const sheet = (x, w, rnd, paint, trim) => {
    const h = lineAt(x) - 1.11; hang(x, h, rnd, y => {
      paint(); k.cloth([w, h], [6, 5], { at: [x, y - h / 2, 0] });
      trim(); for (const q of [.045, .20]) k.cloth([w, q < .1 ? .09 : .035], [6, 1], { at: [x, y - h + q, .006] });
    }); peg(x - w * .44); peg(x + w * .44);
  };
  sheet(-1.78, 1.24, 0, () => k.paint(C.cream), () => k.paint(C.coral));
  sheet(1.74, 1.28, .0, () => k.paint('#fff', { slot: SLOT.UMBRELLA }), () => k.paint(C.cream));
  hang(-.70, 1.02, .37, y => k.paint('#fff', { slot: SLOT.TOP }).print('shirt', () => k.cloth([.88, 1.03], [5, 5], { at: [-.70, y - .505, .004] }), PAINT.CUT)); peg(-.92, .02); peg(-.48, .02);
  hang(.12, 1.04, .61, y => k.paint(C.coral).print('johns', () => k.cloth([.66, 1.07], [4, 7], { at: [.12, y - .525, .008] }), PAINT.CUT), CLING); peg(-.02, .02); peg(.26, .02);
  hang(.64, .52, .13, y => k.paint(C.teal).print('sock', () => k.cloth([.29, .48], [2, 3], { at: [.64, y - .23, .004] }), PAINT.CUT)); peg(.61, .02);
  hang(.95, .52, .83, y => k.paint(C.marigold).print('sock', () => k.cloth([.29, .48], [2, 3], { at: [.95, y - .23, .004] }), PAINT.CUT)); peg(.92, .02);
  return k;
}

/** Striped canvas on a pole. n stripes, scalloped hem. */
function parasol(k, y, R, n) {
  const H = R * .52, stripes = { slot: SLOT.UMBRELLA, as: PAINT.AWNING, arg: n };
  k.paint('#fff', stripes).remap((u, v) => [u, 2 + v], () => k.lathe([[R, y], [R * .62, y + H * .55], [R * .06, y + H]], { seg: n * 2 }));
  k.remap((u, v) => [u, (v - y + .15) / .10], () => k.lathe([[R * 1.005, y - .15], [R, y]], { seg: n * 3 }));
  k.paint(C.cream).ball(.045, { at: [0, y + H + .02, 0], seg: 7, rings: 5 });
}

/** Pretzels, buns, something hot. Not coffee. It has been asked before. */
export function cart() {
  const k = new PropKit(), body = { slot: SLOT.AWNING };
  k.mirror(() => k.wheel(.36, .08, .62, -.12, 16)); k.paint(C.iron).cyl(.03, .03, 1.2, { at: [0, .36, -.12], rot: [0, 0, Math.PI / 2], seg: 6 });
  k.paint('#fff', body).rbox([1.06, .56, 1.60], .06, { at: [0, .70, 0], faces: true }); k.paint(C.wood).rbox([1.24, .06, 1.80], .025, { at: [0, 1.0, 0], seg: 1 });
  k.paint(C.oak).mirror(() => k.bar([.42, .44, .62], [.46, 0, .72], .035, { square: true }));
  k.paint(C.cream).sign('nocoffee', [.92, .48], { at: [0, .70, .806] });
  // on the counter: a pot of something steaming, buns under a dome, pretzels on a rail
  k.paint(C.steel).cyl(.15, .15, .22, { at: [-.36, 1.14, .52], seg: 11 }).cyl(.165, .165, .03, { at: [-.36, 1.255, .52], seg: 11 }); k.paint(C.coral).ball(.03, { at: [-.36, 1.29, .52], seg: 6, rings: 4 });
  for (let i = 0; i < 4; i++) k.part({ move: MOVE.PUFF, at: [-.36, 1.34, .52], v: [.42, .62, 1.1], rnd: i / 4 }, () => k.paint('#fffdf6', { as: PAINT.THIN }).ball([.085, .06, .07], { at: [-.36, 1.34, .52], seg: 7, rings: 5 }));
  [[.10, .62], [.36, .62], [.23, .42], [.23, .55]].forEach(([x, z], i) => k.part({ move: FLY, at: [x, i === 3 ? 1.20 : 1.08, z], v: [x * 3, 4 + i, .9], rnd: .13 + i * .21 }, () => k.paint('#e6a45a').ball([.115, .08, .10], { at: [x, i === 3 ? 1.18 : 1.075, z], seg: 9, rings: 5 })));
  k.paint(C.cream).cyl(.028, .028, 1.12, { at: [0, 1.55, -.15], seg: 7, open: true }); k.paint(C.brass).bar([-.46, 1.60, -.06], [.46, 1.60, -.06], .018);
  const pretzel = []; for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2; pretzel.push([.060 * (Math.sin(t) + 2 * Math.sin(2 * t)) * .72, .060 * (Math.cos(t) - 2 * Math.cos(2 * t)) * .72, -.018 * Math.sin(3 * t)]); }     // a trefoil knot: the only honest pretzel
  for (const x of [-.30, 0, .30]) k.part({ move: SWING, at: [x, 1.60, -.04], v: [.10, 3 + x] }, () => k.paint('#b8703a').tube(pretzel, .026, { at: [x, 1.46, -.03], closed: true, seg: 40, sides: 5 }));
  k.part({ move: ROCK, at: [0, 1.0, -.15], v: [.28, .22, 2.4] }, () => k.group({ at: [0, 0, -.15] }, () => parasol(k, 2.02, .70, 10)));
  return k;
}

/** Oranges, piled the way Kepler said was best. The price is how much of the pile is orange. */
export function stall() {
  const k = new PropKit();
  k.paint(C.oak); for (const x of [-1.46, 1.46]) { k.box([.08, 2.02, .08], { at: [x, 1.01, .94], one: true }).box([.08, 2.5, .08], { at: [x, 1.25, -.98], one: true }); }
  k.paint(C.wood).box([2.96, .07, 1.70], { at: [0, .90, .04], rot: [.22, 0, 0], one: true }); k.paint('#fff', { slot: SLOT.AWNING, as: PAINT.AWNING, arg: 17 }).remap((u, v) => [u, v / .18], () => k.card([2.98, .70], { at: [0, .40, .97] })); k.paint(C.wood).box([3.06, .12, .06], { at: [0, .72, .99], one: true });
  const pile = (x0, colour, r, nx, seed) => {                // a cannonball stack, leaving out the ones nobody can see
    let n = 0; for (let level = 0; level < 4; level++) for (let j = 0; j < 4 - level; j++) for (let i = 0; i < nx - level; i++) {
      if (!(j === 3 - level || i === 0 || i === nx - level - 1) || (j === 0 && level < 2)) continue; const x = x0 + (i - (nx - level - 1) / 2) * r * 2.04, z = .02 + (j - (3 - level) / 2) * r * 2.04 + .02, y = 1.0 + r * .7 + level * r * 1.44 - (z - .04) * .22, f = (n++ * .618 + seed) % 1;
      k.fruit(x, y, z, r, f, [(f - .5) * 5 - x * .6, 1.2 + 3.4 * ((f * 5) % 1), .42 * ((f * 7) % 1) - .16], colour);   // over the counter, toward you
    }
  };
  pile(-.98, '#ffd34f', .092, 5, .1); pile(0, C.orange, .118, 5, .5); pile(1.0, '#ef6a55', .092, 5, .8);
  k.part({ move: ROCK, at: [.12, 1.4, .1], v: [.5, .3, 3] }, () => { k.paint(C.oak).box([.03, .36, .02], { at: [.10, 1.62, .02], one: true }); k.paint(C.cream).sign('price', [.46, .345], { at: [.10, 1.80, .045] }).box([.48, .365, .03], { at: [.10, 1.80, .025], one: true }); });
  k.paint('#fff', { slot: SLOT.AWNING, as: PAINT.AWNING, arg: 11 });                                 // the awning, and its hem
  k.remap((u, v) => [u, 2 + v], () => k.cloth([3.1, 2.10], [11, 3], { at: [0, 2.30, .05], rot: [-Math.PI / 2 + .26, 0, 0] }));
  k.part({ move: ROCK, at: [0, 2.05, 1.06], v: [0, .8, 2.6] }, () => k.remap((u, v) => [u, v * 1.7], () => k.cloth([3.1, .28], [22, 1], { at: [0, 1.90, 1.068] })));
  k.paint(C.oak).box([3.12, .06, .06], { at: [0, 2.56, -.98], one: true });
  k.part({ move: SWING, at: [1.02, 1.98, .85], v: [.08, 2.1] }, () => { k.paint('#ffd34f'); for (let i = 0; i < 5; i++) k.tube([[1.02, 1.78, .85], [1.02 + (i - 2) * .055, 1.66, .90], [1.02 + (i - 2) * .075, 1.50, .87]], t => .034 * Math.sin(Math.PI * (.12 + t * .76)), { seg: 5, sides: 5 }); k.paint(C.oak).cyl(.02, .02, .22, { at: [1.02, 1.86, .85], seg: 5 }); });
  return k;
}

/** Two and two, and as many oranges as will fit. They have been waiting for this. */
export function crates() {
  const k = new PropKit(), H = .245;
  const crate = (x, y, turn, rnd) => k.group({ at: [x, y, 0], rot: [0, turn, 0] }, () => {
    const board = (at, size, rot, r) => k.part({ move: FLY, at, v: [at[0] * 5 + x * 1.5, 2.6 + 3.5 * ((r * 7) % 1), .55 + .5 * r], rnd: r }, () => k.paint(C.wood, { as: PAINT.SLATS, arg: H / 3 }).box(size, { at, rot, one: true }));
    board([0, H / 2, .405], [.66, H, .035], [0, 0, 0], (rnd + .1) % 1); board([0, H / 2, -.405], [.66, H, .035], [0, 0, 0], (rnd + .35) % 1); board([.315, H / 2, 0], [.035, H, .80], [0, 0, 0], (rnd + .6) % 1); board([-.315, H / 2, 0], [.035, H, .80], [0, 0, 0], (rnd + .85) % 1);
  });
  crate(-.355, 0, 0, .1); crate(.355, 0, .03, .3); crate(-.35, H + .005, .05, .5); crate(.36, H + .005, -.04, .7); k.paint('#8a5a45').box([1.30, .02, .78], { at: [0, .30, 0], one: true });
  let n = 0; for (const x0 of [-.35, .36]) for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const f = (n++ * .618 + .2) % 1; k.fruit(x0 + (i - 1) * .185, .515 + .02 * f, (j - 1.5) * .182, .093, f, [(f - .5) * 6 + x0 * 2, 2.5 + 4.5 * ((f * 5) % 1), .45 + .75 * ((f * 11) % 1)]); }
  for (const [x, z, f] of [[-.26, .10, .3], [.30, -.02, .72]]) k.fruit(x, .60, z, .085, f, [x * 3, 6, 1.0]);
  return k;
}
