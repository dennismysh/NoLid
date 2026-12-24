// Street furniture and road works. Every function builds one kind and returns its PropKit.
// Each model stands on y = 0, centred on its hit box (kinds.js), and faces +z, toward the runner.
import { SLOT } from '../gfx/kit.js';
import { PropKit, C } from './hw-kit.js';
import { MOVE, PAINT, LAMP } from './hw-ink.js';

const { FLY, ROCK, LOOK, SWING } = MOVE, TAU = Math.PI * 2;

/** Stout, buttoned up, slightly smug. Raises its hat to anyone who clears it. */
export function hydrant() {
  const k = new PropKit(), coat = { slot: SLOT.AWNING }, trim = C.cream;
  k.paint('#fff', coat).lathe([[.28, 0], [.28, .06], [.215, .075], [.205, .355], [.245, .37], [.245, .42], [.21, .43], [.20, .50], [.165, .575], [.02, .60]], { seg: 16, creases: true });
  k.cyl(.075, .075, .84, { at: [0, .27, 0], rot: [0, 0, Math.PI / 2], seg: 10, open: true }).cyl(.10, .10, .14, { at: [0, .27, .25], rot: [Math.PI / 2, 0, 0], seg: 12, open: true });
  k.paint(trim).mirror(() => k.cyl(.105, .09, .08, { at: [.42, .27, 0], rot: [0, 0, -Math.PI / 2], seg: 10 })).cyl(.135, .115, .07, { at: [0, .27, .345], rot: [Math.PI / 2, 0, 0], seg: 12 }).cyl(.04, .035, .05, { at: [0, .27, .40], rot: [Math.PI / 2, 0, 0], seg: 5 });
  k.mirror(sd => {
    const x = .092, y = .492, z = .155;
    k.paint('#fffaf0').ball(.062, { at: [x, y, z], seg: 10, rings: 6 });
    k.part({ move: LOOK, at: [x, y, z], v: [.75, .5] }, () => k.paint(C.ink).ball([.028, .03, .012], { at: [x, y - .008, z + .056], seg: 8, rings: 4 }));
    k.paint('#f2ecf6', coat).ball(.068, { at: [x, y, z], cut: .5, rot: [.12, 0, -.16], seg: 10, rings: 3 });
  });
  k.paint(C.ink).tube([[-.075, .125, .212], [-.01, .108, .222], [.06, .122, .216], [.10, .152, .20]], .011, { seg: 6, sides: 4 });
  k.part({ move: MOVE.TIP, at: [0, .59, -.12], v: [.14, 7.5, .5], rnd: .31 }, () => k.paint(trim).cyl(.215, .205, .03, { at: [0, .60, 0], seg: 16 }).ball([.135, .11, .135], { at: [0, .61, 0], cut: .5, seg: 12 }));
  k.mirror(sd => {                                           // the posts that come with the job
    k.part({ move: ROCK, at: [.61, 0, 0], v: [-.9, .3, 2.2] }, () => {
      k.paint(trim).cyl(.07, .065, .15, { at: [.61, .075, 0], seg: 8, open: true }).cyl(.062, .06, .12, { at: [.61, .33, 0], seg: 8, open: true }).ball(.075, { at: [.61, .47, 0], seg: 8, rings: 6 });
      k.paint('#fff', coat).cyl(.065, .062, .12, { at: [.61, .21, 0], seg: 8, open: true }).cyl(.06, .058, .06, { at: [.61, .42, 0], seg: 8, open: true });
    });
    k.paint(C.iron, { as: PAINT.THIN }).tube([[.60, .40, .05], [.50, .31, .06], [.40, .345, .06], [.24, .42, .08]], .016, { seg: 6, sides: 4 });
  });
  k.only(1, 3, () => {                                       // a drip it does not wish to discuss
    k.paint('#d6eef4').cyl(.20, .20, .012, { at: [.40, .022, .16], seg: 12, scale: [1, 1, .8] });
    for (let i = 0; i < 3; i++) k.part({ move: MOVE.DROPS, at: [.45, .20, .10], v: [.06, .15, 1], rnd: .1 + i * .333 }, () => k.paint('#e6f7fb', { as: PAINT.WATER }).ball([.022, .034, .022], { at: [.45, .20, .10], seg: 5, rings: 4 }));
  });
  k.mirror(sd => {                                           // hit: both ears blow, low and outward, so that you never lose sight of the runner
    k.part({ move: MOVE.GUSH, at: [.46, .27, 0] }, () => k.paint('#e9f9fc', { as: PAINT.WATER }).tube([[.46, .27, 0], [.72, .60, .03], [1.05, .74, .06], [1.38, .52, .09], [1.56, .06, .11]], t => .042 + .022 * t, { seg: 10, sides: 6 }));
    for (let i = 0; i < 4; i++) k.part({ move: MOVE.DROPS, at: [1.25, .66, .08], v: [.42, .42, 0], rnd: i / 4 + (sd > 0 ? .04 : .16) }, () => k.paint('#e9f9fc', { as: PAINT.WATER }).ball([.035, .05, .035], { at: [1.25, .66, .08], seg: 5, rings: 4 }));
  });
  return k;
}

