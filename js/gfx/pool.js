// Many copies of one geometry in one draw call. Copies live at a distance s along the street, not at a z:
// the pool converts. Call pool.scroll(runS) every frame; it also drops what is behind the runner.
import * as THREE from '../../vendor/three.min.js';
import { ink, shadowOf } from './material.js';
import { BEHIND } from '../config.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
let plain = null;

export class Pool {
  /** o: { max, material, shadow (bool), keep (metres behind before dropping) } */
  constructor(geometry, o = {}) {
    this.max = o.max || 64; this.keep = o.keep ?? BEHIND; this.live = []; this.base = 0;
    this.material = o.material || (plain ||= ink({ name: 'plain' }));
    const geo = geometry.clone(); this.dat = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.dat.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iDat', this.dat);
    this.mesh = new THREE.InstancedMesh(geo, this.material, this.max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group = new THREE.Group(); this.group.add(this.mesh);
    if (o.shadow) { this.shade = new THREE.InstancedMesh(geo, shadowOf(this.material), 1); this.shade.instanceMatrix = this.mesh.instanceMatrix; this.shade.frustumCulled = false; this.shade.count = 0; this.shade.renderOrder = 5; this.group.add(this.shade); }
    if (o.order) this.mesh.renderOrder = o.order;
  }
  /** Add a copy; returns a handle you may keep. o: { s, x, y, rx, ry, rz, sx, sy, sz, scale, seed, phase, a, b } */
  add(o) {
    if (this.live.length >= this.max) { const old = this.live[0]; this.remove(old); }
    const h = { x: 0, y: 0, s: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, seed: .5, phase: 0, a: 0, b: 0, ...o };
    if (o.scale != null) h.sx = h.sy = h.sz = o.scale;
    h._i = this.live.length; this.live.push(h); this._write(h); this._count(); return h;
  }
  /** Move or change a copy, e.g. pool.set(h, { x: 1, ry: .2 }). */
  set(h, o) { if (o) Object.assign(h, o); if (h._i >= 0) this._write(h); return h; }
  remove(h) {
    const i = h._i; if (i < 0 || i == null) return; const last = this.live.pop();
    if (last !== h) { this.live[i] = last; last._i = i; this._write(last); } h._i = -1; this._count();
  }
  clear() { this.live.forEach(h => h._i = -1); this.live.length = 0; this._count(); }
  scroll(runS) {
    for (let i = this.live.length - 1; i >= 0; i--) { const h = this.live[i]; if (h.s < runS - this.keep) { this.remove(h); h.gone = true; } }
    if (Math.abs(runS - this.base) > 600) { this.base = Math.round(runS); this.live.forEach(h => this._write(h)); }   // keep floats small
    this.group.position.z = runS - this.base;
  }
  _count() { this.mesh.count = this.live.length; if (this.shade) this.shade.count = this.live.length; }
  _write(h) {
    M.compose(P.set(h.x, h.y, -(h.s - this.base)), Q.setFromEuler(E.set(h.rx, h.ry, h.rz, 'YXZ')), S.set(h.sx, h.sy, h.sz));
    M.toArray(this.mesh.instanceMatrix.array, h._i * 16); this.mesh.instanceMatrix.needsUpdate = true;
    const d = this.dat.array, i = h._i * 4; d[i] = h.seed; d[i + 1] = h.phase; d[i + 2] = h.a; d[i + 3] = h.b; this.dat.needsUpdate = true;
  }
}

/** A single thing (not instanced) that you move yourself. Set .position.z to −metres ahead. */
export function solo(geometry, o = {}) {
  const mat = o.material || ink({ name: 'solo', flags: o.flags || 0 }), g = new THREE.Group(), mesh = new THREE.Mesh(geometry, mat); mesh.frustumCulled = false; g.add(mesh); g.mesh = mesh;
  if (o.shadow) { const s = new THREE.Mesh(geometry, shadowOf(mat)); s.frustumCulled = false; s.renderOrder = 5; g.add(s); g.shade = s; }
  return g;
}
