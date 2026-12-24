// The mug. It is the health bar, so it is drawn to be read at a glance and very small: a thick glass, dark coffee
// with a bright line of crema on top, and a surface that leans exactly as the simulation says.
//
// The base stands on the group's origin and the handle points to +x, away from the runner's head: the fist closes on
// `grip` and nothing covers the glass. It hangs on barista.mugAnchor. Whatever the body does, the arm keeps the mug upright.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { ink, shadowOf, FLAG } from '../gfx/material.js';
import { clamp, damp, lerp, smooth } from '../core/rng.js';
import { FULL_ML } from '../sim/kinds.js';
import { buildMorph, CUP, RING } from './donut.js';

const PART = { WALL: 1, TOP: 2, SIDE: 3, RIM: 4, INNER: 5, FLOOR: 6, HANDLE: 7 };       // limb codes
const CHASE_SIZE = 1.25;
const FULL_Y = .246;                                             // where the coffee stands in a full mug
const glsl = x => x.toFixed(4);

// ---- shaders ----------------------------------------------------------------------------------------------
// The surface: Bessel shapes as polynomials in r² (exact to a pixel), each 1 at the wall.
const SLOSH = /* glsl */`
uniform vec4 uWave;      // height at the wall, metres: tilt toward +x, toward +z, ring; w: height at which it meets the rim
uniform vec2 uLobe;      // the two-humped mode
uniform float uFill;     // height of the coffee at rest
const float FLOOR = ${glsl(CUP.floor)}, RIM = ${glsl(CUP.rim)};
float slosh(vec2 q){     // q: place in the mug, 1 at the wall
  float a = min(dot(q, q), 1.), b = a * a;
  float tilt = dot(q, uWave.xy) * (1.582 - .670 * a + .088 * b);
  float ring = uWave.z * (-1.741 + 5.557 * a - 4.181 * b + 1.705 * a * b - .391 * b * b + .051 * a * b * b);      // softened: half J0, half paraboloid
  float lobe = dot(vec2(q.x * q.x - q.y * q.y, 2. * q.x * q.y), uLobe) * (2.396 - 1.863 * a + .543 * b - .076 * a * b);
  return tilt + ring + lobe;
}
float innerR(float y){ return mix(${glsl(CUP.r0)}, ${glsl(CUP.r1)}, clamp((y - FLOOR) / (RIM - FLOOR), 0., 1.)); }
`;
const VDECL = /* glsl */`${SLOSH}
flat out float vPart; out vec2 vQ; out float vTop, vRaw;
`;
const LOCAL = /* glsl */`
  vPart = limb; vQ = p.xz; vTop = 0.; vRaw = 1.;
  if (limb > 1.5 && limb < 3.5) {
    vec2 q = p.xz; float raw = uFill + slosh(q), y = clamp(raw, FLOOR, RIM + .10); vRaw = raw - FLOOR; vTop = y;
    if (limb > 2.5) y = mix(FLOOR, y, p.y);
    float r = innerR(y) - .0012 + max(y - RIM, 0.) * .85;        // past the rim it leans out
    p = vec3(q.x * r, y, q.y * r);
    n = limb > 2.5 ? vec3(q.x, 0., q.y) : normalize(vec3((slosh(q) - slosh(q + vec2(.05, 0.))) * 150., 1., (slosh(q) - slosh(q + vec2(0., .05))) * 150.));
  }
`;
const FDECL = /* glsl */`${SLOSH}
flat in float vPart; in vec2 vQ; in float vTop, vRaw;
uniform vec3 uEye;       // the camera, in the mug's own space
uniform vec4 uDrip[3];   // coffee running down the outside: angle, head and tail (metres below the rim), half width
uniform vec4 uArt;       // the heart: drift x, z, turn, how broken
uniform float uStain;    // how high the glass is wet inside
const vec3 GLASS = vec3(.93, .985, .97), PANE = vec3(.79, .905, .915), DEEP = vec3(.66, .83, .86), BREW = vec3(.27, .145, .10), GLOW = vec3(.52, .27, .15), CREMA = vec3(.89, .655, .37), FOAM = vec3(1., .915, .76), MILK = vec3(1., .955, .87);
float aa(float d){ float w = max(fwidth(d), 1e-5); return clamp(.5 - d / w, 0., 1.); }              // 1 inside, 0 outside, one soft pixel between
float bar(vec2 p, vec2 a, vec2 b, float r){ vec2 c = (a + b) * .5, h = (b - a) * .5 - r, d = abs(p - c) - h; return aa(length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r); }
vec3 litN(vec3 V){ float c = dot(V, uKeyDir); return uKeyDir * .22 + normalize(V - uKeyDir * c) * .9755; }      // a normal that is always on the lit side, yet faces you (no rim light)
float heart(vec2 p){ p.x = abs(p.x); if (p.y + p.x > 1.) return length(p - vec2(.25, .75)) - .3536; vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y); }
`;
const SURFACE = /* glsl */`
  vec2 eh = normalize(uEye.xz), rt = vec2(eh.y, -eh.x);          // toward the viewer, and to their right
  float R = mix(${glsl(CUP.R0)}, ${glsl(CUP.R1)}, clamp(vLocal.y / RIM, 0., 1.)), across = dot(vLocal.xz, rt) / R, toward = dot(vLocal.xz, eh);
  float seen = vLocal.y + (sqrt(max(1. - across * across, 0.)) * R - toward) * (uEye.y - .16) / length(uEye.xz);      // where this line of sight passes the front of the glass
  vec3 nat = s.n; s.n = litN(V); s.emis = .42;       // glass and foam let light through: always the lit tone
  int part = int(vPart + .5); float px = fwidth(vLocal.y) + 1e-5; bool wet = false;
  #ifndef SHADOW
  // coffee that went over the side runs down the outside
  if (part == ${PART.WALL} || part == ${PART.RIM}) for (int i = 0; i < 3; i++) { vec4 d = uDrip[i]; if (d.w <= 0.) continue;
    float da = atan(sin(atan(vLocal.z, vLocal.x) - d.x), cos(atan(vLocal.z, vLocal.x) - d.x)) * R, down = RIM - vLocal.y, w = d.w * mix(.62, 1., smoothstep(d.z, d.y, down));
    if (down > d.z - .004 && length(vec2(da, max(down - (d.y - w), 0.))) < w) wet = true; }
  #endif
  if (part == ${PART.WALL} || part == ${PART.RIM}) {
    float edge = 1. - abs(across); bool body = edge < .135 || vLocal.y < FLOOR - .003 || vLocal.y > RIM - .013 || part == ${PART.RIM};
    s.id = 201.; s.col = GLASS;
    #ifndef SHADOW
    if (!body && !wet) discard;
    #endif
    if (vLocal.y < FLOOR - .003) { s.col = mix(DEEP, GLASS, bar(vec2(across * R, vLocal.y), vec2(-.085, .012), vec2(.05, .021), .0045)); }
    else if (part == ${PART.WALL}) { s.n = nat; s.col = mix(PANE, GLASS, step(0., across * dot(rt, uKeyDir.xz))); }
    if (wet) { s.col = mix(BREW, GLOW, .45); s.id = 203.; s.n = litN(V); }
  } else if (part == ${PART.HANDLE}) {
    s.id = 205.; float hi = dot(nat, normalize(vec3(sign(dot(rt, uKeyDir.xz)) * .5, 1., 0.) + V * 1.2)); s.col = mix(DEEP, mix(PANE, vec3(1.), aa(.93 - hi)), aa(.52 - hi));
  } else if (part == ${PART.INNER} || part == ${PART.FLOOR}) {
    s.id = 207.; float film = aa(vLocal.y - uStain - .006 * sin(atan(vLocal.z, vLocal.x) * 5.)); s.col = mix(mix(PANE, GLASS, .35), mix(PANE, CREMA, .55), film * .36);
    if (part == ${PART.FLOOR}) { s.id = 208.; float r = length(vLocal.xz); s.col = mix(DEEP, GLOW, aa(abs(r - .072) - .009) * .8); }
  } else if (part == ${PART.SIDE}) {
    s.id = 209.; float deep = vTop - vLocal.y, full = max(vRaw, .001), up = clamp((vTop - uFill) / max(uWave.w, .01), 0., 1.);
    if (vRaw < .0015) discard;
    float band = min(.0135 + .020 * smoothstep(.35, 1., up), full * .5);
    s.col = mix(BREW, GLOW, max(aa(.80 - abs(across)), aa(vLocal.y - FLOOR - .010) * .7));
    s.col = mix(s.col, mix(CREMA, FOAM, smoothstep(.45, .95, up)), aa(deep - band));
  } else {
    if (vRaw < .0015) discard;                                   // the floor of the glass shows where the coffee has left it
    s.id = px > .0036 ? 207. : 211.; float r = length(vQ), lift = clamp((vTop - uFill) / max(uWave.w, .01), -1., 1.);
    // latte art: a heart that always faces you, dragged about by the wave and pulled apart by it
    vec2 h = vec2(dot(vQ, rt), -dot(vQ, eh) * .74); float cs = cos(uArt.z), sn = sin(uArt.z); h = mat2(cs, sn, -sn, cs) * (h - vec2(dot(uArt.xy, rt), -dot(uArt.xy, eh) * .74));
    h.x += h.y * dot(uArt.xy, rt) * 1.6; h += (vec2(vnoise(h * 3.1 + uArt.xy * 4.), vnoise(h * 3.1 + 40. - uArt.xy * 4.)) - .5) * uArt.w * 1.1;
    float d = heart(h * 1.28 + vec2(0., .56)) / 1.28; d = max(d, (uArt.w * .62 - .30 + (vnoise(h * 5.7 + 9.) - .5) * .5) * .5);
    float milk = aa(d), halo = aa(abs(d - .10) - .028) * (1. - uArt.w);
    s.col = mix(CREMA, mix(CREMA, GLOW, .45), max(aa(.90 - r), halo * .8)); s.col = mix(s.col, FOAM, smoothstep(.45, .95, lift) * .9);
    s.col = mix(s.col, MILK, milk); if (milk > .5 && fwidth(vQ.x) < .012) s.id = 212.;
  }
  #ifndef SHADOW
  // light on the glass: one tall window, one short; painted where the front of the glass is, over whatever is behind it
  if (!wet && part != ${PART.HANDLE} && part != ${PART.RIM}) { float sd = dot(rt, uKeyDir.xz) >= 0. ? 1. : -1., u = across * sd;
    float hl = max(bar(vec2(u * R, seen), vec2(.066, .118), vec2(.088, .262), .009), max(bar(vec2(u * R, seen), vec2(.062, .066), vec2(.084, .100), .009), bar(vec2(u * R, seen), vec2(-.106, .150), vec2(-.097, .250), .004)));
    s.col = mix(s.col, vec3(1.), hl * .86); }
  #endif
`;