/** Somebody's week: three bags, a pizza box, and a plant that has given up. */
export function trash() {
  const k = new PropKit();
  const bag = (x, z, r, h, colour, rnd) => k.part({ move: MOVE.SQUASH, at: [x, 0, z], v: [.42] }, () => {
    k.paint(colour, { fade: [.86, 1.06] }).lathe([[r * .70, 0], [r * .97, h * .16], [r, h * .36], [r * .86, h * .58], [r * .46, h * .76], [r * .12, h * .83]], { at: [x, 0, z], rot: [0, rnd * 9, 0], seg: 12, scale: [1, 1, .92] });
    k.group({ at: [x, h * .82, z], rot: [0, rnd * 5, 0] }, () => k.mirror(() => k.ball([r * .30, h * .09, r * .15], { at: [r * .22, h * .07, 0], rot: [0, 0, .75], seg: 7, rings: 4 })).torus(r * .10, r * .055, { seg: 8, tube: 4 }));
  });
  bag(-.36, -.10, .34, .60, '#8d74b4', .2); bag(.33, -.16, .35, .56, '#6c86c4', .5); bag(-.02, .20, .25, .40, '#7fc0b4', .8);
  k.part({ move: FLY, at: [.36, .16, .28], v: [1.1, 5, .8], rnd: .42 }, () => k.group({ at: [.40, .16, .25], rot: [-1.02, -.35, .10] }, () => {
    k.paint('#f6e6c8').box([.46, .46, .05]); k.sign('pizza', [.42, .42], { at: [0, 0, .027] });
  }));
  k.part({ move: FLY, at: [.13, .07, .36], v: [-.6, 6, 1.0], rnd: .77 }, () => k.group({ at: [.10, .035, .34], rot: [-1.35, .2, .3] }, () => {
    k.paint('#ffd27a').slab([[-.08, .10], [0, -.13], [.08, .10]], .02); k.paint(C.coral).cyl(.022, .022, .01, { at: [-.01, .02, .015], rot: [Math.PI / 2, 0, 0], seg: 6 }).cyl(.02, .02, .01, { at: [.025, .07, .015], rot: [Math.PI / 2, 0, 0], seg: 6 });
  }));
  k.part({ move: MOVE.SQUASH, at: [-.42, 0, .30], v: [-.35] }, () => {                             // the only thing here that sits up when you crash into it
    k.paint(C.clay).cyl(.075, .10, .15, { at: [-.42, .075, .30], seg: 9 }).cyl(.112, .112, .035, { at: [-.42, .155, .30], seg: 9 });
    k.paint(C.leaf).tube([[-.42, .16, .30], [-.43, .36, .30], [-.37, .47, .32], [-.27, .42, .34], [-.25, .30, .35]], .016, { seg: 8, sides: 4 });
    k.ball([.035, .085, .012], { at: [-.47, .30, .31], rot: [0, 0, 2.5], seg: 6, rings: 4 }).ball([.035, .085, .012], { at: [-.36, .33, .33], rot: [0, 0, -2.7], seg: 6, rings: 4 });
    k.paint(C.rose).ball([.06, .045, .05], { at: [-.248, .265, .35], seg: 7, rings: 4 });
  });
  return k;
}

