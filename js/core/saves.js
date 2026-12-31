// Is what this browser knows also in the player's hands? Makes the save code, takes one back, and says when to ask.
import { pack, unpack } from './savecode.js';

const CHAPTERS = 5, METRES = 1000;                            // this much more since the last time, and it is worth asking again

export class Saves {
  constructor(store, regulars, progress) { this.store = store; this.regulars = regulars; this.progress = progress; }
  get best() { return Math.max(0, Math.floor(this.store.get('best', 0)) || 0, ...this.regulars.runs.map(r => Math.floor(r.m))); }
  get chapters() { return Object.keys(this.progress.best).length; }
  get any() { return this.chapters > 0 || this.best > 0; }
  /** Everything but the name, which nobody would mourn. */
  what() { this.progress.read(); this.regulars.read(); const cups = []; for (const n in this.progress.best) cups[n] = this.progress.cups(+n); return { best: this.best, cups }; }
  code() { return pack({ ...this.what(), name: this.regulars.me.name }); }
  /** Does the player have a code for all of this? */
  get safe() { return !this.any || this.store.get('saved', '') === pack(this.what()); }
  /** The player has copied it, or says so. */
  keep() { this.store.set('saved', pack(this.what())); this.asked(); }
  asked() { this.store.set('asked', { chapters: this.chapters, best: this.best }); }
  /** Time to bring it up? After the first chapter, or the first long run; then every so often, and never when it is safe. */
  get due() { if (this.safe) return false; const a = this.store.get('asked', null), c = a?.chapters || 0; return this.chapters >= (c ? c + CHAPTERS : 1) || this.best >= (a?.best || 0) + METRES; }
  /** Bring a code back. Only ever adds: a better result already in this browser stays. Returns what the code held, or null. */
  load(text) {
    const s = unpack(text); if (!s) return null;
    this.progress.restore(s.cups); this.regulars.restore(s.name, s.best); if (s.best > this.store.get('best', 0)) this.store.set('best', s.best);
    if (pack(this.what()) === pack({ ...s, name: null })) this.keep(); else this.asked();
    return { name: s.name, best: s.best, chapters: s.cups.filter(c => c > 0).length };
  }
}
