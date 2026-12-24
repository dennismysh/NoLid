// Birds. Geese hold grudges; pigeons hold meetings.
import { clamp, lerp, smooth } from '../core/rng.js';
import { Spring, TAU, pulse, toss, turnTo } from './folk-rig.js';
import { PRINT, WARP } from './folk-ink.js';

const PI = Math.PI, out = t => 1 - (1 - clamp(t)) ** 3, frac = x => x - Math.floor(x);
const WHITE = '#fffaf2', QUILL = '#d3d6ee', ORANGE = '#ff9636', DARK = '#2a2036';

/** A goose with its neck up and its wings out. Origin: the ground under it, beak toward +z. */
function goose1(k) {
  const G = { body: k.joint([0, .42, 0], 0), wing: [], tip: [], leg: [] };
  k.paint(WHITE, { fade: [.88, 1.02], emis: 1.24 }).ball([.180, .170, .30], { at: [0, .42, -.02], rot: [-.14, 0, 0], seg: 12, rings: 8 }).cyl(.115, .012, .24, { at: [0, .52, -.33], rot: [-1.12, 0, 0], seg: 7, scale: [1, 1, .6] });
  k.fuse(() => { k.paint(WHITE, { emis: 1.24 }); G.neck = k.joint([0, .49, .19], G.body); k.pill([.072, .056], .17, { at: [0, .585, .20], seg: 8, rings: 2 }); G.neck2 = k.joint([0, .67, .215], G.neck); k.pill([.055, .048], .17, { at: [0, .755, .22], seg: 8, rings: 2 }); G.head = k.joint([0, .85, .22], G.neck2); k.ball([.068, .066, .094], { at: [0, .885, .255], seg: 9, rings: 6 }); });
  k.paint(ORANGE).cyl(.046, .018, .145, { at: [0, .888, .395], rot: [PI / 2, 0, 0], seg: 7, scale: [1.05, 1, .62] }); k.tiny(() => k.paint(DARK).mirror(() => { k.ball([.012, .018, .017], { at: [.060, .902, .285], seg: 6, rings: 3 }).box([.016, .017, .078], { at: [.060, .932, .288], rot: [.55, 0, 0], one: true }); }));
  G.jaw = k.joint([0, .868, .325], G.head); k.paint('#f07f2a').cyl(.036, .014, .125, { at: [0, .858, .385], rot: [PI / 2, 0, 0], seg: 6, scale: [1.05, 1, .5] }); k.tiny(() => k.paint('#d93f62').box([.03, .012, .10], { at: [0, .873, .38], one: true }));
  k.mirror(() => {
    G.wing.push(k.joint([.135, .53, .04], G.body)); k.paint(WHITE, { emis: 1.24 }).slab([[-.03, -.13], [.08, -.21], [.16, -.17], [.23, -.23], [.32, -.17], [.31, .085], [-.03, .06]], .035, { at: [.135, .53, .04] });
    G.tip.push(k.joint([.435, .56, .04], k.limb)); k.paint(QUILL, { emis: 1.14 }).slab([[-.02, -.19], [.07, -.28], [.12, -.18], [.19, -.24], [.22, -.12], [.29, -.13], [.275, .02], [.16, .085], [-.02, .06]], .028, { at: [.435, .56, .04] });
  });
  k.mirror(() => { G.leg.push(k.joint([.078, .30, 0], G.body)); k.paint(ORANGE).cyl(.019, .022, .27, { at: [.078, .155, 0], seg: 5, open: true }).slab([[-.045, -.03], [.045, -.03], [.085, .135], [0, .11], [-.085, .135]], .022, { at: [.078, .012, 0], rot: [PI / 2, 0, 0] }); });
  return G;
}
/** neck: 0 up … 1 stretched out low. open: wings 0 folded … 1 spread, flap in radians. ph, amp: steps. */
function poseGoose(p, G, x, y, z, ry, roll, pitch, neck, look, jaw, open, flap, ph, amp) {
  p.turn(G.body, pitch, ry, roll, x, y, z); p.turn(G.neck, neck * 1.08 - .08, look * .35, -roll * .6); p.turn(G.neck2, neck * .36, look * .25); p.turn(G.head, -neck * 1.34 + .06 - jaw * .28, look * .5); p.turn(G.jaw, jaw * .85);
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; p.turn(G.wing[i], 0, s * ((1 - open) * 1.42 - open * .24), s * flap * open); p.turn(G.tip[i], 0, s * (1 - open) * .12, s * (flap * .75 + .08) * open); p.turn(G.leg[i], -s * Math.sin(ph * TAU) * .80 * amp); }
}

