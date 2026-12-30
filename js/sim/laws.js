// The rules a chapter follows until it stops following them. Each one is a pure function of a count and a phase,
// so any of them can be asked about any row, and a chapter plays the same for everybody.
//
// LANES say which way the next thing leans: 0 … 1 across the street (the director reads off a third, or a half).
// BEATS say how long the pause before the next row is, as a multiple of what the curve asks for; they average about 1.
// Neither can close the street: they only propose. ways.js still has to find the way through (see director.js).
import { hash32, PHI } from '../core/rng.js';

const frac = x => x - Math.floor(x), of3 = lane => (lane + .5) / 3;
const digits = text => (i, q) => of3((+text[(i + Math.floor(q * text.length)) % text.length]) % 3);
/** How many ones in n, written in binary; its parity is the Thue–Morse sequence, which never says anything three times. */
const ones = n => { let c = 0; for (; n; n &= n - 1) c++; return c; };
/** The Fibonacci word, long and short: the pattern in a quasicrystal. Always almost periodic. */
const quasi = (i, q) => frac((i + 1) * PHI + q) < PHI;
/** 0, 1, 0, 2, 0, 1, 0, 3, …: the marks on a ruler. */
const ruler = i => { let k = 0; i++; while (i % 2 === 0) { i /= 2; k++; } return k; };

export const LANES = {
  golden:    (i, q) => frac(q + i * PHI),                                       // what the endless street does
  silver:    (i, q) => frac(q + i * Math.SQRT2),
  euler:     (i, q) => frac(q + i * Math.E),
  sevenths:  (i, q) => frac(q + i * 2 / 7),                                     // nearly a pattern of three
  fifths:    (i, q) => frac(q + i * 2 / 5),
  thirds:    (i, q) => frac(q + i / 3),                                         // left, middle, right, and nobody trusts it
  squares:   (i, q) => frac(q + i * i * PHI),                                   // Weyl: even, but with no waiting times to learn
  morse:     (i, q) => of3((ones(i + Math.floor(q * 64)) + (q < .5 ? i : 0)) % 3),
  ruler:     (i, q) => of3((ruler(i) + Math.floor(q * 3)) % 3),
  pendulum:  (i, q) => of3([0, 1, 2, 1][(i + Math.floor(q * 4)) % 4]),
  pi:        digits('314159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706798'),
  primes:    digits('235711131719232931374143475359616771737983899710110310710911312713113713914915115716316717317918119119'),
  crab:      (i, q) => { const k = i % 14; return frac(q + (k < 7 ? k : 13 - k) * PHI + Math.floor(i / 14) * .29); },   // seven forward, the same seven back
  staircase: (i, q) => { const n = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2); return of3((n + Math.floor(q * 3)) % 3); },   // once here, twice there, three times …
  hat:       (i, q) => hash32(q + ':' + i) / 4294967296,                        // no rule at all, which is also a rule
};
export const BEATS = {
  even:      () => 1,
  pairs:     i => i % 2 ? .78 : 1.22,
  gallop:    i => [.82, .82, 1.36][i % 3],
  clave:     i => [.94, .94, 1.25, .62, 1.25][i % 5],                           // three and two
  quasi:     (i, q) => quasi(i, q) ? 1.16 : .74,
  morse:     (i, q) => ones(i + Math.floor(q * 64)) % 2 ? .8 : 1.2,
  tide:      (i, q) => 1 + .3 * Math.sin(i * .9 + q * 6.28),                    // a period that never lands on a row
  hurry:     i => 1.32 - .16 * (i % 5),                                         // closer, closer, closer, and breathe
  ruler:     i => [.86, 1, 1.18, 1.4][Math.min(3, ruler(i))],
  dice:      (i, q) => .72 + .56 * hash32(q + '/' + i) / 4294967296,
};
