// PropKit: the Kit, plus what street hardware needs on top of it.
//
//   k.part({ move: MOVE.FLY, at: hinge, v: [1, 4, .8], rnd: .3 }, () => { … });   // solids that move as one
//   k.only(1, 3, () => { … });                                                    // only on variant 1 of 3
//   k.paint('#fff', { slot: SLOT.CAR, as: PAINT.STRIPE, arg: .3 })                  // more than a flat colour
//   k.sign('taxi', [.5, .16], { at })                                               // lettering from the sheet
//   new Shell([[y, half width, front z, back z], …], power)                         // a smooth body with panes on it
import * as THREE from '../../vendor/three.min.js';
import { Kit, SLOT } from '../gfx/kit.js';
import { MOVE, OWN_C, PAINT, atlas } from './hw-ink.js';

const ownC = new Set(OWN_C.map(m => MOVE[m]));

/** Colours that are always the same. Everything that should vary between copies uses the swatch sheet (SLOT). */
export const C = {
  cream: '#fff3dc', coral: '#f2664f', cone: '#ff7f3f', marigold: '#f8b13e', teal: '#3f9d95', sky: '#8ec3d8', plum: '#5d4a78', navy: '#3f4a7c', rose: '#e58fa6',
  steel: '#a9aeca', iron: '#625f86', rubber: '#3d3756', wood: '#e0a76b', oak: '#b97f52', cardboard: '#dcae78', clay: '#c96f4d', leaf: '#6fa56a', soil: '#8a6a63', brass: '#e8b24a',
  orange: '#ff9d35', glass: '#5d6f94', ink: '#3a2c4e', hat: '#f7c33b', hivis: '#ff8a4a',
};

export class PropKit extends Kit {
  constructor() { super(); this.hinges = []; this.args = []; this.at = [0, 0, 0, 0]; this.v = [0, 0, 0]; this.pick = 0; this.tone = 0; this.loose = 0; }
  /** As Kit.paint, plus o.as: a PAINT, and o.arg: its argument. */
  paint(c, o = {}) { this.tone = o.arg || 0; return super.paint(c, { ...o, slot: (o.slot || 0) + 16 * (o.as || 0) }); }
  add(verts, tris, o) {
    const own = ownC.has(this.limb), arg = own ? this.v : [this.v[0], this.v[1], this.tone || this.v[2]]; this.fw = own ? this.tone / 8 : this.loose;
    super.add(verts, tris, o); for (let i = this.hinges.length / 4, n = this.pos.length / 3; i < n; i++) { this.hinges.push(...this.at); this.args.push(...arg, this.pick); }
    return this;
  }
  /** Solids that move together. o: { move, at (hinge), v: [a, b, c], rnd (its random number; also shifts swatch colours), flex } */
  part(o, fn) {
    const old = [this.at, this.v, this.limb, this.loose], h = new THREE.Vector3(...(o.at || [0, 0, 0])).applyMatrix4(this.stack[this.stack.length - 1]);
    this.at = [h.x, h.y, h.z, o.rnd || 0]; this.v = [0, 0, 0].map((_, i) => o.v?.[i] || 0); this.limb = o.move || 0; this.loose = o.flex || 0; fn(this);
    [this.at, this.v, this.limb, this.loose] = old; return this;
  }
  /** Solids that exist only on variant i of n (see variantOf in hw-ink.js). */
  only(i, n, fn) { const old = this.pick; this.pick = n + i / 16; fn(this); this.pick = old; return this; }

  /** Whatever fn adds (with uv 0..1) shows a drawing from the sheet instead. The current paint is the background. */
  print(name, fn, as = PAINT.PRINT) {
    const a = atlas.at[name], from = this.uv.length, old = [this.slot, this.tone]; this.slot = this.slot % 16 + 16 * as; this.tone = a.n > 1 ? a.n + a.step : 0; fn(this);
    for (let i = from; i < this.uv.length; i += 2) { this.uv[i] = a.u + this.uv[i] * a.w; this.uv[i + 1] = a.v + this.uv[i + 1] * a.h; }
    [this.slot, this.tone] = old; return this;
  }
  sign(name, size, o) { return this.print(name, () => this.card(size, o)); }

