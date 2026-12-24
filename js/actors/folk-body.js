// A person with joints. Same body plan as gfx/people.js (knee .46, hip .86, elbow 1.10, shoulder 1.36, head 1.61),
// so whoever blocks the street is clearly from the same city as the crowd on the pavement.
import { SLOT } from '../gfx/kit.js';
import { TAU } from './folk-rig.js';

const S = SLOT, NAVY = '#2f3350', OVAL = Array.from({ length: 8 }, (_, i) => [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)]);

/** Build a person into a rig and return their joints: { hips, chest, head, armL, armR, legL, legR } (arms and legs are
 *  two joints each, see Rig.arm; L is the +x side). Looks (all optional):
 *  who: 0, 1, 2… gives each person in a group their own clothes    build: [width, height]
 *  skin top bottom hair shoe hatColor: hex, or leave out to vary from the swatch sheet
 *  wear: 'shirt' | 'puffer' | 'coat' | 'overalls' | 'suit' | 'uniform'     legs: 'trousers' | 'shorts' | 'skirt'
 *  sleeves: 'long' | 'short'   gloves: hex   belly: 1 = slim … 1.5   print: PRINT code for the shirt
 *  hair: 'short' | 'bob' | 'bun' | 'long' | 'curly' | 'none'   hat: see hat()   face: PRINT code for the skin of the head */