const CONE = [[0, .13], [.18, .10], [.30, .082], [.42, .061], [.50, .047], [.58, .034]];
/** One traffic cone. o.official: it has been given lights and takes them seriously. */
function cone(k, x, z, rnd, o = {}) {
  const v = o.v || [Math.sin(x * 9 + rnd * 20) * 1.5 + x * 1.6, 4.2 + rnd * 2.4, .75 + .35 * rnd];
  k.part({ move: FLY, at: [x, o.lying ? .13 : .22, z], v, rnd }, () => k.group(o.lying ? { at: [x - .27, .145, z], rot: [0, .35, -1.50] } : { at: [x, 0, z], rot: [0, rnd * .5, 0] }, () => {
    k.paint(C.cone).box([.36, .045, .36], { at: [0, .023, 0] });
    for (let i = 0; i < 5; i++) { const [y0, r0] = CONE[i], [y1, r1] = CONE[i + 1]; k.paint(i & 1 ? C.cream : C.cone).cyl(r0, r1, y1 - y0, { at: [0, .02 + (y0 + y1) / 2, 0], seg: 10, open: true }); }
    k.paint(C.cone).ball([.034, .02, .034], { at: [0, .60, 0], cut: .5, seg: 8, rings: 2 });
    if (o.official) {
      k.paint(C.ink).rbox([.105, .30, .03], .015, { at: [0, .315, .098], rot: [-.17, 0, 0], seg: 1 });
      [['#ff6b57', LAMP.RED, .405], ['#ffc04a', LAMP.AMBER, .315], ['#5fd08a', LAMP.GREEN, .225]].forEach(([c, lamp, y]) => k.paint(c, { as: PAINT.LAMP, arg: lamp }).cyl(.036, .036, .02, { at: [0, y, .112 + (.315 - y) * .17], rot: [Math.PI / 2 - .17, 0, 0], seg: 10 }));
    }
  }));
}
export function cones() { const k = new PropKit(); cone(k, -.50, .04, .35); cone(k, 0, -.04, .12, { official: true }); cone(k, .50, .05, .71); return k; }

/** Six of them, holding hands. One has had enough. */
export function conerow() {
  const k = new PropKit(), xs = [-1.36, -.82, -.27, .27, .82, 1.36];
  xs.forEach((x, i) => cone(k, x, [.02, -.03, .02, 0, -.02, .03][i], (i * .381 + .13) % 1, { official: i === 1, lying: i === 4 }));
  xs.slice(0, 3).concat(1.36).forEach((x, i) => {
    const a = i < 3 ? [x, .555, 0] : [1.36, .555, 0], b = i < 3 ? [xs[i + 1], .555, 0] : [.62, .05, .12], m = a.map((q, j) => (q + b[j]) / 2);
    k.part({ move: FLY, at: m, v: [x * 1.4, 5 + i, .9], rnd: .2 + i * .19 }, () => k.paint(C.coral, { as: PAINT.STRIPE, arg: .25 }).bar(a, b, .032, { seg: 6 }));
  });
  return k;
}

/** Trestles, a striped plank, a lamp on the beat, and a sign about itself. */
export function sawhorse() {
  const k = new PropKit();
  k.mirror(sd => k.part({ move: ROCK, at: [1.16, .05, 0], v: [-.8, .5, 1.3] }, () => {
    k.paint(C.oak); for (const z of [1, -1]) { k.bar([1.34, 0, z * .19], [1.20, .60, z * .035], .034, { square: true }).bar([.98, 0, z * .19], [1.12, .60, z * .035], .034, { square: true }); }
    k.paint(C.wood).box([.34, .05, .04], { at: [1.16, .22, .13], one: true });
  }));
  k.part({ move: FLY, at: [0, .56, 0], v: [0, 5.2, 1.0], rnd: .23 }, () => {
    k.paint(C.coral, { as: PAINT.STRIPE, arg: .36 }).box([3.08, .24, .07], { at: [0, .55, 0], one: true }); k.paint(C.cream).box([3.1, .035, .09], { at: [0, .685, 0], one: true });
  });
  k.part({ move: SWING, at: [0, .44, .06], v: [.05, 3.1] }, () => {
    k.paint(C.iron, { as: PAINT.THIN }).bar([-.28, .46, .06], [-.28, .33, .06], .008).bar([.28, .46, .06], [.28, .33, .06], .008);
    k.paint(C.wood).box([.74, .27, .03], { at: [0, .21, .06], one: true }); k.paint(C.cream).sign('mind', [.69, .23], { at: [0, .21, .078] });
  });
  for (const [x, lamp, rnd] of [[-1.16, LAMP.BEAT, .5], [1.16, LAMP.OFFBEAT, .9]]) k.part({ move: FLY, at: [x, .70, 0], v: [x, 6.5, .9], rnd }, () => {
    k.paint(C.iron).cyl(.045, .04, .03, { at: [x, .705, 0], seg: 8 }); k.paint('#ffb52e', { as: PAINT.LAMP, arg: lamp }).ball([.066, .075, .066], { at: [x, .735, 0], seg: 9, rings: 6, cut: .75 });
  });
  return k;
}

