// Everything with an engine. See hw-works.js for the conventions: +z is the front of the vehicle here,
// so a parked car at ry = 0 looks at you, and one going your way (ry = π) shows you its back.
import { SLOT } from '../gfx/kit.js';
import { PropKit, Shell, C } from './hw-kit.js';
import { MOVE, PAINT, LAMP } from './hw-ink.js';

const QUARTER = Math.PI / 2, glass = (lit = 0) => ({ as: PAINT.GLASS, arg: lit });

/** Reading direction along a side: from the outside, the right-hand side of a car reads front to back. */
const along = (sd, a, b) => sd > 0 ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
const lampAt = (k, colour, lamp, r, at, turn = 0) => k.paint(colour, { as: PAINT.LAMP, arg: lamp }).ball([r, r * .42, r], { at, rot: [at[2] < 0 ? -QUARTER : QUARTER, turn, 0], cut: .5, seg: r > .1 ? 12 : 9, rings: 2 });
const bumper = (k, y, z, w, r = .055) => k.paint('#ece6f2').pill(r, w - r * 2, { at: [0, y, z], rot: [0, 0, QUARTER], seg: 7, rings: 3 });
function wheels(k, coat, R, W, x, zs) {
  k.mirror(sd => zs.forEach(z => { k.wheel(R, W, x, z); k.paint('#ddd3e6', coat).torus(R * 1.10, R * .13, { at: [x - W * .22, R, z], rot: [-QUARTER, 0, QUARTER], arc: Math.PI, seg: 9, tube: 4 }); }));
}
/** Somebody at the wheel, as a shape behind the glass. */
const figure = (k, pane, x, y, r, cap) => {
  k.paint('#54518a'); pane([x - r * 1.9, x + r * 1.9], [y - r * 2.0, y - r * .55], { n: [6, 3], round: 2.8, lift: .020 }); pane([x - r, x + r], [y - r * 1.1, y + r * 1.1], { n: [6, 6], round: 2.1, lift: .024 });
  if (cap) { k.paint('#3a3560'); pane([x - r * 1.06, x + r * 1.06], [y + r * .35, y + r * 1.3], { n: [6, 3], round: 3, lift: .030 }); pane([x - r * 1.35, x + r * .9], [y + r * .22, y + r * .46], { n: [4, 1], round: 4, lift: .034 }); }
};
const driver = (k, shell, x, y, r = .105) => figure(k, (u, v, o) => shell.pane(k, 'end', 1, u, v, o), x, y, r, true);
const exhaust = (k, x, y, z) => { k.paint(C.iron).cyl(.035, .035, .14, { at: [x, y, z], rot: [QUARTER, 0, 0], seg: 7 }); for (let i = 0; i < 3; i++) k.part({ move: MOVE.PUFF, at: [x, y, z - .12], v: [.9, .34, 1.4], rnd: i / 3 + .04 }, () => k.paint('#efe6f4', { as: PAINT.THIN }).ball(.075, { at: [x, y, z - .12], seg: 6, rings: 4 })); };

