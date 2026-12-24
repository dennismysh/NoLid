// A mug and a donut are the same surface: one hole each. This builds a single genus-1 grid (u around the ring,
// v around the tube) that has both shapes at once, so the vertex shader can slide between them.
//
// The donut is easy: u and v are its two angles. For the mug, u runs through the handle and then through the cup.
// The handle is a tube, so v goes round it. The cup is a sphere (pushed in from the top) with two small discs cut
// out where the handle joins. To carry the grid across it, lay the sphere flat by stereographic projection and
// apply the Möbius map w = (z − p1) / (z − p2), which sends one joint to 0 and the other to infinity. In between,
// log w has straight grid lines: its real part runs from joint to joint (u), its imaginary part goes round them (v).
// Every point of the mug gets exactly one point of the donut. The handle's hole becomes the donut's hole.
import * as THREE from '../../vendor/three.min.js';

/** The mug, in metres. Shared with mug.js. Radii at the foot and at the rim. */
export const CUP = { R0: .128, R1: .150, H: .30, r0: .108, r1: .130, floor: .036, rim: .30 };
/** The donut that replaces it: centre, ring radius, tube radius. Its hole looks along z. */
export const RING = { x: .024, y: .158, R: .128, r: .073 };

const CUPS = 72, HANDLE = 22, AROUND = 64;                       // rows across the cup, rows along the handle, points around
const JOINT = { lo: .072, hi: .238 };                            // heights where the handle meets the wall
const lerp = (a, b, t) => a + (b - a) * t;

// The cup's profile from the middle of its underside, out, up the wall, over the rim and down inside.
const PROFILE = [[0, 0], [.112, 0], [.128, .014], [.150, .291], [.146, .300], [.134, .300], [.130, .291], [.108, .044], [.098, .036], [0, .036]];
const LEN = PROFILE.reduce((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p[0] - PROFILE[i - 1][0], p[1] - PROFILE[i - 1][1]) : 0); return a; }, []);
const TOTAL = LEN[LEN.length - 1];
const profile = s => { let i = 1; while (i < LEN.length - 1 && LEN[i] < s) i++; const t = (s - LEN[i - 1]) / (LEN[i] - LEN[i - 1]); return [lerp(PROFILE[i - 1][0], PROFILE[i][0], t), lerp(PROFILE[i - 1][1], PROFILE[i][1], t)]; };
const wallAt = y => LEN[2] + (y - PROFILE[2][1]) / (PROFILE[3][1] - PROFILE[2][1]) * (LEN[3] - LEN[2]);      // distance along the profile at height y on the outside

/** Point of the cup for grid coordinates: a from −1 (lower joint) to 1 (upper joint), b from −1 to 1 around them (0 = far side). */
function cupPoint(a, b, cell) {
  const colat = s => Math.PI * s / TOTAL, c1 = colat(wallAt(JOINT.lo)), c2 = colat(wallAt(JOINT.hi)), mid = (c1 + c2) / 2, half = Math.tan((c2 - c1) / 4);
  const dense = (t, k) => k * t + (1 - k) * t * t * t;            // more rows on the far side, which is most of the cup
  const rho = REACH * dense(a, .24), psi = Math.PI * dense(b, .30);
  // inverse of log((z − p1)/(z − p2)) with the joints at ∓half on the real axis
  const e = Math.exp(rho), wr = e * Math.cos(psi), wi = e * Math.sin(psi), dr = 1 - wr, di = -wi, m = dr * dr + di * di;
  let zr, zi, far = m < 1e-12; if (!far) { const nr = 1 + wr, ni = wi; zr = -half * (nr * dr + ni * di) / m; zi = half * (ni * dr - nr * di) / m; }
  // back onto the sphere (looking at it from the point midway between the joints), then to the cup's own latitude and longitude
  let X, Y, Zz; if (far) { X = -1; Y = 0; Zz = 0; } else { const q = zr * zr + zi * zi; X = (1 - q) / (1 + q); Y = 2 * zr / (1 + q); Zz = 2 * zi / (1 + q); }
  const lat = Math.PI / 2 - mid, cs = Math.cos(lat), sn = Math.sin(lat);         // tilt the midpoint back to its place on the wall
  const x = X * cs + Y * sn, y = -X * sn + Y * cs, th = Math.atan2(Zz, x); let s = Math.acos(Math.max(-1, Math.min(1, -y))) / Math.PI * TOTAL;
  for (const i of [2, 3, 4, 5, 6]) if (Math.abs(s - LEN[i]) < cell) { s = LEN[i]; break; }      // rows that nearly meet an edge are pulled onto it, so rim and foot stay crisp
  const [r, h] = profile(s); return { p: [r * Math.cos(th), h, r * Math.sin(th)], inside: s > LEN[5] - 1e-6 ? 1 : 0 };
}
const REACH = 1.72;                                               // how close to the joints the cup's rows go

