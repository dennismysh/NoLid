// Kit: builds one merged, painted geometry out of simple solids. Everything in the city is made with it.
//
//   const k = new Kit();
//   k.paint('#d9604a').box([1, .5, .4], { at: [0, .25, 0] });
//   k.paint('#fff4dc', { slot: SLOT.TOP }).cyl(.2, .25, .6, { at: [0, .8, 0], seg: 10 });
//   k.group({ at: [0, 1, 0], rot: [0, .4, 0] }, () => { … });     // nested transform
//   k.flex(w, limb)                                                 // tag the next solids for vertex animation
//   const geo = k.build();
//
// Ink lines: every face group gets its own line id, so a box shows its edges, a sphere only its outline.
// { one: true } gives a whole solid a single id (outline only). Solids are centred on `at`.
import * as THREE from '../../vendor/three.min.js';

export const SLOT = { NONE: 0, SKIN: 1, TOP: 2, BOTTOM: 3, HAIR: 4, SHOE: 5, BAG: 6, CAR: 7, AWNING: 8, WALL: 9, TRIM: 10, DOOR: 11, LEAF: 12, UMBRELLA: 13, SIGN: 14, PARTY: 15 };

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const matrix = (o = {}) => {
  const at = o.at || [0, 0, 0], r = o.rot || [0, 0, 0], s = o.scale == null ? [1, 1, 1] : typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale;
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')), new THREE.Vector3(...s));
};
const hex = c => { _c.set(c); return [_c.r, _c.g, _c.b]; };
THREE.ColorManagement.enabled = false;               // colours are painted, not simulated: what you type is what you see

