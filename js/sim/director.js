// Decides what the city puts in your way (placeholder: simple random rows). See DESIGN.md for the real one.
import { encounter, pickup } from './run.js';
import { KINDS } from './kinds.js';
import { advanceBeats } from './pace.js';
export class Director {
  constructor(rng, run) { this.rng = rng; this.next = 46; this.scene = 'quiet'; }
  /** What kind of block is the n-th one? Known for any n, so the city can dress it in advance. */
  block(n) { return { n, scene: ['quiet', 'market', 'rush', 'works', 'parade', 'zoo'][n < 2 ? 0 : (n * 7) % 6], name: String(n + 1), heat: 0 }; }
  /** The proven safe line at distance s: { lane (float −1..1), act: 'run' | 'jump' | 'slide' }. The customer runs it, just ahead. */
  pathAt(s) { return { lane: 0, act: 'run' }; }
  step(dt, run) {
    while (this.next < run.s + 150) {
      const R = this.rng, heat = run.chaos.heat, ks = Object.values(KINDS).filter(k => k.heat <= heat + .05), k = R.pick(ks);
      const lane = k.span === 3 ? 0 : k.span === 2 ? (R.chance(.5) ? -.5 : .5) : R.int(3) - 1, m = R.pick(k.move);
      const w = m === 'oncoming' ? { k: .45 } : m === 'away' ? { k: .25 } : m === 'cross' ? { k: .16, dir: R.sign() } : m === 'drift' ? { lock: 9, pace: 6, legs: [[9, R.int(3) - 1], [24, R.int(3) - 1]] } : {};
      run.encounters.push(encounter({ kind: k.id, at: this.next, lane, m, w, seed: R.next() }));
      if (R.chance(.5)) { const l = R.int(3) - 1; for (let i = 0; i < 5; i++) run.pickups.push(pickup({ kind: 'bean', s: this.next + 4 + i * 1.5, lane: l })); }
      if (R.chance(.06)) run.pickups.push(pickup({ kind: R.pick(['pot', 'lid', 'donut']), s: this.next + 6, lane: R.int(3) - 1 }));
      this.next = advanceBeats(this.next, 2 - heat);
    }
  }
}