const LOWER = [[.19, .58, 1.80, -1.84], [.26, .655, 1.92, -1.93], [.44, .695, 1.965, -1.97], [.62, .70, 1.95, -1.96], [.74, .685, 1.84, -1.90], [.82, .655, 1.58, -1.74], [.88, .60, 1.16, -1.44], [.905, .40, .80, -1.0]];
const CABINS = [
  /* hatchback */  { top: [[.84, .615, .98, -1.62], [1.0, .605, .80, -1.62], [1.2, .57, .54, -1.52], [1.36, .51, .32, -1.34], [1.44, .44, .14, -1.16], [1.485, .30, -.12, -.92], [1.497, .10, -.40, -.62]], front: [[.60, .30], -.30], back: [-.38, [-1.28, -1.08]], rear: [1.02, 1.33, .40] },
  /* saloon */     { top: [[.84, .60, .98, -1.18], [1.0, .585, .80, -1.08], [1.18, .55, .56, -.92], [1.32, .49, .34, -.74], [1.40, .40, .12, -.54], [1.44, .24, -.10, -.32]], front: [[.60, .32], -.16], back: [-.24, [-.84, -.62]], rear: [.99, 1.29, .38] },
  /* little van */ { top: [[.84, .655, .98, -1.92], [1.05, .65, .78, -1.925], [1.25, .63, .52, -1.90], [1.38, .58, .34, -1.86], [1.46, .50, .18, -1.76], [1.495, .34, -.04, -1.56]], front: [[.56, .30], -.24], back: null, rear: [1.02, 1.34, .46] },
];
/** Small and round. Three bodies on one floor: hatchback, saloon, little van. */
export function car() {
  const k = new PropKit(), coat = { slot: SLOT.CAR }, lower = new Shell(LOWER, 4.2);
  k.part({ move: MOVE.BOB, v: [.010] }, () => {
    k.paint('#fff', coat); lower.skin(k, { up: 1 });
    k.mirror(sd => { k.ball([.20, .21, .52], { at: [.49, .66, 1.34], seg: 9, rings: 6 }).ball([.19, .20, .56], { at: [.50, .64, -1.36], seg: 9, rings: 6 }); });
    for (const sd of [1, -1]) { k.paint('#fff', coat); lower.pane(k, 'side', sd, [.66, -.42], [.33, .80], { n: [3, 3], round: 9 }); k.paint('#ece6f2').rbox([.03, .035, .15], .012, { at: [sd * .69, .715, -.26], seg: 1 }); }
    CABINS.forEach((c, i) => k.only(i, 3, () => {
      const top = new Shell(c.top, i === 2 ? 5 : 3.6); k.paint('#fff', coat); top.skin(k, { up: 1 }); k.paint(C.glass, glass());
      top.pane(k, 'end', 1, [[-.50, -.41], [.50, .41]], [.94, 1.33], { n: [6, 3], round: 6 }); top.pane(k, 'end', -1, [-c.rear[2], c.rear[2]], [c.rear[0], c.rear[1]], { n: [6, 3], round: 6 });
      for (const sd of [1, -1]) { top.pane(k, 'side', sd, c.front, [.97, 1.32], { round: 7 }); if (c.back) top.pane(k, 'side', sd, c.back, [.97, 1.32], { round: 7 }); }
      if (i === 2) { k.paint('#fff', coat); top.pane(k, 'end', -1, [-.03, .03], [.98, 1.40], { n: [1, 2], round: 99, lift: .014 }); }
      k.paint('#ffe08a'); top.pane(k, 'end', 1, [[-.33, -.31], [-.21, -.19]], [.95, 1.06], { n: [1, 1], round: 99, lift: .016 }); k.paint(C.cream); top.pane(k, 'end', 1, [[-.24, -.25], [-.13, -.14]], [.95, 1.08], { n: [1, 1], round: 99, lift: .021 });   // parking tickets, a small collection
    }));
    k.paint('#ece6f2').tube([[-.30, .56, 1.945], [-.16, .495, 1.975], [0, .475, 1.985], [.16, .495, 1.975], [.30, .56, 1.945]], .021, { seg: 10, sides: 5 }).ball([.055, .045, .02], { at: [0, .64, 1.955], seg: 8, rings: 4 });
    bumper(k, .315, 1.935, 1.22); bumper(k, .315, -1.94, 1.22);
    k.paint(C.cream).sign('plate', [.40, .125], { at: [0, .315, 1.995] }).sign('plate', [.40, .125], { at: [0, .50, -1.985], rot: [0, Math.PI, 0] });
    k.mirror(sd => { k.paint('#ece6f2').cyl(.142, .142, .06, { at: [.475, .675, 1.80], rot: [QUARTER, 0, .16], seg: 13 }); lampAt(k, '#fff3cf', LAMP.HEAD, .122, [.478, .675, 1.825], .12); lampAt(k, '#ffb84a', LAMP.HAZARD, .05, [.565, .47, 1.885], .4); lampAt(k, '#ff6a5a', LAMP.TAIL, .085, [.48, .68, -1.875]); lampAt(k, '#ffb84a', LAMP.HAZARD, .058, [.545, .53, -1.905], -.2); k.paint('#fff', coat).ball([.055, .05, .04], { at: [.70, .985, .60], seg: 7, rings: 5 }); });
  });
  wheels(k, coat, .30, .17, .625, [1.24, -1.24]); exhaust(k, -.36, .24, -1.95);
  return k;
}

