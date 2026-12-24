// People on foot with other things on their mind.
import { SLOT } from '../gfx/kit.js';
import { clamp, lerp, smooth } from '../core/rng.js';
import { Spring, TAU, pulse, toss, turnTo } from './folk-rig.js';
import { figure, hair, hat, walk, bobOf, place, feet, hand, grab } from './folk-body.js';
import { PRINT, WARP } from './folk-ink.js';

const A = [0, 0, 0], B = [0, 0, 0], PI = Math.PI, out = t => 1 - (1 - clamp(t)) ** 3;
/** How far a head may turn to look at you. */
const eyes = (a, k = 1, max = 1.35) => k * clamp(turnTo(a.ry, a.look), -max, max);
/** A line you can lay between two points with Puppet.line(): lead, string, stick. px: how thin it may get on screen. */
export const wire = (k, r, px = .2, rows = 1) => { k.soft(WARP.WIRE, px); k.lathe(Array.from({ length: rows + 1 }, (_, i) => [r, i / rows]), { seg: 5 }); k.soft(); };

// ---- phone: all the shopping, none of the looking ----------------------------------------------------------
const phone = {
  max: 8, give: { half: .55 },
  build(k) {
    const J = figure(k, { wear: 'puffer', hair: 'none', face: PRINT.LIT, belly: 1.05 });
    k.on(J.head); J.looks = [k.maybe(() => { hair(k, 'none'); hat(k, 'beanie'); k.paint('#ffffff', { slot: SLOT.HAIR }).ball([.155, .11, .135], { at: [0, 1.605, -.04], seg: 11, rings: 6 }); }), k.maybe(() => hair(k, 'bun')), k.maybe(() => hair(k, 'bob'))];
    k.paint('#fff6e6'); J.cans = k.maybe(() => { k.torus(.178, .02, { at: [0, 1.63, 0], rot: [PI / 2, 0, 0], arc: PI, seg: 10, tube: 5 }); k.paint('#ffffff', { slot: SLOT.UMBRELLA }).mirror(() => k.cyl(.065, .065, .05, { at: [.172, 1.61, 0], rot: [0, 0, PI / 2], seg: 10 })); });
    J.phone = k.joint([0, 0, 0], 0); k.print(PRINT.SCREEN).paint('#ffffff', { emis: 1.7 }).card([.165, .285], { at: [0, 0, -.014], rot: [0, PI, 0] }).card([.165, .285], { at: [0, 0, .008] }); k.print(0).paint('#ffffff', { slot: SLOT.UMBRELLA }).rbox([.135, .255, .03], .012, { seg: 1 });
    // paper bags from two shops that will be sorry to hear about this
    J.bags = [1, 2].map(i => {
      const j = k.joint([0, 0, 0], 0); k.who = i; k.paint('#ffffff', { slot: i === 1 ? SLOT.UMBRELLA : SLOT.SIGN, fade: [.9, 1.02] }).box([.36, .40, .19], { at: [0, -.44, 0], taper: [1.04, 1.05] }); k.paint('#fff6e6').box([.16, .13, .20], { at: [0, -.45, 0], one: true });
      k.tiny(() => { k.paint('#5c4a5e'); for (const z of [.07, -.07]) k.torus(.095, .011, { at: [0, -.25, z], rot: [PI / 2, 0, 0], arc: PI, seg: 7, tube: 4, scale: [1, 1, 2.5] }); });
      if (i === 1) k.paint('#d9974f').pill([.045, .04], .42, { at: [.08, -.20, .02], rot: [.1, 0, -.28], seg: 8, rings: 2 }); else k.paint('#7fae72').ball([.10, .13, .07], { at: [-.06, -.20, 0], rot: [0, 0, .3], seg: 8, rings: 5 }).ball([.07, .12, .06], { at: [.06, -.19, .02], rot: [0, 0, -.35], seg: 8, rings: 5 });
      k.who = 0; return j;
    });
    return J;
  },
  enter(a) {
    const i = Math.floor(a.rnd(1) * 3); a.J.looks.forEach((j, n) => a.p.show(j, n === i)); a.p.show(a.J.cans, a.rnd(2) < .6);
    a.m = { ph: a.rnd(3), sway: new Spring(1.3, .16), lean: new Spring(2.2, .3), face: (a.rnd(4) - .5) * .7 };
  },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, going = a.speed > .5 && t < 0, amp = t < 0 ? clamp(a.speed / 2.2, 0, 1.15) : 0, after = pulse(a.near, 0, 1.6);
    m.ph += a.speed * dt / (.9 + .38 * a.speed); a.ry += turnTo(a.ry, going ? Math.atan2(a.vx, a.vz) : m.face) * (1 - Math.exp(-dt * (going ? 11 : 4.5)));
    if (a.bump) { m.lean.kick(9); m.sway.kick(11 * a.dir); } const lean = m.lean.step(dt, 0), sway = m.sway.step(dt, -a.speed * .06), shift = Math.sin(a.beat * PI) * .06 * (1 - amp);
    // the telephone is held like a candle; knocked, it goes up, everybody holds their breath, and it is caught
    const up = toss(t, .80, .85), spin = t >= 0 && t < .8 ? t / .8 * TAU * 2 : 0, open = Math.min(1, up * 3), nod = t >= 0 && t < 1 ? .25 - up : .50 - after * .5 + .03 * Math.sin(a.beat * TAU);
    p.num[4] = 1 - open;
    place(p, J, 0, bobOf(m.ph, amp) - Math.abs(lean) * .05, 0, 0, .24 - lean * .25, shift + lean * .12 * a.dir, nod, after * eyes(a), -shift);
    if (t < 0 && amp > .1) walk(p, J, m.ph, amp, 0); else feet(p, J, 0, 0, 0, .13, .09, -.13, -.07);
    p.at(J.chest, -.02, 1.33, .40, A); const y = Math.min(A[1] + up, 1.62); p.turn(J.phone, .42 - spin, 0, .05, A[0], A[1] + up, A[2] + up * .1);
    grab(p, J, -1, A[0] - .05 - open * .16, y - .10, A[2] - .02, 1, .5, .2); grab(p, J, 1, A[0] + lerp(.05, .20, open), y - .13 + .012 * Math.sin(a.beat * TAU * 2), A[2] - .03, 1, .5, .2);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; p.at((i ? J.armR : J.armL) + 1, s * .25, 1.055, .05, B); p.turn(J.bags[i], sway * .5 + Math.sin(m.ph * TAU + i * 3) * .22 * amp, s * -.25, s * .08 + sway * .35, B[0] + s * .05, B[1], B[2]); }
  },
};

