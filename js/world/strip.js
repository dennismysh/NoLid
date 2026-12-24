// A strip is one city block of street furniture, baked into a single mesh.
//
// The street wants sixty kinds of things and only a handful of draw calls. So each thing is modelled once (a Stamp:
// plain arrays made with Kit) and then stamped into the strip of its block: copied, moved, turned, given its own seed.
// The copying is spread over many frames, long before the block comes into view; nothing is allocated while running.
// Afterwards a whole block costs three draw calls: solid things, foliage, shadows.
import * as THREE from '../../vendor/three.min.js';
import { Kit } from '../gfx/kit.js';
import { shadowOf } from '../gfx/material.js';

/** Kit that sorts its triangles into three lists: solid things, foliage (drawn with ragged edges, see streetink.js),
 *  and what casts a shadow. Flat things and tiny things should not. */
export class Model extends Kit {
  constructor() { super(); this.casts = true; this.foliage = false; this.lists = { solid: [], leaf: [], dark: [] }; }
  /** Everything after shadow(false) casts none. */
  shadow(on) { this.casts = on; return this; }
  leaves(on) { this.foliage = on; return this; }
  add(verts, tris, o) {
    const n = this.idx.length, L = this.lists, to = this.foliage ? L.leaf : L.solid; super.add(verts, tris, o);
    for (let i = n; i < this.idx.length; i++) { to.push(this.idx[i]); if (this.casts) L.dark.push(this.idx[i]); }
    return this;
  }
}

const LISTS = ['solid', 'leaf', 'dark'];

/** A finished model, packed for copying. */
export class Stamp {
  constructor(k) {
    this.n = k.pos.length / 3; this.pos = new Float32Array(k.pos); this.nrm = new Float32Array(k.nrm); this.uv = new Float32Array(k.uv);
    this.dat = new Uint8Array(k.dat); this.lists = LISTS.map(l => new Uint16Array(k.lists[l]));
    this.col = new Uint8Array(k.col.length); for (let i = 0; i < k.col.length; i++) this.col[i] = Math.round(Math.min(1, k.col[i] * (i % 4 === 3 ? .5 : 1)) * 255);   // glow runs 0..2, so it is halved
  }
}

const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

export class Strip {
  /** materials: { solid, leaf } */
  constructor(materials, maxVerts = 30000, maxTris = [24000, 9000, 24000]) {
    this.max = maxVerts; this.group = new THREE.Group(); this.attrs = []; this.marks = [];
    const at = (name, A, size, norm) => { const b = new THREE.BufferAttribute(new A(maxVerts * size), size, norm); b.setUsage(THREE.DynamicDrawUsage); this.attrs.push(b); b.label = name; return b.array; };
    this.pos = at('position', Float32Array, 3); this.nrm = at('normal', Int8Array, 4, true); this.uv = at('uv', Float32Array, 2);
    this.col = at('aCol', Uint8Array, 4, true); this.dat = at('aDat', Uint8Array, 4, false); this.ins = at('aInst', Uint8Array, 4, true);
    // the three lists share their vertices and differ in which triangles they draw, and with what
    this.layers = LISTS.map((name, i) => {
      const g = new THREE.BufferGeometry(), index = new THREE.BufferAttribute(new Uint16Array(maxTris[i] * 3), 1); index.setUsage(THREE.DynamicDrawUsage); g.setIndex(index); this.attrs.forEach(b => g.setAttribute(b.label, b));
      const mesh = new THREE.Mesh(g, name === 'dark' ? shadowOf(materials.solid) : materials[name]); mesh.frustumCulled = false; mesh.renderOrder = name === 'dark' ? 5 : 0; this.group.add(mesh);
      return { g, index, mesh, n: 0 };
    });
    this.begin(0);
  }
  /** Forget everything and start again as the block that begins at distance s0. */
  begin(s0) { this.s0 = s0; this.nv = 0; for (const l of this.layers) l.n = 0; this.marks.length = 0; this.ready = false; this.group.visible = false; }

  /** Copy a stamp in. o: { s, x, y, rx, ry, rz, scale or sx sy sz, seed, osc (0..47: which oscillator it follows), a, b }.
   *  Must be called in order of s, near to far: that is what lets draw() cut off both ends. */
  stamp(st, o) {
    if (this.nv + st.n > this.max || this.layers.some((l, i) => l.n + st.lists[i].length > l.index.array.length)) return false;
    const k = o.scale ?? 1, sx = (o.sx ?? 1) * k, sy = (o.sy ?? 1) * k, sz = (o.sz ?? 1) * k;
    M.compose(P.set(o.x || 0, o.y || 0, this.s0 - o.s), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S.set(sx, sy, sz)); N.getNormalMatrix(M);
    const m = M.elements, q = N.elements, { pos, nrm, uv, col, dat, ins } = this, v0 = this.nv;
    const seed = Math.round((o.seed ?? .5) * 255), osc = o.osc || 0, a = Math.round((o.a || 0) * 255), b = Math.round((o.b || 0) * 255);
    for (let i = 0, j = v0; i < st.n; i++, j++) {
      const i3 = i * 3, j3 = j * 3, j4 = j * 4, x = st.pos[i3], y = st.pos[i3 + 1], z = st.pos[i3 + 2], u = st.nrm[i3], v = st.nrm[i3 + 1], w = st.nrm[i3 + 2];
      pos[j3] = m[0] * x + m[4] * y + m[8] * z + m[12]; pos[j3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; pos[j3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      const X = q[0] * u + q[3] * v + q[6] * w, Y = q[1] * u + q[4] * v + q[7] * w, Z = q[2] * u + q[5] * v + q[8] * w, L = 127 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      nrm[j4] = X * L; nrm[j4 + 1] = Y * L; nrm[j4 + 2] = Z * L;
      ins[j4] = seed; ins[j4 + 1] = osc; ins[j4 + 2] = a; ins[j4 + 3] = b;
    }
    uv.set(st.uv, v0 * 2); col.set(st.col, v0 * 4); dat.set(st.dat, v0 * 4); this.nv += st.n;
    const flip = sx * sy * sz < 0 ? 1 : 0;                                    // mirrored: turn the triangles round
    this.marks.push(o.s);
    for (let l = 0; l < 3; l++) { const L = this.layers[l], from = st.lists[l], to = L.index.array; let n = L.n; for (let i = 0; i < from.length; i += 3) { to[n] = v0 + from[i]; to[n + 1 + flip] = v0 + from[i + 1]; to[n + 2 - flip] = v0 + from[i + 2]; n += 3; } L.n = n; this.marks.push(n); }
    return true;
  }
  /** Hand the finished block to the graphics card. */
  finish() {
    const send = (b, n) => { b.clearUpdateRanges(); b.addUpdateRange(0, n); b.needsUpdate = true; };
    for (const b of this.attrs) send(b, this.nv * b.itemSize); for (const l of this.layers) send(l.index, l.n);
    this.ready = true;
  }
  /** Slide to where the runner is, and draw only what stands between `near` and `far` (shadows up to `dark`). */
  draw(runS, near, far, dark) {
    if (!this.ready) return;
    const m = this.marks; this.group.visible = true; this.group.position.z = runS - this.s0;
    for (let l = 0; l < 3; l++) {
      const L = this.layers[l], end = l === 2 ? dark : far; let a = 0, b = 0;
      for (let k = 0; k < m.length; k += 4) { if (m[k] < near) a = m[k + 1 + l]; if (m[k] < end) b = m[k + 1 + l]; }
      L.g.setDrawRange(a, Math.max(0, b - a)); L.mesh.visible = b > a;
    }
  }
}
