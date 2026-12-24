// What the barista is made of: one painted geometry, and the ink that bends it with the bones and draws the details
// (stripes, straps, bib, knitting, laces, the face) straight onto it.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { ink, FLAG } from '../gfx/material.js';
import { smooth } from '../core/rng.js';
import { BONE as B, BONES, JOINTS } from './rig.js';

const PAINT = {
  skin: '#e0a47c', cream: '#fff2da', navy: '#2c3b6b', green: '#1f6a55', leaf: '#2f8a6b', marigold: '#f6b230', hair: '#38242d',
  denim: '#5f7ab4', hem: '#a9bbdc', coral: '#f0604a', pale: '#fff4e0', orange: '#f25623', coffee: '#6a3219',
};
// Part numbers. Two solids with the same number have no ink between them. The shader paints by them.
const PART = { head: 1, nose: 2, ear: 3, neck: 4, hair: 5, curl: 6, crown: 7, turnup: 8, pen: 9, cap: 10, shirt: 11, sleeve: 12, cuff: 13, arm: 14, hand: 15, finger: 16 /* ..19 */, thumb: 20,
  legL: 21, legR: 22, hem: 23, ankle: 24, shoe: 25, sole: 26, skirt: 27, bow: 28, knot: 29, tailL: 30, tailR: 31, towel: 32, drop: 33, collar: 34 };
const HEAD_Y = 1.585;                                 // centre of the head
const SKIRT = { top: .985, bend: .12 };               // the apron skirt hangs from here, and bends over this length

/** Kit, plus: line numbers of our own, two bones per vertex, and a few softer solids. */
class BodyKit extends Kit {
  constructor() { super(); this.no = 1; this.joint = () => [0, 0, 0]; }
  part(no) { this.no = no; return this; }
  /** Bones of the next solids: one bone, or two and how far toward the second (0..1, may be a function of x, y, z). */
  bone(a, b = a, w = 0) { this.joint = typeof w === 'function' ? (x, y, z) => [a, b, w(x, y, z)] : () => [a, b, w]; return this; }
  /** Same, but the bones themselves depend on the place: fn(x, y, z) → [a, b, w]. */
  bones(fn) { this.joint = fn; return this; }
  add(verts, tris, o = {}) {
    const from = this.pos.length; this.fid = this.no - 1; super.add(verts, tris, { ...o, one: true });
    for (let i = from; i < this.pos.length; i += 3) {
      const [a, b, w] = this.joint(this.pos[i], this.pos[i + 1], this.pos[i + 2]), d = i / 3 * 4;
      this.dat[d + 1] = b; this.dat[d + 2] = Math.round(w * 255); this.dat[d + 3] = a;
    }
    return this;
  }
  /** Turned solid with a soft profile through the given [radius, y] points, in n rings. */
  turned(points, n, o = {}) { const c = new THREE.CatmullRomCurve3(points.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'); return this.lathe(c.getSpacedPoints(n).map(p => [Math.max(p.x, .0004), p.y]), o); }
  /** Skin over a row of closed rings, listed along the solid, each running anticlockwise seen from its far end. */
  loft(rings, o = {}) {
    const R = rings.length, N = rings[0].length, V = [], T = [], a = new THREE.Vector3(), b = new THREE.Vector3(), at = (i, j) => rings[Math.max(0, Math.min(R - 1, i))][(j + N) % N];
    for (let i = 0; i < R; i++) for (let j = 0; j <= N; j++) {
      a.set(...at(i, j + 1)).sub(b.set(...at(i, j - 1))); const c = new THREE.Vector3(...at(i + 1, j)).sub(b.set(...at(i - 1, j))); a.cross(c);
      if (a.lengthSq() < 1e-12) a.set(...at(0, 0)).sub(b.set(...at(R - 1, 0))).multiplyScalar(i ? -1 : 1);
      V.push({ p: at(i, j), n: a.normalize().toArray(), uv: [j / N, i / (R - 1)] });
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j, q = p + N + 1; T.push(p, p + 1, q + 1, p, q + 1, q); }
    return this.add(V, T, o);
  }
  /** Flat cloth: rows of points across it. Seen from both sides. */
  cloth(rows, o = {}) {
    const N = rows[0].length, V = [], T = [], at = (i, j) => new THREE.Vector3(...rows[Math.max(0, Math.min(rows.length - 1, i))][Math.max(0, Math.min(N - 1, j))]);
    rows.forEach((row, i) => row.forEach((p, j) => V.push({ p, n: at(i, j + 1).sub(at(i, j - 1)).cross(at(i - 1, j).sub(at(i + 1, j))).normalize().toArray(), uv: [j / (N - 1), i / (rows.length - 1)] })));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, c = a + N; T.push(a, c, c + 1, a, c + 1, a + 1); }
    return this.add(V, T, o);
  }
}
/** A rounded rectangle as a ring of n points in the xy plane at z. */
const pebble = (w, y0, y1, z, n = 10, square = .72) => Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * i / n, c = Math.cos(t), s = Math.sin(t); return [w * Math.sign(c) * Math.abs(c) ** square, (y0 + y1) / 2 + (y1 - y0) / 2 * Math.sign(s) * Math.abs(s) ** square, z]; });

