// The blocks of the city: which scene each one is, and what the sign on the corner says.
import { lerp, smooth } from '../core/rng.js';
import { heatAt } from './chaos.js';
import { BLOCK } from '../config.js';
import { KINDS, SCENES } from './kinds.js';
import { signs } from '../chapters/signs.js';

// The sign on the corner. It starts as Fibonacci's numbers (from the corner of 1st and 1st) and then keeps up with
// what the director is doing. δ, Feigenbaum's constant, stands where the cascade ends and chaos begins (600 m);
// 2γ, the critical coupling, where the crowd loses its step (650 m); between 1470 and 1700 m, inside the period-3
// window, every street is some way of writing 3; and Li and Yorke, who proved that period three implies chaos,
// have the block after that. Beyond the last ordinary street the numbering has to go on somehow, so it does.
const SIGNS = ['1st St', '1st Ave', '2nd St', '3rd St', '5th Ave', '8th St', '13th St', '21st Ave', '34th St', 'δ 4.669',
  '2γ Ave', '√2 Ave', 'φ Lane', 'e St', 'π St', '2π Circle', 'ℵ₀ Ave', 'i St', '−1/12 St', '1729',
  '∂²=0 Ave', 'ln 2 St', '3−ε St', '3rd Ave', '√9 St', '⌊π⌋ Lane', '3rd Again', 'Li–Yorke', 'λ>0 Ave', '7 Bridges',
  'β₁ Loop', 'T² Plaza', 'Möbius St', 'Snake Ln', '3n+1 St', 'Zorn’s Ln', 'χ=0 Ave', 'Cantor St', 'Banach St', 'Banach St',
  'Yoneda Ln', 'Cᵒᵖ Ave', '0.999…', '1st St', 'π₁ Circle', 'Klein Rd', 'ζ(3) St', 'Nash Sq', 'x→x² St', 'Fermat Ln',
  'P≟NP Ave', '0!=1 St', 'Gödel ?', 'Euler Pl', 'n+1 St', 'n+2 St', '∞−1 St'];
const BEYOND = ['ω St', 'ω+1 St', 'ω+2 St', 'ω·2 St', 'ω² St', 'ω^ω St', 'ε₀ St'];
export function sign(n) { n = Math.max(0, n); if (n < SIGNS.length) return SIGNS[n]; n -= SIGNS.length; return n < BEYOND.length ? BEYOND[n] : `ε₀+${n - BEYOND.length + 1}`; }

/** How much each scene wants the next block, given the dial. Parades from 400 m, animals from 700 m. */
const WANTS = {
  quiet: (h, s) => lerp(2.6, .7, h), market: () => 2.2, works: () => 2.1, rush: h => lerp(1.6, 2.8, h),
  parade: (h, s) => 2.1 * smooth(330, 520, s), zoo: (h, s) => 3 * smooth(620, 1000, s),
};
/** Who likes to follow whom: a market draws a parade, a parade upsets the animals, roadworks cause the rush. */
const AFTER = { quiet: { market: 1.4 }, market: { parade: 1.8, quiet: .7 }, works: { rush: 2 }, rush: { works: 1.4, zoo: 1.2 }, parade: { zoo: 2, quiet: .6 }, zoo: { rush: 1.5, parade: 1.3 } };

/** A Markov chain on scenes that stays one to three blocks in each; the later, the shorter. */
export class City {
  constructor(rng) { this.rng = rng; this.blocks = []; this.left = 2; this.scene = 'quiet'; }
  /** Any n, in any order: the chain is always walked from the start and remembered. */
  block(n) {
    n = Math.max(0, Math.floor(n) || 0);
    while (this.blocks.length <= n) {
      const i = this.blocks.length, s = i * BLOCK, h = heatAt(s + BLOCK / 2), R = this.rng;
      if (i === 23) { this.scene = 'parade'; this.left = 3; }                            // somebody has to play that waltz
      else if (this.left === 0) {
        const now = this.scene; this.scene = R.weighted(Object.keys(WANTS), k => k === now ? 0 : WANTS[k](h, s) * (AFTER[now][k] ?? 1));
        const u = R.next(); this.left = u < lerp(.2, .5, h) ? 1 : u < lerp(.65, .92, h) ? 2 : 3;
      }
      this.left--; this.blocks.push({ n: i, scene: this.scene, name: sign(i), heat: h });
    }
    return this.blocks[n];
  }
}

/** The city of one chapter: mostly the scene its cast belongs in, now and then the runner-up. */
export class Quarter {
  constructor(rng, c) {
    this.rng = rng; this.c = c; this.first = Math.ceil(c.from / BLOCK); this.names = signs(c); this.known = new Map();
    const at = s => c.cast.reduce((sum, k) => sum + (KINDS[k].scene[s] || 0) / Math.max(...Object.values(KINDS[k].scene)), 0); [this.home, this.away] = [...SCENES].sort((a, b) => at(b) - at(a));
  }
  /** Any n, in any order: nothing here depends on the neighbours. */
  block(n) {
    n = Math.max(0, Math.floor(n) || 0); let b = this.known.get(n);
    if (!b) this.known.set(n, b = { n, scene: this.rng.fork('block' + n).chance(.74) ? this.home : this.away, name: this.names(n - this.first), heat: heatAt(n * BLOCK + BLOCK / 2) });
    return b;
  }
}
