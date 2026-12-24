// The cast: everyone on the sidewalk, in one draw call.
//
// There is a single body (person() from people.js, so the crowd is related to everybody else in the city) that wears
// its whole wardrobe at once. The vertex stage picks from it: one ball becomes a bob, a bun or bunches, one lathe a
// beanie or a bowler, one cone a skirt or a raincoat, and what is not worn shrinks to a point. What a person wears is
// packed into two numbers and how they hold themselves into four small vectors, so a hundred people can all be
// different, and all move differently, without a hundred models.
//
// Arms are not posed with angles. You say where the hand is, in the body's own frame, and the elbow finds its place.
import * as THREE from '../../vendor/three.min.js';
import { Kit, SLOT } from '../gfx/kit.js';
import { ink, shadowOf } from '../gfx/material.js';
import { person } from '../gfx/people.js';

export const HAIR = { SHORT: 0, BOB: 1, LONG: 2, BUN: 3, PONY: 4, CURLS: 5, CHIGNON: 6, BUNCHES: 7 };
export const HAT = { NONE: 0, BEANIE: 1, CAP: 2, FEDORA: 3, SUNHAT: 4, BERET: 5, BOWLER: 6, TOQUE: 7 };
export const BAG = { NONE: 0, BACKPACK: 1, TOTE: 2, CASE: 3, SATCHEL: 4, RUCKSACK: 5, SUITCASE: 6 };
export const HELD = { NONE: 0, CUP: 1, PHONE: 2, SHOPPING: 3, PAPER: 4, BOXES: 5, UMBRELLA: 6, FLAG: 7, BALLOON: 8 };
export const CUFF = { LONG: 0, CROPPED: 1, SHORTS: 2, BARE: 3 };
export const SLEEVE = { LONG: 0, HALF: 1, SHORT: 2, NONE: 3 };
export const CLOTH = { NONE: 0, SKIRT: 1, COAT: 2, APRON: 3 };
export const PRINT = { PLAIN: 0, STRIPES: 1, BUTTONS: 2, DOTS: 3, BIB: 4, SUIT: 5, CHECKS: 6, YELLOW: 7 };

/** Colours are columns of the swatch sheet; accent 0–15 is a TOP colour, 16–31 a BOTTOM colour. */
export const paintOf = c => c.skin + 8 * c.hair + 128 * c.top + 2048 * c.bottom + 32768 * c.shoe + 262144 * c.accent;
export const wearOf = w => (w.hair | 0) + 8 * (w.hat | 0) + 64 * (w.bag | 0) + 512 * (w.held | 0) + 8192 * (w.cuff | 0) + 32768 * (w.sleeve | 0) + 131072 * (w.cloth | 0) + 524288 * (w.print | 0) + 4194304 * (w.scarf ? 1 : 0) + 8388608 * (w.bald ? 1 : 0);

// Pieces of the wardrobe. They travel in the limb code: code = limb + 8 * piece. What is held is piece 8 + HELD.
const PIECE = { BODY: 0, HAIR: 1, LOCKS: 2, CROWN: 3, BRIM: 4, CLOTH: 5, BAG: 6, SCARF: 7, MOUTH: 8, CUP: 9, PHONE: 10, SHOPPING: 11, PAPER: 12, BOXES: 13, UMBRELLA: 14, FLAG: 15, BALLOON: 16 };
const HY = 1.61;                                             // centre of the head

// ---- cutting the cloth ------------------------------------------------------------------------------------------------
/** A Kit that spends fewer triangles. people.js decides the shapes; `fine` decides how smoothly they are turned:
 *  2 for people close by, 1 for people far off, 0 for their shadows. */
