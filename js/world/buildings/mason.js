// Mason: a Kit for things that must fit any building. A model is built once; in the vertex stage every copy
// stretches to its own width, storey height and number of storeys. So a solid is not placed at fixed metres,
// it is pinned to a part of the building, and its coordinates are offsets from that pin:
//
//   pin(x, y)   x: −.5 left end … 0 middle … .5 right end, bay(i), or [a, b] to stretch from one to the other
//               y: GROUND, TOP (the roofline), SHOPS (top of the ground floor), storey(k), sill(k),
//               below(k) and above(k): k storeys under or over the roofline, or [a, b]
//   as(part)    which painting its surface gets (PART below; the painting itself is in facade.js)
//   only(n, m)  an optional feature: drawn on copies whose `bits` has bit n set (1..16; 0 = always)
//               and which have more than m storeys
//
// Local axes: x along the street, y up, z out of the wall over the sidewalk; the front of the building is z = 0.
import * as THREE from '../../../vendor/three.min.js';
import { Kit } from '../../gfx/kit.js';
import { ink } from '../../gfx/material.js';

export const GROUND = 0, TOP = 1, SHOPS = 2;
export const DEPTH = 8.9;                                // end walls stop 15.4 m from the middle of the road: there the street's own terraces begin
export const storey = k => 10 + k, sill = k => 40 + k, below = k => 100 + k, above = k => 100 - k, bay = i => 10 + i;
export const PART = { PLAIN: 0, FRONT: 1, END: 2, ROOF: 3, PANEL: 4, TILES: 5, DORMER: 6, CORNICE: 7, WALL: 8, TRIM: 9, ACCENT: 10, ROOFING: 11, BULBS: 12, GLASS: 13, IRON: 14, WOOD: 15, GABLE: 16, RAILING: 17 };
export const THIN = 1;                                 // limb code for thin bars: they fold away before they turn to noise

