// Which chapters have been delivered, and with how much left. Kept in this browser, like the runs.
import { COUNT, STAGES, chapter, cupsFor, leastFor } from '../chapters/book.js';

const AHEAD = 3;                                              // so nobody is stuck: this many undelivered chapters are open at any time
export class Progress {
  /** store: as for Regulars. all: every chapter is open (?all in the address). */
  constructor(store, all = false) { this.store = store; this.all = all; this.best = {}; this.read(); }
  read() { const b = this.store.get('chapters', null); if (b && typeof b === 'object') for (const n in b) if (+n >= 1 && +n <= COUNT && b[n] > 0) this.best[n] = Math.max(this.best[n] || 0, b[n]); }
  /** Millilitres handed over, or 0. */
  ml(n) { return this.best[n] || 0; }
  cups(n) { return this.best[n] ? cupsFor(chapter(n), this.best[n]) : 0; }
  /** The first chapter still to do. After the last one, the last one. */
  get next() { let n = 1; while (n < COUNT && this.best[n]) n++; return n; }
  /** The furthest chapter that may be played. */
  get open() { if (this.all) return COUNT; let n = 0, left = AHEAD; while (n < COUNT && left > 0) if (!this.best[++n]) left--; return n; }
  get started() { return Object.keys(this.best).length > 0; }
  inStage(i) { const s = STAGES[i - 1]; let k = 0; for (let n = s.from; n <= s.to; n++) if (this.best[n]) k++; return k; }
  /** From a save code: cups[n] cups for chapter n, unless it already has as many. */
  restore(cups) { this.read(); cups.forEach((k, n) => { if (k > this.cups(n)) this.best[n] = leastFor(chapter(n), k); }); this.store.set('chapters', this.best); }
  /** Note a delivery. Returns whether it is the best yet for a chapter that had been delivered before. */
  add(n, ml) { this.read(); const was = this.ml(n), now = Math.max(1, Math.round(ml)); if (now > was) { this.best[n] = now; this.store.set('chapters', this.best); } return was > 0 && now > was; }
}