  /** A card with enough creases to flutter. o.warp: (x, y) → [x, y] bends its outline. */
  cloth([w, h], [nx, ny], o = {}) {
    const V = [], T = [], warp = o.warp || ((x, y) => [x, y]); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V.push({ p: [...warp((i / nx - .5) * w, (j / ny - .5) * h), 0], n: [0, 0, 1], uv: [i / nx, j / ny] });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; T.push(a, a + 1, b + 1, a, b + 1, b); }
    return this.add(V, T, o);
  }
  /** Rework the uv of whatever fn adds. */
  remap(map, fn) { const from = this.uv.length; fn(this); for (let i = from; i < this.uv.length; i += 2) [this.uv[i], this.uv[i + 1]] = map(this.uv[i], this.uv[i + 1]); return this; }
  /** A wheel standing at x, z on the road. */
  wheel(R, W, x, z, seg = 14) { return this.part({ move: MOVE.WHEEL, at: [x, R, z] }, () => this.paint(C.rubber, { as: PAINT.TYRE, arg: R }).cyl(R, R, W, { at: [x, R, z], rot: [0, 0, Math.PI / 2], seg })); }
  /** An orange (or a lemon). Only the half you can see. */
  fruit(x, y, z, r, rnd, v, colour = C.orange) { return this.part({ move: MOVE.FLY, at: [x, y, z], rnd, v }, () => this.paint(colour, { as: PAINT.FRUIT }).ball(r, { at: [x, y, z], rot: [.75, 0, 0], cut: .62, seg: 7, rings: 3 })); }
  /** A box tube between two points: legs, struts, poles. */
  bar(a, b, r, o = {}) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), 'YXZ'), at = A.addScaledVector(d, L / 2).toArray();
    return o.square ? this.box([r * 2, L, r * 2], { one: true, ...o, at, rot: [e.x, e.y, e.z] }) : this.cyl(r, o.r1 ?? r, L, { seg: 6, ...o, at, rot: [e.x, e.y, e.z] });
  }

  /** Somebody from the chest up, for cabs and manholes: the same face as everyone else in the city (people.js).
   *  y is the height of the middle of the head. duck: how far they drop when the thing is hit. */
  worker(y, o = {}) {
    const duck = o.duck || 0, head = share => ({ move: MOVE.LOOK, at: [0, y - .04, 0], v: [share, share * .5, duck] });
    this.part({ move: MOVE.DUCK, v: [duck] }, () => {
      this.paint(o.vest || C.hivis).lathe([[.19, -.62], [.2, -.45], [.185, -.28], [.07, -.2], [.05, -.12]], { at: [0, y, 0], seg: 12, scale: [1.05, 1, .8] });
      this.paint(C.cream).box([.385, .05, .30], { at: [0, y - .44, 0], one: true });
    });
    this.part(head(.8), () => {
      this.paint('#fff', { slot: SLOT.SKIN }).ball([.142, .165, .15], { at: [0, y, 0], seg: 12 }).ball(.028, { at: [0, y - .02, .15], seg: 6 });
      this.paint(C.hat).ball([.17, .155, .185], { at: [0, y + .055, 0], cut: .5, seg: 12 }).cyl(.2, .2, .022, { at: [0, y + .06, .03], seg: 14 }).rbox([.05, .06, .3], .02, { at: [0, y + .19, 0], seg: 1 });
    });
    this.part(head(.95), () => this.paint('#2a2036').mirror(() => this.ball([.018, .026, .01], { at: [.054, y + .012, .135], seg: 6, rings: 4 })));
    return this;
  }

  build() { const g = super.build(); g.setAttribute('aHinge', new THREE.Float32BufferAttribute(this.hinges, 4)); g.setAttribute('aArg', new THREE.Float32BufferAttribute(this.args, 4)); return g; }
}

/** A smooth closed body drawn like a contour map: horizontal slices [y, half width, front z, back z], bottom to top.
 *  Each slice is a superellipse: power 2 is an oval, 4 a car, 9 a bus. Windows, doors, lamps and stripes are
 *  "panes": patches of the same surface lifted a few millimetres, so they always follow it exactly. */
