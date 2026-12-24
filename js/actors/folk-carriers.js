// People carrying things that ought to have gone in a van. Whatever hangs over the road has a dead straight lower edge
// at the height you have to get under, and nobody stands under it.
import { SLOT } from '../gfx/kit.js';
import { clamp, lerp, smooth } from '../core/rng.js';
import { Spring, TAU, pulse, toss, turnTo } from './folk-rig.js';
import { figure, walk, place, feet, hand, grab } from './folk-body.js';
import { PRINT, WARP } from './folk-ink.js';

const A = [0, 0, 0], B = [0, 0, 0], PI = Math.PI, out = t => 1 - (1 - clamp(t)) ** 3, frac = x => x - Math.floor(x);
const EDGE = 2.74;                                       // where the bearers stand: the last of the asphalt
const crew = (k, who, o) => figure(k, { who, wear: 'overalls', hat: 'cap', hatColor: '#fff6e6', gloves: '#fff6e6', build: who ? [1.08, 1.0] : [.98, 1.05], belly: who ? 1.2 : 1, moustache: !!who, ...o });
/** Small steps on the spot, in time: nobody can hold still under a weight. */
const shuffle = (p, J, x, z, ry, b, wide = .13) => { const l = Math.max(0, Math.sin(b * TAU)) * .05, r = Math.max(0, -Math.sin(b * TAU)) * .05; feet(p, J, x, z, ry, wide, .10, -wide, -.08, l, r); };
/** A long thin bar in n pieces, so that it can bend. */
const bar = (k, w, h, d, x, y, z, n) => k.fuse(() => { for (let i = 0; i < n; i++) k.box([w / n, h, d], { at: [x + (i + .5 - n / 2) * w / n, y, z], skip: (i ? 'nx ' : '') + (i < n - 1 ? 'px' : ''), one: true }); });