// ---- goose: you do not get past it; you get away from it -----------------------------------------------------
const goose = {
  max: 6, give: { half: .30, time: .24, push: .5 }, build: goose1,
  enter(a) { a.p.num[5] = 1; a.m = { ph: a.rnd(1), chase: 0, s0: 0, x: 0, yaw: a.ry, rage: new Spring(2.4, .25) }; },
  encore: (a, run) => a.m.chase > 0 && a.s > run.s - 7,
  pose(a, run, dt) {
    const { p, J: G, m } = a, t = a.hit, hurt = t >= 0, b = a.beat, on = Math.exp(-4.5 * frac(b)); if (a.bump) m.rage.kick(9); const rage = m.rage.step(dt, 0);
    // over it or into it, either way it is now behind you, and it can run
    if (a.near >= 0 || t > .55) { if (!m.chase) { m.s0 = a.s; m.x = a.x; } m.chase += dt; const c = m.chase, back = .95 + .30 * c + 2.6 * Math.max(0, c - 1.15) ** 2; m.x += (run.x - m.x) * (1 - Math.exp(-5 * dt)); a.x = m.x; a.s = lerp(m.s0, run.s - back, smooth(0, .22, c)); }
    const c = m.chase, tired = smooth(1.2, 1.7, c), fly = toss(t, .50, .48), want = c ? PI : clamp(a.look, -.7, .7); m.yaw += turnTo(m.yaw, want) * (1 - Math.exp(-(c ? 14 : 8) * dt)); a.ry = m.yaw; a.y = fly;
    m.ph += dt * (c ? lerp(4.4, 1.2, tired) : clamp(a.speed / .62, 1.6, 6)); const w = m.ph * TAU, up = hurt && !c ? 1 - .15 * t : tired, wild = hurt || c ? 1 : 0;
    poseGoose(p, G, 0, Math.abs(Math.sin(w)) * .03, -.13 * (1 - up), 0, .13 * Math.sin(w), -.10 * fly + .05, (1 - up) * .76 + .05 * Math.sin(w * 2), 0, Math.max(on * .8, wild * (.55 + .45 * Math.sin(b * TAU * 2.5))), 1 - tired * .4, .10 + (wild ? .62 * (1 - tired) : .17) * Math.sin(run.t * (wild ? 38 : 21) + a.seed * 9) + rage * .02, m.ph, 1 - fly);
  },
};
// ---- geese: a policy ----------------------------------------------------------------------------------------
const FORMATION = [[-1.12, -.30], [-.39, .30], [.39, .30], [1.12, -.30]];
const geese = {
  max: 4, build: k => FORMATION.map(() => goose1(k)),
  enter(a) { a.p.num[5] = 1; a.m = { rx: 0 }; },
  pose(a, run, dt) {
    const { p, J, m } = a, t = a.hit, hurt = t >= 0, ph = run.beat * 2, w = ph * TAU, snap = a.near >= 0 && a.near < 1.1 ? clamp(a.near * 9) : 0; if (a.bump) m.rx = run.x - a.hx; const gone = hurt ? a.hv * .16 * (1 - Math.exp(-t / .2)) : 0; a.ry = 0;
    for (let i = 0; i < 4; i++) {
      // four pairs of feet, one step; until somebody runs into them
      const [x, z] = FORMATION[i], late = t - i * .045, fly = toss(late, .52, .55), side = x > m.rx ? 1 : -1, dx = hurt ? side * Math.max(0, .78 - Math.abs(x - m.rx)) * out(late / .26) : 0, mad = hurt ? clamp(late * 8) : 0;
      poseGoose(p, J[i], x + dx, fly + Math.abs(Math.sin(w)) * .025, z - gone, hurt ? side * .5 * mad : 0, .11 * Math.sin(w), 0, (hurt ? 0 : .10 + .10 * Math.sin(w * 2)) + snap * .12, snap * clamp(a.look, -1.5, 1.5) * 1.25, hurt ? mad * (.5 + .5 * Math.sin(t * 19 + i * 1.7)) : snap * .7 + Math.exp(-4.5 * frac(run.beat)) * .45, hurt ? mad : .40, hurt ? .15 + .6 * Math.sin(t * 40 + i * 2) : .06, ph, 1 - mad * .6);
    }
  },
};