export class Tailor extends Kit {
  constructor(fine) { super(); this.fine = fine; this.piece = 0; }
  flex(w = 0, limb = 0) { return super.flex(w, limb + this.piece * 8); }
  /** Everything in fn belongs to one piece of the wardrobe. */
  wear(piece, limb, fn) { this.piece = piece; this.flex(1, limb); fn(this); this.piece = 0; return this.flex(0, 0); }
  /** Turned shapes end in a point, where half the triangles have no area. Leave those out. */
  add(V, T, o) {
    const near = (a, b) => { const p = V[a].p, q = V[b].p; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < .002; }, keep = [];
    for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]]; if (!near(a, b) && !near(b, c) && !near(c, a)) keep.push(a, b, c); }
    return super.add(V, keep, o);
  }
  ball(r, o = {}) {
    const big = Math.max(...[].concat(r)), f = this.fine; if (f < 2 && big < .06) return this;                    // hands, eyes and noses are for close-ups
    const seg = big > .1 ? [5, 6, 11][f] : 5, rings = big > .1 ? [3, 4, 6][f] : big > .03 ? 3 : 2; return super.ball(r, { ...o, seg, rings: o.cut && f ? rings - 2 : rings });
  }
  pill(r, len, o = {}) { return super.pill(r, len, { ...o, rings: this.fine > 1 ? 2 : 1 }); }
  /** Legs and trunk come with seven rings; the ones hidden in shoes and collars can go, and from far off half the rest. */
  lathe(P, o = {}) {
    const f = this.fine, limb = this.limb > 0; if (P.length > 6) { P = limb ? P.slice(1, -1) : P.slice(1); if (f < 2) P = P.filter((_, i) => i === P.length - 1 || i % (f ? 2 : 3) === 0); }
    return super.lathe(P, { ...o, seg: limb ? [3, 4, 6][f] : [5, 6, 10][f] });
  }
  cyl(a, b, h, o = {}) { return this.fine < 2 && Math.max(a, b) < .06 ? this : super.cyl(a, b, h, { ...o, seg: Math.min(o.seg || 9, [5, 6, 8][this.fine]), open: o.open ?? Math.max(a, b) < .06 }); }
  rbox([w, h, d], r, o = {}) {
    if (this.fine < 2) return h < .1 ? this : super.box([w, h, d], { ...o, one: true });
    if (h > .1) return this.pebble([w, h, d], r, o);
    return super.ball([w * .54, h * 1.02, d * .54], { ...o, at: [o.at[0], o.at[1] - h / 2, o.at[2]], cut: .5, seg: 7, rings: 2 });                // shoes
  }
  /** A box with its edges cut off, shaded round. 44 triangles instead of 300. */
  pebble([w, h, d], r = .03, o = {}) {
    const V = [], T = [], H = [w / 2, h / 2, d / 2], c = Math.min(r, H[0] * .9, H[1] * .9, H[2] * .9), id = {};
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) {        // each corner is cut into three points, one per face
      const S = [x, y, z], p = S.map((s, i) => s * (H[i] - (i === a ? 0 : c))), n = S.map((s, i) => s * (i === a ? .9 : .3)), L = Math.hypot(...n);
      id[[x, y, z, a]] = V.length; V.push({ p, n: n.map(v => v / L) });
    }
    const tri = (a, b, c2) => { const [A, B, C] = [V[a].p, V[b].p, V[c2].p], u = B.map((v, i) => v - A[i]), v = C.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n[0] * A[0] + n[1] * A[1] + n[2] * A[2] > 0 ? T.push(a, b, c2) : T.push(a, c2, b); };
    const quad = (a, b, c2, e) => { tri(a, b, c2); tri(a, c2, e); }, at = (S, a) => id[[...S, a]];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, P = (i, j) => { const S = []; S[a] = s; S[u] = i; S[v] = j; return S; }; quad(at(P(-1, -1), a), at(P(1, -1), a), at(P(1, 1), a), at(P(-1, 1), a)); }
    for (let a = 0; a < 3; a++) for (const i of [-1, 1]) for (const j of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, P = e => { const S = []; S[a] = e; S[u] = i; S[v] = j; return S; }; quad(at(P(-1), u), at(P(1), u), at(P(1), v), at(P(-1), v)); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2));
    return this.add(V, T, o);
  }
}

/** The body with everything it might wear. Unit shapes (radius 1, height 1) get their real size in the vertex stage. */
function bodyGeometry(fine) {
  const k = new Tailor(fine), S = SLOT, white = (slot, o) => k.paint('#ffffff', { slot, ...o });
  person(k, { hairdo: 'bald', legs: 'trousers', sleeves: 'long', face: fine > 1 });
  if (fine) k.wear(PIECE.HAIR, 5, () => white(S.HAIR).ball([.156, .172, .165], { at: [0, HY + .022, -.014], cut: .47, rot: [-.32, 0, 0] }));
  k.wear(PIECE.LOCKS, 5, () => white(S.HAIR).add(...unitBall([4, 5, 8][fine], [2, 3, 5][fine]), { one: true }));
  const round = [5, 7, 10][fine], ring = (P, seg) => Kit.prototype.lathe.call(k, P, { seg });
  k.wear(PIECE.CROWN, 5, () => { white(S.PARTY); ring(fine > 1 ? [[1, 0], [1, .45], [1, .8], [.001, 1]] : fine ? [[1, 0], [1, .62], [.001, 1]] : [[1, 0], [.001, 1]], round); });
  k.wear(PIECE.BRIM, 5, () => { white(S.PARTY); ring(fine > 1 ? [[1, -1], [1, 0], [.001, 0]] : [[1, 0], [.001, 0]], round + 1); });
  k.wear(PIECE.CLOTH, 6, () => { white(S.TOP); ring(fine > 1 ? [[1, 0], [1, .5], [1, 1]] : [[1, 0], [1, 1]], round + 1); });
  k.wear(PIECE.BAG, 0, () => { white(S.BAG); fine > 1 ? k.pebble([1, 1, 1], .2) : Kit.prototype.box.call(k, [1, 1, 1], { one: true }); });
  if (fine > 1) {
    k.wear(PIECE.SCARF, 0, () => { white(S.PARTY); k.torus(.083, .042, { at: [0, 1.425, .005], seg: 7, tube: 3, scale: [1.05, 1, .95] }); k.box([.075, .26, .03], { at: [.05, 1.26, .125], rot: [-.12, 0, -.08], one: true }); });
    k.wear(PIECE.MOUTH, 5, () => k.paint('#5a2338').ball([.026, .034, .012], { at: [0, HY - .085, .124] }));
    // things in the hand: the hand is at the origin
    k.wear(PIECE.CUP, 4, () => { k.paint('#fff6e4'); Kit.prototype.cyl.call(k, .032, .044, .115, { at: [0, .03, .02], seg: 7, open: true }); white(S.BAG); Kit.prototype.cyl.call(k, .0405, .043, .05, { at: [0, .03, .02], seg: 7, open: true }); k.paint('#ffffff'); Kit.prototype.cyl.call(k, .049, .043, .026, { at: [0, .1, .02], seg: 7 }); });
    k.wear(PIECE.PHONE, 4, () => k.paint('#2f2b46').box([.075, .15, .014], { at: [0, .04, 0], one: true }).paint('#cfe6ff', { emis: 1.5 }).card([.06, .12], { at: [0, .045, -.009], rot: [0, Math.PI, 0] }));
  }
  if (fine) {
    for (const limb of fine > 1 ? [3, 4] : [3]) k.wear(PIECE.SHOPPING, limb, () => {
      const kraft = limb === 3; (kraft ? k.paint('#d9ab74') : white(S.PARTY)); Kit.prototype.box.call(k, kraft ? [.25, .33, .13] : [.21, .27, .11], { at: [0, kraft ? -.24 : -.21, 0], one: fine < 2, skip: 'ny' });
      if (fine > 1) { k.paint('#fff6e4').box([.012, .1, .1], { at: [0, -.04, 0], one: true, skip: 'nypynznz' }); if (kraft) { k.paint('#e6a856'); Kit.prototype.pill.call(k, .034, .30, { at: [.05, .0, .02], rot: [.1, 0, -.28], seg: 5, rings: 1 }); k.paint('#7fae72').ball([.075, .09, .06], { at: [-.06, -.07, 0] }); } }
    });
    k.wear(PIECE.PAPER, 4, () => { k.paint('#f6efe0'); for (const sd of [1, -1]) k.box([.27, .38, .008], { at: [sd * .132, .05, -.028], rot: [0, sd * .22, 0], one: true, skip: 'pxnxpyny' }); });
    k.wear(PIECE.BOXES, 4, () => { let y = -.03; [[.46, fine > 1 ? .27 : .70, .36, '#d8ac78'], [.37, .2, .3, '#7fb8b0'], [.4, .24, .33, '#e58f86'], [.24, .15, .22, '#f3e2bd']].filter((_, i) => fine > 1 || i % 3 === 0).forEach(([w, h, d, c], i) => { k.paint(c).box([w, h, d], { at: [(i % 2 - .5) * .035, y + h / 2, .17], rot: [0, (i % 2 - .5) * .24, 0], one: fine < 2, skip: 'ny' }); y += h; }); });
  } else {
    k.wear(PIECE.BOXES, 4, () => Kit.prototype.box.call(k, [.42, .84, .34], { at: [0, .4, .17], one: true }));
    k.wear(PIECE.UMBRELLA, 2, () => ring([[1, 0], [.001, 0]], 9));                                       // seen from the sun, an umbrella is a disc
  }
  return k.build();
}