// Steam: ribbons that remember where the mug was. uTrail holds its recent path, relative to where it is now.
const STEAM_V = /* glsl */`uniform vec3 uTrail[8]; uniform float uPuff; out vec2 vS;
vec3 path(float t, float k, vec3 o){ float f = t * 6.99; int i = int(f); vec3 lag = mix(uTrail[i], uTrail[i + 1], fract(f));
  float w = sin(t * 7.5 - uTime * (3.1 + k * .5) + k * 2.1) * (.012 + .055 * t); return o + lag + vec3((k - 1.) * .052 + w, t * (.40 + .07 * sin(k * 9.)) * (.25 + .75 * uPuff), .02 * sin(k * 5.)); }`;
const STEAM_W = /* glsl */`
  float t = uv.y, k = limb; vec3 o = (M * vec4(0., ${glsl(FULL_Y + .02)}, 0., 1.)).xyz;
  vec3 a = path(t, k, o), b = path(min(t + .03, 1.), k, o), dir = b - a + vec3(0., 1e-4, 0.), out_ = normalize(cross(dir, cameraPosition - a));
  w.xyz = a + out_ * uv.x * (.006 + .026 * sin(3.1416 * pow(t, .75))) * uPuff; vS = uv;
`;

export class Mug {
  constructor(engine) {
    this.engine = engine; this.group = new THREE.Group(); this.body = new THREE.Group(); this.size = 1; this.group.add(this.body); this.group.name = 'mug';
    /** Where the hand closes, in the mug's own space: the middle of the handle. */
    this.grip = new THREE.Vector3(.236, .155, 0);
    const v4 = () => new THREE.Vector4(), U = this.u = { uWave: { value: v4() }, uLobe: { value: new THREE.Vector2() }, uFill: { value: FULL_Y }, uEye: { value: new THREE.Vector3(0, 1, 3) }, uDrip: { value: [v4(), v4(), v4()] }, uArt: { value: v4() }, uStain: { value: 0 }, uMorph: { value: 0 }, uFace: { value: 1 }, uTwist2: { value: 0 } };
    const glass = this.glass = ink({ name: 'mug', flags: FLAG.BOLD, uniforms: U, vdecl: VDECL, local: LOCAL, fdecl: FDECL, surface: SURFACE });
    this.mug = this._mesh(this._glass(), glass, true); this.mug.onBeforeRender = (r, s, cam) => this._eye(cam, this.mug);
    this.lid = this._mesh(this._lid(), ink({ name: 'lid', flags: FLAG.BOLD, surface: LID_PAINT })); this.lid.visible = false; this.lidT = 0; this.lidOut = null;
    this.donut = this._mesh(buildMorph(), ink({ name: 'donut', flags: FLAG.BOLD, uniforms: U, vdecl: MORPH_V, local: MORPH_L, fdecl: MORPH_F, surface: MORPH_S }), true); this.donut.visible = false; this.donut.onBeforeRender = (r, s, cam) => this._eye(cam, this.donut);
    this.trail = Array.from({ length: 8 }, () => new THREE.Vector3()); this.puff = { value: 1 };
    this.steam = this._mesh(this._ribbons(3, 14), ink({ name: 'steam', blended: true, side: THREE.DoubleSide, uniforms: { uTrail: { value: this.trail }, uPuff: this.puff }, vdecl: STEAM_V, world: STEAM_W, fdecl: 'in vec2 vS; uniform float uPuff;', surface: `s.col = vec3(1., .985, .955); s.n = uKeyDir * .22 + normalize(V - uKeyDir * dot(V, uKeyDir)) * .9755; s.emis = .5; float t = vS.y; s.alpha = .62 * uPuff * smoothstep(0., .12, t) * (1. - smoothstep(.45, 1., t)) * (1. - smoothstep(.55, 1., abs(vS.x)));` })); this.steam.renderOrder = 20;
    this.past = new Float32Array(3 * 48); this.pastAt = 0; this.pastT = 0;
    this.run = null; this._clear();
  }
  _mesh(geo, mat, shadow) {
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; this.body.add(m);
    if (shadow) { const s = new THREE.Mesh(geo, shadowOf(mat)); s.frustumCulled = false; s.renderOrder = 5; m.add(s); }
    return m;
  }
  _clear() { this.squash = 0; this.squashV = 0; this.lean = [0, 0]; this.art = { x: 0, z: 0, turn: 0, broken: 0 }; this.wet = 0; this.morph = 0; this.morphTo = 0; this.lidT = 0; this.lidOut = null; this.drips = [0, 0, 0].map(() => ({ a: 0, head: 0, tail: 0, w: 0, v: 0 })); this.nextDrip = 0; this.warm = false; this.lidWas = 0; }

