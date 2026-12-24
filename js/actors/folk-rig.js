// Puppets. A Rig is a Kit whose solids hang on joints; a Puppet poses one copy of it.
// The joint matrices of every actor travel to the GPU in one small float texture, one row per actor, and the vertex
// hook in folk-ink.js picks its joint from there. So all folk share a single material, and motion is plain JavaScript:
// springs, hands that reach for things, feet that know where the pedals are.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { Pool } from '../gfx/pool.js';

export const TAU = Math.PI * 2;
export const COLS = 160, ROWS = 48, HEAD = 4;   // a row is HEAD texels of free numbers, then 3 texels (a 3×4 matrix) per joint
export const MAX_JOINTS = Math.floor((COLS - HEAD) / 3);

const _v = new THREE.Vector3();

export class Rig extends Kit {
  constructor() {
    super(); this.parent = [-1]; this.rest = [0, 0, 0]; this.len = [0]; this.fold = [0]; this.option = [0];
    this.who = 0; this.code = 0; this.warp = 0; this.fused = 0; this.bare = false; this.lean = []; this.glass = []; this.through = false;
  }
  /** Add a joint at a point of the rest pose and hang what follows on it. Returns its number. */
  joint(at = [0, 0, 0], parent = this.limb) {
    _v.set(...at).applyMatrix4(this.stack[this.stack.length - 1]);
    this.parent.push(parent); this.rest.push(_v.x, _v.y, _v.z); this.len.push(0); this.fold.push(1); this.option.push(0);
    if (this.parent.length > MAX_JOINTS) throw new Error('folk rig: too many joints');
    return this.limb = this.parent.length - 1;
  }
  /** Hang what follows on an existing joint (0 = the ground the actor stands on). */
  on(j) { this.limb = j; return this; }
  /** An arm or a leg: two joints in a row, a above b above the tip c, straight down in the rest pose.
   *  fold: which way it bends: 1 like an elbow, −1 like a knee. See Puppet.reach(). */
  arm(a, b, c, parent, fold = 1) {
    const i = this.joint(a, parent), j = this.joint(b, i), M = this.stack[this.stack.length - 1], d = (p, q) => _v.set(...p).applyMatrix4(M).distanceTo(new THREE.Vector3(...q).applyMatrix4(M));
    this.len[i] = d(a, b); this.len[j] = d(b, c); this.fold[i] = fold; return i;
  }
  /** Something this actor may or may not have (a hat, a second passenger). Hidden until Puppet.show(). Returns its joint. */
  maybe(fn) { const was = this.limb, k = was * 3, j = this.joint([0, 0, 0], was); for (let a = 0; a < 3; a++) this.rest[j * 3 + a] = this.rest[k + a]; this.option[j] = 1; fn(this); this.limb = was; return j; }
  /** Solids added inside share one line id: they read as one piece, with no ink where they overlap. */
  fuse(fn) { this.fused = this.fid % 250 + 1; fn(this); this.fid = this.fused; this.fused = 0; return this; }
  /** Small things that need no shadow of their own: eyes, buttons, fingers. */
  tiny(fn) { const was = this.bare; this.bare = true; fn(this); this.bare = was; return this; }
  /** See-through parts (window panes, propellers): same joints, drawn in a second call with alpha. */
  clear(fn) { this.through = true; fn(this); this.through = false; return this; }
  /** Paint pattern for what follows (PRINT in folk-ink.js). */
  print(code = 0) { this.code = code; return this; }
  /** Soft movement for what follows (WARP in folk-ink.js), with a weight 0..1 or a function of the rest position. */
  soft(warp = 0, weight = 1) { this.warp = warp; this.fw = warp ? weight : 0; return this; }
  paint(c, o = {}) { super.paint(c, o); if (this.slot) this.slot += this.who * 16; return this; }   // who: each person in a group gets their own colours

  add(verts, tris, o = {}) {
    const v0 = this.dat.length, i0 = this.idx.length; super.add(verts, tris, o);
    const tag = 4 * (this.code + 16 * this.warp); if (tag) for (let i = v0 / 2; i < this.uv.length; i += 2) this.uv[i] += tag;
    if (this.fused) for (let i = v0; i < this.dat.length; i += 4) this.dat[i] = this.fused;
    if (this.through) this.glass.push(...this.idx.splice(i0)); else if (!this.bare) for (let i = i0; i < this.idx.length; i++) this.lean.push(this.idx[i]);
    return this;
  }
}