/** A hole, its lid, a low rail, and the person who lives there, having coffee. From a cup with a lid. */
export function manhole() {
  const k = new PropKit(), x0 = -.20;
  k.paint(C.steel).cyl(.40, .40, .024, { at: [x0, .014, .06], seg: 20 }); k.paint('#2b2140').cyl(.335, .335, .01, { at: [x0, .028, .06], seg: 20 });
  k.group({ at: [x0, 0, .06] }, () => {
    k.worker(.325, { duck: .62 });
    k.part({ move: MOVE.DUCK, v: [.62] }, () => {
      k.paint(C.hivis).pill([.05, .062], .16, { at: [-.235, .085, .10], rot: [1.0, 0, -.5], seg: 7, rings: 2 }).pill([.05, .062], .15, { at: [.215, .09, .10], rot: [1.15, 0, .25], seg: 7, rings: 2 });
      k.paint('#fff', { slot: SLOT.SKIN }).ball(.05, { at: [-.27, .055, .20], seg: 7, rings: 5 }).ball(.05, { at: [.215, .13, .225], seg: 7, rings: 5 });
      k.paint(C.cream).cyl(.034, .046, .12, { at: [.215, .175, .255], seg: 9 }); k.paint(C.coral).cyl(.05, .047, .022, { at: [.215, .243, .255], seg: 9 });
    });
  });
  k.part({ move: MOVE.DISC, at: [.40, .03, .20], v: [.29] }, () => {
    k.paint(C.steel).cyl(.29, .29, .05, { at: [.40, .035, .20], seg: 18 }); k.paint(C.iron).torus(.19, .012, { at: [.40, .062, .20], seg: 14, tube: 4 }).box([.10, .012, .03], { at: [.40, .064, .20], one: true });
  });
  k.part({ move: ROCK, at: [0, 0, -.42], v: [.06, .55, 1.6] }, () => {                             // the rail: round three sides, so you look in over it
    const rail = (a, b) => k.paint(C.coral, { as: PAINT.STRIPE, arg: .30 }).bar(a, b, .046, { seg: 7 });
    rail([-.66, .515, -.46], [.66, .515, -.46]); rail([-.66, .515, .34], [-.66, .515, -.46]); rail([.66, .515, -.46], [.66, .515, .02]);
    k.paint(C.cream); for (const [x, z] of [[-.66, -.46], [.66, -.46], [-.66, .34], [.66, .02]]) k.cyl(.034, .034, .52, { at: [x, .26, z], seg: 7 }).cyl(.085, .07, .03, { at: [x, .015, z], seg: 8 });
    k.paint(C.coral, { as: PAINT.STRIPE, arg: .30 }).box([1.30, .18, .025], { at: [0, .34, -.46], one: true });
  });
  return k;
}