  // ---- models ---------------------------------------------------------------------------------------------
  _glass() {
    const k = new Kit(), SEG = 36, C = CUP, turn = (rows, code, o) => k.paint('#fff').flex(0, code).lathe(rows, { seg: SEG, ...o });
    turn([[.001, 0], [C.R0 - .016, 0], [C.R0 - .004, .004], [C.R0 + .001, .014], [C.R1, C.rim - .009], [C.R1 - .003, C.rim - .003]], PART.WALL);
    turn([[C.R1 - .003, C.rim - .003], [C.R1 - .006, C.rim], [C.r1 + .004, C.rim], [C.r1, C.rim - .004]], PART.RIM);
    turn([[C.r1, C.rim - .004], [C.r0, C.floor]], PART.INNER); turn([[C.r0, C.floor], [.001, C.floor]], PART.FLOOR);
    // the coffee, on a unit disc; the vertex stage gives it its real place
    const S = 40, RINGS = [0, .15, .31, .48, .66, .82, .93, 1], disc = [], dt = [];
    RINGS.forEach((r, i) => { for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2; disc.push({ p: [r * Math.cos(a), 0, r * Math.sin(a)], n: [0, 1, 0] }); } if (i) for (let j = 0; j < S; j++) { const a = (i - 1) * (S + 1) + j, b = a + S + 1; dt.push(a, b + 1, b, a, a + 1, b + 1); } });
    k.flex(0, PART.TOP).add(disc, dt);
    const wall = [], wt = []; for (const [i, y] of [0, 1].entries()) for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2; wall.push({ p: [Math.cos(a), y, Math.sin(a)], n: [Math.cos(a), 0, Math.sin(a)] }); if (i && j < S) wt.push(j, j + S + 1, j + S + 2, j, j + S + 2, j + 1); }
    k.flex(0, PART.SIDE).add(wall, wt);
    // a chunky handle, square-shouldered, thicker where it joins
    const pts = []; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - Math.PI * i / 12, sq = v => Math.sign(v) * Math.pow(Math.abs(v), .62); pts.push([lerp(.134, .238, Math.max(0, sq(Math.cos(a)))), .155 + .083 * sq(Math.sin(a)), 0]); }
    k.flex(0, PART.HANDLE).tube(pts, t => .0235 + .010 * Math.pow(Math.abs(2 * t - 1), 6), { seg: 26, sides: 10, scale: [1, 1, 1.15] });
    return k.build();
  }
  _lid() {
    const k = new Kit(), P = [[.001, -.004], [.146, -.004], [.158, -.012], [.165, -.004], [.166, .010], [.158, .016], [.149, .018], [.142, .034], [.120, .047], [.075, .056], [.001, .059]];
    k.paint('#ffffff').lathe(P, { seg: 32, one: true }); k.paint('#5a4a66').cyl(.020, .020, .004, { at: [0, .051, -.098], seg: 12, one: true, rot: [-.22, 0, 0], scale: [1.5, 1, .8] }); return k.build();
  }
  _ribbons(count, n) {
    const k = new Kit(); k.paint('#fff'); for (let r = 0; r < count; r++) { const V = [], T = []; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) V.push({ p: [s * .01, i / n, 0], n: [0, 0, 1], uv: [s, i / n] }); for (let i = 0; i < n; i++) { const a = i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); } k.flex(0, r).add(V, T); } return k.build();
  }

  // ---- for others -----------------------------------------------------------------------------------------
  /** World position of the rim in a world direction (0 = right, a quarter turn = toward the camera). */
  rim(ang, out = new THREE.Vector3()) { this.body.updateWorldMatrix(true, false); const e = this.body.matrixWorld.elements, s = Math.hypot(e[0], e[1], e[2]); return out.set(e[12] + e[4] * CUP.rim + Math.cos(ang) * CUP.R1 * s, e[13] + e[5] * CUP.rim, e[14] + e[6] * CUP.rim + Math.sin(ang) * CUP.R1 * s); }

  /** World position of the middle of the mouth. */
  mouth(out = new THREE.Vector3()) { this.body.updateWorldMatrix(true, false); const e = this.body.matrixWorld.elements; return out.set(e[12] + e[4] * CUP.rim, e[13] + e[5] * CUP.rim, e[14] + e[6] * CUP.rim); }

  event(e, run) {
    if (e.type === 'land') this.squashV -= (e.hard ? 3.4 : 2.0);
    if (e.type === 'jump') this.squashV += 1.5;
    if (e.type === 'hit' && !e.soft) this.squashV -= 2.4;
    if (e.type === 'topup') { this.squashV -= 1.2; this.art.broken = Math.min(this.art.broken, .25); this.art.turn = 0; }          // freshly poured
    if (e.type === 'spill') { this._drip(e); this.art.broken = Math.min(1, this.art.broken + .04 + e.ml * .012); }
    if (e.type === 'lid') { if (e.on) { this.lidT = 0; this.lidOut = null; this.lid.visible = true; } else { const w = run.x; this.lidOut = { t: 0, x: 0, y: 0, z: 0, vx: e.knocked ? 3.6 : .9, vy: e.knocked ? 4.6 : 3.4, vz: e.knocked ? 4 : 2.4, r: 0, spin: e.knocked ? 17 : 9 }; } }
    if (e.type === 'donut') this.morphTo = e.on ? 1 : 0;
  }
  _drip(e) {
    if (e.ml < .8) return; const eye = Math.atan2(this.u.uEye.value.z, this.u.uEye.value.x), m = this.mug.matrixWorld.elements;
    let a = Math.atan2(Math.cos(e.ang) * m[8] + Math.sin(e.ang) * m[10], Math.cos(e.ang) * m[0] + Math.sin(e.ang) * m[2]) - eye; a = Math.atan2(Math.sin(a), Math.cos(a));      // seen from the camera: 0 is toward it
    const far = Math.abs(a) > 1.05 ? Math.sign(a) * 1.05 : a, d = this.drips[this.nextDrip++ % 3]; d.a = eye + far; d.head = .02; d.tail = 0; d.w = clamp(.008 + e.ml * .0011, .010, .019); d.v = .55 + e.ml * .012; d.t = 0;
  }

  // ---- every frame ----------------------------------------------------------------------------------------
  update(run, dt) {
    if (run !== this.run) { this.run = run; this._clear(); this.lid.visible = run.lid > 0; this.morph = this.morphTo = run.donut > 0 ? 1 : 0; }
    const c = run.coffee, U = this.u; dt = Math.min(dt, .05);
    this._upright(run, dt);

    // the wave, turned into the mug's own directions and into metres: a crest at `limit` stands exactly at the rim
    const m = this.mug.matrixWorld.elements, s = Math.hypot(m[0], m[1], m[2]) || 1, fill = lerp(CUP.floor, FULL_Y, clamp(c.shown / FULL_ML)), room = CUP.rim - fill, k = room / c.limit, tip = Math.max(m[5] / s, .35);
    // Real crests are sharper than their troughs, more so when tall or shallow: part of the tilt goes into the two-humped shape.
    // And a wave cannot be taller than the coffee there is to make it.
    const level = c.shown / FULL_ML, X = (c.tiltX * m[0] + c.tiltZ * m[2]) / s * k, Z = (c.tiltX * m[8] + c.tiltZ * m[10]) / s * k, a = Math.hypot(X, Z) + 1e-6, cap = Math.min(room * 1.3, (fill - CUP.floor) * 4.2), q = Math.min(1, cap / a);
    const bent = Math.min(.34, (.16 + .20 * (1 - level)) * a / room) * q, cx = X / a, cz = Z / a, yaw2 = 2 * Math.atan2(m[2], m[0]), lob = .05 * Math.min(1, level * 4), lc = clamp(c.lobeC * k, -lob, lob), ls = clamp(c.lobeS * k, -lob, lob);
    U.uWave.value.set(X * q * (1 - bent) - m[1] / s / tip * CUP.r1, Z * q * (1 - bent) - m[9] / s / tip * CUP.r1, clamp(c.ring * k, -.045, .06) * Math.min(1, level * 5), room);
    U.uLobe.value.set(lc * Math.cos(yaw2) + ls * Math.sin(yaw2) + bent * a * (cx * cx - cz * cz), ls * Math.cos(yaw2) - lc * Math.sin(yaw2) + bent * a * 2 * cx * cz); U.uFill.value = level < .003 ? 0 : fill;

    // foam art: pushed by the surface, turned by the swirl, torn when it gets rough, slowly gathering itself again
    const A = this.art, rough = clamp(c.amp / c.limit - .35, 0, 1); A.x = damp(A.x, clamp(U.uWave.value.x / .11, -1, 1) * .34, 7, dt); A.z = damp(A.z, clamp(U.uWave.value.y / .11, -1, 1) * .34, 7, dt);
    A.turn = damp(A.turn + clamp((c.tiltX * (c.velZ || 0) - c.tiltZ * (c.velX || 0)) * 9, -3, 3) * dt, 0, .5, dt); A.broken = clamp(A.broken + rough * dt * 1.5 - dt * .16, 0, 1); U.uArt.value.set(A.x, A.z, A.turn, A.broken);
    this.wet = Math.max(this.wet - dt * .045, Math.min(CUP.rim, fill + Math.max(0, c.crest || 0) * k)); U.uStain.value = this.wet;
    this.drips.forEach((d, i) => { if (d.w > 0) { d.t += dt; d.v = damp(d.v, .05, 5, dt); d.head += d.v * dt; if (d.t > .45) d.tail += dt * .26; if (d.tail > d.head - .01) d.w = 0; } U.uDrip.value[i].set(d.a, Math.min(d.head, .30), d.tail, d.w); });

    // squash and stretch, on a spring
    this.squashV += (-this.squash * 900 - this.squashV * 26) * dt; this.squash = clamp(this.squash + this.squashV * dt, -.22, .2);
    // During a run it is drawn larger than life, growing out of the hand so that the handle stays in the fist; for the close-ups it eases back.
    this.size = damp(this.size, run.started && !run.over ? CHASE_SIZE : 1, 1.6, dt); const wide = this.size * (1 - this.squash * .5), tall = this.size * (1 + this.squash);
    this.body.scale.set(wide, tall, wide); this.body.position.set(this.grip.x * (1 - wide), this.grip.y * (1 - tall), 0);
    this._lidStep(run, dt); this._donutStep(run, dt); this._steamStep(run, dt);
  }

  /** The arm is a gimbal: the mug stays upright in the world, and leans a little into what the coffee is doing. */
  _upright(run, dt) {
    const g = this.group, p = g.parent; g.rotation.set(0, 0, 0); const c = run.coffee;
    if (p) { p.updateWorldMatrix(true, false); p.getWorldQuaternion(Q1); UP.set(0, 1, 0).applyQuaternion(Q1); const keep = run.over ? 0 : 1 - smooth(.35, .1, UP.y);      // at the end it is tipped out on purpose: follow the hand
      Q2.setFromUnitVectors(UP, UP2.set(0, 1, 0)).slerp(QI, 1 - keep); g.quaternion.copy(Q1).invert().multiply(Q2).multiply(Q1); }
    this.lean[0] = damp(this.lean[0], clamp(c.tiltX / c.limit, -1, 1) * .10, 12, dt); this.lean[1] = damp(this.lean[1], clamp(c.tiltZ / c.limit, -1, 1) * .07, 12, dt);
    // that lean is in world directions: turn about world z and x, seen from inside the group
    g.updateWorldMatrix(true, false); const m = g.matrixWorld.elements, s = Math.hypot(m[0], m[1], m[2]) || 1; AX.set(this.lean[0] * m[2] - this.lean[1] * m[0], 0, this.lean[0] * m[10] - this.lean[1] * m[8]).divideScalar(s); const an = AX.length();
    this.body.quaternion.setFromAxisAngle(an > 1e-5 ? AX.divideScalar(an) : AX.set(1, 0, 0), an); this.body.updateWorldMatrix(true, true);
  }
  _eye(cam, mesh) { M1.copy(mesh.matrixWorld).invert(); this.u.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(M1); this.u.uFace.value = this.u.uEye.value.z >= 0 ? 1 : -1; }

  _lidStep(run, dt) {
    const L = this.lid, o = this.lidOut; if (!L.visible) return;
    if (o) {                                                     // popped or knocked off: it goes behind the runner, spinning
      o.t += dt; o.vy -= 15 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.r += o.spin * dt; const m = this.body.matrixWorld.elements;
      L.position.set(o.x * m[0] + o.z * m[2], CUP.rim + o.y, o.x * m[8] + o.z * m[10]); L.rotation.set(o.r, o.r * .3, o.r * .55); if (o.t > 1.1) { L.visible = false; this.lidOut = null; } return;
    }
    this.lidT += dt; const DROP = .15, t = this.lidT; let y = CUP.rim, rx = 0, rz = 0;
    if (t < DROP) { const k = t / DROP; y += .42 * (1 - k * k); rz = (1 - k) * .5; this.lidWas = 0; } else if (!this.lidWas) { this.lidWas = 1; this.squashV -= 4.2; }
    const late = clamp((1.5 - run.lid) / 1.5); if (late > 0 && t > DROP) { const w = run.t * 38, a = .25 + .75 * late; rx = Math.sin(w * 1.13) * .085 * a; rz = Math.sin(w) * .11 * a; y += Math.abs(Math.sin(w * .5)) * .016 * a; }
    L.position.set(0, y, 0); L.rotation.set(rx, 0, rz);
  }
  _donutStep(run, dt) {
    this.morph = clamp(this.morph + Math.sign(this.morphTo - this.morph) * Math.min(Math.abs(this.morphTo - this.morph), dt / .6)); const m = this.morph, on = m > 0;
    this.donut.visible = on; this.mug.visible = !on; this.u.uMorph.value = m; if (on && this.morphTo === 1 && m >= 1) { this.u.uTwist2.value = Math.sin(run.t * 2.4) * .30; } else this.u.uTwist2.value = damp(this.u.uTwist2.value, 0, 9, dt);
  }
  _steamStep(run, dt) {
    const c = run.coffee, m = this.body.matrixWorld.elements, P = this.past, N = 48; if (!this.warm) { for (let i = 0; i < N; i++) { P[i * 3] = m[12]; P[i * 3 + 1] = m[13]; P[i * 3 + 2] = m[14]; } this.warm = true; }
    this.pastT += dt; while (this.pastT >= 1 / 60) { this.pastT -= 1 / 60; this.pastAt = (this.pastAt + 1) % N; const i = this.pastAt * 3; P[i] = m[12]; P[i + 1] = m[13]; P[i + 2] = m[14]; }
    const back = clamp(run.v / 24) * .42; for (let j = 0; j < 8; j++) { const t = j / 7, i = ((this.pastAt - Math.round(t * 26) + N) % N) * 3; this.trail[j].set(clamp((P[i] - m[12]) * .85, -.5, .5), clamp((P[i + 1] - m[13]) * .5, -.16, .16), (P[i + 2] - m[14]) * .85 + back * t * t); }
    const lidded = run.lid > 0 ? .45 : 1; this.puff.value = damp(this.puff.value, c.level > .02 ? (.55 + .45 * c.level) * lidded * (1 - this.morph) * (run.started ? 1 : .12) : 0      /* at rest it would drift across a face */, 4, dt); this.steam.visible = this.puff.value > .02;
  }
}
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QI = new THREE.Quaternion(), UP = new THREE.Vector3(), UP2 = new THREE.Vector3(), AX = new THREE.Vector3(), M1 = new THREE.Matrix4();