export class Mason extends Kit {
  constructor() { super(); this.fits = []; this.pin(0, GROUND).as(PART.PLAIN).only(0); }
  pin(x, y) { this.px = Array.isArray(x) ? x : [x, x]; this.py = Array.isArray(y) ? y : [y, y]; return this; }
  as(part) { this.part = part; return this; }
  only(n, storeys = 0) { this.bit = n + 32 * storeys; return this; }
  /** Ironwork: folds flat against the wall when far away. fine 1 (rails, posts): never thinner than a pen stroke, gone by 46 m; 0 (landings): gone by 76 m. */
  iron(on = true, fine = 1) { return this.flex(on ? fine : 0, on ? THIN : 0); }
  add(verts, tris, o) {
    const from = this.pos.length / 3; super.add(verts, tris, o);
    verts.forEach((v, i) => { const x = this.pos[(from + i) * 3], y = this.pos[(from + i) * 3 + 1]; const f = v.fit || [x < 0 ? this.px[0] : this.px[1], y < 0 ? this.py[0] : this.py[1]]; this.fits.push(f[0], f[1], this.bit, this.part); });
    return this;
  }
  /** An upright prism over a plan [[x, z], …] (counter-clockwise from above), y0 to y1. uv on each side: metres along, metres up
   *  (o.panel: metres along, width of the side, which is what PART.PANEL wants). */
  prism(plan, y0, y1, o = {}) {
    const V = [], T = [], n = plan.length;
    for (let i = 0; i < n; i++) { const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), m = [(az - bz) / L, 0, (bx - ax) / L], b = V.length; if (o.open && o.open.includes(i)) continue; const h0 = o.panel ? L : 0, h1 = o.panel ? L : y1 - y0; V.push({ p: [ax, y0, az], n: m, uv: [0, h0], g: i }, { p: [ax, y1, az], n: m, uv: [0, h1], g: i }, { p: [bx, y1, bz], n: m, uv: [L, h1], g: i }, { p: [bx, y0, bz], n: m, uv: [L, h0], g: i }); T.push(b, b + 3, b + 2, b, b + 2, b + 1); }
    if (!o.bare) for (const [y, s, g] of [[y1, 1, 100], [y0, -1, 101]]) { const b = V.length; plan.forEach(([x, z]) => V.push({ p: [x, y, z], n: [0, s, 0], uv: [x, z], g })); for (let i = 1; i < n - 1; i++) s > 0 ? T.push(b, b + i, b + i + 1) : T.push(b, b + i + 1, b + i); }
    return this.add(V, T, o);
  }
  /** A round tower wall about the y axis; uv: metres round, circumference. */
  drum(r, y0, y1, o = {}) {
    const n = o.seg || 12, V = [], T = [], C = 2 * Math.PI * r; for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * i / n, c = Math.sin(t), s = Math.cos(t); V.push({ p: [r * c, y0, r * s], n: [c, 0, s], uv: [C * i / n, C] }, { p: [r * c, y1, r * s], n: [c, 0, s], uv: [C * i / n, C] }); }
    for (let i = 0; i < n; i++) { const b = i * 2; T.push(b, b + 2, b + 3, b, b + 3, b + 1); }
    return this.add(V, T, o);
  }
  /** A flat piece with every corner pinned by hand: pts [[x, y, z, pinX, pinY], …] in fan order. */
  sheet(pts, n, uv) { return this.add(pts.map((p, i) => ({ p: [p[0], p[1], p[2]], n, uv: uv ? uv[i] : [0, 0], fit: [p[3], p[4]] })), pts.slice(2).flatMap((_, i) => [0, i + 1, i + 2])); }
  /** The plain body of a building or of a storey block on top of it. The front is cut into strips so that it can follow the bend of the street.
   *  o: y [from, to] pins, dy [from, to] metres added to them, z front, inset at each end, depth, ends, front (PART codes; −1 leaves it out) */
  body(o = {}) {
    const [a, b] = o.y || [GROUND, TOP], [da, db] = o.dy || [0, 0], z = o.z || 0, q = o.inset || 0, D = o.depth || DEPTH, n = o.strips || 4, L = i => i / n - .5, X = i => q * (i === 0 ? 1 : i === n ? -1 : 0);
    if (o.front !== -1) { this.as(o.front ?? PART.FRONT); const V = [], T = []; for (let i = 0; i <= n; i++) V.push({ p: [X(i), da, z], n: [0, 0, 1], uv: [q, 0], fit: [L(i), a] }, { p: [X(i), db, z], n: [0, 0, 1], uv: [q, 0], fit: [L(i), b] }); for (let i = 0; i < n; i++) { const k = i * 2; T.push(k, k + 2, k + 3, k, k + 3, k + 1); } this.add(V, T); }
    if (o.ends !== -1) { this.as(o.ends ?? PART.END); this.sheet([[-q, da, z, .5, a], [-q, da, z - D, .5, a], [-q, db, z - D, .5, b], [-q, db, z, .5, b]], [1, 0, 0]).sheet([[q, da, z - D, -.5, a], [q, da, z, -.5, a], [q, db, z, -.5, b], [q, db, z - D, -.5, b]], [-1, 0, 0]); }
    if (o.roof !== -1) this.as(o.roof ?? PART.ROOF).sheet([[q, db, z, -.5, b], [-q, db, z, .5, b], [-q, db, z - D, .5, b], [q, db, z - D, -.5, b]], [0, 1, 0]);
    return this;
  }
  build() { const g = super.build(); g.setAttribute('aFit', new THREE.Float32BufferAttribute(this.fits, 4)); return g; }
}