// ---- sofa ---------------------------------------------------------------------------------------------------
const ZED = [[-.5, -.5], [.5, -.5], [.5, -.28], [-.16, -.28], [.5, .30], [.5, .5], [-.5, .5], [-.5, .28], [.14, .28], [-.5, -.30]];
const sofa = {
  max: 5,
  build(k) {
    const J = { crew: [crew(k, 0), crew(k, 1)] }; J.sofa = k.joint([0, 1.08, 0], 0);
    k.paint('#f3cf9d').box([4.72, .11, .84], { at: [0, 1.135, 0] }); const c = (hex = '#ffffff') => k.paint(hex, { slot: SLOT.UMBRELLA, fade: [.88, 1.04] }); k.who = 2; k.print(PRINT.WEAVE);
    c().rbox([4.5, .24, .80], .06, { at: [0, 1.30, 0], seg: 1 }).rbox([4.44, .66, .22], .10, { at: [0, 1.67, -.31], seg: 1 }); k.print(0); c('#f4ecff'); for (const x of [-1.40, 0, 1.40]) k.rbox([1.36, .17, .66], .06, { at: [x, 1.48, .06], seg: 1 });
    c(); k.mirror(() => k.rbox([.26, .44, .84], .06, { at: [2.25, 1.40, 0], seg: 1 }).cyl(.155, .155, .86, { at: [2.25, 1.62, 0], rot: [PI / 2, 0, 0], seg: 12 })); k.who = 3; c().rbox([.42, .40, .16], .07, { at: [-1.78, 1.76, -.10], rot: [-.25, .2, .12], seg: 1 }); k.who = 0;
    // the cat, which is not going to be told about any of this
    J.cat = k.joint([.42, 1.56, .08], J.sofa); k.paint('#f0a04b').fuse(() => k.ball([.30, .155, .215], { at: [.42, 1.66, .06], seg: 13, rings: 7 })); k.paint('#fff1dc').ball([.20, .075, .10], { at: [.40, 1.60, .20], seg: 9, rings: 5 }); k.paint('#d9812f'); for (const [x, r] of [[.30, .14], [.42, .158], [.54, .14]]) k.torus(r, .016, { at: [x, 1.665, .05], rot: [0, 0, PI / 2], seg: 8, tube: 4, arc: PI });
    J.head = k.joint([.66, 1.63, .16], J.cat); k.paint('#f0a04b').ball([.115, .095, .10], { at: [.68, 1.645, .20], seg: 10, rings: 6 }); for (const s of [1, -1]) k.cyl(.042, .004, .075, { at: [.68 + s * .062, 1.745, .185], rot: [0, 0, -s * .25], seg: 5 }); k.paint('#fff1dc').ball([.052, .038, .045], { at: [.68, 1.618, .28], seg: 7, rings: 4 }); k.tiny(() => { k.paint('#2a2036'); for (const s of [1, -1]) k.torus(.022, .0055, { at: [.68 + s * .046, 1.660, .292], rot: [PI / 2, 0, 0], arc: PI, seg: 5, tube: 3 }); });
    J.tail = k.joint([.16, 1.60, .16], J.cat); k.paint('#d9812f').tube([[.14, 1.62, .08], [.10, 1.60, .20], [.24, 1.59, .30], [.42, 1.59, .33]], t => .038 - .014 * t, { seg: 8, sides: 6 });
    J.zeds = [0, 1].map(() => { const j = k.joint([0, 0, 0], J.sofa); k.tiny(() => k.paint('#fffaf0', { emis: 1.6 }).slab(ZED, .16)); return j; });
    return J;
  },
  enter(a) { a.p.num[6] = 1; a.m = { tip: new Spring(2.2, .2), shh: a.rnd(2) < .5 ? 0 : 1 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, after = pulse(a.near, .02, 1.7); if (a.bump) m.tip.kick(1.3 * a.dir);
    // it only ever sways upward: the edge you slide under stays where it is
    const up = toss(t, .72, .78) + toss(t - .72, .30, .10), tip = m.tip.step(dt, 0) * .5, sway = .012 * (1 + Math.sin(b * PI)); p.turn(J.sofa, 0, 0, tip, 0, up + sway + Math.abs(tip) * 1.8, 0);
    const cy = Math.max(0, toss(t - .03, .98, 1.15) - up), br = Math.sin(b * PI / 2) * .5 + .5; p.turn(J.cat, 0, hurt ? .5 * pulse(t, 0, .98) : 0, hurt ? -.5 * pulse(t, 0, .98) : 0, 0, cy, 0, 1, 1 + br * .055, 1); p.turn(J.head, 0, 0, br * -.03); p.turn(J.tail, 0, .12 * Math.max(0, Math.sin(b * TAU / 4)) ** 8, 0);
    for (let i = 0; i < 2; i++) { const f = frac(b / 4 + i * .5), s = .24 * Math.sin(PI * Math.min(1, f * 1.15)) * (f < .87 && a.u < 15 ? 1 : 0); p.turn(J.zeds[i], 0, 0, .15 * Math.sin(f * 9), .78 + f * .34 + .05 * Math.sin(f * 7), 1.84 + f * .62 + cy, .16, s, s, s); }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, q = J.crew[i], ry = -s * PI / 2, x = s * EDGE, fast = i === m.shh ? after : 0, look = hurt ? 0 : fast * clamp(turnTo(ry, a.look), -1.4, 1.4);
      place(p, q, x, -.045 + .015 * Math.sin(b * TAU + i * PI), 0, ry, -.10 + up * .12, s * .02 * Math.sin(b * PI), hurt ? -.55 * Math.min(1, up * 3) : .05 + .06 * Math.sin(b * PI), look); shuffle(p, q, x, 0, ry, b + i * .5);
      for (const h of [1, -1]) { const hz = -s * h * .23; p.at(J.sofa, s * 2.36, 1.07, hz, A); if (fast > .05 && h === (i ? 1 : -1)) { p.at(q.head, .02, 1.53, .19, B); for (let c = 0; c < 3; c++) A[c] = lerp(A[c], B[c], Math.min(1, fast * 2)); } grab(p, q, h, A[0], A[1] - .02, A[2], .6, .9, .2); }   // "shh"
    }
  },
};

