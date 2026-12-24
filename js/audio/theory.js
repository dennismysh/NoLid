// Notes and chords as numbers. Pitch classes run 0..11 from C; intervals count semitones above a chord's root.
export const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const mod12 = n => ((n % 12) + 12) % 12;
export const noteName = m => NAMES[mod12(Math.round(m))] + (Math.floor(Math.round(m) / 12) - 1);

// What each kind of chord is made of.
//   tones   what the bass can stand on            colour  what flatters it on top
//   scale   where a melody may walk               avoid   scale notes that must not be leaned on
//   grips   the four notes a pianist's hand takes when somebody else has the root
export const KINDS = {
  maj:   { sign: 'maj9',    tones: [0, 4, 7, 11], colour: [2, 9],     scale: [0, 2, 4, 5, 7, 9, 11],    avoid: [5],       grips: [[4, 7, 11, 2], [4, 9, 11, 2], [4, 7, 9, 2]] },
  lyd:   { sign: 'maj7♯11', tones: [0, 4, 7, 11], colour: [2, 6, 9],  scale: [0, 2, 4, 6, 7, 9, 11],    avoid: [],        grips: [[4, 7, 11, 2], [4, 6, 11, 2], [4, 9, 11, 2]] },
  min:   { sign: 'm9',      tones: [0, 3, 7, 10], colour: [2, 5],     scale: [0, 2, 3, 5, 7, 9, 10],    avoid: [9],       grips: [[3, 7, 10, 2], [3, 5, 10, 2]] },
  phr:   { sign: 'm7',      tones: [0, 3, 7, 10], colour: [5],        scale: [0, 1, 3, 5, 7, 8, 10],    avoid: [1, 8],    grips: [[3, 7, 10, 0], [3, 5, 10, 0], [3, 5, 7, 10]] },
  min6:  { sign: 'm6/9',    tones: [0, 3, 7, 9],  colour: [2, 11],    scale: [0, 2, 3, 5, 7, 9, 11],    avoid: [5],       grips: [[3, 7, 9, 2], [3, 9, 11, 2]] },
  dom:   { sign: '13',      tones: [0, 4, 7, 10], colour: [2, 9],     scale: [0, 2, 4, 5, 7, 9, 10],    avoid: [5],       grips: [[4, 9, 10, 2], [4, 7, 10, 2]] },
  sus:   { sign: '9sus',    tones: [0, 5, 7, 10], colour: [2, 9],     scale: [0, 2, 4, 5, 7, 9, 10],    avoid: [4],       grips: [[5, 9, 10, 2], [5, 7, 10, 2]] },
  domb9: { sign: '7♭9',     tones: [0, 4, 7, 10], colour: [1, 8],     scale: [0, 1, 4, 5, 7, 8, 10],    avoid: [5],       grips: [[4, 8, 10, 1], [4, 7, 10, 1]] },
  alt:   { sign: '7alt',    tones: [0, 4, 10],    colour: [1, 3, 6, 8], scale: [0, 1, 3, 4, 6, 8, 10],  avoid: [],        grips: [[4, 8, 10, 3], [4, 6, 10, 1], [4, 8, 10, 1]] },
  lydom: { sign: '9♯11',    tones: [0, 4, 7, 10], colour: [2, 6, 9],  scale: [0, 2, 4, 6, 7, 9, 10],    avoid: [],        grips: [[4, 9, 10, 2], [4, 6, 10, 2]] },
  half:  { sign: 'm7♭5',    tones: [0, 3, 6, 10], colour: [5, 2],     scale: [0, 2, 3, 5, 6, 8, 10],    avoid: [],        grips: [[3, 6, 10, 0], [3, 5, 6, 10], [3, 6, 10, 2]] },
  dim:   { sign: '°7',      tones: [0, 3, 6, 9],  colour: [2, 11],    scale: [0, 2, 3, 5, 6, 8, 9, 11], avoid: [],        grips: [[3, 6, 9, 0], [3, 6, 9, 11], [2, 3, 6, 9]] },
  aug:   { sign: '9♯5',     tones: [0, 4, 8, 10], colour: [2, 6],     scale: [0, 2, 4, 6, 8, 10],       avoid: [],        grips: [[4, 8, 10, 2], [4, 6, 10, 2]] },
};
const mask = (root, list) => list.reduce((m, i) => m | 1 << mod12(root + i), 0);