// ---- the vertex stage -------------------------------------------------------------------------------------
// Per copy: iDat seed, sway phase, feature bits, extra · iFit width, shop height, storey height, storeys
//           iWin bays, window half width, sill, head · iArt see facade.js · iPal four packed colours
const DECL = /* glsl */`
in vec4 aFit, iFit, iWin, iArt, iPal;
flat out vec4 vFit, vWin, vArt, vPal; flat out float vPart;`;
const FIT = /* glsl */`
  float W = iFit.x, G = iFit.y, F = iFit.z, N = iFit.w; bool gone = false;
  float ahead = -M[3].z;
  if (limb > .5 && limb < 1.5) { p += n * flex * clamp(ahead * .0011 - .012, 0., .05); float k = 1. - smoothstep(mix(62., 32., flex), mix(76., 46., flex), ahead); p.z *= k; gone = k < .01; }
  if (aFit.x > 5.) { float i = aFit.x - 10.; p.x += ((i + .5) / iWin.x - .5) * W; gone = gone || i > iWin.x - .5; } else p.x += aFit.x * W;
  if (aFit.y > 69.) p.y += G + (N - aFit.y + 100.) * F;
  else if (aFit.y > 39.) { float k = aFit.y - 40.; p.y += G + k * F + iWin.z; gone = gone || k > N - .5; }
  else if (aFit.y > 9.) { float k = aFit.y - 10.; p.y += G + k * F; gone = gone || k > N - .5; }
  else p.y += aFit.y > 1.5 ? G : aFit.y * (G + N * F);
  float bit = mod(aFit.z, 32.); if (bit > .5) gone = gone || mod(floor(inst.z / exp2(bit - 1.) + .001), 2.) < .5; if (aFit.z > 31.5) gone = gone || floor(aFit.z / 32.) > N - .5;
  if (gone) p = vec3(0., -99., 0.);
  vFit = iFit; vWin = iWin; vArt = iArt; vPal = iPal; vPart = aFit.w;`;
// Late in a run the houses sway with the beat, taller ones further, each in its own time. You should not be sure.
// At the far end of the street they sink below the horizon, so that nothing pops up when a new block arrives.
export const SWAY = /* glsl */`
  { float up = max(w.y, 0.) / 30., lean = .5 * uChaos * up * up;
    w.x += lean * sin(1.5707963 * uBeat + inst.y * 6.2831853); w.z += lean * .5 * sin(.7853982 * uBeat + inst.y * 23.);
    float d = max(-w.z - 112., 0.); w.y -= d * d * .012; }`;

/** An ink material for pinned models. Hooks as in ink(); the fit is applied first. */
export const cityInk = (o = {}) => ink({ ...o, vdecl: DECL + (o.vdecl || ''), local: FIT + (o.local || ''), world: SWAY + (o.world || ''), fdecl: 'flat in vec4 vFit, vWin, vArt, vPal; flat in float vPart;\n' + (o.fdecl || '') });

// ---- copies -----------------------------------------------------------------------------------------------
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const FIELDS = { iDat: 'dat', iFit: 'fit', iWin: 'win', iArt: 'art', iPal: 'pal' };
const NONE = [0, 0, 0, 0];

/** All copies of one model, in one draw call. Rewritten from near to far when the street moves on by a block:
 *  begin(), put() each, end(). A put is { s, x, y, ry, rz, dat, fit, win, art, pal } with four numbers in each list. */
export class Stock {
  constructor(geometry, material, max) {
    this.max = max; this.n = 0; this.at = {};
    for (const name in FIELDS) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); this.at[name] = a; }
    this.mesh = new THREE.InstancedMesh(geometry, material, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  begin(base) { this.n = 0; this.base = base; }
  put(o) {
    if (this.n >= this.max) return; const i = this.n++;
    M.compose(P.set(o.x, o.y || 0, this.base - o.s), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S).toArray(this.mesh.instanceMatrix.array, i * 16);
    for (const name in FIELDS) { const v = o[FIELDS[name]] || NONE, a = this.at[name].array; a[i * 4] = v[0]; a[i * 4 + 1] = v[1]; a[i * 4 + 2] = v[2]; a[i * 4 + 3] = v[3]; }
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; for (const name in FIELDS) this.at[name].needsUpdate = true; }
}

/** '#rrggbb' as one float, for iPal. o: brightness. */
export const pack = (hex, o = 1) => { const v = typeof hex === 'number' ? hex : parseInt(hex.slice(1), 16), c = k => Math.max(0, Math.min(255, Math.round((v >> k & 255) * o))); return c(16) * 65536 + c(8) * 256 + c(0); };