const waist = (x, y) => smooth(.93, 1.20, y);         // how far a point of the trunk has gone from hips to chest

export function buildBody() {
  const k = new BodyKit(), P = PAINT;
  for (const sd of [1, -1]) leg(k, P, sd);
  trunk(k, P); apron(k, P);
  for (const sd of [1, -1]) arm(k, P, sd);
  head(k, P);
  k.part(PART.drop).bone(B.drop).paint(P.coffee).ball([.013, .02, .013], { seg: 7, rings: 5 });
  return k;
}

function leg(k, P, sd) {
  const L = sd > 0 ? 'L' : 'R', T = B['thigh' + L], S = B['shin' + L], F = B['foot' + L], E = B['toe' + L], x = JOINTS['thigh' + L][0];
  // rolled trousers: roomy, the knee has rings to spare
  k.part(PART['leg' + L]).bones((_, y) => y > .66 ? [B.hips, T, 1 - smooth(.80, .95, y)] : [T, S, 1 - smooth(.385, .535, y)]);
  k.paint(P.denim).turned([[.0004, .215], [.060, .215], [.066, .27], [.071, .38], [.074, .47], [.084, .60], [.098, .76], [.100, .85], [.085, .93], [.0004, .965]], 22, { at: [x, 0, 0], seg: 10 });
  k.part(PART.hem).bone(S).paint(P.hem).lathe([[.056, .200], [.074, .200], [.078, .212], [.077, .250], [.066, .262]], { at: [x, 0, 0], seg: 10 });
  k.part(PART.ankle).bone(S, F, (_, y) => 1 - smooth(.05, .13, y)).paint(P.skin).turned([[.036, .055], [.035, .10], [.041, .17], [.046, .23]], 4, { at: [x, 0, .002], seg: 8 });
  // trainers, a size too large
  const rows = (list, y0) => list.map(([z, w, top, low = y0]) => pebble(w, low, top, z).map(([a, b, c]) => [a + x, b, c]));
  k.bone(F, E, (_x, _y, z) => smooth(.060, .118, z)).part(PART.shoe).paint(P.coral).loft(rows([[-.100, .004, .066, .05], [-.094, .030, .092], [-.068, .046, .118], [-.025, .050, .124], [.020, .049, .116], [.065, .052, .094], [.115, .055, .073], [.155, .050, .062], [.184, .032, .052], [.194, .004, .042, .034]], .026));
  k.part(PART.sole).paint(P.pale).loft(rows([[-.112, .004, .030, .020], [-.104, .034, .042, .006], [-.07, .050, .043, 0], [0, .052, .040, 0], [.10, .060, .040, 0], [.160, .055, .043, .004], [.196, .036, .046, .014], [.208, .005, .040, .028]], 0));
}