/** Marigold, checked, number 1729: a rather dull number, says the driver. The plates disagree. */
export function taxi() {
  const k = new PropKit(), Y = '#ffc13b', S = new Shell([[.20, .60, 1.90, -1.90], [.28, .66, 2.02, -2.0], [.46, .70, 2.07, -2.06], [.66, .70, 2.05, -2.05], [.80, .69, 1.96, -1.98], [.90, .665, 1.70, -1.80], [.96, .62, 1.26, -1.46], [.985, .42, .90, -1.0]], 4.2);
  const T = new Shell([[.92, .625, .98, -1.40], [1.08, .61, .82, -1.34], [1.28, .575, .60, -1.18], [1.42, .52, .38, -.98], [1.49, .43, .16, -.78], [1.52, .26, -.08, -.54]], 3.8);
  k.part({ move: MOVE.BOB, v: [.012] }, () => {
    k.paint(Y); S.skin(k, { up: 1 }); T.skin(k, { up: 1 }); k.mirror(() => k.ball([.21, .23, .56], { at: [.49, .73, 1.40], seg: 9, rings: 6 }).ball([.19, .21, .58], { at: [.50, .70, -1.42], seg: 9, rings: 6 }));
    k.paint(C.glass, glass()); T.pane(k, 'end', 1, [[-.51, -.42], [.51, .42]], [1.02, 1.40], { n: [6, 3], round: 6 }); T.pane(k, 'end', -1, [-.40, .40], [1.06, 1.38], { n: [6, 3], round: 6 });
    for (const sd of [1, -1]) {
      k.paint(C.glass, glass()); T.pane(k, 'side', sd, [[.62, .34], -.20], [1.05, 1.39], { round: 7 }); T.pane(k, 'side', sd, [-.29, [-1.04, -.84]], [1.05, 1.39], { round: 7 });
      k.paint(Y); S.pane(k, 'side', sd, [.70, -.30], [.34, .87], { n: [3, 3], round: 9 }); S.pane(k, 'side', sd, [-.33, -1.02], [.34, .87], { n: [3, 3], round: 9 });
      k.paint(C.cream, { as: PAINT.CHECK }); S.pane(k, 'side', sd, [1.10, -1.62], [.715, .825], { n: [9, 1], round: 99, lift: .014 });
      k.paint(Y).print('1729', () => S.pane(k, 'side', sd, along(sd, .56, -.16), [.40, .675], { n: [3, 1], round: 99, lift: .013 })); k.paint('#ece6f2').rbox([.03, .035, .15], .012, { at: [sd * .695, .86, -.14], seg: 1 });
    }
    driver(k, T, .22, 1.225);
    k.paint(C.cream).print('grille', () => S.pane(k, 'end', 1, [-.27, .27], [.43, .635], { n: [6, 2], round: 3, lift: .016 }));   // teeth
    k.paint(Y).print('1729', () => S.pane(k, 'end', -1, [.30, -.30], [.68, .875], { n: [8, 3], round: 99, lift: .016 }));
    bumper(k, .32, 2.03, 1.28, .06); bumper(k, .32, -2.03, 1.28, .06); k.paint('#ece6f2').mirror(() => k.pill(.04, .12, { at: [.24, .36, 2.06], seg: 6, rings: 2 }));
    k.paint(C.cream).sign('cube', [.42, .13], { at: [0, .32, 2.095] }).sign('cube2', [.42, .13], { at: [0, .53, -2.08], rot: [0, Math.PI, 0] });
    k.paint('#fff6da', { emis: 1 }).rbox([.56, .155, .20], .05, { at: [0, 1.575, -.16] }).sign('taxi', [.46, .135], { at: [0, 1.578, -.055] }).sign('taxi', [.46, .135], { at: [0, 1.578, -.265], rot: [0, Math.PI, 0] });
    k.mirror(sd => {
      k.paint('#ece6f2').cyl(.172, .172, .18, { at: [.475, .745, 1.87], rot: [QUARTER, 0, 0], seg: 13, open: true }); lampAt(k, '#fff3cf', LAMP.HEAD, .160, [.475, .745, 1.945], .08); lampAt(k, '#ff6a5a', LAMP.TAIL, .095, [.485, .73, -1.965]); lampAt(k, '#ffb84a', LAMP.HAZARD, .052, [.57, .50, 1.965], .4); lampAt(k, '#ffb84a', LAMP.HAZARD, .058, [.55, .555, -1.995], -.2);
      k.paint(Y).ball([.055, .05, .04], { at: [.71, 1.07, .62], seg: 7, rings: 5 });
    });
  });
  k.mirror(() => k.part({ move: MOVE.LID, at: [.475, .745, 1.945], v: [.62] }, () => k.paint('#f2ae22').ball([.186, .186, .115], { at: [.475, .745, 1.945], cut: .5, rot: [.30, .08, -.22], seg: 11, rings: 4 })));   // world-weary, until it sees you
  wheels(k, {}, .31, .17, .63, [1.30, -1.30]); exhaust(k, -.38, .25, -2.04);
  return k;
}