function unitBall(W, H) {
  const V = [], T = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const a = Math.PI * j / H, t = 2 * Math.PI * i / W, p = [Math.sin(a) * Math.cos(t), Math.cos(a), Math.sin(a) * Math.sin(t)]; V.push({ p, n: p }); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; if (j) T.push(a, a + 1, b + 1); if (j < H - 1) T.push(a, b + 1, b); } return [V, T];
}

/** Eight panels on ribs. Each panel keeps its own flat light, so some catch the sun and some do not. p.y runs along the rib. */
function umbrellaGeometry() {
  const k = new Tailor(2), V = [], T = [], rows = [0, .36, .7, 1];
  for (let i = 0; i < 8; i++) {
    const mid = (i + .5) * Math.PI / 4, b = V.length;
    rows.forEach(t => { for (let j = 0; j <= 2; j++) { const a = (i + j / 2) * Math.PI / 4; V.push({ p: [Math.cos(a), t, Math.sin(a)], n: [Math.cos(mid), 0, Math.sin(mid)], uv: [(i + .5) / 8, t] }); } });
    for (let r = 0; r < rows.length - 1; r++) for (let j = 0; j < 2; j++) { const a = b + r * 3 + j, c = a + 3; if (r) T.push(a, a + 1, c + 1); T.push(a, c + 1, c); }
  }
  k.piece = PIECE.UMBRELLA; k.flex((x, y, z) => { const t = Math.atan2(z, x) / (Math.PI / 4), f = Math.abs(t - Math.round(t)); return f > .25 ? 1 : 0; }, 1);
  k.paint('#ffffff', { slot: SLOT.UMBRELLA }).add(V, T, { one: true });
  k.flex(0, 0); k.paint('#4a3f5c'); Kit.prototype.cyl.call(k, .013, .013, 1.0, { at: [0, .4, 0], seg: 3, open: true }); k.paint('#c98d5a'); Kit.prototype.cyl.call(k, .02, .02, .12, { at: [0, -.08, 0], seg: 4, open: true });
  return k.build();
}

function flagGeometry() {
  const k = new Tailor(2), V = [], T = [], n = 5; k.piece = PIECE.FLAG;
  k.flex(0, 0); k.paint('#fff1d6'); Kit.prototype.cyl.call(k, .011, .011, .72, { at: [0, .26, 0], seg: 3, open: true });
  for (let i = 0; i <= n; i++) for (const y of [0, 1]) V.push({ p: [i / n, y, 0], n: [0, 0, 1], uv: [i / n, y] });
  for (let i = 0; i < n; i++) { const a = i * 2; T.push(a, a + 2, a + 3, a, a + 3, a + 1); }
  k.flex(1, 1); k.paint('#ffffff', { slot: SLOT.PARTY }).add(V, T, { one: true }); return k.build();
}