/** One chord, from quarter note `q` for `len` quarters. Its notes are kept as 12-bit masks, so asking "does this fit?" is one AND. */
export class Chord {
  constructor(root, kind, q = 0, len = 4) { const k = KINDS[kind]; this.root = mod12(root); this.kind = kind; this.k = k; this.q = q; this.len = len; this.tones = mask(root, k.tones); this.good = this.tones | mask(root, k.colour); this.scale = mask(root, k.scale); this.avoid = mask(root, k.avoid); this.guide = mask(root, [k.tones[1], k.tones[k.tones.length - 1]]); this.warm = this.scale & ~this.avoid; }
  get name() { return NAMES[this.root] + this.k.sign; }
  has(set, midi) { return (set >> mod12(Math.round(midi)) & 1) === 1; }
  /** The note of `set` nearest to `midi`, or the next one strictly above/below it when dir is ±1. */
  near(set, midi, dir = 0) { const m = Math.round(midi); if (dir) { for (let d = 1; d < 13; d++) if (this.has(set, m + dir * d)) return m + dir * d; return m; } for (let d = 0; d < 7; d++) { if (this.has(set, m + d)) return m + d; if (this.has(set, m - d)) return m - d; } return m; }
}

/** How a hand gets from one chord to the next: try every inversion and spread of every grip in reach, and take the one where the fingers move least. */
export function voicing(chord, last, o) {
  const { lo = 50, hi = 73, under = 99, bass = 0, bassWas = 0, spread = .3, restless = false, tune = null, rng } = o; let best = null, low = 1e9;
  for (const grip of chord.k.grips) for (let turn = 0; turn < 4; turn++) for (let drop = 0; drop < 2; drop++) {
    const pcs = grip.slice(turn).concat(grip.slice(0, turn)).map(i => mod12(chord.root + i)), v = []; let m = lo + mod12(pcs[0] - lo);
    for (const pc of pcs) { while (mod12(m) !== pc) m++; v.push(m); }
    if (drop) { v[2] -= 12; v.sort((a, b) => a - b); }                                        // "drop two": second voice from the top falls an octave, and the chord opens
    for (let up = 0; up <= 12; up += 12) {
      const w = v.map(n => n + up); if (w[0] < lo || w[3] > hi) continue;
      let c = (drop ? 1 - spread : spread) * 3 + rng.next() * 1.2 + Math.abs((w[0] + w[3]) / 2 - (lo + hi) / 2) * .16;
      if (last) { for (let i = 0; i < 4; i++) c += Math.abs(w[i] - last[i]) * (i === 3 ? 1.25 : .85); const top = w[3] - last[3]; if (Math.abs(top) > 5) c += 3; if (bass !== bassWas && top && Math.sign(top) === Math.sign(bass - bassWas)) c += 1.1; if (!top) c += restless ? 3.5 : .5; }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if ((w[j] - w[i]) % 12 === 1 && w[j] - w[i] > 12) c += 6;             // a minor ninth inside a chord is a mistake, not a colour
      if (w[1] - w[0] < 3 && w[0] < 55) c += 3; if (w[3] - w[2] === 1) c += 4; if (w[0] - bass < 5) c += 4;                            // no mud below, no grinding on top
      if (w[3] >= under) c += 4 + (w[3] - under) * .8; else if (under - w[3] === 1) c += 5;                                           // stay out of the tune's way
      if (tune) for (const n of tune) for (let i = 0; i < 4; i++) if (Math.abs(w[i] - n) === 1 || n - w[i] === 13) c += 7;             // nor anything that rubs against it
      if (c < low) { low = c; best = w; }
    }
  }
  return best || last;
}