/** Always seen from behind: doors open on a week of parcels, or shut on a promise. */
export function van() {
  const k = new PropKit(), coat = { slot: SLOT.CAR }, H = 2.46, box = new Shell([[.36, .64, 1.30, -2.14], [.46, .69, 1.32, -2.20], [1.4, .70, 1.32, -2.20], [2.20, .69, 1.30, -2.19], [2.38, .64, 1.22, -2.12], [H, .50, 1.05, -1.95]], 9);
  const cab = new Shell([[.30, .60, 2.62, .8], [.42, .68, 2.76, .8], [.80, .69, 2.74, .8], [1.02, .67, 2.50, .8], [1.60, .60, 1.95, .8], [1.86, .50, 1.62, .8], [1.92, .30, 1.40, .8]], 4.5);
  k.part({ move: MOVE.BOB, v: [.014] }, () => {
    k.paint('#fff', coat); box.skin(k, { up: 1 }); cab.skin(k, { up: 1 }); k.paint(C.glass, glass()); for (const sd of [1, -1]) cab.pane(k, 'side', sd, [[2.20, 1.85], 1.36], [1.08, 1.60], { round: 7 }); cab.pane(k, 'end', 1, [[-.54, -.46], [.54, .46]], [1.08, 1.62], { n: [5, 2] });
    for (const sd of [1, -1]) { k.paint('#fff', coat).print('van', () => box.pane(k, 'side', sd, along(sd, .95, -1.85), [1.05, 2.18], { n: [6, 2], round: 99, lift: .012 })); }
    k.paint(C.coral, { as: PAINT.STRIPE, arg: .30 }).rbox([1.36, .17, .12], .03, { at: [0, .45, -2.24], seg: 1 }); k.paint(C.cream).sign('plate', [.40, .125], { at: [0, .455, -2.305], rot: [0, Math.PI, 0] });
    k.mirror(sd => { for (const [y, c, lamp] of [[.66, '#ff6a5a', LAMP.TAIL], [.83, '#ffb84a', LAMP.HAZARD]]) k.paint(c, { as: PAINT.LAMP, arg: lamp }).rbox([.10, .15, .05], .02, { at: [.61, y, -2.215], seg: 1 }); k.paint('#fff', coat).rbox([.07, .24, .13], .03, { at: [.76, 1.32, 2.0], seg: 1 }); });
    k.only(2, 3, () => {                                     // shut: two doors, a handle, and the firm's motto
      k.paint('#fff', coat); for (const sd of [1, -1]) box.pane(k, 'end', -1, [sd * .02, sd * .60], [.60, 2.26], { n: [5, 3], round: 12, lift: .012 });
      k.paint('#fff', coat).print('van', () => box.pane(k, 'end', -1, [.56, -.56], [1.42, 1.98], { n: [10, 1], round: 99, lift: .030 })); k.paint('#ece6f2').box([.03, .30, .04], { at: [.07, 1.12, -2.24], one: true }).box([.03, .30, .04], { at: [-.07, 1.12, -2.24], one: true });
    });
    for (const i of [0, 1]) k.only(i, 3, () => {             // open
      k.paint('#41335c'); box.pane(k, 'end', -1, [.59, -.59], [.60, 2.27], { n: [2, 2], round: 14, lift: .012 });
      for (const sd of [1, -1]) k.part({ move: MOVE.ROCK, at: [sd * .66, 1.4, -2.2], v: [0, .12, 2.4] }, () => k.group({ at: [sd * .665, 1.43, -2.2], rot: [0, sd * -.10, 0] }, () => {
        k.paint('#fff', coat).box([.045, 1.68, .58], { at: [0, 0, -.30] }); k.paint(C.glass, glass()).box([.052, .34, .30], { at: [0, .52, -.30], one: true });
      }));
    });
  });
  const parcel = (x, y, w, h, d, colour, rnd, extra) => k.part({ move: MOVE.FLY, at: [x, y + h / 2, -2.22], v: [-x * 4 + (rnd - .5) * 2, 3 + 4 * rnd, .7 + .4 * rnd], rnd }, () => k.group({ at: [x, y + h / 2, -2.20], rot: [0, (rnd - .5) * .25, 0] }, () => { k.paint(colour).box([w, h, d]); extra?.(w, h, d); }));
  const string = colour => (w, h, d) => k.paint(colour).box([.035, h * 1.01, d * 1.02], { one: true }).box([w * 1.01, .035, d * 1.02], { one: true });
  for (const i of [0, 1]) k.only(i, 3, () => {
    parcel(-.29, .62, .54, .46, .34, C.cardboard, .15, string(C.coral)); parcel(.28, .62, .56, .38, .40, '#c98f62', .42, (w, h, d) => k.paint('#f3dcb4').sign('fragile', [.42, .21], { at: [0, 0, -d / 2 - .008], rot: [0, Math.PI, Math.PI] }));
    parcel(-.33, 1.10, .44, .34, .30, C.rose, .63, string(C.cream)); parcel(.10, 1.02, .34, .34, .32, C.teal, .28, string(C.cream)); parcel(.42, 1.02, .28, .62, .28, C.cardboard, .87); parcel(-.12, 1.46, .74, .20, .34, '#e8c490', .55, string(C.navy));
    if (i) k.part({ move: MOVE.FLY, at: [.05, 1.75, -2.24], v: [.6, 6, .9], rnd: .36 }, () => { k.paint(C.clay).cyl(.075, .10, .15, { at: [.05, 1.74, -2.24], seg: 9 }); k.paint(C.leaf).pill(.065, .16, { at: [.05, 1.93, -2.24], seg: 8, rings: 3 }).pill(.035, .06, { at: [.15, 1.95, -2.24], seg: 6, rings: 2 }).pill(.035, .05, { at: [-.045, 1.90, -2.24], seg: 6, rings: 2 }); });
    else parcel(.0, 1.67, .36, .30, .26, '#f0c64e', .74, string(C.coral));
  });
  wheels(k, coat, .36, .20, .61, [2.0, -1.45]); exhaust(k, -.40, .30, -2.24);
  return k;
}

