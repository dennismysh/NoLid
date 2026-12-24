// The parade. Marchers step on run.beat exactly, whatever the rest of the city is doing by then.
import { SLOT } from '../gfx/kit.js';
import { clamp, damp, lerp, smooth } from '../core/rng.js';
import { Spring, TAU, pulse, toss, turnTo } from './folk-rig.js';
import { figure, hat, walk, march, place, feet, hand, grab } from './folk-body.js';
import { PRINT, WARP } from './folk-ink.js';
import { wire } from './folk-walkers.js';

const A = [0, 0, 0], B = [0, 0, 0], PI = Math.PI, out = t => 1 - (1 - clamp(t)) ** 3, frac = x => x - Math.floor(x);
const RED = '#e8504a', GOLD = '#ffc24a';
/** A band member; the hat is on a joint of its own, because it will be needed. */
function bandsman(k, o = {}) { const J = figure(k, { wear: 'uniform', top: RED, bottom: '#fff3dc', shoe: '#5b4a78', gloves: '#ffffff', hair: 'short', ...o }); J.hat = k.joint([0, 1.68, 0], J.head); hat(k, 'shako', o.hatColor || '#fff6e6'); return J; }
const glance = (a, ry = a.ry) => clamp(turnTo(ry, a.look), -1.3, 1.3);