// ---- pigeons: adjourned ---------------------------------------------------------------------------------------
const pigeons = {
  max: 90, flock: true,
  build(k) {
    k.print(PRINT.PIGEON).paint('#ffffff', { emis: 1.36 }).ball([.066, .060, .118], { at: [0, .115, -.005], rot: [-.22, 0, 0], seg: 8, rings: 5 }).paint('#d6d6e6').slab([[-.035, 0], [.035, 0], [.055, .12], [-.055, .12]], .016, { at: [0, .10, -.10], rot: [-PI / 2 + .12, 0, 0] });
    k.paint('#c4e2d4').cyl(.052, .034, .085, { at: [0, .178, .078], rot: [.35, 0, 0], seg: 7, open: true }); k.paint('#ffffff').ball([.038, .037, .043], { at: [0, .222, .098], seg: 7, rings: 4 }); k.print(0);
    k.tiny(() => { k.paint('#f7c9a6').cyl(.014, .003, .046, { at: [0, .216, .152], rot: [PI / 2, 0, 0], seg: 4, open: true }).paint('#e8604c').mirror(() => k.box([.014, .065, .014], { at: [.026, .033, .01], one: true, skip: 'py ny' }).slab([[-.014, 0], [.014, 0], [0, .05]], 0, { at: [.026, .008, .0], rot: [-PI / 2, 0, PI] })); });
    k.soft(WARP.FLAP, 1).print(PRINT.PIGEON).paint('#f1f1fa').mirror(() => k.slab([[.035, -.085], [.13, -.135], [.21, -.125], [.31, -.055], [.27, .055], [.16, .085], [.035, .07]], .014, { at: [0, .145, 0], rot: [PI / 2, 0, 0] })); k.print(0).soft(); return {};
  },
  enter(a) {
    const n = 14, cast = a.set.cast, r = i => a.rnd(20 + i); a.m = { t: -1, birds: [] };
    for (let i = 0; i < n; i++) { const x = ((i % 5 + .15 + .7 * r(i)) / 5 - .5) * 3.0, z = ((Math.floor(i / 5) + .15 + .7 * r(i + 40)) / 3 - .5) * 1.75, ry = r(i + 80) * TAU; a.m.birds.push({ x, z, ry, k: r(i + 120), q: r(i + 160), side: 1, h: cast.add({ s: a.e.s - z, x: a.e.x + x, ry, scale: 1.7, seed: r(i + 200) }) }); }
  },
  leave(a) { for (const b of a.m.birds) a.set.cast.remove(b.h); },
  encore: a => a.m.t >= 0 && a.m.t < 2.4,
  pose(a, run, dt) {
    const m = a.m, cast = a.set.cast, e = a.e; if (m.t < 0 && (a.u < Math.max(3.4, run.v * .38) || a.hit >= 0)) { m.t = 0; for (const b of m.birds) { b.side = Math.sign(e.x + b.x - run.x) || 1; b.v = run.v * (.30 + .72 * b.q); } } else if (m.t >= 0) m.t += dt;
    for (const b of m.birds) {
      const h = b.h; if (h._i < 0) continue; if (a.lit && h._i >= cast.near) cast.ground(h);
      if (m.t < 0) {                                     // agenda: crumbs
        const f = frac(a.beat * .5 + b.k * 3), peck = f < .24 ? Math.sin(PI * f / .24) : 0, step = Math.sin(a.beat * PI / 2 + b.q * 9); h.rx = peck * .85; h.ry = b.ry + step * .5; h.x = e.x + b.x + Math.sin(b.ry) * step * .06; h.s = e.s - b.z - Math.cos(b.ry) * step * .06; h.a = 0; h.y = 0;
      } else {                                           // any other business: a barista
        const t = m.t - b.k * .13; if (t <= 0) continue; const vx = b.side * (1.1 + 3.1 * b.q) * (1 + a.rnd(b.k) * .2), rise = 3.6 + 3.0 * b.k; h.x = e.x + b.x + vx * t; h.y = rise * t * (1 - .08 * t); h.s = e.s - b.z + b.v * t; h.ry = b.ry + turnTo(b.ry, Math.atan2(vx, -b.v)) * smooth(0, .25, t); h.rx = -.75 * (1 - smooth(.1, 1.2, t)) - .10; h.rz = -b.side * .3 * pulse(t, 0, .9); h.phase = (h.phase + dt * (9 + 3 * b.k)) % 1; h.a = Math.min(1, t * 9);
      }
      cast.set(h);
    }
  },
};
export const BIRDS = { goose, geese, pigeons };
