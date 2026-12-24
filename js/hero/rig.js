// The barista's skeleton: where the joints are at rest, how bones hang together, and the reach of arms and legs.
//
// At rest the figure stands on y = 0, faces +z and lets its arms hang. Their left is +x; the right hand, −x, has the mug.
// A bone is a turn (q) and a place for its joint (p). A vertex belongs to one bone, or lies near a joint between two:
// then the two turns are blended and applied about the joint itself. A knee bends like a hose and never pinches.
import * as THREE from '../../vendor/three.min.js';

const V3 = THREE.Vector3, Quat = THREE.Quaternion;
const side = (L, sd) => (n, x, y, z = 0) => { L[n + (sd > 0 ? 'L' : 'R')] = [x * sd, y, z]; };

/** Joint positions at rest, metres. The order gives every bone its number. */
export const JOINTS = { hips: [0, .90, 0], chest: [0, 1.05, 0], head: [0, 1.42, -.005], hair: [0, 1.53, -.05], hat: [0, 1.67, -.02], bow: [0, 1.03, -.125], towelA: [.135, 1.0, -.085], towelB: [.14, .85, -.10], drop: [0, 0, 0] };
for (const sd of [1, -1]) {
  const j = side(JOINTS, sd);
  j('arm', .172, 1.335); j('fore', .172, 1.045); j('hand', .172, .775); j('finger', .172, .692); j('tip', .172, .656);
  j('thigh', .086, .87); j('shin', .086, .46, .004); j('foot', .086, .085); j('toe', .086, .022, .085);
  j('tailA', .014, 1.02, -.15); j('tailB', .024, .885, -.155); j('tailC', .034, .75, -.155);
}
export const BONE = Object.fromEntries(Object.keys(JOINTS).map((name, i) => [name, i]));
export const BONES = Object.keys(JOINTS).length;

// scratch: nothing here allocates while the game runs
const u = new V3(), w = new V3(), h = new V3(), x = new V3(), y = new V3(), z = new V3(), m = new THREE.Matrix4(), bent = new Quat(), FORWARD = new V3(0, 0, 1);

export class Rig {
  constructor() {
    this.q = new Float32Array(BONES * 4); this.p = new Float32Array(BONES * 4); this.j = new Float32Array(BONES * 3);
    this.all = Object.entries(JOINTS).map(([name, at], i) => { this.j.set(at, i * 3); return this[name] = { name, i, j: new V3(...at), p: new V3(...at), q: new Quat(), size: 1 }; });
    this.send();
  }
  /** Put a bone's joint where its parent carries it. (dx, dy, dz) shifts it, in the parent's frame. */
  hang(bone, parent, dx = 0, dy = 0, dz = 0) { bone.p.copy(bone.j).sub(parent.j); bone.p.x += dx; bone.p.y += dy; bone.p.z += dz; bone.p.applyQuaternion(parent.q).add(parent.p); return bone; }
  /** Bend a limb so that its end joint comes to `to`, the middle joint pointing toward `pole`.
   *  way: +1 for knees, −1 for elbows (which side of the joint is the front). If `to` is out of reach it is moved to where
   *  the limb can go, so the caller knows. The last bit of stretch is soft, or legs would snap straight. */
  reach(a, b, end, to, pole, way) {
    const A = a.j.distanceTo(b.j), B = b.j.distanceTo(end.j), full = (A + B) * .998, soft = full * .955;
    u.subVectors(to, a.p); let d = u.length() || 1e-6; u.multiplyScalar(1 / d);
    if (d > soft) d = soft + (full - soft) * (1 - Math.exp(-(d - soft) / (full - soft))); d = Math.max(d, Math.abs(A - B) + .05);
    to.copy(a.p).addScaledVector(u, d);
    const along = (A * A - B * B + d * d) / (2 * d), out = Math.sqrt(Math.max(0, A * A - along * along));
    w.copy(pole).addScaledVector(u, -pole.dot(u)); if (w.lengthSq() < 1e-8) w.set(0, 0, way); w.normalize();
    b.p.copy(a.p).addScaledVector(u, along).addScaledVector(w, out); end.p.copy(to);
    h.crossVectors(w, u).multiplyScalar(way);
    this.aim(a.q, y.subVectors(a.p, b.p), h); this.aim(b.q, y.subVectors(b.p, end.p), h);
  }
  /** The turn that lays a bone (which hangs along −y at rest) along −up, with its hinge along `hinge`. */
  aim(q, up, hinge) { up.normalize(); x.copy(hinge); z.crossVectors(x, up).normalize(); x.crossVectors(up, z); q.setFromRotationMatrix(m.makeBasis(x, up, z)); }
  /** Bend a finger joint: hangs from its parent and curls toward the palm. */
  finger(bone, parent, curl) { this.hang(bone, parent); bone.q.copy(parent.q).multiply(bent.setFromAxisAngle(FORWARD, curl)); }
  /** Copy the bones into the arrays the shader reads. */
  send() { for (const b of this.all) { b.q.toArray(this.q, b.i * 4); b.p.toArray(this.p, b.i * 4); this.p[b.i * 4 + 3] = b.size; } }
}

/** A damped spring that stays calm at any frame rate. w: stiffness in rad/s, z: damping (1 = no overshoot). */
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(target, w, z, dt) { const k = w * w * dt; this.v = (this.v + k * (target - this.x)) / (1 + 2 * z * w * dt + k * dt); this.x += this.v * dt; return this.x; }
  kick(v) { this.v += v; }
  set(x) { this.x = x; this.v = 0; }
}