/** Fat, red, across the whole street, and leaking where it is joined. */
export function hose() {
  const k = new PropKit(), P = []; for (let i = 0; i <= 26; i++) { const x = -3.25 + i * .25; P.push([x, .15 + (Math.abs(x) > 3.02 ? .13 : 0), .07 * Math.sin(x * 1.9)]); }
  k.part({ move: MOVE.SNAKE }, () => {
    k.paint(C.coral).tube(P, .155, { seg: 52, sides: 9 });
    k.paint(C.cream).tube(P.map(([x, y, z]) => [x, y + .128, z + .062]), .034, { seg: 40, sides: 4 });
    for (const x of [-1.25, .95]) { const z = .07 * Math.sin(x * 1.9); k.paint(C.brass).cyl(.185, .185, .20, { at: [x, .165, z], rot: [0, 0, Math.PI / 2], seg: 12 }).cyl(.20, .20, .05, { at: [x, .165, z], rot: [0, 0, Math.PI / 2], seg: 12 }); }
  });
  k.part({ move: MOVE.SNAKE }, () => k.mirror(() => k.paint(C.coral).torus(.42, .13, { at: [3.62, .27, .05], seg: 18, tube: 7 }).torus(.17, .12, { at: [3.62, .29, .05], seg: 12, tube: 6 })));
  const x = 1.02, y = .30;                                    // the leak: a little fan of water, up and out
  for (const [i, a] of [-.62, .5].entries()) k.part({ move: MOVE.JET, at: [x, y, .1], v: [.16], rnd: i * .31, flex: (_, q) => Math.max(0, q - y) * 2 }, () => k.paint('#e9f9fc', { as: PAINT.WATER }).tube([[x, y, .1], [x + a * .22, y + .24, .13], [x + a * .62, y + .32, .20], [x + a * 1.0, y + .10, .30]], t => .058 * (1 - t * .6), { seg: 6, sides: 6 }));
  for (let i = 0; i < 6; i++) k.part({ move: MOVE.DROPS, at: [x, y + .1, .15], v: [.75, .32, 1], rnd: i / 6 + .05 }, () => k.paint('#e9f9fc', { as: PAINT.WATER }).ball([.036, .05, .036], { at: [x, y + .1, .15], seg: 5, rings: 4 }));
  return k;
}

/** The full stop of road signs. The detour arrow leads back to itself. */
export function barrier() {
  const k = new PropKit();
  k.paint(C.oak); for (const x of [-1.22, 1.22]) k.bar([x, 0, .27], [x, 1.16, .02], .045, { square: true }).bar([x, 0, -.27], [x, 1.16, -.02], .045, { square: true });
  k.paint(C.wood); for (const x of [-1.22, 1.22]) k.box([.07, .05, .46], { at: [x, .18, 0], one: true });
  k.paint(C.coral, { as: PAINT.STRIPE, arg: .52 }); for (const y of [.36, .70, 1.04]) k.box([3.08, .27, .05], { at: [0, y, .30 - y * .20], one: true });
  k.paint(C.cream).box([3.1, .035, .07], { at: [0, 1.19, .07], one: true });
  k.group({ at: [0, .86, .25] }, () => { k.paint(C.marigold).box([.66, .66, .05], { rot: [0, 0, Math.PI / 4] }); k.print('detour', () => k.card([.54, .54], { at: [0, 0, .027] })); });
  for (const [x, lamp, rnd] of [[-1.22, LAMP.BEAT, .4], [1.22, LAMP.OFFBEAT, .8]]) k.part({ move: ROCK, at: [x, 1.18, 0], v: [.9, .5, 3], rnd: 0 }, () => {
    k.paint(C.iron).cyl(.07, .06, .04, { at: [x, 1.215, .05], seg: 10 }); k.paint('#ffb52e', { as: PAINT.LAMP, arg: lamp }).cyl(.115, .115, .06, { at: [x, 1.33, .05], rot: [Math.PI / 2, 0, 0], seg: 14 });
  });
  return k;
}

