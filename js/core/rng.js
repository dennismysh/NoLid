// Seeded randomness. Every subsystem gets its own stream, so that cosmetic randomness
// can never change the run itself: fork('pigeons') and fork('director') never touch each other.

export function hash32(str) {                         // cyrb-style string → uint32
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export const PHI = 0.6180339887498949;                // 1/φ, the "most irrational" step

export class Rng {                                    // sfc32
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.a = 0x9e3779b9 ^ this.seed; this.b = 0x243f6a88 ^ Math.imul(this.seed, 1597334677);
    this.c = 0xb7e15162 ^ Math.imul(this.seed, 3812015801); this.d = this.seed | 1;
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    this.a |= 0; this.b |= 0; this.c |= 0; this.d |= 0;
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  fork(name) { return new Rng(hash32(this.seed + ':' + name)); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }      // 0..n-1
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  weighted(items, w) {                                // w: item → weight
    let sum = 0; const ws = items.map(i => { const v = Math.max(0, w(i)); sum += v; return v; });
    let r = this.next() * sum;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  gauss() {                                           // standard normal
    let u = 0; while (u === 0) u = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.next());
  }
  cauchy() { return Math.tan(Math.PI * (this.next() - 0.5)); }   // Lorentzian, for Kuramoto frequencies
  levy(alpha = 1.5) {                                 // heavy-tailed step length ≥ 1
    let u = 0; while (u === 0) u = this.next();
    return Math.pow(u, -1 / alpha);
  }
}

// Smooth value noise in 1-D, deterministic from (seed, x).
export function noise1(seed, x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const h = n => { let k = Math.imul(n ^ seed, 374761393); k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  return h(i) * (1 - u) + h(i + 1) * u;
}

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (x, target, rate, dt) => target + (x - target) * Math.exp(-rate * dt);   // frame-rate independent
