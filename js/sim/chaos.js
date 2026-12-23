// Order into chaos (placeholder). See DESIGN.md for the real one.
export class Chaos {
  constructor(rng) { this.rng = rng; this.heat = 0; this.r = 2.9; this.x = .5; this.K = 3; this.order = 1; this.wind = 0; this.pink = 0; this.waltz = false; this.print = 0; this.phases = new Float32Array(48); }
  step(dt, ds, run) { const s = run.s; this.heat = 1 - Math.pow(1 + s / 900, -1.1); this.order = 1 - this.heat; for (let i = 0; i < 48; i++) this.phases[i] = run.beat * Math.PI * 2 + i * this.heat * 2; }
}