function trunk(k, P) {
  k.part(PART.shirt).bone(B.hips, B.chest, waist).paint(P.cream);
  k.turned([[.0004, .905], [.120, .91], [.148, .955], [.147, 1.02], [.154, 1.10], [.168, 1.20], [.176, 1.28], [.165, 1.345], [.128, 1.392], [.078, 1.415], [.060, 1.42]], 18, { seg: 18, scale: [1, 1, .74] });
  k.part(PART.collar).bone(B.chest).paint(P.navy).torus(.064, .0125, { at: [0, 1.412, 0], seg: 14, tube: 6, scale: [1, 1, .86] });
  k.part(PART.neck).bone(B.chest, B.head, (_, y) => smooth(1.38, 1.47, y)).paint(P.skin).turned([[.052, 1.375], [.049, 1.43], [.052, 1.50]], 4, { seg: 9 });
}

function apron(k, P) {
  // skirt: wraps round and leaves a slit at the back. The shader bends it over the thighs.
  const cols = 21, open = .52, rows = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, y = SKIRT.top + .012 - t * .425, r = .158 + .052 * t ** .8; rows.push(Array.from({ length: cols }, (_, j) => { const a = -Math.PI / 2 + open * (1 + .35 * t) / 2 + (2 * Math.PI - open * (1 + .35 * t)) * j / (cols - 1); return [Math.cos(a) * r, y, Math.sin(a) * r * .80]; })); }
  k.part(PART.skirt).bone(B.hips, B.chest, waist).paint(P.green).cloth(rows.map(r => r.reverse()));
  // the bow: two full loops, a knot, two long tails
  const on = [JOINTS.bow[0], JOINTS.bow[1], JOINTS.bow[2]];
  for (const sd of [1, -1]) k.part(PART.bow).bone(B.bow).paint(P.leaf).turned([[.012, 0], [.034, .035], [.060, .085], [.068, .135], [.052, .178], [.0004, .196]], 8, { at: on, rot: [.10, 0, -sd * (Math.PI / 2 - .30)], seg: 9, scale: [1, 1, .52] });
  k.part(PART.knot).paint(P.leaf).ball([.034, .040, .030], { at: [on[0], on[1], on[2] - .012], seg: 9, rings: 6 });
  for (const L of ['L', 'R']) {
    const a = JOINTS['tailA' + L], sd = L === 'L' ? 1 : -1, len = .40, strip = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9, y = a[1] - t * len, w = .018 + .018 * Math.min(1, t * 2.2), x = a[0] + sd * .028 * t, notch = i === 9 ? .034 : 0; strip.push([[x + w, y, a[2]], [x, y + notch, a[2] - .004], [x - w, y, a[2]]]); }
    k.part(PART['tail' + L]).bones((_, y) => y > a[1] - .20 ? [B['tailA' + L], B['tailB' + L], 1 - smooth(a[1] - .175, a[1] - .095, y)] : [B['tailB' + L], B['tailC' + L], 1 - smooth(a[1] - .31, a[1] - .23, y)]);
    k.paint(P.leaf).cloth(strip);
  }
  // a tea towel, tucked in at the hip
  const [tx, ty, tz] = JOINTS.towelA, fold = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, w = .052 + .012 * Math.min(1, t * 4); fold.push([1, .4, -.3, -1].map((c, j) => { const out = .034 + .03 * t + [0, .010, -.004, 0][j]; return [tx + c * w * .72 + out * .69, ty + .03 - t * .33 + (c > .9 ? .012 * t : 0), tz + c * w * .69 - out * .72]; })); }
  k.part(PART.towel).bone(B.towelA, B.towelB, (_, y) => 1 - smooth(.80, .91, y)).paint(P.pale).cloth(fold);
}