const stadium = (L, H, n = 5) => { const P = [], r = H / 2, x = L / 2 - r; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; P.push([x + r * Math.cos(a), r + r * Math.sin(a)]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; P.push([-x + r * Math.cos(a), r + r * Math.sin(a)]); } return P; };
/** Side on, arm across the other lane, bucket resting. It is lunchtime. */
export function digger() {
  const k = new PropKit();
  for (const z of [.52, -.62]) { k.paint(C.rubber).slab(stadium(1.86, .50), .36, { at: [.56, 0, z] }); k.paint(C.iron).slab(stadium(1.50, .24), .02, { at: [.56, .13, z + .185] }); k.paint(C.cream); for (const x of [-.02, .37, .75, 1.14]) k.cyl(.085, .085, .02, { at: [x, .25, z + .20], rot: [Math.PI / 2, 0, 0], seg: 9 }); }
  k.paint(C.iron).cyl(.42, .42, .16, { at: [.56, .55, -.05], seg: 14 });
  k.paint(C.marigold).rbox([1.62, .50, 1.36], .16, { at: [.62, .86, -.05] }).rbox([.62, .62, 1.30], .18, { at: [1.18, 1.22, -.05] });
  k.paint(C.cream).sign('hole', [.86, .215], { at: [.92, .87, .636] });
  k.paint(C.iron).cyl(.045, .045, .34, { at: [1.32, 1.66, -.45], seg: 7 }).cyl(.06, .05, .06, { at: [1.32, 1.84, -.45], seg: 7 });
  k.part({ move: MOVE.PUFF, at: [1.32, 1.92, -.45], v: [.55, .55, 1.2], rnd: .1 }, () => k.paint('#d8cfe2', { as: PAINT.THIN }).ball(.09, { at: [1.32, 1.92, -.45], seg: 7, rings: 5 })).part({ move: MOVE.PUFF, at: [1.32, 1.92, -.45], v: [.55, .55, 1.2], rnd: .6 }, () => k.paint('#d8cfe2', { as: PAINT.THIN }).ball(.09, { at: [1.32, 1.92, -.45], seg: 7, rings: 5 }));
  // the cab: open sides, so that lunch can be seen
  const [x0, x1, y0, y1, z0, z1] = [.02, .86, 1.06, 2.16, -.42, .58];
  k.paint(C.marigold); for (const x of [x0 + .035, x1 - .035]) for (const z of [z0 + .035, z1 - .035]) k.box([.07, y1 - y0, .07], { at: [x, (y0 + y1) / 2, z], one: true });
  k.rbox([x1 - x0 + .12, .12, z1 - z0 + .12], .05, { at: [(x0 + x1) / 2, y1 + .03, (z0 + z1) / 2], seg: 1 }).box([.05, .42, z1 - z0], { at: [x1 - .02, y0 + .2, (z0 + z1) / 2], one: true });
  k.paint('#ffb52e', { as: PAINT.LAMP, arg: LAMP.BEAT }).ball([.075, .10, .075], { at: [.62, y1 + .10, .05], seg: 9, rings: 5, cut: .6 });
  k.paint(C.plum).rbox([.40, .10, .5], .04, { at: [.56, 1.14, .08], seg: 1 }).rbox([.10, .52, .46], .04, { at: [.76, 1.38, .08], seg: 1 });
  k.group({ at: [.48, 0, .10], rot: [0, -.55, 0] }, () => {
    k.worker(1.79, { vest: C.teal });
    k.paint(C.navy).pill(.085, .24, { at: [.10, 1.20, .16], rot: [Math.PI / 2, 0, 0], seg: 7, rings: 2 }).pill(.085, .24, { at: [-.10, 1.20, .16], rot: [Math.PI / 2, 0, 0], seg: 7, rings: 2 });
    k.paint(C.teal).pill([.052, .064], .24, { at: [.225, 1.42, .04], rot: [.3, 0, .12], seg: 7, rings: 2 });
    k.part({ move: MOVE.MUNCH, at: [-.21, 1.50, .03], v: [-.55, -1.9] }, () => {                   // arm, hand, sandwich
      k.paint(C.teal).pill([.052, .064], .20, { at: [-.27, 1.41, .06], rot: [-.5, 0, -.35], seg: 7, rings: 2 }).pill([.048, .052], .16, { at: [-.29, 1.37, .20], rot: [-1.9, 0, .25], seg: 7, rings: 2 });
      k.paint('#fff', { slot: SLOT.SKIN }).ball(.055, { at: [-.27, 1.41, .31], seg: 7, rings: 5 });
      k.group({ at: [-.20, 1.475, .335], rot: [0, .25, .25] }, () => k.paint('#ffe6b0').box([.25, .045, .15], { at: [0, .04, 0], one: true }).box([.25, .045, .15], { at: [0, -.04, 0], one: true }).paint(C.leaf).box([.27, .025, .17], { at: [0, .008, 0], one: true }).paint(C.coral).box([.235, .025, .155], { at: [0, -.013, 0], one: true }));
    });
  });
  // the arm, in three drooping pieces
  k.part({ move: ROCK, at: [.1, .95, -.24], v: [.10, 0, 2.2] }, () => {
    k.paint(C.marigold).slab([[.28, .80], [.22, 1.12], [-.10, 1.92], [-.44, 2.46], [-.66, 2.54], [-.78, 2.38], [-.58, 2.18], [-.28, 1.62], [-.10, 1.0], [.02, .78]], .24, { at: [0, 0, -.24] });
    k.slab([[-.50, 2.50], [-.74, 2.58], [-1.24, 1.06], [-1.04, .98]], .17, { at: [0, 0, -.24] }); k.paint(C.steel).bar([-.02, 1.05, -.05], [-.40, 1.98, -.05], .045, { seg: 7 }).cyl(.075, .075, .30, { at: [-.63, 2.42, -.24], rot: [Math.PI / 2, 0, 0], seg: 9 });
  });
  k.part({ move: ROCK, at: [-1.12, 1.02, -.24], v: [.5, 0, 1.7] }, () => {
    k.paint(C.iron).slab([[-1.00, 1.08], [-1.30, 1.10], [-1.50, .78], [-1.52, .42], [-1.34, .16], [-1.02, .10], [-.80, .24], [-1.02, .30], [-1.14, .50], [-1.06, .80]], .78, { at: [0, 0, -.16] });
    k.paint(C.cream); for (const z of [-.44, -.16, .12]) k.slab([[-.84, .25], [-1.02, .12], [-.68, .10]], .12, { at: [0, 0, z], one: true });
  });
  k.paint(C.soil, { fade: [.85, 1.08] }).ball([.86, .40, .72], { at: [-.80, .02, .02], cut: .5, seg: 12, rings: 4 }).ball([.42, .26, .40], { at: [-1.10, .04, .42], cut: .5, seg: 9, rings: 3 }).ball([.46, .30, .42], { at: [-.42, .02, .46], cut: .5, seg: 9, rings: 3 });
  k.paint(C.steel).rbox([.20, .13, .17], .03, { at: [-.72, .40, .28], rot: [.3, .6, .2], seg: 1 }).rbox([.17, .11, .15], .03, { at: [-1.25, .24, .58], rot: [.2, 1, .4], seg: 1 });
  return k;
}