const LID_PAINT = /* glsl */`if (s.col.r > .9) { s.id = 221.; s.col = vec3(1., .985, .955); s.emis = .3; vec3 k = normalize(vec3(0., 1., 0.) + V * .7); if (dot(s.n, k) < .55) s.col = vec3(.90, .885, .93); } else s.id = 223.;`;

// ---- the donut ----------------------------------------------------------------------------------------------
const MORPH_V = /* glsl */`${SLOSH}
in vec3 aPos2, aNrm2; uniform float uMorph, uTwist2; out vec3 vCup; out vec3 vRing; out float vIn;
`;
const MORPH_L = /* glsl */`
  // every ring of the grid moves at once: that way the handle's hole stays open all the way and simply becomes the donut's
  float t = uMorph * uMorph * (3. - 2. * uMorph); vec3 cup = p; if (limb > .5) cup.y = max(cup.y, uFill);      // the coffee is part of the solid
  vCup = cup; vIn = limb; vec3 mid = vec3(${glsl(RING.x)}, ${glsl(RING.y)}, 0.); vRing = aPos2 - mid;
  float c = cos(uTwist2), si = sin(uTwist2); vec3 d = vRing, dn = aNrm2; d.xz = mat2(c, si, -si, c) * d.xz; dn.xz = mat2(c, si, -si, c) * dn.xz; d += mid;
  p = mix(cup, d, t); n = normalize(mix(n, dn, t)); float soft = sin(t * 3.1416); p.y += soft * .03; p.z *= 1. + soft * .12;
`;
const MORPH_F = /* glsl */`in vec3 vCup, vRing; in float vIn; uniform float uMorph, uFace; ${FDECL.replace('flat in float vPart; in vec2 vQ; in float vTop, vRaw;', '')}`;
const MORPH_S = /* glsl */`
  vec3 nat = s.n, lit = litN(V); float px = fwidth(vRing.x) + fwidth(vRing.y);
  // glaze runs down over the mug while it changes
  float ang = atan(vRing.y, vRing.x), run = vCup.y - mix(.345, -.06, smoothstep(.04, .52, uMorph)) + .020 * sin(ang * 5. + vCup.z * 30.) + .012 * sin(ang * 11.);
  if (run < 0.) {                                                // not reached yet: still glass and coffee
    vec2 eh = normalize(uEye.xz); float R = length(vCup.xz), across = dot(vCup.xz, vec2(eh.y, -eh.x)) / .140; bool handle = R > .1535;
    s.n = lit; s.emis = .42; s.id = 201.; s.col = GLASS;
    if (handle) { s.id = 205.; s.col = mix(PANE, GLASS, .5); }
    else if (vIn > .5) { s.id = 207.; s.col = PANE; if (vCup.y < uFill + .001) { s.id = 211.; s.col = CREMA; } }
    else if (abs(across) < .865 && vCup.y > FLOOR && vCup.y < RIM - .013) { if (vCup.y > uFill - .012 && uMorph < .22) discard; s.id = 209.; s.col = mix(BREW, CREMA, step(uFill - .026, vCup.y)); }
  } else {
    // dough, with the pale line where it floated in the oil; glaze on the side that faces you
    float q = length(vRing.xy), side = vRing.z / ${glsl(RING.r)} * uFace, wob = .13 * sin(ang * 5. + 1.) + .08 * sin(ang * 8. + 2.4) + .05 * sin(ang * 13.);
    float ice = side - mix(.12, .60, smoothstep(${glsl(RING.R - .03)}, ${glsl(RING.R + .03)}, q)) - wob; if (uMorph < .75) ice = max(ice, .5 - uMorph);
    vec3 k = normalize(vec3(sign(uKeyDir.x) * .45, .95, 0.) + V * 1.1);
    s.n = nat; s.emis = .30; s.id = 215.; s.col = mix(vec3(.93, .68, .40), vec3(1., .88, .65), aa(abs(side - .05) - .12));
    if (ice > 0.) { s.id = 217.; s.n = lit; s.col = mix(vec3(.975, .50, .60), vec3(.90, .37, .52), aa(dot(nat, k) - .18)); s.col = mix(s.col, vec3(1., .90, .91), aa(.965 - dot(nat, k)));
      // sprinkles: one to a cell, moved and turned at random
      vec2 g = vRing.xy / .047, c = floor(g), f = fract(g) - .5; float h = h12(c + 3.), a = h * 6.2832; f -= (h22(c + 5.) - .5) * .42; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f;
      float sp = length(vec2(max(abs(f.x) - .22, 0.), f.y)) - .115; if (ice > .10 && h12(c + 21.) < .86) { s.col = mix(s.col, swatch(15., h12(c * 1.7 + 8.)), aa(sp)); if (sp < 0. && px < .006) s.id = 219. + floor(h * 9.); } }
  }
`;
