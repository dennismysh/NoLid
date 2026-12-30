// What the signs on the corners say in a chapter. They count: primes, squares, the steps of 3n + 1 … Whoever works out
// which sequence it is can name the next street before it comes. In more than half of the chapters one sign is wrong.
import { Rng } from '../core/rng.js';

const grow = (seed, next) => { const a = [...seed]; return i => { while (a.length <= i) a.push(next(a, a.length)); return a[i]; }; };
const prime = n => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1; };
const after = test => (a) => { let n = a[a.length - 1] + 1; while (!test(n)) n++; return n; };
const digits = x => i => +x[i % x.length];
/** Every sequence starts afresh in each chapter; `n` is the chapter's number, for those that depend on it. */
const COUNTS = [
  () => grow([2], after(prime)),
  () => grow([1, 1], (a, i) => a[i - 1] + a[i - 2]),
  () => grow([2, 1], (a, i) => a[i - 1] + a[i - 2]),                                       // Lucas
  () => i => (i + 1) * (i + 2) / 2,
  () => i => (i + 1) ** 2,
  () => i => (i + 1) ** 3,
  () => i => 2 ** i,
  () => i => (i + 1) * (3 * i + 2) / 2,                                                    // pentagons
  () => i => i * i + i + 41,                                                               // Euler's: prime, prime, prime …
  () => grow([1], (a, i) => a[i - 1] * (4 * i - 2) / (i + 1)),                             // Catalan
  () => i => { let c = 1; for (let k = 1; k <= i; k++) c = c * (2 * k - 1) / k * 2; return c; },
  n => grow([n + 2], (a, i) => a[i - 1] === 1 ? 4 : a[i - 1] % 2 ? 3 * a[i - 1] + 1 : a[i - 1] / 2),       // Collatz, from two past this chapter
  () => grow([0], (a, i) => { const back = a[i - 1] - i; return back > 0 && !a.includes(back) ? back : a[i - 1] + i; }),     // Recamán
  () => digits('314159265358979323846264338327950288'), () => digits('271828182845904523536028747135266249'), () => digits('161803398874989484820458683436563811'),
  () => grow([1, 2], (a) => { for (let n = a[a.length - 1] + 1; ; n++) { let w = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] + a[j] === n) w++; if (w === 1) return n; } }),      // Ulam
  () => grow([1, 1, 1], (a, i) => a[i - 2] + a[i - 3]),                                     // Padovan
  () => grow([1], (a) => a[a.length - 1] + String(a[a.length - 1]).split('').reduce((s, d) => s + +d, 0)),
  () => grow([4], after(n => !prime(n))),
];
const WAYS = ['St', 'Ave', 'Ln', 'St', 'Rd', 'Pl'];
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

/** The signs of a chapter: a function from the corner's number (0, 1, 2 … from where you start) to its name. */
export function signs(c) {
  const R = new Rng(c.signs + 77), count = R.pick(COUNTS)(c.n), way = R.pick(WAYS), wrong = R.chance(.6) ? 2 + R.int(Math.max(1, Math.round(c.long / 64) - 1)) : -1, off = R.pick([-1, 1, 1, 2]);
  let long = 4; while (long < 60 && count(long) < 1e5) long++;      // a plate has room for five figures; then the city starts again
  return i => { let v = count(Math.max(0, i) % long); if (i === wrong) v = Math.max(0, v + off); return `${nth(v)} ${way}`; };
}