function balloonGeometry() {
  const k = new Tailor(2); k.piece = PIECE.BALLOON; k.flex(0, 0); k.paint('#fff1d6');
  Kit.prototype.lathe.call(k, [0, .25, .5, .75, 1].map(t => [.007, t]), { seg: 3 });
  k.flex(1, 1); k.paint('#ff6b5e'); Kit.prototype.lathe.call(k, [[.045, -.33], [.02, -.27], [.13, -.16], [.205, .0], [.215, .09], [.15, .21], [.001, .26]], { seg: 9 }); return k.build();
}

// ---- the vertex stage --------------------------------------------------------------------------------------------------
const GLOBALS = /* glsl */`
${Object.entries(PIECE).map(([k, v]) => `const int ${k} = ${v};`).join(' ')}
in vec4 iLook;      // paint (packed), clothes (packed), girth, height of the hem of a skirt or coat
in vec4 iArmL;      // the left hand, in metres in the body's own frame; w: elbow 0 behind … 1 out to the side
in vec4 iArmR;
in vec4 iHead;      // turn, nod, turn of the shoulders, size of the head
in vec4 iBody;      // lean, sit 0..1, umbrella (0 shut, 1 open, 2 inside out), tilt of what is held up
uniform float uFirst;   // the simple version leaves out the first n people: they are drawn in full
flat out vec4 vTint;    // swatch row and column; column of the skin; height below which this limb is bare
flat out ivec2 vWho;    // piece * 8 + limb, print
out vec3 vRest;         // where this point was before anybody moved

const vec3 LOCKS_AT[8] = vec3[8](vec3(0.), vec3(0., -.045, -.045), vec3(0., -.17, -.085), vec3(0., .195, -.055), vec3(0., -.07, -.21), vec3(0., .05, -.035), vec3(0., -.05, -.17), vec3(.185, -.01, -.05));
const vec3 LOCKS_R[8] = vec3[8](vec3(0.), vec3(.172, .155, .15), vec3(.165, .26, .095), vec3(.085, .08, .085), vec3(.052, .17, .058), vec3(.235, .21, .21), vec3(.08, .075, .07), vec3(.075, .10, .075));
const vec4 HATS[8] = vec4[8](vec4(0.), vec4(.168, .17, 1., .012), vec4(.168, .118, 1., .15), vec4(.156, .155, .3, .12), vec4(.16, .125, .85, .25), vec4(.215, .08, .75, .0), vec4(.162, .16, .8, .075), vec4(.158, .30, .1, .008));   // crown radius, height, roundness, brim
const vec3 BAG_AT[7] = vec3[7](vec3(0.), vec3(0., 1.17, -.215), vec3(.29, .83, .0), vec3(0., -.17, 0.), vec3(-.12, .90, -.205), vec3(0., 1.20, -.20), vec3(.34, .33, -.42));
const vec3 BAG_R[7] = vec3[7](vec3(0.), vec3(.30, .38, .17), vec3(.09, .30, .30), vec3(.095, .26, .38), vec3(.27, .21, .09), vec3(.25, .29, .14), vec3(.21, .56, .36));

vec3 turnY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 tipX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, c * p.z + s * p.y); }        // a > 0: the top goes forward

struct Arm { vec3 S, E, H, N; };                      // shoulder, elbow, hand, hinge of the elbow
Arm armOf(vec4 hand, float side){
  Arm a; a.S = vec3(side * .215, 1.36, 0.); vec3 d = hand.xyz - a.S; float L = clamp(length(d), .10, .526); d = normalize(d);
  float q = (L * L - .0053) / (2. * L), h = sqrt(max(.0676 - q * q, 0.));                                                  // upper arm .26, forearm .27
  vec3 pole = mix(vec3(side * .1, -.3, -1.), vec3(side, .05, -.25), hand.w); pole = normalize(pole - d * dot(pole, d));
  a.E = a.S + d * q + pole * h; a.H = a.S + d * L; a.N = normalize(cross(d, pole)); return a;
}
void bendArm(Arm a, float side, inout vec3 p, inout vec3 n){
  float t = 1.36 - p.y; vec3 u0 = (a.E - a.S) / .26, u1 = (a.H - a.E) / .27, ax = normalize(mix(u0, u1, smoothstep(.20, .32, t))), Z = cross(ax, a.N);
  vec3 c = t < .26 ? a.S + u0 * t : a.E + u1 * (t - .26); p = c + a.N * (p.x - side * .215) + Z * p.z; n = a.N * n.x - ax * n.y + Z * n.z;
}
`;