export class Shell {
  constructor(slices, power = 4) {
    this.e = power; this.y = slices.map(s => s[0]); const col = f => { const v = slices.map(f), y = this.y, n = v.length, d = v.slice(1).map((q, i) => (q - v[i]) / (y[i + 1] - y[i]));
      return { v, m: v.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])) }; };   // monotone cubic: smooth, never overshoots
    this.w = col(s => s[1]); this.l = col(s => (s[2] - s[3]) / 2); this.c = col(s => (s[2] + s[3]) / 2);
  }
  _at(f, y) {                                              // [value, slope] of one column at height y
    const Y = this.y; let i = 0; while (i < Y.length - 2 && y > Y[i + 1]) i++; const h = Y[i + 1] - Y[i], t = Math.min(1, Math.max(0, (y - Y[i]) / h)), a = f.v[i], b = f.v[i + 1], p = f.m[i] * h, q = f.m[i + 1] * h;
    return [a + t * (p + t * (3 * (b - a) - 2 * p - q + t * (2 * (a - b) + p + q))), (p + t * (2 * (3 * (b - a) - 2 * p - q) + t * 3 * (2 * (a - b) + p + q))) / h];
  }
  /** Surface point: kind 'side' (u = z) or 'end' (u = x), sign ±1 for right/left or front/back. */
  point(kind, sign, u, y, lift = 0) {
    const [w, dw] = this._at(this.w, y), [l, dl] = this._at(this.l, y), [c, dc] = this._at(this.c, y), e = this.e, rest = v => (1 - Math.min(1, Math.abs(v)) ** e) ** (1 / e);
    const a = kind === 'side' ? sign * rest((u - c) / l) : u / w, b = kind === 'side' ? (u - c) / l : sign * rest(u / w), A = Math.abs(a) ** (e - 1) * Math.sign(a), B = Math.abs(b) ** (e - 1) * Math.sign(b);
    const n = new THREE.Vector3(A / w, -(A * a * dw / w + B * b * dl / l + B * dc / l), B / l).normalize(); return { p: [a * w + n.x * lift, y + n.y * lift, c + b * l + n.z * lift], n: n.toArray() };
  }
  /** The body itself. o.up: steps between slices. o.long: extra ribs along the sides, for things that must bend with the street. */
  skin(k, o = {}) {
    const f = .5 ** (1 / this.e), ease = [0, .5, .8, .94, 1], half = o.long ? [0, .2, .4, .6, .8, .94, 1] : ease, full = h => [...h.slice(1).reverse().map(v => -v), ...h].map(v => v * f), S = full(half), E = full(ease), V = [], T = [], ys = []; let N = 0;
    this.y.forEach((y, i) => { const n = i ? o.up || 2 : 1; for (let j = 1; j <= n; j++) ys.push(i ? this.y[i - 1] + (y - this.y[i - 1]) * j / n : y); });
    ys.forEach((y, j) => {
      const [l] = this._at(this.l, y), [c] = this._at(this.c, y), [w] = this._at(this.w, y), row = [...S.slice(0, -1).map(v => this.point('side', 1, c + v * l, y)), ...E.slice(1).reverse().map(v => this.point('end', 1, v * w, y)), ...S.slice(1).reverse().map(v => this.point('side', -1, c + v * l, y)), ...E.slice(0, -1).map(v => this.point('end', -1, v * w, y))];
      row.push(row[0]); N = row.length; row.forEach((q, i) => V.push({ ...q, uv: [i / N, y] })); if (j) for (let i = 0; i < N - 1; i++) { const a = (j - 1) * N + i, b = a + 1, d = a + N; T.push(a, d, d + 1, a, d + 1, b); }
    });
    for (const [j, up] of [[0, -1], [ys.length - 1, 1]]) {                    // floor and roof
      const b = V.length; V.push({ p: [0, ys[j], this._at(this.c, ys[j])[0]], n: [0, up, 0] }); for (let i = 0; i < N; i++) V.push({ p: V[j * N + i].p, n: [0, up, 0] });
      for (let i = 1; i < N; i++) up > 0 ? T.push(b, b + i + 1, b + i) : T.push(b, b + i, b + i + 1);
    }
    k.add(V, T, { one: true }); return this;
  }
  /** A patch of the surface, with rounded corners. u and v are ranges in metres; u may be [[bottom, top], [bottom, top]] for
   *  slanted posts. Give u in reading order for lettering. o: { n: [columns, rows], round (power; 99 = square), lift } */
  pane(k, kind, sign, [u0, u1], [v0, v1], o = {}) {
    const [nx, ny] = o.n || [4, 3], r = o.round || 5, V = [], T = [], lean = (q, t) => Array.isArray(q) ? q[0] + (q[1] - q[0]) * t : q;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      let a = i / nx * 2 - 1, b = j / ny * 2 - 1; const m = Math.max(Math.abs(a), Math.abs(b)), uv = [(a + 1) / 2, (b + 1) / 2]; if (m > 0 && r < 50) { const s = m / (Math.abs(a) ** r + Math.abs(b) ** r) ** (1 / r); a *= s; b *= s; }
      const t = (b + 1) / 2, A = lean(u0, t), B = lean(u1, t); V.push({ ...this.point(kind, sign, A + (B - A) * (a + 1) / 2, v0 + (v1 - v0) * t, o.lift ?? .008), uv });
    }
    const p = i => new THREE.Vector3(...V[i].p), mid = Math.floor(ny / 2) * (nx + 1) + Math.floor(nx / 2), ccw = p(mid + 1).sub(p(mid)).cross(p(mid + nx + 1).sub(p(mid))).dot(new THREE.Vector3(...V[mid].n)) > 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1; ccw ? T.push(a, b, c, a, c, d) : T.push(a, c, b, a, d, c); }
    k.add(V, T, { one: true }); return this;
  }
}