// ---- glass --------------------------------------------------------------------------------------------------
const glass = {
  max: 4,
  build(k) {
    const J = { crew: [crew(k, 0, { hat: 'beanie', hatColor: null }), crew(k, 1)] }; J.pane = k.joint([0, 1.10, 0], 0); const W = 4.84, n = 14; k.soft(WARP.PANE, 1);
    k.clear(() => { k.paint('#ffffff').print(PRINT.SKY); for (let i = 0; i < n; i++) k.card([W / n, 1.36], { at: [(i + .5 - n / 2) * W / n, 1.80, 0] }); }); k.print(PRINT.TAPE).paint('#ffffff', { emis: .35 }); bar(k, W, .115, .05, 0, 1.158, 0, n); k.print(0).paint('#dff3f7', { emis: .4 }); bar(k, W, .035, .035, 0, 2.482, 0, n);
    k.mirror(() => { k.box([.035, 1.36, .035], { at: [W / 2 - .018, 1.80, 0], one: true }); k.paint('#d9a56b').box([.20, .20, .09], { at: [W / 2 - .09, 2.40, 0], one: true }).paint('#dff3f7', { emis: .4 }); }); k.soft();
    k.on(J.crew[0].armR + 1).paint('#ff9d6e').ball([.10, .05, .085], { at: [-.205, .80, .02], seg: 8, rings: 5 }); return J;
  },
  enter(a) { a.p.num[6] = 1; a.m = { ring: new Spring(4.6, .055), fear: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, after = pulse(a.near, .02, 1.6); if (a.bump) m.ring.kick(-7.5); else if (a.near >= 0 && a.near <= dt * 1.5) m.ring.kick(-.9);
    p.num[0] = m.ring.step(dt, 0); p.num[4] = a.seed * 3; const up = toss(t, .66, .70), sway = .010 * (1 + Math.sin(b * PI)); p.turn(J.pane, 0, 0, 0, 0, up + sway, 0); const scared = hurt ? smooth(0, .08, t) * (1 - smooth(.85, 1.15, t)) : 0, phew = hurt ? smooth(1.0, 1.3, t) * (1 - smooth(2, 2.4, t)) : 0;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, q = J.crew[i], ry = -s * PI / 2, x = s * (EDGE + .02), w = b * TAU;
      place(p, q, x, -.03 + .02 * scared - phew * .05, 0, ry, .02 + up * .1 + phew * .25, 0, hurt ? -.1 - up * .4 + phew * .5 : .04, hurt ? 0 : after * clamp(turnTo(ry, a.look), -1.4, 1.4), 0); shuffle(p, q, x, 0, ry, scared > .3 ? 0 : b + i * .5);
      p.at(J.pane, s * 2.40, 1.09, .02, A); grab(p, q, i ? 1 : -1, A[0], A[1] - .02, A[2] + .05, .6, .9, .2); p.at(J.pane, s * 2.42, 1.80, 0, B);
      // one holds, the other can never quite get that spot off
      if (!i && !hurt) { B[0] += .10 + .07 * Math.cos(w); B[1] += -.06 + .09 * Math.sin(w); B[2] += .09; } if (phew > 0) { p.at(q.head, i ? .10 : -.10, 1.72, .14, A); for (let c = 0; c < 3; c++) B[c] = lerp(B[c], A[c], phew); } grab(p, q, i ? -1 : 1, B[0], B[1], B[2] - (i || hurt ? .03 : 0), .9, .5, .2);
    }
  },
};