const LOCAL = /* glsl */`
  int what = int(limb) / 8; limb -= float(what * 8); int wear = int(iLook.y), tint = int(iLook.x), part = int(limb);
  int hair = wear & 7, hat = (wear >> 3) & 7, bag = (wear >> 6) & 7, held = (wear >> 9) & 15, cloth = (wear >> 17) & 3;
  float ph = inst.y * 6.2831853, amp = max(inst.z, 0.), tap = max(-inst.z, 0.), sit = iBody.y, fat = iLook.z;
  vRest = p; vWho = ivec2(what * 8 + part, (wear >> 19) & 7);

  // ---- colour: a square of the swatch sheet
  int row = int(slot), accent = (tint >> 18) & 31, skin = tint & 7;
  int col_ = row == 1 ? skin : row == 2 ? (tint >> 7) & 15 : row == 3 ? (tint >> 11) & 15 : row == 4 ? (tint >> 3) & 15 : row == 5 ? (tint >> 15) & 7 : int(fract(inst.x * 7.31 + slot * .371) * 16.);
  if (what == CLOTH && cloth == 1) { row = 3; col_ = (tint >> 11) & 15; } if (what == CLOTH && cloth == 3) { row = 10; col_ = 0; }
  if (row == 13) col_ = int[5](0, 2, 3, 4, 5)[int(fract(inst.x * 9.7) * 5.)];                    // no yellow umbrellas: yellow is taken
  if ((row == 15 && what != FLAG) || (what == BAG && bag == 5)) { row = accent < 16 ? 2 : 3; col_ = accent & 15; }
  float cut = -9.; int cuff = (wear >> 13) & 3, sleeve = (wear >> 15) & 3;
  if (what == BODY && row == 3) cut = cuff == 1 ? .24 : cuff == 2 ? .52 : cuff == 3 ? 1.2 : -9.;
  if (what == BODY && row == 2 && part > 2) cut = sleeve == 1 ? 1.02 : sleeve == 2 ? 1.17 : sleeve == 3 ? 1.5 : -9.;
  vTint = vec4(row, col_, skin, cut);

  // ---- which pieces are worn
  bool on = float(gl_InstanceID) >= uFirst;
  if (what == HAIR) on = on && wear < 8388608; else if (what == LOCKS) on = on && hair > 0; else if (what == CROWN || what == BRIM) on = on && hat > 0;
  else if (what == CLOTH) on = on && cloth > 0; else if (what == BAG) on = on && bag > 0; else if (what == SCARF) on = on && ((wear >> 22) & 1) > 0; else if (what == MOUTH) on = on && inst.w > .02;
  else if (what > MOUTH) on = on && held == what - MOUTH;

  if (!on) { p = vec3(0.); }
  else {
    float up = 1.; bool head = part == 5;                // up: how much this point follows the shoulders
    vec2 dir = length(p.xz) > 1e-5 ? normalize(p.xz) : vec2(1., 0.);
    if (what == BODY) {
      if (part == 1 || part == 2) {                      // legs: the walk of people.js, plus sitting down and tapping a foot
        up = 0.; float sg = part == 1 ? 1. : -1., sw = sin(ph) * sg, kn = max(0., cos(ph) * sg) * .95 * amp + .05 + 1.5 * sit;
        if (row == 3) { p.x = sg * .092 + (p.x - sg * .092) * (p.y < cut ? .72 : 1. + (fat - 1.) * .5 * smoothstep(.3, .9, p.y)); if (p.y < cut) p.z *= .74; }
        else if (part == 2) p.y += tap * (.5 + .5 * cos(ph * 2.)) * max(p.z + .02, 0.) * .55;
        if (p.y < .48) { float k = smoothstep(.50, .42, p.y); vec2 q = rot2(kn * k) * vec2(p.y - .46, p.z); p.y = q.x + .46; p.z = q.y; n.yz = rot2(kn * k) * n.yz; }
        float an = -sw * .62 * amp - 1.5 * sit; vec2 q = rot2(an) * vec2(p.y - .86, p.z); p.y = q.x + .86; p.z = q.y; n.yz = rot2(an) * n.yz;
      } else if (part == 3 || part == 4) { float sd = part == 3 ? 1. : -1.; bendArm(armOf(part == 3 ? iArmL : iArmR, sd), sd, p, n); p.x += sd * (fat - 1.) * .12; }
      else if (!head) {                                  // chest and belly
        up = smoothstep(.84, 1.06, p.y); float belly = exp(-pow((p.y - 1.03) / .16, 2.)); p.x *= mix(1., fat, .55 + .45 * belly); p.z *= mix(1., fat, .5 + .5 * belly); p.z += max(fat - 1., 0.) * .22 * belly;
        if (cloth == 2) p.xz *= 1.07;
      }
    }
    else if (what == HAIR) { if (hat > 0) p = vec3(0., ${HY}, 0.) + (p - vec3(0., ${HY}, 0.)) * vec3(.95, .82, .97); }
    else if (what == LOCKS) {
      vec3 u = p, r = LOCKS_R[hair], c = LOCKS_AT[hair]; if (hair == 7 && u.x < 0.) c.x = -c.x; if (hat > 0 && hair < 3) { c.y -= .055; r.xz *= .95; } if (hair == 5) r *= 1. + .07 * sin(u.x * 8. + 1.) * sin(u.y * 9.) * sin(u.z * 8.);
      p = vec3(0., ${HY}, 0.) + c + r * u; n = normalize(u / r); if (hair == 4 || hair == 2) { float w = max(0., -u.y) * (hair == 4 ? 1. : .35); p.z += sin(ph) * w * .06 * amp; p.x += (cos(ph) * .05 * amp - uWind * .05) * w; }
    }
    else if (what == CROWN) {
      vec4 h = HATS[hat]; float a = p.y * 1.5707963, r = mix(p.y > .9 ? 0. : 1. - .1 * p.y, cos(a), h.z), y = mix(min(1., p.y * 1.25), sin(a), h.z); if (hat == 7) r *= 1. + .28 * p.y * (1. + .12 * sin(atan(dir.y, dir.x) * 5.));
      p = vec3(dir.x * r * h.x, ${HY + .05} + y * h.y, dir.y * r * h.x * 1.05 - .008); n = normalize(vec3(dir.x * cos(a), sin(a) * .8, dir.y * cos(a))); if (hat == 5) { p.x += .05 * y + .02; p.y -= .055 * smoothstep(-.1, .2, p.x) - .035; }
    }
    else if (what == BRIM) {
      vec4 h = HATS[hat]; float o = length(p.xz) > .5 ? 1. : 0., lip = p.y, w = h.w * (hat == 2 ? pow(max(0., dir.y), .7) : 1.), drop = hat == 1 ? -.055 : hat == 3 ? -.035 * (dir.y * dir.y * 2. - 1.) : hat == 4 ? -.05 + .015 * sin(atan(dir.y, dir.x) * 3.) : hat == 2 ? -.02 : .012;
      float r = h.x * .96 + (w + (hat == 1 ? .004 : 0.)) * o; p = vec3(dir.x * r, ${HY + .052} + drop * o + lip * .022 + (hat == 1 ? .03 : 0.), dir.y * r * 1.05 - .008); n = normalize(vec3(dir.x * o * .5, .9 + lip * .6, dir.y * o * .5));
    }
    else if (what == CLOTH) {                            // the longer, the wider; the knees push it, the wind and the last step swing it
      float t = p.y, w = 1. - t, hem = iLook.w, top = cloth == 2 ? .176 : .15, R = (cloth == 2 ? .20 : .19) + (1. - hem) * .15, r = mix(R, top, pow(t, .8)) * mix(fat, 1. + (fat - 1.) * .6, w); up = t * .8;
      p = vec3(dir.x * r, mix(hem, 1.0, t), dir.y * r * .84); n = normalize(vec3(dir.x, (R - top) / (1. - hem) * .9, dir.y));
      p.z += dir.y * w * (1. - hem) * .44 * abs(sin(ph)) * amp + sin(ph) * w * .03 * amp + sit * w * .22; p.x += (cos(ph) * .035 * amp - uWind * .07) * w; p.y += sit * w * .32;
    }
    else if (what == BAG) {
      p = p * BAG_R[bag] + BAG_AT[bag]; n = normalize(n / max(BAG_R[bag], vec3(.05))); if (bag == 3) p += armOf(iArmL, 1.).H; if (bag == 6) up = 0.; if (bag == 2) p.x += (fat - 1.) * .14; if (bag == 1 || bag == 5) { p.z -= (fat - 1.) * .08; p.y += abs(cos(ph)) * .012 * amp; }
    }
    else if (what == MOUTH) { vec3 c = vec3(0., ${HY - .085}, .124); p = c + (p - c) * inst.w; }
    else if (what == SHOPPING) { float sd = part == 3 ? 1. : -1.; vec3 H = armOf(part == 3 ? iArmL : iArmR, sd).H; p = tipX(p, sin(ph) * .16 * amp * sd) + H + vec3(sd * (fat - 1.) * .12, 0., 0.); }
    else if (what == PAPER || what == BOXES) { vec3 H = (armOf(iArmL, 1.).H + armOf(iArmR, -1.).H) * .5; if (what == BOXES) p.x += sin(ph) * .05 * amp * p.y * p.y; p = (what == PAPER ? tipX(p, iBody.w) : p) + H; }
    else if (what > MOUTH) {                             // in the right hand
      vec3 H = armOf(iArmR, -1.).H; float tilt = iBody.w; vWho.x = what * 8 + part;
      if (what == UMBRELLA) {
        float o = iBody.z, al = o < 1. ? mix(.09, 1.06, o) : 1.06 + 1.12 * (o - 1.);     // angle between rib and shaft: shut, open, inside out
        if (part == 1 || part == 2) {
          float t = part == 2 ? length(p.xz) : p.y, len = .64 * t, flip = o > 1. ? mix(1., -.6, o - 1.) : o, puff = sin(3.14159 * min(t, 1.) * .92) * .075 * flip, sag = flex * t * o;
          float r = len * sin(al) + puff * cos(al), y = -len * cos(al) + puff * sin(al); r *= 1. - .075 * sag; y += .05 * sag * t;
          vec2 c = part == 1 ? vec2(n.x, n.z) : dir; float lift = al - 1.5707963 + (.42 - .62 * t) * flip; p = vec3(dir.x * r, .92 + y, dir.y * r); n = normalize(vec3(c.x * sin(-lift), cos(lift), c.y * sin(-lift)));
          if (part == 2) { p.y = .92 - .64 * cos(al); n = vec3(0., 1., 0.); }
        }
      } else if (what == FLAG) {
        if (part == 1) { float x = p.x; p = vec3(x * .40, .36 + p.y * .25 * (1. - x * .25) + sin(x * 7. - uTime * 9. + inst.x * 40.) * .03 * x, sin(x * 6. - uTime * 11. + inst.x * 40.) * .055 * x); n = normalize(vec3(.6 * cos(x * 6. - uTime * 11. + inst.x * 40.), .2, 1.)); }
        p.xy = rot2(tilt) * p.xy; tilt = .12;
      } else if (what == BALLOON) {
        vec3 top = vec3(sin(uTime * .9 + inst.x * 30.) * .07 - uWind * .5, 1.18, .02 + sin(uTime * .7 + inst.x * 50.) * .05); if (part == 1) p += top; else { float t = p.y; p = vec3(p.x, 0., p.z) + vec3(top.x * t * t, (top.y - .3) * t, top.z * t); } tilt = 0.;
      }
      p = tipX(p, tilt) + H; n = tipX(n, tilt); p.x -= (fat - 1.) * .12;
    }
    // ---- head on neck, shoulders on hips, everyone on their feet
    if (head) { vec3 c = vec3(0., 1.47, 0.); float nod = iHead.y + tap * .05 * cos(ph * 2.); p = c + turnY(tipX((p - c) * iHead.w, nod), iHead.x); n = turnY(tipX(n, nod), iHead.x); }
    if (up > 0.) { vec3 c = vec3(0., .93, 0.); p = c + turnY(tipX(p - c, iBody.x * up), iHead.z * up); n = turnY(tipX(n, iBody.x * up), iHead.z * up); }
    p.y += (abs(cos(ph)) - .5) * .06 * amp - .41 * sit;
    float roll = cos(ph) * .052 * amp; p.xy = rot2(roll) * p.xy; n.xy = rot2(roll) * n.xy;       // the weight goes over the foot that is down: this is what makes a street sway
  }
`;