// ---- tourists: a map, a moustache, and a couple who will want you out of their picture ----------------------
const tourists = {
  max: 5,
  build(k) {
    const J = { who: [] };
    const one = figure(k, { who: 0, sleeves: 'short', legs: 'shorts', socks: '#fff6e6', belly: 1.45, hat: 'straw', moustache: true, build: [1.06, .97] });
    k.on(one.chest).paint('#3a3550').rbox([.18, .12, .08], .02, { at: [0, 1.10, .235], seg: 1 }).cyl(.042, .048, .06, { at: [0, 1.10, .29], rot: [PI / 2, 0, 0], seg: 8 });
    const two = figure(k, { who: 1, hat: 'cap', shades: true, bag: 'backpack', mouth: 'smile', build: [1.02, 1.0] }), three = figure(k, { who: 2, legs: 'skirt', sleeves: 'short', hair: 'curly', mouth: 'smile', build: [.98, .93] });
    J.who = [one, two, three];
    J.map = k.joint([0, 0, 0], 0); k.paint('#ffffff').print(PRINT.MAP); paper(k, 1.28, .84, 4, .07); k.print(0);
    J.stick = k.joint([0, 0, 0], 0); k.paint('#3a3550'); wire(k, .014, .28);
    J.phone = k.joint([0, 0, 0], 0); k.paint('#3a3550').rbox([.11, .21, .025], .01, { seg: 1 }); k.print(PRINT.SCREEN).paint('#ffffff', { emis: 1.7 }).card([.10, .19], { at: [0, 0, -.016], rot: [0, PI, 0] }).print(0);
    J.flash = k.joint([0, 0, 0], 0); k.tiny(() => k.paint('#fffdf0', { emis: 3 }).slab(Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? .09 : .5, w = i * PI / 4; return [r * Math.cos(w), r * Math.sin(w)]; }), 0));
    return J;
  },
  enter(a) { a.m = { q: a.rnd(1) < .5 ? 1 : -1, flash: 0, shot: 0, rx: 0, map: new Spring(1.6, .22), wob: new Spring(2.4, .22) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, [one, two, three] = J.who, t = a.hit, hurt = t >= 0, q = m.q, b = a.beat, after = pulse(a.near, 0, 1.4), notice = smooth(16, 7, a.u) * (hurt ? 0 : 1);
    if (a.bump) { m.rx = run.x - a.hx; m.map.kick(9); m.wob.kick(8); } const wob = m.wob.step(dt, 0), flap = m.map.step(dt, 0), gone = -a.hv * .2 * (1 - Math.exp(-t / .22)) * (hurt ? 1 : 0);
    const aside = x => hurt ? (x > m.rx ? 1 : -1) * Math.max(0, .80 - Math.abs(x - m.rx)) * out(t / .26) : 0, bounce = Math.exp(-5 * (b - Math.floor(b))) * .03;
    // he studies the map. It is upside down
    const x1 = -.84 * q, X1 = x1 + aside(x1), hop = toss(t, .34, .16), look = after * eyes(a) + (1 - after) * .55 * Math.sin(b * PI / 2);
    place(p, one, X1, hop, .02 + gone, 0, -.05 - wob * .2, .05 * Math.sin(b * PI / 2) + wob * .10 * q, .22 - .15 * after, look); feet(p, one, X1, .02 + gone, 0, .15, .05, -.15, .0, hop, hop);
    const over = smooth(.12, .55, t), mx = X1 + .03 * Math.sin(b * PI), my = lerp(1.07, 1.66, over) + toss(t, .6, .35), mz = lerp(.34, .02, over) + gone, turn = .10 * Math.sin(b * PI / 2);   // when it flies open, it comes down over his head
    p.turn(J.map, -.14 - over * 1.35 - flap * .3, 0, turn + flap * .10 * q, mx, my, mz, 1 + over * .12, 1, 1 + flap * .8 - over * .4);
    if (over < .5) for (const s of [1, -1]) grab(p, one, s, mx + s * .50, my - .02 + s * turn * .5, mz + .01, .9, .8, .2); else for (const s of [1, -1]) hand(p, one, s, s * .42, 1.30 + .16 * Math.sin(t * 17 + s), .30, 1, .3, 0);
    // they lean in, they smile, they take it again
    const x3 = .37 * q, x2 = .93 * q, X3 = x3 + aside(x3), X2 = x2 + aside(x2), sit = smooth(.10, .42, t), lift = toss(t, .42, .22);
    place(p, two, X2, bounce + lift, -.10 + gone, -.10 * q, -.02 - wob * .15, -.13 * q + wob * .2 * q, .02, after * eyes(a) + .12 * q, .10 * q); feet(p, two, X2, -.10 + gone, 0, .12, .05, -.12, .0, lift, lift);
    place(p, three, X3, bounce - sit * .66 + lift * .5, .02 + gone - sit * .1, .08 * q, .02 - sit * .25, .14 * q * (1 - sit), -sit * .2, after * eyes(a) - .1 * q, -.14 * q); feet(p, three, X3, .02 + gone, 0, .10 + sit * .06, .04 + sit * .52, -.10 - sit * .06, -.02 + sit * .46);
    if (sit > .3) { hand(p, three, 1, .30, .86, -.18, .4, -.2, 1); hand(p, three, -1, -.30, .86, -.18, .4, -.2, 1); } else { hand(p, three, -q, -q * .30, 1.62 + bounce, .12, 1, .6, 0); hand(p, three, q, q * .16, 1.08, .20); }
    hand(p, two, -q, -q * .30, 1.24, .05 - hurt * .2, .8, .8, .5); hand(p, two, q, q * (.36 + .12 * hurt), 1.46 + lift, .40 - hurt * .25, .8, .8, .1); p.at((q > 0 ? two.armL : two.armR) + 1, (q > 0 ? .205 : -.205) * two.bw, .80 * two.bh, .02, A);
    const tw = hurt ? t * 9 * Math.exp(-t * 1.5) : 0, dx = q * (.26 + tw * .1), dy = .42 * Math.cos(tw), dz = .24 + .3 * Math.sin(tw); p.line(J.stick, A[0], A[1] - .06, A[2], A[0] + dx, A[1] + dy, A[2] + dz); p.turn(J.phone, .35, .25 * q, -.2 * q, A[0] + dx, A[1] + dy + .08, A[2] + dz);
    const shot = Math.floor(b / 4) + (a.u < 7.5 ? .5 : 0) + (hurt ? .25 : 0); if (shot !== m.shot) { if (m.shot) m.flash = 1; m.shot = shot; } m.flash = Math.max(0, m.flash - dt * 7); const f = m.flash * (2 - m.flash); p.turn(J.flash, 0, 0, .3, A[0] + dx, A[1] + dy + .14, A[2] + dz + .05, f, f, 1);
  },
};
/** A sheet with folds in it, printed on both sides. */
function paper(k, w, h, folds, deep) {
  const V = [], T = []; for (const s of [1, -1]) for (let i = 0; i < folds; i++) {
    const x0 = (i / folds - .5) * w, x1 = ((i + 1) / folds - .5) * w, z0 = (i % 2 ? .5 : -.5) * deep, z1 = -z0, L = Math.hypot(x1 - x0, z1 - z0), n = [-s * (z1 - z0) / L, 0, s * (x1 - x0) / L], e = s * .004, b = V.length, u0 = i / folds, u1 = (i + 1) / folds;
    V.push({ p: [x0, -h / 2, z0 + e], n, uv: [u0, 0], g: i }, { p: [x1, -h / 2, z1 + e], n, uv: [u1, 0], g: i }, { p: [x1, h / 2, z1 + e], n, uv: [u1, 1], g: i }, { p: [x0, h / 2, z0 + e], n, uv: [u0, 1], g: i }); s > 0 ? T.push(b, b + 1, b + 2, b, b + 2, b + 3) : T.push(b, b + 2, b + 1, b, b + 3, b + 2);
  } return k.add(V, T);
}