/** A long, round-shouldered city bus with lights on and somewhere vague to go. */
export function bus() {
  const k = new PropKit(), coat = { slot: SLOT.CAR }, B = new Shell([[.30, .64, 4.84, -4.84], [.42, .69, 4.95, -4.95], [1.2, .70, 5.0, -5.0], [2.2, .695, 4.97, -4.98], [2.64, .67, 4.88, -4.90], [2.88, .60, 4.70, -4.75], [3.0, .46, 4.4, -4.5], [3.04, .22, 4.0, -4.1]], 7);
  k.part({ move: MOVE.BOB, v: [.018] }, () => {
    k.paint('#fff', coat); B.skin(k, { up: 1, long: true });
    for (const sd of [1, -1]) {
      k.paint(C.cream); B.pane(k, 'side', sd, [4.55, -4.55], [1.38, 2.48], { n: [8, 2], round: 24, lift: .008 });
      for (let i = 0; i < 6; i++) { const z = 3.72 - i * 1.49; k.paint('#7f93b8', glass(1)); B.pane(k, 'side', sd, [z + .62, z - .62], [1.52, 2.34], { n: [3, 3], round: 7, lift: .017 }); if ((i * 7 + (sd > 0 ? 1 : 3)) % 3) figure(k, (u, v, o) => B.pane(k, 'side', sd, u, v, { ...o, n: o.n.map(n => Math.min(n, 4)) }), z + (i % 2 ? .22 : -.18), 1.80, .125); }
    }
    // front
    k.paint('#7f93b8', glass(1)); B.pane(k, 'end', 1, [[-.60, -.56], [.60, .56]], [1.34, 2.36], { n: [8, 3], round: 8, lift: .014 }); driver(k, B, .30, 1.74, .13);
    for (const s of [1, -1]) k.paint(C.ink, { emis: .55 }).print('bus', () => B.pane(k, 'end', s, [-s * .47, s * .47], s > 0 ? [2.46, 2.72] : [2.42, 2.62], { n: [12, 2], round: 99, lift: .035 }));
    k.paint('#ece6f2').tube([[-.34, .98, 4.985], [0, .90, 5.0], [.34, .98, 4.985]], .026, { seg: 8, sides: 5 }); bumper(k, .46, 4.93, 1.28, .075); k.paint(C.cream).sign('plate', [.42, .13], { at: [0, .48, 5.01] });
    k.mirror(sd => {
      k.paint('#ece6f2').cyl(.155, .155, .05, { at: [.44, .78, 4.965], rot: [QUARTER, 0, 0], seg: 13 }); lampAt(k, '#fff3cf', LAMP.HEAD, .132, [.44, .78, 4.985]); lampAt(k, '#ffb84a', LAMP.HAZARD, .06, [.60, .64, 4.93], .4);
      k.paint(C.iron).tube([[.62, 2.52, 4.80], [.74, 2.52, 4.98], [.78, 2.36, 5.0]], .018, { seg: 6, sides: 4 }).rbox([.13, .30, .07], .03, { at: [.78, 2.22, 4.99], seg: 1 });   // ears
      for (const [y, c, lamp] of [[1.24, '#ff6a5a', LAMP.TAIL], [1.03, '#ffb84a', LAMP.HAZARD], [.84, '#ff6a5a', LAMP.TAIL]]) lampAt(k, c, lamp, .072, [.585, y, -4.955]);
    });
    // back
    k.paint('#7f93b8', glass(1)); B.pane(k, 'end', -1, [-.50, .50], [1.72, 2.32], { n: [6, 2], round: 6, lift: .014 }); figure(k, (u, v, o) => B.pane(k, 'end', -1, u, v, o), .20, 1.98, .115);
    k.paint(C.cream).print('ad', () => B.pane(k, 'end', -1, [.48, -.48], [1.12, 1.62], { n: [10, 1], round: 99, lift: .026 })); k.paint('#fff', coat).print('grille', () => B.pane(k, 'end', -1, [-.40, .40], [.66, .96], { n: [3, 1], round: 9, lift: .016 }));
    bumper(k, .44, -4.93, 1.28, .07); k.paint(C.cream).sign('plate', [.42, .13], { at: [0, .45, -5.01], rot: [0, Math.PI, 0] }); k.paint(C.cream).rbox([.84, .16, 1.9], .07, { at: [0, 3.06, -2.2], seg: 1 });
  });
  wheels(k, coat, .45, .22, .60, [3.05, -2.95]); exhaust(k, -.42, .30, -4.98);
  return k;
}
