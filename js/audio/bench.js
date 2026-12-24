// Bakes sounds a few milliseconds at a time, between frames, most needed first. By the time the band has worked its way
// up to a horn, the horn has long been ready.
import { INSTRUMENTS } from './instruments.js';
import { FOLEY } from './foley.js';
const RECIPES = { ...INSTRUMENTS, ...FOLEY };
const FIRST = ('step0 step1 bass38 bass35 bass41 bass32 bass44 swirl0 swirl1 swirl2 tap0 tap1 kick chick0 step2 step3 whoosh0 jump landS0 slide lap0 lap1 lap2 bean76 bean84 glug0 splat1 splat2 metalL metalS bass29 bass47 bass50 ghost tap2 chick1 '
  + 'landS1 landH0 landH1 whoosh1 lap3 lap4 glug1 glug2 splat0 bean92 tink drop pass0 pass1 traffic keys58 keys62 keys66 keys70 keys54 keys50 keys74 soft0 plastic0 wood0 cloth0 oh0 oh1 oh2 oh3 flutter0 coo klaxon69 tring lidOn lidOff pourLong pourShort boing unboing').split(' ');
export class Bench {
  constructor() { this.done = new Map(); this.todo = [...FIRST, ...Object.keys(RECIPES).filter(n => !FIRST.includes(n))]; this.job = null; this.name = null; this.tasks = []; }
  /** Something other than a sound that also needs doing in small bites, and before the sounds: writing a song. */
  rush(task) { this.tasks = [task]; }
  /** Spend about `ms` milliseconds. */
  work(ms) { if (!this.tasks.length && !this.job && !this.todo.length) return; const end = performance.now() + ms; do { if (!this.bite()) return; } while (performance.now() < end); }
  bite() {
    if (this.tasks.length) { if (this.tasks[0].next().done) this.tasks.shift(); return true; }
    if (!this.job) { if (!this.todo.length) return false; this.name = this.todo.shift(); this.job = RECIPES[this.name](); }
    const r = this.job.next(); if (r.done) { this.done.set(this.name, r.value); this.job = null; } return true;
  }
  /** The baked sound, once: whoever takes it keeps it. If it is not ready yet it goes to the head of the queue. */
  take(name) { const a = this.done.get(name); if (a) { this.done.delete(name); return a; } const i = this.todo.indexOf(name); if (i > 0) { this.todo.splice(i, 1); this.todo.unshift(name); } return null; }
  finish() { while (this.bite()); }
}
