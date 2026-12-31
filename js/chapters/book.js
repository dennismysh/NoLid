// A thousand chapters. Each is a street with an end: get the coffee to the customer, with something left in the mug.
//
// The themes are written by hand in stage-01.js … stage-10.js, one line each, in the order they are played:
//   title | what it says under the title | who is in it (kinds from js/sim/kinds.js) | the hour (js/gfx/palette.js) | a twist, now and then
// Everything else about a chapter follows from its number, here, and never changes: how hard, how long, which hidden rules.
//
// For whoever is looking for the pattern. Difficulty climbs a straight line with pink noise on it, so no chapter is
// reliably harder than the one before, but any twenty are harder than the twenty before them. Each chapter's obstacles
// follow one rule for lanes and one for pauses (js/sim/laws.js). Somewhere past the middle most of them change to
// another, and about one in seven does not, so waiting for the change is not safe either. The rules are dealt without
// a period: tools/chapters.mjs looks for one at every distance. The street signs count something. Usually correctly.
import { Rng, clamp, lerp } from '../core/rng.js';
import { LANES, BEATS } from '../sim/laws.js';
import { FULL_ML } from '../sim/kinds.js';
import * as s1 from './stage-01.js';
import * as s2 from './stage-02.js';
import * as s3 from './stage-03.js';
import * as s4 from './stage-04.js';
import * as s5 from './stage-05.js';
import * as s6 from './stage-06.js';
import * as s7 from './stage-07.js';
import * as s8 from './stage-08.js';
import * as s9 from './stage-09.js';
import * as s10 from './stage-10.js';

export const STAGES = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10].map((s, i) => ({ n: i + 1, name: s.name, from: i * 100 + 1, to: i * 100 + 100 }));
const LINES = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10].flatMap(s => s.text.trim().split('\n'));
export const COUNT = LINES.length;

/** What a twist changes. pour: ml in the mug at the start. beans, wind: times as much. room: how much freedom the street
 *  leaves (more is easier). motion: −1 nothing that can stand still moves, 1 everything that can move does. */
export const TWISTS = {
  gusty: { wind: 1.5 }, still: { motion: -1 }, restless: { motion: 1 }, short: { pour: 260 }, beans: { beans: 2.2 }, lid: { lid: true },
  waltz: { waltz: true }, tight: { room: .9 }, loose: { room: 1.12 }, switch: { swap: true },
};
const PLAIN = { wind: 1, motion: 0, pour: FULL_ML, beans: 1, lid: false, waltz: false, room: 1, swap: false };

/** The dial (js/sim/chaos.js), turned back into a distance: where in the endless city it reads `h`. */
const placeOf = h => 846 * (h / (1 - h)) ** (1 / 1.16);
export const LAST_HEAT = .86;

// ---- dealt once, from the first chapter to the last, because each deal looks at the ones before ------------------
let deals = null;
function deal() {
  const R = new Rng(20261), out = [], lanes = Object.keys(LANES), beats = Object.keys(BEATS), dice = Array.from({ length: 6 }, () => R.range(-1, 1));
  /** Draw one that has not been seen lately, in this place or the other. */
  const fresh = (list, key, back, not) => { let x, tries = 0; do x = R.pick(list); while (x === not || (++tries < 30 && out.slice(-back).some(d => d[key] === x))); return x; };
  for (let n = 1; n <= COUNT; n++) {
    const die = Math.min(5, 31 - Math.clz32(n & -n)); dice[die] = R.range(-1, 1); dice[0] = R.range(-1, 1);      // Voss and McCartney's pink noise, as in chaos.js
    const lane = n === 1 ? 'golden' : fresh(lanes, 'lane', 1 + R.int(4)), beat = n === 1 ? 'even' : fresh(beats, 'beat', 1 + R.int(3));
    const breaks = n > 1 && !R.chance(1 / 7);
    out.push({ pink: clamp(dice.reduce((a, b) => a + b, 0) / 2.6, -1, 1), lane, beat, breaks, at: R.range(.38, .82), lane2: fresh(lanes, 'lane2', 1, lane), beat2: fresh(beats, 'beat2', 1, beat), long: clamp(R.gauss(), -1.8, 1.8), phase: [R.next(), R.next()], seed: 1 + Math.floor(R.next() * 4e9), signs: R.int(1e6) });
  }
  return out;
}

const made = new Map();
/** Chapter n, 1 … COUNT. Always the same object. */
export function chapter(n) {
  n = clamp(Math.round(n), 1, COUNT); if (made.has(n)) return made.get(n);
  const [title, line, cast, hour, twist = ''] = LINES[n - 1].split('|').map(x => x.trim()), d = (deals ??= deal())[n - 1], t = (n - 1) / (COUNT - 1), T = { ...PLAIN, ...TWISTS[twist] };
  const heat = clamp(LAST_HEAT * t + .0155 * d.pink * Math.min(1, t * 25), 0, .9), from = n === 1 ? 0 : placeOf(heat);
  const long = n === 1 ? 240 : Math.round(lerp(280, 940, t ** .85) * Math.exp(.2 * d.long) * (T.wind > 1 ? .85 : 1)), goal = from + long;
  const c = { n, stage: Math.ceil(n / 100), title, line, cast: cast.split(' '), hour, twist, ...T, heat, from, long, goal, seed: d.seed,
    cups: [lerp(.55, .28, t), lerp(.82, .52, t)].map(x => Math.round(x * T.pour)),
    lane: d.lane, beat: d.beat, lane2: d.breaks ? d.lane2 : d.lane, beat2: d.breaks ? d.beat2 : d.beat, breaks: d.breaks, turnAt: from + long * d.at, phase: d.phase, signs: d.signs };
  made.set(n, c);
  if (T.swap) c.guests = chapter(n - 7 - d.signs % 40).cast;        // after the turn, the cast of some earlier chapter walks on
  return c;
}
/** Kinds nobody has met before chapter n: they get a moment to themselves the first time. */
export function debuts(n) { debuts.at ??= LINES.reduce((m, l, i) => { for (const k of l.split('|')[2].trim().split(' ')) if (!m.has(k)) m.set(k, i + 1); return m; }, new Map()); return chapter(n).cast.filter(k => debuts.at.get(k) === n); }

/** How well a chapter went, 1 to 3 cups, for `ml` handed over. Less is expected of anybody further on. */
export const cupsFor = (c, ml) => 1 + c.cups.filter(x => ml >= x).length;

/** The fewest whole millilitres that make `k` cups. */
export const leastFor = (c, k) => { let ml = 1; while (cupsFor(c, ml) < k && ml < FULL_ML) ml++; return ml; };

/** The title alone, without working out the rest (the list needs a hundred of these at once). */
export const titleOf = n => LINES[n - 1].split('|', 1)[0].trim();