function arm(k, P, sd) {
  const L = sd > 0 ? 'L' : 'R', A = B['arm' + L], F = B['fore' + L], H = B['hand' + L], x = JOINTS['arm' + L][0];
  k.part(PART.sleeve).bone(A).paint(P.cream).turned([[.040, 1.214], [.061, 1.215], [.063, 1.26], [.066, 1.31], [.059, 1.365], [.036, 1.396], [.0004, 1.402]], 8, { at: [x, 0, 0], seg: 10 });
  k.part(PART.cuff).lathe([[.046, 1.194], [.066, 1.196], [.070, 1.210], [.069, 1.230], [.058, 1.238]], { at: [x, 0, 0], seg: 10 });
  k.part(PART.arm).bones((_, y) => y > .93 ? [A, F, 1 - smooth(.985, 1.115, y)] : [F, H, 1 - smooth(.765, .815, y)]).paint(P.skin);
  k.turned([[.0004, .748], [.024, .756], [.029, .79], [.035, .86], [.043, .96], [.042, 1.05], [.044, 1.13], [.047, 1.23]], 15, { at: [x, 0, 0], seg: 8 });
  // hands: palms face the body, thumbs forward. The left one opens and closes; the right one never lets go of its handle.
  const at = JOINTS['hand' + L], inn = -sd;           // toward the palm side
  k.part(PART.hand).bone(H).paint(P.skin).rbox([.040, .088, .084], .019, { at: [x + inn * .002, at[1] - .044, .002] });
  for (let i = 0; i < 4; i++) {
    const z = .031 - i * .0205, long = [.92, 1, .96, .8][i]; k.part(PART.finger + i);
    if (sd > 0) {
      const y0 = JOINTS.fingerL[1], y1 = JOINTS.tipL[1];
      k.bone(H, B.fingerL, (_, y) => 1 - smooth(y0 - .012, y0 + .012, y)).pill([.0118, .0128], .036, { at: [x, (y0 + y1) / 2, z], seg: 6, rings: 2 });
      k.bone(B.fingerL, B.tipL, (_, y) => 1 - smooth(y1 - .010, y1 + .010, y)).pill([.0105, .0120], .032 * long, { at: [x, y1 - .016 * long, z], seg: 6, rings: 2 });
    } else {
      const c = [x + GRIP.x, at[1] + GRIP.y], R = .0315, arc = [2.9, 3.9, 4.9, 5.9, 6.9].map(t => [c[0] + Math.cos(t) * R, c[1] + Math.sin(t) * R, z]);
      k.bone(H).tube(arc, .0125, { seg: 8, sides: 6 }).ball(.0125, { at: arc[4], seg: 6, rings: 4 });
    }
  }
  k.part(PART.thumb).bone(H);
  if (sd > 0) k.tube([[x + inn * .010, at[1] - .018, .032], [x + inn * .022, at[1] - .046, .058], [x + inn * .026, at[1] - .078, .066]], t => .0145 - .002 * t, { seg: 5, sides: 6 }).ball(.0126, { at: [x + inn * .026, at[1] - .078, .066], seg: 6, rings: 4 });
  else k.tube([[x + inn * .004, at[1] - .022, .034], [x + inn * .020, at[1] - .044, .054], [x + inn * .050, at[1] - .066, .050]], t => .0145 - .002 * t, { seg: 5, sides: 6 }).ball(.0126, { at: [x + inn * .050, at[1] - .066, .050], seg: 6, rings: 4 });
}
/** Middle of the right fist, from the wrist, at rest: the bar of the mug's handle runs through it, front to back. */
export const GRIP = { x: .034, y: -.078 };