// ---- ladder: from the silent films, where turning round was a contact sport ----------------------------------
const ladder = {
  max: 5,
  build(k) {
    const J = {}; J.crew = k.joint([0, 0, 0], 0); const q = J.man = figure(k, { wear: 'overalls', top: '#fff6e6', bottom: '#f6efdf', hat: 'paper', hair: 'short', shoe: '#f6efdf', moustache: true, build: [1.04, 1.06] }); k.parent[q.hips] = J.crew;
    k.tiny(() => { k.on(q.chest); for (const [x, y, z, r, c] of [[.07, 1.02, .175, .028, '#e8604c'], [-.09, 1.16, .165, .020, '#2f8f86'], [.02, 1.10, .180, .016, '#f2c14e']]) k.paint(c).ball([r, r * 1.3, .01], { at: [x, y, z], seg: 6, rings: 3 }); });
    J.ladder = k.joint([0, 1.12, 0], J.crew); const L = 4.45, X = -1.24, wood = '#f5b95c'; k.paint(wood, { emis: 1.3 }).box([L, .09, .055], { at: [X, 1.515, .19] }).print(PRINT.TAPE).paint('#ffffff', { emis: 1.4 }).box([L, .12, .06], { at: [X, 1.18, .19], one: true }).print(0); k.paint('#e09a3e', { emis: 1.25 }); for (let i = 0; i < 11; i++) k.box([.055, .26, .036], { at: [X + (i - 5) * .41, 1.355, .19], one: true });
    k.tiny(() => { for (const [x, y, c] of [[-2.2, 1.152, '#e8604c'], [-.9, 1.515, '#2f8f86'], [.35, 1.152, '#7a6bb0'], [-2.9, 1.515, '#fff6e6']]) k.paint(c).box([.15, .069, .058], { at: [x, y, .19], one: true }); });
    J.rag = k.joint([-3.36, 1.55, .19], J.ladder); k.paint('#e8463c', { emis: .4 }).slab([[-.11, 0], [-.16, -.36], [-.02, -.30], [.10, -.37], [.09, 0]], .02, { at: [-3.36, 1.56, .23] });
    J.bird = k.joint([-2.55, 1.548, .19], J.ladder); pigeonShape(k, -2.55, 1.548, .19);
    J.pot = k.joint([0, 0, 0], J.crew); k.paint('#dfe6ee').cyl(.115, .13, .23, { at: [0, -.30, 0], seg: 11 }); k.paint('#ffffff', { slot: SLOT.UMBRELLA }).cyl(.137, .133, .06, { at: [0, -.19, 0], seg: 11 }); k.tiny(() => k.paint('#3a3550').torus(.125, .008, { at: [0, -.18, 0], rot: [PI / 2, 0, 0], arc: PI, seg: 8, tube: 4, scale: [1, 1, 1.5] })); return J;
  },
  enter(a) { a.p.num[6] = a.p.num[5] = 1; a.m = { o: Math.sign(a.e.lane) || 1, face: a.rnd(1) < .5 ? 1 : -1, ph: a.rnd(2), turn: 0, bird: new Spring(3, .2), pot: new Spring(1.4, .12) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, o = m.o, q = J.man, t = a.hit, hurt = t >= 0, b = a.beat, dir = Math.abs(a.vx) > .3 && !hurt ? Math.sign(a.vx) : 0; if (dir) m.face = dir; if (a.bump) { m.bird.kick(9); m.pot.kick(6); }
    // coming up to you he only dithers; once you are past he turns to see who that was, and so does the ladder
    const dither = .085 * Math.sin(b * PI / 2) * smooth(7, 15, a.u), late = a.near >= 0 ? o * PI * smooth(0, .75, a.near) : 0, struck = hurt ? -o * TAU * out(t / 1.05) : 0, yaw = (o > 0 ? 0 : PI) + dither + late + struck, whirl = hurt ? 1 - smooth(.5, 1.05, t) : 0;
    a.ry = 0; p.turn(J.crew, 0, yaw, 0, o * 1.95, 0, 0); const f = m.face * o, ry = f * PI / 2, amp = clamp(a.speed / 2, 0, 1) * (hurt ? 0 : 1); m.ph += a.speed * dt / (.9 + .38 * a.speed);
    place(p, q, 0, -.02 + whirl * .04, 0, ry, .05 - whirl * .10, 0, .04, a.near >= 0 ? 0 : clamp(turnTo(yaw + ry, a.look), -1, 1) * smooth(18, 9, a.u) * .8, 0);
    if (amp > .1) walk(p, q, m.ph, amp, 0); else { const c = Math.cos(yaw), s = Math.sin(yaw), step = Math.sin((hurt ? t * 5 : a.near >= 0 ? a.near * 4 : 0) * TAU) * (whirl > 0 || (a.near >= 0 && a.near < .8) ? .07 : 0); feet(p, q, o * 1.95, 0, yaw + ry, .13, .08, -.13, -.08, Math.max(0, step), Math.max(0, -step)); }
    const jog = Math.abs(Math.sin(m.ph * TAU)) * .02 * amp; p.turn(J.ladder, 0, 0, whirl * .05 * Math.sin(t * 20), 0, jog, 0); const near = f > 0 ? -1 : 1;           // the arm on the ladder's side goes through it
    p.at(J.ladder, .16 * near, 1.20, .22, A); grab(p, q, near, A[0], A[1], A[2], .9, .8, -.2); const pa = m.pot.step(dt, whirl * 1.1 + .08 * Math.sin(m.ph * TAU) * amp);
    hand(p, q, -near, -near * (.27 + whirl * .22), .92 + whirl * .3, .02, .6, .6, .4); p.at((near > 0 ? q.armR : q.armL) + 1, -near * .205 * q.bw, .80 * q.bh, .02, B); const c = Math.cos(yaw), s = Math.sin(yaw), wx = B[0] - o * 1.95, wz = B[2]; p.turn(J.pot, 0, 0, pa * .8, c * wx - s * wz, B[1], s * wx + c * wz);
    p.turn(J.rag, .15 * Math.sin(b * PI) + whirl * .9, 0, .2 * Math.sin(b * PI / 2)); const fl = Math.abs(m.bird.step(dt, 0)); p.turn(J.bird, 0, .3 * Math.sin(b * PI / 2), fl * .2, 0, fl * .22, 0);
  },
};
/** A pigeon that is staying where it is. */
export function pigeonShape(k, x, y, z) {
  k.paint('#9a9fc0').ball([.115, .078, .068], { at: [x, y + .085, z], rot: [0, 0, .25], seg: 9, rings: 6 }).paint('#7f84a8').box([.14, .018, .07], { at: [x - .15, y + .055, z], rot: [0, 0, .2], one: true }); k.paint('#7fb09a').ball([.045, .055, .045], { at: [x + .095, y + .145, z], seg: 7, rings: 5 }); k.paint('#9a9fc0').ball([.045, .042, .042], { at: [x + .115, y + .19, z], seg: 8, rings: 5 }); k.tiny(() => k.paint('#f0b48a').cyl(.014, .003, .045, { at: [x + .172, y + .183, z], rot: [0, 0, -PI / 2], seg: 5 }));
}

// ---- piano: he has eight bars to go --------------------------------------------------------------------------
const piano = {
  max: 4, give: { half: 1.50, time: .42, push: 1.4 },
  build(k) {
    const J = {}, lac = '#54407a'; J.dolly = k.joint([0, 0, 0], 0); k.paint('#e6b176').box([3.06, .10, 1.52], { at: [0, .205, 0] }); k.paint('#3a3550').mirror(() => { for (const z of [.58, -.58]) k.cyl(.085, .085, .07, { at: [1.32, .085, z], rot: [0, 0, PI / 2], seg: 10 }); });
    k.paint(lac, { fade: [.86, 1.05] }).box([2.74, .66, .50], { at: [0, .585, -.44] }).box([2.74, .52, .36], { at: [0, 1.17, -.50] }); k.paint(lac).print(PRINT.GLOSS).box([2.88, .055, .50], { at: [0, 1.455, -.46] }).print(0); k.mirror(() => k.box([.13, .30, .40], { at: [1.305, .955, -.07] }));
    k.paint('#ffffff', { emis: .3 }).print(PRINT.KEYS).add([{ p: [-1.24, .86, .14], n: [0, .72, .69], uv: [0, 0] }, { p: [1.24, .86, .14], n: [0, .72, .69], uv: [1, 0] }, { p: [1.24, 1.07, -.14], n: [0, .72, .69], uv: [1, 1] }, { p: [-1.24, 1.07, -.14], n: [0, .72, .69], uv: [0, 1] }], [0, 1, 2, 0, 2, 3]).print(0); k.paint(lac).box([2.60, .07, .30], { at: [0, .835, -.02], one: true });
    J.lid = k.joint([0, 1.09, -.16], J.dolly); k.paint('#6b549a').box([2.48, .30, .03], { at: [0, 1.245, -.19], rot: [-.20, 0, 0], one: true }); k.paint('#fff8e8', { emis: .25 }).card([.30, .24], { at: [-.26, 1.255, -.152], rot: [-.20, 0, .02] }).card([.30, .24], { at: [.05, 1.258, -.152], rot: [-.20, 0, -.03] });
    k.on(J.dolly); k.mirror(() => { k.paint('#ffcf6e').cyl(.06, .03, .05, { at: [1.18, 1.505, -.42], seg: 8 }); k.paint('#fff6e6').cyl(.042, .040, .17, { at: [1.18, 1.60, -.42], seg: 7 }); k.paint('#ffc65a', { emis: 1.9 }).ball([.052, .095, .052], { at: [1.18, 1.77, -.42], seg: 7, rings: 5 }); });
    k.paint('#b5476a').cyl(.21, .22, .075, { at: [-.30, .66, .47], seg: 12 }); k.paint('#3a3550').cyl(.16, .035, .40, { at: [-.30, .45, .47], seg: 8 });
    const q = J.man = figure(k, { wear: 'suit', top: '#f0644f', bottom: '#5b5480', shoe: '#2d2a3f', hair: 'curly', hairColor: '#efe9ee', mouth: 'flat' }); k.parent[q.hips] = J.dolly; J.tails = k.joint([0, .92, -.10], q.hips); k.paint('#f0644f', { fade: [.88, 1] }).mirror(() => k.slab([[.015, .95], [.02, .34], [.075, .30], [.125, .36], [.15, .95]], .03, { at: [0, 0, -.145] })); return J;
  },
  enter(a) { a.m = { rock: new Spring(2.6, .16), lid: new Spring(5, .28), l: 0, r: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, q = J.man, t = a.hit, hurt = t >= 0, b = a.beat, after = pulse(a.near, 0, 1.4); if (a.bump) m.rock.kick(2.2 * -a.dir); const rock = m.rock.step(dt, 0);
    p.turn(J.dolly, 0, hurt ? -a.dir * .20 * pulse(t, 0, 1) : .008 * Math.sin(b * PI), rock * .20, 0, Math.abs(rock) * .22, .03 * Math.sin(b * PI / 2)); const shut = hurt && t < 1.5 ? 1 : 0, lid = m.lid.step(dt, shut); p.turn(J.lid, Math.min(lid, 1.0) * 2.35);
    // hands leap on every half beat; every fourth bar he lets the audience see his wrist
    const h = b * 2, i = Math.floor(h), e = clamp((h - i) * 2.6), at = (n, s) => (Math.sin((n + a.seed * 9) * 12.9898 * s) * 43.7585 % 1), hop = Math.sin(PI * e) * .16, flair = hurt ? 0 : pulse(frac(b / 8) * 8, 6.9, 8), xl = -.72 + .34 * lerp(at(i - 1, 1), at(i, 1), e), xr = .20 + .36 * lerp(at(i - 1, 2), at(i, 2), e), sw = .10 * Math.sin(b * PI);
    const alarm = hurt ? smooth(0, .06, t) * (1 - smooth(1.4, 1.8, t)) : 0; place(p, q, -.30, -.10 + alarm * .10, .44, PI, .20 - alarm * .42 - flair * .3 + .05 * Math.sin(b * TAU), sw, .30 - alarm * .3 - flair * .5 + .10 * Math.sin(b * TAU), alarm * clamp(turnTo(PI, a.look), -1.3, 1.3) + after * eye(a, PI), sw);
    p.at(J.dolly, -.16, .33, .02, A); p.at(J.dolly, -.44, .33, .06, B); p.reach(q.legR, A[0], A[1], A[2], .1, 0, -1); p.reach(q.legL, B[0], B[1], B[2] + .05 * Math.max(0, Math.sin(b * TAU)), -.1, 0, -1); p.turn(J.tails, .25 + .08 * Math.sin(b * TAU));
    p.at(J.dolly, lerp(xl, -.62, alarm), .98 + hop + alarm * .74, .02 + alarm * .30, A); p.at(J.dolly, lerp(xr, .02, alarm), .98 + hop + alarm * .80 + flair * .62, .02 + alarm * .30 + flair * .22, B); grab(p, q, 1, A[0], A[1] + .03, A[2] + .05, .9, .5, .3); grab(p, q, -1, B[0], B[1] + .03, B[2] + .05, .9, .5, .3);
  },
};
const eye = (a, ry) => clamp(turnTo(ry + a.ry, a.look), -1.3, 1.3);

// ---- drone: your parcel is on its way through you -------------------------------------------------------------
const ROTORS = [[.47, .25], [-.47, .25], [.47, -.25], [-.47, -.25]];
const drone = {
  max: 6,
  build(k) {
    const J = {}; J.body = k.joint([0, 1.70, 0], 0); k.paint('#ffffff', { slot: SLOT.UMBRELLA, fade: [.86, 1.05], emis: .2 }).rbox([.54, .20, .42], .08, { at: [0, 1.80, 0], seg: 2 }); k.paint('#fff6e6').rbox([.34, .07, .28], .03, { at: [0, 1.91, 0], seg: 1 });
    k.paint('#5a5480'); for (const [x, z] of ROTORS) k.tube([[x * .45, 1.82, z * .5], [x * .8, 1.87, z * .85], [x, 1.88, z]], .030, { seg: 3, sides: 6 }).cyl(.045, .035, .09, { at: [x, 1.915, z], seg: 8 }); k.paint('#ffffff', { slot: SLOT.UMBRELLA, emis: .2 }); for (const [x, z] of ROTORS) k.torus(.236, .020, { at: [x, 1.945, z], seg: 16, tube: 4 }); k.clear(() => { k.paint('#eef2ff'); for (const [x, z] of ROTORS) k.mat([.50, .50], { at: [x, 1.965, z] }); });
    k.paint('#2f3350').ball([.105, .085, .06], { at: [0, 1.79, .205], seg: 11, rings: 7 }); k.tiny(() => { k.mirror(s => k.paint(s > 0 ? '#5dffb0' : '#ff5a4d', { emis: 1.9 }).ball(.032, { at: [.47, 1.845, .285], seg: 6, rings: 4 })); J.calm = k.maybe(() => k.paint('#8ff0ff', { emis: 1.8 }).ball([.052, .052, .03], { at: [0, 1.795, .250], seg: 9, rings: 5 })); J.cross = k.maybe(() => k.paint('#ff6a55', { emis: 1.8 }).ball([.052, .022, .03], { at: [0, 1.795, .250], seg: 9, rings: 5 })); });
    J.box = k.joint([0, 1.72, 0], J.body); k.paint('#ffc67a', { fade: [.94, 1.02], emis: 1.42 }).box([1.02, .41, .52], { at: [0, 1.365, 0] }); k.paint('#fff1cf').box([.13, .416, .526], { at: [.12, 1.365, 0], one: true }); k.print(PRINT.TAPE).paint('#ffffff', { emis: 1.45 }).box([1.03, .13, .53], { at: [0, 1.225, 0], one: true }).print(0); k.tiny(() => { k.paint('#fffaf0').box([.24, .15, .01], { at: [-.24, 1.40, .264], one: true }).paint('#e8504a').box([.045, .10, .01], { at: [.36, 1.42, .264], one: true }).slab([[-.075, 0], [.075, 0], [0, .09]], 0, { at: [.36, 1.45, .266] }); k.paint('#5a5480').mirror(() => k.box([.03, .17, .03], { at: [.22, 1.64, 0], rot: [0, 0, .25], one: true })); }); return J;
  },
  enter(a) { a.p.num[6] = 1; a.m = { roll: new Spring(2.1, .16), swing: new Spring(1.4, .14) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, after = pulse(a.near, 0, 1.5), cross = hurt && t < 1.6; if (a.bump) { m.roll.kick(9 * a.dir); m.swing.kick(6); } const roll = m.roll.step(dt, 0), swing = m.swing.step(dt, 0), pitch = clamp(a.speed * .022, 0, .16);
    p.show(J.calm, !cross && frac(b / 4) > .05); p.show(J.cross, cross); a.ry = a.e.face + (hurt ? a.dir * TAU * out(t / .9) : after * eye(a, 0) * .8) + .10 * Math.sin(b * PI / 2) * (hurt ? 0 : 1);
    // bobs up, never down: what hangs from it hangs where it looks as if it hangs
    p.turn(J.body, .06, 0, roll * .28 + .03 * Math.sin(b * PI), 0, .035 + .045 * (1 + Math.sin(b * PI)) + toss(t, .85, .85), 0); p.turn(J.box, -.06 + swing * .05 - pitch * .2, 0, -roll * .20 - .03 * Math.sin(b * PI));
  },
};

export const CARRIERS = { sofa, glass, ladder, piano, drone };