// ---- paint -------------------------------------------------------------------------------------------------------------
const FDECL = /* glsl */`
${Object.entries(PIECE).map(([k, v]) => `const int ${k} = ${v};`).join(' ')}
flat in vec4 vTint; flat in ivec2 vWho; in vec3 vRest;
vec3 sheet(float row, float col){ return texelFetch(uSwatch, ivec2(int(col), int(row)), 0).rgb; }
`;
const CLOTHES = /* glsl */`
  vec3 r = vRest; int what = vWho.x / 8, part = vWho.x - what * 8, print = vWho.y; float row = vTint.x, px = fwidth(r.y) + fwidth(r.x);
  if (r.y < vTint.w) { row = 1.; s.col = sheet(1., vTint.z); s.id += 3.; } else if (row > .5) s.col = sheet(row, vTint.y) * vCol;
  if (print == 7 && (row == 2. || what == CROWN || what == BRIM)) { s.col = vec3(1., .785, .085); s.emis = 1.3; }                       // the customer's coat
  bool chest = what == BODY && part == 0 && row > 1.5, front = r.z > 0.; float cloth = what == CLOTH ? 1. : 0.;
  if (px < .035 && (chest || what == CLOTH || (what == BODY && part > 2 && part < 5 && row > 1.5))) {      // prints are for close by
    vec3 light = vec3(1., .96, .88), dark = sheet(3., 9.);
    if (print == 1 && what != CLOTH) { if (fract(r.y * 13.) < .40) { s.col = dot(s.col, vec3(.33)) > .62 ? sheet(2., 8.) : light; s.id += 2.; } }
    else if (print == 2 || print == 5) {
      if (front && what != BODY) { s.id += step(0., r.x); }
      if (chest && front) { float v = print == 5 ? (r.y - 1.10) * .36 : (r.y - 1.27) * .5; if (abs(r.x) < v) { s.col = light; s.id += 4.; if (print == 5 && abs(r.x) < .016 + (1.42 - r.y) * .05) { s.col = sheet(vTint.y < 8. ? 2. : 3., 10.); s.id += 2.; } } else s.id += step(0., r.x); }
      if (print == 2 && front && part != 3 && part != 4) { vec2 b = vec2(abs(r.x) - .05, (fract(r.y * 6.5) - .5) / 6.5); if (dot(b, b) < .00021) { s.col = light; s.id += 6.; } }
    }
    else if (print == 3) { vec2 q = vec2(atan(r.x, r.z) * (what == CLOTH ? 2.6 : 2.2), r.y * (what == CLOTH ? 9. : 13.)); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; if (dot(f, f) < .05) { s.col = mix(s.col, light, .85); s.id += 2.; } }
    else if (print == 4 && chest && front && abs(r.x) < .11 && r.y < 1.30) { s.col = light; s.id += 4.; }
    else if (print == 6) { float a = atan(r.x, r.z) * 3.2; vec2 f = abs(fract(vec2(a, r.y * 9.)) - .5); if (f.x > .40 || f.y > .40) s.col = mix(s.col, light, .42); if (f.x > .40 && f.y > .40) s.col = mix(s.col, light, .5); }
  }
  if (what == PAPER) { vec2 u = vUv; if (px < .02) { float ln = step(.45, fract(u.y * 13.)) * step(.08, u.x) * step(u.x, .92) * step(u.y, .70); if (u.y > .76 && u.y < .90 && abs(u.x - .5) < .4) ln = 1.; if (abs(u.x - .33) < .22 && abs(u.y - .5) < .15) ln = .8; s.col = mix(s.col, vec3(.42, .38, .46), ln * .55); } }
  if (what == BOXES && px < .03) { if (abs(vUv.x - .5) < .07) s.col = mix(s.col, vec3(1., .95, .84), .6); }
`;
const DOME = /* glsl */`
  int part = vWho.x & 7; float t = vUv.y, panel = floor(vUv.x * 8.), style = floor(fract(vInst.x * 17.7) * 5.);
  if (part == 1) {
    vec3 cream = vec3(1., .96, .86); s.col = sheet(vTint.x, vTint.y); if (style == 1. && mod(panel, 2.) > .5) s.col = cream; if (style == 2. && t > .8) { s.col = mix(s.col, cream, .85); s.id += 9.; } if (style == 3. && t < .3) { s.col = mix(s.col, cream, .85); s.id += 9.; }
    s.id += panel * step(dist, 40.); s.shade *= .5; s.emis = 1.2 + .25 * uNight;                             // wet cloth with a sky above it: a little light comes through
    if (!gl_FrontFacing) { s.col *= .70; s.emis = 0.; }
  }
`;
const BUNTING = /* glsl */`
  int part = vWho.x & 7, what = vWho.x / 8; if (what == FLAG && part == 1) { float k = floor(fract(vInst.x * 23.3) * 4.); vec2 u = vUv; vec3 a = sheet(15., floor(fract(vInst.x * 7.7) * 7.)), b = vec3(1., .97, .88);
    s.col = a; if (k == 0. && u.x > .45) s.col = b; if (k == 1. && abs(u.y - .5) < .17) s.col = b; if (k == 2. && length((u - vec2(.42, .5)) * vec2(1.5, 1.)) < .27) s.col = b; }
  if (what == BALLOON && part == 1) { if (dot(normalize(vNrm), normalize(V + vec3(-.5, .7, 0.))) > .965) s.col = vec3(1., .9, .86); s.emis = 1.12; }
`;