/** Up there somebody is painting. Down here a beam says what to do, twice. */
export function scaffold() {
  const k = new PropKit(), X = 2.34, Z = .72;
  k.paint(C.steel); for (const x of [-X, X]) for (const z of [-Z, Z]) k.cyl(.042, .042, 3.98, { at: [x, 1.99, z], seg: 6, open: true }).cyl(.11, .10, .04, { at: [x, .02, z], seg: 8 });
  for (const z of [-Z, Z]) for (const y of [2.18, 3.36, 3.9]) k.bar([-X - .12, y, z], [X + .12, y, z], .032, { seg: 5, open: true });
  k.bar([-X, 1.45, Z - .02], [-.2, 3.0, Z - .02], .024, { seg: 5, open: true }).bar([X, 1.45, Z - .02], [.2, 3.0, Z - .02], .024, { seg: 5, open: true });
  for (const x of [-X, X]) k.bar([x, 1.5, -Z], [x, 3.36, Z], .024, { seg: 5, open: true });
  k.paint(C.wood); for (const z of [-.50, 0, .50]) k.box([4.84, .055, .44], { at: [0, 1.20, z], one: true }).box([4.84, .055, .44], { at: [.05 * z, 3.06, z], one: true });
  k.paint(C.coral, { as: PAINT.STRIPE, arg: .56 }).box([4.80, .20, .05], { at: [0, 1.22, -Z - .05], one: true });
  k.part({ move: ROCK, at: [0, 1.42, Z + .07], v: [.035, .55, 2.6] }, () => { k.paint(C.coral, { as: PAINT.STRIPE, arg: 4.5 }).box([4.80, .26, .06], { at: [0, 1.25, Z + .07], one: true }); k.paint(C.cream).box([4.82, .04, .08], { at: [0, 1.40, Z + .07], one: true }); });
  k.part({ move: SWING, at: [0, 2.18, Z + .06], v: [.035, 2.3] }, () => {                          // hung a little low, naturally
    k.paint(C.iron, { as: PAINT.THIN }).bar([-.42, 2.18, Z + .06], [-.42, 1.98, Z + .06], .01).bar([.42, 2.18, Z + .06], [.42, 1.98, Z + .06], .01);
    k.paint(C.marigold).box([1.16, .60, .04], { at: [0, 1.71, Z + .06] }); k.sign('duck', [1.10, .55], { at: [0, 1.71, Z + .083] });
  });
  k.part({ move: SWING, at: [1.62, 3.02, .55], v: [.07, 2.0] }, () => {
    k.paint(C.iron, { as: PAINT.THIN }).bar([1.62, 3.02, .55], [1.62, 2.42, .55], .010);
    k.paint(C.teal).cyl(.12, .155, .27, { at: [1.62, 2.13, .55], seg: 11 }).torus(.15, .012, { at: [1.62, 2.29, .55], rot: [Math.PI / 2, 0, 0], arc: Math.PI, seg: 9, tube: 4 }); k.paint(C.cream).cyl(.158, .150, .035, { at: [1.62, 2.275, .55], seg: 11 });
  });
  k.group({ at: [-1.15, 3.09, .30] }, () => {                                                       // paint pots, and the painter's boots over the edge
    k.paint(C.navy).pill(.085, .34, { at: [.11, .06, .28], rot: [Math.PI / 2 - .1, 0, 0], seg: 7, rings: 2 }).pill(.085, .34, { at: [-.11, .06, .28], rot: [Math.PI / 2 - .1, 0, 0], seg: 7, rings: 2 });
    k.part({ move: SWING, at: [.11, .04, .46], v: [.05, 1.9] }, () => k.paint(C.navy).pill([.062, .075], .30, { at: [.11, -.16, .47], seg: 7, rings: 2 }).paint(C.oak).rbox([.12, .10, .25], .04, { at: [.11, -.38, .52], seg: 1 }));
    k.part({ move: SWING, at: [-.11, .04, .46], v: [-.05, 1.9] }, () => k.paint(C.navy).pill([.062, .075], .30, { at: [-.11, -.16, .47], seg: 7, rings: 2 }).paint(C.oak).rbox([.12, .10, .25], .04, { at: [-.11, -.38, .52], seg: 1 }));
    k.group({ at: [0, -.08, 0] }, () => k.worker(.74, { vest: C.cream })); k.paint(C.cream).pill([.05, .062], .30, { at: [.24, .30, .08], rot: [.35, 0, .2], seg: 7, rings: 2 }).pill([.05, .062], .30, { at: [-.24, .30, .08], rot: [.35, 0, -.2], seg: 7, rings: 2 });
  });
  return k;
}