// ---- dogwalk: somebody very large and something very small, or the other way round, and a lead between them ----
/** A tiny dog that sits and has opinions. Origin: the ground under it, looking along +z. */
function tinyDog(k) {
  const D = { body: k.joint([0, 0, 0], 0) }, fur = '#ffe6c4'; k.paint('#ffffff', { slot: SLOT.UMBRELLA }).lathe([[.02, .03], [.125, .05], [.137, .11], [.105, .20], [.07, .26], [.02, .27]], { seg: 11, scale: [1, 1, 1.05] }); k.paint('#fff6e6').lathe([[.137, .092], [.139, .12], [.127, .148]], { seg: 11, scale: [1.02, 1, 1.07] });
  k.paint(fur).mirror(() => { k.ball([.045, .035, .075], { at: [.075, .03, .07], seg: 7, rings: 4 }).pill([.026, .03], .10, { at: [.045, .08, .10], seg: 6, rings: 2 }); });
  D.tail = k.joint([0, .07, -.12], D.body); k.pill([.024, .040], .13, { at: [0, .15, -.15], rot: [-.35, 0, 0], seg: 6, rings: 2 });
  D.head = k.joint([0, .25, .01], D.body); k.ball([.100, .092, .098], { at: [0, .335, .02], seg: 11, rings: 7 }); k.paint('#fff6e6').ball([.045, .036, .05], { at: [0, .312, .10], seg: 8, rings: 5 }); k.paint('#d99a63').mirror(() => k.slab([[-.045, 0], [.05, 0], [.050, .14]], .025, { at: [.072, .380, .0], rot: [0, 0, -.35] }));
  k.tiny(() => k.paint('#2a2036').ball([.020, .016, .012], { at: [0, .325, .148], seg: 6, rings: 4 }).mirror(() => k.ball([.018, .022, .009], { at: [.044, .356, .106], seg: 6, rings: 3, one: true })));
  return D;
}
/** A dachshund, all of it. Lies along x with its head at +x. */
function longDog(k) {
  const D = { body: k.joint([0, 0, 0], 0) }, hex = '#b06a40'; k.paint(hex);
  k.lathe([[.02, -.60], [.10, -.565], [.128, -.44], [.118, 0], [.132, .38], [.11, .53], [.02, .57]], { at: [0, .25, 0], rot: [0, 0, -PI / 2], seg: 11 }); k.paint('#ffffff', { slot: SLOT.UMBRELLA }).lathe([[.126, -.18], [.142, -.15], [.146, .10], [.132, .14]], { at: [0, .25, 0], rot: [0, 0, -PI / 2], seg: 11 });
  k.paint('#8c4f30'); for (const x of [-.46, .42]) for (const z of [.085, -.085]) k.pill([.042, .04], .10, { at: [x, .085, z], seg: 7, rings: 2 });
  D.tail = k.joint([-.57, .28, 0], D.body); k.paint(hex).pill([.032, .016], .24, { at: [-.66, .36, 0], rot: [0, 0, .85], seg: 6, rings: 2 });
  D.head = k.joint([.52, .32, 0], D.body); k.pill([.07, .064], .13, { at: [.57, .37, 0], rot: [0, 0, -.6], seg: 8, rings: 3 }).ball([.095, .078, .080], { at: [.655, .435, 0], seg: 10, rings: 6 }); k.paint('#c98a5b').pill([.046, .034], .13, { at: [.765, .412, 0], rot: [0, 0, -PI / 2 - .1], seg: 8, rings: 3 });
  k.paint('#7c4327'); for (const z of [1, -1]) k.ball([.052, .098, .022], { at: [.625, .385, z * .080], rot: [z * .18, 0, .12], seg: 8, rings: 5 });
  k.tiny(() => { k.paint('#2a2036').ball([.022, .02, .022], { at: [.852, .405, 0], seg: 6, rings: 4 }); for (const z of [1, -1]) k.ball([.013, .017, .010], { at: [.700, .462, z * .066], seg: 6, rings: 4, one: true }); });
  return D;
}
const dogwalk = {
  max: 5, pick: e => (Math.floor(e.seed * 77) & 1),
  builds: [k => {                                       // he is two metres of tweed; his dog has gone round him three times
    const J = figure(k, { wear: 'coat', build: [1.42, 1.10], belly: 1.22, hat: 'bowler', moustache: true, mouth: 'o' }); J.dog = tinyDog(k); J.lead = [1, 2].map(() => { const j = k.joint([0, 0, 0], 0); k.paint('#ff7a4d', { emis: .5 }); wire(k, .017, .60, 8); return j; });
    J.loops = k.joint([0, .52, 0], J.hips); for (const [y, r] of [[.45, .02], [.505, -.03], [.56, .03]]) k.torus(.245, .017, { at: [0, y, 0], rot: [r, 0, r * 2], seg: 14, tube: 5 }); return J;
  }, k => {                                             // she is one metre forty; it is one metre fifty
    const J = figure(k, { wear: 'coat', legs: 'skirt', build: [1.06, .82], belly: 1.15, hat: 'scarf', hair: 'none', mouth: 'flat', brows: -.2 }); k.on(J.armL + 1).paint('#ffffff', { slot: SLOT.BAG }).rbox([.09, .20, .25], .04, { at: [.25, .62, 0], seg: 1 }).torus(.07, .012, { at: [.25, .74, 0], rot: [0, 0, PI / 2], seg: 8, tube: 4 });
    J.dog = longDog(k); J.lead = [1].map(() => { const j = k.joint([0, 0, 0], 0); k.paint('#ff7a4d', { emis: .5 }); wire(k, .017, .60, 8); return j; }); return J;
  }],
  enter(a) { a.m = { o: Math.sign(a.e.lane) || (a.rnd(1) < .5 ? 1 : -1), lean: new Spring(1.1, .16), dog: new Spring(3, .2), pluck: new Spring(6, .05), bark: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, o = m.o, t = a.hit, hurt = t >= 0, D = J.dog, b = a.beat, after = pulse(a.near, -.1, 1.8), mind = Math.max(after, smooth(11, 5, a.u));
    if (a.bump) { m.pluck.kick(8); m.dog.kick(5); m.lean.kick(3); } else if (a.near === 0 || (a.near > 0 && a.near <= dt * 1.5)) { m.pluck.kick(2.5); m.dog.kick(3); }
    p.num[1] = m.pluck.step(dt, 0) * .28; const hop = Math.abs(m.dog.step(dt, 0)) * .5 + (after > 0 ? Math.abs(Math.sin(a.near * 15)) * .05 * after : 0), wag = Math.sin(b * TAU * 2 + a.seed * 9), x = o * 1.98, toRunner = clamp(turnTo(0, Math.atan2(run.x - a.x + o * .95, a.s - run.s)), -1.5, 1.5);
    if (a.variant === 0) {
      // the dog: ears, a jumper, no regrets
      const dx = -o * .92, face = o * .35; p.turn(D.body, 0, face, 0, dx, hop, .02, 1.26); p.turn(D.tail, 0, 0, wag * .6); p.turn(D.head, -.12 * mind, mind * clamp(toRunner - face, -1.2, 1.2) + (1 - mind) * o * .5 * Math.sin(b * PI / 2), .12 * Math.sin(b * PI));
      // the owner, tied at the knees, keeps his balance the way tall ships do; trip over the lead and he spins free of it
      const lean = m.lean.step(dt, .10 * Math.sin(b * PI / 2)), spin = hurt ? out(t / .95) * TAU * 2.5 * o : 0, ry = -o * .30 + spin, free = smooth(.2, .8, t), w = b * TAU / 2;
      place(p, J, x, 0, 0, ry, -.03, -lean * 1.2, .04, after * .9 * -o + (1 - after) * -o * .35 * mind, lean * .8); feet(p, J, x, 0, ry, .115, .03, -.115, -.02); p.turn(J.loops, 0, 0, 0, 0, 0, 0, hurt ? 0 : 1);
      hand(p, J, 1, .52, 1.10 + .13 * Math.sin(w) + hurt * .25, .10 + .08 * Math.cos(w), .3, 1, .2); hand(p, J, -1, -.52, 1.10 - .13 * Math.sin(w) + hurt * .25, .10 - .08 * Math.cos(w), .3, 1, .2);
      p.at(D.body, 0, .245, .06, A); const sx = x - o * .24, y1 = lerp(.52, .06, free); p.line(J.lead[0], A[0], A[1], A[2], lerp(sx, x - o * .7, free), y1, .10); p.at((o > 0 ? J.armR : J.armL) + 1, (o > 0 ? -.205 : .205) * J.bw, .80 * J.bh, .03, B); p.line(J.lead[1], lerp(x - o * .20, x - o * .7, free), lerp(.56, .06, free), lerp(.16, .1, free), B[0], B[1], B[2]);
    } else {
      // the dachshund has sat down on principle
      const dx = -o * .98, s = Math.sin(b * PI) * .02; p.turn(D.body, 0, (o > 0 ? 0 : PI) + s, 0, dx, hop * .6, .05); p.turn(D.tail, 0, wag * .7, 0); p.turn(D.head, 0, mind * (o > 0 ? -1 : 1) * .75 + (1 - mind) * .3 * Math.sin(b * PI / 2), .05 * wag * after);
      const lean = m.lean.step(dt, .30 + .05 * Math.sin(b * PI)), tug = Math.sin(b * PI) * .03, X = x + o * .02 - (hurt ? o * .30 * pulse(t, 0, .7) : 0); p.at(D.head, .56, .355, 0, A);
      place(p, J, X, 0, 0, -o * 1.05, -lean * .55, 0, .02, after * -o * .3 + mind * o * .75, 0); feet(p, J, X, 0, -o * 1.05, .10, .24, -.10, .02);
      const hx = X - o * .42 + tug, hy = .60; grab(p, J, 1, hx + o * .02, hy + .03, .03, .5, .6, .3); grab(p, J, -1, hx, hy, .06, .5, .6, .3); p.line(J.lead[0], A[0], A[1], A[2] + .02, hx, hurt ? hy - .15 * pulse(t, 0, .9) : hy, .05);
    }
  },
};

// ---- mime: the wall is exactly as large as you fear ---------------------------------------------------------
const PALMS = [[.34, 1.40], [.62, 1.34], [.62, 1.34], [.40, 1.74], [.40, 1.70], [.60, .95], [.30, 1.10], [.30, 1.32]];   // where the left hand goes, half a beat each; the right one follows two behind
const mime = {
  max: 5, give: { half: .60, push: .35 },
  build(k) {
    const J = figure(k, { skin: '#fff6ee', top: '#fffaf0', print: PRINT.STRIPES, bottom: '#3b3f68', shoe: '#2d2a3f', hairColor: '#2b2030', hat: 'beret', hatColor: '#e8604c', gloves: '#ffffff', brows: .35, mouth: 'flat' });
    k.on(J.chest).paint('#e8604c').lathe([[.09, 1.40], [.105, 1.44], [.075, 1.48]], { seg: 10 }).slab([[0, 0], [.13, -.05], [.05, .05]], .03, { at: [.03, 1.42, .10] }); k.paint('#3b3f68'); k.tiny(() => k.mirror(() => k.box([.03, .46, .02], { at: [.085, 1.14, .133], one: true })));
    k.tiny(() => { k.on(J.head).paint('#2a2036').mirror(() => k.box([.012, .055, .01], { at: [.054, 1.600, .143], one: true })); });
    J.palm = [1, -1].map(s => { const j = k.joint([0, 0, 0], 0); k.paint('#ffffff').rbox([.13, .14, .035], .016, { seg: 1 }); k.tiny(() => { for (let i = 0; i < 4; i++) k.pill(.016, .06, { at: [(i - 1.5) * .034, .095, 0], rot: [0, 0, -(i - 1.5) * .16], seg: 5, rings: 1 }); k.pill(.017, .05, { at: [-s * .078, .01, 0], rot: [0, 0, s * .9], seg: 5, rings: 1 }); }); return j; });
    J.wall = k.joint([0, 0, 0], 0); k.clear(() => { k.paint('#ffffff').print(PRINT.SKY).card([1.4, 1.8], { at: [0, .9, 0] }).print(0); }); k.tiny(() => { k.paint('#ffffff', { emis: 1.4 }); for (const [w, h, x, y] of [[1.4, .03, 0, .015], [1.4, .03, 0, 1.785], [.03, 1.8, .685, .9], [.03, 1.8, -.685, .9]]) k.box([w, h, .02], { at: [x, y, 0], one: true }); });
    return J;
  },
  enter(a) { a.m = { l: [.34, 1.4], r: [-.34, 1.4], lean: new Spring(2.4, .3), ring: new Spring(5, .10) }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, b = a.beat * 2, i = Math.floor(b), f = clamp((b - i) * 3.2), e = f * f * (3 - 2 * f), at = n => PALMS[((n % 8) + 8) % 8], L0 = at(i - 1), L1 = at(i), R0 = at(i - 3), R1 = at(i - 2);
    if (a.bump) { m.lean.kick(-9); m.ring.kick(20); } const lean = m.lean.step(dt, 0), ring = m.ring.step(dt, 0), told = smooth(.30, .55, t), W = .30;
    const lx = lerp(L0[0], L1[0], e), ly = lerp(L0[1], L1[1], e), rx = -lerp(R0[0], R1[0], e), ry = lerp(R0[1], R1[1], e), reach = (lx + rx) * .5, press = .5 + .5 * Math.sin(b * PI / 4), after = pulse(a.near, 0, 1.6);
    // he feels his way along it; once you have run into it, he would like you to know that he did say
    place(p, J, reach * .55, -.03, -.13 + lean * .02 - told * .12, 0, .10 * press + lean * .14, reach * .35, .06, hurt ? eyes(a) * .7 : after * eyes(a) + (1 - after) * reach * 1.4, reach * .3 + told * .18); feet(p, J, 0, -.16, 0, .17, .16, -.17, -.12);
    const w = Math.sin(t * 13) * .03 * told, hz = W - .03, dip = Math.min(0, ring) * .05;
    const LX = lerp(lx, .55, told), LY = lerp(ly, 1.06 + w, told), RX = lerp(rx, -.55, told), RY = lerp(ry, 1.06 - w, told), z = lerp(hz + dip, .12, told); grab(p, J, 1, LX, LY - .05, z - .045, .9, .7, .2); grab(p, J, -1, RX, RY - .05, z - .045, .9, .7, .2);
    p.at(J.armL + 1, .205, .80, .01, A); p.at(J.armR + 1, -.205, .80, .01, B); const flat = 1 - told; p.turn(J.palm[0], -told * 1.3, 0, -lx * .35 * flat - told * .8, lerp(A[0], LX, flat), lerp(A[1], LY + .02, flat), lerp(A[2], z, flat)); p.turn(J.palm[1], -told * 1.3, 0, -rx * .35 * flat + told * .8, lerp(B[0], RX, flat), lerp(B[1], RY + .02, flat), lerp(B[2], z, flat));
    const seen = hurt ? Math.max(0, 1 - t * 1.5) : 0; p.turn(J.wall, ring * .02, 0, 0, 0, 0, W, seen > 0 ? 1 : 0); p.num[4] = ring * .3; a.h.seen = seen > 0; let any = false; for (const h of a.set.cast.live) any ||= !!h.seen; a.set.cast.pane.visible = any;      // an invisible wall costs nothing
  },
};

export const WALKERS = { phone, tourists, dogwalk, mime };