const four = (at, i, x, y, z, w) => { at[i] = x; at[i + 1] = y; at[i + 2] = z; at[i + 3] = w; };
const cloth = (surface, o = {}) => ink({ name: 'cast-' + surface.length, vdecl: GLOBALS, local: LOCAL, fdecl: FDECL, surface, ...o, uniforms: { uFirst: { value: 0 } } });

// ---- the company --------------------------------------------------------------------------------------------------------
/** Draws everyone. Nobody stands still, so the whole list is written afresh every frame: begin(), put() each person
 *  (nearest group first), then show(). The first `near` people are drawn in full, the rest simply. */
export class Company {
  constructor(max) {
    this.max = max; this.n = 0; this.group = new THREE.Group(); const attr = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); this.attrs.push(a); if (name) this.named[name] = a; return a; };
    this.attrs = []; this.named = {}; this.mat = attr(null, 16); this.dat = attr('iDat', 4); this.look = attr('iLook', 4); this.armL = attr('iArmL', 4); this.armR = attr('iArmR', 4); this.head = attr('iHead', 4); this.body = attr('iBody', 4);
    const full = cloth(CLOTHES), plain = cloth(CLOTHES), mesh = (geo, material, order = 0) => {
      for (const n in this.named) geo.setAttribute(n, this.named[n]); const m = new THREE.InstancedMesh(geo, material, 1); m.instanceMatrix = this.mat; m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = order; this.group.add(m); return m;
    };
    this.first = plain.uniforms.uFirst; this.near = mesh(bodyGeometry(2), full); this.far = mesh(bodyGeometry(1), plain); this.shade = mesh(bodyGeometry(0), shadowOf(full), 5);
    this.domes = mesh(umbrellaGeometry(), cloth(DOME, { side: THREE.DoubleSide })); this.flags = mesh(flagGeometry(), cloth(BUNTING, { side: THREE.DoubleSide })); this.balloons = mesh(balloonGeometry(), cloth(BUNTING));
  }
  begin() { this.n = 0; this.nNear = 0; this.has = 0; }
  /** p: { x, y, ry, size, wide, seed, phase, stride, gasp, paint, wear, girth, hem, L[4], R[4], turn, nod, twist, head, lean, sit, open, tilt }, z: where it stands on the stage */
  put(p, z) {
    const i = this.n; if (i >= this.max) return; this.n++; const M = this.mat.array, a = i * 16, b = i * 4, c = Math.cos(p.ry), s = Math.sin(p.ry), k = p.size, w = k * p.wide;
    M[a] = c * w; M[a + 1] = 0; M[a + 2] = -s * w; M[a + 3] = 0; M[a + 4] = 0; M[a + 5] = k; M[a + 6] = 0; M[a + 7] = 0; M[a + 8] = s * w; M[a + 9] = 0; M[a + 10] = c * w; M[a + 11] = 0; M[a + 12] = p.x; M[a + 13] = p.y; M[a + 14] = z; M[a + 15] = 1;
    four(this.dat.array, b, p.seed, p.phase, p.stride, p.gasp); four(this.look.array, b, p.paint, p.wear, p.girth, p.hem);
    four(this.armL.array, b, p.L[0], p.L[1], p.L[2], p.L[3]); four(this.armR.array, b, p.R[0], p.R[1], p.R[2], p.R[3]);
    four(this.head.array, b, p.turn, p.nod, p.twist, p.head); four(this.body.array, b, p.lean, p.sit, p.open, p.tilt);
    const held = p.wear >> 9 & 15; this.has |= 1 << held;
  }
  /** Everyone put so far is close enough to be drawn in full. */
  closeUp() { this.nNear = this.n; }
  /** Everyone put so far casts a shadow. */
  inSun() { this.nSun = this.n; }
  show() {
    const n = this.n, on = (m, count) => { m.count = count; m.visible = count > 0; }; this.first.value = this.nNear; for (const a of this.attrs) a.needsUpdate = true;
    on(this.near, this.nNear); on(this.far, n > this.nNear ? n : 0); on(this.shade, this.nSun); const with_ = h => this.has >> h & 1 ? n : 0; on(this.domes, with_(HELD.UMBRELLA)); on(this.flags, with_(HELD.FLAG)); on(this.balloons, with_(HELD.BALLOON));
  }
}