export function figure(k, o = {}) {
  const [bw, bh] = o.build || [1, 1], J = {}, belly = o.belly || 1, wear = o.wear || 'shirt', legs = o.legs || 'trousers', full = wear === 'puffer' ? 1.28 : wear === 'coat' ? 1.1 : 1;
  const tint = (hex, slot, more) => k.paint(hex || '#ffffff', { slot: hex ? 0 : slot, ...(more || {}) }), was = k.who; k.who = o.who || 0;
  k.group({ scale: [bw, bh, bw] }, () => {
    J.hips = k.joint([0, .88, 0], 0);
    // legs
    for (const sd of [1, -1]) {
      const x = sd * .095, j = J[sd > 0 ? 'legL' : 'legR'] = k.arm([x, .86, 0], [x, .46, 0], [x, .07, 0], J.hips, -1), bare = legs !== 'trousers';
      k.on(j); if (legs === 'skirt') tint(o.skin, S.SKIN).pill([.066, .08], .30, { at: [x, .64, 0], seg: 8, rings: 2 });
      else if (legs === 'shorts') tint(o.bottom, S.BOTTOM).lathe([[.02, .50], [.105, .50], [.108, .62], [.10, .90], [.02, .93]], { at: [x, 0, 0], seg: 9 });
      if (bare) { k.on(j + 1); tint(o.skin, S.SKIN).pill([.05, .066], .32, { at: [x, .29, 0], seg: 8, rings: 2 }); if (o.socks) tint(o.socks).cyl(.062, .066, .17, { at: [x, .17, 0], seg: 8, open: true }); }
      else k.fuse(() => { k.on(j); tint(o.bottom, S.BOTTOM, { fade: [.88, 1.02] }).lathe([[.066, .405], [.088, .47], [.102, .74], [.098, .94]], { at: [x, 0, 0], seg: 9 }); k.on(j + 1); tint(o.bottom, S.BOTTOM, { fade: [.84, .94] }).lathe([[.02, .085], [.084, .08], [.078, .28], [.086, .46], [.05, .53]], { at: [x, 0, 0], seg: 9 }); });
      k.on(j + 1); tint(o.shoe, S.SHOE).ball([.062, .058, .135], { at: [x, .055, .04], seg: 8, rings: 5 });
    }
    if (legs === 'skirt') { k.on(J.hips); tint(o.bottom, S.BOTTOM).lathe([[.20, .50], [.26, .50], [.215, .72], [.15, .97]], { seg: 14, scale: [1, 1, .84] }); }
    if (wear === 'coat') { k.on(J.hips); tint(o.top, S.TOP, { fade: [.86, 1] }).lathe([[.20, .46], [.255, .46], [.225, .72], [.185 * belly, .97], [.10, 1.02]], { seg: 14, scale: [1, 1, .80] }); }
    // body
    J.chest = k.joint([0, .98, 0], J.hips); const b = belly * full;
    k.print(o.print || 0); tint(o.top, S.TOP, { fade: [.92, 1.03] }).lathe([[.02, .81], [.140 * b, .83], [.158 * b, .98], [.184 * full * (1 + (belly - 1) * .5), 1.20], [.168 * full, 1.34], [.075, 1.45]], { seg: 14, scale: [1.06, 1, wear === 'puffer' ? .92 : .78] }).print(0);
    if (wear === 'puffer') for (const y of [.95, 1.08, 1.21]) k.torus(.168 * full, .052, { at: [0, y, 0], seg: 14, tube: 5, scale: [1.06, 1, .9] });
    if (wear === 'overalls') { tint(o.bottom, S.BOTTOM).lathe([[.02, .82], [.150 * b, .83], [.167 * b, .98], [.176, 1.04], [.14, 1.05]], { seg: 14, scale: [1.06, 1, .80] }).rbox([.22, .20, .05], .02, { at: [0, 1.13, .125], rot: [-.06, 0, 0], seg: 1 }); k.tiny(() => k.mirror(() => k.box([.035, .30, .02], { at: [.095, 1.27, .128], rot: [-.35, 0, 0], one: true }))); }
    if (wear === 'suit') { tint('#fff6e6').slab([[-.045, 1.44], [0, 1.16], [.045, 1.44]], .02, { at: [0, 0, .128], rot: [0, 0, 0] }); tint(o.tie, S.AWNING); k.tiny(() => k.slab([[-.016, 1.41], [-.024, 1.23], [0, 1.18], [.024, 1.23], [.016, 1.41]], .02, { at: [0, 0, .142] })); }
    if (wear === 'uniform') { tint(o.braid || '#ffd27a'); k.tiny(() => { for (const y of [1.08, 1.17, 1.26]) k.box([.20, .022, .02], { at: [0, y, .142], one: true }); k.mirror(() => k.ball([.075, .03, .075], { at: [.185, 1.385, 0], seg: 8, rings: 4 })); }); }
    tint(o.skin, S.SKIN).cyl(.056, .052, .12, { at: [0, 1.46, 0], seg: 8, open: true });
    // arms
    for (const sd of [1, -1]) {
      const x = sd * (.205 + (full - 1) * .12 + (wear === 'coat' ? .01 : 0)), j = J[sd > 0 ? 'armL' : 'armR'] = k.arm([x, 1.345, 0], [x, 1.10, 0], [x, .83, 0], J.chest, 1), f = full > 1.2 ? 1.3 : 1;
      const top = r => [[.054 * r, 1.07], [.068 * r, 1.30], [.056 * r, 1.375], [.02, 1.405]], low = r => [[.02, .875], [.047 * r, .88], [.056 * r, 1.08], [.040 * r, 1.13], [.01, 1.145]];
      if (o.sleeves === 'short') { k.on(j); tint(o.top, S.TOP).lathe([[.05, 1.19], [.070, 1.185], [.070, 1.30], [.056, 1.375], [.02, 1.405]], { at: [x, 0, 0], seg: 8 }); k.fuse(() => { tint(o.skin, S.SKIN).cyl(.045, .05, .16, { at: [x, 1.15, 0], seg: 7, open: true }); k.on(j + 1).lathe(low(.84), { at: [x, 0, 0], seg: 7 }); }); }
      else k.print(o.print || 0).fuse(() => { k.on(j); tint(o.top, S.TOP).lathe(top(f), { at: [x, 0, 0], seg: 8 }); k.on(j + 1).lathe(low(f), { at: [x, 0, 0], seg: 8 }); }).print(0);
      k.on(j + 1); tint(o.gloves || o.skin, S.SKIN).ball([.05, .056, .05], { at: [x, .83, .004], seg: 7, rings: 5 });
    }
    // head
    J.head = k.joint([0, 1.47, 0], J.chest); k.print(o.face || 0); tint(o.skin, S.SKIN).ball([.146, .168, .153], { at: [0, 1.615, 0], seg: 14, rings: 8 }); k.tiny(() => k.ball(.027, { at: [0, 1.60, .152], seg: 6, rings: 3 })); k.print(0);
    k.tiny(() => {
      k.paint('#2a2036'); if (o.shades) k.box([.23, .058, .03], { at: [0, 1.64, .140], one: true }); else k.mirror(() => k.slab(OVAL.map(([a, b]) => [a * .018, b * .026]), 0, { at: [.054, 1.64, .1495], rot: [0, .30, 0] }));
      if (o.brows) k.mirror(() => k.box([.06, .013, .01], { at: [.056, 1.685, .137], rot: [0, 0, o.brows], one: true }));
      if (o.mouth === 'smile') k.torus(.045, .008, { at: [0, 1.565, .137], rot: [Math.PI / 2 + .25, 0, 0], arc: Math.PI, seg: 6, tube: 4 }); else if (o.mouth === 'o') k.ball([.022, .028, .012], { at: [0, 1.535, .134], seg: 7, rings: 4 }); else if (o.mouth) k.box([.05, .011, .01], { at: [0, 1.54, .140], one: true });
      if (o.moustache) tint(o.hairColor, S.HAIR).mirror(() => k.pill([.012, .02], .05, { at: [.036, 1.57, .152], rot: [0, 0, 1.25], seg: 6, rings: 2 }));
    });
    if (o.beard) tint(o.hairColor, S.HAIR).ball([.135, .13, .13], { at: [0, 1.52, .035], seg: 10, rings: 6 });
    hair(k, o.hair || 'short', o.hairColor); if (o.hat) hat(k, o.hat, o.hatColor);
    if (o.bag === 'backpack') { k.on(J.chest); tint(o.bagColor, S.BAG).rbox([.31, .40, .18], .07, { at: [0, 1.17, -.21], seg: 1 }); }
  });
  k.who = was; k.on(0); J.bw = bw; J.bh = bh; J.hipY = .88 * bh; return J;
}