/** The two shapes on one grid. Attributes: position and normal (mug), aPos2 and aNrm2 (donut), uv = (u, v) in turns, aDat.w = 1 inside the cup. */
export function buildMorph() {
  const rows = CUPS + HANDLE, cols = AROUND, n = (rows + 1) * (cols + 1), mug = [], ring = [], uv = [], dat = new Uint8Array(n * 4), col = new Float32Array(n * 4).fill(1);
  const hx = .206, hy = (JOINT.lo + JOINT.hi) / 2, span = (JOINT.hi - JOINT.lo) / 2, spread = 105;     // the handle's middle; the donut's ring gives it this many degrees
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const b = -1 + 2 * j / cols, k = (i * (cols + 1) + j); let p, inside = 0, turn;
    const psi = Math.PI * (.30 * b + .70 * b * b * b);
    if (i <= CUPS) { const a = -1 + 2 * i / CUPS, q = cupPoint(a, b, .0075); p = q.p; inside = q.inside; turn = -(spread / 2) - (360 - spread) * i / CUPS; }
    else {                                                        // the handle: out from the upper joint, round, and back in at the lower one
      const t = (i - CUPS) / HANDLE, ang = Math.PI / 2 - Math.PI * t, sq = v => Math.sign(v) * Math.pow(Math.abs(v), .72);
      const c = [lerp(.140, .238, Math.max(0, sq(Math.cos(ang)))), hy + span * sq(Math.sin(ang)) * .97], flare = 1 + .55 * Math.pow(Math.abs(2 * t - 1), 7), out = [Math.cos(ang), Math.sin(ang)], rr = .0245 * flare;
      p = [c[0] + out[0] * rr * Math.cos(psi), c[1] + out[1] * rr * Math.cos(psi), rr * 1.12 * Math.sin(psi)]; turn = -(360 - spread / 2) - spread * t;
      if (i === rows) p = cupPoint(-1, b, 0).p;                   // the last row is the first row again
    }
    mug.push(...p);
    const A = turn * Math.PI / 180, q = RING.R + RING.r * Math.cos(psi); ring.push(RING.x + q * Math.cos(A), RING.y + q * Math.sin(A), RING.r * Math.sin(psi));
    uv.push(((-turn / 360) % 1 + 1) % 1, psi / (2 * Math.PI)); dat[k * 4] = 1; dat[k * 4 + 3] = inside;
  }
  const idx = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const nrm = smoothNormals(mug, idx, rows, cols), nr2 = smoothNormals(ring, idx, rows, cols);
  const g = new THREE.BufferGeometry(), f3 = a => new THREE.Float32BufferAttribute(a, 3);
  g.setAttribute('position', f3(mug)); g.setAttribute('normal', f3(nrm)); g.setAttribute('aPos2', f3(ring)); g.setAttribute('aNrm2', f3(nr2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g;
}

/** Area-weighted normals, joined across both seams of the torus. */
function smoothNormals(p, idx, rows, cols) {
  const n = new Float64Array(p.length), W = cols + 1;
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
  const join = (a, b) => { for (let k = 0; k < 3; k++) { const s = n[a * 3 + k] + n[b * 3 + k]; n[a * 3 + k] = n[b * 3 + k] = s; } };
  for (let i = 0; i <= rows; i++) join(i * W, i * W + cols); for (let j = 0; j <= cols; j++) join(j, rows * W + j);
  const out = []; for (let i = 0; i < n.length; i += 3) { const L = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; out.push(n[i] / L, n[i + 1] / L, n[i + 2] / L); } return out;
}