/** The texture with everybody's joints. */
export class Sheet {
  constructor() {
    this.data = new Float32Array(COLS * ROWS * 4); this.free = []; this.dirty = true;
    for (let r = ROWS - 1; r > 0; r--) this.free.push(r);
    for (let i = HEAD; i + 2 < COLS; i += 3) { const k = i * 4; this.data[k] = this.data[k + 5] = this.data[k + 10] = 1; }   // row 0 stays at rest, for birds in flocks, which have no joints
    this.data[5] = 1;                                     // and says so (vNum.y in folk-ink.js)
    this.texture = new THREE.DataTexture(this.data, COLS, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter; this.texture.generateMipmaps = false; this.texture.needsUpdate = true;
  }
  take() { return this.free.pop() || 0; }
  give(row) { if (row > 0) this.free.push(row); }
  flush() { if (this.dirty) { this.texture.needsUpdate = true; this.dirty = false; } }
}

/** One posed copy of a rig. Between begin() and end(), place the joints that move, parents before children;
 *  joints you leave alone follow their parent. All positions are in the actor's own space. */
export class Puppet {
  constructor(rig, sheet) {
    this.rig = rig; this.sheet = sheet; this.row = sheet.take(); this.n = rig.parent.length;
    this.W = new Float64Array(this.n * 12); this.W[0] = this.W[5] = this.W[10] = 1;
    this.done = new Uint8Array(this.n); this.on = new Uint8Array(this.n).fill(1); rig.option.forEach((o, i) => { if (o) this.on[i] = 0; });
    this.num = this.sheet.data.subarray(this.row * COLS * 4, this.row * COLS * 4 + HEAD * 4); this.num.fill(0); this._skin(0);
  }
  free() { this.sheet.give(this.row); this.row = 0; }
  show(j, on = true) { this.on[j] = on ? 1 : 0; }
  begin() { this.done.fill(0); this.done[0] = 1; }
  end() { for (let i = 1; i < this.n; i++) if (!this.done[i]) this.turn(i); this.sheet.dirty = true; }