/** Hair, hung on the current joint (the head). */
export function hair(k, style, hex) {
  if (style === 'none') return; const c = () => k.paint(hex || '#ffffff', { slot: hex ? 0 : S.HAIR }), y = 1.615;
  c().ball([.160, .176, .168], { at: [0, y + .02, -.014], cut: .47, rot: [-.32, 0, 0], seg: 12, rings: 4 });
  if (style === 'bob') c().ball([.175, .16, .150], { at: [0, y - .045, -.045], seg: 12, rings: 7 });
  if (style === 'long') c().rbox([.30, .44, .14], .06, { at: [0, y - .17, -.075], seg: 1 });
  if (style === 'bun') c().ball(.085, { at: [0, y + .175, -.06], seg: 9, rings: 6 });
  if (style === 'curly') for (const [a, b, d, r] of [[0, .15, -.02, .105], [.12, .09, -.02, .095], [-.12, .09, -.02, .095], [.14, -.01, -.05, .085], [-.14, -.01, -.05, .085], [0, .04, -.13, .11]]) c().ball(r, { at: [a, y + b, d], seg: 7, rings: 5 });
}
/** Headgear, hung on the current joint. */
export function hat(k, style, hex, slot = S.AWNING) {
  const c = () => k.paint(hex || '#ffffff', { slot: hex ? 0 : slot }), y = 1.615;
  if (style === 'cap') c().ball([.164, .14, .172], { at: [0, y + .05, 0], cut: .5, seg: 12, rings: 4 }).cyl(.115, .115, .02, { at: [0, y + .055, .165], seg: 10, scale: [1, 1, .95] });
  if (style === 'beanie') { c().ball([.168, .18, .174], { at: [0, y + .05, -.005], cut: .52, seg: 12, rings: 5 }).torus(.153, .034, { at: [0, y + .05, -.005], seg: 14, tube: 5 }); k.paint('#fff6e6').ball(.05, { at: [0, y + .25, -.005], seg: 7, rings: 5 }); }
  if (style === 'straw') { k.paint(hex || '#f0d79a').cyl(.33, .33, .022, { at: [0, y + .085, -.01], seg: 18, rot: [-.06, 0, 0] }).lathe([[.165, 0], [.158, .10], [.10, .155], [.01, .16]], { at: [0, y + .09, -.01], seg: 14 }); k.paint('#ffffff', { slot }).cyl(.170, .166, .045, { at: [0, y + .115, -.01], seg: 14, open: true }); }
  if (style === 'helmet') { c().ball([.182, .165, .205], { at: [0, y + .045, -.01], cut: .52, seg: 12, rings: 5 }); k.paint('#fff6e6').mirror(() => k.box([.03, .02, .25], { at: [.06, y + .195, -.01], one: true })); }
  if (style === 'scarf') c().ball([.172, .19, .178], { at: [0, y + .015, -.022], cut: .62, rot: [-.42, 0, 0], seg: 12, rings: 6 }).ball([.05, .04, .04], { at: [0, y - .175, .10], seg: 7, rings: 5 });
  if (style === 'paper') { k.paint('#fbf3e2').slab([[-.23, 0], [.23, 0], [.20, .075], [.03, .20], [-.03, .20], [-.20, .075]], .20, { at: [0, y + .06, 0] }); k.paint('#8d88a8'); k.tiny(() => { for (const [a, b, w] of [[-.06, .055, .18], [.05, .10, .13], [-.05, .025, .22]]) k.box([w, .012, .205], { at: [a, y + .06 + b, 0], one: true }); }); }
  if (style === 'beret') c().ball([.20, .06, .19], { at: [.035, y + .155, -.01], rot: [0, 0, -.16], seg: 14, rings: 6 }).cyl(.012, .012, .05, { at: [.04, y + .22, -.01], seg: 5 });
  if (style === 'shako') { c().lathe([[.150, 0], [.160, .02], [.172, .27], [.02, .275]], { at: [0, y + .06, 0], seg: 14, creases: true }); k.paint(NAVY).cyl(.13, .13, .02, { at: [0, y + .075, .12], seg: 10 }); k.paint('#ffd27a').cyl(.176, .176, .035, { at: [0, y + .315, 0], seg: 14 }).ball(.034, { at: [0, y + .21, .165], seg: 6, rings: 4 }); k.paint('#fff6e6').pill([.032, .055], .15, { at: [0, y + .44, .05], seg: 8, rings: 3 }); }
  if (style === 'bowler') { c().torus(.170, .026, { at: [0, y + .075, 0], seg: 14, tube: 5 }).ball([.158, .17, .160], { at: [0, y + .075, 0], cut: .5, seg: 12, rings: 5 }); }
  if (style === 'top') { c().cyl(.21, .21, .02, { at: [0, y + .10, 0], seg: 14 }).cyl(.135, .15, .24, { at: [0, y + .22, 0], seg: 14 }); }
}