function head(k, P) {
  const y = HEAD_Y, c = [0, y, 0];
  k.part(PART.head).bone(B.head).paint(P.skin).turned([[.0004, -.176], [.050, -.170], [.100, -.146], [.143, -.098], [.166, -.040], [.170, .020], [.163, .080], [.132, .130], [.080, .163], [.0004, .176]], 12, { at: c, seg: 18, scale: [1, 1, .96] });
  k.part(PART.nose).ball([.029, .027, .027], { at: [0, y - .022, .171], seg: 9, rings: 6 });
  k.part(PART.ear).mirror(() => k.ball([.020, .040, .030], { at: [.170, y - .018, -.012], rot: [0, -.35, .10], seg: 8, rings: 6 }));
  // a puff of curls, wider than the head, that keeps bouncing after the head has stopped
  k.bone(B.head, B.hair, (_, yy) => 1 - smooth(1.52, 1.66, yy)).paint(P.hair).part(PART.hair);
  for (const [a, b, d, r] of [[0, -.060, -.112, .098], [.090, -.052, -.090, .086], [-.090, -.052, -.090, .086], [.150, -.020, -.050, .062], [-.150, -.020, -.050, .062], [.046, -.120, -.092, .070], [-.052, -.114, -.090, .074], [.112, -.092, -.062, .058], [-.112, -.090, -.062, .058]]) k.ball(r, { at: [a, y + b, d], seg: 9, rings: 6 });
  k.mirror(sd => k.ball([.026, .038, .030], { at: [.156, y + .036, .060], seg: 7, rings: 5 }));
  // the beanie: crown, turn-up, and the pen that lives there
  k.group({ at: [0, y + .062, -.004], rot: [-.16, 0, 0] }, () => {
    k.part(PART.crown).bone(B.head, B.hat, (_, yy) => smooth(1.70, 1.80, yy)).paint(P.marigold).turned([[.150, -.02], [.176, .0], [.184, .045], [.176, .090], [.146, .130], [.096, .158], [.040, .171], [.0004, .173]], 10, { seg: 18, scale: [1, 1, .98] });
    k.part(PART.turnup).bone(B.head).lathe([[.170, -.030], [.189, -.028], [.196, -.012], [.196, .022], [.190, .040], [.174, .044]], { seg: 20, scale: [1, 1, .98] });
  });
  k.group({ at: [.182, y + .050, -.058], rot: [.62, -.42, 0] }, () => {
    k.part(PART.pen).bone(B.head).paint(P.navy).cyl(.0135, .0135, .13, { at: [0, 0, .045], rot: [Math.PI / 2, 0, 0], seg: 8 });
    k.part(PART.cap).paint(P.orange).cyl(.0165, .0165, .072, { at: [0, 0, -.050], rot: [Math.PI / 2, 0, 0], seg: 8 }).box([.007, .008, .058], { at: [.018, .004, -.044] });
  });
}

// ---- ink ----------------------------------------------------------------------------------------------------
const VDECL = /* glsl */`
uniform vec4 uQ[${BONES}], uP[${BONES}]; uniform vec3 uJ[${BONES}];   // every bone: its turn, where its joint is (and size), where it was at rest
uniform vec4 uFlap;                                                   // how far the thighs push the apron: front right, front left, back right, back left
uniform vec3 uFlow;                                                   // cloth in the wind: ripple, sideways, clock
out vec3 vRest;
vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;
const LOCAL = /* glsl */`
  int a = int(limb), b = int(slot); slot = 0.; vRest = p;
  if (int(fid) == ${PART.skirt}) {                                    // the apron: a sheet that bends from the waist down over whichever thigh is up
    float h = max(0., ${SKIRT.top.toFixed(3)} - p.y), H = ${SKIRT.bend.toFixed(3)}, left = smoothstep(-.09, .09, p.x), front = smoothstep(-.10, .06, p.z);
    float ang = mix(mix(uFlap.z, uFlap.w, left), mix(uFlap.x, uFlap.y, left), front) + uFlow.x * h * sin(p.x * 17. + p.z * 11. - uFlow.z * 9. + h * 6.) * (1.3 - front);
    float e = abs(ang) < .001 ? .001 : ang, k = min(h, H) / H, R = H / e; vec2 q = vec2(R * (1. - cos(e * k)), R * sin(e * k)) + max(0., h - H) * vec2(sin(e), cos(e));
    p.z += q.x; p.y += h - q.y; p.x += uFlow.y * h * h * 1.6; float t = -e * k; n.yz = mat2(cos(t), sin(t), -sin(t), cos(t)) * n.yz;
  }
  vec4 qa = uQ[a], qb = uQ[b]; if (dot(qa, qb) < 0.) qb = -qb; vec4 q = normalize(mix(qa, qb, flex));
  p = mix(uP[a].xyz + turn(qa, uJ[b] - uJ[a]), uP[b].xyz, flex) + turn(q, p - uJ[b]) * mix(uP[a].w, uP[b].w, flex);
  n = turn(q, n);