/** Hung by somebody who owned a shorter ladder. Its colours follow the city's clockwork (run.chaos.phases). */
export function signal() {
  const k = new PropKit(), top = [0, 5.2, 0], y0 = 1.15;
  k.paint(C.ink, { as: PAINT.THIN }).tube([[-6.5, 5.75, 0], [-3, 5.36, 0], [0, 5.2, 0], [3, 5.36, 0], [6.5, 5.75, 0]], .016, { seg: 16, sides: 4 });
  k.part({ move: SWING, at: top, v: [.030, 1.45] }, () => {
    k.paint(C.ink, { as: PAINT.THIN }).bar([0, 5.2, 0], [0, 3.1, 0], .016, { seg: 5 });
    k.paint(C.iron).cyl(.09, .05, .22, { at: [0, 3.06, 0], seg: 8 }).box([.5, .06, .12], { at: [0, 2.94, 0], one: true });
    k.paint(C.plum).rbox([1.34, 1.78, .06], .028, { at: [0, y0 + .89, -.08], seg: 1 }); k.paint(C.cream).slab([[-.63, .16], [.63, .16], [.63, 1.74], [-.63, 1.74]], .02, { at: [0, y0, -.045], holes: [[[-.57, .22], [-.57, 1.68], [.57, 1.68], [.57, .22]]], one: true });
    k.paint(C.coral, { as: PAINT.STRIPE, arg: .27 }).box([1.40, .13, .10], { at: [0, y0 + .065, -.06], one: true });
    k.paint(C.marigold).rbox([.66, 1.56, .30], .10, { at: [0, y0 + .95, .06] });
    [['#ff6b57', LAMP.RED, 1.46], ['#ffc04a', LAMP.AMBER, .95], ['#5fd08a', LAMP.GREEN, .44]].forEach(([c, lamp, y]) => {
      k.paint(c, { as: PAINT.LAMP, arg: lamp }).ball([.195, .195, .07], { at: [0, y0 + y, .205], seg: 16, rings: 6 });
      k.paint(C.marigold).lathe([[.225, 0], [.235, .26]], { at: [0, y0 + y, .20], rot: [Math.PI / 2, 0, 0], arc: Math.PI, start: Math.PI, seg: 10 });
    });
  });
  return k;
}