/** One step of the gait everyone shares (the numbers are those of WALK in gfx/people.js). ph: turns, amp: stride 0..1. */
export function walk(p, J, ph, amp, arms = 1) {
  const a = ph * TAU, s = Math.sin(a), c = Math.cos(a), bob = (Math.abs(c) - .5) * .055 * amp;
  p.turn(J.legL, -s * .62 * amp); p.turn(J.legL + 1, Math.max(0, c) * .95 * amp + .06); p.turn(J.legR, s * .62 * amp); p.turn(J.legR + 1, Math.max(0, -c) * .95 * amp + .06);
  if (arms) swing(p, J, s * arms, amp);
  return bob;
}
export function swing(p, J, s, amp) {
  p.turn(J.armL, s * .55 * amp, 0, .10); p.turn(J.armL + 1, -(.12 + (.30 + .45 * Math.max(0, -s)) * amp)); p.turn(J.armR, -s * .55 * amp, 0, -.10); p.turn(J.armR + 1, -(.12 + (.30 + .45 * Math.max(0, s)) * amp));
}
/** How high the hips ride for a given gait phase, so that you can place the hips before the legs. */
export const bobOf = (ph, amp) => (Math.abs(Math.cos(ph * TAU)) - .5) * .055 * amp;

/** Marching: a foot is down exactly on every half beat, the knees are up in between. Call after the hips are placed. */
export function march(p, J, beat, lift = 1, travel = .25) {
  const f = beat - Math.floor(beat); leg(p, J.legL, f, lift, travel); leg(p, J.legR, (f + .5) % 1, lift, travel);
}
function leg(p, j, f, lift, travel) {                    // f: 0 = this foot has just landed, .5 = the other one has
  if (f < .5) { const u = f * 2; p.turn(j, (-1 + 2 * u) * travel); p.turn(j + 1, .05 + .25 * travel * u); return; }
  const u = f * 2 - 1, up = Math.sin(Math.PI * Math.min(1, u * 1.08)) ** .8 * lift; p.turn(j, (1 - 2 * u) * travel - up * 1.25); p.turn(j + 1, .05 + up * 1.45);
}