`;
const FDECL = /* glsl */`
in vec3 vRest;
uniform float uPx;                                                    // metres one drawing pixel covers at one metre away
uniform vec4 uEyes, uBrow, uMouth;                                    // look x, look y, lids left, lids right; height left, right, tilt left, right; smile, open, width, skew
const vec3 NAVY = vec3(.172, .231, .420), GREEN = vec3(.122, .416, .333), CREAM = vec3(1., .949, .855), DARK = vec3(.145, .095, .165);
float ell(vec2 p, vec2 r){ return (length(p / r) - 1.) * min(r.x, r.y); }
float cover(float d, float px){ return smoothstep(px * .6, -px * .6, d); }

void face(inout Surf s, vec3 r, float px){
  vec2 f = vec2(r.x, r.y - ${HEAD_Y.toFixed(3)}); if (r.z < .03) return; float sd = f.x < 0. ? -1. : 1., ax = abs(f.x);
  s.col = mix(s.col, vec3(.93, .42, .33), .42 * smoothstep(.040, .012, length((vec2(ax, f.y) - vec2(.104, -.052)) * vec2(1., 1.25))));   // warm cheeks
  float lid = sd > 0. ? uEyes.z : uEyes.w; vec2 e = f - vec2(sd * .062, .006) - uEyes.xy * vec2(.018, .014);
  float open = max(lid, .10); vec2 er = vec2(.0175, .0265 * open); if (lid < .25) e.y += e.x * e.x * 14. - .002;
  s.col = mix(s.col, DARK, cover(ell(e, er), px));
  if (lid > .5) s.col = mix(s.col, vec3(1.), .92 * cover(length(e - vec2(.0055, .0095)) - .0052, px));
  vec2 bw = f - vec2(sd * .066, .050 + (sd > 0. ? uBrow.x : uBrow.y) * .02); float u = bw.x * sd / .029, tilt = sd > 0. ? uBrow.z : uBrow.w;
  float by = abs(bw.y + u * tilt * .013 + u * u * .0055) - .0052 * (1.15 - .35 * u); s.col = mix(s.col, vec3(.22, .13, .16), cover(max(by, (abs(u) - 1.) * .029), px));
  float w = .034 * uMouth.z, m = f.x / w; vec2 mo = vec2(f.x, f.y + .083);
  if (uMouth.y > .05) { float d = ell(mo - vec2(0., uMouth.x * .004), vec2(w * .72, .004 + .024 * uMouth.y)); s.col = mix(s.col, vec3(.42, .12, .15), cover(d - .004, px)); s.col = mix(s.col, vec3(.86, .36, .34), cover(max(d, ell(mo + vec2(0., .020 * uMouth.y), vec2(w * .6, .014 * uMouth.y))), px)); }
  else s.col = mix(s.col, DARK, cover(max(abs(mo.y - (m * m - .45) * uMouth.x * .016 - m * uMouth.w * .007) - .0031, (abs(m) - 1.) * w), px));
}
`;
const SURFACE = /* glsl */`
#ifndef SHADOW
  int part = int(vFid + .5); vec3 r = vRest; float px = dist * uPx; s.id = vFid * 7. + 1.;
  bool near = px < .0042;                                             // close enough for the small print
  if (!gl_FrontFacing) s.col *= .72;
  if (part == ${PART.shirt} || part == ${PART.sleeve}) {
    float d = abs(fract((r.y - 1.012) / .056) - .5) * .056 - .0115, stripe = r.y < 1.352 ? cover(d, px) : 0.;
    s.col = mix(CREAM, NAVY, stripe); if (px < .0052) s.id += step(.5, stripe);
    if (part == ${PART.shirt}) {                                      // apron: straps crossed at the back, bib in front, waistband
      float x = r.z < 0. ? mix(-.118, .104, (1.41 - r.y) / .41) : 0., strap = r.z < 0. ? min(abs(r.x - x), abs(r.x + x)) * .88 - .0235 : max(abs(abs(r.x) - .098 - (r.y - 1.27) * .12) - .017, 1.26 - r.y);
      float bib = r.z > 0. ? max(abs(r.x) - .116, r.y - 1.27) : 1., d = min(min(strap, bib), abs(r.y - 1.006) - .025);
      if (d < 0.) { s.col = r.z < 0. && r.y > 1.031 ? vec3(.184, .541, .420) : GREEN; s.id = vFid * 7. + 4.; }
      if (near && bib < 0. && abs(bib + .010) < .0022) s.col *= .72;
    }
  }
  else if (part == ${PART.head}) face(s, r, px);
  else if (part == ${PART.turnup} || part == ${PART.crown}) {         // knitting
    float a = atan(r.x, r.z + .01) / 6.2831853, n = part == ${PART.turnup} ? 40. : 40., rib = abs(fract(a * n) - .5), fine = smoothstep(.0052, .0022, px);
    s.col *= 1. - (part == ${PART.turnup} ? .24 : .12) * fine * smoothstep(.30, .46, rib);
    if (part == ${PART.turnup}) s.col *= 1.03; else s.col *= .97;
  }
  else if (part >= ${PART.finger} && part <= ${PART.finger + 3}) { if (px > .0034) s.id = ${PART.hand}. * 7. + 1.; }
  else if (part == ${PART.shoe}) {
    if (r.z > .142 || (r.z < -.066 && r.y > .055)) { s.col = CREAM; s.id += 1.; }
    float x = abs(abs(r.x) - .086); if (near && r.z > .02 && r.z < .125 && x < .024 && fract(r.z / .026) < .42) { s.col = CREAM; s.id += 2.; }
    if (abs(r.z + .002 - (r.y - .07) * .5) < .012 && x > .030) { s.col = CREAM; s.id += 3.; }
  }
  else if (part == ${PART.sole}) { if (r.y < .010 && fract(r.z / .042) < .45 && abs(abs(r.x) - .086) < .040) { s.col = vec3(.94, .38, .29); s.id += near ? 1. : 0.; } }
  else if (part == ${PART.skirt}) {
    if (r.z > 0. && near && abs(r.y - .605) < .0022) s.col *= .72;
    if (r.z > 0. && abs(r.x) < .085 && r.y < .90 && r.y > .77) { s.id += 1.; if (near && r.y > .880 && r.y < .8845) s.col *= .72; }
  }
  else if (part == ${PART.towel}) { float d = min(abs(r.y - .745), abs(r.y - .722)) - .0075; if (d < 0.) { s.col = vec3(.94, .38, .29); s.id += near ? 1. : 0.; } }
  else if (part == ${PART.bow}) { float u = abs(r.x); if (u < .085 && abs(r.y - 1.03 - u * .30) < .0035 + u * .03) s.col *= .62; }
#endif
`;

/** The ink the barista is drawn with, and the numbers that move it. */
export function bodyInk(rig) {
  const v4 = (...a) => ({ value: new THREE.Vector4(...a) });
  const uniforms = { uQ: { value: rig.q }, uP: { value: rig.p }, uJ: { value: rig.j }, uFlap: v4(0, 0, 0, 0), uFlow: { value: new THREE.Vector3() }, uPx: { value: .001 }, uEyes: v4(0, 0, 1, 1), uBrow: v4(0, 0, 0, 0), uMouth: v4(.5, 0, 1, 0) };
  return ink({ name: 'barista', flags: FLAG.BOLD, side: THREE.DoubleSide, vdecl: VDECL, local: LOCAL, fdecl: FDECL, surface: SURFACE, uniforms });
}