// ---- tuba: a sunflower with feet ------------------------------------------------------------------------------
const tuba = {
  max: 5, give: { half: .55 },
  build(k) {
    const J = bandsman(k, { belly: 1.32 }); J.cheeks = k.joint([0, 1.565, .09], J.head); k.tiny(() => k.paint('#ffffff', { slot: SLOT.SKIN }).mirror(() => k.ball([.058, .052, .055], { at: [.085, 1.565, .095], seg: 7, rings: 5 })));
    J.horn = k.joint([0, 1.12, 0], J.chest); k.paint(GOLD).print(PRINT.GLOSS); k.torus(.375, .070, { at: [.02, 1.10, .03], rot: [.55, 0, -.72], seg: 20, tube: 8 }).tube([[.31, 1.33, -.10], [.38, 1.58, -.24], [.27, 1.80, -.36], [.10, 1.86, -.40]], .072, { seg: 8, sides: 7 }).tube([[-.27, .94, .28], [-.20, 1.30, .36], [-.05, 1.52, .30], [0, 1.545, .19]], .024, { seg: 8, sides: 5 }); k.print(0);
    k.tiny(() => { for (let i = 0; i < 3; i++) k.paint(GOLD).cyl(.03, .03, .13, { at: [-.10 + i * .07, 1.05, .37], seg: 7 }).paint('#fff6e6').cyl(.024, .024, .03, { at: [-.10 + i * .07, 1.13, .37], seg: 7 }); });
    const bell = [[.072, 0], [.092, .10], [.15, .20], [.28, .28], [.455, .32]]; J.bell = k.joint([.08, 1.86, -.38], J.horn); k.paint(GOLD).print(PRINT.GLOSS).lathe(bell, { at: [.08, 1.86, -.38], rot: [PI / 2, 0, 0], seg: 22 }).paint('#f09a34', { fade: [.62, 1.06] }).lathe([...bell].reverse().map(([r, y]) => [r - .004, y + .004]), { at: [.08, 1.86, -.38], rot: [PI / 2, 0, 0], seg: 22 }).paint('#ffe08a').torus(.455, .026, { at: [.08, 1.86, -.06], rot: [PI / 2, 0, 0], seg: 24, tube: 6 }).print(0); return J;
  },
  enter(a) { a.m = { wob: new Spring(3.2, .10), lean: new Spring(2.2, .3) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, f = frac(run.beat), oom = Math.exp(-6 * f), pah = Math.exp(-7 * frac(run.beat + .5)) * .45, travel = clamp(a.speed / 9, 0, .55); if (a.bump) { m.wob.kick(9 * a.dir); m.lean.kick(6); } const wob = m.wob.step(dt, 0), lean = m.lean.step(dt, 0), parp = hurt ? pulse(t, 0, .42) : 0, after = pulse(a.near, 0, 1.3);
    a.ry = a.e.face + (hurt ? a.dir * TAU * out(t / .85) : 0); const bob = .035 * Math.sin(PI * frac(run.beat * 2)) + toss(t, .36, .18);
    place(p, J, 0, bob, 0, 0, -.06 - lean * .16, .05 * Math.sin(run.beat * TAU) * (hurt ? 0 : 1), -.05, after * glance(a), 0, .10 * Math.sin(run.beat * TAU) + after * glance(a) * .3); march(p, J, run.beat, hurt ? .35 : 1, travel);
    const puff = Math.max(oom, pah, parp * 1.6); p.turn(J.cheeks, 0, 0, 0, 0, 0, 0, .7 + puff * .75); p.turn(J.hat, 0, 0, wob * .05, 0, .02 * oom + toss(t - .02, .62, .50) - 0, 0); p.turn(J.horn, 0, 0, wob * .04); const s = 1 + .10 * oom + .05 * pah + .28 * parp; p.turn(J.bell, wob * .06, wob * .10, 0, 0, 0, 0, s, 1 + .10 * puff, s);
    hand(p, J, 1, .10 + .02 * Math.sin(run.beat * PI), 1.10, .40, 1, .5, .1); hand(p, J, -1, -.27, .98, .30, 1, .4, .2);
  },
};

// ---- drum: the band is named on it, in a manner of speaking ------------------------------------------------------
const drum = {
  max: 5, give: { half: .60 },
  build(k) {
    const J = bandsman(k, { moustache: true, belly: 1.1 }), ring = Array.from({ length: 24 }, (_, i) => [.5 * Math.cos(i * TAU / 24), .5 * Math.sin(i * TAU / 24)]); J.drum = k.joint([0, .98, .40], J.chest);
    k.paint('#2f8f86', { fade: [.8, 1.05] }).cyl(.485, .485, .38, { at: [0, .98, .40], rot: [PI / 2, 0, 0], seg: 22, open: true }); k.paint('#ffffff').print(PRINT.DRUM).slab(ring, 0, { at: [0, .98, .60] }).print(0); k.paint(RED); for (const z of [.585, .215]) k.torus(.497, .034, { at: [0, .98, z], rot: [PI / 2, 0, 0], seg: 24, tube: 6 });
    k.paint('#fff6e6'); k.tiny(() => { for (let i = 0; i < 12; i++) { const w = (i + .5) * TAU / 12; k.box([.02, .02, .36], { at: [.495 * Math.cos(w), .98 + .495 * Math.sin(w), .40], one: true }); } });
    J.stick = [1, -1].map(() => { const j = k.joint([0, 0, 0], 0); k.paint('#e6b176'); wire(k, .018, .2); return j; }); J.mallet = [1, -1].map(() => { const j = k.joint([0, 0, 0], 0); k.paint('#ffe9c4').ball(.095, { seg: 9, rings: 6 }); return j; }); return J;
  },
  enter(a) { a.m = { boom: new Spring(5, .12), lean: new Spring(2.2, .3) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, hitN = Math.exp(-7 * frac(run.beat)), travel = clamp(a.speed / 9, 0, .55), after = pulse(a.near, 0, 1.3); if (a.bump) { m.boom.kick(12); m.lean.kick(8); } const boom = m.boom.step(dt, 0), lean = m.lean.step(dt, 0), wide = hurt ? pulse(t, -.05, .95) : 0;
    a.ry = a.e.face + (hurt ? a.dir * TAU * out(t / .9) : 0); place(p, J, 0, .035 * Math.sin(PI * frac(run.beat * 2)) + toss(t, .40, .20), -.10, 0, -.12 - lean * .15, 0, .02, after * glance(a)); march(p, J, run.beat, hurt ? .35 : 1, travel);
    const s = 1 + .035 * hitN + Math.abs(boom) * .05; p.turn(J.drum, 0, 0, 0, 0, 0, 0, s, s, 1 - .10 * hitN); p.turn(J.hat, 0, 0, boom * .04, 0, .025 * hitN + toss(t - .02, .60, .48));
    for (let i = 0; i < 2; i++) {                          // left on the even beats, right on the odd ones
      const sd = i ? -1 : 1, f = frac(run.beat / 2 + i * .5), up = Math.max(Math.sin(PI * f) ** .7, wide), hx = sd * lerp(.52, .64, up), hy = lerp(1.02, 1.34, up) + wide * .15, hz = lerp(.44, .26, up); hand(p, J, sd, hx, hy, hz, 1, .5, .3); p.at((i ? J.armR : J.armL) + 1, sd * .205, .82, .01, A);
      const bx = sd * lerp(.33, .72, up), by = lerp(1.05, 1.62, up) + wide * .15, bz = lerp(.60, .42, up); p.line(J.stick[i], A[0], A[1], A[2], bx, by, bz); p.turn(J.mallet[i], 0, 0, 0, bx, by, bz + .03);
    }
  },
};

// ---- balloons: he weighs sixty kilos and they lift fifty-nine -----------------------------------------------------
const balloons = {
  max: 5, give: { half: .55 },
  build(k) {
    const J = figure(k, { wear: 'suit', legs: 'trousers', hat: 'bowler', moustache: true, build: [.92, 1.0] }), H = [.30, 1.70, .08], N = 15; J.bunch = k.joint(H, 0); const lift = (x, y) => clamp((y - 1.70) / 1.35);
    for (let i = 0; i < N; i++) {                          // golden angle: no two in the same place, no gaps
      const v = 1 - 2 * (i + .5) / N, w = i * 2.39996, q = Math.sqrt(1 - v * v), x = .455 * q * Math.cos(w), z = .26 * q * Math.sin(w), y = 2.44 + .38 * v, r = .205 + .03 * ((i * 7) % 5) / 4; k.who = i; k.soft(WARP.SWAY, lift);
      k.print(PRINT.GLOSS).paint('#ffffff', { slot: SLOT.PARTY, fade: [.86, 1.04], emis: .2 }).ball([r, r * 1.14, r], { at: [x, y, z], seg: 9, rings: 6 }).print(0); k.tiny(() => { k.cyl(.034, .006, .045, { at: [x, y - r * 1.17, z], seg: 5, open: true }).paint('#6d5f86').tube([H, [(H[0] + x) / 2 + .02, (H[1] + y - r) / 2, (H[2] + z) / 2], [x, y - r * 1.17, z]], .0065, { seg: 3, sides: 3 }); });
    }
    k.who = 0; k.print(PRINT.GLOSS).paint('#ff8fb0', { emis: .25 }).torus(.165, .098, { at: [-.10, 2.50, .40], rot: [PI / 2 - .1, 0, 0], seg: 16, tube: 8 }).print(0); k.tiny(() => { ['#fff3dc', '#ffc94d', '#4fc3b0', '#5a8fe0', '#fff3dc', '#ffc94d', '#4fc3b0'].forEach((c, i) => { const w = i * TAU / 7 + .3, r = .165 + (i % 2 ? .035 : -.03); k.paint(c).pill(.012, .035, { at: [-.10 + r * Math.cos(w), 2.50 + r * Math.sin(w), .492], rot: [0, 0, w * 2.3], seg: 5, rings: 1 }); }); }); k.soft(); return J;
  },
  enter(a) { a.m = { ph: a.rnd(1), x: new Spring(1.0, .14), z: new Spring(1.1, .14), lift: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, go = clamp(a.speed / 2, 0, 1) * (hurt ? 0 : 1), wind = run.chaos.wind || 0, after = pulse(a.near, 0, 1.4); if (a.bump) { m.x.kick(5 * a.dir); m.z.kick(-5); }
    const sx = m.x.step(dt, wind * .22 - clamp(a.vx * .05, -.25, .25)), sz = m.z.step(dt, 0); p.num[0] = sx * .5; p.num[1] = sz * .5; m.lift = damp(m.lift, hurt ? .95 * pulse(t, 0, 1.6) : .10 * Math.max(0, Math.sin(b * PI / 2)) + .05 * Math.abs(wind) + go * .06, hurt ? 9 : 6, dt); const y = m.lift, air = smooth(.03, .16, y);
    a.ry += turnTo(a.ry, a.speed > .5 && !hurt ? Math.atan2(a.vx, a.vz) * .7 : 0) * (1 - Math.exp(-dt * 8)); m.ph += dt * (a.speed / 1.5 + air * 1.6); place(p, J, 0, y, 0, 0, .02 - air * .10, sx * -.3, hurt ? -.35 : .02 - air * .2, (after + smooth(14, 6, a.u) * (hurt ? 0 : .6)) * glance(a), 0);
    if (go > .1 || air > .2) walk(p, J, m.ph, Math.max(go * .8, air * (hurt ? .95 : .45)), 0); else feet(p, J, 0, 0, 0, .10, .06, -.10, -.05); p.turn(J.bunch, sz * .10, 0, -sx * .22, 0, y + .012 * Math.sin(b * TAU), 0);
    grab(p, J, 1, .30, 1.68 + y, .08, .9, .7, .1); if (hurt) grab(p, J, -1, .16, 1.64 + y, .16, .5, .9, 0); else hand(p, J, -1, -.34 - air * .12, 1.02 + air * .25 + .04 * Math.sin(b * TAU), .12, .4, 1, .3);
  },
};

// ---- duck: it is only passing through -----------------------------------------------------------------------------
const YELLOW = '#ffd23f', REEL = [[1, 0], [-1, 1]];
const duck = {
  max: 3,
  build(k) {
    const J = {}; J.duck = k.joint([0, 1.15, 0], 0); k.who = 0;
    // the swimming ring is there for safety
    k.group({ at: [0, 1.572, 0], scale: [1.075, 1, .86] }, () => { for (let i = 0; i < 14; i++) k.paint(i % 2 ? '#fff6e6' : '#ee5448', { emis: .2 }).torus(1.80, .42, { rot: [0, i * TAU / 14, 0], arc: TAU / 14, seg: 2, tube: 9 }); });
    k.print(PRINT.GLOSS).paint(YELLOW, { fade: [.84, 1.03], emis: .28 }); k.fuse(() => k.ball([2.02, 1.50, 1.82], { at: [0, 2.92, -.02], seg: 22, rings: 11 }).ball([1.32, 1.05, 1.15], { at: [0, 3.75, .55], seg: 16, rings: 8 })); k.cyl(.72, .06, 1.25, { at: [0, 3.80, -1.72], rot: [-.82, 0, 0], seg: 12, scale: [1.2, 1, .7] });
    J.wing = []; k.mirror(() => { J.wing.push(k.joint([1.72, 3.55, .35], J.duck)); k.ball([.34, .78, 1.15], { at: [2.0, 3.05, -.15], rot: [.20, 0, .16], seg: 14, rings: 9 }); });
    J.head = k.joint([0, 4.30, .55], J.duck); k.ball([1.26, 1.20, 1.20], { at: [0, 5.22, .72], seg: 20, rings: 11 }); k.print(0); k.paint(YELLOW, { emis: .28 }); for (const [x, r, h] of [[0, 0, .52], [.13, -.5, .40], [-.13, .5, .40]]) k.pill([.09, .05], h, { at: [x, 6.42 + h * .3, .62], rot: [-.25, 0, r], seg: 7, rings: 2 });
    k.paint('#ff9a3c', { emis: .25 }).print(PRINT.GLOSS).ball([.72, .19, .66], { at: [0, 5.12, 1.98], rot: [-.10, 0, 0], seg: 16, rings: 8 }).print(0); J.jaw = k.joint([0, 4.98, 1.55], J.head); k.paint('#f07f2a').ball([.58, .13, .52], { at: [0, 4.95, 1.92], rot: [.06, 0, 0], seg: 14, rings: 7 });
    k.on(J.head).mirror(() => { k.paint(DARK2).ball([.17, .22, .10], { at: [.60, 5.52, 1.735], rot: [-.25, .52, 0], seg: 12, rings: 7 }); k.tiny(() => k.paint('#ffffff', { emis: 1.4 }).ball([.05, .06, .04], { at: [.62, 5.60, 1.835], seg: 7, rings: 4 }).paint('#ffab8a', { emis: .3 }).ball([.19, .13, .06], { at: [.88, 5.10, 1.535], rot: [0, .75, 0], seg: 10, rings: 5 })); });
    J.lids = k.joint([0, 5.52, 1.60], J.head); k.paint('#f2b92f', { emis: .2 }).mirror(() => k.ball([.205, .25, .135], { at: [.60, 5.53, 1.730], rot: [-.25, .52, 0], cut: .52, seg: 12, rings: 4 }));
    J.crew = REEL.map(([, i]) => { const q = figure(k, { who: i + 1, wear: 'uniform', top: RED, bottom: '#fff3dc', gloves: '#ffffff', shoe: '#5b4a78', hat: 'cap', hatColor: '#fff6e6' }); return q; });
    J.rope = [0, 1, 2, 3].map(() => { const j = k.joint([0, 0, 0], 0); k.paint('#fff6e6', { emis: .3 }); wire(k, .018, .32); return j; }); return J;
  },
  enter(a) { a.m = { jelly: new Spring(1.9, .13), ph: a.rnd(1), wake: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, after = pulse(a.near, 0, 1.8); if (a.bump) m.jelly.kick(7); else if (a.near >= 0 && a.near <= dt * 1.5) m.jelly.kick(1.2); const j = m.jelly.step(dt, 0), up = .05 * (1 + Math.sin(b * PI / 2)) + toss(t, .85, .72);
    p.num[7] = 1; m.wake = damp(m.wake, hurt && t < .9 ? 1 : after * .5, 9, dt); const back = Math.cos(a.ry) < 0;
    p.turn(J.duck, .012 * Math.sin(b * PI / 2 + 1), 0, .018 * Math.sin(b * PI / 4), 0, up, 0, 1 - j * .045, 1 + Math.max(j, -.4) * .085, 1 - j * .045); p.turn(J.head, .03 * Math.sin(b * PI / 2) + (back ? 0 : after * .16), .16 * Math.sin(b * PI / 8) + after * clamp(turnTo(a.ry, a.look), -.5, .5), j * .05); p.turn(J.jaw, m.wake * .42); p.turn(J.lids, -m.wake * .95); for (let i = 0; i < 2; i++) p.turn(J.wing[i], 0, 0, (i ? -1 : 1) * (.05 + .05 * Math.sin(b * PI) + Math.abs(j) * .5));
    // two people who thought they were taking the duck for a walk
    const amp = clamp(a.speed / 2, 0, 1) * (hurt ? 0 : 1); m.ph += a.speed * dt / (.9 + .38 * a.speed); for (let i = 0; i < 2; i++) {
      const [s] = REEL[i], q = J.crew[i], x = s * 2.84, lean = .16 + .05 * Math.sin(b * PI + i) + (hurt ? .2 * pulse(t, 0, .8) : 0), y = -.02 + toss(t - i * .05, .5, .22), ry = amp > .1 ? 0 : -s * .5; place(p, q, x + s * .06, y, .1, ry, -.04, s * lean, -.35, after * clamp(turnTo(a.ry + ry, a.look), -1.2, 1.2)); if (amp > .1) walk(p, q, m.ph + i * .5, amp * .8, 0); else feet(p, q, x - s * .10, .1, ry, .15, .10, -.15, -.10, y > 0 ? y : 0, y > 0 ? y : 0);
      for (let h = 0; h < 2; h++) { const sd = h ? -1 : 1, hx = x - s * (.16 + h * .04), hy = 1.38 + .12 * h + y, hz = .22 - h * .14; grab(p, q, sd, hx, hy, hz, .6, .9, .1); p.at(J.duck, s * 1.93, 2.95, h ? -.85 : .85, B); p.line(J.rope[i * 2 + h], hx, hy, hz, B[0], B[1], B[2]); }
    }
  },
};
const DARK2 = '#2b2040';
export const PARADE = { tuba, drum, balloons, duck };