// ---- posture. All of these place joints of one figure J on puppet p; call them in this order: place, feet, hand.
const P = [0, 0, 0], Q = [0, 0, 0];
/** Hips, chest and head. x, y, z shift the whole person, ry turns them; lean is forward, tilt to their left (+x). */
export function place(p, J, x = 0, y = 0, z = 0, ry = 0, lean = 0, tilt = 0, nod = 0, look = 0, cock = 0, twist = 0) {
  p.turn(J.hips, lean * .35, ry, -tilt * .35, x, y, z); p.turn(J.chest, lean * .65, twist, -tilt * .65); p.turn(J.head, nod, look, -cock);
}
/** Soles of the feet, relative to a person standing at x, z and facing ry: left foot at (lx, lz), right one at (rx, rz), y above the ground. */
export function feet(p, J, x, z, ry, lx = .11, lz = .05, rx = -.11, rz = -.05, ly = 0, ry0 = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), h = .07 * J.bh; p.reach(J.legL, x + lx * c + lz * s, ly + h, z - lx * s + lz * c, s + c * .12, 0, c - s * .12); p.reach(J.legR, x + rx * c + rz * s, ry0 + h, z - rx * s + rz * c, s - c * .12, 0, c + s * .12);
}
/** A hand (sd: 1 left, −1 right) at a point given as if the person stood upright at the origin, so it goes along with the chest.
 *  out, down, back: where the elbow points. */
export function hand(p, J, sd, x, y, z, out = .7, down = .7, back = .3) { p.at(J.chest, x * J.bw, y * J.bh, z * J.bw, P); p.dir(J.chest, sd * out, -down, -back, Q); p.reach(sd > 0 ? J.armL : J.armR, P[0], P[1], P[2], Q[0], Q[1], Q[2]); }
/** A hand at a point of the actor's space. */
export function grab(p, J, sd, x, y, z, out = .7, down = .7, back = .3) { p.dir(J.chest, sd * out, -down, -back, Q); p.reach(sd > 0 ? J.armL : J.armR, x, y, z, Q[0], Q[1], Q[2]); }
/** Hands on hips. */
export const akimbo = (p, J, k = 1) => { hand(p, J, 1, .215, .98 + (1 - k) * .1, .03, 1, .05, .5); hand(p, J, -1, -.215, .98 + (1 - k) * .1, .03, 1, .05, .5); };