  /** Turn a joint (radians, order YXZ like everything else here) and shift and scale it, relative to its parent. */
  turn(i, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
    const R = this.rig, q = R.parent[i], W = this.W, r = R.rest, a = q * 12, b = i * 12, u = i * 3, v = q * 3; if (!this.done[q]) this.turn(q);
    if (!this.on[i]) sx = sy = sz = 0;
    const cx = Math.cos(rx), nx = Math.sin(rx), cy = Math.cos(ry), ny = Math.sin(ry), cz = Math.cos(rz), nz = Math.sin(rz);
    const m0 = (cy * cz + ny * nx * nz) * sx, m1 = (ny * nx * cz - cy * nz) * sy, m2 = ny * cx * sz, m4 = cx * nz * sx, m5 = cx * cz * sy, m6 = -nx * sz, m8 = (cy * nx * nz - ny * cz) * sx, m9 = (ny * nz + cy * nx * cz) * sy, m10 = cy * cx * sz;
    const tx = r[u] - r[v] + x, ty = r[u + 1] - r[v + 1] + y, tz = r[u + 2] - r[v + 2] + z;
    for (let k = 0; k < 12; k += 4) {
      const p0 = W[a + k], p1 = W[a + k + 1], p2 = W[a + k + 2];
      W[b + k] = p0 * m0 + p1 * m4 + p2 * m8; W[b + k + 1] = p0 * m1 + p1 * m5 + p2 * m9; W[b + k + 2] = p0 * m2 + p1 * m6 + p2 * m10; W[b + k + 3] = p0 * tx + p1 * ty + p2 * tz + W[a + k + 3];
    }
    this._skin(i); return this;
  }
  /** Where a point of the rest pose is now, carried by joint i. */
  at(i, x, y, z, out) {
    const W = this.W, b = i * 12, r = this.rig.rest, u = i * 3; if (!this.done[i]) this.turn(i); x -= r[u]; y -= r[u + 1]; z -= r[u + 2];
    out[0] = W[b] * x + W[b + 1] * y + W[b + 2] * z + W[b + 3]; out[1] = W[b + 4] * x + W[b + 5] * y + W[b + 6] * z + W[b + 7]; out[2] = W[b + 8] * x + W[b + 9] * y + W[b + 10] * z + W[b + 11]; return out;
  }
  /** A direction of the rest pose as joint i turns it now. */
  dir(i, x, y, z, out) { const W = this.W, b = i * 12; if (!this.done[i]) this.turn(i); out[0] = W[b] * x + W[b + 1] * y + W[b + 2] * z; out[1] = W[b + 4] * x + W[b + 5] * y + W[b + 6] * z; out[2] = W[b + 8] * x + W[b + 9] * y + W[b + 10] * z; return out; }
  /** Bend an arm or leg (made with Rig.arm) so that its tip is at x, y, z. (px, py, pz): where the elbow or knee points. */
  reach(i, x, y, z, px = 0, py = 0, pz = -1) {
    const R = this.rig, j = i + 1, q = R.parent[i], la = R.len[i], lb = R.len[j], S = this.at(q, R.rest[i * 3], R.rest[i * 3 + 1], R.rest[i * 3 + 2], _S);
    let ux = x - S[0], uy = y - S[1], uz = z - S[2]; const D = Math.hypot(ux, uy, uz) || 1e-6, d = Math.min(Math.max(D, Math.abs(la - lb) + .01), (la + lb) * .999); ux /= D; uy /= D; uz /= D;
    let k = px * ux + py * uy + pz * uz; px -= k * ux; py -= k * uy; pz -= k * uz; k = Math.hypot(px, py, pz); if (k < 1e-4) { px = 0; py = uz; pz = -uy; k = Math.hypot(py, pz) || 1; } px /= k; py /= k; pz /= k;
    const c = (la * la + d * d - lb * lb) / (2 * la * d), s = Math.sqrt(Math.max(0, 1 - c * c)), ex = ux * c + px * s, ey = uy * c + py * s, ez = uz * c + pz * s;   // unit vector shoulder → elbow
    const Ex = S[0] + ex * la, Ey = S[1] + ey * la, Ez = S[2] + ez * la, fx = (S[0] + ux * d - Ex) / lb, fy = (S[1] + uy * d - Ey) / lb, fz = (S[2] + uz * d - Ez) / lb, g = R.fold[i];
    const hx = (uy * pz - uz * py) * g, hy = (uz * px - ux * pz) * g, hz = (ux * py - uy * px) * g;             // hinge axis
    this._frame(i, hx, hy, hz, ex, ey, ez, S[0], S[1], S[2]); this._frame(j, hx, hy, hz, fx, fy, fz, Ex, Ey, Ez); return this;
  }
  _frame(i, hx, hy, hz, dx, dy, dz, x, y, z) {           // local x along the hinge, local −y along the limb
    const W = this.W, b = i * 12, s = this.on[i]; W[b] = hx * s; W[b + 4] = hy * s; W[b + 8] = hz * s; W[b + 1] = -dx * s; W[b + 5] = -dy * s; W[b + 9] = -dz * s;
    W[b + 2] = (hy * -dz + hz * dy) * s; W[b + 6] = (hz * -dx + hx * dz) * s; W[b + 10] = (hx * -dy + hy * dx) * s; W[b + 3] = x; W[b + 7] = y; W[b + 11] = z; this._skin(i);
  }
  /** Lay a line (a solid modelled from [0,0,0] to [0,1,0]) from one point to another. */
  line(i, ax, ay, az, bx, by, bz, thick = 1) {
    const W = this.W, b = i * 12, s = this.on[i]; let x = bx - ax, y = by - ay, z = bz - az; const L = Math.hypot(x, y, z) || 1e-6; x /= L; y /= L; z /= L;
    let qx = -z, qz = x, k = Math.hypot(qx, qz); if (k < 1e-3) { qx = 1; qz = 0; k = 1; } qx /= k; qz /= k;           // any direction square to the line
    const rx = -qz * y, ry = qz * x - qx * z, rz = qx * y, t = thick * s, l = L * s;
    W[b] = qx * t; W[b + 4] = 0; W[b + 8] = qz * t; W[b + 1] = x * l; W[b + 5] = y * l; W[b + 9] = z * l; W[b + 2] = rx * t; W[b + 6] = ry * t; W[b + 10] = rz * t; W[b + 3] = ax; W[b + 7] = ay; W[b + 11] = az; this._skin(i); return this;
  }
  _skin(i) {
    const W = this.W, b = i * 12, r = this.rig.rest, u = i * 3, D = this.sheet.data, o = (this.row * COLS + HEAD + i * 3) * 4; this.done[i] = 1; if (!this.row) return;
    for (let k = 0; k < 12; k += 4) { const m0 = W[b + k], m1 = W[b + k + 1], m2 = W[b + k + 2]; D[o + k] = m0; D[o + k + 1] = m1; D[o + k + 2] = m2; D[o + k + 3] = W[b + k + 3] - m0 * r[u] - m1 * r[u + 1] - m2 * r[u + 2]; }
  }
}
const _S = [0, 0, 0];

/** A Pool of one rig. Its shadow leaves out the tiny parts, only copies that are near cast one, and see-through
 *  parts are a third mesh over the same vertices. */
export class Cast extends Pool {
  constructor(rig, ink, max = 8) {
    super(rig.build(), { max, material: ink.solid, shadow: true }); this.rig = rig; this.group.visible = false; this.near = 0; this.mesh.visible = rig.idx.length > 0;
    const g = this.mesh.geometry, part = index => { const s = new THREE.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(index); s.boundingSphere = g.boundingSphere; return s; };
    this.shade.geometry = part(rig.lean);
    if (rig.glass.length) { const m = this.pane = new THREE.InstancedMesh(part(rig.glass), ink.clear, 1); m.instanceMatrix = this.mesh.instanceMatrix; m.frustumCulled = false; m.count = 0; m.renderOrder = 6; this.group.add(m); }
  }
  _swap(a, b) { if (a === b) return; const i = a._i, j = b._i; this.live[i] = b; b._i = i; this.live[j] = a; a._i = j; this._write(a); this._write(b); }
  /** From now on this copy has a shadow. The first `near` copies do. */
  ground(h) { if (h._i < this.near || h._i < 0) return; this._swap(h, this.live[this.near]); this.near++; this._count(); }
  remove(h) { if (h._i >= 0 && h._i < this.near) { this._swap(h, this.live[this.near - 1]); this.near--; } super.remove(h); }
  clear() { this.near = 0; super.clear(); }
  _count() { super._count(); this.shade.count = this.near; this.shade.visible = this.near > 0; if (this.pane) this.pane.count = this.live.length; this.group.visible = this.live.length > 0; }   // an empty cast costs no draw call
}

/** A curved sheet over a grid of A × B: fn(u, v) → { p, n, uv }. It faces whichever way its normals point. */
export function surface(k, A, B, fn, o = {}) {
  const V = [], T = [], w = B + 1; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) V.push({ g: 0, uv: [i / A, j / B], ...fn(i / A, j / B) });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], tri = (a, b, c) => { const P = V[a].p, u = sub(V[b].p, P), v = sub(V[c].p, P), n = V[a].n, d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; d < 0 ? T.push(a, c, b) : T.push(a, b, c); };
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * w + j, b = a + w; tri(a, a + 1, b + 1); tri(a, b + 1, b); } return k.add(V, T, o);
}
/** A damped spring, stepped with its exact solution, so a slow frame can never blow it up. */
export class Spring {
  constructor(hz = 3, damp = .25, x = 0) { this.w = hz * TAU; this.z = damp; this.x = x; this.v = 0; this.to = x; }
  kick(v) { this.v += v; return this; }
  step(dt, to = this.to) {
    this.to = to; const { w, z } = this, d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(d * dt), s = Math.sin(d * dt), a = this.x - to, b = (this.v + z * w * a) / d;
    this.x = to + e * (a * c + b * s); this.v = e * ((b * d - z * w * a) * c - (a * d + z * w * b) * s); return this.x;
  }
}
/** 0 → 1 → 0 over the time a..b, smoothly. */
export const pulse = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a));
/** A throw: height at time t of something that leaves the hand at 0 and is caught T later, peaking at h. */
export const toss = (t, T, h) => t <= 0 || t >= T ? 0 : 4 * h * (t / T) * (1 - t / T);
/** Shortest way round from angle a to b. */
export const turnTo = (a, b) => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
