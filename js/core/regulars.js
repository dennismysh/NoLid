// Who is running, and how far they got. Guest mode: nobody signs up, nobody types a name. The first visit makes a random id
// and draws a name, and both stay in this browser together with its best runs. Nothing is sent anywhere.
// Save codes (savecode.js) hold places in these two lists: add at the end only, and never more than 126.
export const FIRST = ['Decaf', 'Lukewarm', 'Oat Milk', 'Double Shot', 'Half-Caf', 'Slow Drip', 'Cold Brew', 'Extra Foam', 'Flat White', 'Pour-Over', 'Dark Roast', 'Light Roast', 'Single Origin', 'Iced', 'Bottomless', 'Reheated', 'Steamed', 'Frothy', 'Percolated', 'Freshly Ground',
  'Unsweetened', 'Two Sugars', 'Overfull', 'Lidless', 'Caffeinated', 'Reluctant', 'Punctual', 'Wobbly', 'Unspilled', 'Nearly Awake', 'Before Nine', 'Second Cup', 'Corner Table', 'Window Seat', 'Exact Change', 'Tiny Spoon', 'No Receipt', 'Rainy Day', 'To Go', 'House Blend'];
// (the lettering has é but no ö, hence Moebius)
export const LAST = ['Moebius', 'Euler', 'Noether', 'Cantor', 'Klein', 'Gauss', 'Ramanujan', 'Hilbert', 'Lovelace', 'Fermat', 'Riemann', 'Kovalevskaya', 'Poincaré', 'Euclid', 'Hypatia', 'Galois', 'Germain', 'Fibonacci', 'Pascal', 'Markov',
  'Lemma', 'Corollary', 'Torus', 'Axiom', 'Integral', 'Tangent', 'Manifold', 'Theorem', 'Vector', 'Prime', 'Functor', 'Quotient', 'Remainder', 'Asymptote', 'Fractal', 'Ellipse', 'Cosine', 'Matrix', 'Limit', 'Conjecture'];
export const KEEP = 10;

const uint = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch { return Math.random() * 4294967296 >>> 0; } };
const pick = list => list[uint() % list.length];
/** The number of today's route: the local date, so that everyone on the same date runs the same city. */
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const furthest = (a, b) => b.m - a.m || a.at - b.at;          // on a tie, whoever was there first

export class Regulars {
  /** store: { get(key, fallback), set(key, value) }, which may quietly fail; then all this lasts until the page closes. */
  constructor(store) {
    this.store = store; const me = store.get('me', null), good = me && typeof me.id === 'string' && typeof me.name === 'string';
    this.me = good ? me : { id: Array.from({ length: 4 }, () => uint().toString(16).padStart(8, '0')).join(''), name: this.draw() };
    if (!good) store.set('me', this.me);
    this.runs = []; this.read();
    const best = store.get('best', 0); if (!this.runs.length && best > 0) { this.runs = [{ m: best, name: this.me.name, at: 0, day: 0 }]; this.save(); }   // a record from before there was a board
  }
  draw() { let n; do n = `${pick(FIRST)} ${pick(LAST)}`; while (n === this.me?.name); return n; }
  /** Another name. Runs already on the board keep the one they were run under. */
  rename() { this.me = { ...this.me, name: this.draw() }; this.store.set('me', this.me); return this.me.name; }
  /** From a save code: the name it was made under, and a furthest run that beats all of these. */
  restore(name, best) { this.read(); if (name) { this.me = { ...this.me, name }; this.store.set('me', this.me); } if (best > 0 && !this.runs.some(r => r.m >= best)) { this.runs.push({ m: best, name: this.me.name, at: 0, day: 0 }); this.save(); } }
  read() { const r = this.store.get('runs', null); if (Array.isArray(r)) this.runs = r.filter(x => x && x.m > 0 && typeof x.name === 'string'); }
  save() { this.store.set('runs', this.runs); }

  /** The best runs, furthest first. daily: only those on today's route. */
  top(daily = false, day = today()) { return this.runs.filter(r => !daily || r.day === day).sort(furthest).slice(0, KEEP); }
  /** Put a finished run on the board. Returns its place, 1 to 10, among all runs and (if it was one) on today's route; 0 = not on it. */
  add({ m, daily, seed }) {
    if (!(m > 0)) return { all: 0, today: 0 };
    this.read();                                               // another tab may have been running too
    const run = { m, name: this.me.name, at: Date.now(), day: daily ? seed : 0 }, day = today(); this.runs.push(run);
    const all = this.top().indexOf(run) + 1, route = daily ? this.top(true, seed).indexOf(run) + 1 : 0;
    const keep = new Set([...this.top(), ...this.top(true, day), ...this.top(true, seed)]); this.runs = this.runs.filter(r => keep.has(r)); this.save();
    return { all, today: route };
  }
}
