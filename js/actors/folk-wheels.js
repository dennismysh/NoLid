// Everything that rolls and should not, or should and does it badly.
import { SLOT } from '../gfx/kit.js';
import { clamp, lerp, smooth } from '../core/rng.js';
import { Spring, TAU, pulse, surface, toss, turnTo } from './folk-rig.js';
import { figure, place, hand, grab } from './folk-body.js';
import { PRINT, WARP } from './folk-ink.js';

const A = [0, 0, 0], B = [0, 0, 0], PI = Math.PI, out = t => 1 - (1 - clamp(t)) ** 3, frac = x => x - Math.floor(x);
const glance = (a, ry = a.ry) => clamp(turnTo(ry, a.look), -1.35, 1.35);

// ---- donutwheel: came off the roof of a bakery, took the hill ----------------------------------------------------
const RING = .82, TUBE = .475, HUB = 1.3, BITES = [[-.22, 1.30, .27], [.02, 1.34, .27], [.25, 1.30, .26]];   // bites: angle, distance from the hub, radius
const donutwheel = {
  max: 4, give: { half: .55, time: .34 },
  build(k) {
    const J = {}; J.wheel = k.joint([0, HUB, 0], 0); const from = k.col.length; k.paint('#e9a95f', { emis: .22 }).print(PRINT.ICING);
    surface(k, 46, 11, (u, v) => {
      const w = u * TAU, q = v * TAU + .3, r = RING + TUBE * Math.cos(q), x = TUBE * Math.sin(q); let py = r * Math.cos(w), pz = r * Math.sin(w), n = [Math.sin(q), Math.cos(q) * Math.cos(w), Math.cos(q) * Math.sin(w)], bit = false;
      for (const [an, d, rad] of BITES) { const cy = d * Math.cos(an), cz = d * Math.sin(an), dy = py - cy, dz = pz - cz, L = Math.hypot(dy, dz) || 1; if (L < rad) { const R = Math.hypot(py, pz), uy = py / R, uz = pz / R, dot = uy * cy + uz * cz, s = dot - Math.sqrt(Math.max(0, dot * dot - d * d + rad * rad)); py = uy * s; pz = uz * s; n = [0, (cy - py) / rad, (cz - pz) / rad]; bit = true; } }
      return { p: [x, HUB + py, pz], n, uv: [u, bit ? -1 : v] };
    }); const uv0 = (from / 4) * 2; for (let i = from, j = uv0; i < k.col.length; i += 4, j += 2) if (k.uv[j + 1] < -.5) { k.col[i] = 1; k.col[i + 1] = .90; k.col[i + 2] = .68; }        // where somebody has had a bite it is crumb, not crust
    // what is left of its fixings
    k.print(0).paint('#5f6796').mirror(() => {}); for (const w of [2.5, 3.8]) k.box([.09, .50, .10], { at: [-.44, HUB + .56 * Math.cos(w), .56 * Math.sin(w)], rot: [w, 0, 0], one: true }); k.paint('#8d95c4').tube([[-.47, HUB - .55, .34], [-.66, HUB - .72, .50], [-.60, HUB - .98, .62], [-.74, HUB - 1.10, .82]], .026, { seg: 7, sides: 5 }); return J;
  },
  enter(a) { a.m = { th: a.rnd(1) * TAU, jelly: new Spring(3, .16) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat; if (a.bump) m.jelly.kick(11); else if (a.near >= 0 && a.near <= dt * 1.5) m.jelly.kick(2); const j = m.jelly.step(dt, 0);
    m.th += (hurt ? 7 * Math.exp(-t * 2.2) : a.speed / HUB) * dt; const d = turnTo(PI, m.th % TAU), g = .40, dip = Math.abs(d) < g ? -.13 * Math.cos(PI * d / (2 * g)) : 0, hop = d >= g && d < g + 1.3 ? .26 * Math.sin(PI * (d - g) / 1.3) : 0;      // the bite comes round once per turn: down, and up
    // it steers a little, enough to show its better side; knocked, it spins like a coin
    const side = Math.abs(Math.sin(a.e.face)) < .5 ? -.30 + .07 * Math.sin(b * PI / 2) : .10 * Math.sin(b * PI / 2); a.ry = a.e.face + side + (hurt ? a.dir * TAU * 1.5 * out(t / 1.1) : 0);
    p.turn(J.wheel, m.th, 0, 0, 0, dip + hop + toss(t, .55, .42) + toss(t - .55, .3, .12) - Math.max(0, -j) * .0, 0, 1 + j * .035, 1 - Math.max(j, -.5) * .06, 1 - Math.max(j, -.5) * .06);
  },
};

// ---- trolley: three wheels want to go one way ----------------------------------------------------------------------
const trolley = {
  max: 5, give: { half: .55 },
  build(k) {
    const J = {}; J.all = k.joint([0, 0, 0], 0); const steel = '#eef2fb'; k.paint('#ffffff', { slot: SLOT.UMBRELLA }); k.tube([[.30, .14, .42], [.30, .30, .30], [.30, .34, -.44], [.33, 1.03, -.56]], .024, { seg: 9, sides: 5 }).tube([[-.30, .14, .42], [-.30, .30, .30], [-.30, .34, -.44], [-.33, 1.03, -.56]], .024, { seg: 9, sides: 5 }).pill(.034, .72, { at: [0, 1.045, -.57], rot: [0, 0, PI / 2], seg: 8, rings: 2 });
    k.paint(steel, { emis: .2 }).print(PRINT.BASKET).box([.60, .50, .84], { at: [0, .70, -.06], taper: [1.18, 1.16], skip: 'py' }).print(0).paint('#7e86ad').box([.64, .02, .88], { at: [0, .84, -.06], one: true }).paint('#ffffff', { slot: SLOT.UMBRELLA }); for (const [w, d, x, z] of [[.75, .045, 0, .43], [.75, .045, 0, -.55], [.045, 1.02, .355, -.06], [.045, 1.02, -.355, -.06]]) k.box([w, .045, d], { at: [x, .955, z], one: true });
    // one of each
    const food = fn => { const j = k.joint([0, .80, -.06], J.all); fn(); return j; }; J.food = [
      food(() => { k.paint('#e2a052').pill([.055, .048], .52, { at: [.19, 1.10, -.22], rot: [-.25, 0, -.22], seg: 8, rings: 2 }); k.tiny(() => k.paint('#fbe0b0').box([.07, .012, .02], { at: [.215, 1.18, -.19], rot: [-.25, 0, .3], one: true })); }),
      food(() => { k.paint('#f2b33d').print(PRINT.SPOTS).ball([.125, .165, .125], { at: [-.17, 1.02, -.16], seg: 10, rings: 7 }).print(0).paint('#5f9a6a'); for (let i = 0; i < 5; i++) k.cyl(.034, .004, .20, { at: [-.17 + .045 * Math.cos(i * TAU / 5), 1.26, -.16 + .045 * Math.sin(i * TAU / 5)], rot: [.38 * Math.sin(i * TAU / 5), 0, -.38 * Math.cos(i * TAU / 5)], seg: 4, open: true }); }),
      food(() => k.paint('#4f9d69').ball([.20, .185, .20], { at: [.08, .98, .20], seg: 12, rings: 8 }).paint('#a9d67a').torus(.198, .013, { at: [.08, .98, .20], rot: [.5, 0, 1.2], seg: 14, tube: 4 }).torus(.198, .013, { at: [.08, .98, .20], rot: [-.4, .6, 1.5], seg: 14, tube: 4 })),
      food(() => k.paint('#fffaf0').box([.17, .24, .17], { at: [-.17, 1.02, .20], rot: [0, .3, 0] }).paint('#5a8fe0').box([.176, .08, .176], { at: [-.17, 1.02, .20], rot: [0, .3, 0], one: true }))];
    const wheel = (x, z) => { const j = k.joint([x, .16, z], J.all); k.paint('#7e86ad').box([.05, .09, .07], { at: [x, .165, z], one: true }).paint('#3a3558').cyl(.078, .078, .05, { at: [x, .078, z - .03], rot: [0, 0, PI / 2], seg: 10 }); return j; }; J.wheels = [wheel(-.30, .42), wheel(.30, -.44), wheel(-.30, -.44)]; J.wrong = wheel(.30, .42); return J;
  },
  enter(a) { a.m = { hop: new Spring(3.4, .16) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, d = a.odo, rattle = hurt ? Math.exp(-t * 3) : clamp(a.speed / 2, .15, 1), b = a.beat; if (a.bump) m.hop.kick(8); const h = m.hop.step(dt, 0);
    // it has been trying to turn left since the car park
    a.ry = a.e.face + (.42 * Math.sin(d * .55 + a.seed * 6) + .10 * Math.sin(d * 2.3)) * (hurt ? Math.exp(-t * 4) : 1) + (hurt ? a.dir * TAU * 1.25 * out(t / .95) : 0);
    p.turn(J.all, 0, 0, .035 * Math.sin(d * 5.1) * rattle, 0, Math.abs(Math.sin(d * 4.3)) * .022 * rattle + toss(t, .32, .14), 0); p.turn(J.wrong, 0, 1.1 * Math.sin(d * 9 + t * 20) * rattle + .5, 0); for (const w of J.wheels) p.turn(w, 0, .2 * Math.sin(d * 2) * rattle);
    for (let i = 0; i < 4; i++) p.turn(J.food[i], hurt ? .5 * pulse(t, i * .04, .7) * (i & 1 ? 1 : -1) : 0, 0, .05 * Math.sin(d * 6 + i * 2) * rattle + h * .02, 0, Math.abs(Math.sin(d * 4.3 + i)) * .03 * rattle + toss(t - i * .035, .62 + i * .05, .42 + .16 * (i % 3)), 0);
  },
};

// ---- suitcase: it has a flight to catch -----------------------------------------------------------------------------
const suitcase = {
  max: 6,
  build(k) {
    const J = {}; J.all = k.joint([0, 0, 0], 0); const shell = () => k.paint('#ffffff', { slot: SLOT.CAR, fade: [.86, 1.05] }); shell().rbox([1.10, .53, .21], .075, { at: [0, .355, -.105], seg: 2 }); k.paint('#3a3558'); for (const x of [.42, -.42]) for (const z of [.13, -.13]) k.cyl(.052, .052, .045, { at: [x, .052, z], rot: [PI / 2, 0, 0], seg: 9 });
    J.lid = k.joint([0, .10, .0], J.all); shell().rbox([1.10, .53, .21], .075, { at: [0, .355, .105], seg: 2 }); const front = .2125; k.tiny(() => {
      const at = (x, y, r = 0) => ({ at: [x, y, front], rot: [0, 0, r] }), disc = (r, n = 12) => Array.from({ length: n }, (_, i) => [r * Math.cos(i * TAU / n), r * Math.sin(i * TAU / n)]);      // been everywhere, kept the labels
      k.paint('#ffd45c').slab(disc(.115), .006, at(-.36, .44)).paint('#ff8f5a').slab(disc(.06), .010, at(-.36, .44)).paint('#fff6e6').box([.25, .15, .006], { ...at(-.08, .30, .14), one: true }).paint('#e8504a').box([.25, .05, .009], { ...at(-.08, .30, .14), one: true }).paint('#ff8fb0').slab(disc(.09), .006, at(.17, .47)).paint('#fff6e6').slab(disc(.034, 8), .010, at(.17, .47));
      k.paint('#fff6e6').slab([[-.10, -.10], [.10, -.10], [.12, .10], [-.12, .10]], .006, at(.38, .29, -.12)).paint('#2f8f86').slab([[-.055, -.05], [.045, -.05], [.055, .045], [-.055, .045]], .010, at(.375, .28, -.12)).paint('#e8504a').slab([[0, -.075], [.075, .015], [.055, .06], [.02, .06], [0, .035], [-.02, .06], [-.055, .06], [-.075, .015]], .006, at(-.42, .22, .1)); });
    J.end = k.joint([0, .36, 0], J.all); k.paint('#8d95c4').tube([[-.52, .50, .07], [-.68, .52, .07]], .016, { seg: 2, sides: 5 }).tube([[-.52, .50, -.07], [-.68, .52, -.07]], .016, { seg: 2, sides: 5 }).paint('#3a3558').pill(.03, .18, { at: [-.69, .52, 0], rot: [PI / 2, 0, 0], seg: 7, rings: 2 }); J.tie = k.joint([-.28, .62, 0], J.end); k.paint('#e8504a').slab([[-.05, 0], [-.30, .035], [-.36, -.02], [-.30, -.075], [-.05, -.045]], .02, { at: [-.28, .635, 0] }).paint('#ffd45c').slab([[-.16, .017], [-.21, .024], [-.21, -.062], [-.16, -.055]], .026, { at: [-.28, .635, 0] });
    J.shirt = k.joint([0, .40, 0], J.all); k.paint('#ffffff', { slot: SLOT.PARTY }).slab([[-.15, -.24], [.15, -.24], [.15, .08], [.21, .02], [.30, .10], [.17, .26], [.07, .26], [0, .21], [-.07, .26], [-.17, .26], [-.30, .10], [-.21, .02], [-.15, .08]], .05, { at: [0, .40, 0] }); k.paint('#fff6e6').ball([.05, .07, .02], { at: [.03, .42, .03], seg: 8, rings: 5 }); return J;
  },
  enter(a) { a.m = { lid: new Spring(2.6, .20), dir: 1, yaw: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, d = a.odo, go = hurt ? Math.exp(-t * 3) : clamp(a.speed / 1.5, 0, 1); if (!hurt && Math.abs(a.vx) > .2) m.dir = Math.sign(a.vx); const lid = m.lid.step(dt, hurt && t > .06 && t < 1.5 ? 1 : 0), after = pulse(a.near, 0, .5);
    // tripped over, it goes on ahead, and lets everybody see what it packed
    a.ry = hurt ? a.dir * TAU * out(t / .8) + a.dir * .3 : 0; if (hurt) { a.s = a.hs + a.hv * .42 * (1 - Math.exp(-t / .34)); a.x = a.hx + a.dir * .95 * out(t / .5); }
    p.turn(J.all, 0, 0, .035 * Math.sin(d * 7.3) * go, 0, Math.abs(Math.sin(d * 5.2)) * .025 * go + toss(t, .42, .34) + after * .12, 0); p.turn(J.lid, Math.max(0, lid) * 1.25); p.turn(J.end, 0, m.dir > 0 ? 0 : PI, 0); p.turn(J.tie, 0, 0, .28 * Math.sin(d * 4) * go);
    const pop = clamp(lid); p.turn(J.shirt, 0, 0, .25 * Math.sin(t * 9) * pop, 0, pop * .42 + toss(t - .05, .8, .55), .02, .15 + .85 * pop);
  },
};

// ---- courier: the noodles were due four minutes ago ------------------------------------------------------------------
/** A bicycle wheel at [0, .33, z], turning on its own joint. */
const bikeWheel = (k, z, parent) => { const j = k.joint([0, .33, z], parent); k.paint('#3a3558').torus(.300, .030, { at: [0, .33, z], rot: [0, 0, PI / 2], seg: 18, tube: 6 }); k.paint('#e4e8f8', { emis: .15 }).print(PRINT.SPOKES).cyl(.285, .285, .016, { at: [0, .33, z], rot: [0, 0, PI / 2], seg: 18 }).print(0); return j; };
const courier = {
  max: 6, give: { half: .50 },
  build(k) {
    const J = {}; J.tip = k.joint([0, 0, .56], 0); J.bike = k.joint([0, 0, 0], J.tip); k.paint('#ffffff', { slot: SLOT.CAR }); const tube = (...P) => k.tube(P, .026, { seg: 2, sides: 6 }); tube([0, .33, -.56], [0, .80, -.24]); tube([0, .33, -.56], [0, .30, -.04]); tube([0, .30, -.04], [0, .82, -.25]); tube([0, .80, -.24], [0, .84, .36]); tube([0, .30, -.04], [0, .80, .37]); tube([0, .33, .56], [0, .94, .36]);
    k.paint('#3a3558').rbox([.13, .06, .26], .025, { at: [0, .855, -.25], seg: 1 }).tube([[-.30, .98, .33], [-.24, 1.0, .42], [0, .96, .38], [.24, 1.0, .42], [.30, .98, .33]], .021, { seg: 8, sides: 5 }); k.paint('#fff6d8', { emis: 1.3 }).ball([.055, .055, .045], { at: [0, .88, .455], seg: 8, rings: 5 });
    J.front = bikeWheel(k, .56, J.bike); J.rear = bikeWheel(k, -.56, J.bike); J.crank = k.joint([0, .30, -.04], J.bike); k.paint('#8d95c4').cyl(.075, .075, .03, { at: [0, .30, -.04], rot: [0, 0, PI / 2], seg: 10 }).box([.02, .18, .03], { at: [.05, .385, -.04], one: true }).box([.02, .18, .03], { at: [-.05, .215, -.04], one: true });
    const q = J.man = figure(k, { hat: 'helmet', hair: 'short', wear: 'shirt', mouth: 'flat', brows: .25 }); k.parent[q.hips] = J.bike;
    // a bag you could live in
    J.bag = k.joint([0, 1.36, -.12], q.chest); k.who = 1; k.paint('#ffffff', { slot: SLOT.AWNING, fade: [.88, 1.03], emis: .2 }).box([.98, .72, .56], { at: [0, 1.24, -.44] }); k.paint('#fffaf0', { emis: .7 }).box([.986, .055, .566], { at: [0, 1.02, -.44], one: true }); J.lid = k.joint([0, 1.60, -.72], J.bag); k.paint('#ffffff', { slot: SLOT.AWNING }).box([1.02, .06, .60], { at: [0, 1.63, -.44] }); k.on(J.bag).paint('#fffaf0', { emis: .4 }); k.tiny(() => { k.mirror(() => k.cyl(.17, .17, .012, { at: [.492, 1.28, -.44], rot: [0, 0, PI / 2], seg: 14 })).cyl(.17, .17, .012, { at: [0, 1.28, -.724], rot: [PI / 2, 0, 0], seg: 14 }); }); k.who = 0;
    J.noodles = k.joint([0, 1.45, -.44], J.bag); k.paint('#fffaf0').cyl(.15, .20, .20, { at: [0, 1.45, -.44], seg: 9 }).paint('#e8504a').cyl(.172, .185, .06, { at: [0, 1.45, -.44], seg: 9, open: true }); return J;
  },
  enter(a) { a.m = { th: a.rnd(1) * TAU, lid: new Spring(3, .2) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, q = J.man, t = a.hit, hurt = t >= 0, stop = hurt ? smooth(0, .3, t) : 0, after = pulse(a.near, 0, 1.2); m.th += dt * TAU * (hurt ? 2.2 * (1 - stop) : 1.5 + clamp(a.speed * .16, 0, 1.3)); a.ry = a.e.face + (hurt ? a.dir * .9 * out(t / .5) : 0);
    // nose down, tail up, lid open, lunch out, lunch in
    const nose = pulse(t, 0, .62) * .55, rock = .085 * Math.sin(m.th) * (1 - stop), c = Math.cos(m.th), s = Math.sin(m.th), lid = m.lid.step(dt, hurt && t < .95 ? 1 : 0); p.turn(J.tip, nose); p.turn(J.bike, 0, 0, rock); p.turn(J.front, hurt ? a.odo / .33 + 2 * out(t / .2) : a.odo / .33); p.turn(J.rear, a.odo / .33 + (hurt ? t * 9 : 0)); p.turn(J.crank, m.th);
    const shake = smooth(.55, .75, t) * (1 - smooth(1.8, 2.2, t)); place(p, q, 0, .05 + .012 * Math.abs(s), -.26, 0, .92 - stop * .55 - .05 * Math.abs(c), -rock * 1.4, -.62 + stop * .40, hurt ? glance(a) * stop : after * glance(a));
    for (const sd of [1, -1]) { const k = sd > 0 ? 1 : -1; p.at(J.bike, sd * .105, .30 + .165 * c * k, -.04 + .165 * s * k, A); p.reach(sd > 0 ? q.legL : q.legR, A[0], A[1] + .075, A[2], sd * .25, .2, 1); p.at(J.bike, sd * .27, 1.0, .36, B); if (sd < 0 && shake > 0) { p.at(q.head, -.36, 1.78 + .07 * Math.sin(t * 26), .22, A); for (let i = 0; i < 3; i++) B[i] = lerp(B[i], A[i], shake); } grab(p, q, sd, B[0], B[1], B[2], 1, .5, .2); }
    p.turn(J.bag, 0, 0, -rock * 1.2); p.turn(J.lid, -Math.max(0, lid) * 1.5); const up = toss(t - .06, .78, 1.0); p.turn(J.noodles, 0, 0, 0, 0, up, up * .25, up > .02 ? 1 : .6);
  },
};

// ---- scooter: built for one ------------------------------------------------------------------------------------------
const scarf = k => { k.soft(WARP.CLOTH, (x, y, z) => clamp((-.12 - z) / 1.35)); k.paint('#ffffff', { slot: SLOT.AWNING, emis: .2 }); const n = 11; k.fuse(() => { for (let i = 0; i < n; i++) k.box([.035, .17, 1.35 / n], { at: [.03, 1.43, -.12 - (i + .5) * 1.35 / n], one: true, skip: (i ? 'pz ' : '') + (i < n - 1 ? 'nz' : '') }); }); k.soft(); k.torus(.105, .048, { at: [0, 1.445, 0], seg: 10, tube: 5 }); };
const scooterBuild = two => k => {
  const J = {}; J.all = k.joint([0, 0, 0], 0); k.paint('#ffffff', { slot: SLOT.CAR }).rbox([.16, .05, .74], .02, { at: [0, .135, -.06], seg: 1 }).tube([[0, .15, .30], [0, .60, .27], [0, 1.02, .24]], .028, { seg: 3, sides: 6 }); k.paint('#3a3558').pill(.026, .48, { at: [0, 1.03, .24], rot: [0, 0, PI / 2], seg: 7, rings: 2 }); J.wheels = [.37, -.44].map(z => { const j = k.joint([0, .095, z], J.all); k.paint('#3a3558').cyl(.095, .095, .055, { at: [0, .095, z], rot: [0, 0, PI / 2], seg: 11 }).paint('#fff6e6').cyl(.045, .045, .062, { at: [0, .095, z], rot: [0, 0, PI / 2], seg: 8 }); return j; }); k.on(J.all).paint('#ff6a55', { emis: 1.2 }).ball([.04, .03, .02], { at: [0, .17, -.44], seg: 6, rings: 4 });
  const q = J.man = figure(k, two ? { wear: 'puffer', hat: 'helmet', hair: 'short' } : { wear: 'suit', hat: 'helmet', hair: 'bob' }); k.parent[q.hips] = J.all; k.on(q.chest); scarf(k);
  if (two) { const r = J.pal = figure(k, { who: 1, wear: 'shirt', legs: 'skirt', hair: 'curly', mouth: 'o', build: [.97, .94] }); k.parent[r.hips] = J.all; k.on(r.chest); k.who = 2; scarf(k); k.who = 0; } return J;
};
const scooter = {
  max: 6, give: { half: .45 }, pick: e => Math.floor(e.seed * 57) & 1, builds: [scooterBuild(false), scooterBuild(true)],
  enter(a) { a.m = { th: a.rnd(1), wob: new Spring(2.4, .16) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, q = J.man, two = !!J.pal, t = a.hit, hurt = t >= 0, after = pulse(a.near, 0, 1.2); if (a.bump) m.wob.kick(6 * a.dir); const wob = m.wob.step(dt, 0), fast = clamp(a.speed / 3, .35, 1) * (hurt ? Math.max(.3, 1 - t) : 1); m.th += dt * (hurt ? .9 : .9 + clamp(a.speed * .10, 0, .8));
    // push, glide, push; ran into, they go round once and carry on
    a.ry = a.e.face + (hurt ? a.dir * TAU * out(t / .95) : 0); const lean = wob * .10 + .05 * Math.sin(m.th * TAU); p.num[2] = fast; p.turn(J.all, 0, 0, -lean, 0, toss(t, .34, .16), 0); for (const w of J.wheels) p.turn(w, a.odo / .095);
    const f = frac(m.th), push = f < .55 ? f / .55 : 1 - (f - .55) / .45, up = f < .55 ? 0 : Math.sin(PI * (f - .55) / .45) * .22, zf = lerp(.24, -.52, push), back = two ? .06 : 0; place(p, q, 0, -.02 - (f < .55 ? .04 * Math.sin(PI * f / .55) : 0), back - .05, 0, .18 + .10 * push, -lean * .6, -.10, after * glance(a));
    p.at(J.all, .02, .165, .07 + back, A); p.reach(q.legL, A[0], A[1] + .07, A[2], .1, 0, 1); p.at(J.all, -.17, .075 + up, zf, A); p.reach(q.legR, A[0], A[1], A[2], -.1, 0, 1); for (const sd of [1, -1]) { p.at(J.all, sd * .21, 1.05, .23, A); grab(p, q, sd, A[0], A[1], A[2], .9, .5, .2); }
    if (two) { const r = J.pal, w = run.t * 3 + a.seed * 9; place(p, r, 0, .10, -.36, 0, -.08, lean * .8, -.12, after * glance(a) + .25 * Math.sin(w * .5)); p.at(J.all, .05, .165, -.24, A); p.reach(r.legL, A[0], A[1] + .06, A[2], .2, 0, 1); p.at(J.all, -.05, .165, -.36, A); p.reach(r.legR, A[0], A[1] + .06, A[2], -.2, 0, 1); for (const sd of [1, -1]) hand(p, r, sd, sd * .70, 1.40 + sd * lean * 1.6 + .04 * Math.sin(w + sd), -.02 + wob * .02, .2, 1, .2); }       // she has always wanted to do this
  },
};
export const WHEELS = { donutwheel, trolley, suitcase, courier, scooter };