export class Kit {
  constructor() {
    this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.dat = []; this.idx = [];
    this.stack = [new THREE.Matrix4()]; this.fid = 0;
    this.rgb = [1, 1, 1]; this.emis = 0; this.slot = 0; this.fade = null; this.fw = 0; this.limb = 0;
  }
  /** Set the paint. o.slot: recolour per instance from the swatch sheet (the hex then multiplies it; use '#fff').
   *  o.emis: 0..1 shines after dark, >1 shines always. o.fade: [bottom, top] brightness across each solid. */
  paint(c, o = {}) { this.rgb = hex(c); this.emis = o.emis || 0; this.slot = o.slot || 0; this.fade = o.fade || null; return this; }
  /** Tag following solids for vertex animation: weight 0..1 (or a function of the local point) and a limb code. */
  flex(weight = 0, limb = 0) { this.fw = weight; this.limb = limb; return this; }
  group(t, fn) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrix(t))); fn(this); this.stack.pop(); return this; }
  /** Run fn twice, the second time mirrored in x. fn receives side = 1, then −1. */
  mirror(fn) { fn(1); this.stack.push(this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1))); fn(-1); this.stack.pop(); return this; }

  /** Low-level: verts [{p,n,uv,g}], tris [a,b,c,…]; g is a face group number. */
  add(verts, tris, o = {}) {
    const M = _m.copy(this.stack[this.stack.length - 1]).multiply(matrix(o)), N = _n.getNormalMatrix(M), flip = M.determinant() < 0;
    const base = this.pos.length / 3, ids = new Map();
    let y0 = Infinity, y1 = -Infinity; if (this.fade) for (const v of verts) { y0 = Math.min(y0, v.p[1]); y1 = Math.max(y1, v.p[1]); }
    for (const v of verts) {
      const g = o.one ? 0 : (v.g || 0);
      if (!ids.has(g)) { this.fid = this.fid % 250 + 1; ids.set(g, this.fid); }
      _p.set(...v.p).applyMatrix4(M); this.pos.push(_p.x, _p.y, _p.z);
      const w = typeof this.fw === 'function' ? this.fw(_p.x, _p.y, _p.z) : this.fw;
      _p.set(...v.n).applyMatrix3(N).normalize(); this.nrm.push(_p.x, _p.y, _p.z);
      this.uv.push(...(v.uv || [0, 0]));
      const m = this.fade ? this.fade[0] + (this.fade[1] - this.fade[0]) * (y1 > y0 ? (v.p[1] - y0) / (y1 - y0) : 1) : 1;
      this.col.push(Math.min(1, this.rgb[0] * m), Math.min(1, this.rgb[1] * m), Math.min(1, this.rgb[2] * m), this.emis);
      this.dat.push(ids.get(g), this.slot, Math.max(0, Math.min(255, Math.round(w * 255))), this.limb);
    }
    for (let i = 0; i < tris.length; i += 3) flip ? this.idx.push(base + tris[i], base + tris[i + 2], base + tris[i + 1]) : this.idx.push(base + tris[i], base + tris[i + 1], base + tris[i + 2]);
    return this;
  }

  // ---- solids -------------------------------------------------------------------------------------------
  /** Box. o.taper: top scale [x, z] for tapered boxes. o.skip: faces to leave out, from 'px nx py ny pz nz'. */
  box([w, h, d], o = {}) {
    const x = w / 2, y = h / 2, z = d / 2, [tx, tz] = o.taper || [1, 1], V = [], T = [], skip = o.skip || '';
    const face = (name, a, b, c, e, g) => {
      if (skip.includes(name)) return;
      const u = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)), v = new THREE.Vector3().subVectors(new THREE.Vector3(...e), new THREE.Vector3(...a));
      const n = u.cross(v).normalize().toArray(), i = V.length;
      V.push({ p: a, n, uv: [0, 0], g }, { p: b, n, uv: [1, 0], g }, { p: c, n, uv: [1, 1], g }, { p: e, n, uv: [0, 1], g }); T.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const X = x * tx, Z = z * tz;
    face('pz', [-x, -y, z], [x, -y, z], [X, y, Z], [-X, y, Z], 0); face('nz', [x, -y, -z], [-x, -y, -z], [-X, y, -Z], [X, y, -Z], 1);
    face('px', [x, -y, z], [x, -y, -z], [X, y, -Z], [X, y, Z], 2); face('nx', [-x, -y, -z], [-x, -y, z], [-X, y, Z], [-X, y, -Z], 3);
    face('py', [-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], 4); face('ny', [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], 5);
    return this.add(V, T, o);
  }
  /** Box with rounded edges, outline only (soft things: bags, cushions, car bodies). */
  rbox([w, h, d], r = .08, o = {}) {
    const n = o.seg || 2, V = [], T = [], ix = Math.max(w / 2 - r, 0), iy = Math.max(h / 2 - r, 0), iz = Math.max(d / 2 - r, 0);
    const axes = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]], half = [w / 2, h / 2, d / 2], inn = [ix, iy, iz], cuts = [];
    for (let a = 0; a < 3; a++) { const c = []; for (let i = 0; i <= n; i++) c.push(-half[a] + (half[a] - inn[a]) * (i / n)); for (let i = 0; i <= n; i++) c.push(inn[a] + (half[a] - inn[a]) * (i / n)); cuts.push(c); }
    axes.forEach(([u, v, k, sgn], f) => {
      const cu = cuts[u], cv = cuts[v], b = V.length;
      for (let j = 0; j < cv.length; j++) for (let i = 0; i < cu.length; i++) {
        const p = [0, 0, 0]; p[u] = cu[i]; p[v] = cv[j]; p[k] = sgn * half[k];
        const c = p.map((x, a) => Math.max(-inn[a], Math.min(inn[a], x))); let q = p.map((x, a) => x - c[a]); const L = Math.hypot(...q) || 1; q = q.map(x => x / L);
        V.push({ p: c.map((x, a) => x + q[a] * r), n: q, uv: [i / (cu.length - 1), j / (cv.length - 1)], g: o.faces ? f : 0 });
      }
      const W = cu.length, right = new THREE.Vector3(), up = new THREE.Vector3(); right.setComponent(u, 1); up.setComponent(v, 1); const pos = right.cross(up).getComponent(k) * sgn > 0;
      for (let j = 0; j < cv.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = b + j * W + i, c = a + 1, e = a + W, g = e + 1; pos ? T.push(a, c, g, a, g, e) : T.push(a, g, c, a, e, g); }
    });
    return this.add(V, T, o);
  }
  /** Turned solid from a profile [[radius, y], …] listed bottom to top. o.arc: radians of sweep. o.creases: sharp profile corners with a line at each. */
  lathe(profile, o = {}) {
    const seg = o.seg || 12, V = [], T = [], arc = o.arc || Math.PI * 2, a0 = o.start || 0, P = profile;
    const nrm = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dy / L, -dx / L]; };
    const ring = (r, y, n, g) => { const b = V.length; for (let i = 0; i <= seg; i++) { const t = a0 + arc * i / seg, c = Math.cos(t), s = Math.sin(t); V.push({ p: [r * c, y, r * s], n: [n[0] * c, n[1], n[0] * s], uv: [i / seg, y], g }); } return b; };
    const strip = (a, b) => { for (let i = 0; i < seg; i++) T.push(a + i, b + i, b + i + 1, a + i, b + i + 1, a + i + 1); };
    if (o.creases) for (let j = 0; j < P.length - 1; j++) { const dx = P[j + 1][0] - P[j][0], dy = P[j + 1][1] - P[j][1], L = Math.hypot(dx, dy) || 1, n = [dy / L, -dx / L]; strip(ring(P[j][0], P[j][1], n, j), ring(P[j + 1][0], P[j + 1][1], n, j)); }
    else { const rows = P.map((p, i) => ring(p[0], p[1], nrm(i), 0)); for (let j = 0; j < rows.length - 1; j++) strip(rows[j], rows[j + 1]); }
    return this.add(V, T, o);
  }
  /** Cylinder or cone: bottom radius, top radius, height. */
  cyl(r0, r1, h, o = {}) {
    const seg = o.seg || 12, V = [], T = [], y = h / 2, sl = (r0 - r1) / h, L = Math.hypot(1, sl);
    for (let i = 0; i <= seg; i++) { const t = 2 * Math.PI * i / seg, c = Math.cos(t), s = Math.sin(t), n = [c / L, sl / L, s / L]; V.push({ p: [r0 * c, -y, r0 * s], n, uv: [i / seg, 0], g: 0 }, { p: [r1 * c, y, r1 * s], n, uv: [i / seg, 1], g: 0 }); }
    for (let i = 0; i < seg; i++) { const a = i * 2; T.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const cap = (r, yy, ny, g) => { if (r < 1e-4 || o.open) return; const b = V.length; V.push({ p: [0, yy, 0], n: [0, ny, 0], uv: [.5, .5], g }); for (let i = 0; i <= seg; i++) { const t = 2 * Math.PI * i / seg; V.push({ p: [r * Math.cos(t), yy, r * Math.sin(t)], n: [0, ny, 0], uv: [.5 + Math.cos(t) / 2, .5 + Math.sin(t) / 2], g }); } for (let i = 0; i < seg; i++) ny > 0 ? T.push(b, b + i + 2, b + i + 1) : T.push(b, b + i + 1, b + i + 2); };
    cap(r1, y, 1, 1); cap(r0, -y, -1, 2);
    return this.add(V, T, o);
  }
  /** Ball or ellipsoid: r is a number or [rx, ry, rz]. o.cut: keep only the top part, 0..1 of the height. */
  ball(r, o = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r, W = o.seg || 12, H = o.rings || Math.max(5, Math.round(W * .6)), V = [], T = [], a1 = Math.PI * (o.cut ?? 1);
    for (let j = 0; j <= H; j++) { const a = a1 * j / H, y = Math.cos(a), q = Math.sin(a); for (let i = 0; i <= W; i++) { const t = 2 * Math.PI * i / W, x = q * Math.cos(t), z = q * Math.sin(t); const n = [x / rx, y / ry, z / rz], L = Math.hypot(...n) || 1; V.push({ p: [x * rx, y * ry, z * rz], n: n.map(v => v / L), uv: [i / W, 1 - j / H], g: 0 }); } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; T.push(a, a + 1, b + 1, a, b + 1, b); }
    return this.add(V, T, o);
  }
  /** Capsule along y: radius, length between the two cap centres. r may be [bottom, top]. */
  pill(r, len, o = {}) {
    const [a, b] = Array.isArray(r) ? r : [r, r], P = [], n = o.rings || 4;
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + Math.PI / 2 * i / n; P.push([a * Math.cos(t), -len / 2 + a * Math.sin(t)]); }
    for (let i = 0; i <= n; i++) { const t = Math.PI / 2 * i / n; P.push([b * Math.cos(t), len / 2 + b * Math.sin(t)]); }
    return this.lathe(P, { seg: 10, ...o });
  }
  /** Ring: main radius, tube radius. Lies flat (axis y). o.arc for part of a ring. */
  torus(R, r, o = {}) {
    const A = o.seg || 16, B = o.tube || 8, V = [], T = [], arc = o.arc || Math.PI * 2;
    for (let i = 0; i <= A; i++) { const t = arc * i / A, c = Math.cos(t), s = Math.sin(t); for (let j = 0; j <= B; j++) { const u = 2 * Math.PI * j / B, q = R + r * Math.cos(u); V.push({ p: [q * c, r * Math.sin(u), q * s], n: [Math.cos(u) * c, Math.sin(u), Math.cos(u) * s], uv: [i / A, j / B], g: 0 }); } }
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; T.push(a, a + 1, b + 1, a, b + 1, b); }
    return this.add(V, T, o);
  }
  /** Tube through points [[x,y,z], …] (smoothed unless o.sharp). r is a number or a function of t in 0..1. */
  tube(points, r = .03, o = {}) {
    const n = o.seg || Math.max(4, points.length * 4), B = o.sides || 6, V = [], T = [], pts = points.map(p => new THREE.Vector3(...p));
    const curve = o.sharp ? null : new THREE.CatmullRomCurve3(pts, !!o.closed, 'centripetal'), at = t => curve ? curve.getPoint(t) : pts[Math.min(pts.length - 1, Math.round(t * (pts.length - 1)))].clone();
    const N = o.sharp ? pts.length - 1 : n; let up = new THREE.Vector3(.123, 1, .217).normalize();
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = at(t), d = at(Math.min(1, t + 1 / N)).sub(at(Math.max(0, t - 1 / N))).normalize(), sx = new THREE.Vector3().crossVectors(d, up).normalize(); up = new THREE.Vector3().crossVectors(sx, d).normalize();
      const rr = typeof r === 'function' ? r(t) : r;
      for (let j = 0; j <= B; j++) { const u = 2 * Math.PI * j / B, q = sx.clone().multiplyScalar(Math.cos(u)).addScaledVector(up, Math.sin(u)); V.push({ p: p.clone().addScaledVector(q, rr).toArray(), n: q.toArray(), uv: [t, j / B], g: 0 }); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; T.push(a, b, b + 1, a, b + 1, a + 1); }
    return this.add(V, T, o);
  }
  /** Flat outline [[x,y], …] (counter-clockwise) given thickness d along z. o.holes: more outlines. */
  slab(outline, d = .05, o = {}) {
    const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(...p))); (o.holes || []).forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))));
    const { shape, holes } = sh.extractPoints(1), tri = THREE.ShapeUtils.triangulateShape(shape, holes), all = shape.concat(...holes), V = [], T = [], z = d / 2;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; all.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    [[z, 1], [-z, -1]].forEach(([zz, s], f) => { if (d === 0 && f) return; const b = V.length; all.forEach(p => V.push({ p: [p.x, p.y, zz], n: [0, 0, s], uv: [(p.x - x0) / (x1 - x0 || 1), (p.y - y0) / (y1 - y0 || 1)], g: f })); tri.forEach(([a, c, e]) => s > 0 ? T.push(b + a, b + c, b + e) : T.push(b + a, b + e, b + c)); });
    if (d > 0) [shape, ...holes].forEach((ring, k) => { const area = THREE.ShapeUtils.area(ring), sgn = (area > 0 ? 1 : -1) * 1; for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length], dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, n = [sgn * dy / L, -sgn * dx / L, 0], b = V.length, g = o.facets ? 2 + i + k * 50 : 2; V.push({ p: [a.x, a.y, z], n, g }, { p: [a.x, a.y, -z], n, g }, { p: [c.x, c.y, -z], n, g }, { p: [c.x, c.y, z], n, g }); area > 0 ? T.push(b, b + 1, b + 2, b, b + 2, b + 3) : T.push(b, b + 2, b + 1, b, b + 3, b + 2); } });
    return this.add(V, T, o);
  }
  /** Upright rectangle facing +z (toward the runner's camera), uv 0..1. */
  card([w, h], o = {}) { const x = w / 2, y = h / 2, n = [0, 0, 1]; return this.add([{ p: [-x, -y, 0], n, uv: [0, 0] }, { p: [x, -y, 0], n, uv: [1, 0] }, { p: [x, y, 0], n, uv: [1, 1] }, { p: [-x, y, 0], n, uv: [0, 1] }], [0, 1, 2, 0, 2, 3], o); }
  /** Flat rectangle on the ground (facing up), w along x, d along z. */
  mat([w, d], o = {}) { return this.card([w, d], { ...o, rot: [-Math.PI / 2, (o.rot || [0, 0, 0])[1], 0] }); }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const c = new Float32Array(this.col); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4));   // float: emissive may exceed 1
    g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(this.dat), 4, false));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    return g;
  }
  get triangles() { return this.idx.length / 3; }
}
